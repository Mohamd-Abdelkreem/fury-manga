import type { Request, Response } from "express";

import { adminOverviewResponseSchema } from "@fury/contracts";

import { ResponseHelper } from "../../core/responses/api-response.js";
import { adminSupportRouteIdentity } from "../../infrastructure/logger/request-sanitizer.js";
import { requestActorId } from "../../middlewares/admin-request.js";
import type { AdminOverviewService } from "./admin-overview.service.js";

export class AdminOverviewController {
  constructor(private readonly overview: AdminOverviewService) {}

  read = async (request: Request, response: Response) => {
    const data = adminOverviewResponseSchema.shape.data.parse(
      await this.overview.read(requestActorId(request)),
    );
    return ResponseHelper.ok(
      response,
      data,
      "Dashboard loaded.",
      adminSupportRouteIdentity(request.originalUrl) ?? "/admin/overview",
      request.requestId,
    );
  };
}
