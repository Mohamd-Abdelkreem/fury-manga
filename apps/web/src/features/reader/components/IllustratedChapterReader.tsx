"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { ReaderDescriptor, ReaderProgress } from "@fury/contracts";

import {
  useReaderImages,
  type ReaderImagePage,
} from "../hooks/use-reader-images";
import { useReaderProgress } from "../hooks/use-reader-progress";
import { useReaderScroll } from "../hooks/use-reader-scroll";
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
  viewportAnchorOffset,
  visibleReaderChildren,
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
  anchorOffset: number | null,
): number => {
  const element = list?.children.item(index);
  if (!(element instanceof HTMLElement)) return window.scrollY;
  const box = element.getBoundingClientRect();
  window.scrollTo({
    top: restoredScrollOffset({
      top: box.top + window.scrollY,
      height: box.height,
      offset,
      anchorOffset,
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
    previousIndex: number;
    single: boolean;
  }>,
): IllustratedVisiblePage[] => {
  const visible: IllustratedVisiblePage[] = [];
  if (input.root === null) return visible;
  const boxes = visibleReaderChildren(
    input.root,
    input.single ? 1 : input.pages.length,
    window.innerHeight,
    input.previousIndex,
  );
  for (const { element: wrapper, box } of boxes) {
    const index = Number(wrapper.dataset["readerPage"]);
    const page = input.pages[index];
    if (page === undefined) continue;
    const image = wrapper.querySelector("img");
    const resource = input.resources.get(page.assetId);
    const displayed =
      image !== null &&
      input.displayed.has(image) &&
      resource?.phase === "ready" &&
      resource.url === image.getAttribute("src");
    visible.push({
      pageIndex: index,
      state: displayed
        ? "displayed"
        : resource?.phase === "error"
          ? "failed"
          : "hidden",
      anchorOffset: viewportAnchorOffset(box),
      fraction: reachedPageFraction(box, {
        top: 0,
        height: window.innerHeight,
      }),
    });
  }
  return visible;
};

export type IllustratedChapterReaderProps = Readonly<{
  /** The protected descriptor of the Chapter, or null while it is still loading. */
  descriptor: ReaderDescriptor | null;
  mode: IllustratedReadingMode;
  /** The page the reader returns to, or null when it starts at the beginning. */
  restoredPageIndex?: number | null;
  /** The relative place inside the restored page. */
  restoredOffset?: number | null;
  restoredAnchorOffset?: number | null;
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
  restoredAnchorOffset = null,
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
    fraction: restoredAnchorOffset ?? 0,
  });
  const usefulLocation = useRef<{ index: number; fraction: number } | null>(
    null,
  );
  const previousLeading = useRef(0);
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

  const { observe, flush, state: saveState } = save;
  const measure = useCallback(
    (
      cause: "initial-display" | "deliberate-movement" | "layout-change",
      leaving = false,
    ) => {
      if (!leaving && document.visibilityState === "hidden") return;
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
            0,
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
        previousIndex: previousLeading.current,
        single: mode === "single",
      });
      const target = visible[0];
      if (target !== undefined) previousLeading.current = target.pageIndex;
      if (cause === "deliberate-movement") {
        pendingPageMovement.current =
          target?.state === "displayed" ? null : (target?.pageIndex ?? null);
        if (target !== undefined && target.state !== "displayed") observe(null);
      }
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
        if (!leaving) {
          setPriorityPageIndex(target.pageIndex);
          setActivePageIndex(target.pageIndex);
        }
        if (cause === "deliberate-movement") entryPositioned.current = true;
      }
      if (!leaving)
        setDisplayed(visible.some((page) => page.state === "displayed"));
      if (
        target?.state !== "displayed" ||
        (pendingPageMovement.current !== null &&
          pendingPageMovement.current !== target.pageIndex)
      )
        return;
      const leading = target;
      const fraction = leading.anchorOffset ?? 0;
      usefulLocation.current = { index: leading.pageIndex, fraction };
      if (!leaving)
        setUsefulPage((previous) =>
          previous.index === leading.pageIndex && previous.fraction === fraction
            ? previous
            : { index: leading.pageIndex, fraction },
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
  useReaderScroll({
    enabled: descriptor !== null,
    measure,
    flush,
    isProgrammaticScroll: () => {
      if (
        programmaticScroll.current !== null &&
        Math.abs(window.scrollY - programmaticScroll.current) <= 1
      )
        return true;
      programmaticScroll.current = null;
      return false;
    },
  });
  useEffect(() => {
    const list = listElement.current;
    if (list === null) return;
    const layout = () => {
      measure("layout-change");
    };
    const resizeObserver = new ResizeObserver(layout);
    resizeObserver.observe(list);
    window.addEventListener("resize", layout);
    const visibility = () => {
      measure("initial-display");
    };
    document.addEventListener("visibilitychange", visibility);
    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", layout);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [measure, mode]);

  const previousMode = useRef(mode);
  useEffect(() => {
    if (previousMode.current === mode) return;
    previousMode.current = mode;
    const frame = window.requestAnimationFrame(() => {
      programmaticScroll.current = scrollToPage(
        listElement.current,
        mode === "full" ? activePageIndex : 0,
        0,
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
        if (restoredPageIndex !== null)
          programmaticScroll.current = scrollToPage(
            listElement.current,
            mode === "full" ? restoredPageIndex : 0,
            restoredOffset ?? 0,
            restoredAnchorOffset,
          );
        else if (anchor === "changed")
          programmaticScroll.current = scrollToPage(
            listElement.current,
            0,
            0,
            null,
          );
        entryPositioned.current = true;
      }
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
    observe(null);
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
