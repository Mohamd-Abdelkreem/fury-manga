import type { Request, Response } from "express";

import { ResponseHelper } from "../../core/responses/api-response.js";
import {
  readerChapterParamsSchema,
  readerOpenBodySchema,
  readerPageParamsSchema,
  readerPageQuerySchema,
  readerSaveBodySchema,
  readerWorkParamsSchema,
} from "./dto/reader.dto.js";
import type { ChapterOpensService } from "./chapter-opens.service.js";
import type { ReaderContentService } from "./reader-content.service.js";
import type { ReadingProgressService } from "./reading-progress.service.js";
import type { ReaderPageContent } from "./reader.types.js";

export class ReaderController {
  constructor(
    private readonly content: ReaderContentService,
    private readonly progress: ReadingProgressService,
    private readonly opens: ChapterOpensService,
  ) {}

  getChapterDescriptor = async (
    request: Request,
    response: Response,
  ): Promise<Response> => {
    const { workSlug, chapterNumber } = readerChapterParamsSchema.parse(
      request.validated?.params,
    );
    const data = await this.content.getChapterDescriptor(
      request.user?.id ?? "",
      workSlug,
      chapterNumber,
    );
    const message = "Reader chapter loaded.";
    const requestPath = request.path;
    const requestId = request.requestId;
    return ResponseHelper.ok(response, data, message, requestPath, requestId);
  };

  getProgress = async (
    request: Request,
    response: Response,
  ): Promise<Response> => {
    const { workSlug, chapterNumber } = readerChapterParamsSchema.parse(
      request.validated?.params,
    );
    const data = await this.progress.getChapterProgress(
      request.user?.id ?? "",
      workSlug,
      chapterNumber,
    );
    const message = "Reader progress loaded.";
    const requestPath = request.path;
    const requestId = request.requestId;
    return ResponseHelper.ok(response, data, message, requestPath, requestId);
  };

  saveProgress = async (
    request: Request,
    response: Response,
  ): Promise<Response> => {
    const { workSlug, chapterNumber } = readerChapterParamsSchema.parse(
      request.validated?.params,
    );
    const command = readerSaveBodySchema.parse(request.validated?.body);
    const data = await this.progress.saveChapterProgress(
      request.user?.id ?? "",
      workSlug,
      chapterNumber,
      command,
    );
    const message = "Reader progress saved.";
    const requestPath = request.path;
    const requestId = request.requestId;
    return ResponseHelper.ok(response, data, message, requestPath, requestId);
  };

  getResume = async (
    request: Request,
    response: Response,
  ): Promise<Response> => {
    const { workSlug } = readerWorkParamsSchema.parse(
      request.validated?.params,
    );
    const data = await this.progress.getWorkResume(
      request.user?.id ?? "",
      workSlug,
    );
    const message = "Reader resume loaded.";
    const requestPath = request.path;
    const requestId = request.requestId;
    return ResponseHelper.ok(response, data, message, requestPath, requestId);
  };

  recordOpen = async (
    request: Request,
    response: Response,
  ): Promise<Response> => {
    const { workSlug, chapterNumber } = readerChapterParamsSchema.parse(
      request.validated?.params,
    );
    const { visitId } = readerOpenBodySchema.parse(request.validated?.body);
    const result = await this.opens.recordChapterOpen(
      request.user?.id ?? "",
      workSlug,
      chapterNumber,
      visitId,
    );
    const message =
      result.outcome === "created"
        ? "Reader chapter opened."
        : "Reader chapter already opened.";
    const requestPath = request.path;
    const requestId = request.requestId;
    if (result.outcome === "created") {
      return ResponseHelper.created(
        response,
        result.visit,
        message,
        requestPath,
        requestId,
      );
    }
    return ResponseHelper.ok(
      response,
      result.visit,
      message,
      requestPath,
      requestId,
    );
  };

  getPageContent = async (
    request: Request,
    response: Response,
  ): Promise<Response> => {
    const { workSlug, chapterNumber, pageId } = readerPageParamsSchema.parse(
      request.validated?.params,
    );
    const { assetId } = readerPageQuerySchema.parse(request.validated?.query);
    const content = await this.content.getPageContent(
      request.user?.id ?? "",
      workSlug,
      chapterNumber,
      pageId,
      assetId,
    );
    const headers = this.pageHeaders(content);
    response.set(headers);
    return response.status(200).send(content.bytes);
  };

  headPageContent = async (
    request: Request,
    response: Response,
  ): Promise<Response> => {
    const { workSlug, chapterNumber, pageId } = readerPageParamsSchema.parse(
      request.validated?.params,
    );
    const { assetId } = readerPageQuerySchema.parse(request.validated?.query);
    const content = await this.content.getPageContent(
      request.user?.id ?? "",
      workSlug,
      chapterNumber,
      pageId,
      assetId,
    );
    const headers = this.pageHeaders(content);
    response.set(headers);
    return response.status(200).end();
  };

  // Helper methods

  /**
   * The representation headers of an authorized page. The content type, the
   * byte length and the inline disposition describe the stored file itself, and
   * the reader response never reaches a shared cache. A HEAD response carries
   * exactly these headers, so it describes the bytes a GET would return.
   */
  private pageHeaders(content: ReaderPageContent): Record<string, string> {
    return {
      "Content-Type": content.contentType,
      "Content-Length": String(content.byteLength),
      "Content-Disposition": "inline",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    };
  }
}
