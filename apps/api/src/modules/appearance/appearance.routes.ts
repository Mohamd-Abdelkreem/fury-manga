import { Router, type RequestHandler } from "express";

import {
  accountRenditionQuerySchema,
  appearanceDesignParamsSchema,
  appearanceEmptyQuerySchema,
  appearanceKindParamsSchema,
  appearanceSelectionBodySchema,
  commentRenditionQuerySchema,
  chapterArtworkParamsSchema,
  workArtworkParamsSchema,
  ownedAppearanceQuerySchema,
  setAccountAvatarInputSchema,
} from "@fury/contracts";

import { csrfMiddleware, forbidRequestBody } from "../../middlewares/index.js";
import {
  requireCommunityJson,
  validateCommunityRequest,
} from "../community/community.routes.js";
import type { AppearanceController } from "./appearance.controller.js";

const noStore: RequestHandler = (_request, response, next) => {
  response.set("Cache-Control", "private, no-store");
  next();
};

export const appearanceRoutes = (
  controller: AppearanceController,
  authenticate: RequestHandler,
): Router => {
  const router = Router();
  const read = [noStore, authenticate, forbidRequestBody];
  const write = [noStore, authenticate, csrfMiddleware, requireCommunityJson];
  router.get(
    "/appearance",
    ...read,
    validateCommunityRequest({ query: appearanceEmptyQuerySchema }),
    controller.read,
  );
  router.get(
    "/appearance/inventory",
    ...read,
    validateCommunityRequest({ query: ownedAppearanceQuerySchema }),
    controller.listOwned,
  );
  router.put(
    "/avatar",
    ...write,
    validateCommunityRequest({
      query: appearanceEmptyQuerySchema,
      body: setAccountAvatarInputSchema,
    }),
    controller.setAvatar,
  );
  router.put(
    "/appearance/:kind",
    ...write,
    validateCommunityRequest({
      params: appearanceKindParamsSchema,
      query: appearanceEmptyQuerySchema,
      body: appearanceSelectionBodySchema,
    }),
    controller.setSelection,
  );
  router.get(
    "/avatar/rendition",
    ...read,
    validateCommunityRequest({ query: accountRenditionQuerySchema }),
    controller.avatarRendition,
  );
  router.get(
    "/appearance/inventory/:designId/rendition",
    ...read,
    validateCommunityRequest({
      params: appearanceDesignParamsSchema,
      query: accountRenditionQuerySchema,
    }),
    controller.designRendition,
  );
  return router;
};

export const commentAppearanceRoutes = (
  controller: AppearanceController,
  authenticate: RequestHandler,
): Router => {
  const router = Router();
  router.get(
    "/works/:workSlug/comments/:commentId/appearance/:kindSlot",
    noStore,
    forbidRequestBody,
    validateCommunityRequest({
      params: workArtworkParamsSchema,
      query: commentRenditionQuerySchema,
    }),
    controller.workRendition,
  );
  router.get(
    "/me/works/:workSlug/chapters/:chapterId/comments/:commentId/appearance/:kindSlot",
    noStore,
    authenticate,
    forbidRequestBody,
    validateCommunityRequest({
      params: chapterArtworkParamsSchema,
      query: commentRenditionQuerySchema,
    }),
    controller.chapterRendition,
  );
  return router;
};
