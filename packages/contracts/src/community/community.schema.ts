import { commentArtworkSchema } from "../account/comment-artwork.schema.ts";
import { z } from "zod";

import {
  contentIdSchema,
  contentSlugSchema,
  contentTimestampSchema,
  contentVersionSchema,
  positiveIntegerSchema,
} from "../content/content.schema.ts";
import {
  errorEnvelopeSchema,
  nonEmptyBoundedString,
  paginationMetaSchema,
  paginationQuerySchema,
  successEnvelopeSchema,
} from "../http/http.schema.ts";

export const COMMUNITY_DISCUSSION_PAGE_SIZE = 25;
export const COMMUNITY_TEXT_MAX_LENGTH = 1_000;

const discussionMaxPage =
  Math.floor(Number.MAX_SAFE_INTEGER / COMMUNITY_DISCUSSION_PAGE_SIZE) + 1;

export const communityIdSchema = contentIdSchema.overwrite((id) =>
  id.toLowerCase(),
);
export const communityVersionSchema = positiveIntegerSchema;
const likeVersionSchema = contentVersionSchema.max(2_147_483_647);
export const hasValidCommunityCharacters = (text: string): boolean =>
  !text.includes("\u0000") && !/[\uD800-\uDFFF]/u.test(text);

const boundedCommunityText = (schema: z.ZodString) =>
  schema.max(COMMUNITY_TEXT_MAX_LENGTH).refine(hasValidCommunityCharacters, {
    message: "must not contain unsupported characters",
  });

export const communityStoredTextSchema = boundedCommunityText(
  z.string().min(1),
).refine((text) => text === text.trim(), {
  message: "must be canonical trimmed text",
});

export const communityTextSchema = boundedCommunityText(
  z.string().trim().min(1),
);

export const optionalCommunityTextSchema = boundedCommunityText(
  z.string().trim(),
)
  .transform((text) => (text === "" ? undefined : text))
  .optional();

export const workDiscussionParamsSchema = z.strictObject({
  workSlug: contentSlugSchema,
});
export const chapterDiscussionParamsSchema = workDiscussionParamsSchema.extend({
  chapterId: communityIdSchema,
});
export const discussionTargetInputSchema = z.discriminatedUnion("kind", [
  workDiscussionParamsSchema.extend({ kind: z.literal("work") }),
  chapterDiscussionParamsSchema.extend({ kind: z.literal("chapter") }),
]);
export const discussionQuerySchema = z.strictObject({
  page: paginationQuerySchema.shape.page.pipe(
    z.number().max(discussionMaxPage),
  ),
});
export const discussionCommentParamsSchema = z.strictObject({
  commentId: communityIdSchema,
});
export const communityCommandParamsSchema = z.strictObject({
  commandId: communityIdSchema,
});
export const reportReasonSchema = z.enum([
  "abuse",
  "inappropriate",
  "spoiler",
  "spam",
  "other",
]);

export const createCommentInputSchema = communityCommandParamsSchema.extend({
  text: communityTextSchema,
});
export const editCommentInputSchema = createCommentInputSchema.extend({
  expectedVersion: communityVersionSchema,
});
export const deleteOwnCommentInputSchema = communityCommandParamsSchema.extend({
  expectedVersion: communityVersionSchema,
});
export const setLikeInputSchema = communityCommandParamsSchema.extend({
  liked: z.boolean(),
  expectedLikeVersion: likeVersionSchema,
});
export const fileReportInputSchema = communityCommandParamsSchema
  .extend({
    expectedVersion: communityVersionSchema,
    reason: reportReasonSchema,
    description: optionalCommunityTextSchema,
  })
  .transform(({ description, ...filing }) =>
    description === undefined ? filing : { ...filing, description },
  );

export const readerCommunityOperationSchema = z.enum([
  "createComment",
  "editComment",
  "deleteOwnComment",
  "setLike",
  "fileReport",
]);
export const moderationOperationSchema = z.enum([
  "setVisibility",
  "startReview",
  "dismissReport",
  "resolveReports",
]);
export const communityOperationSchema = z.enum([
  ...readerCommunityOperationSchema.options,
  ...moderationOperationSchema.options,
]);
export const closeAttemptInputSchema = z.strictObject({
  operation: communityOperationSchema,
});

const commentAckFields = {
  ...communityCommandParamsSchema.shape,
  ...discussionCommentParamsSchema.shape,
};

