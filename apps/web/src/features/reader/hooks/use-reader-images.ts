"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import type { ReaderDescriptor } from "@fury/contracts";
import { useQueryClient } from "@tanstack/react-query";

import {
  useProgressiveImages,
  type ProgressiveImages,
} from "@/features/content/hooks/use-progressive-images";
import type {
  IllustratedPage,
  ImageReadingMode,
} from "@/features/content/model/progressive-images";

import {
  readerApi,
  SafeReaderError,
  type ReaderPageContent,
} from "../api/reader.api";
import {
  acceptReaderResourceRead,
  issueReaderRead,
  observeReaderDenial,
  readerAccountDenial,
  readerAccessSnapshot,
  subscribeReaderAccess,
} from "../model/reader-access";
import { readerDescriptorScope, readerKeys } from "../model/reader.keys";
import {
  useReaderSession,
  useReaderAccess,
  readerLiveSessionScope,
  reconcileReaderDescriptor,
} from "./reader.hooks";

const classifyReaderImageFailure = (error: unknown) => ({
  code:
    error instanceof SafeReaderError
      ? error.code
      : "READER_CONTENT_UNAVAILABLE",
  denied:
    error instanceof SafeReaderError &&
    readerAccountDenial(error.statusCode) !== null,
});

/**
 * One protected page of an illustrated Chapter, as the protected descriptor
 * reported it.
 */
export type ReaderImagePage = Readonly<{
  pageId: string;
  assetId: string;
  width: number;
  height: number;
  byteLength: number;
}>;

export type ReaderImagesOptions = Readonly<{
  workSlug: string;
  chapterNumber: number;
  /** The ordered pages of the Chapter from the protected descriptor. */
  pages: readonly ReaderImagePage[];
  /** The useful page the reader is at. */
  position: number;
  mode: ImageReadingMode;
}>;

/**
 * The private image resources of one reader.
 *
 * The resources come from the reader's own protected boundary, never from the
 * administrator media boundary, and every read is fenced by the access owner of
 * the Chapter: a reply of a former session is refused, and a refusal of the
 * account closes the Chapter for the reads that are already in flight.
 *
 * A missing page or an unavailable service stays a failure of that one page, so
 * it remains retryable and never closes the Chapter.
 */
export const useReaderImages = (
  options: ReaderImagesOptions,
): ProgressiveImages => {
  const queryClient = useQueryClient();
  const { enabled, scope: sessionScope } = useReaderSession();
  const scope = useMemo(
    () => readerDescriptorScope(options.workSlug, options.chapterNumber),
    [options.workSlug, options.chapterNumber],
  );
  const access = useReaderAccess(scope);
  const pages = useMemo(
    () =>
      options.pages.map((page) => ({
        id: page.pageId,
        assetId: page.assetId,
        width: page.width,
        height: page.height,
        byteLength: page.byteLength,
      })),
    [options.pages],
  );
  const pageIds = useMemo(
    () => new Map(options.pages.map((page) => [page.pageId, page])),
    [options.pages],
  );
  const read = useCallback(
    async (
      page: IllustratedPage,
      signal: AbortSignal,
    ): Promise<Readonly<{ blob: Blob; width: number; height: number }>> => {
      const descriptorPage =
        page.id === undefined ? undefined : pageIds.get(page.id);
      if (
        descriptorPage === undefined ||
        descriptorPage.assetId !== page.assetId
      )
        throw new SafeReaderError("INVALID_RESPONSE", 0);
      if (
        readerLiveSessionScope(queryClient) !== sessionScope ||
        readerAccessSnapshot(queryClient, scope, sessionScope).denied
      )
        throw new SafeReaderError("ACCESS_FENCED", 0);
      const ticket = issueReaderRead(queryClient, scope, sessionScope);
      const authority = new AbortController();
      const fence = () => {
        if (
          readerLiveSessionScope(queryClient) !== sessionScope ||
          readerAccessSnapshot(queryClient, scope, sessionScope).denied
        )
          authority.abort();
      };
      const unsubscribeCache = queryClient.getQueryCache().subscribe(fence);
      const unsubscribeAccess = subscribeReaderAccess(
        queryClient,
        scope,
        fence,
      );
      let content: ReaderPageContent;
      try {
        content = await readerApi.getPageContent(
          options.workSlug,
          options.chapterNumber,
          {
            pageId: descriptorPage.pageId,
            assetId: descriptorPage.assetId,
            byteLength: descriptorPage.byteLength,
          },
          AbortSignal.any([signal, authority.signal]),
        );
      } catch (error: unknown) {
        observeReaderDenial(
          queryClient,
          scope,
          readerAccountDenial(
            error instanceof SafeReaderError ? error.statusCode : 0,
          ),
          ticket,
        );
        throw error;
      } finally {
        unsubscribeCache();
        unsubscribeAccess();
      }
      readerLiveSessionScope(queryClient);
      if (!acceptReaderResourceRead(queryClient, scope, ticket))
        throw new SafeReaderError("ACCESS_FENCED", 0);
      return {
        blob: content.bytes,
        width: page.width ?? 0,
        height: page.height ?? 0,
      };
    },
    [
      queryClient,
      scope,
      sessionScope,
      pageIds,
      options.workSlug,
      options.chapterNumber,
    ],
  );
  const images = useProgressiveImages({
    pages,
    read,
    classifyFailure: classifyReaderImageFailure,
    viewerKey: "protected-reader",
    ownerKey: `${sessionScope}:${options.workSlug}:${String(options.chapterNumber)}`,
    position: options.position,
    mode: options.mode,
    enabled: enabled && !access.denied && pages.length > 0,
  });
  const liveGeneration = useRef<readonly ReaderImagePage[] | null>(
    options.pages,
  );
  useEffect(() => {
    liveGeneration.current = options.pages;
    return () => {
      liveGeneration.current = null;
    };
  }, [options.pages]);
  const retry = useCallback(
    (assetId: string) => {
      if (images.resources.get(assetId)?.code !== "READER_CONTENT_CHANGED") {
        images.retry(assetId);
        return;
      }
      const failedPages = options.pages;
      void (async () => {
        try {
          await reconcileReaderDescriptor(queryClient, {
            session: sessionScope,
            workSlug: options.workSlug,
            chapterNumber: options.chapterNumber,
          });
        } catch (error: unknown) {
          if (!(error instanceof SafeReaderError)) throw error;
          return;
        }
        if (
          liveGeneration.current !== failedPages ||
          readerLiveSessionScope(queryClient) !== sessionScope ||
          readerAccessSnapshot(queryClient, scope, sessionScope).denied
        )
          return;
        const descriptor = queryClient.getQueryData<ReaderDescriptor>(
          readerKeys.descriptor(
            sessionScope,
            options.workSlug,
            options.chapterNumber,
          ),
        );
        if (
          descriptor?.content.contentType !== "illustrated" ||
          JSON.stringify(descriptor.content.pages) !==
            JSON.stringify(failedPages)
        )
          return;
        images.retry(assetId);
      })();
    },
    [
      images,
      options.pages,
      options.workSlug,
      options.chapterNumber,
      queryClient,
      scope,
      sessionScope,
    ],
  );
  return { ...images, retry };
};
