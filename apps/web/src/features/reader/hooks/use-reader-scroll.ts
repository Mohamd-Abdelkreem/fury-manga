"use client";

import { useEffectEvent, useLayoutEffect } from "react";

type ScrollCause = "deliberate-movement" | "layout-change";
const scrollKeys = new Set([
  "ArrowUp",
  "ArrowDown",
  "PageUp",
  "PageDown",
  "Home",
  "End",
  " ",
]);
const SCROLL_START_WINDOW_MS = 350;
const SCROLL_IDLE_MS = 120;

/**
 * A scroll event identifies a geometry change. Wheel, touch, scrolling keys
 * and scrollbar gestures distinguish actual reading from restoration or focus.
 */
export function useReaderScroll(
  options: Readonly<{
    enabled: boolean;
    measure: (cause: ScrollCause, leaving: boolean) => void;
    isProgrammaticScroll: () => boolean;
    flush: () => void;
  }>,
): void {
  const measure = useEffectEvent(options.measure);
  const isProgrammatic = useEffectEvent(options.isProgrammaticScroll);
  const flush = useEffectEvent(options.flush);

  useLayoutEffect(() => {
    if (!options.enabled) return;
    const hasScrollEnd = "onscrollend" in document;
    let frame: number | null = null;
    let idleTimer: number | undefined;
    let previousY = window.scrollY;
    let intentUntil = -Infinity;
    let reading = false;
    let ending = false;
    let scrollbarPointer: number | null = null;
    const resetIntent = () => {
      intentUntil = -Infinity;
      reading = false;
      ending = false;
      scrollbarPointer = null;
      window.clearTimeout(idleTimer);
    };
    const intent = () => {
      if (document.visibilityState === "hidden") return;
      if (ending) resetIntent();
      intentUntil = performance.now() + SCROLL_START_WINDOW_MS;
    };
    const wheel = (event: WheelEvent) => {
      if (!event.defaultPrevented && !event.ctrlKey && event.deltaY !== 0)
        intent();
    };
    const keydown = (event: KeyboardEvent) => {
      if (
        !scrollKeys.has(event.key) ||
        event.defaultPrevented ||
        event.altKey ||
        event.metaKey ||
        event.ctrlKey ||
        (event.target instanceof HTMLElement &&
          (event.target.isContentEditable ||
            event.target.closest(
              "input, textarea, select, [role='combobox']",
            ) !== null ||
            (event.key === " " &&
              event.target.closest("button, [role='button']") !== null)))
      )
        return;
      intent();
    };
    const pointerDown = (event: PointerEvent) => {
      const contentWidth = document.documentElement.clientWidth;
      const gutter = window.innerWidth - contentWidth;
      if (
        event.pointerType === "mouse" &&
        gutter > 0 &&
        (event.clientX >= contentWidth || event.clientX < gutter)
      )
        scrollbarPointer = event.pointerId;
    };
    const pointerEnd = (event: PointerEvent) => {
      if (scrollbarPointer !== event.pointerId) return;
      intent();
      scrollbarPointer = null;
    };
    const movement = () => {
      const moved = window.scrollY !== previousY;
      previousY = window.scrollY;
      if (!moved) return false;
      if (isProgrammatic()) {
        resetIntent();
        return false;
      }
      // Pair input with the start of scrolling. Momentum needs no new input.
      reading =
        reading ||
        scrollbarPointer !== null ||
        performance.now() <= intentUntil;
      return reading;
    };
    const scheduleMeasurement = () => {
      if (frame !== null) return;
      frame = window.requestAnimationFrame(() => {
        frame = null;
        const deliberate = movement();
        if (ending) resetIntent();
        measure(deliberate ? "deliberate-movement" : "layout-change", false);
      });
    };
    const endScroll = () => {
      if (frame === null && window.scrollY === previousY) {
        resetIntent();
        return;
      }
      // The last scroll event and scrollend can arrive before the same frame.
      ending = true;
      scheduleMeasurement();
    };
    const scroll = () => {
      if (document.visibilityState === "hidden") return;
      if (!hasScrollEnd) {
        window.clearTimeout(idleTimer);
        idleTimer = window.setTimeout(endScroll, SCROLL_IDLE_MS);
      }
      scheduleMeasurement();
    };
    const exit = () => {
      if (movement()) measure("deliberate-movement", true);
      resetIntent();
      flush();
    };
    const visibility = () => {
      if (document.visibilityState === "hidden") exit();
    };

    window.addEventListener("wheel", wheel, { passive: true });
    window.addEventListener("touchmove", intent, { passive: true });
    window.addEventListener("keydown", keydown);
    window.addEventListener("pointerdown", pointerDown);
    window.addEventListener("pointerup", pointerEnd);
    window.addEventListener("pointercancel", pointerEnd);
    window.addEventListener("scroll", scroll, { passive: true });
    if (hasScrollEnd) document.addEventListener("scrollend", endScroll);
    window.addEventListener("focusin", resetIntent);
    window.addEventListener("resize", resetIntent);
    window.addEventListener("popstate", exit, true);
    window.addEventListener("pagehide", exit);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      if (frame !== null) window.cancelAnimationFrame(frame);
      window.removeEventListener("wheel", wheel);
      window.removeEventListener("touchmove", intent);
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("pointerdown", pointerDown);
      window.removeEventListener("pointerup", pointerEnd);
      window.removeEventListener("pointercancel", pointerEnd);
      window.removeEventListener("scroll", scroll);
      document.removeEventListener("scrollend", endScroll);
      window.removeEventListener("focusin", resetIntent);
      window.removeEventListener("resize", resetIntent);
      window.removeEventListener("popstate", exit, true);
      window.removeEventListener("pagehide", exit);
      document.removeEventListener("visibilitychange", visibility);
      exit();
    };
  }, [options.enabled]);
}
