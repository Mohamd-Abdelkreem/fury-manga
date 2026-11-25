import { describe, expect, it } from "vitest";

import {
  illustratedLeadingLocation,
  illustratedReadingEdge,
  reachedPageFraction,
  resolveIllustratedAnchor,
  resolveTextAnchor,
  restoredLocation,
  textLeadingLocation,
  textPosition,
  type IllustratedPageOrder,
  type IllustratedVisiblePage,
  type TextBlockDescriptor,
  restoredScrollOffset,
} from "./reader-position";

const pages: readonly IllustratedPageOrder[] = [
  { pageId: "page-1", assetId: "asset-1" },
  { pageId: "page-2", assetId: "asset-2" },
  { pageId: "page-3", assetId: "asset-3" },
];

const displayed = (
  pageIndex: number,
  fraction: number,
): IllustratedVisiblePage => ({
  pageIndex,
  state: "displayed",
  fraction,
});

describe("illustrated anchor restoration", () => {
  it("restores a still-bound page at its recomputed current order", () => {
    const anchor = resolveIllustratedAnchor(pages, {
      kind: "illustrated",
      pageId: "page-3",
      assetId: "asset-3",
      offset: 0.4,
    });

    expect(anchor).toEqual({ status: "valid", pageIndex: 2, offset: 0.4 });
  });

  it("reports a changed anchor when the page is gone", () => {
    const anchor = resolveIllustratedAnchor(pages, {
      kind: "illustrated",
      pageId: "page-9",
      assetId: "asset-9",
      offset: 0.4,
    });

    expect(anchor).toEqual({ status: "changed", pageIndex: 0, offset: 0 });
  });

  it("reports a changed anchor when the page is bound to another asset", () => {
    const anchor = resolveIllustratedAnchor(pages, {
      kind: "illustrated",
      pageId: "page-2",
      assetId: "asset-9",
      offset: 0.4,
    });

    expect(anchor.status).toBe("changed");
    expect(anchor.pageIndex).toBe(0);
  });

  it("starts the Chapter at its beginning without a saved position", () => {
    expect(resolveIllustratedAnchor(pages, null)).toEqual({
      status: "changed",
      pageIndex: 0,
      offset: 0,
    });
  });
});

describe("illustrated reached fraction", () => {
  it("reaches a page that fits inside the reading area completely", () => {
    expect(
      reachedPageFraction({ top: 100, height: 200 }, { top: 0, height: 800 }),
    ).toBe(1);
  });

  it("reaches a tall page only as far as the reading area shows it", () => {
    expect(
      reachedPageFraction({ top: 100, height: 2000 }, { top: 0, height: 800 }),
    ).toBeCloseTo(0.35, 5);
  });

  it("reaches nothing of a page that the reading area has not reached", () => {
    expect(
      reachedPageFraction({ top: 2000, height: 400 }, { top: 0, height: 800 }),
    ).toBe(0);
  });

  it("reaches a page that was scrolled past completely", () => {
    expect(
      reachedPageFraction({ top: -400, height: 200 }, { top: 0, height: 800 }),
    ).toBe(1);
  });

  it("reports nothing for a page without a height", () => {
    expect(
      reachedPageFraction({ top: 100, height: 0 }, { top: 0, height: 800 }),
    ).toBe(0);
  });
});

describe("illustrated leading location", () => {
  it("names the useful page and the place inside it", () => {
    const location = illustratedLeadingLocation(
      pages,
      [displayed(0, 1), displayed(1, 0.25)],
      1,
    );

    expect(location).toEqual({
      kind: "illustrated",
      pageId: "page-2",
      assetId: "asset-2",
      offset: 0.25,
    });
  });

  it("has no useful location while the useful page is hidden", () => {
    const location = illustratedLeadingLocation(
      pages,
      [{ pageIndex: 1, state: "hidden", fraction: 0.5 }],
      1,
    );

    expect(location).toBeNull();
  });

  it("has no useful location while the useful page failed", () => {
    const location = illustratedLeadingLocation(
      pages,
      [{ pageIndex: 1, state: "failed", fraction: 0 }],
      1,
    );

    expect(location).toBeNull();
  });

  it("has no useful location for a page outside the Chapter", () => {
    expect(illustratedLeadingLocation(pages, [displayed(0, 1)], 9)).toBeNull();
  });
});

