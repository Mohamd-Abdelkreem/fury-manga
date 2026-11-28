import { Router, type RequestHandler } from "express";
import {
  appearanceEmptyQuerySchema,
  notificationListQuerySchema,
  notificationParamsSchema,
  notificationReadAllInputSchema,
  notificationThumbnailQuerySchema,
} from "@fury/contracts";

import { csrfMiddleware, forbidRequestBody } from "../../middlewares/index.js";
import {
  requireCommunityJson,
  validateCommunityRequest,
} from "../community/community.routes.js";
import type { NotificationController } from "./notification.controller.js";

export const notificationRoutes = (
  controller: NotificationController,
  authenticate: RequestHandler,
): Router => {
  const router = Router();
  router.use((_request, response, next) => {
    response.set("Cache-Control", "private, no-store");
    next();
  });
  router.use(authenticate);
  router.get(
    "/",
    forbidRequestBody,
    validateCommunityRequest({ query: notificationListQuerySchema }),
    controller.list,
  );
  router.get(
    "/unread-count",
    forbidRequestBody,
    validateCommunityRequest({ query: appearanceEmptyQuerySchema }),
    controller.unread,
  );
  router.get(
    "/:id/gift-thumbnail",
    forbidRequestBody,
    validateCommunityRequest({
      params: notificationParamsSchema,
      query: notificationThumbnailQuerySchema,
    }),
    controller.giftThumbnail,
  );
  router.put(
    "/read-all",
    csrfMiddleware,
    requireCommunityJson,
    validateCommunityRequest({
      query: appearanceEmptyQuerySchema,
      body: notificationReadAllInputSchema,
    }),
    controller.markAll,
  );
  router.put(
    "/:id/read",
    csrfMiddleware,
    forbidRequestBody,
    validateCommunityRequest({
      query: appearanceEmptyQuerySchema,
      params: notificationParamsSchema,
    }),
    controller.markOne,
  );
  return router;
};
