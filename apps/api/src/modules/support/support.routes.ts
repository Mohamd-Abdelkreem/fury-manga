import { Router, type RequestHandler } from "express";

import {
  contactSubmissionInputSchema,
  issueSubmissionInputSchema,
  supportListQuerySchema,
  supportNoteInputSchema,
  supportParamsSchema,
  supportStatusInputSchema,
} from "@fury/contracts";

import { cookieConfig } from "../../core/config/cookie.config.js";
import {
  administrator,
  bodylessRead,
  adminWrite,
  requireJsonBody,
  validateAdminRequest,
} from "../../middlewares/admin-request.js";
import {
  createCsrfMiddlewareWhenCookiePresent,
  createSourceRateLimiter,
} from "../../middlewares/index.js";
import type { SupportController } from "./support.controller.js";

export const supportPublicRoutes = (
  controller: SupportController,
  authenticate: RequestHandler,
): Router => {
  const router = Router();
  const limit = createSourceRateLimiter({
    name: "support",
    windowMs: 15 * 60_000,
    max: 10,
  });
  const optionalIdentity: RequestHandler = (request, response, next) => {
    if (request.headers.authorization === undefined) {
      next();
      return;
    }
    return authenticate(request, response, next);
  };
  const write = [
    limit,
    optionalIdentity,
    createCsrfMiddlewareWhenCookiePresent(cookieConfig.refreshName),
    requireJsonBody,
  ] as const;
  router.post(
    "/contact",
    ...write,
    validateAdminRequest({ body: contactSubmissionInputSchema }),
    controller.contact,
  );
  router.post(
    "/issues",
    ...write,
    validateAdminRequest({ body: issueSubmissionInputSchema }),
    controller.issue,
  );
  return router;
};

export const supportAdminRoutes = (
  controller: SupportController,
  authenticate: RequestHandler,
): Router => {
  const router = Router();
  router.use(...administrator(authenticate));
  const params = supportParamsSchema;
  router.get(
    "/",
    ...bodylessRead({ query: supportListQuerySchema }),
    controller.list,
  );
  router.get("/:submissionId", ...bodylessRead({ params }), controller.detail);
  router.patch(
    "/:submissionId/status",
    ...adminWrite({ params, body: supportStatusInputSchema }),
    controller.changeStatus,
  );
  router.patch(
    "/:submissionId/note",
    ...adminWrite({ params, body: supportNoteInputSchema }),
    controller.saveNote,
  );
  return router;
};
