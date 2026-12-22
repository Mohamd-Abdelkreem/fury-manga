import { publicArtworkUrl, takeEarlyArtwork } from "./public-artwork-request";
import {
  workSlugParamsSchema,
  publicChapterParamsSchema,
  catalogWorkListQuerySchema,
  catalogFeaturedQuerySchema,
  catalogCategoryListQuerySchema,
  type CatalogWorkListQueryInput,
  type CatalogCategoryListQueryInput,
} from "@fury/contracts";
import type { z } from "zod";

import { readImage } from "@/services/api/image-read";
import { apiClient } from "@/services/api/api-client";
import {
  publicCatalogResponses,
  readPublicResult,
  publicDetailFor,
  publicChapterFor,
} from "../model/public-catalog.responses";
import {
  validatePublicInput,
  validatePublicImage,
  SafePublicCatalogError,
} from "../model/public-catalog.errors";

import type { PublicCatalogImageKind } from "../model/public-catalog.types";
import { publicHttpError, safePublicRequest } from "./public-catalog.transport";

const read = async <T>(
  path: string,
  params: Record<string, string | number | undefined>,
  schema: z.ZodType<T>,
  signal?: AbortSignal,
): Promise<T> => {
  const response = await apiClient.get<unknown>(path, {
    params,
    furyPublicRead: true,
    ...(signal === undefined ? {} : { signal }),
  });
  return readPublicResult(schema, response.data, params["page"]);
};

export const publicCatalogApi = {
  getDetail(workSlug: string, signal?: AbortSignal) {
    return safePublicRequest(() => {
      const params = validatePublicInput(workSlugParamsSchema, { workSlug });
      return read(
        `/content/catalog/works/${params.workSlug}`,
        {},
        publicCatalogResponses.detail,
        signal,
      ).then((data) => publicDetailFor(data, params.workSlug));
    });
  },
  listChapters(workSlug: string, page: number, signal?: AbortSignal) {
    return safePublicRequest(() => {
      const params = validatePublicInput(workSlugParamsSchema, { workSlug });
      const query = validatePublicInput(catalogWorkListQuerySchema, { page });
      return read(
        `/content/works/${params.workSlug}/chapters`,
        { page: query.page, limit: 25 },
        publicCatalogResponses.chapters,
        signal,
      );
    });
  },
  getChapter(workSlug: string, chapterNumber: number, signal?: AbortSignal) {
    return safePublicRequest(() => {
      const params = validatePublicInput(publicChapterParamsSchema, {
        workSlug,
        chapterNumber,
      });
      return read(
        `/content/works/${params.workSlug}/chapters/${String(params.chapterNumber)}`,
        {},
        publicCatalogResponses.chapter,
        signal,
      ).then((data) => publicChapterFor(data, params.chapterNumber));
    });
  },
  getImage(
    workSlug: string,
    kind: PublicCatalogImageKind,
    signal?: AbortSignal,
  ) {
    return safePublicRequest(async () => {
      const params = validatePublicInput(workSlugParamsSchema, { workSlug });
      signal?.throwIfAborted();
      const early = await takeEarlyArtwork(
        publicArtworkUrl(params.workSlug, kind),
      );
      signal?.throwIfAborted();
      if (early != null) {
        if (!early.ok) {
          const body: unknown = await early.json().catch(() => undefined);
          throw publicHttpError(early.status, body);
        }
        return validatePublicImage(await early.blob());
      }
      const path = kind === "cover-card" ? "cover" : kind;
      const response = await readImage(
        () =>
          apiClient.get<Blob>(`/content/works/${params.workSlug}/${path}`, {
            ...(kind === "cover-card" ? { params: { size: "card" } } : {}),
            furyPublicRead: true,
            responseType: "blob",
            ...(signal === undefined ? {} : { signal }),
          }),
        signal,
        "catalog",
      );
      return validatePublicImage(response.data);
    });
  },
  getHome(signal?: AbortSignal) {
    return safePublicRequest(() =>
      read("/content/catalog/home", {}, publicCatalogResponses.home, signal),
    );
  },
  getFeaturedPage(after: number, signal?: AbortSignal) {
    return safePublicRequest(async () => {
      const params = validatePublicInput(catalogFeaturedQuerySchema, {
        after: String(after),
      });
      const page = await read(
        "/content/catalog/home/featured",
        params,
        publicCatalogResponses.featured,
        signal,
      );
      if (page.nextAfter !== null && page.nextAfter <= after)
        throw new SafePublicCatalogError("INVALID_RESPONSE", 0);
      return page;
    });
  },
  listWorks(query: CatalogWorkListQueryInput, signal?: AbortSignal) {
    return safePublicRequest(async () => {
      const parsed = catalogWorkListQuerySchema.safeParse(query);
      if (!parsed.success)
        throw new SafePublicCatalogError("VALIDATION_ERROR", 400);
      return read(
        "/content/catalog/works",
        parsed.data,
        publicCatalogResponses.works,
        signal,
      );
    });
  },
  listCategories(query: CatalogCategoryListQueryInput, signal?: AbortSignal) {
    return safePublicRequest(async () => {
      const parsed = catalogCategoryListQuerySchema.safeParse(query);
      if (!parsed.success)
        throw new SafePublicCatalogError("VALIDATION_ERROR", 400);
      return read(
        "/content/catalog/categories",
        parsed.data,
        publicCatalogResponses.categories,
        signal,
      );
    });
  },
};
