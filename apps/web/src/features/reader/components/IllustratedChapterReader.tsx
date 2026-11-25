"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { ReaderDescriptor, ReaderProgress } from "@fury/contracts";

import {
  useReaderImages,
  type ReaderImagePage,
} from "../hooks/use-reader-images";
import { useReaderProgress } from "../hooks/use-reader-progress";
import { useReaderVisit } from "../hooks/reader.hooks";
import {
  illustratedProgress,
  type ReaderAnchorState,
} from "../model/reader-progress";
import {
  restoredScrollOffset,
  reachedPageFraction,
  illustratedLeadingLocation,
  type IllustratedVisiblePage,
} from "../model/reader-position";
import { ReaderSaveFeedback } from "./ReaderSaveFeedback";
import styles from "./IllustratedChapterReader.module.css";

/**
 * The reading modes of the illustrated reader. They are the modes the reader
 * already had, and the mode only changes how the protected pages are presented.
 */
export type IllustratedReadingMode = "full" | "single";

/**
 * The scroll offset of the restored page and the offset the reader is at.
 *
 * The rule of the place is in the position model, and this is the browser part of
 * it: the reader moves to the acknowledged relative place inside the page.
 */
const scrollToPage = (
  list: HTMLDivElement | null,
  index: number,
  offset: number,
): number => {
  const element = list?.children.item(index);
  if (!(element instanceof HTMLElement)) return window.scrollY;
  const box = element.getBoundingClientRect();
  window.scrollTo({
    top: restoredScrollOffset({
      top: box.top + window.scrollY,
      height: box.height,
      offset,
      viewportHeight: window.innerHeight,
    }),
    behavior: "instant",
  });
  return window.scrollY;
};

const displayedPageGeometry = (
  input: Readonly<{
    root: HTMLDivElement | null;
    pages: readonly ReaderImagePage[];
    resources: ReadonlyMap<
      string,
      Readonly<{ url?: string; phase: "loading" | "ready" | "error" }>
    >;
    displayed: WeakSet<HTMLImageElement>;
  }>,
): IllustratedVisiblePage[] => {
  const visible: IllustratedVisiblePage[] = [];
  if (input.root !== null && document.visibilityState !== "hidden") {
    for (const wrapper of input.root.querySelectorAll<HTMLElement>(
      "[data-reader-page]",
    )) {
      const index = Number(wrapper.dataset["readerPage"]);
      const page = input.pages[index];
      const image = wrapper.querySelector("img");
      if (page === undefined) continue;
      const resource = input.resources.get(page.assetId);
      const displayed =
        image !== null &&
        input.displayed.has(image) &&
        resource?.phase === "ready" &&
        resource.url === image.getAttribute("src");
      const box = wrapper.getBoundingClientRect();
      if (box.height <= 0 || box.bottom <= 0 || box.top >= window.innerHeight)
        continue;
      visible.push({
        pageIndex: index,
        state: displayed
          ? "displayed"
          : resource?.phase === "error"
            ? "failed"
            : "hidden",
        fraction: reachedPageFraction(box, {
          top: 0,
          height: window.innerHeight,
        }),
      });
    }
  }
  return visible.sort((left, right) => left.pageIndex - right.pageIndex);
};

export type IllustratedChapterReaderProps = Readonly<{
  /** The protected descriptor of the Chapter, or null while it is still loading. */
  descriptor: ReaderDescriptor | null;
  mode: IllustratedReadingMode;
  /** The page the reader returns to, or null when it starts at the beginning. */
  restoredPageIndex?: number | null;
  /** The relative place inside the restored page. */
  restoredOffset?: number | null;
  /** The content token of the protected Chapter. */
  contentToken?: string | null;
  /** The acknowledged progress of the Chapter, as the server reported it. */
  acknowledged?: ReaderProgress | null;
  /** The state of the acknowledged position of the Chapter. */
  anchor?: ReaderAnchorState;
  fallbackPending?: boolean;
}>;

/**
 * The illustrated reader of one Chapter.
 *
 * The pages are the protected pages of the Chapter and their bytes come from the
 * protected boundary, so nothing here falls back to a fixture or to a public
 * private-media address. The useful page is the page the reader is looking at, so
 * the visible artwork is fetched first and the distant pages stay outside the
 * bounded window.
 *
 * A page that cannot be read keeps its own place in the reader and offers a
 * deliberate retry, so a failed transfer never leaves an endless loading claim.
 */
