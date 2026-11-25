import type { ReaderProgressSaved } from "@fury/contracts";
import { describe, expect, it } from "vitest";

import type { IllustratedPageOrder } from "./reader-position";
import {
  illustratedPercentage,
  sameAcknowledgedPosition,
  type ReaderMovement,
  illustratedProgress,
  readerAdvancement,
  type ReaderAdvancementRequest,
} from "./reader-progress";

const pages: readonly IllustratedPageOrder[] = [
  { pageId: "page-1", assetId: "asset-1" },
  { pageId: "page-2", assetId: "asset-2" },
  { pageId: "page-3", assetId: "asset-3" },
  { pageId: "page-4", assetId: "asset-4" },
];

const request = (
  overrides: Partial<ReaderAdvancementRequest>,
): ReaderAdvancementRequest => ({
  cause: "deliberate-movement",
  state: "displayed",
  positioningFinished: true,
  anchor: "none",
  ...overrides,
});

describe("illustrated percentage", () => {
  it("gives every ordered page an equal share", () => {
    expect(illustratedPercentage(4, 0, 0)).toBe(0);
    expect(illustratedPercentage(4, 1, 0)).toBe(25);
    expect(illustratedPercentage(4, 3, 0)).toBe(75);
  });

  it("adds the reached fraction inside the current page", () => {
    expect(illustratedPercentage(4, 0, 0.5)).toBe(12.5);
    expect(illustratedPercentage(4, 3, 1)).toBe(100);
  });

  it("bounds a short Chapter that is fully displayed", () => {
    expect(illustratedPercentage(1, 0, 1)).toBe(100);
  });

  it("stays inside the bounded range", () => {
    expect(illustratedPercentage(4, 9, 4)).toBe(100);
    expect(illustratedPercentage(4, -2, -1)).toBe(0);
    expect(illustratedPercentage(0, 0, 0.5)).toBe(0);
  });
});

describe("illustrated progress", () => {
  it("derives the progress from the trailing visible reading edge", () => {
    const progress = illustratedProgress(pages, [
      { pageIndex: 0, state: "displayed", fraction: 1 },
      { pageIndex: 1, state: "displayed", fraction: 0.5 },
    ]);

    expect(progress.edge?.pageId).toBe("page-2");
    expect(progress.percentage).toBe(37.5);
  });

  it("derives no progress from hidden or failed content", () => {
    expect(
      illustratedProgress(pages, [
        { pageIndex: 0, state: "hidden", fraction: 1 },
        { pageIndex: 1, state: "failed", fraction: 0.5 },
      ]),
    ).toEqual({ percentage: 0, edge: null });
  });

  it("agrees with the share of the reached page", () => {
    const progress = illustratedProgress(pages, [
      { pageIndex: 2, state: "displayed", fraction: 0.25 },
    ]);

    expect(progress.percentage).toBeGreaterThanOrEqual(50);
    expect(progress.percentage).toBeLessThanOrEqual(75);
  });
});

