const boundedFraction = (value: number): number =>
  Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));

/**
 * The illustrated rules of one Chapter.
 *
 * The rules here are transport-independent and account-independent: they work on
 * the ordered pages of a Chapter and on the geometry the browser measured, so the
 * reader, the resume and the save share one understanding of a Chapter.
 */

/**
 * One ordered page of an illustrated Chapter.
 *
 * The order is the current order of the Chapter, so a saved index is never
 * trusted: the current order of a still-bound page is recomputed instead.
 */
export type IllustratedPageOrder = Readonly<{
  pageId: string;
  assetId: string;
}>;

/**
 * The saved illustrated locator of one Chapter. It carries no page index, because
 * the current order of the page is recomputed from the current content.
 */
export type IllustratedLocator = Readonly<{
  kind: "illustrated";
  pageId: string;
  assetId: string;
  offset: number;
  anchorOffset?: number | undefined;
}>;

/**
 * The restored anchor of a Chapter against its current content.
 */
export type IllustratedAnchor = Readonly<{
  status: "valid" | "changed";
  /** The current order of the restored page. Zero when the anchor changed. */
  pageIndex: number;
  /** The relative offset inside the restored page. */
  offset: number;
}>;

/**
 * One page of the current view and the state the reader saw it in.
 */
export type IllustratedVisiblePage = Readonly<{
  pageIndex: number;
  state: "displayed" | "hidden" | "failed";
  /** The fraction of the page the reading area reached, from 0 to 1. */
  fraction: number;
  anchorOffset?: number;
}>;

/**
 * The trailing reached content of an illustrated Chapter.
 */
export type IllustratedReadingEdge = Readonly<{
  kind: "illustrated";
  pageId: string;
  assetId: string;
  fraction: number;
}>;

/**
 * One canonical block of a text Chapter with the digest the server issued.
 *
 * The digest is the server value a location is verified against, so the browser
 * never computes or guesses it.
 */
export type TextBlockDescriptor = Readonly<{
  index: number;
  digest: string;
}>;

/**
 * The saved locator of one Chapter.
 *
 * The illustrated variant names the page and its asset, the text variant names the
 * canonical block. Only the place inside the Chapter is saved, never the content.
 */
export type ReaderLocator = Readonly<{
  kind: "illustrated" | "text";
  pageId?: string;
  assetId?: string;
  blockIndex?: number;
  offset: number;
}>;

/**
 * The saved text locator of one Chapter.
 */
export type TextLocator = Readonly<{
  kind: "text";
  documentDigest: string;
  blockIndex: number;
  blockDigest: string;
  offset: number;
  anchorOffset?: number | undefined;
}>;

/**
 * The restored anchor of a text Chapter against its current canonical document.
 */
export type TextAnchor = Readonly<{
  status: "valid" | "changed";
  /** The current index of the restored block. Zero when the anchor changed. */
  blockIndex: number;
  /** The relative offset inside the restored block. */
  offset: number;
}>;

/**
 * One block of the canonical content region and the part of it the reading area
 * has reached.
 */
export type TextVisibleBlock = Readonly<{
  index: number;
  /** The fraction of the block the reading area has reached, from 0 to 1. */
  fraction: number;
  anchorOffset?: number;
}>;

/**
 * The position of the reader inside the canonical content region.
 */
export type TextPosition = Readonly<{
  /** The first useful block of the content region. */
  leadingBlockIndex: number;
  /** The legacy reached fraction inside the leading block. */
  leadingFraction: number;
  /** The position of the viewport top within the leading block. */
  anchorOffset?: number;
  /** The furthest block the reading area has reached. */
  edgeBlockIndex: number;
  /** The reached fraction inside the furthest block. */
  edgeFraction: number;
  /** The bounded measurement of the canonical content area. */
  percentage: number;
}>;

/**
 * Verify a saved text locator against the current canonical document.
 *
 * For the unchanged document the index and the digest must both match. After an
 * edit the block is restored only when exactly one block still carries the same
 * digest; an ambiguous match or none at all is a changed anchor, so the same
 * readable Chapter starts at its beginning instead of a guessed replacement.
 */
