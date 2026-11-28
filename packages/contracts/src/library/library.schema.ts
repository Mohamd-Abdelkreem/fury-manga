import { readerResumeSchema } from "../reader/reader.schema.ts";
import { z } from "zod";

import {
  catalogChapterSchema,
  contentIdSchema,
  contentSlugSchema,
  contentTimestampSchema,
  storyStatusSchema,
  workTypeSchema,
  type WorkType,
} from "../content/content.schema.ts";
import {
  paginationMetaSchema,
  paginationQuerySchema,
  successEnvelopeSchema,
} from "../http/http.schema.ts";

export const LIBRARY_PAGE_SIZE = 25;
export const LIBRARY_SUMMARY_PREVIEW_LIMIT = 3;

/**
 * The bound of the search. It is the bound of the shared contract, so a field that
 * follows it never asks the server for a selection that the server would refuse.
 */
export const LIBRARY_SEARCH_MAX_LENGTH = 100;

/**
 * The library page size is fixed, so the largest addressable page is derived from
 * the offset bound instead of the unrelated public catalog page cap.
 */
const LIBRARY_MAX_PAGE =
  Math.floor(Number.MAX_SAFE_INTEGER / LIBRARY_PAGE_SIZE) + 1;

const hasControlCharacter = (value: string): boolean => {
  for (const character of value) {
    const code = character.codePointAt(0) ?? 0;
    if (code < 32 || code === 127) return true;
  }
  return false;
};

const normalizeText = (value: string): string => value.trim().normalize("NFC");

const libraryTitleSchema = z
  .string()
  .transform(normalizeText)
  .pipe(
    z
      .string()
      .min(1)
      .max(200)
      .refine((value) => !hasControlCharacter(value), {
        message: "must not contain control characters",
      }),
  );

const librarySearchSchema = z
  .string()
  .refine((query) => !hasControlCharacter(query), {
    message: "must not contain control characters",
  })
  .transform(normalizeText)
  .pipe(z.string().max(LIBRARY_SEARCH_MAX_LENGTH))
  .transform((query) => (query === "" ? undefined : query))
  .optional();

const libraryPageSchema = paginationQuerySchema.shape.page.pipe(
  z.number().int().min(1).max(LIBRARY_MAX_PAGE),
);

export const libraryContentFamilySchema = z.enum([
  "all",
  "illustrated",
  "text",
]);

export const libraryListQuerySchema = z
  .object({
    q: librarySearchSchema,
    contentType: libraryContentFamilySchema.default("all"),
    status: z
      .enum([
        "all",
        "ongoing",
        "completed",
        "hiatus",
        "cancelled",
        "unavailable",
      ])
      .default("all"),
    sort: z
      .enum(["default", "title-asc", "title-desc", "status"])
      .default("default"),
    page: libraryPageSchema,
  })
  .strict()
  .transform(({ q, ...selection }) => ({
    ...selection,
    ...(q === undefined ? {} : { q }),
  }));

/**
 * A bodyless operation accepts no body at all. An explicit body, including an
 * explicit null, is rejected rather than treated as empty.
 */
export const libraryBodylessSchema = z.undefined({
  error: "This operation does not accept a request body.",
});

/**
 * Every canonical Work type belongs to exactly one content family. The API filters
 * on that classification and the browser labels a saved Work with it, so the rule
 * lives in the shared contract instead of in each consumer.
 */
export const LIBRARY_TEXT_WORK_TYPES: readonly WorkType[] = [
  "novel",
  "text-story",
];

export const LIBRARY_ILLUSTRATED_WORK_TYPES: readonly WorkType[] = [
  "manga",
  "manhwa",
  "manhua",
  "comics",
];

export const libraryContentFamilyOf = (
  workType: WorkType,
): LibraryWorkFamily =>
  LIBRARY_TEXT_WORK_TYPES.includes(workType) ? "text" : "illustrated";

export const workRatingBodySchema = z
  .object({
    score: z.number().int().min(1).max(5),
  })
  .strict();

export const ratingAggregateSchema = z
  .object({
    count: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
    average: z.number().min(1).max(5).nullable(),
  })
  .strict()
  .refine(
    (aggregate) =>
      aggregate.average === null || Number.isFinite(aggregate.average),
    { message: "average must be a finite number", path: ["average"] },
  )
  .refine(
    (aggregate) => (aggregate.count === 0) === (aggregate.average === null),
    {
      message: "average must be null exactly when no vote exists",
      path: ["average"],
    },
  );