describe("reader advancement", () => {
  it("qualifies a deliberate movement of displayed content", () => {
    expect(readerAdvancement(request({}))).toEqual({
      qualifies: true,
      reason: "reading-observation",
    });
  });

  it("qualifies the first useful display when there is no acknowledged position", () => {
    expect(
      readerAdvancement(request({ cause: "initial-display", anchor: "none" })),
    ).toEqual({ qualifies: true, reason: "reading-observation" });
  });

  it("qualifies the first useful display after an invalid saved anchor", () => {
    expect(
      readerAdvancement(
        request({ cause: "initial-display", anchor: "changed" }),
      ),
    ).toEqual({ qualifies: true, reason: "reading-observation" });
  });

  it("does not qualify the first useful display before the positioning finished", () => {
    expect(
      readerAdvancement(
        request({
          cause: "initial-display",
          anchor: "changed",
          positioningFinished: false,
        }),
      ),
    ).toEqual({ qualifies: false, reason: "positioning" });
  });

  it("does not qualify the initial display of a restored position", () => {
    expect(
      readerAdvancement(request({ cause: "initial-display", anchor: "valid" })),
    ).toEqual({ qualifies: false, reason: "restored-position" });
  });

  it("does not qualify the restoration itself", () => {
    expect(
      readerAdvancement(request({ cause: "restoration", anchor: "valid" })),
    ).toEqual({ qualifies: false, reason: "restored-position" });
  });

  it("does not qualify the programmatic positioning", () => {
    expect(
      readerAdvancement(
        request({ cause: "fallback-positioning", anchor: "changed" }),
      ),
    ).toEqual({ qualifies: false, reason: "positioning" });
  });

  it("does not qualify a layout, mode or preference change", () => {
    expect(
      readerAdvancement(request({ cause: "layout-change", anchor: "valid" })),
    ).toEqual({ qualifies: false, reason: "layout-change" });
  });

  it.each(["hidden", "failed", "speculative", "denied"] as const)(
    "does not qualify %s content",
    (state) => {
      expect(readerAdvancement(request({ state }))).toEqual({
        qualifies: false,
        reason: "not-displayed",
      });
    },
  );

  it("qualifies a deliberate movement even with an acknowledged position", () => {
    expect(
      readerAdvancement(
        request({ cause: "deliberate-movement", anchor: "valid" }),
      ),
    ).toEqual({ qualifies: true, reason: "reading-observation" });
  });

  it("does not qualify a deliberate movement whose target never displayed", () => {
    expect(
      readerAdvancement(
        request({ cause: "deliberate-movement", state: "failed" }),
      ),
    ).toEqual({ qualifies: false, reason: "not-displayed" });
  });
});

describe("acknowledged content-relative equality", () => {
  const base = {
    state: "saved",
    chapterId: "22222222-2222-4222-8222-222222222222",
    workSlug: "example-work",
    version: 1,
    lastCommandId: "55555555-5555-4555-8555-555555555555",
    percentage: 50,
    completedAt: null,
    updatedAt: "2026-11-04T10:00:00.000Z",
    anchorStatus: "valid",
  } as const;
  it.each(["exact", "asset", "percentage", "changed"] as const)(
    "compares the illustrated %s state",
    (change) => {
      const locator = {
        kind: "illustrated" as const,
        pageId: "33333333-3333-4333-8333-333333333333",
        assetId: "44444444-4444-4444-8444-444444444444",
        offset: 0.5,
      };
      const acknowledged: ReaderProgressSaved = {
        ...base,
        locator,
        anchorStatus: change === "changed" ? "changed" : "valid",
      };
      const movement: ReaderMovement = {
        position: {
          ...locator,
          assetId:
            change === "asset"
              ? "66666666-6666-4666-8666-666666666666"
              : locator.assetId,
        },
        readingEdge: {
          kind: "illustrated",
          pageId: locator.pageId,
          assetId: locator.assetId,
          fraction: 0.5,
        },
        percentage: change === "percentage" ? 40 : 50,
      };
      expect(sameAcknowledgedPosition(acknowledged, movement)).toBe(
        change === "exact",
      );
    },
  );
  it.each([
    "exact",
    "document",
    "block",
    "index",
    "percentage",
    "changed",
  ] as const)("compares the text %s state", (change) => {
    const locator = {
      kind: "text" as const,
      documentDigest: "a".repeat(64),
      blockDigest: "b".repeat(64),
      blockIndex: 1,
      offset: 0.5,
    };
    const acknowledged: ReaderProgressSaved = {
      ...base,
      locator,
      anchorStatus: change === "changed" ? "changed" : "valid",
    };
    const movement: ReaderMovement = {
      position: {
        ...locator,
        documentDigest:
          change === "document" ? "c".repeat(64) : locator.documentDigest,
        blockDigest: change === "block" ? "d".repeat(64) : locator.blockDigest,
        blockIndex: change === "index" ? 2 : 1,
      },
      readingEdge: { kind: "text", blockIndex: 1, fraction: 0.5 },
      percentage: change === "percentage" ? 40 : 50,
    };
    expect(sameAcknowledgedPosition(acknowledged, movement)).toBe(
      change === "exact",
    );
  });
});