export const resolveTextAnchor = (
  documentDigest: string,
  blocks: readonly TextBlockDescriptor[],
  locator: TextLocator | null,
): TextAnchor => {
  if (locator === null) return { status: "changed", blockIndex: 0, offset: 0 };
  if (locator.documentDigest !== documentDigest) {
    const matches = blocks.filter(
      (block) => block.digest === locator.blockDigest,
    );
    const only = matches.length === 1 ? matches[0] : undefined;
    if (only === undefined)
      return { status: "changed", blockIndex: 0, offset: 0 };
    return {
      status: "valid",
      blockIndex: only.index,
      offset: boundedFraction(locator.offset),
    };
  }
  const block = blocks.find((item) => item.index === locator.blockIndex);
  if (block === undefined || block.digest !== locator.blockDigest)
    return { status: "changed", blockIndex: 0, offset: 0 };
  return {
    status: "valid",
    blockIndex: block.index,
    offset: boundedFraction(locator.offset),
  };
};

/**
 * The position of the reader inside the canonical content region.
 *
 * The leading block is the first useful block of the region, and the edge is the
 * furthest block the reading area has reached. The percentage is the bounded
 * measurement of the canonical content area, so the navigation chrome, the footer
 * and the discussion never contribute to it.
 */
/**
 * The place the reader returns to inside one Chapter.
 *
 * A valid acknowledged position restores the Chapter it belongs to. A changed
 * anchor, an anchor of another Chapter and a Chapter without a saved position
 * restore nothing, so the same readable Chapter starts at its beginning.
 */
export const restoredLocation = (
  pages: readonly IllustratedPageOrder[],
  locator: ReaderLocator | null,
  anchorStatus: "valid" | "changed" | null,
): number | null => {
  if (locator === null || anchorStatus !== "valid") return null;
  if (locator.kind !== "illustrated") return null;
  const anchor = resolveIllustratedAnchor(pages, {
    kind: "illustrated",
    pageId: locator.pageId ?? "",
    assetId: locator.assetId ?? "",
    offset: locator.offset,
  });
  return anchor.status === "valid" ? anchor.pageIndex : null;
};

/**
 * The scroll offset that returns the reader to an acknowledged relative place.
 *
 * New positions locate the top of the viewport within the element. For an
 * existing record, retain its viewport-bottom interpretation.
 */
export const restoredScrollOffset = (
  options: Readonly<{
    /** The absolute top of the restored element. */
    top: number;
    /** The height of the restored element. */
    height: number;
    /** The acknowledged reached fraction inside the restored element. */
    offset: number;
    anchorOffset?: number | null;
    /** The height of the viewport. */
    viewportHeight: number;
  }>,
): number => {
  const reached = boundedFraction(options.offset);
  const height = Math.max(0, options.height);
  if (options.anchorOffset != null)
    return Math.max(
      0,
      options.top + boundedFraction(options.anchorOffset) * height,
    );
  const target = options.top + reached * height - options.viewportHeight;
  return Math.max(0, options.top, target);
};

export const textPosition = (
  visible: readonly TextVisibleBlock[],
  contentFraction: number,
): TextPosition => {
  const reached = [...visible]
    .filter((block) => block.fraction > 0)
    .toSorted((left, right) => left.index - right.index);
  const leading = reached[0];
  const edge = reached.at(-1);
  if (leading === undefined || edge === undefined)
    return {
      leadingBlockIndex: 0,
      leadingFraction: 0,
      edgeBlockIndex: 0,
      edgeFraction: 0,
      percentage: 0,
    };
  return {
    leadingBlockIndex: leading.index,
    leadingFraction: boundedFraction(leading.fraction),
    ...(leading.anchorOffset === undefined
      ? {}
      : { anchorOffset: leading.anchorOffset }),
    edgeBlockIndex: edge.index,
    edgeFraction: boundedFraction(edge.fraction),
    percentage: Math.min(100, Math.max(0, contentFraction * 100)),
  };
};

/**
 * The leading useful location of the text content region.
 *
 * It is the block the reader is on and the relative place inside it, so a resume
 * returns to the useful content instead of to the end of what was visible.
 */
export const textLeadingLocation = (
  documentDigest: string,
  blocks: readonly TextBlockDescriptor[],
  position: TextPosition,
): TextLocator | null => {
  const block = blocks.find(
    (item) => item.index === position.leadingBlockIndex,
  );
  if (block === undefined) return null;
  return {
    kind: "text",
    documentDigest,
    blockIndex: block.index,
    blockDigest: block.digest,
    offset: 0,
  };
};

/**
 * Verify a saved illustrated locator against the current pages of the Chapter.
 *
 * The locator stays valid while its page is still active and still bound to the
 * same asset. A locator that no longer matches is a changed anchor, so the same
 * readable Chapter starts at its beginning instead of a guessed replacement.
 */
