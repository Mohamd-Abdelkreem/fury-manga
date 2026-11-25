import { createHash } from "node:crypto";

import {
  structuredTextDocumentSchema,
  type WorkType as ContractWorkType,
} from "@fury/contracts";
import { UserStatus, WorkType } from "@fury/database";

import type {
  ReaderAnchorStatus,
  ReaderLocatorRecord,
  ReaderReadingEdgeRecord,
  ReaderSaveCommand,
} from "./reader.types.js";

/**
 * The rolling window of the internal visit aggregate. It covers the previous
 * seven days, including the lower boundary and excluding future occurrences.
 */
export const READER_VISIT_WINDOW_MS = 7 * 24 * 60 * 60 * 1_000;

/**
 * The completion threshold of a Chapter. A Chapter completes when the canonical
 * percentage of an acknowledged position reaches it.
 */
export const READER_COMPLETION_THRESHOLD = 75;

/**
 * Whether the calling account may read protected content. The rule is one rule
 * for every reader read, so the account is judged the same way wherever it is
 * checked.
 */
export const isReaderAccountEligible = (
  owner: Readonly<{ status: UserStatus; emailVerifiedAt: Date | null }>,
): boolean =>
  owner.status === UserStatus.ACTIVE && owner.emailVerifiedAt !== null;

/**
 * The wire value of a canonical enum is the same string the database stores, so
 * one table serves the reader's projection.
 */
export const READER_WORK_TYPE_CONTRACT_VALUES = {
  [WorkType.MANGA]: "manga",
  [WorkType.MANHWA]: "manhwa",
  [WorkType.MANHUA]: "manhua",
  [WorkType.COMICS]: "comics",
  [WorkType.NOVEL]: "novel",
  [WorkType.TEXT_STORY]: "text-story",
} as const satisfies Record<WorkType, ContractWorkType>;

/**
 * One active illustrated page with the asset that is still serving it.
 */
export type ReaderIllustratedPageFact = Readonly<{
  pageId: string;
  assetId: string;
  sha256: string | null;
  width: number;
  height: number;
  byteLength: number;
}>;

/**
 * The canonical text of a Chapter: the shared contract's document, validated
 * once, together with the digests that identify it and its blocks.
 */
export type ReaderCanonicalText = Readonly<{
  document: ReturnType<typeof structuredTextDocumentSchema.parse>;
  documentDigest: string;
  blocks: readonly Readonly<{ index: number; digest: string }>[];
}>;

/**
 * The current content of a Chapter. The two variants are distinct because their
 * locations, digests and bounds differ.
 */
export type ReaderContentFacts =
  | Readonly<{
      kind: "illustrated";
      pages: readonly ReaderIllustratedPageFact[];
    }>
  | Readonly<{
      kind: "text";
      text: ReaderCanonicalText;
    }>;

/**
 * The canonical digest of a canonical representation. A digest is exactly 64
 * lowercase hexadecimal characters, so it is the shared digest shape.
 */
export const computeReaderDigest = (canonical: string): string =>
  createHash("sha256").update(canonical, "utf8").digest("hex");

/**
 * The canonical representation of a JSON value. The value is serialized in the
 * canonical shape's own key order, so the same content always produces the same
 * digest regardless of the order the storage happens to keep.
 */
const canonicalizeReaderJson = (value: unknown): string =>
  JSON.stringify(value ?? null);

/**
 * The canonical digest of the stored text document. The document digest is what
 * a stored text location is verified against.
 */
export const computeReaderDocumentDigest = (document: unknown): string =>
  computeReaderDigest(canonicalizeReaderJson(document));

/**
 * The canonical digest of one text block.
 */
export const computeReaderBlockDigest = (block: unknown): string =>
  computeReaderDigest(canonicalizeReaderJson(block));

/**
 * Reads the canonical text of a Chapter.
 *
 * The stored document is validated against the shared canonical document, so a
 * representation the reader does not understand — a quote, an embedded image or a
 * raw markup format — is rejected instead of being projected. The returned
 * digests are computed over the canonical shape, never over the stored bytes, so
 * they stay stable while unrelated content changes.
 */
