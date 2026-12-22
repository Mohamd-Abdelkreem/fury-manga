import compression from "compression";
import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Application, type Request } from "express";
import type { IncomingMessage, ServerResponse } from "node:http";
import helmet from "helmet";
import type { CorsOptions } from "cors";
import type { Logger } from "pino";

import type { DatabaseClient } from "@fury/database";

import { appConfig } from "./core/config/app.config.js";
import {
  getMediaConfig,
  type MediaConfig,
} from "./core/config/media.config.js";
import { corsConfig } from "./core/config/cors.config.js";
import { NotFoundException } from "./core/errors/not-found.error.js";
import { ForbiddenException } from "./core/errors/forbidden.error.js";
import {
  createEmailDelivery,
  EmailService,
  type EmailDelivery,
} from "./infrastructure/email/index.js";
import {
  accountBackendRouteIdentity,
  adminSupportRouteIdentity,
  apiRouteIdentity,
  communityRouteIdentity,
  giftRouteIdentity,
  isPublicCommunityRequest,
  isPrivateLibraryRoute,
  isReaderRoute,
} from "./infrastructure/logger/request-sanitizer.js";
import { MediaStorage } from "./infrastructure/media/media-storage.js";
import {
  adminPreviewKind,
  createApiRateLimitMiddleware,
  createRequestLoggerMiddleware,
  errorHandler,
  notFound,
  requestId,
} from "./middlewares/index.js";
import { createApiRouter } from "./router.js";

type AppDependencies = Readonly<{
  database: DatabaseClient;
  logger: Logger;
  emailDelivery?: EmailDelivery;
  mediaConfig?: MediaConfig;
  mediaStorage?: MediaStorage;
  currentTime?: () => Date;
}>;

/**
 * The raw body length keeps an empty declared body distinguishable from an explicit
 * body, whichever content type declared it. A bodyless operation uses it to accept
 * an empty request while still rejecting a client-supplied one.
 */
const recordRawBodyLength = (
  request: IncomingMessage,
  _response: ServerResponse,
  buffer: Buffer,
): void => {
  (request as Request).rawBodyLength = buffer.length;
};

const buildCorsOriginValidator = (): CorsOptions["origin"] => {
  const allowedOrigins = new Set(corsConfig.allowedOrigins);

  return (origin, callback) => {
    if (origin === undefined || allowedOrigins.has(origin)) {
      callback(null, true);
      return;
    }

    callback(new ForbiddenException("Origin is not allowed by CORS."));
  };
};

export const createApp = ({
  database,
  logger,
  emailDelivery = createEmailDelivery(),
  mediaConfig = getMediaConfig(),
  mediaStorage = new MediaStorage(mediaConfig),
  currentTime,
}: AppDependencies): Application => {
  const app = express();

  app.disable("x-powered-by");
  app.set("json escape", true);
  app.set("trust proxy", appConfig.trustProxy);

  const corsOptions: CorsOptions = {
    origin: buildCorsOriginValidator(),
    credentials: corsConfig.credentials,
  };

  // Global middleware
  app.use(requestId);
  app.use((request, response, next) => {
    if (accountBackendRouteIdentity(request.originalUrl) !== undefined) {
      response.setHeader("Cache-Control", "private, no-store");
      response.vary("Authorization, Cookie");
      next();
      return;
    }
    const communityRoute = communityRouteIdentity(request.originalUrl);
    if (communityRoute !== undefined) {
      const isPublic = isPublicCommunityRequest(request.method, communityRoute);
      response.setHeader(
        "Cache-Control",
        isPublic ? "no-store" : "private, no-store",
      );
      if (!isPublic) response.vary("Authorization, Cookie");
      next();
      return;
    }
    if (
      giftRouteIdentity(request.originalUrl) !== undefined ||
      adminSupportRouteIdentity(request.originalUrl) !== undefined
    ) {
      response.setHeader("Cache-Control", "private, no-store");
      response.vary("Authorization, Cookie");
      next();
      return;
    }
    if (isReaderRoute(request.originalUrl)) {
      // A protected reader response depends on the caller's credentials and the
      // Chapter content. The header is set before parsing, the global limit and
      // authentication, so a malformed body, a global 429 and an early 401 all
      // carry it.
      response.setHeader("Cache-Control", "private, no-store");
      next();
      return;
    }
    if (apiRouteIdentity(request.originalUrl) !== undefined) {
      response.setHeader("Cache-Control", "no-store");
      // A personal response depends on the caller's credentials. The variation is
      // appended before any preceding failure and never replaces the CORS variation.
      if (isPrivateLibraryRoute(request.originalUrl)) {
        response.vary("Authorization");
        response.vary("Cookie");
      }
    }
    next();
  });
  app.use(createRequestLoggerMiddleware(logger));
  app.use(helmet());
  app.use(
    cors<Request>((request, callback) => {
      callback(
        null,
        communityRouteIdentity(request.originalUrl) === undefined &&
          adminSupportRouteIdentity(request.originalUrl) === undefined &&
          adminPreviewKind(request.path.slice(appConfig.apiPrefix.length)) ===
            undefined
          ? corsOptions
          : { ...corsOptions, exposedHeaders: ["Retry-After"] },
      );
    }),
  );
  app.use(cookieParser());
  app.use(compression());
  app.use(
    express.json({
      limit: appConfig.bodyLimit,
      verify: recordRawBodyLength,
    }),
  );
  app.use(
    express.urlencoded({
      extended: true,
      limit: appConfig.bodyLimit,
      verify: recordRawBodyLength,
    }),
  );

  // API routes
  app.use(
    appConfig.apiPrefix,
    createApiRateLimitMiddleware(),
    createApiRouter(
      database,
      new EmailService(emailDelivery),
      mediaStorage,
      currentTime,
    ),
  );

  // Final middleware
  app.use((request, response, next) => {
    if (
      communityRouteIdentity(request.originalUrl) !== undefined ||
      adminSupportRouteIdentity(request.originalUrl) !== undefined
    ) {
      next(new NotFoundException("Resource not found."));
      return;
    }
    notFound(request, response, next);
  });
  app.use(errorHandler);

  return app;
};
