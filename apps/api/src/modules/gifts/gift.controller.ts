import type { Request, Response } from "express";

import {
  confirmBulkGiftGrantInputSchema,
  bulkGiftOperationParamsSchema,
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

import { UnauthorizedException } from "../../core/errors/unauthorized.error.js";
import { ResponseHelper } from "../../core/responses/api-response.js";
import { giftRouteIdentity } from "../../infrastructure/logger/request-sanitizer.js";
import type { BulkGrantService } from "./bulk-grant.service.js";
import type { GiftGrantService } from "./gift-grant.service.js";
import type { GiftService } from "./gift.service.js";

export class GiftController {
  constructor(
    private readonly designs: GiftService,
    private readonly grants: GiftGrantService,
    private readonly bulk: BulkGrantService,
  ) {}

  list = async (request: Request, response: Response) => {
    const query = giftDesignListQuerySchema.parse(request.validated?.query);
    const designs = await this.designs.list(this.actor(request), query);
    return this.ok(request, response, designs, "Gift designs loaded.");
  };

  get = async (request: Request, response: Response) => {
    const { giftId } = giftDesignParamsSchema.parse(request.validated?.params);
    const design = await this.designs.get(this.actor(request), giftId);
    return this.ok(request, response, design, "Gift design loaded.");
  };

  create = async (request: Request, response: Response) => {
    const input = createGiftDesignCommandSchema.parse(request.validated?.body);
    const design = await this.designs.create(this.actor(request), input);
    return this.ok(request, response, design, "Gift design saved.");
  };

  edit = async (request: Request, response: Response) => {
    const { giftId } = giftDesignParamsSchema.parse(request.validated?.params);
    const input = editGiftDesignInputSchema.parse(request.validated?.body);
    const design = await this.designs.edit(this.actor(request), giftId, input);
    return this.ok(request, response, design, "Gift design updated.");
  };

  lifecycle = async (request: Request, response: Response) => {
    const { giftId } = giftDesignParamsSchema.parse(request.validated?.params);
    const input = giftDesignLifecycleInputSchema.parse(request.validated?.body);
    const design = await this.designs.changeLifecycle(
      this.actor(request),
      giftId,
      input,
    );
    return this.ok(request, response, design, "Gift design status confirmed.");
  };

  rendition = async (request: Request, response: Response) => {
    const { giftId } = giftDesignParamsSchema.parse(request.validated?.params);
    const query = giftRenditionQuerySchema.parse(request.validated?.query);
    const { contentType, bytes } = await this.designs.readRendition(
      this.actor(request),
      giftId,
      query,
    );
    return response
      .set({
        "Content-Type": contentType,
        "Content-Length": String(bytes.length),
        "X-Content-Type-Options": "nosniff",
      })
      .send(bytes);
  };

  history = async (request: Request, response: Response) => {
    const query = giftGrantHistoryQuerySchema.parse(request.validated?.query);
    const history = await this.grants.history(this.actor(request), query);
    return this.ok(request, response, history, "Gift history loaded.");
  };

  issue = async (request: Request, response: Response) => {
    const input = issueGiftGrantInputSchema.parse(request.validated?.body);
    const grant = await this.grants.issue(this.actor(request), input);
    return this.ok(request, response, grant, "Gift grant confirmed.");
  };

  revoke = async (request: Request, response: Response) => {
    const { grantId } = giftGrantParamsSchema.parse(request.validated?.params);
    const input = revokeGiftGrantBodySchema.parse(request.validated?.body);
    const grant = await this.grants.revoke(this.actor(request), {
      ...input,
      grantId,
    });
    return this.ok(request, response, grant, "Gift revocation confirmed.");
  };

  preview = async (request: Request, response: Response) => {
    const { giftId } = previewBulkGiftGrantInputSchema.parse(
      request.validated?.body,
    );
    const preview = await this.bulk.preview(this.actor(request), giftId);
    return this.ok(request, response, preview, "Bulk recipients previewed.");
  };

  confirm = async (request: Request, response: Response) => {
    const input = confirmBulkGiftGrantInputSchema.parse(
      request.validated?.body,
    );
    const confirmation = await this.bulk.confirm(this.actor(request), input);
    return this.ok(
      request,
      response,
      confirmation,
      "Bulk operation status loaded.",
    );
  };

  bulkProgress = async (request: Request, response: Response) => {
    const { operationId } = bulkGiftOperationParamsSchema.parse(
      request.validated?.params,
    );
    const progress = await this.bulk.readProgress(
      this.actor(request),
      operationId,
    );
    return this.ok(
      request,
      response,
      progress,
      "Bulk operation status loaded.",
    );
  };

  resumeBulk = async (request: Request, response: Response) => {
    const { operationId } = bulkGiftOperationParamsSchema.parse(
      request.validated?.params,
    );
    const progress = await this.bulk.resume(this.actor(request), operationId);
    return this.ok(
      request,
      response,
      progress,
      "Bulk operation status loaded.",
    );
  };

  reconcileBulk = async (request: Request, response: Response) => {
    const { operationId } = bulkGiftOperationParamsSchema.parse(
      request.validated?.params,
    );
    const result = await this.bulk.reconcile(this.actor(request), operationId);
    return this.ok(request, response, result, "Bulk confirmation reconciled.");
  };

  // Helper methods
  private actor(request: Request) {
    if (!request.user)
      throw new UnauthorizedException("Authentication required.");
    return request.user.id;
  }

  private ok(
    request: Request,
    response: Response,
    payload: unknown,
    message: string,
  ) {
    const path = giftRouteIdentity(request.originalUrl) ?? request.path;
    return ResponseHelper.ok(
      response,
      payload,
      message,
      path,
      request.requestId,
    );
  }
}
