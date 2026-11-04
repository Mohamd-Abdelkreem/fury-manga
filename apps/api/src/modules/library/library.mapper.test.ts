import { libraryEntrySchema, personalWorkStateSchema } from "@fury/contracts";
import { ChapterContentType, StoryStatus, WorkType } from "@fury/database";
import { describe, expect, it } from "vitest";

import { LibraryInvariantException } from "./library.errors.js";
import {
  mapBookmarkData,
  mapBookmarkRemovalData,
  mapLibraryEntries,
  mapLibraryEntry,
  mapLibraryLatestChapter,
  mapPersonalWorkState,
  mapPublicWorkRatingData,
  mapWorkRatingData,
} from "./library.mapper.js";
import { validateRatingAggregate } from "./library.rules.js";
import type { LibraryWorkRow } from "./library.types.js";

const savedAt = new Date("2026-11-02T10:00:00.000Z");

const availableRow: LibraryWorkRow = {
  workId: "11111111-1111-4111-8111-111111111111",
  savedAt,
  availability: "available",
  title: "Example Work",
  slug: "example-work",
  type: WorkType.MANGA,
  storyStatus: StoryStatus.ONGOING,
};

const unavailableRow: LibraryWorkRow = {
  workId: "22222222-2222-4222-8222-222222222222",
  savedAt,
  availability: "unavailable",
  title: "Withdrawn Work",
  slug: "withdrawn-work",
  type: WorkType.NOVEL,
  storyStatus: StoryStatus.COMPLETED,
};

const latestChapter = {
  number: 4,
  title: "Latest Chapter",
  contentType: ChapterContentType.ILLUSTRATED,
  publishedAt: new Date("2026-11-01T10:00:00.000Z"),
};

describe("library entry projection", () => {
  it("projects an available entry with its public Work fields", () => {
    const entry = mapLibraryEntry(availableRow, latestChapter);
    expect(entry).toEqual({
      availability: "available",
      workId: availableRow.workId,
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
    });
    expect(libraryEntrySchema.parse(entry)).toEqual(entry);
  });

  it("projects an available entry without a latest Chapter as an explicit null", () => {
    const entry = mapLibraryEntry(availableRow, null);
    expect(entry).toHaveProperty("latestChapter", null);
    expect(libraryEntrySchema.parse(entry)).toEqual(entry);
  });

  it("keeps the unavailable variant minimal even when the row still carries metadata", () => {
    const entry = mapLibraryEntry(unavailableRow, latestChapter);
    expect(Object.keys(entry).toSorted()).toEqual([
      "availability",
      "savedAt",
      "workId",
    ]);
    expect(entry).toEqual({
      availability: "unavailable",
      workId: unavailableRow.workId,
      savedAt: "2026-11-02T10:00:00.000Z",
    });
    expect(libraryEntrySchema.parse(entry)).toEqual(entry);
  });

  it("refuses to project an available entry that is missing its public fields", () => {
    expect(() =>
      mapLibraryEntry({ ...availableRow, title: null }, null),
    ).toThrow(LibraryInvariantException);
    expect(() =>
      mapLibraryEntry({ ...availableRow, slug: null }, null),
    ).toThrow(LibraryInvariantException);
    expect(() =>
      mapLibraryEntry({ ...availableRow, type: null }, null),
    ).toThrow(LibraryInvariantException);
    expect(() =>
      mapLibraryEntry({ ...availableRow, storyStatus: null }, null),
    ).toThrow(LibraryInvariantException);
  });
});

describe("personal state projection", () => {
  it("projects an unknown state with neither relation", () => {
    const state = mapPersonalWorkState(availableRow.workId, "unknown", {
      savedAt: null,
      score: null,
    });
    expect(state).toEqual({
      workId: availableRow.workId,
      availability: "unknown",
      bookmark: null,
      rating: null,
    });
    expect(personalWorkStateSchema.parse(state)).toEqual(state);
  });

  it("refuses to hide an owned relation behind an unknown state", () => {
    expect(() =>
      mapPersonalWorkState(availableRow.workId, "unknown", {
        savedAt,
        score: null,
      }),
    ).toThrow(LibraryInvariantException);
    expect(() =>
      mapPersonalWorkState(availableRow.workId, "unknown", {
        savedAt: null,
        score: 4,
      }),
    ).toThrow(LibraryInvariantException);
  });

  it("projects an available state with the caller's own relations", () => {
    const state = mapPersonalWorkState(availableRow.workId, "available", {
      savedAt,
      score: 4,
    });
    expect(state).toEqual({
      workId: availableRow.workId,
      availability: "available",
      bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
      rating: { score: 4 },
    });
    expect(personalWorkStateSchema.parse(state)).toEqual(state);
  });

  it("allows an available state without any owned relation", () => {
    const state = mapPersonalWorkState(availableRow.workId, "available", {
      savedAt: null,
      score: null,
    });
    expect(state).toEqual({
      workId: availableRow.workId,
      availability: "available",
      bookmark: null,
      rating: null,
    });
    expect(personalWorkStateSchema.parse(state)).toEqual(state);
  });

  it("requires an unavailable state to keep an owned relation", () => {
    const state = mapPersonalWorkState(availableRow.workId, "unavailable", {
      savedAt: null,
      score: 5,
    });
    expect(state).toEqual({
      workId: availableRow.workId,
      availability: "unavailable",
      bookmark: null,
      rating: { score: 5 },
    });
    expect(personalWorkStateSchema.parse(state)).toEqual(state);
    expect(() =>
      mapPersonalWorkState(availableRow.workId, "unavailable", {
        savedAt: null,
        score: null,
      }),
    ).toThrow(LibraryInvariantException);
  });
});

