import type { Request, Response } from "express";

import { UnauthorizedException } from "../../core/errors/unauthorized.error.js";
import { ResponseHelper } from "../../core/responses/api-response.js";
import { communityRouteIdentity } from "../../infrastructure/logger/request-sanitizer.js";
import {
  dismissReportInputSchema,
  discussionCommentParamsSchema,
  listAdminCommentsInputSchema,
  listAdminReportsInputSchema,
  listFilterChoicesInputSchema,
  moderationHistoryQuerySchema,
  moderationReportParamsSchema,
  resolveReportsInputSchema,
  setVisibilityInputSchema,
  startReviewInputSchema,
} from "./dto/community.dto.js";
import type { ModerationService } from "./moderation.service.js";

export class ModerationController {
  constructor(private readonly moderation: ModerationService) {}

  listAdminComments = async (
    request: Request,
    response: Response,
  ): Promise<Response> => {
    const input = listAdminCommentsInputSchema.parse(request.validated?.body);
    const data = await this.moderation.listAdminComments(
      this.actorId(request),
      input,
    );
    return this.ok(request, response, data, "Moderation comments loaded.");
  };

  listAdminReports = async (
    request: Request,
    response: Response,
  ): Promise<Response> => {
    const input = listAdminReportsInputSchema.parse(request.validated?.body);
    const data = await this.moderation.listAdminReports(
      this.actorId(request),
      input,
    );
    return this.ok(request, response, data, "Moderation reports loaded.");
  };

  getAdminComment = async (
    request: Request,
    response: Response,
  ): Promise<Response> => {
    const { commentId } = discussionCommentParamsSchema.parse(
      request.validated?.params,
    );
    const data = await this.moderation.getAdminComment(
      this.actorId(request),
      commentId,
    );
    return this.ok(request, response, data, "Moderation comment loaded.");
  };

  getAdminReport = async (
    request: Request,
    response: Response,
  ): Promise<Response> => {
    const { reportId } = moderationReportParamsSchema.parse(
      request.validated?.params,
    );
    const data = await this.moderation.getAdminReport(
      this.actorId(request),
      reportId,
    );
    return this.ok(request, response, data, "Moderation report loaded.");
  };

  listHistory = async (
    request: Request,
    response: Response,
  ): Promise<Response> => {
    const { commentId } = discussionCommentParamsSchema.parse(
      request.validated?.params,
    );
    const { page } = moderationHistoryQuerySchema.parse(
      request.validated?.query,
    );
    const data = await this.moderation.listHistory(
      this.actorId(request),
      commentId,
      page,
    );
    return this.ok(request, response, data, "Moderation history loaded.");
  };

  listFilterChoices = async (
    request: Request,
    response: Response,
  ): Promise<Response> => {
    const input = listFilterChoicesInputSchema.parse(request.validated?.body);
    const data = await this.moderation.listFilterChoices(
      this.actorId(request),
      input,
    );
    return this.ok(request, response, data, "Moderation filters loaded.");
  };

  setVisibility = async (
    request: Request,
    response: Response,
  ): Promise<Response> => {
    const { commentId } = discussionCommentParamsSchema.parse(
      request.validated?.params,
    );
    const input = setVisibilityInputSchema.parse(request.validated?.body);
    const { ack } = await this.moderation.setVisibility(
      this.actorId(request),
      commentId,
      input,
    );
    return this.ok(request, response, ack, "Moderation visibility recorded.");
  };

  startReview = async (
    request: Request,
    response: Response,
  ): Promise<Response> => {
    const { reportId } = moderationReportParamsSchema.parse(
      request.validated?.params,
    );
    const input = startReviewInputSchema.parse(request.validated?.body);
    const { ack } = await this.moderation.startReview(
      this.actorId(request),
      reportId,
      input,
    );
    return this.ok(request, response, ack, "Report review recorded.");
  };

  dismissReport = async (
    request: Request,
    response: Response,
  ): Promise<Response> => {
    const { reportId } = moderationReportParamsSchema.parse(
      request.validated?.params,
    );
    const input = dismissReportInputSchema.parse(request.validated?.body);
    const { ack } = await this.moderation.dismissReport(
      this.actorId(request),
      reportId,
      input,
    );
    return this.ok(request, response, ack, "Report dismissal recorded.");
  };

  resolveReports = async (
    request: Request,
    response: Response,
  ): Promise<Response> => {
    const { commentId } = discussionCommentParamsSchema.parse(
      request.validated?.params,
    );
    const input = resolveReportsInputSchema.parse(request.validated?.body);
    const { ack } = await this.moderation.resolveReports(
      this.actorId(request),
      commentId,
      input,
    );
    return this.ok(request, response, ack, "Report resolution recorded.");
  };

  // Helper methods

  private actorId(request: Request): string {
    if (request.user === undefined) throw new UnauthorizedException();
    return request.user.id;
  }

  private ok(
    request: Request,
    response: Response,
    data: unknown,
    message: string,
  ): Response {
    const path =
      communityRouteIdentity(request.originalUrl) ?? "/community/[unknown]";
    return ResponseHelper.ok(response, data, message, path, request.requestId);
  }
}
