import { cleanup, act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  useTextReaderPosition,
  type TextReaderObservation,
} from "./use-text-reader-position";
import type { TextBlockDescriptor } from "../model/reader-position";

const blocks: readonly TextBlockDescriptor[] = [
  { index: 0, digest: "a".repeat(64) },
  { index: 1, digest: "b".repeat(64) },
  { index: 2, digest: "c".repeat(64) },
];

const firstBlock: TextBlockDescriptor = { index: 0, digest: "a".repeat(64) };

const rect = (top: number, height: number): DOMRect => ({
  top,
  bottom: top + height,
  height,
  left: 0,
  right: 800,
  width: 800,
  x: 0,
  y: top,
  toJSON: () => ({}),
});

/**
 * The canonical content region with its blocks. The chrome, the footer and the
 * discussion live outside the region, so they never belong to the measurement.
 */
const buildRegion = (
  layout: ReadonlyArray<{ top: number; height: number }>,
  contentHeight: number,
): HTMLElement => {
  const region = document.createElement("section");
  for (const entry of layout) {
    const block = document.createElement("p");
    block.getBoundingClientRect = () => rect(entry.top, entry.height);
    region.append(block);
  }
  region.getBoundingClientRect = () => rect(0, contentHeight);
  const outside = document.createElement("footer");
  outside.getBoundingClientRect = () => rect(0, 4000);
  document.body.append(region, outside);
  return region;
};

