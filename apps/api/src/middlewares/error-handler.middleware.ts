import type { ErrorRequestHandler } from "express";

import type { ErrorEnvelope } from "@fury/contracts";

import { BadRequestException } from "../core/errors/bad-request.error.js";
import {
  apiRouteIdentity,
  communityRouteIdentity,
} from "../infrastructure/logger/request-sanitizer.js";
import { InternalServerError } from "../core/errors/internal-server.error.js";
import { HTTP_STATUS } from "../core/constants/http-status.constants.js";
import { AppError } from "../core/errors/app.error.js";
import { mapPrismaError } from "../infrastructure/database/prisma-error.mapper.js";
import { PayloadTooLargeException } from "../core/errors/payload-too-large.error.js";

type SafeErrorDiagnostic = Readonly<
  { kind: "Error"; name: string } | { kind: "Unknown" }
>;

const SAFE_ERROR_NAME = /^[A-Za-z][A-Za-z0-9_.-]{0,63}$/u;

const safeErrorDiagnostic = (error: unknown): SafeErrorDiagnostic => {
  if (!(error instanceof Error)) return { kind: "Unknown" };
  const name = SAFE_ERROR_NAME.test(error.name) ? error.name : "Error";
  return { kind: "Error", name };
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

/**
 * A body that the shared parsers cannot read is a client mistake, not a server
 * failure. The parser reports the exact boundary it rejected, so the request is
 * answered with that boundary instead of an internal error.
 */
const mapBodyParserError = (error: unknown): AppError | undefined => {
  if (!isRecord(error)) return undefined;
  if (error["type"] !== "entity.parse.failed") return undefined;
  return new BadRequestException("The request body is not valid JSON.");
};

const mapPayloadTooLargeError = (error: unknown): AppError | undefined => {
  if (!isRecord(error)) return undefined;
  if (error["type"] !== "entity.too.large") return undefined;
  return new PayloadTooLargeException();
};

const mapUnexpectedDatabaseError = (
  error: unknown,
  communityRoute: boolean,
): AppError => {
  const mapped = mapPrismaError(error);
  // Community domain conflicts and missing records are raised explicitly by the
  // service. An unexpected database constraint does not establish either result.
  if (communityRoute && mapped.statusCode < HTTP_STATUS.INTERNAL_SERVER_ERROR) {
    return new InternalServerError();
  }
  return mapped;
};

const createErrorResponse = (
  error: AppError,
  path: string,
  requestId: string,
): ErrorEnvelope => ({
  success: false,
  statusCode: error.statusCode,
  code: error.code,
  message: error.message,
  errors: error.errors?.length === 0 ? undefined : error.errors,
  requestId,
  timestamp: error.timestamp,
  path,
});

export const errorHandlerMiddleware: ErrorRequestHandler = (
  error: unknown,
  request,
  response,
  _next,
) => {
  let appError: AppError;
  const publicPath = apiRouteIdentity(request.originalUrl);
  let malformedPublicPath = false;
  if (publicPath !== undefined) {
    try {
      decodeURIComponent(request.originalUrl.split("?", 1)[0] ?? "");
    } catch {
      malformedPublicPath = true;
    }
  }

  if (
    publicPath !== undefined &&
    (malformedPublicPath || error instanceof URIError)
  ) {
    appError = new BadRequestException("Malformed request URL.");
  } else if (error instanceof AppError) {
    appError = error;
  } else {
    appError =
      mapBodyParserError(error) ??
      mapPayloadTooLargeError(error) ??
      mapUnexpectedDatabaseError(
        error,
        communityRouteIdentity(request.originalUrl) !== undefined,
      );
  }

  const logContext = {
    code: appError.code,
    requestId: request.requestId,
    statusCode: appError.statusCode,
    ...(appError.isOperational ? {} : { error: safeErrorDiagnostic(error) }),
  };

  if (appError.isOperational) {
    request.log.warn(logContext, appError.message);
  } else {
    request.log.error(logContext, appError.message);
  }

  return response
    .status(appError.statusCode)
    .json(
      createErrorResponse(
        appError,
        publicPath ?? request.path,
        request.requestId,
      ),
    );
};

export const errorHandler = errorHandlerMiddleware;