describe("library command projections", () => {
  it("projects a saved bookmark and its removal", () => {
    expect(mapBookmarkData(availableRow.workId, savedAt)).toEqual({
      workId: availableRow.workId,
      bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
    });
    expect(mapBookmarkRemovalData(availableRow.workId)).toEqual({
      workId: availableRow.workId,
      bookmark: null,
    });
  });

  it("projects the owner's rating with its aggregate", () => {
    const aggregate = validateRatingAggregate(2, 4.5);
    expect(mapWorkRatingData(availableRow.workId, 4, aggregate)).toEqual({
      workId: availableRow.workId,
      rating: { score: 4 },
      aggregate: { count: 2, average: 4.5 },
    });
    expect(() => mapWorkRatingData(availableRow.workId, 0, aggregate)).toThrow(
      LibraryInvariantException,
    );
    expect(() => mapWorkRatingData(availableRow.workId, 6, aggregate)).toThrow(
      LibraryInvariantException,
    );
  });

  it("projects the public aggregate without a Work identifier or rater identity", () => {
    const aggregate = validateRatingAggregate(2, 4.5);
    const projected = mapPublicWorkRatingData("example-work", aggregate);
    expect(projected).toEqual({
      workSlug: "example-work",
      aggregate: { count: 2, average: 4.5 },
    });
    expect(Object.keys(projected).toSorted()).toEqual([
      "aggregate",
      "workSlug",
    ]);
  });
});

describe("library page projection", () => {
  const pageWorkId = "11111111-1111-4111-8111-111111111111";
  const pageChapterId = "33333333-3333-4333-8333-333333333333";

  const pageWork = {
    id: pageWorkId,
    title: "Example Work",
    slug: "example-work",
    type: WorkType.MANGA,
    storyStatus: StoryStatus.ONGOING,
  };

  const pageChapter = {
    id: pageChapterId,
    workId: pageWorkId,
    number: 4,
    title: "Latest Chapter",
    contentType: ChapterContentType.ILLUSTRATED,
    publishedAt: new Date("2026-11-01T10:00:00.000Z"),
  };

  it("joins the loaded records into the available entries", () => {
    const entries = mapLibraryEntries({
      rows: [{ workId: pageWorkId, savedAt, available: true }],
      works: [pageWork],
      latestChapters: [{ workId: pageWorkId, id: pageChapterId }],
      chapters: [pageChapter],
    });

    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      availability: "available",
      workId: pageWorkId,
      savedAt: savedAt.toISOString(),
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
      },
    });
    expect(libraryEntrySchema.safeParse(entries[0]).success).toBe(true);
  });

  it("keeps an unavailable entry minimal even when the loaded records carry its metadata", () => {
    const entries = mapLibraryEntries({
      rows: [{ workId: pageWorkId, savedAt, available: false }],
      works: [pageWork],
      latestChapters: [{ workId: pageWorkId, id: pageChapterId }],
      chapters: [pageChapter],
    });

    expect(entries[0]).toEqual({
      availability: "unavailable",
      workId: pageWorkId,
      savedAt: savedAt.toISOString(),
    });
  });

  it("projects an explicit null latest Chapter when the page has no eligible Chapter", () => {
    const entries = mapLibraryEntries({
      rows: [{ workId: pageWorkId, savedAt, available: true }],
      works: [pageWork],
      latestChapters: [],
      chapters: [],
    });

    expect(entries[0]).toMatchObject({
      availability: "available",
      latestChapter: null,
    });
  });

  it("refuses to project a Chapter without a published date", () => {
    expect(() =>
      mapLibraryLatestChapter({ ...pageChapter, publishedAt: null }),
    ).toThrow(LibraryInvariantException);
  });
});
