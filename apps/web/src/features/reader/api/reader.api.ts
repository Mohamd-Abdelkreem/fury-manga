import {
  contentIdSchema,
  readerChapterParamsSchema,
  readerDescriptorResponseSchema,
  readerOpenBodySchema,
  readerOpenCreatedResponseSchema,
  readerOpenReplayedResponseSchema,
  readerErrorResponseSchema,
  readerPageParamsSchema,
  readerPageQuerySchema,
  readerProgressResponseSchema,
  readerResumeResponseSchema,
  readerSaveBodySchema,
  readerSaveResponseSchema,
  readerWorkParamsSchema,
  type ReaderDescriptor,
  type ReaderOpenData,
  type ReaderProgress,
  type ReaderResume,
  type ReaderSaveData,
} from "@fury/contracts";
import { z } from "zod";
import { isAxiosError } from "axios";

import { readImage } from "@/services/api/image-read";
import {
  apiClient,
  isCancelledApiRequest,
  type ApiResponse,
} from "@/services/api/api-client";

import { SafeReaderError } from "../model/reader.errors";

export {
  SafeReaderError,
  isReaderErrorCode,
  type ReaderErrorCode,
} from "../model/reader.errors";

const toSafeReaderError = async (error: unknown): Promise<SafeReaderError> => {
  if (error instanceof SafeReaderError) return error;
  // A cancelled request is not a refusal and not a network failure, so it keeps its
  // own meaning instead of becoming a fabricated outcome.
  if (isCancelledApiRequest(error)) return new SafeReaderError("CANCELLED", 0);
  if (!isAxiosError(error) || error.response === undefined)
    return new SafeReaderError("NETWORK_ERROR", 0);
  const response = error.response;
  let payload: unknown = response.data;
  if (payload instanceof Blob && payload.size <= 65_536) {
    try {
      payload = JSON.parse(await payload.text()) as unknown;
    } catch {
      // An unreadable error body is an invalid wire outcome, never a raw transport cause.
      return new SafeReaderError("INVALID_RESPONSE", response.status);
    }
  }
  const parsed = readerErrorResponseSchema.safeParse(payload);
  if (!parsed.success || parsed.data.statusCode !== response.status) {
    return new SafeReaderError("INVALID_RESPONSE", response.status);
  }
  const retryHeader: unknown = response.headers["retry-after"];
  const retrySeconds =
    typeof retryHeader === "string" && /^\d{1,4}$/u.test(retryHeader)
      ? Number(retryHeader)
      : null;
  return new SafeReaderError(
    parsed.data.code,
    response.status,
    parsed.data.requestId,
    parsed.data.errors?.map((field) => field.field) ?? [],
    retrySeconds !== null && retrySeconds > 0 && retrySeconds <= 3600
      ? retrySeconds
      : null,
  );
};

/**
 * A permanent rejection of the submitted input. It never becomes a network
 * error, a hidden retry or an acknowledged save.
 */
export const validateReaderInput = <T>(
  schema: z.ZodType<T>,
  value: unknown,
): T => {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new SafeReaderError("VALIDATION_ERROR", 400);
  return parsed.data;
};

/**
 * A response is accepted only when it matches the shared contract. Anything else
 * is an invalid response and never reaches a cache as data.
 */
export const readReaderResult = <T>(
  schema: z.ZodType<T>,
  value: unknown,
): T => {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new SafeReaderError("INVALID_RESPONSE", 0);
  return parsed.data;
};

const signalConfig = (
  signal: AbortSignal | undefined,
): { signal?: AbortSignal } => (signal === undefined ? {} : { signal });

/**
 * A bodyless operation must send no body and no body content type, so the server
 * can tell an empty request apart from a client-supplied body.
 */
const bodylessConfig = (
  signal: AbortSignal | undefined,
): { headers: { "Content-Type": false }; signal?: AbortSignal } => ({
  headers: { "Content-Type": false },
  ...signalConfig(signal),
});

const readReaderResponse = async <T>(
  schema: z.ZodType<{ statusCode: number; data: T }>,
  request: () => Promise<{ data: unknown; status: number }>,
  matches: (payload: T) => boolean,
): Promise<T> => {
  try {
    const response = await request();
    const envelope = readReaderResult(schema, response.data);
    if (response.status !== envelope.statusCode || !matches(envelope.data)) {
      throw new SafeReaderError("INVALID_RESPONSE", response.status);
    }
    return envelope.data;
  } catch (error: unknown) {
    throw await toSafeReaderError(error);
  }
};

export type ReaderPageContent = Readonly<{
  bytes: Blob;
  contentType: string;
}>;

/**
 * The protected reader adapter. It owns one authenticated boundary on the
 * central transport, so the reader keeps no second client and no second session.
 */
