import { UserRole } from "@fury/database";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import type { NextFunction, Request, Response } from "express";

import type { AuthRouteLimit } from "../core/config/auth-rate-limit.config.js";
import {
  communityWriteLimits,
  mediaUploadLimits,
  rateLimitConfig,
} from "../core/config/rate-limit.config.js";
import { TooManyRequestsException } from "../core/errors/too-many-requests.error.js";
import { readRequestAccessToken } from "./auth.middleware.js";

const rateLimitHandler = (
  _request: Request,
  _response: Response,
  next: NextFunction,
): void => {
  next(new TooManyRequestsException());
};

export const createApiRateLimitMiddleware = () =>
  rateLimit({
    windowMs: rateLimitConfig.windowMs,
    keyGenerator: (request) => {
      const access = readRequestAccessToken(request);
      return access?.valid
        ? `account:${access.payload.userId}`
        : `source:${ipKeyGenerator(request.ip ?? request.socket.remoteAddress ?? "unknown")}`;
    },
    limit: (request) => {
      const access = readRequestAccessToken(request);
      if (!access?.valid) return rateLimitConfig.maxRequests;
      // The signed role sets the quota. Protected routes still check the live account.
      return access.payload.role === UserRole.ADMIN
        ? rateLimitConfig.adminMaxRequests
        : rateLimitConfig.userMaxRequests;
    },
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: rateLimitHandler,
  });

export const createMediaUploadRateLimiter = () =>
  rateLimit({
    windowMs: 15 * 60_000,
    limit: (request) =>
      request.user?.role === UserRole.ADMIN
        ? mediaUploadLimits.admin
        : mediaUploadLimits.user,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (request) =>
      `media-upload:${request.user?.id ?? "unauthenticated"}`,
    handler: rateLimitHandler,
  });

/**
 * The reader's own save limiter. The browser coalesces its saves, so the bound
 * sits above the planned coalescing rate and only stops a write flood. It adds to
 * the existing global limiter and never weakens it.
 */
export const createReaderProgressRateLimiter = () =>
  rateLimit({
    windowMs: 60_000,
    limit: 60,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (request) =>
      `reader-progress:${request.user?.id ?? "unauthenticated"}`,
    handler: rateLimitHandler,
  });

/**
 * The reader's own deliberate-visit limiter. A visit is dispatched once per
 * intentional entry, so the bound is generous for the actor and sits below the
 * global bound, which it never weakens.
 */
export const createReaderOpenRateLimiter = () =>
  rateLimit({
    windowMs: 60_000,
    limit: 30,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (request) =>
      `reader-open:${request.user?.id ?? "unauthenticated"}`,
    handler: rateLimitHandler,
  });

export const createCommunityWriteRateLimiter = () =>
  rateLimit({
    windowMs: 60_000,
    limit: (request) =>
      request.user?.role === UserRole.ADMIN
        ? communityWriteLimits.admin
        : communityWriteLimits.user,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (request) =>
      `community-write:${request.user?.id ?? "unauthenticated"}`,
    handler: rateLimitHandler,
  });

export const createSourceRateLimiter = (config: AuthRouteLimit) =>
  rateLimit({
    windowMs: config.windowMs,
    limit: config.max,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: rateLimitHandler,
  });

export const createKeyedAuthRateLimiter = (
  config: AuthRouteLimit,
  keyBuilder: (request: Request) => string,
) =>
  rateLimit({
    windowMs: config.windowMs,
    limit: config.max,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (request) => `auth:${config.name}:${keyBuilder(request)}`,
    handler: rateLimitHandler,
  });