export const bookmarkStateSchema = z
  .object({
    savedAt: contentTimestampSchema,
  })
  .strict();

export const ratingStateSchema = z
  .object({
    score: z.number().int().min(1).max(5),
  })
  .strict();

export const personalWorkStateSchema = z
  .object({
    workId: contentIdSchema,
    availability: z.enum(["available", "unavailable", "unknown"]),
    bookmark: bookmarkStateSchema.nullable(),
    rating: ratingStateSchema.nullable(),
    resume: readerResumeSchema.optional(),
  })
  .strict()
  .refine(
    (state) =>
      state.availability !== "unknown" ||
      (state.bookmark === null && state.rating === null),
    {
      message:
        "unknown availability requires both personal relations to be absent",
      path: ["availability"],
    },
  )
  .refine(
    (state) =>
      state.availability !== "unavailable" ||
      state.bookmark !== null ||
      state.rating !== null,
    {
      message: "unavailable availability requires at least one owned relation",
      path: ["availability"],
    },
  );

const libraryWorkSchema = z
  .object({
    slug: contentSlugSchema,
    title: libraryTitleSchema,
    type: workTypeSchema,
    storyStatus: storyStatusSchema,
    coverPath: z.string().max(200),
  })
  .strict()
  .refine(
    (work) => work.coverPath === `/api/v1/content/works/${work.slug}/cover`,
    {
      path: ["coverPath"],
      message: "must identify this work's public cover",
    },
  );

const availableLibraryEntrySchema = z
  .object({
    availability: z.literal("available"),
    workId: contentIdSchema,
    savedAt: contentTimestampSchema,
    work: libraryWorkSchema,
    latestChapter: catalogChapterSchema.nullable(),
    resume: readerResumeSchema.optional(),
  })
  .strict();

const unavailableLibraryEntrySchema = z
  .object({
    availability: z.literal("unavailable"),
    workId: contentIdSchema,
    savedAt: contentTimestampSchema,
    resume: readerResumeSchema.optional(),
  })
  .strict();

export const libraryEntrySchema = z.discriminatedUnion("availability", [
  availableLibraryEntrySchema,
  unavailableLibraryEntrySchema,
]);

export const libraryTotalsSchema = z
  .object({
    bookmarkCount: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
    availableIllustratedCount: z
      .number()
      .int()
      .min(0)
      .max(Number.MAX_SAFE_INTEGER),
    availableTextCount: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
    unavailableCount: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  })
  .strict()
  .refine(
    (totals) =>
      totals.availableIllustratedCount +
        totals.availableTextCount +
        totals.unavailableCount ===
      totals.bookmarkCount,
    {
      message: "availability subtotals must sum to the whole saved count",
      path: ["bookmarkCount"],
    },
  );

export const libraryListDataSchema = z
  .object({
    items: z.array(libraryEntrySchema).max(LIBRARY_PAGE_SIZE),
    pagination: paginationMetaSchema.safeExtend({
      limit: z.literal(LIBRARY_PAGE_SIZE),
    }),
    totals: libraryTotalsSchema,
  })
  .strict();

export const librarySummaryDataSchema = z
  .object({
    bookmarkCount: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
    ratingCount: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
    savedWorks: z.array(libraryEntrySchema).max(LIBRARY_SUMMARY_PREVIEW_LIMIT),
    ownedGiftCount: z
      .number()
      .int()
      .nonnegative()
      .max(Number.MAX_SAFE_INTEGER)
      .optional(),
    unreadNotificationCount: z
      .number()
      .int()
      .nonnegative()
      .max(Number.MAX_SAFE_INTEGER)
      .optional(),
  })
  .strict();

// Shared consumers may also receive the prior summary from an older server.
export const libraryDashboardSummaryDataSchema =
  librarySummaryDataSchema.required({
    ownedGiftCount: true,
    unreadNotificationCount: true,
  });

export const bookmarkDataSchema = z
  .object({
    workId: contentIdSchema,
    bookmark: bookmarkStateSchema,
  })
  .strict();

export const bookmarkRemovalDataSchema = z
  .object({
    workId: contentIdSchema,
    bookmark: z.null(),
  })
  .strict();

