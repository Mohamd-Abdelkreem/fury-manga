import { z } from "zod";
import type {
  ZodOpenApiOperationObject,
  ZodOpenApiPathsObject,
} from "zod-openapi";

import {
  chapterDiscussionParamsSchema,
  closeAttemptInputSchema,
  closeAttemptResponseSchema,
  communityCommandParamsSchema,
  communityReceiptResponseSchema,
  communityWriteResponseSchemas,
  createCommentInputSchema,
  deleteOwnCommentInputSchema,
  discussionCommentParamsSchema,
  discussionQuerySchema,
  discussionResponseSchema,
  dismissReportInputSchema,
  editCommentInputSchema,
  errorEnvelopeSchema,
  fileReportInputSchema,
  listAdminCommentsInputSchema,
  listAdminReportsInputSchema,
  listFilterChoicesInputSchema,
  moderationHistoryQuerySchema,
  moderationReadResponseSchemas,
  moderationReportParamsSchema,
  resolveReportsInputSchema,
  setLikeInputSchema,
  setVisibilityInputSchema,
  startReviewInputSchema,
  viewerDiscussionResponseSchema,
  workDiscussionParamsSchema,
  type CommunityConflictCode,
} from "@fury/contracts";

type Audience = "public" | "viewer" | "administrator";
type CommunityOperation = Readonly<{
  operationId: string;
  summary: string;
  audience: Audience;
  response: z.ZodType;
  path?: z.ZodObject;
  query?: z.ZodObject;
  body?: z.ZodType;
  created?: z.ZodType;
  unavailableTarget?: boolean;
  conflicts?: readonly [CommunityConflictCode, ...CommunityConflictCode[]];
}>;

const headersFor = (audience: Audience) => ({
  "Cache-Control": {
    required: true,
    schema: {
      type: "string" as const,
      const: audience === "public" ? "no-store" : "private, no-store",
    },
  },
  "X-Request-Id": { required: true, schema: { type: "string" as const } },
  ...(audience === "public"
    ? {}
    : {
        Vary: {
          required: true,
          description:
            "Includes Authorization and Cookie and preserves Origin when present.",
          schema: { type: "string" as const },
        },
      }),
});

const errorResponse = (
  status: number,
  codes: readonly [string, ...string[]],
  description: string,
) => ({
  description,
  content: {
    "application/json": {
      schema: errorEnvelopeSchema.extend({
        statusCode: z.literal(status),
        code: z.enum(codes),
      }),
    },
  },
});

const operation = ({
  operationId,
  summary,
  audience,
  body,
  response,
  path,
  query,
  created,
  unavailableTarget,
  conflicts,
}: CommunityOperation): ZodOpenApiOperationObject => {
  const headers = headersFor(audience);
  const security =
    audience === "public"
      ? []
      : body === undefined
        ? [{ BearerAuth: [] }]
        : [{ BearerAuth: [], CsrfHeader: [], CsrfCookie: [] }];
  return {
    operationId,
    summary,
    description: [
      ...(audience === "administrator"
        ? ["Requires current ADMIN access."]
        : []),
      body === undefined
        ? "Send this GET without a request body."
        : "Send a JSON body with the matching CSRF header and cookie.",
      ...(query === undefined ? ["Query parameters are rejected."] : []),
    ].join(" "),
    security,
    requestParams: {
      ...(path === undefined ? {} : { path }),
      ...(query === undefined ? {} : { query }),
    },
    ...(body === undefined
      ? {}
      : {
          requestBody: {
            required: true,
            content: { "application/json": { schema: body } },
          },
        }),
    responses: {
      "200": {
        description:
          created === undefined
            ? "Request completed"
            : "Original receipt replayed",
        headers,
        content: { "application/json": { schema: response } },
      },
      ...(created === undefined
        ? {}
        : {
            "201": {
              description: "First command committed",
              headers,
              content: { "application/json": { schema: created } },
            },
          }),
      "400": {
        ...errorResponse(
          400,
          ["BAD_REQUEST", "VALIDATION_ERROR"],
          "Invalid request",
        ),
        headers,
      },
      ...(audience === "public"
        ? {}
        : {
            "401": {
              ...errorResponse(
                401,
                ["UNAUTHORIZED"],
                "Current authenticated account required",
              ),
              headers,
            },
          }),
      "403": {
        ...errorResponse(403, ["FORBIDDEN"], "Request forbidden"),
        headers,
      },
      ...(unavailableTarget === true
        ? {
            "404": {
              ...errorResponse(
                404,
                ["COMMUNITY_UNAVAILABLE"],
                "Requested record unavailable",
              ),
              headers,
            },
          }
        : {}),
      ...(conflicts === undefined
        ? {}
        : {
            "409": {
              ...errorResponse(409, conflicts, "Command conflict"),
              headers,
            },
          }),
      "413": {
        ...errorResponse(413, ["PAYLOAD_TOO_LARGE"], "Request body too large"),
        headers,
      },
      "429": {
        ...errorResponse(429, ["RATE_LIMIT_EXCEEDED"], "Rate limit exceeded"),
        headers: {
          ...headers,
          "Retry-After": {
            description: "Seconds to wait before retrying, when provided.",
            schema: { type: "string" },
          },
        },
      },
      "500": {
        ...errorResponse(
          500,
          ["INTERNAL_SERVER_ERROR"],
          "Unexpected server error",
        ),
        headers,
      },
      "503": {
        ...errorResponse(
          503,
          ["SERVICE_UNAVAILABLE"],
          "Service temporarily unavailable",
        ),
        headers,
      },
    },
  };
};

