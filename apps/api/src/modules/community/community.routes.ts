import { Router, type RequestHandler } from "express";

import { ValidationException } from "../../core/errors/validation.error.js";
import {
  csrfMiddleware,
  forbidRequestBody,
  validationMiddleware,
} from "../../middlewares/index.js";
import type { CommunityController } from "./community.controller.js";
import {
  chapterDiscussionParamsSchema,
  closeAttemptInputSchema,
  communityBodylessSchema,
  communityCommandParamsSchema,
  communityEmptyQuerySchema,
  createCommentInputSchema,
  deleteOwnCommentInputSchema,
  discussionCommentParamsSchema,
  discussionQuerySchema,
  editCommentInputSchema,
  fileReportInputSchema,
  setLikeInputSchema,
  workDiscussionParamsSchema,
} from "./dto/community.dto.js";

export const validateCommunityRequest = (
  schemas: Parameters<typeof validationMiddleware>[0],
) =>
  validationMiddleware(schemas, {
    strictQueryEncoding: true,
    hideUnknownBodyKeys: true,
  });

export const requireCommunityJson: RequestHandler = (
  request,
  _response,
  next,
) => {
  if (!request.is("application/json")) {
    throw new ValidationException([
      { field: "body", message: "This operation requires a JSON body." },
    ]);
  }
  next();
};

export const communityRoutes = (
  controller: CommunityController,
  authenticate: RequestHandler,
  writeLimit: RequestHandler,
): Router => {
  const router = Router();
  const targets = [
    { path: "/works/:workSlug/comments", params: workDiscussionParamsSchema },
    {
      path: "/works/:workSlug/chapters/:chapterId/comments",
      params: chapterDiscussionParamsSchema,
    },
  ];
  for (const { path, params } of targets) {
    router.get(
      path,
      forbidRequestBody,
      validateCommunityRequest({
        params,
        query: discussionQuerySchema,
        body: communityBodylessSchema,
      }),
      controller.listDiscussion,
    );
  }

  const write = [
    authenticate,
    csrfMiddleware,
    writeLimit,
    requireCommunityJson,
  ];
  for (const { path, params } of targets) {
    router.get(
      "/me" + path,
      authenticate,
      forbidRequestBody,
      validateCommunityRequest({
        params,
        query: discussionQuerySchema,
        body: communityBodylessSchema,
      }),
      controller.listViewerDiscussion,
    );
    router.post(
      path,
      ...write,
      validateCommunityRequest({
        params,
        query: communityEmptyQuerySchema,
        body: createCommentInputSchema,
      }),
      controller.createComment,
    );
  }

  router.patch(
    "/comments/:commentId",
    ...write,
    validateCommunityRequest({
      params: discussionCommentParamsSchema,
      query: communityEmptyQuerySchema,
      body: editCommentInputSchema,
    }),
    controller.editComment,
  );
  router.post(
    "/comments/:commentId/deletion",
    ...write,
    validateCommunityRequest({
      params: discussionCommentParamsSchema,
      query: communityEmptyQuerySchema,
      body: deleteOwnCommentInputSchema,
    }),
    controller.deleteOwnComment,
  );
  router.put(
    "/comments/:commentId/like",
    ...write,
    validateCommunityRequest({
      params: discussionCommentParamsSchema,
      query: communityEmptyQuerySchema,
      body: setLikeInputSchema,
    }),
    controller.setLike,
  );
  router.post(
    "/comments/:commentId/reports",
    ...write,
    validateCommunityRequest({
      params: discussionCommentParamsSchema,
      query: communityEmptyQuerySchema,
      body: fileReportInputSchema,
    }),
    controller.fileReport,
  );
  router.get(
    "/me/commands/:commandId",
    authenticate,
    forbidRequestBody,
    validateCommunityRequest({
      params: communityCommandParamsSchema,
      query: communityEmptyQuerySchema,
      body: communityBodylessSchema,
    }),
    controller.getReceipt,
  );
  router.post(
    "/me/commands/:commandId/closure",
    ...write,
    validateCommunityRequest({
      params: communityCommandParamsSchema,
      query: communityEmptyQuerySchema,
      body: closeAttemptInputSchema,
    }),
    controller.closeAttempt,
  );
  return router;
};
