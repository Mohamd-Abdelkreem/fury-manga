import { Router, type RequestHandler } from "express";

import {
  createReaderOpenRateLimiter,
  createReaderProgressRateLimiter,
  csrfMiddleware,
  forbidRequestBody,
  validationMiddleware,
} from "../../middlewares/index.js";
import {
  readerBodylessSchema,
  readerChapterParamsSchema,
  readerNoQuerySchema,
  readerOpenBodySchema,
  readerPageParamsSchema,
  readerPageQuerySchema,
  readerSaveBodySchema,
  readerWorkParamsSchema,
} from "./dto/reader.dto.js";
import type { ReaderController } from "./reader.controller.js";

export const readerRoutes = (
  controller: ReaderController,
  authenticationMiddleware: RequestHandler,
): Router => {
  const router = Router();

  router.use(authenticationMiddleware);

  router.get(
    "/works/:workSlug/chapters/:chapterNumber",
    forbidRequestBody,
    validationMiddleware(
      {
        body: readerBodylessSchema,
        params: readerChapterParamsSchema,
        query: readerNoQuerySchema,
      },
      { strictQueryEncoding: true },
    ),
    controller.getChapterDescriptor,
  );
  router.post(
    "/works/:workSlug/chapters/:chapterNumber/opens",
    csrfMiddleware,
    createReaderOpenRateLimiter(),
    validationMiddleware(
      {
        body: readerOpenBodySchema,
        params: readerChapterParamsSchema,
        query: readerNoQuerySchema,
      },
      { strictQueryEncoding: true },
    ),
    controller.recordOpen,
  );
  router.get(
    "/works/:workSlug/chapters/:chapterNumber/progress",
    forbidRequestBody,
    validationMiddleware(
      {
        body: readerBodylessSchema,
        params: readerChapterParamsSchema,
        query: readerNoQuerySchema,
      },
      { strictQueryEncoding: true },
    ),
    controller.getProgress,
  );
  router.put(
    "/works/:workSlug/chapters/:chapterNumber/progress",
    csrfMiddleware,
    createReaderProgressRateLimiter(),
    validationMiddleware(
      {
        body: readerSaveBodySchema,
        params: readerChapterParamsSchema,
        query: readerNoQuerySchema,
      },
      { strictQueryEncoding: true },
    ),
    controller.saveProgress,
  );
  router.get(
    "/works/:workSlug/resume",
    forbidRequestBody,
    validationMiddleware(
      {
        body: readerBodylessSchema,
        params: readerWorkParamsSchema,
        query: readerNoQuerySchema,
      },
      { strictQueryEncoding: true },
    ),
    controller.getResume,
  );
  router.get(
    "/works/:workSlug/chapters/:chapterNumber/pages/:pageId/content",
    forbidRequestBody,
    validationMiddleware(
      {
        body: readerBodylessSchema,
        params: readerPageParamsSchema,
        query: readerPageQuerySchema,
      },
      { strictQueryEncoding: true },
    ),
    controller.getPageContent,
  );
  router.head(
    "/works/:workSlug/chapters/:chapterNumber/pages/:pageId/content",
    forbidRequestBody,
    validationMiddleware(
      {
        body: readerBodylessSchema,
        params: readerPageParamsSchema,
        query: readerPageQuerySchema,
      },
      { strictQueryEncoding: true },
    ),
    controller.headPageContent,
  );

  return router;
};
