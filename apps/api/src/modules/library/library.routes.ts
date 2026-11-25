import { Router, type RequestHandler } from "express";

import {
  csrfMiddleware,
  forbidRequestBody,
  validationMiddleware,
} from "../../middlewares/index.js";
import {
  libraryBodylessSchema,
  libraryListQuerySchema,
  libraryNoQuerySchema,
  workIdParamsSchema,
  workRatingBodySchema,
  workSlugParamsSchema,
} from "./dto/library.dto.js";
import type { LibraryController } from "./library.controller.js";

export const libraryPublicRoutes = (controller: LibraryController): Router => {
  const router = Router();

  router.get(
    "/works/:workSlug/rating-summary",
    forbidRequestBody,
    validationMiddleware(
      {
        body: libraryBodylessSchema,
        params: workSlugParamsSchema,
        query: libraryNoQuerySchema,
      },
      { strictQueryEncoding: true },
    ),
    controller.getPublicRatingSummary,
  );

  return router;
};

export const libraryRoutes = (
  controller: LibraryController,
  authenticationMiddleware: RequestHandler,
): Router => {
  const router = Router();

  router.use(authenticationMiddleware);

  router.get(
    "/bookmarks",
    forbidRequestBody,
    validationMiddleware(
      { body: libraryBodylessSchema, query: libraryListQuerySchema },
      { strictQueryEncoding: true },
    ),
    controller.listBookmarks,
  );
  router.get(
    "/summary",
    forbidRequestBody,
    validationMiddleware(
      { body: libraryBodylessSchema, query: libraryNoQuerySchema },
      { strictQueryEncoding: true },
    ),
    controller.getSummary,
  );
  router.get(
    "/works/by-slug/:workSlug/state",
    forbidRequestBody,
    validationMiddleware(
      {
        body: libraryBodylessSchema,
        params: workSlugParamsSchema,
        query: libraryNoQuerySchema,
      },
      { strictQueryEncoding: true },
    ),
    controller.getWorkStateBySlug,
  );
  router.get(
    "/works/:workId/state",
    forbidRequestBody,
    validationMiddleware(
      {
        body: libraryBodylessSchema,
        params: workIdParamsSchema,
        query: libraryNoQuerySchema,
      },
      { strictQueryEncoding: true },
    ),
    controller.getWorkStateById,
  );
  router.put(
    "/bookmarks/:workId",
    csrfMiddleware,
    forbidRequestBody,
    validationMiddleware({
      body: libraryBodylessSchema,
      params: workIdParamsSchema,
      query: libraryNoQuerySchema,
    }),
    controller.saveBookmark,
  );
  router.delete(
    "/bookmarks/:workId",
    csrfMiddleware,
    forbidRequestBody,
    validationMiddleware({
      body: libraryBodylessSchema,
      params: workIdParamsSchema,
      query: libraryNoQuerySchema,
    }),
    controller.removeBookmark,
  );
  router.put(
    "/ratings/:workId",
    csrfMiddleware,
    validationMiddleware({
      body: workRatingBodySchema,
      params: workIdParamsSchema,
      query: libraryNoQuerySchema,
    }),
    controller.setRating,
  );

  return router;
};
