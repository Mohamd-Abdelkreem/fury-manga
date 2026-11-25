"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  readerAdvancement,
  type ReaderAdvancementRequest,
} from "../model/reader-progress";
import {
  textPosition,
  restoredScrollOffset,
  type TextBlockDescriptor,
  type TextPosition,
  type TextVisibleBlock,
} from "../model/reader-position";

/**
 * The time after which the layout of the content counts as settled even when the
 * fonts of the document never arrive.
 */
const SETTLE_TIMEOUT_MS = 2_000;

/**
 * The observation of one display of the canonical content region.
 *
 * It is a measurement, not a command: the save of that measurement belongs to the
 * later save group, so nothing here writes.
 */
export type TextReaderObservation = Readonly<{
  /** The position of the reader inside the canonical content region. */
  position: TextPosition;
  /** The reason the observation qualified, if it did. */
  qualifies: boolean;
  cause: "initial-display" | "deliberate-movement";
}>;

export type TextReaderPositionOptions = Readonly<{
  /**
   * The canonical blocks of the Chapter with the digest the server issued.
   */
  blocks: readonly TextBlockDescriptor[];
  /** The element that holds the canonical content region. */
  region: HTMLElement | null;
  /** The state of the acknowledged position of this Chapter. */
  anchor: "valid" | "changed" | "none";
  /** Whether the programmatic positioning is still running. */
  positioning: boolean;
  /**
   * Called when the content region produces a qualifying reading observation.
   */
  onObservation?: (observation: TextReaderObservation) => void;
  isProgrammaticScroll?: () => boolean;
}>;

const blockElement = (
  region: HTMLElement,
  index: number,
): HTMLElement | null => {
  const element = region.children.item(index);
  return element instanceof HTMLElement ? element : null;
};

const visibleBlocks = (
  region: HTMLElement,
  count: number,
  area: Readonly<{ top: number; bottom: number }>,
): TextVisibleBlock[] => {
  const measured: TextVisibleBlock[] = [];
  for (let index = 0; index < count; index += 1) {
    const element = blockElement(region, index);
    if (element === null) continue;
    const box = element.getBoundingClientRect();
    if (box.height <= 0) continue;
    // A block that lies above the viewport is not part of what the reader sees,
    // so the leading block is the block the reader is on and not an earlier one.
    if (box.bottom <= area.top) continue;
    const reachedBottom = Math.min(box.bottom, area.bottom);
    const fraction = Math.min(
      1,
      Math.max(0, (reachedBottom - box.top) / box.height),
    );
    if (fraction <= 0) continue;
    measured.push({ index, fraction });
  }
  return measured;
};

/**
 * The measurement of the canonical content area.
 *
 * Only the content region is measured, so the navigation chrome, the reading
 * controls, the footer and the discussion never contribute to the progress.
 */
const contentFraction = (
  region: HTMLElement,
  count: number,
  bottom: number,
): number => {
  const first = blockElement(region, 0)?.getBoundingClientRect();
  const last = blockElement(region, count - 1)?.getBoundingClientRect();
  if (first === undefined || last === undefined || last.bottom <= first.top)
    return 0;
  return Math.min(
    1,
    Math.max(0, (bottom - first.top) / (last.bottom - first.top)),
  );
};

const sameTextPosition = (left: TextPosition, right: TextPosition): boolean =>
  left.leadingBlockIndex === right.leadingBlockIndex &&
  left.edgeBlockIndex === right.edgeBlockIndex &&
  left.edgeFraction === right.edgeFraction &&
  left.percentage === right.percentage;

/**
 * The position of the reader inside the canonical content region.
 *
 * The observation follows the content region and not the window, so a preference
 * change, a viewport change or a layout change re-measures the same content and
 * never advances the reading on its own. While the programmatic positioning runs,
 * no observation is emitted at all.
 *
 * When no valid acknowledged position survives, the first useful foreground
 * display of the region qualifies as a reading observation once the positioning
 * has finished, without another gesture, dwell timer or control. A valid
 * restoration and its initial display stay non-advancing, and hidden, failed or
 * not-yet-displayed content emits nothing.
 */