describe("illustrated reading edge", () => {
  it("names the furthest displayed page and the fraction it reached", () => {
    const edge = illustratedReadingEdge(pages, [
      displayed(0, 1),
      displayed(1, 0.5),
      displayed(2, 0.25),
    ]);

    expect(edge).toEqual({
      kind: "illustrated",
      pageId: "page-3",
      assetId: "asset-3",
      fraction: 0.25,
    });
  });

  it("ignores a failed target beyond the displayed pages", () => {
    const edge = illustratedReadingEdge(pages, [
      displayed(0, 1),
      { pageIndex: 1, state: "failed", fraction: 0 },
    ]);

    expect(edge?.pageId).toBe("page-1");
  });

  it("ignores a hidden target beyond the displayed pages", () => {
    const edge = illustratedReadingEdge(pages, [
      displayed(0, 1),
      { pageIndex: 2, state: "hidden", fraction: 0.9 },
    ]);

    expect(edge?.pageId).toBe("page-1");
  });

  it("has no reading edge without a displayed page", () => {
    expect(
      illustratedReadingEdge(pages, [
        { pageIndex: 0, state: "hidden", fraction: 0 },
      ]),
    ).toBeNull();
  });
});

describe("the restored location of a Chapter", () => {
  const pages = [
    { pageId: "page-1", assetId: "asset-1" },
    { pageId: "page-2", assetId: "asset-2" },
  ];

  it("restores the page of a valid acknowledged position", () => {
    expect(
      restoredLocation(
        pages,
        {
          kind: "illustrated",
          pageId: "page-2",
          assetId: "asset-2",
          offset: 0.5,
        },
        "valid",
      ),
    ).toBe(1);
  });

  it("requires the exact text resolver rather than trusting an old block index", () => {
    expect(
      restoredLocation(
        pages,
        { kind: "text", blockIndex: 2, offset: 0.25 },
        "valid",
      ),
    ).toBeNull();
  });

  it("restores nothing for a changed anchor", () => {
    expect(
      restoredLocation(
        pages,
        {
          kind: "illustrated",
          pageId: "page-2",
          assetId: "asset-2",
          offset: 0.5,
        },
        "changed",
      ),
    ).toBeNull();
  });

  it("restores nothing without an acknowledged position", () => {
    expect(restoredLocation(pages, null, null)).toBeNull();
  });

  it.each([
    { pageId: "page-9", assetId: "asset-9" },
    { pageId: "page-2", assetId: "replaced-asset" },
  ])(
    "does not restore a missing or replaced page binding $pageId/$assetId",
    (binding) => {
      expect(
        restoredLocation(
          pages,
          { kind: "illustrated", ...binding, offset: 0.5 },
          "valid",
        ),
      ).toBeNull();
    },
  );
});

