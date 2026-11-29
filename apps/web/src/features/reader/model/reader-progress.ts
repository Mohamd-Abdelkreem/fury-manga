import type { ReaderSaveOutcome } from "@fury/contracts";
import type { ReaderErrorCode } from "./reader.errors";
import type {
  ReaderLocator,
  ReaderProgress,
  ReaderReadingEdge,
  ReaderSaveBody,
} from "@fury/contracts";

import {
  illustratedReadingEdge,
  type IllustratedPageOrder,
  type IllustratedReadingEdge,
  type IllustratedVisiblePage,
  type TextBlockDescriptor,
  type TextPosition,
} from "./reader-position";

/**
 * How the current content came to be displayed.
 *
 * A deliberate movement is the reader moving to a page or scrolling the content.
 * The other causes are the work of the reader itself: the restoration of a saved
 * position, the positioning that follows a changed anchor, and a change of the
 * layout, the mode or a preference.
 */
export type ReaderDisplayCause =
  | "deliberate-movement"
  | "initial-display"
  | "restoration"
  | "fallback-positioning"
  | "layout-change";

/**
 * The state of the content that was displayed.
 */
export type ReaderDisplayState =
  "displayed" | "hidden" | "failed" | "speculative" | "denied";

/**
 * The state of the acknowledged position of the current Chapter.
 */
export type ReaderAnchorState = "valid" | "changed" | "none";

export type ReaderAdvancementReason =
  | "reading-observation"
  | "restored-position"
  | "positioning"
  | "layout-change"
  | "not-displayed";

export type ReaderAdvancement = Readonly<{
  /** Whether this display is an observation of new reading. */
  qualifies: boolean;
  reason: ReaderAdvancementReason;
}>;

export type ReaderAdvancementRequest = Readonly<{
  cause: ReaderDisplayCause;
  state: ReaderDisplayState;
  /** Whether the programmatic positioning has finished. */
  positioningFinished: boolean;
  anchor: ReaderAnchorState;
}>;

/**
 * Whether a display of the current content is an observation of new reading.
 *
 * With a valid acknowledged position, the automatic restoration and its initial
 * display cause no new save and no change of the Work resume; only a subsequent
 * deliberate reading movement can produce a new position save.
 *
 * With no valid acknowledged position — including an invalid saved anchor — the
 * first useful foreground display qualifies as new reading once the positioning
 * has finished. It needs no further gesture, dwell timer or control.
 *
 * Hidden, failed, speculative, denied and not-yet-displayed content never
 * qualifies, and the programmatic positioning itself never advances the reading.
 */
export const readerAdvancement = (
  request: ReaderAdvancementRequest,
): ReaderAdvancement => {
  if (request.state !== "displayed")
    return { qualifies: false, reason: "not-displayed" };
  if (request.cause === "restoration")
    return { qualifies: false, reason: "restored-position" };
  if (request.cause === "fallback-positioning")
    return { qualifies: false, reason: "positioning" };
  if (request.cause === "layout-change")
    return { qualifies: false, reason: "layout-change" };
  if (request.cause === "initial-display") {
    if (!request.positioningFinished)
      return { qualifies: false, reason: "positioning" };
    if (request.anchor === "valid")
      return { qualifies: false, reason: "restored-position" };
  }
  return { qualifies: true, reason: "reading-observation" };
};

/**
 * The approximate progress of an illustrated Chapter.
 *
 * Every ordered page owns an equal share of the Chapter, and the reached fraction
 * inside the trailing visible reading edge is added to that share. The result is a
 * bounded measurement of the reading, not proof that the preceding pages were
 * read.
 */
export const illustratedPercentage = (
  pageCount: number,
  pageIndex: number,
  fraction: number,
): number => {
  if (pageCount <= 0) return 0;
  const index = Math.min(Math.max(0, pageIndex), pageCount - 1);
  const bounded = Math.min(
    1,
    Math.max(0, Number.isFinite(fraction) ? fraction : 0),
  );
  return Math.min(100, Math.max(0, ((index + bounded) / pageCount) * 100));
};

