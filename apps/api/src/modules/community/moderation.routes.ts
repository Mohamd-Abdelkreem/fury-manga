import { Router, type RequestHandler } from "express";
import { UserRole } from "@fury/database";

import {
  authorizeRoles,
  csrfMiddleware,
  forbidRequestBody,
} from "../../middlewares/index.js";
import {
  requireCommunityJson,
  validateCommunityRequest,
} from "./community.routes.js";
import {
  communityBodylessSchema,
  communityEmptyQuerySchema,
  dismissReportInputSchema,
  discussionCommentParamsSchema,
  listAdminCommentsInputSchema,
  listAdminReportsInputSchema,
  listFilterChoicesInputSchema,
  moderationHistoryQuerySchema,
  moderationReportParamsSchema,
  resolveReportsInputSchema,
  setVisibilityInputSchema,
  startReviewInputSchema,
} from "./dto/community.dto.js";
import type { ModerationController } from "./moderation.controller.js";

export const moderationRoutes = (
  controller: ModerationController,
  authenticate: RequestHandler,
  writeLimit: RequestHandler,
): Router => {
  const router = Router();
  const admin = [authenticate, authorizeRoles(UserRole.ADMIN)];
  const search = [...admin, csrfMiddleware, requireCommunityJson];
  const write = [...admin, csrfMiddleware, writeLimit, requireCommunityJson];
  router.post(
    "/comments/search",
    ...search,
    validateCommunityRequest({
      query: communityEmptyQuerySchema,
      body: listAdminCommentsInputSchema,
    }),
    controller.listAdminComments,
  );
  router.post(
    "/reports/search",
    ...search,
    validateCommunityRequest({
      query: communityEmptyQuerySchema,
      body: listAdminReportsInputSchema,
    }),
    controller.listAdminReports,
  );
  router.post(
    "/choices/search",
    ...search,
    validateCommunityRequest({
      query: communityEmptyQuerySchema,
      body: listFilterChoicesInputSchema,
    }),
    controller.listFilterChoices,
  );
  router.get(
    "/comments/:commentId",
    ...admin,
    forbidRequestBody,
    validateCommunityRequest({
      params: discussionCommentParamsSchema,
      query: communityEmptyQuerySchema,
      body: communityBodylessSchema,
    }),
    controller.getAdminComment,
  );
  router.get(
    "/reports/:reportId",
    ...admin,
    forbidRequestBody,
    validateCommunityRequest({
      params: moderationReportParamsSchema,
      query: communityEmptyQuerySchema,
      body: communityBodylessSchema,
    }),
    controller.getAdminReport,
  );
  router.get(
    "/comments/:commentId/history",
    ...admin,
    forbidRequestBody,
    validateCommunityRequest({
      params: discussionCommentParamsSchema,
      query: moderationHistoryQuerySchema,
      body: communityBodylessSchema,
    }),
    controller.listHistory,
  );
  router.put(
    "/comments/:commentId/visibility",
    ...write,
    validateCommunityRequest({
      params: discussionCommentParamsSchema,
      query: communityEmptyQuerySchema,
      body: setVisibilityInputSchema,
    }),
    controller.setVisibility,
  );
  router.post(
    "/reports/:reportId/review",
    ...write,
    validateCommunityRequest({
      params: moderationReportParamsSchema,
      query: communityEmptyQuerySchema,
      body: startReviewInputSchema,
    }),
    controller.startReview,
  );
  router.post(
    "/reports/:reportId/dismissal",
    ...write,
    validateCommunityRequest({
      params: moderationReportParamsSchema,
      query: communityEmptyQuerySchema,
      body: dismissReportInputSchema,
    }),
    controller.dismissReport,
  );
  router.post(
    "/comments/:commentId/resolutions",
    ...write,
    validateCommunityRequest({
      params: discussionCommentParamsSchema,
      query: communityEmptyQuerySchema,
      body: resolveReportsInputSchema,
    }),
    controller.resolveReports,
  );
  return router;
};
