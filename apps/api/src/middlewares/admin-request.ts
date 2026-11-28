import type { Request, RequestHandler } from "express";
import { z } from "zod";

import { adminEmptyQuerySchema } from "@fury/contracts";
import { UserRole } from "@fury/database";

import { NotFoundException } from "../core/errors/not-found.error.js";
import { UnauthorizedException } from "../core/errors/unauthorized.error.js";
import { ValidationException } from "../core/errors/validation.error.js";
import { authorizeRoles } from "./authorization.middleware.js";
import { csrfMiddleware } from "./csrf.middleware.js";
import { forbidRequestBody } from "./forbid-request-body.middleware.js";
import { validationMiddleware } from "./validation.middleware.js";

export const rejectHead: RequestHandler = (request, _response, next) => {
  if (request.method === "HEAD")
    throw new NotFoundException("Resource not found.");
  next();
};

export const requireJsonBody: RequestHandler = (request, _response, next) => {
  if (!request.is("application/json")) {
    throw new ValidationException([
      { field: "body", message: "This operation requires a JSON body." },
    ]);
  }
  next();
};

export const validateAdminRequest = (
  schemas: Parameters<typeof validationMiddleware>[0],
) =>
  validationMiddleware(
    { query: adminEmptyQuerySchema, ...schemas },
    {
      strictQueryEncoding: true,
      hideUnknownBodyKeys: true,
    },
  );

export const bodylessRead = (
  schemas: Omit<Parameters<typeof validationMiddleware>[0], "body"> = {},
) =>
  [
    forbidRequestBody,
    validateAdminRequest({ ...schemas, body: z.undefined() }),
  ] as const;

export const adminWrite = (
  schemas: Parameters<typeof validationMiddleware>[0],
) => [csrfMiddleware, requireJsonBody, validateAdminRequest(schemas)] as const;

export const administrator = (authenticate: RequestHandler) =>
  [rejectHead, authenticate, authorizeRoles(UserRole.ADMIN)] as const;

export const requestActorId = (request: Request): string => {
  if (!request.user)
    throw new UnauthorizedException("Authentication required.");
  return request.user.id;
};