export function IllustratedChapterReader(props: IllustratedChapterReaderProps) {
  return (
    <IllustratedChapterContent
      key={`${props.descriptor?.chapterId ?? "pending"}:${props.descriptor?.contentToken ?? ""}`}
      {...props}
    />
  );
}

function IllustratedChapterContent({
  descriptor,
  mode,
  restoredPageIndex = null,
  restoredOffset = null,
  contentToken = null,
  acknowledged = null,
  anchor = "none",
  fallbackPending = false,
}: IllustratedChapterReaderProps) {
  const pages = useMemo(
    () =>
      descriptor !== null && descriptor.content.contentType === "illustrated"
        ? descriptor.content.pages
        : [],
    [descriptor],
  );
  const [activePageIndex, setActivePageIndex] = useState(
    restoredPageIndex ?? 0,
  );
  const [priorityPageIndex, setPriorityPageIndex] = useState(
    restoredPageIndex ?? 0,
  );
  const [loadedPages, setLoadedPages] = useState<Record<string, string>>({});
  const [usefulPage, setUsefulPage] = useState({
    index: restoredPageIndex ?? 0,
    fraction: restoredOffset ?? 0,
  });
  const usefulLocation = useRef<{ index: number; fraction: number } | null>(
    null,
  );
  const measuredSize = useRef<{ width: number; height: number } | null>(null);
  const [displayed, setDisplayed] = useState(false);
  const listElement = useRef<HTMLDivElement | null>(null);
  const displayedElements = useRef(new WeakSet<HTMLImageElement>());
  const initialObserved = useRef(false);
  const pendingPageMovement = useRef<number | null>(null);
  const entryPositioned = useRef(false);
  const programmaticScroll = useRef<number | null>(null);
  const loadFrames = useRef(new Set<number>());
  useEffect(() => {
    const frames = loadFrames.current;
    return () => {
      for (const frame of frames) window.cancelAnimationFrame(frame);
    };
  }, []);
  const images = useReaderImages({
    workSlug: descriptor?.workSlug ?? "",
    chapterNumber: descriptor?.chapterNumber ?? 0,
    pages,
    position: mode === "single" ? activePageIndex : priorityPageIndex,
    mode: mode === "single" ? "single" : "continuous",
  });
  const save = useReaderProgress({
    workSlug: descriptor?.workSlug ?? "",
    chapterNumber: descriptor?.chapterNumber ?? 0,
    contentToken,
    acknowledged,
  });
  const currentResources = useRef(images.resources);
  useEffect(() => {
    currentResources.current = images.resources;
  }, [images.resources]);

  const { observe, state: saveState } = save;
  const measure = useCallback(
    (cause: "initial-display" | "deliberate-movement" | "layout-change") => {
      const width = listElement.current?.getBoundingClientRect().width ?? 0;
      const height = window.innerHeight;
      const previousSize = measuredSize.current;
      measuredSize.current = { width, height };
      if (
        previousSize !== null &&
        (previousSize.width !== width || previousSize.height !== height)
      ) {
        const location = usefulLocation.current;
        if (
          entryPositioned.current &&
          location !== null &&
          pendingPageMovement.current === null
        ) {
          programmaticScroll.current = scrollToPage(
            listElement.current,
            mode === "full" ? location.index : 0,
            location.fraction,
          );
        }
        cause = "layout-change";
      }
      const visible = displayedPageGeometry({
        root: listElement.current,
        pages,
        resources: currentResources.current,
        displayed: displayedElements.current,
      });
      const target = visible[0];
      if (cause === "deliberate-movement" && target !== undefined)
        pendingPageMovement.current =
          target.state === "displayed" ? null : target.pageIndex;
      const qualifiedCause =
        cause === "initial-display" &&
        target?.state === "displayed" &&
        pendingPageMovement.current === target.pageIndex
          ? "deliberate-movement"
          : cause;
      if (
        mode === "full" &&
        target !== undefined &&
        (entryPositioned.current ||
          restoredPageIndex === null ||
          cause === "deliberate-movement")
      ) {
        setPriorityPageIndex(target.pageIndex);
        setActivePageIndex(target.pageIndex);
        if (cause === "deliberate-movement") entryPositioned.current = true;
      }
      const leading = visible.find((page) => page.state === "displayed");
      setDisplayed(leading !== undefined);
      if (leading === undefined) return;
      usefulLocation.current = {
        index: leading.pageIndex,
        fraction: leading.fraction,
      };
      setUsefulPage((previous) =>
        previous.index === leading.pageIndex &&
        previous.fraction === leading.fraction
          ? previous
          : { index: leading.pageIndex, fraction: leading.fraction },
      );
      if (!entryPositioned.current || cause === "layout-change") return;
      if (
        qualifiedCause === "initial-display" &&
        (initialObserved.current || anchor === "valid")
      )
        return;
      const position = illustratedLeadingLocation(
        pages,
        visible,
        leading.pageIndex,
      );
      const progress = illustratedProgress(pages, visible);
      if (position === null || progress.edge === null) return;
      initialObserved.current = true;
      if (qualifiedCause === "deliberate-movement")
        pendingPageMovement.current = null;
      observe(
        {
          position,
          readingEdge: progress.edge,
          percentage: progress.percentage,
        },
        qualifiedCause,
      );
    },
    [pages, mode, anchor, observe, restoredPageIndex],
  );

  useReaderVisit({
    workSlug: descriptor?.workSlug ?? "",
    chapterNumber: descriptor?.chapterNumber ?? 0,
    displayed,
  });
  useEffect(() => {
    const list = listElement.current;
    if (list === null) return;
    programmaticScroll.current = window.scrollY;
    const scroll = () => {
      if (
        programmaticScroll.current !== null &&
        Math.abs(window.scrollY - programmaticScroll.current) <= 1
      ) {
        measure("layout-change");
        return;
      }
      programmaticScroll.current = null;
      measure("deliberate-movement");
    };
    const layout = () => {
      measure("layout-change");
    };
    const observer = new IntersectionObserver(layout, {
      threshold: [0, 0.25, 0.5, 0.75, 1],
    });
    for (const wrapper of list.querySelectorAll("[data-reader-page]"))
      observer.observe(wrapper);
    const resizeObserver = new ResizeObserver(layout);
    resizeObserver.observe(list);
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("resize", layout);
    const visibility = () => {
      measure(
        document.visibilityState === "hidden"
          ? "layout-change"
          : "initial-display",
      );
    };
    document.addEventListener("visibilitychange", visibility);
    return () => {
      observer.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("resize", layout);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [measure, mode, activePageIndex]);

  const previousMode = useRef(mode);
  useEffect(() => {
    if (previousMode.current === mode) return;
    previousMode.current = mode;
    const frame = window.requestAnimationFrame(() => {
      programmaticScroll.current = scrollToPage(
        listElement.current,
        mode === "full" ? activePageIndex : 0,
        activePageIndex === usefulPage.index ? usefulPage.fraction : 0,
      );
      measure("layout-change");
    });
    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, [mode, activePageIndex, usefulPage.index, usefulPage.fraction, measure]);

  const handleImageLoad = (
    index: number,
    url: string,
    image: HTMLImageElement,
  ) => {
    const page = pages[index];
    if (
      page === undefined ||
      currentResources.current.get(page.assetId)?.url !== url
    )
      return;
    displayedElements.current.add(image);
    setLoadedPages((previous) => ({ ...previous, [page.assetId]: url }));
    const frame = window.requestAnimationFrame(() => {
      loadFrames.current.delete(frame);
      if (
        !image.isConnected ||
        currentResources.current.get(page.assetId)?.url !== url
      )
        return;
      if (!entryPositioned.current) {
        if (restoredPageIndex !== null && index !== restoredPageIndex) return;
        if (mode === "full" && restoredPageIndex !== null)
          programmaticScroll.current = scrollToPage(
            listElement.current,
            restoredPageIndex,
            restoredOffset ?? 0,
          );
        else if (anchor === "changed")
          programmaticScroll.current = scrollToPage(listElement.current, 0, 0);
        entryPositioned.current = true;
      }
      if (pendingPageMovement.current === null)
        programmaticScroll.current = window.scrollY;
      measure("initial-display");
    });
    loadFrames.current.add(frame);
  };
  const preserveFeedbackPosition = useCallback((delta: number) => {
    programmaticScroll.current = window.scrollY + delta;
    window.scrollTo({ top: programmaticScroll.current, behavior: "instant" });
  }, []);
  const changePage = (index: number) => {
    entryPositioned.current = true;
    pendingPageMovement.current = index;
    setActivePageIndex(index);
  };
  const observePages = useCallback((list: HTMLDivElement | null) => {
    listElement.current = list;
  }, []);

  const renderPageContent = (index: number) => {
    const page = pages[index];
    if (page === undefined) return null;
    const resource = images.resources.get(page.assetId);
    const url = resource?.url;
    const failed = resource?.phase === "error";
    return (
      <>
        {failed ? (
          <div className={styles["skeletonLoader"]}>
            <span className={styles["loaderText"]}>تعذر تحميل صفحة الفصل.</span>
            <button
              type="button"
              className="button button--small"
              onClick={() => {
                images.retry(page.assetId);
              }}
            >
              إعادة المحاولة
            </button>
          </div>
        ) : url === undefined || loadedPages[page.assetId] !== url ? (
          <div className={styles["skeletonLoader"]}>
            <div className={styles["spinner"]} />
            <span className={styles["loaderText"]}>
              جاري تحميل الصفحة {index + 1}...
            </span>
          </div>
        ) : null}
        {url === undefined ? null : (
          // Object URLs belong to the authenticated resource owner; Next Image cannot fetch them.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={`${page.assetId}:${url}`}
            src={url}
            width={page.width}
            height={page.height}
            onError={(event) => {
              if (currentResources.current.get(page.assetId)?.url !== url)
                return;
              displayedElements.current.delete(event.currentTarget);
              images.failedDisplay(page.assetId, url);
              measure("layout-change");
            }}
            alt={`صفحة ${String(index + 1)}`}
            className={`${styles["mangaPage"] ?? ""} ${loadedPages[page.assetId] === url ? (styles["visible"] ?? "") : ""}`}
            onLoad={(event) => {
              handleImageLoad(index, url, event.currentTarget);
            }}
            loading={
              index ===
              (mode === "single" ? activePageIndex : priorityPageIndex)
                ? "eager"
                : "lazy"
            }
          />
        )}
      </>
    );
  };

  return (
    <div className={styles["readerArea"]} id="readerarea">
      {saveState.phase === "idle" &&
      saveState.outcome === null &&
      !(
        fallbackPending ||
        (acknowledged?.state === "saved" &&
          acknowledged.anchorStatus === "changed")
      ) ? null : (
        <ReaderSaveFeedback
          state={saveState}
          onLayoutShift={preserveFeedbackPosition}
          completed={
            acknowledged?.state === "saved" && acknowledged.completedAt !== null
          }
          changedAnchor={
            fallbackPending ||
            (acknowledged?.state === "saved" &&
              acknowledged.anchorStatus === "changed")
          }
          className={styles["loaderText"]}
          reconcile={save.reconcile}
          retry={save.retry}
        />
      )}
      {descriptor === null ? (
        <div
          className={`${styles["pageImageWrapper"] ?? ""} ${styles["chapterLoading"] ?? ""}`}
          aria-busy="true"
        >
          <div className={styles["skeletonLoader"]}>
            <div className={styles["spinner"]} />
            <span className={styles["loaderText"]} role="status">
              جاري تحميل الفصل...
            </span>
          </div>
        </div>
      ) : mode === "full" ? (
        <div className={styles["fullScrollContainer"]} ref={observePages}>
          {pages.map((page, index) => (
            <div
              key={page.pageId}
              data-reader-page={index}
              style={{
                aspectRatio: `${String(page.width)} / ${String(page.height)}`,
              }}
              className={styles["pageImageWrapper"]}
            >
              {renderPageContent(index)}
            </div>
          ))}
        </div>
      ) : (
        <div className={styles["singlePageContainer"]} ref={observePages}>
          <div
            className={styles["pageImageWrapper"]}
            data-reader-page={activePageIndex}
            style={{
              aspectRatio: `${String(pages[activePageIndex]?.width ?? 1)} / ${String(pages[activePageIndex]?.height ?? 1)}`,
            }}
          >
            {renderPageContent(activePageIndex)}

            <div
              className={styles["leftHotspot"]}
              onClick={() => {
                if (activePageIndex < pages.length - 1)
                  changePage(activePageIndex + 1);
              }}
              title="الصفحة التالية"
            />
            <div
              className={styles["rightHotspot"]}
              onClick={() => {
                if (activePageIndex > 0) changePage(activePageIndex - 1);
              }}
              title="الصفحة السابقة"
            />
          </div>

          <div className={styles["paginationControls"]}>
            <button
              onClick={() => {
                changePage(Math.max(0, activePageIndex - 1));
              }}
              disabled={activePageIndex === 0}
              className={styles["pageArrowBtn"]}
            >
              السابق
            </button>
            <span className={styles["paginationText"]}>
              الصفحة {activePageIndex + 1} من {pages.length}
            </span>
            <button
              onClick={() => {
                changePage(Math.min(pages.length - 1, activePageIndex + 1));
              }}
              disabled={activePageIndex === pages.length - 1}
              className={styles["pageArrowBtn"]}
            >
              التالي
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
