import { z } from "zod";

import {
  contentIdSchema,
  contentSlugSchema,
  contentTimestampSchema,
  positiveIntegerSchema,
  publicChapterParamsSchema,
  structuredTextDocumentSchema,
  workTypeSchema,
} from "../content/content.schema.ts";
import {
  errorEnvelopeSchema,
  successEnvelopeSchema,
} from "../http/http.schema.ts";

/**
 * The P04 content bounds the reader reuses. A reader request never addresses more
 * illustrated pages or text blocks than one persisted chapter can hold.
 */
export const READER_MAX_PAGES = 500;
export const READER_MAX_TEXT_BLOCKS = 500;

/**
 * A content token or block digest is the server's SHA-256 over the canonical
 * representation. The browser only ever echoes a digest the server issued, so the
 * shared shape is exactly 64 lowercase hexadecimal characters.
 */
export const readerDigestSchema = z
  .string()
  .regex(/^[0-9a-f]{64}$/u, "must be 64 lowercase hexadecimal characters");

/**
 * A relative position inside one illustrated page or one text block. A Zod number
 * rejects a non-finite value, so the boundary requirement that an offset is
 * finite is satisfied here as well as by the inclusive range.
 */
const readerOffsetSchema = z.number().min(0).max(1);

/**
 * The bounded approximate reading percentage. It is a browser measurement rather
 * than proof of consumption, so it stays inside a finite 0-100 range.
 */
const readerPercentageSchema = z.number().min(0).max(100);

const readerIllustratedLocatorSchema = z.strictObject({
  kind: z.literal("illustrated"),
  pageId: contentIdSchema,
  assetId: contentIdSchema,
  offset: readerOffsetSchema,
  anchorOffset: readerOffsetSchema.optional(),
});

const readerTextLocatorSchema = z.strictObject({
  kind: z.literal("text"),
  documentDigest: readerDigestSchema,
  blockIndex: z
    .number()
    .int()
    .min(0)
    .max(READER_MAX_TEXT_BLOCKS - 1),
  blockDigest: readerDigestSchema,
  offset: readerOffsetSchema,
  anchorOffset: readerOffsetSchema.optional(),
});

/**
 * A leading useful location inside one chapter. anchorOffset measures the
 * viewport top within the leading element. Existing records use offset, the
 * fraction reached from the viewport bottom. The illustrated variant carries no
 * page index because the server recomputes the current order of a still-bound
 * page instead of trusting a saved index.
 */
export const readerLocatorSchema = z.discriminatedUnion("kind", [
  readerIllustratedLocatorSchema,
  readerTextLocatorSchema,
]);

const readerIllustratedReadingEdgeSchema = z.strictObject({
  kind: z.literal("illustrated"),
  pageId: contentIdSchema,
  assetId: contentIdSchema,
  fraction: readerOffsetSchema,
});

const readerTextReadingEdgeSchema = z.strictObject({
  kind: z.literal("text"),
  blockIndex: z
    .number()
    .int()
    .min(0)
    .max(READER_MAX_TEXT_BLOCKS - 1),
  fraction: readerOffsetSchema,
});

/**
 * The trailing reached content of a save command. The illustrated variant names
 * the reached page and its asset binding; the text variant names the reached
 * canonical block.
 */
export const readerReadingEdgeSchema = z.discriminatedUnion("kind", [
  readerIllustratedReadingEdgeSchema,
  readerTextReadingEdgeSchema,
]);

/**
 * A bodyless reader operation accepts no body at all. An explicit body, including
 * an explicit null, is rejected rather than treated as empty.
 */
export const readerBodylessSchema = z.undefined({
  error: "This operation does not accept a request body.",
});

/**
 * The reader route carries the same Work slug and canonical Chapter number as the
 * public chapter route, so it reuses that route's parsers instead of defining a
 * second slug/number grammar.
 */
export const readerWorkParamsSchema = z.strictObject({
  workSlug: contentSlugSchema,
});

export const readerChapterParamsSchema = publicChapterParamsSchema;

export const readerPageParamsSchema = publicChapterParamsSchema.extend({
  pageId: contentIdSchema,
});

export const readerPageQuerySchema = z.strictObject({
  assetId: contentIdSchema,
});

/**
 * The strict save command. It carries the immutable command identity, the
 * authoritative base version, the current content token and the reached content.
 * It never carries an actor, a role, a Work authority, a timestamp, a completion
 * flag, a storage path or any other field the server owns.
 */