beforeEach(() => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  vi.stubGlobal("innerHeight", 800);
  // The content region reports its geometry to the reader, so the layout of the
  // content is observed like a browser observes it.
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private readonly callback: ResizeObserverCallback) {}
      observe(target: Element) {
        this.callback([], this);
        void target;
      }
      unobserve() {}
      disconnect() {}
    },
  );
  document.body.innerHTML = "";
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("text reader position", () => {
  it("measures the leading block and the reached edge of the content region", () => {
    const region = buildRegion(
      [
        { top: -100, height: 200 },
        { top: 100, height: 200 },
        { top: 300, height: 200 },
      ],
      1000,
    );

    const { result } = renderHook(() =>
      useTextReaderPosition({
        blocks,
        region,
        anchor: "none",
        positioning: false,
      }),
    );

    expect(result.current.position).toEqual({
      leadingBlockIndex: 0,
      leadingFraction: 1,
      anchorOffset: 0.5,
      edgeBlockIndex: 2,
      edgeFraction: 1,
      percentage: 100,
    });
  });

  it("keeps the position inside the content region when the window scrolls", () => {
    const region = buildRegion(
      [
        { top: 600, height: 200 },
        { top: 800, height: 200 },
        { top: 1000, height: 200 },
      ],
      1400,
    );

    const { result } = renderHook(() =>
      useTextReaderPosition({
        blocks,
        region,
        anchor: "none",
        positioning: false,
      }),
    );

    expect(result.current.position?.leadingBlockIndex).toBe(0);
    expect(result.current.position?.edgeBlockIndex).toBe(0);
  });

  it("reports a short content that is fully visible as fully reached", () => {
    const region = buildRegion([{ top: 0, height: 100 }], 100);

    const { result } = renderHook(() =>
      useTextReaderPosition({
        blocks: [firstBlock],
        region,
        anchor: "none",
        positioning: false,
      }),
    );

    expect(result.current.position).toEqual({
      leadingBlockIndex: 0,
      leadingFraction: 1,
      anchorOffset: 0,
      edgeBlockIndex: 0,
      edgeFraction: 1,
      percentage: 100,
    });
  });

  it("coalesces large-jump scroll events and reads only nearby paragraphs", async () => {
    vi.useFakeTimers();
    const count = 140;
    const chapterBlocks = Array.from({ length: count }, (_, index) => ({
      index,
      digest: firstBlock.digest,
    }));
    const region = buildRegion(
      chapterBlocks.map(({ index }) => ({ top: index * 100, height: 100 })),
      count * 100,
    );
    let scroll = 0;
    const readBox = vi.fn((index: number) => rect(index * 100 - scroll, 100));
    for (const { index } of chapterBlocks) {
      const block = region.children.item(index);
      if (block instanceof HTMLElement)
        block.getBoundingClientRect = () => readBox(index);
    }
    vi.spyOn(window, "scrollY", "get").mockImplementation(() => scroll);
    const { result } = renderHook(() =>
      useTextReaderPosition({
        blocks: chapterBlocks,
        region,
        anchor: "valid",
        positioning: false,
      }),
    );
    readBox.mockClear();
    act(() => {
      for (let event = 0; event < 40; event += 1) {
        scroll = 12_000 + event;
        window.dispatchEvent(new Event("scroll"));
      }
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
    });

    expect(result.current.position).toMatchObject({
      leadingBlockIndex: 120,
      anchorOffset: 0.39,
      edgeBlockIndex: 128,
    });
    expect(readBox.mock.calls.length).toBeLessThan(25);
  });

  it("emits the first useful observation when no valid position survives", async () => {
    const region = buildRegion([{ top: 0, height: 100 }], 100);
    const observations: TextReaderObservation[] = [];

    renderHook(() =>
      useTextReaderPosition({
        blocks: [firstBlock],
        region,
        anchor: "changed",
        positioning: false,
        onObservation: (observation) => {
          observations.push(observation);
        },
      }),
    );

    // The observation waits for the settled layout of the content.
    await waitFor(() => {
      expect(observations).toHaveLength(1);
    });
    expect(observations[0]?.qualifies).toBe(true);
  });

  it("emits no observation while the programmatic positioning runs", async () => {
    const region = buildRegion([{ top: 0, height: 100 }], 100);
    const observations: TextReaderObservation[] = [];

    const { rerender } = renderHook(
      ({ positioning }: { positioning: boolean }) =>
        useTextReaderPosition({
          blocks: [firstBlock],
          region,
          anchor: "changed",
          positioning,
          onObservation: (observation) => {
            observations.push(observation);
          },
        }),
      { initialProps: { positioning: true } },
    );

    expect(observations).toHaveLength(0);

    rerender({ positioning: false });
    await waitFor(() => {
      expect(observations).toHaveLength(1);
    });
  });

  it("keeps a valid restoration and its initial display non-advancing", async () => {
    const region = buildRegion([{ top: 0, height: 100 }], 100);
    const observations: TextReaderObservation[] = [];

    const { result } = renderHook(() =>
      useTextReaderPosition({
        blocks: [firstBlock],
        region,
        anchor: "valid",
        positioning: false,
        onObservation: (observation) => {
          observations.push(observation);
        },
      }),
    );

    // The content is measured and its layout has settled.
    await waitFor(() => {
      expect(result.current.position).not.toBeNull();
      expect(result.current.settled).toBe(true);
    });
    expect(observations).toHaveLength(0);
  });

  it("emits no observation while the content is hidden", () => {
    const region = buildRegion([{ top: 0, height: 100 }], 100);
    const observations: TextReaderObservation[] = [];
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");

    renderHook(() =>
      useTextReaderPosition({
        blocks: [firstBlock],
        region,
        anchor: "changed",
        positioning: false,
        onObservation: (observation) => {
          observations.push(observation);
        },
      }),
    );

    expect(observations).toHaveLength(0);
  });
  it("qualifies deliberate scroll after layout settles and excludes offscreen content and end markers", async () => {
    vi.useFakeTimers();
    const region = buildRegion([{ top: 0, height: 1600 }], 4000);
    const endMarker = document.createElement("div");
    endMarker.getBoundingClientRect = () => rect(1600, 2400);
    region.append(endMarker);
    const observations: TextReaderObservation[] = [];
    const { result } = renderHook(() =>
      useTextReaderPosition({
        blocks: [firstBlock],
        region,
        anchor: "valid",
        positioning: false,
        onObservation: (observation) => {
          observations.push(observation);
        },
      }),
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
    });
    expect(result.current.position?.percentage).toBe(50);
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
    });
    expect(observations).toHaveLength(0);
    vi.spyOn(window, "scrollY", "get").mockReturnValue(100);
    act(() => {
      window.dispatchEvent(new Event("scroll"));
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
    });
    expect(observations).toHaveLength(0);
    vi.spyOn(window, "scrollY", "get").mockReturnValue(200);
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "PageDown" }));
      window.dispatchEvent(new Event("scroll"));
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
    });
    expect(observations).toHaveLength(1);
    expect(observations[0]?.cause).toBe("deliberate-movement");
    const block = region.children.item(0);
    if (!(block instanceof HTMLElement))
      throw new Error("Missing canonical block");
    block.getBoundingClientRect = () => rect(2000, 1600);
    act(() => {
      window.dispatchEvent(new Event("scroll"));
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
    });
    expect(result.current.position).toBeNull();
    expect(observations).toHaveLength(1);
  });
});
