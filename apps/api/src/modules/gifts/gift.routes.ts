import { Router, type RequestHandler } from "express";
import { z } from "zod";

import {
  confirmBulkGiftGrantInputSchema,
  bulkGiftOperationParamsSchema,
  resumeBulkGiftGrantInputSchema,
  reconcileBulkGiftGrantInputSchema,
  createGiftDesignCommandSchema,
  editGiftDesignInputSchema,
  giftDesignLifecycleInputSchema,
  giftDesignListQuerySchema,
  giftDesignParamsSchema,
  giftGrantHistoryQuerySchema,
  giftGrantParamsSchema,
  giftRenditionQuerySchema,
  issueGiftGrantInputSchema,
  previewBulkGiftGrantInputSchema,
  revokeGiftGrantBodySchema,
} from "@fury/contracts";
import { UserRole } from "@fury/database";

import { NotFoundException } from "../../core/errors/not-found.error.js";
import { ValidationException } from "../../core/errors/validation.error.js";
import {
  authorizeRoles,
  csrfMiddleware,
  forbidRequestBody,
  validationMiddleware,
} from "../../middlewares/index.js";
import type { GiftController } from "./gift.controller.js";

const emptyQuery = z.strictObject({});

const validate = (schemas: Parameters<typeof validationMiddleware>[0]) =>
  validationMiddleware(schemas, {
    strictQueryEncoding: true,
    hideUnknownBodyKeys: true,
  });

const requireJson: RequestHandler = (request, _response, next) => {
  if (!request.is("application/json")) {
    throw new ValidationException([
      { field: "body", message: "This operation requires a JSON body." },
    ]);
  }
  next();
};

export const giftRoutes = (
  controller: GiftController,
  authenticate: RequestHandler,
): Router => {
  const router = Router();
  router.use((request, _response, next) => {
    if (request.method === "HEAD")
      throw new NotFoundException("Resource not found.");
    next();
  });
  router.use(authenticate, authorizeRoles(UserRole.ADMIN));
  const write = [csrfMiddleware, requireJson];

  router.get(
    "/designs",
    forbidRequestBody,
    validate({ query: giftDesignListQuerySchema }),
    controller.list,
  );
  router.post(
    "/designs",
    ...write,
    validate({ body: createGiftDesignCommandSchema, query: emptyQuery }),
    controller.create,
  );
  router.get(
    "/designs/:giftId",
    forbidRequestBody,
    validate({ params: giftDesignParamsSchema, query: emptyQuery }),
    controller.get,
  );
  router.patch(
    "/designs/:giftId",
    ...write,
    validate({
      params: giftDesignParamsSchema,
      body: editGiftDesignInputSchema,
      query: emptyQuery,
    }),
    controller.edit,
  );
  router.patch(
    "/designs/:giftId/lifecycle",
    ...write,
    validate({
      params: giftDesignParamsSchema,
      body: giftDesignLifecycleInputSchema,
      query: emptyQuery,
    }),
    controller.lifecycle,
  );
  router.get(
    "/designs/:giftId/rendition",
    forbidRequestBody,
    validate({
      params: giftDesignParamsSchema,
      query: giftRenditionQuerySchema,
    }),
    controller.rendition,
  );

  router.get(
    "/grants",
    forbidRequestBody,
    validate({ query: giftGrantHistoryQuerySchema }),
    controller.history,
  );
  router.post(
    "/grants",
    ...write,
    validate({ body: issueGiftGrantInputSchema, query: emptyQuery }),
    controller.issue,
  );
  router.patch(
    "/grants/:grantId/revocation",
    ...write,
    validate({
      params: giftGrantParamsSchema,
      body: revokeGiftGrantBodySchema,
      query: emptyQuery,
    }),
    controller.revoke,
  );
  router.post(
    "/grants/bulk/preview",
    ...write,
    validate({ body: previewBulkGiftGrantInputSchema, query: emptyQuery }),
    controller.preview,
  );
  router.post(
    "/grants/bulk/confirm",
    ...write,
    validate({ body: confirmBulkGiftGrantInputSchema, query: emptyQuery }),
    controller.confirm,
  );
  router.get(
    "/grants/bulk/:operationId",
    forbidRequestBody,
    validate({ params: bulkGiftOperationParamsSchema, query: emptyQuery }),
    controller.bulkProgress,
  );
  router.post(
    "/grants/bulk/:operationId/resume",
    ...write,
    validate({
      params: bulkGiftOperationParamsSchema,
      body: resumeBulkGiftGrantInputSchema,
      query: emptyQuery,
    }),
    controller.resumeBulk,
  );
  router.post(
    "/grants/bulk/:operationId/closure",
    ...write,
    validate({
      params: bulkGiftOperationParamsSchema,
      body: reconcileBulkGiftGrantInputSchema,
      query: emptyQuery,
    }),
    controller.reconcileBulk,
  );
  return router;
};