export const useTextReaderPosition = (
  options: TextReaderPositionOptions,
): Readonly<{
  position: TextPosition | null;
  /** Whether the layout of the content has settled. */
  settled: boolean;
}> => {
  const [position, setPosition] = useState<TextPosition | null>(null);
  const [fontsReady, setFontsReady] = useState(false);
  const [measured, setMeasured] = useState(false);
  // The content is settled when its fonts have arrived and its geometry has been
  // measured, so the first display is measured with the final layout.
  const settled = fontsReady && measured;
  const observed = useRef(false);
  const lastUseful = useRef<TextPosition | null>(null);
  const layoutChanging = useRef(false);
  const programmaticScroll = useRef<number | null>(null);
  const geometryInitialized = useRef(false);
  const layoutFrame = useRef<number | null>(null);
  const { onObservation, isProgrammaticScroll } = options;
  const measure = useCallback(() => {
    const region = options.region;
    if (region === null) return null;
    const area = { top: 0, bottom: window.innerHeight };
    const visible = visibleBlocks(region, options.blocks.length, area);
    if (visible.length === 0 || document.visibilityState === "hidden") {
      lastUseful.current = null;
      setPosition(null);
      return null;
    }
    const measured = textPosition(
      visible,
      contentFraction(region, options.blocks.length, area.bottom),
    );
    lastUseful.current = measured;
    // The same measurement keeps the same state, so a re-measure never starts a
    // new render.
    setPosition((current) =>
      current !== null && sameTextPosition(current, measured)
        ? current
        : measured,
    );
    return measured;
  }, [options.region, options.blocks]);

  const layout = useCallback(() => {
    const previous = lastUseful.current;
    layoutChanging.current = true;
    if (
      geometryInitialized.current &&
      !options.positioning &&
      previous !== null &&
      options.region !== null
    ) {
      const block = blockElement(options.region, previous.leadingBlockIndex);
      const box = block?.getBoundingClientRect();
      if (box !== undefined) {
        window.scrollTo({
          top: restoredScrollOffset({
            top: box.top + window.scrollY,
            height: box.height,
            offset: previous.leadingFraction,
            viewportHeight: window.innerHeight,
          }),
          behavior: "instant",
        });
        programmaticScroll.current = window.scrollY;
      }
    }
    geometryInitialized.current = true;
    measure();
    if (layoutFrame.current !== null)
      window.cancelAnimationFrame(layoutFrame.current);
    layoutFrame.current = window.requestAnimationFrame(() => {
      layoutFrame.current = window.requestAnimationFrame(() => {
        layoutChanging.current = false;
        layoutFrame.current = null;
      });
    });
  }, [measure, options.positioning, options.region]);
  useEffect(
    () => () => {
      if (layoutFrame.current !== null)
        window.cancelAnimationFrame(layoutFrame.current);
    },
    [],
  );

  useEffect(() => {
    const region = options.region;
    if (region === null) return;
    let cancelled = false;
    const update = () => {
      if (cancelled) return;
      measure();
    };
    const scroll = () => {
      if (cancelled) return;
      const measured = measure();
      const programmatic =
        isProgrammaticScroll?.() === true ||
        (programmaticScroll.current !== null &&
          Math.abs(window.scrollY - programmaticScroll.current) <= 1);
      if (!programmatic) programmaticScroll.current = null;
      if (
        measured !== null &&
        settled &&
        !options.positioning &&
        !layoutChanging.current &&
        !programmatic
      ) {
        observed.current = true;
        onObservation?.({
          position: measured,
          qualifies: true,
          cause: "deliberate-movement",
        });
      }
    };
    update();
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("resize", layout);
    document.addEventListener("visibilitychange", update);
    return () => {
      cancelled = true;
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("resize", layout);
      document.removeEventListener("visibilitychange", update);
    };
  }, [
    measure,
    options.region,
    options.positioning,
    isProgrammaticScroll,
    settled,
    onObservation,
    layout,
  ]);

  // The layout of the text settles with the fonts of the document and with the
  // geometry of the content region: a font that arrives late changes the height
  // of the region, so the content is measured again and the first display is the
  // display with the layout the reader really sees. A reader whose fonts never
  // arrive still measures the content, so the measurement is never blocked.
  useEffect(() => {
    const fonts = typeof document === "undefined" ? undefined : document.fonts;
    const settle = () => {
      setFontsReady(true);
    };
    if (fonts?.ready === undefined) {
      const immediate = window.setTimeout(settle, 0);
      return () => {
        window.clearTimeout(immediate);
      };
    }
    void fonts.ready.then(settle, settle);
    const timeout = window.setTimeout(settle, SETTLE_TIMEOUT_MS);
    return () => {
      window.clearTimeout(timeout);
    };
  }, []);

  useEffect(() => {
    const region = options.region;
    if (region === null) return;
    const observer = new ResizeObserver(() => {
      layout();
      setMeasured(true);
    });
    observer.observe(region);
    return () => {
      observer.disconnect();
    };
  }, [layout, options.region]);

  const request = useMemo<ReaderAdvancementRequest>(
    () => ({
      cause: options.anchor === "valid" ? "restoration" : "initial-display",
      state: "displayed",
      positioningFinished: !options.positioning,
      anchor: options.anchor,
    }),
    [options.anchor, options.positioning],
  );

  useEffect(() => {
    if (observed.current) return;
    if (options.positioning) return;
    if (options.region === null) return;
    if (position === null) return;
    if (!settled) return;
    if (
      typeof document !== "undefined" &&
      document.visibilityState === "hidden"
    )
      return;
    const advancement = readerAdvancement(request);
    if (!advancement.qualifies) return;
    observed.current = true;
    onObservation?.({
      position,
      qualifies: advancement.qualifies,
      cause: "initial-display",
    });
  }, [
    onObservation,
    options.anchor,
    options.positioning,
    options.region,
    position,
    request,
    settled,
  ]);

  return { position, settled };
};