export const resolveIllustratedAnchor = (
  pages: readonly IllustratedPageOrder[],
  locator: IllustratedLocator | null,
): IllustratedAnchor => {
  if (locator === null) return { status: "changed", pageIndex: 0, offset: 0 };
  const index = pages.findIndex((page) => page.pageId === locator.pageId);
  const page = index === -1 ? undefined : pages[index];
  if (page === undefined || page.assetId !== locator.assetId)
    return { status: "changed", pageIndex: 0, offset: 0 };
  return {
    status: "valid",
    pageIndex: index,
    offset: boundedFraction(locator.offset),
  };
};

/**
 * The fraction of a page that the reading area has reached.
 *
 * A page that is shorter than the reading area is fully reached once the reading
 * area has shown it, and a taller page is reached only as far as the reading area
 * shows it, so the trailing edge of the reading follows the visible part of that
 * page in both modes.
 */
export const reachedPageFraction = (
  page: Readonly<{ top: number; height: number }>,
  area: Readonly<{ top: number; height: number }>,
): number => {
  if (page.height <= 0 || area.height <= 0) return 0;
  const reachedBottom = Math.min(
    page.top + page.height,
    area.top + area.height,
  );
  return boundedFraction((reachedBottom - page.top) / page.height);
};

/**
 * The leading useful location of the current view.
 *
 * It is the page the reader is on and the relative place inside it, so a resume
 * returns to the useful content instead of to the end of what was visible.
 *
 * Content that is hidden or failed is not a useful location, so it never produces
 * one.
 */
export const illustratedLeadingLocation = (
  pages: readonly IllustratedPageOrder[],
  visible: readonly IllustratedVisiblePage[],
  usefulPageIndex: number,
): IllustratedLocator | null => {
  const page = pages[usefulPageIndex];
  const view = visible.find((entry) => entry.pageIndex === usefulPageIndex);
  if (page === undefined || view === undefined || view.state !== "displayed")
    return null;
  return {
    kind: "illustrated",
    pageId: page.pageId,
    assetId: page.assetId,
    offset: boundedFraction(view.fraction),
    ...(view.anchorOffset === undefined
      ? {}
      : { anchorOffset: view.anchorOffset }),
  };
};

/**
 * The trailing visible reading edge of the current view.
 *
 * It is the furthest displayed page and the fraction of it the reading area
 * reached. Content that is hidden or failed contributes nothing, so a skipped or
 * failed target never advances the reading.
 */
export const illustratedReadingEdge = (
  pages: readonly IllustratedPageOrder[],
  visible: readonly IllustratedVisiblePage[],
): IllustratedReadingEdge | null => {
  const reached = visible
    .filter((entry) => entry.state === "displayed")
    .toSorted((left, right) => left.pageIndex - right.pageIndex)
    .at(-1);
  if (reached === undefined) return null;
  const page = pages[reached.pageIndex];
  if (page === undefined) return null;
  return {
    kind: "illustrated",
    pageId: page.pageId,
    assetId: page.assetId,
    fraction: boundedFraction(reached.fraction),
  };
};

/** The relative amount of an element already above the viewport. */
export const viewportAnchorOffset = (
  box: Pick<DOMRect, "top" | "height">,
): number => boundedFraction(-box.top / box.height);

/**
 * The reader lays its content out in document order. Start near the prior
 * position, then use a binary search after a large jump. Only read boxes
 * through the bottom of the viewport.
 */
export const visibleReaderChildren = (
  root: HTMLElement,
  count: number,
  viewportHeight: number,
  previousIndex: number,
): { index: number; element: HTMLElement; box: DOMRect }[] => {
  type Measurement = { index: number; element: HTMLElement; box: DOMRect };
  const measured = new Map<number, Measurement>();
  const at = (index: number): Measurement | undefined => {
    const known = measured.get(index);
    if (known !== undefined) return known;
    const element = root.children.item(index);
    if (!(element instanceof HTMLElement)) return undefined;
    const measurement = {
      index,
      element,
      box: element.getBoundingClientRect(),
    };
    measured.set(index, measurement);
    return measurement;
  };
  const endsAbove = (index: number) =>
    (at(index)?.box.bottom ?? -Infinity) <= 0;

  let first = Math.min(previousIndex, count - 1);
  if (first < 0) return [];
  if (endsAbove(first) || (first > 0 && !endsAbove(first - 1))) {
    let low = 0;
    let high = count;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if (endsAbove(middle)) low = middle + 1;
      else high = middle;
    }
    first = low;
  }

  const visible: Measurement[] = [];
  for (let index = first; index < count; index += 1) {
    const item = at(index);
    if (item === undefined || item.box.top >= viewportHeight) break;
    if (item.box.height > 0) visible.push(item);
  }
  return visible;
};