export const readerApi = {
  async getDescriptor(
    workSlug: string,
    chapterNumber: number,
    signal?: AbortSignal,
  ): Promise<ReaderDescriptor> {
    const params = validateReaderInput(readerChapterParamsSchema, {
      workSlug,
      chapterNumber,
    });
    return readReaderResponse(
      readerDescriptorResponseSchema,
      () =>
        apiClient.get<ApiResponse<unknown>>(
          `/reader/works/${params.workSlug}/chapters/${String(params.chapterNumber)}`,
          bodylessConfig(signal),
        ),
      (descriptor) =>
        descriptor.workSlug === params.workSlug &&
        descriptor.chapterNumber === params.chapterNumber,
    );
  },

  /**
   * The protected bytes of one page. The response is the stored file itself, so
   * a stored animation keeps its stored animation.
   */
  async getPageContent(
    workSlug: string,
    chapterNumber: number,
    page: Readonly<{ pageId: string; assetId: string; byteLength: number }>,
    signal?: AbortSignal,
  ): Promise<ReaderPageContent> {
    const params = validateReaderInput(readerPageParamsSchema, {
      workSlug,
      chapterNumber,
      pageId: page.pageId,
    });
    const query = validateReaderInput(readerPageQuerySchema, {
      assetId: page.assetId,
    });
    const byteLength = validateReaderInput(
      z.number().int().positive(),
      page.byteLength,
    );
    try {
      const response = await readImage(
        () =>
          apiClient.get<Blob>(
            `/reader/works/${params.workSlug}/chapters/${String(params.chapterNumber)}/pages/${params.pageId}/content`,
            { responseType: "blob", params: query, ...bodylessConfig(signal) },
          ),
        signal,
        "reader",
      );
      const contentType: unknown = response.headers["content-type"];
      if (
        response.status !== 200 ||
        !(response.data instanceof Blob) ||
        response.data.size !== byteLength ||
        typeof contentType !== "string" ||
        !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(
          contentType.split(";")[0]?.trim() ?? "",
        )
      )
        throw new SafeReaderError("INVALID_RESPONSE", response.status);
      return {
        bytes: response.data,
        contentType:
          typeof contentType === "string"
            ? contentType
            : "application/octet-stream",
      };
    } catch (error: unknown) {
      throw await toSafeReaderError(error);
    }
  },

  async getProgress(
    workSlug: string,
    chapterNumber: number,
    signal?: AbortSignal,
  ): Promise<ReaderProgress> {
    const params = validateReaderInput(readerChapterParamsSchema, {
      workSlug,
      chapterNumber,
    });
    return readReaderResponse(
      readerProgressResponseSchema,
      () =>
        apiClient.get<ApiResponse<unknown>>(
          `/reader/works/${params.workSlug}/chapters/${String(params.chapterNumber)}/progress`,
          bodylessConfig(signal),
        ),
      (progress) =>
        progress.state === "none" || progress.workSlug === params.workSlug,
    );
  },

  async getResume(
    workSlug: string,
    signal?: AbortSignal,
  ): Promise<ReaderResume> {
    const params = validateReaderInput(readerWorkParamsSchema, { workSlug });
    return readReaderResponse(
      readerResumeResponseSchema,
      () =>
        apiClient.get<ApiResponse<unknown>>(
          `/reader/works/${params.workSlug}/resume`,
          bodylessConfig(signal),
        ),
      (resume) =>
        resume.state !== "available" || resume.workSlug === params.workSlug,
    );
  },

  async saveProgress(
    workSlug: string,
    chapterNumber: number,
    expectedChapterId: string,
    body: unknown,
    signal?: AbortSignal,
  ): Promise<ReaderSaveData> {
    const params = validateReaderInput(readerChapterParamsSchema, {
      workSlug,
      chapterNumber,
    });
    const chapterId = validateReaderInput(contentIdSchema, expectedChapterId);
    const command = validateReaderInput(readerSaveBodySchema, body);
    return readReaderResponse(
      readerSaveResponseSchema,
      () =>
        apiClient.put<ApiResponse<unknown>>(
          `/reader/works/${params.workSlug}/chapters/${String(params.chapterNumber)}/progress`,
          command,
          { ...signalConfig(signal) },
        ),
      (saved) =>
        saved.progress.chapterId === chapterId &&
        saved.progress.workSlug === params.workSlug &&
        JSON.stringify(saved.progress.locator) ===
          JSON.stringify(command.position) &&
        saved.progress.version ===
          command.expectedVersion + (saved.outcome === "unchanged" ? 0 : 1) &&
        (saved.outcome === "unchanged" ||
          saved.progress.lastCommandId === command.commandId),
    );
  },

  async recordOpen(
    workSlug: string,
    chapterNumber: number,
    body: unknown,
    signal?: AbortSignal,
  ): Promise<ReaderOpenData> {
    const params = validateReaderInput(readerChapterParamsSchema, {
      workSlug,
      chapterNumber,
    });
    const command = validateReaderInput(readerOpenBodySchema, body);
    return readReaderResponse(
      z.union([
        readerOpenCreatedResponseSchema,
        readerOpenReplayedResponseSchema,
      ]),
      () =>
        apiClient.post<ApiResponse<unknown>>(
          `/reader/works/${params.workSlug}/chapters/${String(params.chapterNumber)}/opens`,
          command,
          { ...signalConfig(signal) },
        ),
      (opened) => opened.visitId === command.visitId,
    );
  },
};
