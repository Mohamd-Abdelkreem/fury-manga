"use client";

import {
  useCallback,
  useContext,
  useEffect,
  useState,
  type CSSProperties,
} from "react";
import { usePublicRetryFocus } from "../hooks/use-public-retry-focus";
import { usePublicCatalogImage } from "../hooks/public-catalog.hooks";
import { useReducedMotion } from "@/shared/hooks/use-reduced-motion";
import { createMediaImageUrl } from "@/features/media/hooks/media-image-display";

import { PublicCardArtworkGate } from "./PublicCardArtworkGate";
import type { PublicCatalogImageKind } from "../model/public-catalog.types";
/** Blob transport omits same-origin cookies and avoids a shared image optimizer. */
export function PublicWorkImage({
  slug,
  kind = "cover",
  alt,
  className,
  style,
  retryable = true,
  loading = "lazy",
  fallbackToCover = false,
  onReadyChange,
}: Readonly<{
  slug: string;
  kind?: PublicCatalogImageKind;
  alt: string;
  className?: string | undefined;
  style?: CSSProperties | undefined;
  retryable?: boolean;
  loading?: "lazy" | "eager";
  fallbackToCover?: boolean;
  onReadyChange?: (ready: boolean) => void;
}>) {
  const [visible, setVisible] = useState(false);
  const reducedMotion = useReducedMotion();
  const homeArtworkReady = useContext(PublicCardArtworkGate);
  const isHomeCard = kind === "cover-card" && homeArtworkReady !== null;
  const enabled =
    (!isHomeCard || homeArtworkReady) && (loading === "eager" || visible);
  const image = usePublicCatalogImage(slug, kind, enabled, isHomeCard);
  const { target: targetRef, requestFocus } = usePublicRetryFocus(
    `${slug}:${kind}`,
    image,
  );
  const [failed, setFailed] = useState<Blob>();
  const [loaded, setLoaded] = useState<{
    blob: Blob;
    reducedMotion: boolean;
  }>();
  const blob =
    enabled && !(isHomeCard && image.isStale) ? image.data : undefined;
  const unavailable = image.isError || (blob !== undefined && failed === blob);
  const useCoverFallback =
    unavailable && kind === "background" && fallbackToCover;
  const ready = unavailable
    ? !image.isFetching
    : loaded !== undefined &&
      loaded.blob === blob &&
      loaded.reducedMotion === reducedMotion;
  useEffect(() => {
    if (!useCoverFallback) onReadyChange?.(ready);
  }, [onReadyChange, ready, useCoverFallback]);
  const attach = useCallback(
    (node: HTMLImageElement | HTMLDivElement | null) => {
      if (node === null) return;
      targetRef(node);
      const controller = new AbortController();
      let url: string | undefined;
      node.removeAttribute("src");
      if (node instanceof HTMLImageElement && blob !== undefined) {
        void createMediaImageUrl(blob, reducedMotion, controller.signal)
          .then((result) => {
            if (controller.signal.aborted) {
              URL.revokeObjectURL(result.url);
              return;
            }
            url = result.url;
            node.src = result.url;
          })
          .catch(() => {
            if (!controller.signal.aborted) setFailed(blob);
          });
      }
      const shouldObserve = loading === "lazy" && !visible;
      if (shouldObserve && typeof IntersectionObserver === "undefined")
        setVisible(true);
      const observer =
        shouldObserve && typeof IntersectionObserver !== "undefined"
          ? new IntersectionObserver(
              (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) {
                  setVisible(true);
                }
              },
              { rootMargin: kind === "cover-card" ? "0px" : "200px" },
            )
          : undefined;
      observer?.observe(node);
      return () => {
        controller.abort();
        observer?.disconnect();
        node.removeAttribute("src");
        targetRef(null);
        if (url !== undefined) URL.revokeObjectURL(url);
      };
    },
    [blob, kind, loading, visible, targetRef, reducedMotion],
  );
  if (unavailable) {
    if (useCoverFallback)
      return (
        <PublicWorkImage
          slug={slug}
          alt={alt}
          className={className}
          style={style}
          retryable={retryable}
          loading={loading}
          {...(onReadyChange === undefined ? {} : { onReadyChange })}
        />
      );
    return (
      <div
        tabIndex={-1}
        data-public-catalog-focus=""
        ref={attach}
        className={className}
        style={style}
        role="status"
        dir="rtl"
      >
        <span>تعذّر تحميل الصورة</span>{" "}
        {retryable ? (
          <button
            type="button"
            className="button button--small"
            onClick={() => {
              requestFocus();
              void image.refetch();
            }}
          >
            إعادة تحميل الصورة
          </button>
        ) : null}
      </div>
    );
  }
  return (
    // Blob URLs support credential-free delivery and local reduced-motion rendering.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      data-public-catalog-focus=""
      tabIndex={-1}
      key={`${slug}:${kind}`}
      ref={attach}
      alt={alt}
      loading={loading}
      decoding="async"
      className={className}
      style={style}
      aria-busy={image.isFetching || undefined}
      onLoad={
        onReadyChange === undefined
          ? undefined
          : (event) => {
              if (blob !== undefined && event.currentTarget.naturalWidth > 0)
                setLoaded({ blob, reducedMotion });
            }
      }
      onError={() => {
        if (blob !== undefined) setFailed(blob);
      }}
    />
  );
}