const commentAckSchema = z.strictObject({
  ...commentAckFields,
  operation: communityOperationSchema.extract([
    "createComment",
    "editComment",
    "deleteOwnComment",
    "setVisibility",
  ]),
  reportId: z.null(),
  version: communityVersionSchema,
});
const likeAckSchema = z.strictObject({
  ...commentAckFields,
  operation: z.literal("setLike"),
  reportId: z.null(),
  version: likeVersionSchema,
});
const reportAckSchema = z.strictObject({
  ...commentAckFields,
  operation: communityOperationSchema.extract([
    "fileReport",
    "startReview",
    "dismissReport",
  ]),
  reportId: communityIdSchema,
  version: communityVersionSchema,
});
const resolutionAckSchema = z.strictObject({
  ...commentAckFields,
  operation: z.literal("resolveReports"),
  reportId: communityIdSchema,
  version: communityVersionSchema,
});
const groupResolutionAckSchema = resolutionAckSchema.extend({
  reportId: z.null(),
  version: z.null(),
});

export const communityAckSchema = z.union([
  commentAckSchema,
  likeAckSchema,
  reportAckSchema,
  resolutionAckSchema,
  groupResolutionAckSchema,
]);

const committedReceiptSchema = z.strictObject({
  state: z.literal("committed"),
  ack: communityAckSchema,
});
const closedReceiptSchema = communityCommandParamsSchema.extend({
  state: z.literal("closed"),
  operation: communityOperationSchema,
});

export const communityReceiptSchema = z.discriminatedUnion("state", [
  committedReceiptSchema,
  closedReceiptSchema,
  communityCommandParamsSchema.extend({ state: z.literal("unconfirmed") }),
]);

export const communityReceiptResponseSchema = successEnvelopeSchema.safeExtend({
  statusCode: z.literal(200),
  data: communityReceiptSchema,
});
export const closeAttemptResponseSchema = successEnvelopeSchema.safeExtend({
  statusCode: z.literal(200),
  data: z.discriminatedUnion("state", [
    committedReceiptSchema,
    closedReceiptSchema,
  ]),
});

export const communityWriteResponseSchemas = {
  createComment: successEnvelopeSchema.safeExtend({
    statusCode: z.literal([200, 201]),
    data: commentAckSchema.extend({ operation: z.literal("createComment") }),
  }),
  editComment: successEnvelopeSchema.safeExtend({
    statusCode: z.literal(200),
    data: commentAckSchema.extend({ operation: z.literal("editComment") }),
  }),
  deleteOwnComment: successEnvelopeSchema.safeExtend({
    statusCode: z.literal(200),
    data: commentAckSchema.extend({ operation: z.literal("deleteOwnComment") }),
  }),
  setLike: successEnvelopeSchema.safeExtend({
    statusCode: z.literal(200),
    data: likeAckSchema,
  }),
  fileReport: successEnvelopeSchema.safeExtend({
    statusCode: z.literal([200, 201]),
    data: reportAckSchema.extend({ operation: z.literal("fileReport") }),
  }),
  setVisibility: successEnvelopeSchema.safeExtend({
    statusCode: z.literal(200),
    data: commentAckSchema.extend({ operation: z.literal("setVisibility") }),
  }),
  startReview: successEnvelopeSchema.safeExtend({
    statusCode: z.literal(200),
    data: reportAckSchema.extend({ operation: z.literal("startReview") }),
  }),
  dismissReport: successEnvelopeSchema.safeExtend({
    statusCode: z.literal(200),
    data: reportAckSchema.extend({ operation: z.literal("dismissReport") }),
  }),
  resolveReports: successEnvelopeSchema.safeExtend({
    statusCode: z.literal(200),
    data: z.union([resolutionAckSchema, groupResolutionAckSchema]),
  }),
} satisfies Record<CommunityOperation, z.ZodType>;

export const communityConflictCodeSchema = z.enum([
  "COMMUNITY_STALE",
  "COMMUNITY_REPORT_ACTIVE",
  "COMMUNITY_COMMAND_MISMATCH",
  "COMMUNITY_COMMAND_CLOSED",
  "COMMUNITY_WRITE_ROLLED_BACK",
]);

export const communityErrorResponseSchema = z.discriminatedUnion("statusCode", [
  errorEnvelopeSchema.extend({
    statusCode: z.literal(400),
    code: z.enum(["BAD_REQUEST", "VALIDATION_ERROR"]),
  }),
  errorEnvelopeSchema.extend({
    statusCode: z.literal(401),
    code: z.literal("UNAUTHORIZED"),
  }),
  errorEnvelopeSchema.extend({
    statusCode: z.literal(403),
    code: z.literal("FORBIDDEN"),
  }),
  errorEnvelopeSchema.extend({
    statusCode: z.literal(404),
    code: z.literal("COMMUNITY_UNAVAILABLE"),
  }),
  errorEnvelopeSchema.extend({
    statusCode: z.literal(409),
    code: communityConflictCodeSchema,
  }),
  errorEnvelopeSchema.extend({
    statusCode: z.literal(413),
    code: z.literal("PAYLOAD_TOO_LARGE"),
  }),
  errorEnvelopeSchema.extend({
    statusCode: z.literal(429),
    code: z.literal("RATE_LIMIT_EXCEEDED"),
  }),
  errorEnvelopeSchema.extend({
    statusCode: z.literal(500),
    code: z.literal("INTERNAL_SERVER_ERROR"),
  }),
  errorEnvelopeSchema.extend({
    statusCode: z.literal(503),
    code: z.literal("SERVICE_UNAVAILABLE"),
  }),
]);