export const readerSaveBodySchema = z
  .strictObject({
    commandId: z.uuid(),
    expectedVersion: z.number().int().min(0),
    contentToken: readerDigestSchema,
    position: readerLocatorSchema,
    readingEdge: readerReadingEdgeSchema,
    approximatePercentage: readerPercentageSchema,
  })
  .refine((body) => body.position.kind === body.readingEdge.kind, {
    message: "position and readingEdge must describe the same content kind",
    path: ["readingEdge"],
  });

/**
 * The deliberate visit command. It carries the client visit identity only.
 */
export const readerOpenBodySchema = z.strictObject({
  visitId: z.uuid(),
});

const readerProgressNoneSchema = z.strictObject({
  state: z.literal("none"),
});

/**
 * An acknowledged saved position. A changed anchor keeps the authoritative version
 * and stays a saved state rather than falling back to "none".
 */
export const readerProgressSavedSchema = z.strictObject({
  state: z.literal("saved"),
  chapterId: contentIdSchema,
  workSlug: contentSlugSchema,
  version: z.number().int().min(1),
  lastCommandId: z.uuid(),
  locator: readerLocatorSchema,
  percentage: readerPercentageSchema,
  completedAt: contentTimestampSchema.nullable(),
  updatedAt: contentTimestampSchema,
  anchorStatus: z.enum(["valid", "changed"]),
});

export const readerProgressSchema = z.discriminatedUnion("state", [
  readerProgressNoneSchema,
  readerProgressSavedSchema,
]);

/**
 * The outcome of a save command. A replayed acknowledgement and an unchanged state
 * are distinct from a newly accepted change.
 */
export const readerSaveOutcomeSchema = z.enum([
  "saved",
  "unchanged",
  "replayed",
]);

export const readerSaveDataSchema = z.strictObject({
  outcome: readerSaveOutcomeSchema,
  progress: readerProgressSavedSchema,
});

/**
 * The visit acknowledgement carries the visit identity and the server occurrence
 * time only. It is not a reader activity total.
 */
export const readerOpenDataSchema = z.strictObject({
  visitId: z.uuid(),
  occurredAt: contentTimestampSchema,
});

const readerResumeNoneSchema = z.strictObject({
  state: z.literal("none"),
});

const readerResumeDestinationSchema = z.strictObject({
  chapterId: contentIdSchema,
  chapterNumber: positiveIntegerSchema,
  locator: readerLocatorSchema.nullable(),
});

const readerResumeAvailableSchema = z.strictObject({
  state: z.literal("available"),
  workSlug: contentSlugSchema,
  destination: readerResumeDestinationSchema,
  anchorStatus: z.enum(["valid", "changed"]),
  percentage: readerPercentageSchema,
  completedAt: contentTimestampSchema.nullable(),
  version: z.number().int().min(1),
});

/**
 * Retained history whose Work or Chapter is no longer eligible. It states only
 * that history exists and whether it completed; it never carries a title, a body,
 * a locator, a content token or an alternate destination.
 */
const readerResumeUnavailableSchema = z.strictObject({
  state: z.literal("unavailable"),
  historyPresent: z.literal(true),
  completed: z.boolean(),
});

export const readerResumeSchema = z.discriminatedUnion("state", [
  readerResumeNoneSchema,
  readerResumeAvailableSchema,
  readerResumeUnavailableSchema,
]);

const readerChapterSummarySchema = z.strictObject({
  chapterNumber: positiveIntegerSchema,
  title: z.string().min(1).max(200),
});

const readerPageDescriptorSchema = z.strictObject({
  pageId: contentIdSchema,
  assetId: contentIdSchema,
  width: positiveIntegerSchema,
  height: positiveIntegerSchema,
  byteLength: positiveIntegerSchema,
});

const readerTextBlockDescriptorSchema = z.strictObject({
  index: z
    .number()
    .int()
    .min(0)
    .max(READER_MAX_TEXT_BLOCKS - 1),
  digest: readerDigestSchema,
});

const readerIllustratedContentSchema = z.strictObject({
  contentType: z.literal("illustrated"),
  pages: z.array(readerPageDescriptorSchema).max(READER_MAX_PAGES),
});

/**
 * Text content reuses the existing canonical structured document instead of
 * defining a second text format. The document and block digests are the server
 * values a location is verified against.
 */