const newCommandConflicts = [
  "COMMUNITY_COMMAND_MISMATCH",
  "COMMUNITY_COMMAND_CLOSED",
  "COMMUNITY_WRITE_ROLLED_BACK",
] as const;
const revisionConflicts = ["COMMUNITY_STALE", ...newCommandConflicts] as const;
const targetVariants = [
  {
    suffix: "ForWork",
    path: "/works/{workSlug}/comments",
    params: workDiscussionParamsSchema,
  },
  {
    suffix: "ForChapter",
    path: "/works/{workSlug}/chapters/{chapterId}/comments",
    params: chapterDiscussionParamsSchema,
  },
] as const;

const adminCommentPath = {
  audience: "administrator",
  path: discussionCommentParamsSchema,
  unavailableTarget: true,
} as const;
const adminReportPath = {
  audience: "administrator",
  path: moderationReportParamsSchema,
  unavailableTarget: true,
} as const;
const viewerCommentPath = {
  audience: "viewer",
  path: discussionCommentParamsSchema,
  unavailableTarget: true,
} as const;

export const communityPaths: ZodOpenApiPathsObject = {
  ...Object.fromEntries(
    targetVariants.flatMap(({ suffix, path, params }) => [
      [
        "/community" + path,
        {
          get: operation({
            operationId: "listDiscussion" + suffix,
            summary: "List a public discussion",
            audience: "public",
            path: params,
            query: discussionQuerySchema,
            response: discussionResponseSchema,
            unavailableTarget: true,
          }),
          post: operation({
            operationId: "createComment" + suffix,
            summary: "Create a comment",
            audience: "viewer",
            path: params,
            body: createCommentInputSchema,
            unavailableTarget: true,
            conflicts: newCommandConflicts,
            response: communityWriteResponseSchemas.createComment.safeExtend({
              statusCode: z.literal(200),
            }),
            created: communityWriteResponseSchemas.createComment.safeExtend({
              statusCode: z.literal(201),
            }),
          }),
        },
      ],
      [
        "/community/me" + path,
        {
          get: operation({
            operationId: "listViewerDiscussion" + suffix,
            summary: "List a discussion with the current viewer's state",
            audience: "viewer",
            path: params,
            query: discussionQuerySchema,
            response: viewerDiscussionResponseSchema,
            unavailableTarget: true,
          }),
        },
      ],
    ]),
  ),
  "/community/comments/{commentId}": {
    patch: operation({
      ...viewerCommentPath,
      operationId: "editComment",
      summary: "Edit an owned comment",
      body: editCommentInputSchema,
      response: communityWriteResponseSchemas.editComment,
      conflicts: revisionConflicts,
    }),
  },
  "/community/comments/{commentId}/deletion": {
    post: operation({
      ...viewerCommentPath,
      operationId: "deleteOwnComment",
      summary: "Remove an owned comment",
      body: deleteOwnCommentInputSchema,
      response: communityWriteResponseSchemas.deleteOwnComment,
      conflicts: revisionConflicts,
    }),
  },
  "/community/comments/{commentId}/like": {
    put: operation({
      ...viewerCommentPath,
      operationId: "setLike",
      summary: "Set the current reader's like state",
      body: setLikeInputSchema,
      response: communityWriteResponseSchemas.setLike,
      conflicts: revisionConflicts,
    }),
  },
  "/community/comments/{commentId}/reports": {
    post: operation({
      ...viewerCommentPath,
      operationId: "fileReport",
      summary: "File a private report",
      body: fileReportInputSchema,
      response: communityWriteResponseSchemas.fileReport.safeExtend({
        statusCode: z.literal(200),
      }),
      created: communityWriteResponseSchemas.fileReport.safeExtend({
        statusCode: z.literal(201),
      }),
      conflicts: ["COMMUNITY_REPORT_ACTIVE", ...revisionConflicts],
    }),
  },
  "/community/me/commands/{commandId}": {
    get: operation({
      audience: "viewer",
      path: communityCommandParamsSchema,
      operationId: "getReceipt",
      summary: "Read the current actor's command receipt",
      response: communityReceiptResponseSchema,
    }),
  },
  "/community/me/commands/{commandId}/closure": {
    post: operation({
      audience: "viewer",
      path: communityCommandParamsSchema,
      operationId: "closeAttempt",
      summary: "Reconcile or close an unconfirmed command key",
      body: closeAttemptInputSchema,
      response: closeAttemptResponseSchema,
      conflicts: ["COMMUNITY_COMMAND_MISMATCH", "COMMUNITY_WRITE_ROLLED_BACK"],
    }),
  },
  "/community/admin/comments/search": {
    post: operation({
      operationId: "listAdminComments",
      summary: "Search moderation comments",
      audience: "administrator",
      body: listAdminCommentsInputSchema,
      response: moderationReadResponseSchemas.listAdminComments,
    }),
  },
  "/community/admin/reports/search": {
    post: operation({
      operationId: "listAdminReports",
      summary: "Search private reports",
      audience: "administrator",
      body: listAdminReportsInputSchema,
      response: moderationReadResponseSchemas.listAdminReports,
    }),
  },
  "/community/admin/choices/search": {
    post: operation({
      operationId: "listFilterChoices",
      summary: "Search retained moderation targets",
      audience: "administrator",
      body: listFilterChoicesInputSchema,
      response: moderationReadResponseSchemas.listFilterChoices,
    }),
  },
  "/community/admin/comments/{commentId}": {
    get: operation({
      ...adminCommentPath,
      operationId: "getAdminComment",
      summary: "Read moderation comment detail",
      response: moderationReadResponseSchemas.getAdminComment,
    }),
  },
  "/community/admin/reports/{reportId}": {
    get: operation({
      ...adminReportPath,
      operationId: "getAdminReport",
      summary: "Read private report evidence",
      response: moderationReadResponseSchemas.getAdminReport,
    }),
  },
  "/community/admin/comments/{commentId}/history": {
    get: operation({
      ...adminCommentPath,
      operationId: "listHistory",
      summary: "List comment moderation history",
      query: moderationHistoryQuerySchema,
      response: moderationReadResponseSchemas.listHistory,
    }),
  },
  "/community/admin/comments/{commentId}/visibility": {
    put: operation({
      ...adminCommentPath,
      operationId: "setVisibility",
      summary: "Record comment visibility",
      body: setVisibilityInputSchema,
      response: communityWriteResponseSchemas.setVisibility,
      conflicts: revisionConflicts,
    }),
  },
  "/community/admin/reports/{reportId}/review": {
    post: operation({
      ...adminReportPath,
      operationId: "startReview",
      summary: "Start report review",
      body: startReviewInputSchema,
      response: communityWriteResponseSchemas.startReview,
      conflicts: revisionConflicts,
    }),
  },
  "/community/admin/reports/{reportId}/dismissal": {
    post: operation({
      ...adminReportPath,
      operationId: "dismissReport",
      summary: "Dismiss a report",
      body: dismissReportInputSchema,
      response: communityWriteResponseSchemas.dismissReport,
      conflicts: revisionConflicts,
    }),
  },
  "/community/admin/comments/{commentId}/resolutions": {
    post: operation({
      ...adminCommentPath,
      operationId: "resolveReports",
      summary: "Resolve exactly the reviewed reports",
      body: resolveReportsInputSchema,
      response: communityWriteResponseSchemas.resolveReports,
      conflicts: revisionConflicts,
    }),
  },
};
