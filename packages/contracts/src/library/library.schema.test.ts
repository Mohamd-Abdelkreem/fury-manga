import { describe, expect, it } from "vitest";

import { workTypeSchema, type WorkType } from "../content/content.schema.ts";
import {
  LIBRARY_ILLUSTRATED_WORK_TYPES,
  LIBRARY_PAGE_SIZE,
  LIBRARY_SUMMARY_PREVIEW_LIMIT,
  LIBRARY_TEXT_WORK_TYPES,
  bookmarkDataSchema,
  bookmarkRemovalDataSchema,
  bookmarkRemovalResponseSchema,
  bookmarkResponseSchema,
  libraryBodylessSchema,
  libraryContentFamilyOf,
  libraryEntrySchema,
  libraryListDataSchema,
  libraryListQuerySchema,
  libraryListResponseSchema,
  librarySummaryDataSchema,
  librarySummaryResponseSchema,
  libraryTotalsSchema,
  personalWorkStateSchema,
  publicWorkRatingDataSchema,
  publicWorkRatingResponseSchema,
  ratingAggregateSchema,
  workRatingBodySchema,
  workRatingDataSchema,
  workRatingResponseSchema,
  type LibraryWorkFamily,
} from "./library.schema.ts";

const firstId = "11111111-1111-4111-8111-111111111111";
const secondId = "22222222-2222-4222-8222-222222222222";
const savedAt = "2026-11-02T10:00:00.000Z";

const availableEntry = {
  availability: "available",
  workId: firstId,
  savedAt,
  work: {
    slug: "example-work",
    title: "Example Work",
    type: "manga",
    storyStatus: "ongoing",
    coverPath: "/api/v1/content/works/example-work/cover",
  },
  latestChapter: {
    number: 3,
    title: "Chapter Three",
    contentType: "illustrated",
    publishedAt: "2026-11-01T10:00:00.000Z",
  },
} as const;

const unavailableEntry = {
  availability: "unavailable",
  workId: secondId,
  savedAt,
} as const;

const pagination = {
  page: 1,
  limit: LIBRARY_PAGE_SIZE,
  total: 1,
  totalPages: 1,
  hasNextPage: false,
  hasPreviousPage: false,
} as const;

const totals = {
  bookmarkCount: 2,
  availableIllustratedCount: 1,
  availableTextCount: 0,
  unavailableCount: 1,
} as const;

describe("library content-family rule", () => {
  it("classifies every canonical Work type by its family", () => {
    const expectedFamily = [
      ["manga", "illustrated"],
      ["manhwa", "illustrated"],
      ["manhua", "illustrated"],
      ["comics", "illustrated"],
      ["novel", "text"],
      ["text-story", "text"],
    ] as const satisfies readonly (readonly [WorkType, LibraryWorkFamily])[];

    for (const [workType, family] of expectedFamily) {
      expect(libraryContentFamilyOf(workType)).toBe(family);
    }
  });

  it("assigns every canonical Work type to exactly one family", () => {
    const canonical = [...workTypeSchema.options].toSorted();
    const classified = [
      ...LIBRARY_ILLUSTRATED_WORK_TYPES,
      ...LIBRARY_TEXT_WORK_TYPES,
    ].toSorted();

    expect(classified).toEqual(canonical);
  });
});