export type DiscussionTargetInput = z.infer<typeof discussionTargetInputSchema>;
export type DiscussionQuery = z.infer<typeof discussionQuerySchema>;
export type CreateCommentInput = z.infer<typeof createCommentInputSchema>;
export type EditCommentInput = z.infer<typeof editCommentInputSchema>;
export type DeleteOwnCommentInput = z.infer<typeof deleteOwnCommentInputSchema>;
export type SetLikeInput = z.infer<typeof setLikeInputSchema>;
export type FileReportInput = z.infer<typeof fileReportInputSchema>;
export type CloseAttemptInput = z.infer<typeof closeAttemptInputSchema>;
export type CommunityOperation = z.infer<typeof communityOperationSchema>;
export type CommunityAck = z.infer<typeof communityAckSchema>;
export type CommunityReceipt = z.infer<typeof communityReceiptSchema>;
export type CommunityConflictCode = z.infer<typeof communityConflictCodeSchema>;

export const communityTimestampSchema = contentTimestampSchema.refine(
  (timestamp) => timestamp.endsWith("Z"),
  { message: "must be a UTC timestamp" },
);

const workTargetSchema = workDiscussionParamsSchema.extend({
  kind: z.literal("work"),
  workId: communityIdSchema,
});
export const discussionTargetSchema = z.discriminatedUnion("kind", [
  workTargetSchema,
  workTargetSchema.extend({
    kind: z.literal("chapter"),
    chapterId: communityIdSchema,
  }),
]);
export const publicCommentSchema = z.strictObject({
  id: communityIdSchema,
  body: communityStoredTextSchema,
  authorName: nonEmptyBoundedString(150),
  createdAt: communityTimestampSchema,
  likeCount: z.number().int().min(0),
  avatar: commentArtworkSchema.nullable().optional(),
  frame: commentArtworkSchema.nullable().optional(),
  decoration: commentArtworkSchema.nullable(),
});
export const viewerCommentSchema = publicCommentSchema
  .extend({
    version: communityVersionSchema,
    isOwn: z.boolean(),
    liked: z.boolean(),
    likeVersion: likeVersionSchema,
    hasActiveReport: z.boolean(),
  })
  .refine((comment) => !comment.liked || comment.likeVersion > 0, {
    path: ["likeVersion"],
    message: "a liked comment must have a like version",
  })
  .refine(({ liked, likeCount }) => !liked || likeCount > 0, {
    path: ["likeCount"],
    message: "the total must include the viewer's active like",
  })
  .refine(({ isOwn, hasActiveReport }) => !isOwn || !hasActiveReport, {
    path: ["hasActiveReport"],
    message: "an author cannot report their own comment",
  });
export function hasCompleteCommunityPage({
  items,
  pagination: { page, limit, total, totalPages },
}: {
  items: readonly { id: string }[];
  pagination: z.infer<typeof paginationMetaSchema>;
}): boolean {
  const expectedCount =
    page > totalPages ? 0 : Math.min(limit, total - (page - 1) * limit);
  return (
    items.length === expectedCount &&
    new Set(items.map(({ id }) => id)).size === items.length
  );
}

const discussionPageFields = z.strictObject({
  target: discussionTargetSchema,
  items: z.array(publicCommentSchema).max(COMMUNITY_DISCUSSION_PAGE_SIZE),
  pagination: paginationMetaSchema.safeExtend({
    limit: z.literal(COMMUNITY_DISCUSSION_PAGE_SIZE),
  }),
});
const completeDiscussionPage = {
  path: ["items"],
  message: "page must contain the expected number of distinct records",
};
export const publicDiscussionPageSchema = discussionPageFields.refine(
  hasCompleteCommunityPage,
  completeDiscussionPage,
);
export const viewerDiscussionPageSchema = discussionPageFields
  .extend({
    items: z.array(viewerCommentSchema).max(COMMUNITY_DISCUSSION_PAGE_SIZE),
  })
  .refine(hasCompleteCommunityPage, completeDiscussionPage);
export const discussionResponseSchema = successEnvelopeSchema.safeExtend({
  statusCode: z.literal(200),
  data: publicDiscussionPageSchema,
});
export const viewerDiscussionResponseSchema = successEnvelopeSchema.safeExtend({
  statusCode: z.literal(200),
  data: viewerDiscussionPageSchema,
});

export type PublicComment = z.infer<typeof publicCommentSchema>;
export type ViewerComment = z.infer<typeof viewerCommentSchema>;
export type PublicDiscussionPage = z.infer<typeof publicDiscussionPageSchema>;
export type ViewerDiscussionPage = z.infer<typeof viewerDiscussionPageSchema>;
