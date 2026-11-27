import type { Request, Response } from "express";
import type { DiscussionTargetInput } from "@fury/contracts";

import { UnauthorizedException } from "../../core/errors/unauthorized.error.js";
import { ResponseHelper } from "../../core/responses/api-response.js";
import { communityRouteIdentity } from "../../infrastructure/logger/request-sanitizer.js";
import type { CommunityReadService } from "./community-read.service.js";
import type { CommunityService } from "./community.service.js";
import type { CommunityCommandResult } from "./community.types.js";
import {
  chapterDiscussionParamsSchema,
  closeAttemptInputSchema,
  communityCommandParamsSchema,
  createCommentInputSchema,
  deleteOwnCommentInputSchema,
  discussionCommentParamsSchema,
  discussionQuerySchema,
  editCommentInputSchema,
  fileReportInputSchema,
  setLikeInputSchema,
  workDiscussionParamsSchema,
} from "./dto/community.dto.js";

export class CommunityController {
  constructor(
    private readonly community: CommunityService,
    private readonly reads: CommunityReadService,
  ) {}

  listDiscussion = async (
    request: Request,
    response: Response,
  ): Promise<Response> => {
    const { page } = discussionQuerySchema.parse(request.validated?.query);
    const data = await this.reads.listDiscussion(this.target(request), page);
    return this.ok(request, response, data, "Discussion loaded.");
  };

  listViewerDiscussion = async (
    request: Request,
    response: Response,
  ): Promise<Response> => {
    const { page } = discussionQuerySchema.parse(request.validated?.query);
    const data = await this.reads.listViewerDiscussion(
      this.actorId(request),
      this.target(request),
      page,
    );
    return this.ok(request, response, data, "Viewer discussion loaded.");
  };

  createComment = async (
    request: Request,
    response: Response,
  ): Promise<Response> => {
    const input = createCommentInputSchema.parse(request.validated?.body);
    const result = await this.community.createComment(
      this.actorId(request),
      this.target(request),
      input,
    );
    return this.acknowledgeCreation(
      request,
      response,
      result,
      "Comment created.",
    );
  };

  editComment = async (
    request: Request,
    response: Response,
  ): Promise<Response> => {
    const { commentId } = discussionCommentParamsSchema.parse(
      request.validated?.params,
    );
    const input = editCommentInputSchema.parse(request.validated?.body);
    const { ack } = await this.community.editComment(
      this.actorId(request),
      commentId,
      input,
    );
    return this.ok(request, response, ack, "Comment edited.");
  };

  deleteOwnComment = async (
    request: Request,
    response: Response,
  ): Promise<Response> => {
    const { commentId } = discussionCommentParamsSchema.parse(
      request.validated?.params,
    );
    const input = deleteOwnCommentInputSchema.parse(request.validated?.body);
    const { ack } = await this.community.deleteOwnComment(
      this.actorId(request),
      commentId,
      input,
    );
    return this.ok(request, response, ack, "Comment removed.");
  };

  setLike = async (request: Request, response: Response): Promise<Response> => {
    const { commentId } = discussionCommentParamsSchema.parse(
      request.validated?.params,
    );
    const input = setLikeInputSchema.parse(request.validated?.body);
    const { ack } = await this.community.setLike(
      this.actorId(request),
      commentId,
      input,
    );
    return this.ok(request, response, ack, "Like state recorded.");
  };

  fileReport = async (
    request: Request,
    response: Response,
  ): Promise<Response> => {
    const { commentId } = discussionCommentParamsSchema.parse(
      request.validated?.params,
    );
    const input = fileReportInputSchema.parse(request.validated?.body);
    const result = await this.community.fileReport(
      this.actorId(request),
      commentId,
      input,
    );
    return this.acknowledgeCreation(request, response, result, "Report filed.");
  };

  getReceipt = async (
    request: Request,
    response: Response,
  ): Promise<Response> => {
    const { commandId } = communityCommandParamsSchema.parse(
      request.validated?.params,
    );
    const data = await this.reads.getReceipt(this.actorId(request), commandId);
    return this.ok(request, response, data, "Command receipt checked.");
  };

  closeAttempt = async (
    request: Request,
    response: Response,
  ): Promise<Response> => {
    const { commandId } = communityCommandParamsSchema.parse(
      request.validated?.params,
    );
    const { operation } = closeAttemptInputSchema.parse(
      request.validated?.body,
    );
    const data = await this.community.closeAttempt(
      this.actorId(request),
      commandId,
      operation,
    );
    return this.ok(request, response, data, "Command attempt reconciled.");
  };

  // Helper methods

  private target(request: Request): DiscussionTargetInput {
    const params = request.validated?.params;
    if (Object.hasOwn(request.params, "chapterId")) {
      return {
        kind: "chapter",
        ...chapterDiscussionParamsSchema.parse(params),
      };
    }
    return { kind: "work", ...workDiscussionParamsSchema.parse(params) };
  }

  private actorId(request: Request): string {
    if (request.user === undefined) throw new UnauthorizedException();
    return request.user.id;
  }

  private path(request: Request): string {
    return (
      communityRouteIdentity(request.originalUrl) ?? "/community/[unknown]"
    );
  }

  private ok(
    request: Request,
    response: Response,
    data: unknown,
    message: string,
  ): Response {
    return ResponseHelper.ok(
      response,
      data,
      message,
      this.path(request),
      request.requestId,
    );
  }

  private acknowledgeCreation(
    request: Request,
    response: Response,
    result: CommunityCommandResult,
    message: string,
  ): Response {
    if (result.replayed) return this.ok(request, response, result.ack, message);
    return ResponseHelper.created(
      response,
      result.ack,
      message,
      this.path(request),
      request.requestId,
    );
  }
}