describe("library request contracts", () => {
  it("accepts every editable integer score and rejects every other score shape", () => {
    for (const score of [1, 2, 3, 4, 5]) {
      expect(workRatingBodySchema.safeParse({ score }).success).toBe(true);
    }
    for (const score of [0, 6, -1, 2.5, "3", null, undefined, true]) {
      expect(workRatingBodySchema.safeParse({ score }).success).toBe(false);
    }
  });

  it("rejects any other field in the rating body", () => {
    expect(
      workRatingBodySchema.safeParse({ score: 4, userId: firstId }).success,
    ).toBe(false);
    expect(
      workRatingBodySchema.safeParse({ score: 4, createdAt: savedAt }).success,
    ).toBe(false);
    expect(workRatingBodySchema.safeParse({}).success).toBe(false);
  });

  it("rejects a defined body on bodyless operations, including an empty object", () => {
    expect(libraryBodylessSchema.safeParse(undefined).success).toBe(true);
    expect(libraryBodylessSchema.safeParse(null).success).toBe(false);
    expect(libraryBodylessSchema.safeParse({}).success).toBe(false);
    expect(libraryBodylessSchema.safeParse({ score: 4 }).success).toBe(false);
  });

  it("applies the documented list defaults", () => {
    const parsed = libraryListQuerySchema.parse({});
    expect(parsed).toEqual({
      contentType: "all",
      status: "all",
      sort: "default",
      page: 1,
    });
    expect("q" in parsed).toBe(false);
  });

  it("normalizes the title search and treats a blank search as absent", () => {
    const parsed = libraryListQuerySchema.parse({ q: "  Attack  " });
    expect(parsed.q).toBe("Attack");
    expect(libraryListQuerySchema.parse({ q: "   " }).q).toBeUndefined();
  });

  it("rejects an over-long search and a search with control characters", () => {
    expect(
      libraryListQuerySchema.safeParse({ q: "a".repeat(101) }).success,
    ).toBe(false);
    expect(libraryListQuerySchema.safeParse({ q: "a\u0000b" }).success).toBe(
      false,
    );
  });

  it("accepts the bounded selection vocabulary and rejects unknown values", () => {
    expect(
      libraryListQuerySchema.safeParse({ contentType: "illustrated" }).success,
    ).toBe(true);
    expect(
      libraryListQuerySchema.safeParse({ contentType: "text" }).success,
    ).toBe(true);
    for (const status of [
      "all",
      "ongoing",
      "completed",
      "hiatus",
      "cancelled",
      "unavailable",
    ]) {
      expect(libraryListQuerySchema.safeParse({ status }).success).toBe(true);
    }
    for (const sort of ["default", "title-asc", "title-desc", "status"]) {
      expect(libraryListQuerySchema.safeParse({ sort }).success).toBe(true);
    }
    expect(
      libraryListQuerySchema.safeParse({ contentType: "novel" }).success,
    ).toBe(false);
    expect(
      libraryListQuerySchema.safeParse({ status: "published" }).success,
    ).toBe(false);
    expect(libraryListQuerySchema.safeParse({ sort: "newest" }).success).toBe(
      false,
    );
  });

  it("accepts a decimal page and rejects an unbounded or non-decimal page", () => {
    expect(libraryListQuerySchema.safeParse({ page: "3" }).success).toBe(true);
    expect(libraryListQuerySchema.safeParse({ page: 3 }).success).toBe(true);
    expect(libraryListQuerySchema.safeParse({ page: 0 }).success).toBe(false);
    expect(libraryListQuerySchema.safeParse({ page: "-1" }).success).toBe(
      false,
    );
    expect(libraryListQuerySchema.safeParse({ page: "1.5" }).success).toBe(
      false,
    );
    expect(
      libraryListQuerySchema.safeParse({ page: Number.MAX_SAFE_INTEGER })
        .success,
    ).toBe(false);
  });

  it("rejects unsupported query fields including a client limit", () => {
    expect(libraryListQuerySchema.safeParse({ limit: 10 }).success).toBe(false);
    expect(libraryListQuerySchema.safeParse({ userId: firstId }).success).toBe(
      false,
    );
    expect(libraryListQuerySchema.safeParse({ progress: true }).success).toBe(
      false,
    );
  });
});

