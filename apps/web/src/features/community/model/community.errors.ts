import {
  communityErrorResponseSchema,
  type CommunityConflictCode,
  type CommunityOperation,
} from "@fury/contracts";
import { AxiosHeaders, isAxiosError } from "axios";
import type { z } from "zod";

type ReadOperation =
  | "listDiscussion"
  | "listViewerDiscussion"
  | "getReceipt"
  | "listAdminComments"
  | "listAdminReports"
  | "listFilterChoices"
  | "getAdminComment"
  | "getAdminReport"
  | "listHistory";

export type CommunityRequest =
  ReadOperation | CommunityOperation | "closeAttempt";

type ErrorCode =
  | z.output<typeof communityErrorResponseSchema>["code"]
  | "LOCAL_VALIDATION"
  | "INVALID_RESPONSE"
  | "TRANSPORT_FAILURE"
  | "ACCESS_CHANGED"
  | "OFFLINE"
  | "PENDING_COMMAND";

export class CommunityError extends Error {
  constructor(
    readonly operation: CommunityRequest,
    readonly code: ErrorCode,
    readonly certainty:
      "not-dispatched" | "rejected" | "rolled-back" | "uncertain",
    readonly status = 0,
    readonly fields: readonly string[] = [],
    readonly retryAfterSeconds: number | null = null,
  ) {
    super(code);
    this.name = "CommunityError";
    delete this.stack;
  }
}

const bodyFields: Partial<Record<CommunityRequest, readonly string[]>> = {
  createComment: ["commandId", "text"],
  editComment: ["commandId", "text", "expectedVersion"],
  deleteOwnComment: ["commandId", "expectedVersion"],
  setLike: ["commandId", "liked", "expectedLikeVersion"],
  fileReport: ["commandId", "expectedVersion", "reason", "description"],
  closeAttempt: ["operation"],
  listAdminComments: [
    "page",
    "q",
    "workId",
    "chapterId",
    "visibility",
    "reported",
  ],
  listAdminReports: ["page", "q", "commentId", "status", "reason"],
  listFilterChoices: ["page", "q", "kind", "workId"],
  setVisibility: ["commandId", "expectedVersion", "visibility", "reason"],
  startReview: ["commandId", "expectedVersion"],
  dismissReport: ["commandId", "expectedVersion", "note"],
  resolveReports: [
    "commandId",
    "reviewed",
    "outcome",
    "expectedCommentVersion",
    "note",
  ],
};

const targetReads = new Set<CommunityRequest>([
  "listDiscussion",
  "listViewerDiscussion",
  "getAdminComment",
  "getAdminReport",
  "listHistory",
]);
const otherReads = new Set<CommunityRequest>([
  "getReceipt",
  "listAdminComments",
  "listAdminReports",
  "listFilterChoices",
]);
export const isCommunityWrite = (operation: CommunityRequest): boolean =>
  !targetReads.has(operation) && !otherReads.has(operation);

function permitsConflict(
  operation: CommunityRequest,
  code: CommunityConflictCode,
): boolean {
  if (!isCommunityWrite(operation)) return false;
  switch (code) {
    case "COMMUNITY_REPORT_ACTIVE":
      return operation === "fileReport";
    case "COMMUNITY_STALE":
      return operation !== "createComment" && operation !== "closeAttempt";
    case "COMMUNITY_COMMAND_CLOSED":
      return operation !== "closeAttempt";
    case "COMMUNITY_COMMAND_MISMATCH":
    case "COMMUNITY_WRITE_ROLLED_BACK":
      return true;
  }
}

function safeFields(
  operation: CommunityRequest,
  paths: readonly string[],
): string[] {
  const fields = new Set<string>();
  for (const path of paths) {
    const [section, field] = path.split(".");
    if (section === "body" && bodyFields[operation] !== undefined) {
      if (field === undefined) fields.add("body");
      else if (
        path === `body.${field}` &&
        bodyFields[operation].includes(field)
      ) {
        fields.add(path);
      } else if (
        operation === "resolveReports" &&
        /^body\.reviewed\.\d+(\.(reportId|version))?$/.test(path)
      ) {
        fields.add("body.reviewed");
      }
    }
    if (
      section === "params" &&
      (field === undefined ||
        [
          "workSlug",
          "chapterId",
          "commentId",
          "reportId",
          "commandId",
        ].includes(field)) &&
      (field === undefined || path === `params.${field}`)
    )
      fields.add(path);
    if (path === "query" || path === "query.page") fields.add(path);
  }
  return [...fields];
}

export function validateCommunityInput<T>(
  operation: CommunityRequest,
  schema: z.ZodType<T>,
  section: "params" | "query" | "body",
  input: unknown,
): T {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const fields = safeFields(
    operation,
    result.error.issues.map(({ path }) => [section, ...path].join(".")),
  );
  throw new CommunityError(
    operation,
    "LOCAL_VALIDATION",
    "not-dispatched",
    0,
    fields,
  );
}

export function classifyCommunityFailure(
  operation: CommunityRequest,
  status: number,
  data: unknown,
  retryAfter: unknown,
): CommunityError {
  const uncertain = isCommunityWrite(operation) ? "uncertain" : "rejected";
  const parsed = communityErrorResponseSchema.safeParse(data);
  if (!parsed.success || parsed.data.statusCode !== status) {
    return new CommunityError(operation, "INVALID_RESPONSE", uncertain, status);
  }
  const result = parsed.data;
  if (
    (result.statusCode === 409 && !permitsConflict(operation, result.code)) ||
    (result.statusCode === 401 && operation === "listDiscussion") ||
    (result.statusCode === 404 &&
      (otherReads.has(operation) || operation === "closeAttempt"))
  ) {
    return new CommunityError(operation, "INVALID_RESPONSE", uncertain, status);
  }
  return new CommunityError(
    operation,
    result.code,
    result.code === "COMMUNITY_WRITE_ROLLED_BACK"
      ? "rolled-back"
      : status >= 500
        ? uncertain
        : "rejected",
    status,
    result.code === "VALIDATION_ERROR"
      ? safeFields(
          operation,
          (result.errors ?? []).map(({ field }) => field),
        )
      : [],
    status === 429 ? readRetryAfterSeconds(retryAfter) : null,
  );
}

function readRetryAfterSeconds(value: unknown): number | null {
  if (typeof value !== "string" || !/^\d+$/.test(value)) return null;
  const seconds = Number(value);
  return Number.isSafeInteger(seconds) ? seconds : null;
}

export function classifyDiscussionSessionFailure(error: unknown) {
  if (!isAxiosError<unknown>(error) || error.response === undefined)
    return null;
  const { status, data, headers } = error.response;
  if (status !== 403 && status !== 429) return null;
  const result = communityErrorResponseSchema.safeParse(data);
  if (!result.success || result.data.statusCode !== status) return null;
  return status === 403
    ? { code: "FORBIDDEN" as const }
    : {
        code: "RATE_LIMIT_EXCEEDED" as const,
        retryAfterSeconds: readRetryAfterSeconds(
          headers instanceof AxiosHeaders
            ? headers.get("Retry-After")
            : headers["retry-after"],
        ),
      };
}
