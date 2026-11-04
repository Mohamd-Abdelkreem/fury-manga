import {
  Router,
  type Request,
  type RequestHandler,
  type Response,
} from "express";

import { ValidationException } from "../../core/errors/validation.error.js";
import {
  csrfMiddleware,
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

/**
 * The shared parsers measure JSON and form bodies only, so a body sent with any
 * other content type reaches the route unread and is indistinguishable from no body
 * at all. The guard measures the actual bytes and stays bounded: it rejects on the
 * first byte instead of buffering a body the operation forbids.
 */
const forbidRequestBody = (
  request: Request,
  _response: Response,
  next: (error?: unknown) => void,
): void => {
  if (request.rawBodyLength !== undefined) {
    // A shared parser measured the body. An empty measured body is no body.
    if (request.rawBodyLength === 0) request.body = undefined;
    next();
    return;
  }
  let settled = false;
  const settle = (error?: unknown): void => {
    if (settled) return;
    settled = true;
    request.removeListener("data", onData);
    request.removeListener("end", onEnd);
    next(error);
  };
  const onData = (): void => {
    request.pause();
    settle(
      new ValidationException([
        {
          field: "body",
          message: "This operation does not accept a request body.",
        },
      ]),
    );
  };
  const onEnd = (): void => {
    request.body = undefined;
    settle();
  };
  request.on("data", onData);
  request.on("end", onEnd);
};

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
