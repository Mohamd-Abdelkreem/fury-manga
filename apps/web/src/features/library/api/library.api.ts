import {
  bookmarkDataSchema,
  bookmarkRemovalDataSchema,
  libraryListDataSchema,
  libraryListQuerySchema,
  librarySummaryDataSchema,
  personalWorkStateSchema,
  publicWorkRatingDataSchema,
  workIdParamsSchema,
  workRatingBodySchema,
  workRatingDataSchema,
  workSlugParamsSchema,
  type BookmarkData,
  type BookmarkRemovalData,
  type LibraryListData,
  type LibraryListQueryInput,
  type LibrarySummaryData,
  type PersonalWorkState,
  type PublicWorkRatingData,
  type WorkRatingData,
} from "@fury/contracts";
import type { z } from "zod";

import {
  apiClient,
  getApiError,
  type ApiResponse,
} from "@/services/api/api-client";
import {
  SafeLibraryError,
  isLibraryErrorCode,
  readLibraryResult,
  validateLibraryInput,
} from "../model/library.errors";

const toSafeLibraryError = (error: unknown): SafeLibraryError => {
  if (error instanceof SafeLibraryError) return error;
  const apiError = getApiError(error);
  return new SafeLibraryError(
    isLibraryErrorCode(apiError.code) ? apiError.code : "HTTP_ERROR",
    apiError.statusCode,
    apiError.requestId,
    Object.keys(apiError.fieldErrors),
  );
};

const readLibraryResponse = async <T>(
  schema: z.ZodType<T>,
  request: () => Promise<{ data: ApiResponse<unknown> }>,
): Promise<T> => {
  try {
    const response = await request();
    return readLibraryResult(schema, response.data.data);
  } catch (error: unknown) {
    throw toSafeLibraryError(error);
  }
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

export const libraryApi = {
  async listBookmarks(
    query: LibraryListQueryInput,
    signal?: AbortSignal,
  ): Promise<LibraryListData> {
    const parsed = validateLibraryInput(libraryListQuerySchema, query);
    return readLibraryResponse(libraryListDataSchema, () =>
      apiClient.get<ApiResponse<unknown>>("/library/bookmarks", {
        params: parsed,
        ...signalConfig(signal),
      }),
    );
  },

  async getSummary(signal?: AbortSignal): Promise<LibrarySummaryData> {
    return readLibraryResponse(librarySummaryDataSchema, () =>
      apiClient.get<ApiResponse<unknown>>("/library/summary", {
        ...signalConfig(signal),
      }),
    );
  },

  async getWorkStateBySlug(
    workSlug: string,
    signal?: AbortSignal,
  ): Promise<PersonalWorkState> {
    const params = validateLibraryInput(workSlugParamsSchema, { workSlug });
    return readLibraryResponse(personalWorkStateSchema, () =>
      apiClient.get<ApiResponse<unknown>>(
        `/library/works/by-slug/${params.workSlug}/state`,
        { ...signalConfig(signal) },
      ),
    );
  },

  async getWorkStateById(
    workId: string,
    signal?: AbortSignal,
  ): Promise<PersonalWorkState> {
    const params = validateLibraryInput(workIdParamsSchema, { workId });
    return readLibraryResponse(personalWorkStateSchema, () =>
      apiClient.get<ApiResponse<unknown>>(
        `/library/works/${params.workId}/state`,
        { ...signalConfig(signal) },
      ),
    );
  },

  async saveBookmark(
    workId: string,
    signal?: AbortSignal,
  ): Promise<BookmarkData> {
    const params = validateLibraryInput(workIdParamsSchema, { workId });
    return readLibraryResponse(bookmarkDataSchema, () =>
      apiClient.put<ApiResponse<unknown>>(
        `/library/bookmarks/${params.workId}`,
        undefined,
        bodylessConfig(signal),
      ),
    );
  },

  async removeBookmark(
    workId: string,
    signal?: AbortSignal,
  ): Promise<BookmarkRemovalData> {
    const params = validateLibraryInput(workIdParamsSchema, { workId });
    return readLibraryResponse(bookmarkRemovalDataSchema, () =>
      apiClient.delete<ApiResponse<unknown>>(
        `/library/bookmarks/${params.workId}`,
        bodylessConfig(signal),
      ),
    );
  },

  async setRating(
    workId: string,
    score: number,
    signal?: AbortSignal,
  ): Promise<WorkRatingData> {
    const params = validateLibraryInput(workIdParamsSchema, { workId });
    const body = validateLibraryInput(workRatingBodySchema, { score });
    return readLibraryResponse(workRatingDataSchema, () =>
      apiClient.put<ApiResponse<unknown>>(
        `/library/ratings/${params.workId}`,
        body,
        { ...signalConfig(signal) },
      ),
    );
  },

  async getPublicRatingSummary(
    workSlug: string,
    signal?: AbortSignal,
  ): Promise<PublicWorkRatingData> {
    const params = validateLibraryInput(workSlugParamsSchema, { workSlug });
    return readLibraryResponse(publicWorkRatingDataSchema, () =>
      apiClient.get<ApiResponse<unknown>>(
        `/library/works/${params.workSlug}/rating-summary`,
        { furyPublicRead: true, ...signalConfig(signal) },
      ),
    );
  },
};
