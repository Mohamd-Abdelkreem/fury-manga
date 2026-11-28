import {
  accountRenditionQuerySchema,
  appearanceDesignParamsSchema,
  appearanceKindParamsSchema,
  appearanceSelectionBodySchema,
  commentRenditionQuerySchema,
  chapterArtworkParamsSchema,
  workArtworkParamsSchema,
  ownedAppearanceQuerySchema,
  setAccountAvatarInputSchema,
} from "@fury/contracts";
import type { Request, Response } from "express";

import { UnauthorizedException } from "../../core/errors/unauthorized.error.js";
import { accountBackendRouteIdentity } from "../../infrastructure/logger/request-sanitizer.js";
import { ResponseHelper } from "../../core/responses/api-response.js";
import type { AppearanceRendition } from "../../infrastructure/media/appearance-rendition.js";
import type { AccountAvatarService } from "../users/account-avatar.service.js";
import type { AppearanceMediaService } from "./appearance-media.service.js";
import type { AppearanceService } from "./appearance.service.js";

export class AppearanceController {
  constructor(
    private readonly avatars: AccountAvatarService,
    private readonly appearance: AppearanceService,
    private readonly images: AppearanceMediaService,
  ) {}

  read = async (request: Request, response: Response) =>
    this.ok(
      request,
      response,
      await this.appearance.readWithRenditions(this.actor(request)),
    );

  listOwned = async (request: Request, response: Response) => {
    const query = ownedAppearanceQuerySchema.parse(request.validated?.query);
    return this.ok(
      request,
      response,
      await this.appearance.listOwned(this.actor(request), query),
    );
  };

  setAvatar = async (request: Request, response: Response) => {
    const body = setAccountAvatarInputSchema.parse(request.validated?.body);
    return this.ok(
      request,
      response,
      await this.avatars.set(this.actor(request), body),
    );
  };

  setSelection = async (request: Request, response: Response) => {
    const { kind } = appearanceKindParamsSchema.parse(
      request.validated?.params,
    );
    const body = appearanceSelectionBodySchema.parse(request.validated?.body);
    return this.ok(
      request,
      response,
      await this.appearance.setSelection(this.actor(request), {
        ...body,
        kind,
      }),
    );
  };

  avatarRendition = async (request: Request, response: Response) => {
    const query = accountRenditionQuerySchema.parse(request.validated?.query);
    return this.image(
      response,
      await this.images.readOwnedRendition(this.actor(request), null, query),
    );
  };

  designRendition = async (request: Request, response: Response) => {
    const query = accountRenditionQuerySchema.parse(request.validated?.query);
    const { designId } = appearanceDesignParamsSchema.parse(
      request.validated?.params,
    );
    return this.image(
      response,
      await this.images.readOwnedRendition(
        this.actor(request),
        designId,
        query,
      ),
    );
  };

  workRendition = async (request: Request, response: Response) => {
    const params = workArtworkParamsSchema.parse(request.validated?.params);
    const query = commentRenditionQuerySchema.parse(request.validated?.query);
    return this.image(
      response,
      await this.images.readCommentRendition(
        undefined,
        { ...params, kind: "work" },
        query,
      ),
    );
  };

  chapterRendition = async (request: Request, response: Response) => {
    const params = chapterArtworkParamsSchema.parse(request.validated?.params);
    const query = commentRenditionQuerySchema.parse(request.validated?.query);
    return this.image(
      response,
      await this.images.readCommentRendition(
        this.actor(request),
        { ...params, kind: "chapter" },
        query,
      ),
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
      "تم تحميل بيانات المظهر.",
      accountBackendRouteIdentity(request.originalUrl) ?? request.path,
      request.requestId,
    );
  }

  private image(response: Response, rendition: AppearanceRendition) {
    return response
      .type(rendition.contentType)
      .set("X-Content-Type-Options", "nosniff")
      .end(rendition.bytes);
  }
}