describe("library output contracts", () => {
  it("keeps the available entry projection complete and its cover public", () => {
    const parsed = libraryEntrySchema.parse(availableEntry);
    expect(parsed.availability).toBe("available");
    if (parsed.availability !== "available") {
      throw new Error("expected an available library entry");
    }
    expect(parsed.work.coverPath).toBe(
      "/api/v1/content/works/example-work/cover",
    );
    expect(
      libraryEntrySchema.safeParse({
        ...availableEntry,
        work: { ...availableEntry.work, coverPath: "/private/media/asset.png" },
      }).success,
    ).toBe(false);
  });

  it("rejects hidden metadata on the available entry", () => {
    expect(
      libraryEntrySchema.safeParse({
        ...availableEntry,
        synopsis: "hidden",
      }).success,
    ).toBe(false);
    expect(
      libraryEntrySchema.safeParse({
        ...availableEntry,
        work: { ...availableEntry.work, author: "hidden" },
      }).success,
    ).toBe(false);
  });

  it("allows a null latest chapter for an eligible work without one", () => {
    expect(
      libraryEntrySchema.safeParse({
        ...availableEntry,
        latestChapter: null,
      }).success,
    ).toBe(true);
  });

  it("keeps the unavailable entry minimal and rejects any extra field", () => {
    const parsed = libraryEntrySchema.parse(unavailableEntry);
    expect(Object.keys(parsed)).toEqual(["availability", "workId", "savedAt"]);
    for (const hidden of [
      "work",
      "title",
      "slug",
      "coverPath",
      "latestChapter",
    ]) {
      expect(
        libraryEntrySchema.safeParse({ ...unavailableEntry, [hidden]: null })
          .success,
      ).toBe(false);
    }
  });

  it("requires the unknown personal state to carry neither relation", () => {
    expect(
      personalWorkStateSchema.safeParse({
        workId: firstId,
        availability: "unknown",
        bookmark: null,
        rating: null,
      }).success,
    ).toBe(true);
    expect(
      personalWorkStateSchema.safeParse({
        workId: firstId,
        availability: "unknown",
        bookmark: { savedAt },
        rating: null,
      }).success,
    ).toBe(false);
    expect(
      personalWorkStateSchema.safeParse({
        workId: firstId,
        availability: "unknown",
        bookmark: null,
        rating: { score: 4 },
      }).success,
    ).toBe(false);
  });

  it("requires an unavailable personal state to carry an owned relation", () => {
    expect(
      personalWorkStateSchema.safeParse({
        workId: firstId,
        availability: "unavailable",
        bookmark: null,
        rating: null,
      }).success,
    ).toBe(false);
    expect(
      personalWorkStateSchema.safeParse({
        workId: firstId,
        availability: "unavailable",
        bookmark: { savedAt },
        rating: null,
      }).success,
    ).toBe(true);
  });

  it("allows an available personal state without either owned relation", () => {
    expect(
      personalWorkStateSchema.safeParse({
        workId: firstId,
        availability: "available",
        bookmark: null,
        rating: null,
      }).success,
    ).toBe(true);
  });

  it("rejects a non-UUID work identifier in every projection", () => {
    expect(
      personalWorkStateSchema.safeParse({
        workId: "not-a-uuid",
        availability: "unknown",
        bookmark: null,
        rating: null,
      }).success,
    ).toBe(false);
    expect(
      bookmarkDataSchema.safeParse({
        workId: "not-a-uuid",
        bookmark: { savedAt },
      }).success,
    ).toBe(false);
  });

  it("pairs a zero vote count with a null average and a positive count with a mean", () => {
    expect(
      ratingAggregateSchema.safeParse({ count: 0, average: null }).success,
    ).toBe(true);
    expect(
      ratingAggregateSchema.safeParse({ count: 0, average: 4 }).success,
    ).toBe(false);
    expect(
      ratingAggregateSchema.safeParse({ count: 2, average: null }).success,
    ).toBe(false);
    expect(
      ratingAggregateSchema.safeParse({ count: 2, average: 4 }).success,
    ).toBe(true);
    expect(
      ratingAggregateSchema.safeParse({ count: 2, average: 4.25 }).success,
    ).toBe(true);
    expect(
      ratingAggregateSchema.safeParse({ count: 2, average: 5.5 }).success,
    ).toBe(false);
    expect(
      ratingAggregateSchema.safeParse({ count: 2, average: 0.5 }).success,
    ).toBe(false);
    expect(
      ratingAggregateSchema.safeParse({ count: -1, average: null }).success,
    ).toBe(false);
  });

  it("requires the availability subtotals to sum to the whole saved count", () => {
    expect(libraryTotalsSchema.safeParse(totals).success).toBe(true);
    expect(
      libraryTotalsSchema.safeParse({
        ...totals,
        availableTextCount: 1,
      }).success,
    ).toBe(false);
    expect(
      libraryTotalsSchema.safeParse({
        ...totals,
        unavailableCount: 0,
      }).success,
    ).toBe(false);
  });

  it("keeps the summary preview bounded and independent of the bookmark count", () => {
    expect(
      librarySummaryDataSchema.safeParse({
        bookmarkCount: 4,
        ratingCount: 1,
        savedWorks: [availableEntry, unavailableEntry],
      }).success,
    ).toBe(true);
    expect(
      librarySummaryDataSchema.safeParse({
        bookmarkCount: 4,
        ratingCount: 1,
        savedWorks: [availableEntry, unavailableEntry, availableEntry],
      }).success,
    ).toBe(true);
    expect(
      librarySummaryDataSchema.safeParse({
        bookmarkCount: 4,
        ratingCount: 1,
        savedWorks: Array.from(
          { length: LIBRARY_SUMMARY_PREVIEW_LIMIT + 1 },
          () => availableEntry,
        ),
      }).success,
    ).toBe(false);
  });

  it("keeps the list page size fixed", () => {
    expect(
      libraryListDataSchema.safeParse({
        items: [availableEntry],
        pagination,
        totals,
      }).success,
    ).toBe(true);
    expect(
      libraryListDataSchema.safeParse({
        items: [availableEntry],
        pagination: { ...pagination, limit: 12 },
        totals,
      }).success,
    ).toBe(false);
    expect(
      libraryListDataSchema.safeParse({
        items: Array.from(
          { length: LIBRARY_PAGE_SIZE + 1 },
          () => availableEntry,
        ),
        pagination,
        totals,
      }).success,
    ).toBe(false);
  });

  it("distinguishes a bookmark from its removal", () => {
    expect(
      bookmarkDataSchema.safeParse({
        workId: firstId,
        bookmark: { savedAt },
      }).success,
    ).toBe(true);
    expect(
      bookmarkDataSchema.safeParse({ workId: firstId, bookmark: null }).success,
    ).toBe(false);
    expect(
      bookmarkRemovalDataSchema.safeParse({
        workId: firstId,
        bookmark: null,
      }).success,
    ).toBe(true);
    expect(
      bookmarkRemovalDataSchema.safeParse({
        workId: firstId,
        bookmark: { savedAt },
      }).success,
    ).toBe(false);
  });

  it("keeps the public aggregate free of a Work identifier and rater identity", () => {
    expect(
      publicWorkRatingDataSchema.safeParse({
        workSlug: "example-work",
        aggregate: { count: 2, average: 4 },
      }).success,
    ).toBe(true);
    expect(
      publicWorkRatingDataSchema.safeParse({
        workSlug: "example-work",
        aggregate: { count: 2, average: 4 },
        workId: firstId,
      }).success,
    ).toBe(false);
    expect(
      publicWorkRatingDataSchema.safeParse({
        workSlug: "example-work",
        aggregate: { count: 2, average: 4 },
        rating: { score: 5 },
      }).success,
    ).toBe(false);
    expect(
      publicWorkRatingDataSchema.safeParse({
        workSlug: "Example Work",
        aggregate: { count: 2, average: 4 },
      }).success,
    ).toBe(false);
  });

  it("binds the rating response to the owner's vote and its aggregate", () => {
    expect(
      workRatingDataSchema.safeParse({
        workId: firstId,
        rating: { score: 4 },
        aggregate: { count: 1, average: 4 },
      }).success,
    ).toBe(true);
    expect(
      workRatingDataSchema.safeParse({
        workId: firstId,
        rating: { score: 0 },
        aggregate: { count: 1, average: 4 },
      }).success,
    ).toBe(false);
  });
});

