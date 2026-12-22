import { ImageProcessor } from "./infrastructure/media/image-processor.js";
import { Router } from "express";
import { randomUUID } from "node:crypto";

import type { DatabaseClient } from "@fury/database";

import { jwtConfig } from "./core/config/auth.config.js";
import { getAdvertisingConfig } from "./core/config/advertising.config.js";
import { AppearanceRenditions } from "./infrastructure/media/appearance-rendition.js";
import { AppearanceController } from "./modules/appearance/appearance.controller.js";
import { AppearanceMediaService } from "./modules/appearance/appearance-media.service.js";
import {
  appearanceRoutes,
  commentAppearanceRoutes,
} from "./modules/appearance/appearance.routes.js";
import { AppearanceService } from "./modules/appearance/appearance.service.js";
import { NotificationController } from "./modules/notifications/notification.controller.js";
import { notificationRoutes } from "./modules/notifications/notification.routes.js";
import { NotificationService } from "./modules/notifications/notification.service.js";
import { AccountAvatarService } from "./modules/users/account-avatar.service.js";
import { BulkGrantService } from "./modules/gifts/bulk-grant.service.js";
import { GiftGrantService } from "./modules/gifts/gift-grant.service.js";
import { GiftController } from "./modules/gifts/gift.controller.js";
import { giftRoutes } from "./modules/gifts/gift.routes.js";
import { GiftService } from "./modules/gifts/gift.service.js";
import { NotFoundException } from "./core/errors/not-found.error.js";
import { openApiRoutes } from "./infrastructure/openapi/openapi.routes.js";
import type { MediaStorage } from "./infrastructure/media/media-storage.js";
import type { EmailService } from "./infrastructure/email/email.service.js";
import { createAuthenticationMiddleware } from "./middlewares/auth.middleware.js";
import { createCommunityWriteRateLimiter } from "./middlewares/rate-limit.middleware.js";
import { AdminOverviewController } from "./modules/admin/admin-overview.controller.js";
import { adminOverviewRoutes } from "./modules/admin/admin-overview.routes.js";
import { AdminOverviewService } from "./modules/admin/admin-overview.service.js";
import { AdvertisingController } from "./modules/advertising/advertising.controller.js";
import { advertisingRoutes } from "./modules/advertising/advertising.routes.js";
import { AdvertisingService } from "./modules/advertising/advertising.service.js";
import { SupportController } from "./modules/support/support.controller.js";
import {
  supportAdminRoutes,
  supportPublicRoutes,
} from "./modules/support/support.routes.js";
import { SupportService } from "./modules/support/support.service.js";
import { AdminUsersController } from "./modules/users/admin-users.controller.js";
import { adminUsersRoutes } from "./modules/users/admin-users.routes.js";
import { AdminUsersService } from "./modules/users/admin-users.service.js";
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
  currentTime: () => Date = () => new Date(),
): Router => {
  const router = Router();

  const healthService = new HealthService(database, mediaStorage);
  const healthController = new HealthController(healthService);
  const imageProcessor = new ImageProcessor();
  const mediaService = new MediaService(database, mediaStorage, imageProcessor);
  const appearanceRenditions = new AppearanceRenditions(
    database,
    mediaStorage,
    imageProcessor,
  );
  const giftDesigns = new GiftService(
    database,
    mediaService,
    appearanceRenditions,
  );
  const giftGrants = new GiftGrantService(database, () => new Date());
  const bulkGrants = new BulkGrantService(database, giftGrants, {
    secret: jwtConfig.accessSecret,
    createIdentifier: randomUUID,
    batchSize: 20,
  });
  const giftController = new GiftController(
    giftDesigns,
    giftGrants,
    bulkGrants,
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
    new PublicContentService(
      database,
      mediaStorage,
      currentTime,
      imageProcessor,
    ),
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
    new ChapterOpensService(database, { currentTime }),
  );
  const libraryController = new LibraryController(
    new LibraryService(database, {
      currentTime: () => new Date(),
    }),
    new LibraryReadService(database, readerProgressService),
  );

  const appearanceMedia = new AppearanceMediaService(
    database,
    appearanceRenditions,
  );
  const appearanceController = new AppearanceController(
    new AccountAvatarService(database),
    new AppearanceService(database),
    appearanceMedia,
  );
  const notifications = new NotificationController(
    new NotificationService(database, jwtConfig.accessSecret),
    appearanceMedia,
  );
  const communityController = new CommunityController(
    new CommunityService(database),
    new CommunityReadService(database),
  );
  const moderationController = new ModerationController(
    new ModerationService(database),
  );
  const communityWriteLimit = createCommunityWriteRateLimiter();

  const adminUsers = new AdminUsersController(new AdminUsersService(database));
  const overview = new AdminOverviewController(
    new AdminOverviewService(database, currentTime),
  );
  const support = new SupportController(new SupportService(database));
  const advertising = new AdvertisingController(
    new AdvertisingService(database, getAdvertisingConfig(), currentTime),
  );
  router.use(openApiRoutes());
  router.use(advertisingRoutes(advertising, authenticationMiddleware));
  router.use("/auth", authRoutes(authController, authenticationMiddleware));
  router.use("/users", usersRoutes(usersController, authenticationMiddleware));
  router.use(
    "/users/me",
    appearanceRoutes(appearanceController, authenticationMiddleware),
  );
  router.use(
    "/users/me/notifications",
    notificationRoutes(notifications, authenticationMiddleware),
  );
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
    commentAppearanceRoutes(appearanceController, authenticationMiddleware),
  );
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
  router.use(
    "/admin/gifts",
    giftRoutes(giftController, authenticationMiddleware),
  );
  router.use(
    "/admin/users",
    adminUsersRoutes(adminUsers, authenticationMiddleware),
  );
  router.use(
    "/admin/overview",
    adminOverviewRoutes(overview, authenticationMiddleware),
  );
  router.use(
    "/admin/support",
    supportAdminRoutes(support, authenticationMiddleware),
  );
  router.use(
    "/support",
    supportPublicRoutes(support, authenticationMiddleware),
  );
  router.use("/health", healthRoutes(healthController));
  router.use("/media", mediaRoutes(mediaController, authenticationMiddleware));

  return router;
};