export const readCanonicalText = (
  document: unknown,
): ReaderCanonicalText | null => {
  const parsed = structuredTextDocumentSchema.safeParse(document);
  if (!parsed.success) return null;
  const canonical = parsed.data;
  const blocks = canonical.blocks.map((block, index) => ({
    index,
    digest: computeReaderBlockDigest(block),
  }));
  return {
    document: canonical,
    documentDigest: computeReaderDocumentDigest(canonical),
    blocks,
  };
};

/**
 * Resolves the canonical block a stored text location identifies.
 *
 * The block is identified by its exact digest, so a block that survived an
 * editorial change is found at its current index, and a block whose content
 * appears more than once is ambiguous and therefore not resolved. No authoring
 * identity and no fuzzy match is used.
 */
export const resolveCanonicalTextBlock = (
  text: ReaderCanonicalText,
  blockDigest: string,
): number | null => {
  const matches = text.blocks.filter((block) => block.digest === blockDigest);
  if (matches.length !== 1) return null;
  const [match] = matches;
  return match?.index ?? null;
};

/**
 * The current content token of a Chapter. The token is the digest of the
 * canonical content, so a replaced page, a replaced asset, a reordered page set
 * or a changed text document produces a different token.
 */
export const computeReaderContentToken = (
  content: ReaderContentFacts,
): string => {
  if (content.kind === "illustrated") {
    const canonical = content.pages
      .map((page) => `${page.pageId}:${page.assetId}:${page.sha256 ?? ""}`)
      .join("\n");
    return computeReaderDigest(`illustrated\n${canonical}`);
  }
  return content.text.documentDigest;
};

/**
 * The anchor status of a stored position against the current content.
 *
 * An illustrated position stays valid while its page is still active and still
 * bound to the same asset. A text position stays valid while its block still
 * survives exactly once: the stored index decides the answer while the document
 * is unchanged, and the block's exact digest decides it once the document
 * changed, so a surviving block is found at its current index and an ambiguous
 * duplicate is never guessed.
 */
export const computeReaderAnchorStatus = (
  locator: ReaderLocatorRecord,
  content: ReaderContentFacts,
): ReaderAnchorStatus => {
  if (locator.kind === "illustrated") {
    if (content.kind !== "illustrated") return "changed";
    const page = content.pages.find(
      (candidate) => candidate.pageId === locator.pageId,
    );
    if (page === undefined) return "changed";
    return page.assetId === locator.assetId ? "valid" : "changed";
  }
  if (content.kind !== "text") return "changed";
  if (content.text.documentDigest === locator.documentDigest) {
    const block = content.text.blocks[locator.blockIndex];
    return block?.digest === locator.blockDigest ? "valid" : "changed";
  }
  const index = resolveCanonicalTextBlock(content.text, locator.blockDigest);
  return index === null ? "changed" : "valid";
};

/**
 * The canonical percentage of the reached content inside the current content.
 *
 * The percentage is computed from the current order of the reached content, so a
 * changed page order moves the percentage with it. A reached content that is not
 * part of the current content has no percentage, and the caller answers that
 * request with a content change rather than with a fabricated number.
 */
export const computeReaderPercentage = (
  readingEdge: ReaderReadingEdgeRecord,
  content: ReaderContentFacts,
): number | null => {
  if (readingEdge.kind === "illustrated") {
    if (content.kind !== "illustrated") return null;
    const index = content.pages.findIndex(
      (page) =>
        page.pageId === readingEdge.pageId &&
        page.assetId === readingEdge.assetId,
    );
    if (index < 0) return null;
    const total = content.pages.length;
    return total === 0 ? null : ((index + readingEdge.fraction) / total) * 100;
  }
  if (content.kind !== "text") return null;
  const blocks = content.text.blocks;
  if (blocks.length === 0) return null;
  if (readingEdge.blockIndex < 0 || readingEdge.blockIndex >= blocks.length) {
    return null;
  }
  return (
    ((readingEdge.blockIndex + readingEdge.fraction) / blocks.length) * 100
  );
};

