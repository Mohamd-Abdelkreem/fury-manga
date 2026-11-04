import type { Request, Response } from "express";

import { ResponseHelper } from "../../core/responses/api-response.js";
import {
  libraryListQuerySchema,
  workIdParamsSchema,
  workRatingBodySchema,
  workSlugParamsSchema,
} from "./dto/library.dto.js";
import type { LibraryReadService } from "./library-read.service.js";
import type { LibraryService } from "./library.service.js";

export class LibraryController {
  constructor(
    private readonly library: LibraryService,
    private readonly reads: LibraryReadService,
  ) {}

  listBookmarks = async (
    request: Request,
    response: Response,
  ): Promise<Response> => {
    const query = libraryListQuerySchema.parse(request.validated?.query);
    const data = await this.reads.listBookmarks(request.user?.id ?? "", query);
    const message = "Personal bookmarks loaded.";
    const requestPath = request.path;
    const requestId = request.requestId;
    return ResponseHelper.ok(response, data, message, requestPath, requestId);
  };

  getSummary = async (
    request: Request,
    response: Response,
  ): Promise<Response> => {
    const data = await this.reads.getSummary(request.user?.id ?? "");
    const message = "Personal library summary loaded.";
    const requestPath = request.path;
    const requestId = request.requestId;
    return ResponseHelper.ok(response, data, message, requestPath, requestId);
  };

  getWorkStateBySlug = async (
    request: Request,
    response: Response,
  ): Promise<Response> => {
    const { workSlug } = workSlugParamsSchema.parse(request.validated?.params);
    const data = await this.reads.getWorkStateBySlug(
      request.user?.id ?? "",
      workSlug,
    );
    const message = "Personal Work state loaded.";
    const requestPath = request.path;
    const requestId = request.requestId;
    return ResponseHelper.ok(response, data, message, requestPath, requestId);
  };

  getWorkStateById = async (
    request: Request,
    response: Response,
  ): Promise<Response> => {
    const { workId } = workIdParamsSchema.parse(request.validated?.params);
    const data = await this.reads.getWorkStateById(
      request.user?.id ?? "",
      workId,
    );
    const message = "Personal Work state loaded.";
    const requestPath = request.path;
    const requestId = request.requestId;
    return ResponseHelper.ok(response, data, message, requestPath, requestId);
  };

  saveBookmark = async (
    request: Request,
    response: Response,
  ): Promise<Response> => {
    const { workId } = workIdParamsSchema.parse(request.validated?.params);
    const data = await this.library.saveBookmark(
      request.user?.id ?? "",
      workId,
    );
    const message = "Bookmark saved.";
    const requestPath = request.path;
    const requestId = request.requestId;
    return ResponseHelper.ok(response, data, message, requestPath, requestId);
  };

  removeBookmark = async (
    request: Request,
    response: Response,
  ): Promise<Response> => {
    const { workId } = workIdParamsSchema.parse(request.validated?.params);
    const data = await this.library.removeBookmark(
      request.user?.id ?? "",
      workId,
    );
    const message = "Bookmark removed.";
    const requestPath = request.path;
    const requestId = request.requestId;
    return ResponseHelper.ok(response, data, message, requestPath, requestId);
  };

  setRating = async (
    request: Request,
    response: Response,
  ): Promise<Response> => {
    const { workId } = workIdParamsSchema.parse(request.validated?.params);
    const body = workRatingBodySchema.parse(request.validated?.body);
    const data = await this.library.setRating(
      request.user?.id ?? "",
      workId,
      body.score,
    );
    const message = "Rating saved.";
    const requestPath = request.path;
    const requestId = request.requestId;
    return ResponseHelper.ok(response, data, message, requestPath, requestId);
  };

  getPublicRatingSummary = async (
    request: Request,
    response: Response,
  ): Promise<Response> => {
    const { workSlug } = workSlugParamsSchema.parse(request.validated?.params);
    const data = await this.reads.getPublicRatingSummary(workSlug);
    const message = "Public rating summary loaded.";
    const requestPath = request.path;
    const requestId = request.requestId;
    return ResponseHelper.ok(response, data, message, requestPath, requestId);
  };
}