const readerTextContentSchema = z.strictObject({
  contentType: z.literal("text"),
  document: structuredTextDocumentSchema,
  documentDigest: readerDigestSchema,
  blocks: z.array(readerTextBlockDescriptorSchema).max(READER_MAX_TEXT_BLOCKS),
});

export const readerContentSchema = z.discriminatedUnion("contentType", [
  readerIllustratedContentSchema,
  readerTextContentSchema,
]);

/**
 * The reader descriptor carries the identity and displayed data the existing shell
 * needs, the current content token and the neighbouring eligible Chapter
 * summaries. It carries no private page URL and no unbounded Chapter list.
 */
export const readerDescriptorSchema = z.strictObject({
  workSlug: contentSlugSchema,
  workTitle: z.string().min(1).max(200),
  workType: workTypeSchema,
  authorName: z.string().min(1).max(150).nullable(),
  chapterId: contentIdSchema,
  chapterNumber: positiveIntegerSchema,
  chapterTitle: z.string().min(1).max(200),
  contentToken: readerDigestSchema,
  previousChapter: readerChapterSummarySchema.nullable(),
  nextChapter: readerChapterSummarySchema.nullable(),
  content: readerContentSchema,
});

export const readerDescriptorResponseSchema = successEnvelopeSchema.safeExtend({
  statusCode: z.literal(200),
  data: readerDescriptorSchema,
});

export const readerProgressResponseSchema = successEnvelopeSchema.safeExtend({
  statusCode: z.literal(200),
  data: readerProgressSchema,
});

export const readerSaveResponseSchema = successEnvelopeSchema.safeExtend({
  statusCode: z.literal(200),
  data: readerSaveDataSchema,
});

export const readerOpenCreatedResponseSchema = successEnvelopeSchema.safeExtend(
  {
    statusCode: z.literal(201),
    data: readerOpenDataSchema,
  },
);

export const readerOpenReplayedResponseSchema =
  successEnvelopeSchema.safeExtend({
    statusCode: z.literal(200),
    data: readerOpenDataSchema,
  });

export const readerResumeResponseSchema = successEnvelopeSchema.safeExtend({
  statusCode: z.literal(200),
  data: readerResumeSchema,
});

/**
 * The reader owns the failure codes its operations can answer with. The existing
 * HTTP vocabulary keeps its real source values, and the reader adds no separate
 * validation code and no parallel error shape.
 */
export const readerHttpErrorCodeSchema = z
  .enum([
    "VALIDATION_ERROR",
    "BAD_REQUEST",
    "UNAUTHORIZED",
    "FORBIDDEN",
    "NOT_FOUND",
    "READING_PROGRESS_CONFLICT",
    "READER_CONTENT_CHANGED",
    "READER_COMMAND_CONFLICT",
    "READER_VISIT_CONFLICT",
    "READER_CONTENT_UNAVAILABLE",
    "PAYLOAD_TOO_LARGE",
    "RATE_LIMIT_EXCEEDED",
    "INTERNAL_SERVER_ERROR",
    "SERVICE_UNAVAILABLE",
  ])
  .meta({ id: "ReaderHttpErrorCode" });

export const readerErrorResponseSchema = errorEnvelopeSchema.safeExtend({
  code: readerHttpErrorCodeSchema,
});

export type ReaderDigest = z.infer<typeof readerDigestSchema>;
export type ReaderLocator = z.infer<typeof readerLocatorSchema>;
export type ReaderReadingEdge = z.infer<typeof readerReadingEdgeSchema>;
export type ReaderSaveBody = z.infer<typeof readerSaveBodySchema>;
export type ReaderOpenBody = z.infer<typeof readerOpenBodySchema>;
export type ReaderProgress = z.infer<typeof readerProgressSchema>;
export type ReaderProgressSaved = z.infer<typeof readerProgressSavedSchema>;
export type ReaderSaveOutcome = z.infer<typeof readerSaveOutcomeSchema>;
export type ReaderSaveData = z.infer<typeof readerSaveDataSchema>;
export type ReaderOpenData = z.infer<typeof readerOpenDataSchema>;
export type ReaderResume = z.infer<typeof readerResumeSchema>;
export type ReaderContent = z.infer<typeof readerContentSchema>;
export type ReaderDescriptor = z.infer<typeof readerDescriptorSchema>;
export type ReaderHttpErrorCode = z.infer<typeof readerHttpErrorCodeSchema>;

export type ReaderPageQuery = z.infer<typeof readerPageQuerySchema>;
