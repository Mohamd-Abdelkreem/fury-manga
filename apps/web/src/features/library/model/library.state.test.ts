import { describe, expect, it } from "vitest";

import type {
  LibraryEntry,
  LibraryTotals,
  PersonalWorkState,
} from "@fury/contracts";

import {
  initialLibraryAccessState,
  isLibraryListEmpty,
  isLibraryListFilteredEmpty,
  isLibraryRated,
  isLibrarySaved,
  libraryAccessState,
  librarySessionStartsNewScope,
  projectLibraryEntry,
  projectLibraryTotals,
  projectPersonalState,
} from "./library.state";

const availableEntry: LibraryEntry = {
  availability: "available",
  workId: "11111111-1111-4111-8111-111111111111",
  savedAt: "2026-11-02T10:00:00.000Z",
  work: {
    slug: "example-work",
    title: "Example Work",
    type: "manga",
    storyStatus: "ongoing",
    coverPath: "/api/v1/content/works/example-work/cover",
  },
  latestChapter: {
    number: 4,
    title: "Latest Chapter",
    contentType: "illustrated",
    publishedAt: "2026-11-01T10:00:00.000Z",
  },
};

const unavailableEntry: LibraryEntry = {
  availability: "unavailable",
  workId: "22222222-2222-4222-8222-222222222222",
  savedAt: "2026-11-02T10:00:00.000Z",
};

const totals: LibraryTotals = {
  bookmarkCount: 3,
  availableIllustratedCount: 1,
  availableTextCount: 1,
  unavailableCount: 1,
};

describe("library entry projection", () => {
  it("keeps the confirmed public fields of an available entry", () => {
    const view = projectLibraryEntry(availableEntry);
    expect(view).toEqual({
      workId: availableEntry.workId,
      savedAt: availableEntry.savedAt,
      availability: "available",
      title: "Example Work",
      slug: "example-work",
      contentType: "illustrated",
      storyStatus: "ongoing",
      coverPath: "/api/v1/content/works/example-work/cover",
      latestChapterNumber: 4,
      latestChapterTitle: "Latest Chapter",
      resume: {
        state: "none",
        chapterNumber: null,
        percentage: null,
        anchorStatus: null,
      },
    });
  });

  it("keeps the canonical resume of an available entry", () => {
    const view = projectLibraryEntry({
      ...availableEntry,
      resume: {
        state: "available",
        workSlug: "example-work",
        destination: {
          chapterId: "22222222-2222-4222-8222-222222222222",
          chapterNumber: 3,
          locator: {
            kind: "illustrated",
            pageId: "33333333-3333-4333-8333-333333333333",
            assetId: "44444444-4444-4444-8444-444444444444",
            offset: 0.25,
          },
        },
        anchorStatus: "valid",
        percentage: 25,
        completedAt: null,
        version: 2,
      },
    });
    expect(view.resume).toEqual({
      state: "available",
      chapterNumber: 3,
      percentage: 25,
      anchorStatus: "valid",
    });
  });

  it("keeps a retained history that is no longer eligible apart", () => {
    const view = projectLibraryEntry({
      ...availableEntry,
      resume: {
        state: "unavailable",
        historyPresent: true,
        completed: false,
      },
    });
    expect(view.resume).toEqual({
      state: "unavailable",
      chapterNumber: null,
      percentage: null,
      anchorStatus: null,
    });
  });

  it("drops every withheld field of an unavailable entry", () => {
    const view = projectLibraryEntry(unavailableEntry);
    expect(view).toEqual({
      workId: unavailableEntry.workId,
      savedAt: unavailableEntry.savedAt,
      availability: "unavailable",
      title: null,
      slug: null,
      contentType: null,
      storyStatus: null,
      coverPath: null,
      latestChapterNumber: null,
      latestChapterTitle: null,
      resume: {
        state: "none",
        chapterNumber: null,
        percentage: null,
        anchorStatus: null,
      },
    });
    expect(JSON.stringify(view)).not.toContain("Example Work");
  });

  it("reports an absent latest Chapter as null instead of a placeholder", () => {
    const view = projectLibraryEntry({
      ...availableEntry,
      latestChapter: null,
    });
    expect(view.latestChapterNumber).toBeNull();
    expect(view.latestChapterTitle).toBeNull();
  });
});

describe("library totals and emptiness", () => {
  it("keeps the whole-library totals explicit", () => {
    expect(projectLibraryTotals(totals)).toEqual(totals);
  });

  it("separates an empty library from a filtered-empty selection", () => {
    const emptyView = projectLibraryEntry(unavailableEntry);
    expect(isLibraryListEmpty([], projectLibraryTotals(totals))).toBe(false);
    expect(isLibraryListFilteredEmpty([], projectLibraryTotals(totals))).toBe(
      true,
    );
    expect(
      isLibraryListEmpty(
        [],
        projectLibraryTotals({
          bookmarkCount: 0,
          availableIllustratedCount: 0,
          availableTextCount: 0,
          unavailableCount: 0,
        }),
      ),
    ).toBe(true);
    expect(
      isLibraryListFilteredEmpty([emptyView], projectLibraryTotals(totals)),
    ).toBe(false);
  });
});

describe("personal state projection", () => {
  const saved: PersonalWorkState = {
    workId: "11111111-1111-4111-8111-111111111111",
    availability: "available",
    bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
    rating: { score: 4 },
  };

  it("keeps the caller's own saved date and score", () => {
    expect(projectPersonalState(saved)).toEqual({
      workId: saved.workId,
      availability: "available",
      savedAt: "2026-11-02T10:00:00.000Z",
      score: 4,
    });
    expect(isLibrarySaved(saved)).toBe(true);
    expect(isLibraryRated(saved)).toBe(true);
  });

  it("reports an unknown state with neither relation", () => {
    const unknown: PersonalWorkState = {
      workId: "11111111-1111-4111-8111-111111111111",
      availability: "unknown",
      bookmark: null,
      rating: null,
    };
    expect(projectPersonalState(unknown)).toEqual({
      workId: unknown.workId,
      availability: "unknown",
      savedAt: null,
      score: null,
    });
    expect(isLibrarySaved(unknown)).toBe(false);
    expect(isLibraryRated(unknown)).toBe(false);
  });
});

describe("library access state", () => {
  it("starts a new personal scope when the session changes", () => {
    expect(librarySessionStartsNewScope("user-a:1", "user-b:2")).toBe(true);
    expect(librarySessionStartsNewScope("user-a:1", "user-a:1")).toBe(false);
    expect(librarySessionStartsNewScope(null, "user-a:1")).toBe(true);
    expect(librarySessionStartsNewScope(null, null)).toBe(false);
  });

  it("starts with no pending, denied or uncertain outcome", () => {
    expect(initialLibraryAccessState).toEqual({
      pending: false,
      denied: false,
      uncertain: false,
    });
  });

  it("keeps an uncertain outcome separate from a confirmed failure", () => {
    expect(libraryAccessState({ uncertain: true })).toEqual({
      pending: false,
      denied: false,
      uncertain: true,
    });
    expect(libraryAccessState({ denied: true })).toEqual({
      pending: false,
      denied: true,
      uncertain: false,
    });
  });
});