describe("library response envelopes", () => {
  const envelope = {
    success: true,
    statusCode: 200,
    message: "ok",
    requestId: "request-1",
    timestamp: "2026-11-02T10:00:00.000Z",
    path: "/api/v1/library/bookmarks",
  } as const;

  it("accepts a matching list envelope and rejects a disagreeing pagination", () => {
    expect(
      libraryListResponseSchema.safeParse({
        ...envelope,
        data: { items: [availableEntry], pagination, totals },
      }).success,
    ).toBe(true);
    expect(
      libraryListResponseSchema.safeParse({
        ...envelope,
        data: { items: [availableEntry], pagination, totals },
        paginationMeta: pagination,
      }).success,
    ).toBe(true);
    expect(
      libraryListResponseSchema.safeParse({
        ...envelope,
        data: { items: [availableEntry], pagination, totals },
        paginationMeta: { ...pagination, total: 9 },
      }).success,
    ).toBe(false);
  });

  it("rejects a non-200 success status on every library envelope", () => {
    const envelopes = [
      {
        schema: libraryListResponseSchema,
        data: { items: [availableEntry], pagination, totals },
      },
      {
        schema: librarySummaryResponseSchema,
        data: {
          bookmarkCount: 2,
          ratingCount: 1,
          savedWorks: [availableEntry, unavailableEntry],
        },
      },
      {
        schema: bookmarkResponseSchema,
        data: { workId: firstId, bookmark: { savedAt } },
      },
      {
        schema: workRatingResponseSchema,
        data: {
          workId: firstId,
          rating: { score: 4 },
          aggregate: { count: 1, average: 4 },
        },
      },
      {
        schema: publicWorkRatingResponseSchema,
        data: {
          workSlug: "example-work",
          aggregate: { count: 0, average: null },
        },
      },
    ];
    for (const { schema, data } of envelopes) {
      expect(
        schema.safeParse({ ...envelope, statusCode: 200, data }).success,
      ).toBe(true);
      expect(
        schema.safeParse({ ...envelope, statusCode: 201, data }).success,
      ).toBe(false);
    }
  });

  it("accepts the summary, bookmark, removal and rating envelopes", () => {
    expect(
      librarySummaryResponseSchema.safeParse({
        ...envelope,
        data: {
          bookmarkCount: 2,
          ratingCount: 1,
          savedWorks: [availableEntry, unavailableEntry],
        },
      }).success,
    ).toBe(true);
    expect(
      bookmarkResponseSchema.safeParse({
        ...envelope,
        data: { workId: firstId, bookmark: { savedAt } },
      }).success,
    ).toBe(true);
    expect(
      bookmarkRemovalResponseSchema.safeParse({
        ...envelope,
        data: { workId: firstId, bookmark: null },
      }).success,
    ).toBe(true);
    expect(
      workRatingResponseSchema.safeParse({
        ...envelope,
        data: {
          workId: firstId,
          rating: { score: 4 },
          aggregate: { count: 1, average: 4 },
        },
      }).success,
    ).toBe(true);
    expect(
      publicWorkRatingResponseSchema.safeParse({
        ...envelope,
        path: "/api/v1/library/works/example-work/rating-summary",
        data: {
          workSlug: "example-work",
          aggregate: { count: 0, average: null },
        },
      }).success,
    ).toBe(true);
  });
});