describe("text anchor restoration", () => {
  const blocks: readonly TextBlockDescriptor[] = [
    { index: 0, digest: "a".repeat(64) },
    { index: 1, digest: "b".repeat(64) },
  ];

  it("restores a block of the unchanged document", () => {
    const anchor = resolveTextAnchor("d".repeat(64), blocks, {
      kind: "text",
      documentDigest: "d".repeat(64),
      blockIndex: 1,
      blockDigest: "b".repeat(64),
      offset: 0.5,
    });

    expect(anchor).toEqual({ status: "valid", blockIndex: 1, offset: 0.5 });
  });

  it("reports a changed anchor when the block of the unchanged document moved", () => {
    const anchor = resolveTextAnchor("d".repeat(64), blocks, {
      kind: "text",
      documentDigest: "d".repeat(64),
      blockIndex: 0,
      blockDigest: "b".repeat(64),
      offset: 0.5,
    });

    expect(anchor).toEqual({ status: "changed", blockIndex: 0, offset: 0 });
  });

  it("restores a unique block that survived an edit of the document", () => {
    const anchor = resolveTextAnchor("e".repeat(64), blocks, {
      kind: "text",
      documentDigest: "d".repeat(64),
      blockIndex: 0,
      blockDigest: "b".repeat(64),
      offset: 0.25,
    });

    expect(anchor).toEqual({ status: "valid", blockIndex: 1, offset: 0.25 });
  });

  it("reports a changed anchor when the identity of the block is ambiguous", () => {
    const ambiguous: readonly TextBlockDescriptor[] = [
      { index: 0, digest: "b".repeat(64) },
      { index: 1, digest: "b".repeat(64) },
    ];
    const anchor = resolveTextAnchor("e".repeat(64), ambiguous, {
      kind: "text",
      documentDigest: "d".repeat(64),
      blockIndex: 0,
      blockDigest: "b".repeat(64),
      offset: 0.25,
    });

    expect(anchor).toEqual({ status: "changed", blockIndex: 0, offset: 0 });
  });

  it("starts the Chapter at its beginning without a saved position", () => {
    expect(resolveTextAnchor("d".repeat(64), blocks, null)).toEqual({
      status: "changed",
      blockIndex: 0,
      offset: 0,
    });
  });
});

describe("text position", () => {
  it("names the leading block and the reached edge", () => {
    const position = textPosition(
      [
        { index: 0, fraction: 1 },
        { index: 1, fraction: 0.5 },
      ],
      0.4,
    );

    expect(position).toEqual({
      leadingBlockIndex: 0,
      leadingFraction: 1,
      edgeBlockIndex: 1,
      edgeFraction: 0.5,
      percentage: 40,
    });
  });

  it("reports no position without a reached block", () => {
    expect(textPosition([{ index: 0, fraction: 0 }], 0)).toEqual({
      leadingBlockIndex: 0,
      leadingFraction: 0,
      edgeBlockIndex: 0,
      edgeFraction: 0,
      percentage: 0,
    });
  });

  it("bounds the measurement of the content area", () => {
    expect(textPosition([{ index: 0, fraction: 1 }], 4).percentage).toBe(100);
    expect(textPosition([{ index: 0, fraction: 1 }], -1).percentage).toBe(0);
  });

  it("names the leading useful location of the content", () => {
    const blocks: readonly TextBlockDescriptor[] = [
      { index: 0, digest: "a".repeat(64) },
      { index: 1, digest: "b".repeat(64) },
    ];
    const location = textLeadingLocation(
      "d".repeat(64),
      blocks,
      textPosition([{ index: 1, fraction: 0.5 }], 0.5),
    );

    expect(location).toEqual({
      kind: "text",
      documentDigest: "d".repeat(64),
      blockIndex: 1,
      blockDigest: "b".repeat(64),
      offset: 0,
    });
  });
});

describe("the scroll offset of a restored place", () => {
  it("puts the bottom of the viewport at the acknowledged reached place", () => {
    expect(
      restoredScrollOffset({
        top: 1000,
        height: 1350,
        offset: 0.8,
        viewportHeight: 720,
      }),
    ).toBe(1360);
  });

  it("keeps the restored element the leading visible one", () => {
    // A reached place that the viewport cannot hold is reached from the top of
    // the element, so the element stays the leading visible one.
    expect(
      restoredScrollOffset({
        top: 1000,
        height: 1350,
        offset: 0.5,
        viewportHeight: 720,
      }),
    ).toBe(1000);
    expect(
      restoredScrollOffset({
        top: 1000,
        height: 40,
        offset: 1,
        viewportHeight: 720,
      }),
    ).toBe(1000);
  });

  it("bounds the reached place and the scroll offset", () => {
    expect(
      restoredScrollOffset({
        top: 1000,
        height: 1350,
        offset: 4,
        viewportHeight: 720,
      }),
    ).toBe(1630);
    expect(
      restoredScrollOffset({
        top: 0,
        height: 100,
        offset: 0,
        viewportHeight: 720,
      }),
    ).toBe(0);
    expect(
      restoredScrollOffset({
        top: -400,
        height: 100,
        offset: 0.5,
        viewportHeight: 720,
      }),
    ).toBe(0);
  });
});