export const workRatingDataSchema = z
  .object({
    workId: contentIdSchema,
    rating: ratingStateSchema,
    aggregate: ratingAggregateSchema,
  })
  .strict();

export const publicWorkRatingDataSchema = z
  .object({
    workSlug: contentSlugSchema,
    aggregate: ratingAggregateSchema,
  })
  .strict();

const hasMatchingLibraryPagination = (
  envelope: Readonly<{
    data: Readonly<{ pagination: z.infer<typeof paginationMetaSchema> }>;
    paginationMeta?: z.infer<typeof paginationMetaSchema> | undefined;
  }>,
): boolean => {
  const topLevel = envelope.paginationMeta;
  return (
    topLevel === undefined ||
    paginationMetaSchema
      .keyof()
      .options.every((key) => topLevel[key] === envelope.data.pagination[key])
  );
};

export const libraryListResponseSchema = successEnvelopeSchema
  .safeExtend({
    statusCode: z.literal(200),
    data: libraryListDataSchema,
  })
  .refine(hasMatchingLibraryPagination, {
    path: ["paginationMeta"],
    message: "must match data.pagination",
  });

export const librarySummaryResponseSchema = successEnvelopeSchema.safeExtend({
  statusCode: z.literal(200),
  data: librarySummaryDataSchema,
});

export const bookmarkResponseSchema = successEnvelopeSchema.safeExtend({
  statusCode: z.literal(200),
  data: bookmarkDataSchema,
});

export const bookmarkRemovalResponseSchema = successEnvelopeSchema.safeExtend({
  statusCode: z.literal(200),
  data: bookmarkRemovalDataSchema,
});

export const workRatingResponseSchema = successEnvelopeSchema.safeExtend({
  statusCode: z.literal(200),
  data: workRatingDataSchema,
});

export const publicWorkRatingResponseSchema = successEnvelopeSchema.safeExtend({
  statusCode: z.literal(200),
  data: publicWorkRatingDataSchema,
});

/**
 * The library family owns the stable failure codes its operations can answer with. A
 * personal write can lose a race in a way no public content operation can, so the
 * conflict carries its own code beside the shared HTTP vocabulary.
 */
export const libraryHttpErrorCodeSchema = z
  .enum([
    "VALIDATION_ERROR",
    "BAD_REQUEST",
    "UNAUTHORIZED",
    "FORBIDDEN",
    "NOT_FOUND",
    "LIBRARY_WRITE_CONFLICT",
    "PAYLOAD_TOO_LARGE",
    "RATE_LIMIT_EXCEEDED",
    "INTERNAL_SERVER_ERROR",
    "SERVICE_UNAVAILABLE",
  ])
  .meta({ id: "LibraryHttpErrorCode" });

export type LibraryListQueryInput = z.input<typeof libraryListQuerySchema>;
export type LibraryListQuery = z.output<typeof libraryListQuerySchema>;
export type LibraryContentFamily = z.infer<typeof libraryContentFamilySchema>;
export type LibraryWorkFamily = Exclude<LibraryContentFamily, "all">;
export type WorkRatingBody = z.infer<typeof workRatingBodySchema>;
export type RatingAggregate = z.infer<typeof ratingAggregateSchema>;
export type BookmarkState = z.infer<typeof bookmarkStateSchema>;
export type RatingState = z.infer<typeof ratingStateSchema>;
export type PersonalWorkState = z.infer<typeof personalWorkStateSchema>;
export type LibraryEntry = z.infer<typeof libraryEntrySchema>;
export type LibraryTotals = z.infer<typeof libraryTotalsSchema>;
export type LibraryListData = z.infer<typeof libraryListDataSchema>;
export type LibrarySummaryData = z.infer<typeof librarySummaryDataSchema>;
export type BookmarkData = z.infer<typeof bookmarkDataSchema>;
export type BookmarkRemovalData = z.infer<typeof bookmarkRemovalDataSchema>;
export type WorkRatingData = z.infer<typeof workRatingDataSchema>;
export type PublicWorkRatingData = z.infer<typeof publicWorkRatingDataSchema>;
export type LibraryHttpErrorCode = z.infer<typeof libraryHttpErrorCodeSchema>;

export type LibraryDashboardSummaryData = z.infer<
  typeof libraryDashboardSummaryDataSchema
>;
