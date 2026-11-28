import type { Request, Response } from "express";

import {
  adminUserDetailResponseSchema,
  adminUserListResponseSchema,
  adminUserNoteInputSchema,
  adminUserNoteResponseSchema,
  adminUserParamsSchema,
  adminUserQuerySchema,
  adminUserStatusInputSchema,
  adminUserStatusResponseSchema,
} from "@fury/contracts";

import { ResponseHelper } from "../../core/responses/api-response.js";
import { adminSupportRouteIdentity } from "../../infrastructure/logger/request-sanitizer.js";
import { requestActorId } from "../../middlewares/admin-request.js";
import type { AdminUsersService } from "./admin-users.service.js";

export class AdminUsersController {
  constructor(private readonly users: AdminUsersService) {}

  list = async (request: Request, response: Response) => {
    const query = adminUserQuerySchema.parse(request.validated?.query);
    const data = await this.users.list(requestActorId(request), query);
    return this.ok(
      request,
      response,
      adminUserListResponseSchema.shape.data.parse(data),
      "Accounts loaded.",
    );
  };

  detail = async (request: Request, response: Response) => {
    const { userId } = adminUserParamsSchema.parse(request.validated?.params);
    const data = await this.users.detail(requestActorId(request), userId);
    return this.ok(
      request,
      response,
      adminUserDetailResponseSchema.shape.data.parse(data),
      "Account loaded.",
    );
  };

  addNote = async (request: Request, response: Response) => {
    const { userId } = adminUserParamsSchema.parse(request.validated?.params);
    const input = adminUserNoteInputSchema.parse(request.validated?.body);
    const data = await this.users.addNote(
      requestActorId(request),
      userId,
      input,
    );
    return this.ok(
      request,
      response,
      adminUserNoteResponseSchema.shape.data.parse(data),
      "Note saved.",
    );
  };

  changeStatus = async (request: Request, response: Response) => {
    const { userId } = adminUserParamsSchema.parse(request.validated?.params);
    const input = adminUserStatusInputSchema.parse(request.validated?.body);
    const data = await this.users.changeStatus(
      requestActorId(request),
      userId,
      input,
    );
    return this.ok(
      request,
      response,
      adminUserStatusResponseSchema.shape.data.parse(data),
      "Account status confirmed.",
    );
  };

  // Helper methods

  private ok(
    request: Request,
    response: Response,
    data: unknown,
    message: string,
  ) {
    return ResponseHelper.ok(
      response,
      data,
      message,
      adminSupportRouteIdentity(request.originalUrl) ?? "/admin/users",
      request.requestId,
    );
  }
}
