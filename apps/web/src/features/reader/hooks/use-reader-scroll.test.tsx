import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { useReaderScroll } from "./use-reader-scroll";

const nativeScrollEnd = Object.getOwnPropertyDescriptor(
  Document.prototype,
  "onscrollend",
);

afterEach(() => {
  cleanup();
  if (nativeScrollEnd !== undefined)
    Object.defineProperty(Document.prototype, "onscrollend", nativeScrollEnd);
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it.each(["scrollend", "idle gap", "popstate", "visibilitychange"] as const)(
  "captures the last position of a 700 ms touch fling at %s",
  async (boundary) => {
    vi.useFakeTimers();
    if (boundary === "idle gap")
      Reflect.deleteProperty(Document.prototype, "onscrollend");
    let scrollY = 0;
    vi.spyOn(window, "scrollY", "get").mockImplementation(() => scrollY);
    const visibility = vi
      .spyOn(document, "visibilityState", "get")
      .mockReturnValue("visible");
    const measured: number[] = [];
    const flushed: (number | undefined)[] = [];

    renderHook(() => {
      useReaderScroll({
        enabled: true,
        isProgrammaticScroll: () => false,
        measure: (cause) => {
          if (cause === "deliberate-movement") measured.push(scrollY);
        },
        flush: () => {
          flushed.push(measured.at(-1));
        },
      });
    });

    act(() => {
      window.dispatchEvent(new Event("touchmove"));
    });
    for (let offset = 100; offset <= 700; offset += 100) {
      await act(async () => {
        scrollY = offset;
        window.dispatchEvent(new Event("scroll"));
        if (offset === 100) window.dispatchEvent(new Event("touchend"));
        await vi.advanceTimersByTimeAsync(100);
      });
    }

    act(() => {
      scrollY = 735;
      window.dispatchEvent(new Event("scroll"));
      if (boundary === "scrollend") {
        document.dispatchEvent(new Event("scrollend"));
      } else if (boundary === "popstate") {
        window.dispatchEvent(new PopStateEvent("popstate"));
      } else if (boundary === "visibilitychange") {
        visibility.mockReturnValue("hidden");
        document.dispatchEvent(new Event("visibilitychange"));
      }
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(160);
    });

    expect(measured.at(-1)).toBe(735);
    expect(flushed).toEqual(
      boundary === "popstate" || boundary === "visibilitychange" ? [735] : [],
    );

    act(() => {
      visibility.mockReturnValue("visible");
      scrollY = 800;
      window.dispatchEvent(new Event("scroll"));
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(32);
    });
    expect(measured.at(-1)).toBe(735);
  },
);
