import type { Request, Response } from "express";

import {
  advertisingPreviewResponseSchema,
  advertisingSettingsResponseSchema,
  homeAdvertisingResponseSchema,
  updateAdvertisingSettingsInputSchema,
} from "@fury/contracts";

import { ResponseHelper } from "../../core/responses/api-response.js";
import { sanitizeRequestUrl } from "../../infrastructure/logger/request-sanitizer.js";
import { requestActorId } from "../../middlewares/admin-request.js";
import type { AdvertisingService } from "./advertising.service.js";

export class AdvertisingController {
  constructor(private readonly advertising: AdvertisingService) {}

  settings = async (request: Request, response: Response) => {
    const settings = await this.advertising.readSettings(
      requestActorId(request),
    );
    return this.ok(
      request,
      response,
      advertisingSettingsResponseSchema.shape.data.parse(settings),
      "Advertising settings loaded.",
    );
  };

  update = async (request: Request, response: Response) => {
    const input = updateAdvertisingSettingsInputSchema.parse(
      request.validated?.body,
    );
    const settings = await this.advertising.updateSettings(
      requestActorId(request),
      input,
    );
    return this.ok(
      request,
      response,
      advertisingSettingsResponseSchema.shape.data.parse(settings),
      "Advertising settings saved.",
    );
  };

  preview = async (request: Request, response: Response) =>
    this.ok(
      request,
      response,
      advertisingPreviewResponseSchema.shape.data.parse(
        await this.advertising.readPreview(),
      ),
      "Advertising preview eligibility loaded.",
    );
  home = async (request: Request, response: Response) => {
    const delivery = await this.advertising.readHomeDelivery();
    return this.ok(
      request,
      response,
      homeAdvertisingResponseSchema.shape.data.parse(delivery),
      "Home advertising eligibility loaded.",
    );
  };

  // Helper methods

  private ok(
    request: Request,
    response: Response,
    payload: unknown,
    message: string,
  ) {
    return ResponseHelper.ok(
      response,
      payload,
      message,
      sanitizeRequestUrl(request.originalUrl),
      request.requestId,
    );
  }
}
