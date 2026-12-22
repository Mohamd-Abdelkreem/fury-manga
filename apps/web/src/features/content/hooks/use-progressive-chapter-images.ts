"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { useSession } from "@/features/auth/hooks/auth.hooks";
import { mediaApi, SafeMediaError } from "@/features/media/api/media.api";
import { mediaKeys } from "@/features/media/model/media.keys";
import type { MediaAssetDto } from "@fury/contracts";
import type {
  IllustratedPage,
  ImageReadingMode,
} from "../model/progressive-images";
import {
  useProgressiveImages,
  type ProgressiveImageBytes,
} from "./use-progressive-images";

/**
 * The administrator preview of a Chapter.
 *
 * The adapter owns the administrator authority and the media transport only. The
 * resource lifecycle itself belongs to the shared effects, so this preview and the
 * private reader share one lifecycle without sharing an authority.
 */
export const useProgressiveChapterImages = (
  pages: readonly IllustratedPage[],
  scopeKey: string,
  position: number,
  mode: ImageReadingMode = "continuous",
) => {
  const client = useQueryClient();
  const user = useSession().data?.user;
  const actor =
    user?.role === "ADMIN" &&
    user.status === "ACTIVE" &&
    user.emailVerifiedAt !== null
      ? user.id
      : null;
  const previousActor = useRef(actor);
  useEffect(() => {
    const previous = previousActor.current;
    previousActor.current = actor;
    if (previous !== null && previous !== actor)
      client.removeQueries({ queryKey: mediaKeys.actor(previous) });
  }, [actor, client]);
  const descriptors = useMemo(
    () =>
      pages.map((page) => {
        const cached =
          actor === null
            ? undefined
            : client.getQueryData<MediaAssetDto>(
                mediaKeys.asset(actor, page.assetId),
              );
        return cached === undefined
          ? page
          : {
              ...page,
              width: page.width ?? cached.width,
              height: page.height ?? cached.height,
              byteLength: page.byteLength ?? cached.byteLength,
            };
      }),
    [pages, client, actor],
  );
  const read = useCallback(
    async (
      page: IllustratedPage,
      signal: AbortSignal,
    ): Promise<ProgressiveImageBytes> => {
      if (actor === null) throw new SafeMediaError("FORBIDDEN", 403, "");
      const known =
        page.width !== undefined &&
        page.height !== undefined &&
        page.byteLength !== undefined;
      const asset = known
        ? undefined
        : await client.fetchQuery<MediaAssetDto>({
            queryKey: mediaKeys.asset(actor, page.assetId),
            queryFn: async () => {
              const asset = await mediaApi.getAsset(page.assetId, signal);
              signal.throwIfAborted();
              return asset;
            },
            retry: false,
            staleTime: 30_000,
          });
      if (asset !== undefined && asset.mediaClass !== "chapter_page")
        throw new SafeMediaError("NOT_FOUND", 404, "");
      const blob = await mediaApi.readContent(page.assetId, signal);
      signal.throwIfAborted();
      if (
        !["image/jpeg", "image/png", "image/webp"].includes(blob.type) ||
        blob.size !== (page.byteLength ?? asset?.byteLength)
      )
        throw new SafeMediaError("MEDIA_UNAVAILABLE", 503, "");
      const width = page.width ?? asset?.width;
      const height = page.height ?? asset?.height;
      if (width === undefined || height === undefined)
        throw new SafeMediaError("MEDIA_UNAVAILABLE", 503, "");
      return { blob, width, height };
    },
    [client, actor],
  );
  const images = useProgressiveImages({
    pages: descriptors,
    read,
    // The existing administrator UI has one preview slot, including draft/saved remounts.
    viewerKey: "administrator-chapter-preview",
    ownerKey: `${scopeKey}:${actor ?? "none"}`,
    position,
    mode,
    enabled: actor !== null,
  });
  return {
    descriptors,
    resources: images.resources,
    retry: images.retry,
    failedDisplay: images.failedDisplay,
    available: actor !== null,
  };
};
