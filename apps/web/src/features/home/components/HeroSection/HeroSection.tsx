"use client";

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { BookOpen, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import type { CatalogHomeData, CatalogFeaturedWork } from "@fury/contracts";
import { readerChapterPath } from "@/features/reader/model/reader.keys";
import { useReducedMotion } from "@/shared/hooks/use-reduced-motion";
import { PublicWorkImage } from "@/features/public-catalog/components/PublicWorkImage";
import { usePublicFeaturedPages } from "@/features/public-catalog/hooks/public-catalog.hooks";
import { workTypeLabels } from "@/features/public-catalog/model/public-catalog.presentation";
import { featuredWorksInOrder } from "../../model/public-home";
import styles from "./HeroSection.module.css";

function HeroContent({ work }: Readonly<{ work: CatalogFeaturedWork }>) {
  const category = work.categories[0];
  const chapter = work.firstChapterNumber;
  return (
    <div className={styles["content"]}>
      <div className={styles["tags"]}>
        <span>{workTypeLabels[work.type]}</span>
        {category ? <span>{category.displayName}</span> : null}
      </div>
      <h1 aria-live="off">
        <bdi>{work.title}</bdi>
        {work.alternativeTitle ? <bdi>{work.alternativeTitle}</bdi> : null}
      </h1>
      {work.synopsis ? (
        <p className={styles["synopsis"]} dir="auto">
          {work.synopsis}
        </p>
      ) : null}
      <div className={styles["actions"]}>
        {chapter !== null ? (
          <Link
            href={readerChapterPath(work.slug, chapter)}
            prefetch={false}
            className={styles["primary"]}
          >
            <BookOpen size={17} aria-hidden />
            اقرأ الآن
          </Link>
        ) : null}
        <Link
          href={`/story/${work.slug}`}
          prefetch={false}
          className={chapter === null ? styles["primary"] : styles["secondary"]}
        >
          تفاصيل العمل
        </Link>
      </div>
    </div>
  );
}

const subscribeToVisibility = (listener: () => void) => {
  document.addEventListener("visibilitychange", listener);
  return () => document.removeEventListener("visibilitychange", listener);
};
const isDocumentVisible = () => document.visibilityState === "visible";
const isServerVisible = () => false;

export function HeroSection({
  featured,
  nextAfter = null,
  homeSnapshot,
  onArtworkReady,
}: Readonly<{
  featured: CatalogHomeData["featured"];
  nextAfter?: number | null;
  homeSnapshot?: CatalogHomeData;
  onArtworkReady?: (ready: boolean) => void;
}>) {
  const reducedMotion = useReducedMotion();
  const continuation = usePublicFeaturedPages(nextAfter, homeSnapshot);
  const { pages, loading } = continuation;
  const moreFeatured =
    pages === undefined ? nextAfter !== null : pages.at(-1)?.nextAfter != null;
  const works = featuredWorksInOrder(featured, pages);
  const [selection, setSelection] = useState<{ slug: string; index: number }>();
  const selectedIndex = works.findIndex(({ slug }) => slug === selection?.slug);
  const selectionPending =
    selection !== undefined &&
    selectedIndex < 0 &&
    continuation.needsReconciliation;
  const index =
    selectedIndex >= 0 || selectionPending
      ? selectedIndex
      : Math.max(0, Math.min(selection?.index ?? 0, works.length - 1));
  const active = works[index];
  const selectWork = (position: number, available = works) => {
    const work = available[position];
    if (work !== undefined) setSelection({ slug: work.slug, index: position });
  };
  if (
    active !== undefined &&
    !continuation.needsReconciliation &&
    (selection?.slug !== active.slug || selection.index !== index)
  )
    setSelection({ slug: active.slug, index });
  const artworkKey =
    active === undefined
      ? undefined
      : `${active.slug}:${active.backgroundPath === null ? "cover" : "background"}`;
  const [artwork, setArtwork] = useState({ key: artworkKey, ready: false });
  if (artwork.key !== artworkKey) setArtwork({ key: artworkKey, ready: false });
  const reportArtworkReady = useCallback(
    (ready: boolean) => {
      onArtworkReady?.(ready);
      setArtwork((current) =>
        current.key === artworkKey && current.ready !== ready
          ? { key: artworkKey, ready }
          : current,
      );
    },
    [artworkKey, onArtworkReady],
  );
  const [inViewport, setInViewport] = useState(false);
  const observeHero = useCallback((node: HTMLElement | null) => {
    if (node === null) return;
    const observer = new IntersectionObserver(([entry]) => {
      setInViewport(entry?.isIntersecting === true);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const documentVisible = useSyncExternalStore(
    subscribeToVisibility,
    isDocumentVisible,
    isServerVisible,
  );
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [paused, setPaused] = useState(false);

  const next = async () => {
    if (loading || !continuation.isCurrent()) return;
    if (continuation.needsReconciliation) {
      await continuation.refetchPages();
      return;
    }
    const atEnd = index + 1 >= works.length;
    if (!continuation.isError && (!atEnd || !moreFeatured)) {
      selectWork(atEnd ? 0 : index + 1);
      return;
    }
    const nextPage = await continuation.fetchNextPage({ cancelRefetch: false });
    if (
      !atEnd ||
      !continuation.isCurrent() ||
      nextPage.isError ||
      nextPage.data === undefined
    )
      return;
    const loaded = nextPage.data.pages.map(({ page }) => page);
    const nextWorks = featuredWorksInOrder(featured, loaded);
    if (nextWorks.length > works.length) selectWork(index + 1, nextWorks);
    else if (loaded.at(-1)?.nextAfter === null) selectWork(0, nextWorks);
  };

  const previous = () => {
    if (loading) return;
    if (index > 0) selectWork(index - 1);
    else if (!moreFeatured) selectWork(works.length - 1);
  };

  const advance = useEffectEvent(() => {
    if (isDocumentVisible()) void next();
  });
  const canRotate = works.length > 1 || moreFeatured;
  const autoRotate =
    canRotate &&
    !reducedMotion &&
    !paused &&
    !hovered &&
    !focused &&
    inViewport &&
    documentVisible &&
    artwork.ready &&
    !continuation.needsReconciliation &&
    !continuation.isError &&
    !loading;
  useEffect(() => {
    if (!autoRotate) return;
    const timeout = window.setTimeout(advance, 5000);
    return () => window.clearTimeout(timeout);
  }, [autoRotate, artworkKey]);

  if (active === undefined && !selectionPending)
    return (
      <section
        aria-labelledby="home-featured-title"
        className={styles["emptyHero"]}
      >
        <div className={styles["frame"]}>
          <div className={styles["content"]}>
            <h1 id="home-featured-title">الأعمال المميزة</h1>
            <p className={styles["synopsis"]}>
              لا توجد أعمال مختارة للعرض حاليًا.
            </p>
          </div>
        </div>
      </section>
    );
  return (
    <section
      aria-label="الأعمال المميزة"
      className={styles["hero"]}
      ref={observeHero}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          setFocused(false);
      }}
      onKeyDown={(event) => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
          return;
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          void next();
        } else if (event.key === "ArrowRight") {
          event.preventDefault();
          previous();
        }
      }}
    >
      <div className={styles["artwork"]}>
        {active ? (
          <>
            <div key={artworkKey} className={styles["artworkSlide"]}>
              <PublicWorkImage
                key={`bg:${artworkKey ?? ""}`}
                slug={active.slug}
                kind={active.backgroundPath === null ? "cover" : "background"}
                fallbackToCover
                alt=""
                className={styles["bgImage"]}
                loading="eager"
                onReadyChange={reportArtworkReady}
              />
              <div className={styles["gradientLeft"]} aria-hidden="true" />
              <div className={styles["characterPane"]} aria-hidden="true">
                <PublicWorkImage
                  key={`char:${artworkKey ?? ""}`}
                  slug={active.slug}
                  kind={active.backgroundPath === null ? "cover" : "background"}
                  fallbackToCover
                  retryable={false}
                  alt=""
                  className={styles["characterImage"]}
                  loading="eager"
                />
              </div>
              <div className={styles["gradientBottom"]} aria-hidden="true" />
            </div>
            <div
              className={`${styles["atmosphericGlow"]} animate-pulse`}
              aria-hidden="true"
            />
          </>
        ) : null}
      </div>
      <div
        className={styles["frame"]}
        aria-busy={(selectionPending && loading) || undefined}
      >
        {active ? <HeroContent key={active.slug} work={active} /> : null}
      </div>
      {canRotate ? (
        <>
          <div className={styles["arrows"]}>
            <button
              type="button"
              aria-label="العمل المميز السابق"
              onClick={previous}
              aria-disabled={loading || (index <= 0 && moreFeatured)}
            >
              <ChevronRight size={22} aria-hidden />
            </button>
            <button
              type="button"
              aria-label="العمل المميز التالي"
              onClick={() => {
                void next();
              }}
              aria-disabled={loading}
            >
              <ChevronLeft size={22} aria-hidden />
            </button>
          </div>
          <div
            className={styles["indicators"]}
            aria-label="شرائح الأعمال المميزة"
            role="group"
          >
            {!reducedMotion ? (
              <button
                type="button"
                className={styles["rotation"]}
                aria-label={
                  paused ? "تشغيل العرض التلقائي" : "إيقاف العرض التلقائي"
                }
                onClick={() => setPaused(!paused)}
              >
                {paused ? (
                  <Play size={14} aria-hidden />
                ) : (
                  <Pause size={14} aria-hidden />
                )}
              </button>
            ) : null}
            <div className={styles["dots"]}>
              {works.map(({ slug }, position) => (
                <button
                  key={slug}
                  type="button"
                  aria-label={`عرض العمل المميز ${String(position + 1)}`}
                  aria-pressed={index === position}
                  aria-disabled={loading}
                  onClick={() => {
                    if (!loading) selectWork(position);
                  }}
                  className={styles["dot"]}
                />
              ))}
            </div>
          </div>
        </>
      ) : null}
      {loading ? (
        <p className={styles["feedback"]} role="status">
          جارٍ تحميل الأعمال المميزة…
        </p>
      ) : continuation.isError ? (
        <p className={styles["feedback"]} role="status">
          تعذّر تحميل بقية الأعمال المميزة. اضغط على التالي لإعادة المحاولة.
        </p>
      ) : null}
      <span
        className="sr-only"
        aria-live={focused || paused ? "polite" : "off"}
      >
        {active?.title}
      </span>
    </section>
  );
}
