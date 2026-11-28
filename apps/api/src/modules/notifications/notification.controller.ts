import {
  notificationListQuerySchema,
  notificationParamsSchema,
  notificationReadAllInputSchema,
  notificationThumbnailQuerySchema,
} from "@fury/contracts";
import type { Request, Response } from "express";

import { UnauthorizedException } from "../../core/errors/unauthorized.error.js";
import { accountBackendRouteIdentity } from "../../infrastructure/logger/request-sanitizer.js";
import { ResponseHelper } from "../../core/responses/api-response.js";
import type { AppearanceMediaService } from "../appearance/appearance-media.service.js";
import type { NotificationService } from "./notification.service.js";

export class NotificationController {
  constructor(
    private readonly notifications: NotificationService,
    private readonly artwork: Pick<AppearanceMediaService, "readGiftThumbnail">,
  ) {}

  list = async (request: Request, response: Response) => {
    const query = notificationListQuerySchema.parse(request.validated?.query);
    return this.ok(
      request,
      response,
      await this.notifications.list(this.actor(request), query),
    );
  };

  unread = async (request: Request, response: Response) =>
    this.ok(
      request,
      response,
      await this.notifications.countUnread(this.actor(request)),
    );

  giftThumbnail = async (request: Request, response: Response) => {
    const { id } = notificationParamsSchema.parse(request.validated?.params);
    const { density } = notificationThumbnailQuerySchema.parse(
      request.validated?.query,
    );
    const { contentType, bytes } = await this.artwork.readGiftThumbnail(
      this.actor(request),
      id,
      density,
    );
    return response
      .set({
        "Content-Type": contentType,
        "Content-Length": String(bytes.length),
        "X-Content-Type-Options": "nosniff",
      })
      .send(bytes);
  };

  markOne = async (request: Request, response: Response) => {
    const { id } = notificationParamsSchema.parse(request.validated?.params);
    return this.ok(
      request,
      response,
      await this.notifications.markOne(this.actor(request), id),
    );
  };

  markAll = async (request: Request, response: Response) => {
    const { cutoff } = notificationReadAllInputSchema.parse(
      request.validated?.body,
    );
    return this.ok(
      request,
      response,
      await this.notifications.markAll(this.actor(request), cutoff),
    );
  };

  // Helper methods
  private actor(request: Request): string {
    if (!request.user) throw new UnauthorizedException();
    return request.user.id;
  }

  private ok(request: Request, response: Response, payload: unknown) {
    return ResponseHelper.ok(
      response,
      payload,
      "تم تحديث الإشعارات.",
      accountBackendRouteIdentity(request.originalUrl) ?? request.path,
      request.requestId,
    );
  }
}
