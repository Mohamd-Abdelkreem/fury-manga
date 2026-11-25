import {
  readerHttpErrorCodeSchema,
  type ReaderHttpErrorCode,
} from "@fury/contracts";

/**
 * The codes the browser itself produces. They never come from the server, so they
 * are kept apart from the shared server vocabulary.
 */
type ClientReaderErrorCode =
  | "INVALID_RESPONSE"
  | "NETWORK_ERROR"
  | "HTTP_ERROR"
  | "CANCELLED"
  | "ACCESS_FENCED";

export type ReaderErrorCode = ReaderHttpErrorCode | ClientReaderErrorCode;

const CLIENT_READER_ERROR_CODES: readonly ClientReaderErrorCode[] = [
  "INVALID_RESPONSE",
  "NETWORK_ERROR",
  "HTTP_ERROR",
  "CANCELLED",
  "ACCESS_FENCED",
];

const READER_ERROR_CODES: readonly ReaderErrorCode[] = [
  ...readerHttpErrorCodeSchema.options,
  ...CLIENT_READER_ERROR_CODES,
];

export const isReaderErrorCode = (value: string): value is ReaderErrorCode =>
  READER_ERROR_CODES.includes(value as ReaderErrorCode);

/**
 * A transport failure that carries only an allowlisted code, a status and the
 * request id. It never keeps the raw response body, headers or field values, so a
 * failure can be cached or logged without leaking private content.
 */
const READER_FIELD_PATHS = new Set([
  "workSlug",
  "chapterNumber",
  "pageId",
  "visitId",
  "commandId",
  "expectedVersion",
  "contentToken",
  "approximatePercentage",
  "position",
  "readingEdge",
  ...["position", "readingEdge"].flatMap((root) =>
    [
      "kind",
      "pageId",
      "assetId",
      "documentDigest",
      "blockDigest",
      "blockIndex",
      "offset",
      "fraction",
    ].map((field) => `${root}.${field}`),
  ),
]);

export class SafeReaderError extends Error {
  readonly requestId: string;
  readonly fieldPaths: readonly string[];
  readonly retryAfterSeconds: number | null;
  constructor(
    readonly code: ReaderErrorCode,
    readonly statusCode: number,
    requestId = "",
    fieldPaths: readonly string[] = [],
    retryAfterSeconds: number | null = null,
  ) {
    super("The protected reading request could not be completed.");
    this.name = "SafeReaderError";
    this.requestId =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu.test(
        requestId,
      )
        ? requestId
        : "";
    this.fieldPaths = [
      ...new Set(fieldPaths.filter((field) => READER_FIELD_PATHS.has(field))),
    ];
    this.retryAfterSeconds =
      retryAfterSeconds !== null &&
      Number.isInteger(retryAfterSeconds) &&
      retryAfterSeconds > 0 &&
      retryAfterSeconds <= 3600
        ? retryAfterSeconds
        : null;
    delete this.stack;
  }
}

type ReaderSaveFailure =
  | Readonly<{ kind: "conflict"; refreshContent: boolean }>
  | Readonly<{ kind: "rate-limited"; retryAfterSeconds: number }>
  | Readonly<{ kind: "rejected" }>
  | Readonly<{ kind: "uncertain" }>;

const READER_SAVE_REJECTION_STATUS = new Map<ReaderErrorCode, number>([
  ["VALIDATION_ERROR", 400],
  ["BAD_REQUEST", 400],
  ["UNAUTHORIZED", 401],
  ["FORBIDDEN", 403],
  ["NOT_FOUND", 404],
  ["PAYLOAD_TOO_LARGE", 413],
]);

/** Malformed replies cannot prove that the submitted command was rejected. */
export const readerSaveFailure = (error: unknown): ReaderSaveFailure => {
  if (!(error instanceof SafeReaderError)) return { kind: "uncertain" };
  if (
    error.statusCode === 409 &&
    [
      "READING_PROGRESS_CONFLICT",
      "READER_CONTENT_CHANGED",
      "READER_COMMAND_CONFLICT",
    ].includes(error.code)
  )
    return {
      kind: "conflict",
      refreshContent: error.code === "READER_CONTENT_CHANGED",
    };
  if (error.statusCode === 429 && error.code === "RATE_LIMIT_EXCEEDED")
    return {
      kind: "rate-limited",
      retryAfterSeconds: error.retryAfterSeconds ?? 60,
    };
  if (READER_SAVE_REJECTION_STATUS.get(error.code) === error.statusCode)
    return { kind: "rejected" };
  return { kind: "uncertain" };
};