/**
 * Whether a submitted position identifies current content. An illustrated
 * position must name an active page that is still bound to the submitted asset,
 * and a text position must name a block of the current canonical document.
 */
export const isReaderPositionCurrent = (
  position: ReaderLocatorRecord,
  content: ReaderContentFacts,
): boolean => {
  if (position.kind !== content.kind) return false;
  if (position.kind === "illustrated") {
    if (content.kind !== "illustrated") return false;
    return content.pages.some(
      (page) =>
        page.pageId === position.pageId && page.assetId === position.assetId,
    );
  }
  if (content.kind !== "text") return false;
  if (content.text.documentDigest !== position.documentDigest) return false;
  const block = content.text.blocks[position.blockIndex];
  return block !== undefined && block.digest === position.blockDigest;
};

/**
 * Whether a submitted reading edge identifies current content.
 */
export const isReaderReadingEdgeCurrent = (
  readingEdge: ReaderReadingEdgeRecord,
  content: ReaderContentFacts,
): boolean => {
  if (readingEdge.kind !== content.kind) return false;
  if (readingEdge.kind === "illustrated") {
    if (content.kind !== "illustrated") return false;
    return content.pages.some(
      (page) =>
        page.pageId === readingEdge.pageId &&
        page.assetId === readingEdge.assetId,
    );
  }
  if (content.kind !== "text") return false;
  return (
    readingEdge.blockIndex >= 0 &&
    readingEdge.blockIndex < content.text.blocks.length
  );
};

/**
 * Whether a submitted percentage agrees with the reached page.
 *
 * Each ordered page owns an equal share of the Chapter, so a percentage that
 * belongs to another page disagrees with the reading edge. A text percentage is
 * only a bounded estimate and is never proof of consumption, so it is not
 * compared with the canonical block order.
 */
export const isReaderPercentageConsistent = (
  percentage: number,
  readingEdge: ReaderReadingEdgeRecord,
  content: ReaderContentFacts,
): boolean => {
  if (readingEdge.kind !== "illustrated") return true;
  if (content.kind !== "illustrated") return false;
  const index = content.pages.findIndex(
    (page) =>
      page.pageId === readingEdge.pageId &&
      page.assetId === readingEdge.assetId,
  );
  const total = content.pages.length;
  if (index < 0 || total === 0) return false;
  const lower = (index / total) * 100;
  const upper = ((index + 1) / total) * 100;
  return percentage >= lower && percentage <= upper;
};

/**
 * The completion fact of a position. The threshold is compared against the
 * canonical percentage before any display rounding, and an existing completion is
 * retained, so rereading an earlier position never clears it.
 */
export const resolveReaderCompletion = (
  percentage: number,
  existingCompletedAt: Date | null,
  occurredAt: Date,
): Date | null => {
  if (existingCompletedAt !== null) return existingCompletedAt;
  return isReaderCompleted(percentage) ? occurredAt : null;
};

/**
 * The digest of an immutable validated command. The same command always produces
 * the same digest, so a retried command can be recognised and a reused identity
 * with a different input can be refused.
 */
export const computeReaderCommandHash = (command: ReaderSaveCommand): string =>
  computeReaderDigest(
    canonicalizeReaderJson({
      commandId: command.commandId,
      expectedVersion: command.expectedVersion,
      contentToken: command.contentToken,
      position: command.position,
      readingEdge: command.readingEdge,
      approximatePercentage: command.approximatePercentage,
    }),
  );

/**
 * Whether two locations describe the same content. The comparison uses the
 * canonical representation, so a stored position and a submitted one are judged
 * by what they mean rather than by how they are written.
 */
export const isSameReaderLocation = (left: unknown, right: unknown): boolean =>
  canonicalizeReaderJson(left) === canonicalizeReaderJson(right);

/**
 * Whether an acknowledged position completes its Chapter. The comparison uses the
 * canonical percentage before any display rounding.
 */
export const isReaderCompleted = (percentage: number): boolean =>
  percentage >= READER_COMPLETION_THRESHOLD;
