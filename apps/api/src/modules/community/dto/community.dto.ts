import { z } from "zod";

export {
  chapterDiscussionParamsSchema,
  closeAttemptInputSchema,
  communityCommandParamsSchema,
  createCommentInputSchema,
  deleteOwnCommentInputSchema,
  discussionCommentParamsSchema,
  discussionQuerySchema,
  editCommentInputSchema,
  fileReportInputSchema,
  listAdminCommentsInputSchema,
  listAdminReportsInputSchema,
  listFilterChoicesInputSchema,
  dismissReportInputSchema,
  moderationHistoryQuerySchema,
  moderationReportParamsSchema,
  resolveReportsInputSchema,
  setLikeInputSchema,
  setVisibilityInputSchema,
  startReviewInputSchema,
  workDiscussionParamsSchema,
} from "@fury/contracts";

export const communityEmptyQuerySchema = z.strictObject({});
export const communityBodylessSchema = z.undefined({
  error: "This operation does not accept a request body.",
});
