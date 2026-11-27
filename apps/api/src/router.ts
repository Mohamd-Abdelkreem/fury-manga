import { ImageProcessor } from "./infrastructure/media/image-processor.js";
import { Router } from "express";
import { randomUUID } from "node:crypto";

import type { DatabaseClient } from "@fury/database";

import { NotFoundException } from "./core/errors/not-found.error.js";
import { openApiRoutes } from "./infrastructure/openapi/openapi.routes.js";
import type { MediaStorage } from "./infrastructure/media/media-storage.js";
import type { EmailService } from "./infrastructure/email/email.service.js";
import { createAuthenticationMiddleware } from "./middlewares/auth.middleware.js";
import { createCommunityWriteRateLimiter } from "./middlewares/rate-limit.middleware.js";
import {
  AuthController,
  authRoutes,
  AuthService,
  CategoryManagementService,
  ChapterManagementService,
  ContentManagementController,
  contentRoutes,
  HealthController,
  healthRoutes,
  HealthService,
  LibraryController,
  libraryPublicRoutes,
  libraryRoutes,
  LibraryReadService,
  LibraryService,
  MediaController,
  mediaRoutes,
  MediaService,
  UsersController,
  usersRoutes,
  UsersService,
  PublicContentService,
  PublicationManagementService,
  PublicContentController,
  ReaderController,
  ReaderContentService,
  readerRoutes,
  ReadingProgressService,
  ChapterOpensService,
  WorkManagementService,
  CommunityController,
  CommunityReadService,
  communityRoutes,
  CommunityService,
  ModerationController,
  moderationRoutes,
  ModerationService,
} from "./modules/index.js";

export const createApiRouter = (
  database: DatabaseClient,
  emailService: EmailService,
  mediaStorage: MediaStorage,
): Router => {
  const router = Router();

  const healthService = new HealthService(database, mediaStorage);
  const healthController = new HealthController(healthService);
  const mediaService = new MediaService(
    database,
    mediaStorage,
    new ImageProcessor(),
  );
  const mediaController = new MediaController(mediaService);
  const authenticationMiddleware = createAuthenticationMiddleware(database);
  const authController = new AuthController(
    new AuthService(database, emailService),
  );
  const usersController = new UsersController(new UsersService(database));
  const publicationDependencies = {
    currentTime: () => new Date(),
    createIdentifier: randomUUID,
  };
  const publicContentController = new PublicContentController(
    new PublicContentService(database, mediaStorage),
  );
  const contentManagementController = new ContentManagementController(
    new CategoryManagementService(database),
    new WorkManagementService(database, mediaService, publicationDependencies),
    new ChapterManagementService(database),
    new PublicationManagementService(database, publicationDependencies),
  );
  const readerProgressService = new ReadingProgressService(database, {
    currentTime: () => new Date(),
  });
  const readerController = new ReaderController(
    new ReaderContentService(database, mediaStorage),
    readerProgressService,
    new ChapterOpensService(database, { currentTime: () => new Date() }),
  );
  const libraryController = new LibraryController(
    new LibraryService(database, {
      currentTime: () => new Date(),
    }),
    new LibraryReadService(database, readerProgressService),
  );

  const communityController = new CommunityController(
    new CommunityService(database),
    new CommunityReadService(database),
  );
  const moderationController = new ModerationController(
    new ModerationService(database),
  );
  const communityWriteLimit = createCommunityWriteRateLimiter();

  router.use(openApiRoutes());
  router.use("/auth", authRoutes(authController, authenticationMiddleware));
  router.use("/users", usersRoutes(usersController, authenticationMiddleware));
  router.use(
    "/content",
    contentRoutes(
      publicContentController,
      contentManagementController,
      authenticationMiddleware,
    ),
  );
  router.use("/library", libraryPublicRoutes(libraryController));
  router.use(
    "/library",
    libraryRoutes(libraryController, authenticationMiddleware),
  );
  router.use(
    "/reader",
    readerRoutes(readerController, authenticationMiddleware),
  );
  // Express otherwise forwards HEAD to a matching GET handler.
  router.use("/community", (request, _response, next) => {
    if (request.method === "HEAD") {
      next(new NotFoundException("Resource not found."));
      return;
    }
    next();
  });
  router.use(
    "/community",
    communityRoutes(
      communityController,
      authenticationMiddleware,
      communityWriteLimit,
    ),
  );
  router.use(
    "/community/admin",
    moderationRoutes(
      moderationController,
      authenticationMiddleware,
      communityWriteLimit,
    ),
  );
  router.use("/health", healthRoutes(healthController));
  router.use("/media", mediaRoutes(mediaController, authenticationMiddleware));

  return router;
};
