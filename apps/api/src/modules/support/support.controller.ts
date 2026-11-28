import type { Request, Response } from "express";

import {
  supportSubmissionResponseSchema,
  supportListResponseSchema,
  contactSubmissionInputSchema,
  issueSubmissionInputSchema,
  supportListQuerySchema,
  supportNoteInputSchema,
  supportParamsSchema,
  supportStatusInputSchema,
} from "@fury/contracts";

import { ResponseHelper } from "../../core/responses/api-response.js";
import { adminSupportRouteIdentity } from "../../infrastructure/logger/request-sanitizer.js";
import { requestActorId } from "../../middlewares/admin-request.js";
import type { SupportService } from "./support.service.js";

export class SupportController {
  constructor(private readonly support: SupportService) {}

  contact = async (request: Request, response: Response) => {
    const input = contactSubmissionInputSchema.parse(request.validated?.body);
    const data = await this.support.submitContact(
      request.user?.id ?? null,
      input,
    );
    return this.ok(
      request,
      response,
      supportSubmissionResponseSchema.shape.data.parse(data),
      "Submission accepted.",
    );
  };

  issue = async (request: Request, response: Response) => {
    const input = issueSubmissionInputSchema.parse(request.validated?.body);
    const data = await this.support.submitIssue(
      request.user?.id ?? null,
      input,
    );
    return this.ok(
      request,
      response,
      supportSubmissionResponseSchema.shape.data.parse(data),
      "Submission accepted.",
    );
  };

  list = async (request: Request, response: Response) => {
    const query = supportListQuerySchema.parse(request.validated?.query);
    const data = await this.support.list(requestActorId(request), query);
    return this.ok(
      request,
      response,
      supportListResponseSchema.shape.data.parse(data),
      "Inbox loaded.",
    );
  };

  detail = async (request: Request, response: Response) => {
    const { submissionId } = supportParamsSchema.parse(
      request.validated?.params,
    );
    const data = await this.support.detail(
      requestActorId(request),
      submissionId,
    );
    return this.ok(request, response, data, "Submission loaded.");
  };

  changeStatus = async (request: Request, response: Response) => {
    const { submissionId } = supportParamsSchema.parse(
      request.validated?.params,
    );
    const input = supportStatusInputSchema.parse(request.validated?.body);
    const data = await this.support.changeStatus(
      requestActorId(request),
      submissionId,
      input,
    );
    return this.ok(request, response, data, "Submission status confirmed.");
  };

  saveNote = async (request: Request, response: Response) => {
    const { submissionId } = supportParamsSchema.parse(
      request.validated?.params,
    );
    const input = supportNoteInputSchema.parse(request.validated?.body);
    const data = await this.support.saveNote(
      requestActorId(request),
      submissionId,
      input,
    );
    return this.ok(request, response, data, "Note saved.");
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
      adminSupportRouteIdentity(request.originalUrl) ?? "/support",
      request.requestId,
    );
  }
}