/**
 * The progress of an illustrated Chapter and the reading edge it was derived from.
 *
 * The edge is the trailing visible reading edge, so the percentage and the edge
 * always agree, and the server can check the submitted percentage against the
 * reached page.
 */
export const illustratedProgress = (
  pages: readonly IllustratedPageOrder[],
  visible: readonly IllustratedVisiblePage[],
): Readonly<{
  percentage: number;
  edge: IllustratedReadingEdge | null;
}> => {
  const edge = illustratedReadingEdge(pages, visible);
  if (edge === null) return { percentage: 0, edge: null };
  const index = pages.findIndex(
    (page) => page.pageId === edge.pageId && page.assetId === edge.assetId,
  );
  if (index < 0) return { percentage: 0, edge: null };
  return {
    percentage: illustratedPercentage(pages.length, index, edge.fraction),
    edge,
  };
};

export type ReaderMovement = Readonly<{
  position: ReaderLocator;
  readingEdge: ReaderReadingEdge;
  percentage: number;
}>;

export const movementKey = (movement: ReaderMovement): string =>
  JSON.stringify([
    movement.position,
    movement.readingEdge,
    movement.percentage,
  ]);

export const sameAcknowledgedPosition = (
  acknowledged: ReaderProgress | null,
  movement: ReaderMovement,
): boolean => {
  if (acknowledged?.state !== "saved" || acknowledged.anchorStatus !== "valid")
    return false;
  const saved = acknowledged.locator;
  const current = movement.position;
  if (
    saved.kind !== current.kind ||
    acknowledged.percentage !== movement.percentage
  )
    return false;
  if (saved.kind === "illustrated" && current.kind === "illustrated") {
    return (
      saved.pageId === current.pageId &&
      saved.assetId === current.assetId &&
      (saved.anchorOffset !== undefined || current.anchorOffset !== undefined
        ? saved.anchorOffset === current.anchorOffset
        : saved.offset === current.offset)
    );
  }
  if (saved.kind === "text" && current.kind === "text") {
    return (
      saved.documentDigest === current.documentDigest &&
      saved.blockDigest === current.blockDigest &&
      saved.blockIndex === current.blockIndex &&
      (saved.anchorOffset !== undefined || current.anchorOffset !== undefined
        ? saved.anchorOffset === current.anchorOffset
        : saved.offset === current.offset)
    );
  }
  return false;
};

export const readerSaveCommand = (
  input: Readonly<{
    movement: ReaderMovement;
    commandId: string;
    contentToken: string;
    acknowledged: ReaderProgress;
  }>,
): ReaderSaveBody =>
  Object.freeze({
    commandId: input.commandId,
    expectedVersion:
      input.acknowledged.state === "saved" ? input.acknowledged.version : 0,
    contentToken: input.contentToken,
    position: Object.freeze({ ...input.movement.position }),
    readingEdge: Object.freeze({ ...input.movement.readingEdge }),
    approximatePercentage: input.movement.percentage,
  });

export const textMovement = (
  documentDigest: string,
  blocks: readonly TextBlockDescriptor[],
  position: TextPosition,
): ReaderMovement | null => {
  const leading = blocks.find(
    (block) => block.index === position.leadingBlockIndex,
  );
  const edge = blocks.find((block) => block.index === position.edgeBlockIndex);
  if (leading === undefined || edge === undefined) return null;
  return {
    position: {
      kind: "text",
      documentDigest,
      blockIndex: leading.index,
      blockDigest: leading.digest,
      offset: position.leadingFraction,
      ...(position.anchorOffset === undefined
        ? {}
        : { anchorOffset: position.anchorOffset }),
    },
    readingEdge: {
      kind: "text",
      blockIndex: edge.index,
      fraction: position.edgeFraction,
    },
    percentage: position.percentage,
  };
};

export type ReaderSavePhase =
  "idle" | "coalescing" | "saving" | "uncertain" | "conflict" | "failed";
export type ReaderProgressState = Readonly<{
  phase: ReaderSavePhase;
  outcome: ReaderSaveOutcome | null;
  issue?: Readonly<{ code: ReaderErrorCode; retryAfterSeconds: number | null }>;
  checked?: boolean;
}>;
