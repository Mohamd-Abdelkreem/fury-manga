import {
  readerLocatorSchema,
  type ReaderContent,
  type ReaderDescriptor,
  type ReaderLocator,
  type ReaderOpenData,
  type ReaderProgress,
  type ReaderResume,
  type ReaderSaveData,
  type ReaderSaveOutcome,
} from "@fury/contracts";

import { ReaderInvariantException } from "./reader.errors.js";
import type {
  ReaderChapterRow,
  ReaderNeighborChapter,
  ReaderPageRow,
  ReaderProgressRow,
  ReaderVisitRow,
  ReaderWorkRow,
} from "./reader.queries.js";
import {
  readCanonicalText,
  READER_WORK_TYPE_CONTRACT_VALUES,
  type ReaderContentFacts,
} from "./reader.rules.js";
import type { ReaderAnchorStatus } from "./reader.types.js";

/**
 * Reads the stored locator of a position. The stored locator is the persisted
 * JSON, so it is validated against the shared contract before it is projected.
 * A stored locator that no longer satisfies the contract is an internal fault.
 */
export const readStoredLocator = (locator: unknown): ReaderLocator => {
  const parsed = readerLocatorSchema.safeParse(locator);
  if (!parsed.success) {
    throw new ReaderInvariantException(
      "The stored reading locator does not satisfy the shared reader contract.",
    );
  }
  return parsed.data;
};

/**
 * Projects the stored position of one Chapter.
 *
 * A position with a changed anchor stays a saved position and keeps its
 * authoritative version, so a changed anchor never looks like an absent position.
 */
export const mapReaderProgress = (
  workSlug: string,
  progress: ReaderProgressRow | null,
  anchorStatus: ReaderAnchorStatus | null,
): ReaderProgress => {
  if (progress === null) {
    if (anchorStatus !== null) {
      throw new ReaderInvariantException(
        "An absent reading position cannot carry an anchor status.",
      );
    }
    return { state: "none" };
  }
  if (anchorStatus === null) {
    throw new ReaderInvariantException(
      "A stored reading position requires its anchor status.",
    );
  }
  return {
    state: "saved",
    chapterId: progress.chapterId,
    workSlug,
    version: progress.version,
    lastCommandId: progress.lastCommandId,
    locator: readStoredLocator(progress.locator),
    percentage: progress.percentage,
    completedAt: progress.completedAt?.toISOString() ?? null,
    updatedAt: progress.updatedAt.toISOString(),
    anchorStatus,
  };
};

/**
 * The acknowledgement of an accepted save command.
 */
export const mapReaderSaveData = (
  outcome: ReaderSaveOutcome,
  workSlug: string,
  progress: ReaderProgressRow,
  anchorStatus: ReaderAnchorStatus,
): ReaderSaveData => {
  const projected = mapReaderProgress(workSlug, progress, anchorStatus);
  if (projected.state !== "saved") {
    throw new ReaderInvariantException(
      "A stored reading position must project a saved position.",
    );
  }
  return { outcome, progress: projected };
};

/**
 * The acknowledgement of an accepted visit. It carries the visit identity and
 * the server occurrence time only, so it is not a reader activity total.
 */
export const mapReaderOpenData = (visit: ReaderVisitRow): ReaderOpenData => ({
  visitId: visit.visitId,
  occurredAt: visit.occurredAt.toISOString(),
});

export type ReaderResumeInput = Readonly<{
  progress: ReaderProgressRow | null;
  anchorStatus: ReaderAnchorStatus | null;
  eligibleChapter: Readonly<{
    workSlug: string;
    chapterNumber: number;
  }> | null;
}>;

/**
 * Projects the resume state.
 *
 * A retained position whose Chapter is no longer eligible yields the truthful
 * unavailable state, which carries no title, no locator, no content token and no
 * destination, so a withdrawn Chapter never produces a fabricated position.
 */
export const mapReaderResume = (input: ReaderResumeInput): ReaderResume => {
  const { progress, anchorStatus, eligibleChapter } = input;
  if (progress === null) {
    if (anchorStatus !== null || eligibleChapter !== null) {
      throw new ReaderInvariantException(
        "An absent reading position cannot carry a resume anchor.",
      );
    }
    return { state: "none" };
  }
  if (eligibleChapter === null) {
    return {
      state: "unavailable",
      historyPresent: true,
      completed: progress.completedAt !== null,
    };
  }
  if (anchorStatus === null) {
    throw new ReaderInvariantException(
      "An available reading position requires its anchor status.",
    );
  }
  return {
    state: "available",
    workSlug: eligibleChapter.workSlug,
    destination: {
      chapterId: progress.chapterId,
      chapterNumber: eligibleChapter.chapterNumber,
      locator:
        anchorStatus === "valid" ? readStoredLocator(progress.locator) : null,
    },
    anchorStatus,
    percentage: progress.percentage,
    completedAt: progress.completedAt?.toISOString() ?? null,
    version: progress.version,
  };
};

/**
 * Builds the current content facts of a Chapter from the loaded rows.
 *
 * The described page facts come from the asset that is still serving the page.
 * The database requires an available asset to carry complete dimensions and a
 * byte length, so a page without those facts is an internal fault rather than a
 * describable page. A text document that is not the shared canonical document
 * has no projection at all, and the caller decides the failure it returns.
 */
export const buildReaderContentFacts = (
  chapter: ReaderChapterRow,
  pages: readonly ReaderPageRow[],
): ReaderContentFacts | null => {
  if (chapter.contentType === "TEXT") {
    const text = readCanonicalText(chapter.textContent);
    return text === null ? null : { kind: "text", text };
  }
  return {
    kind: "illustrated",
    pages: pages.map((page) => {
      const asset = page.mediaReferences[0]?.asset;
      if (
        asset === undefined ||
        asset.width === null ||
        asset.height === null ||
        asset.byteLength === null
      ) {
        throw new ReaderInvariantException(
          "An eligible illustrated page requires its asset facts.",
        );
      }
      return {
        pageId: page.id,
        assetId: asset.id,
        sha256: asset.sha256,
        width: asset.width,
        height: asset.height,
        byteLength: asset.byteLength,
      };
    }),
  };
};

/**
 * Projects the current content of a Chapter.
 *
 * The text variant reuses the existing canonical structured document and adds
 * the server digests that a location is verified against, so the reader never
 * defines a second text format.
 */
export const mapReaderContent = (facts: ReaderContentFacts): ReaderContent => {
  if (facts.kind === "illustrated") {
    return {
      contentType: "illustrated",
      pages: facts.pages.map((page) => ({
        pageId: page.pageId,
        assetId: page.assetId,
        width: page.width,
        height: page.height,
        byteLength: page.byteLength,
      })),
    };
  }
  return {
    contentType: "text",
    document: facts.text.document,
    documentDigest: facts.text.documentDigest,
    blocks: [...facts.text.blocks],
  };
};

export type ReaderDescriptorInput = Readonly<{
  work: ReaderWorkRow;
  chapter: ReaderChapterRow;
  contentToken: string;
  content: ReaderContent;
  previousChapter: ReaderNeighborChapter | null;
  nextChapter: ReaderNeighborChapter | null;
}>;

/**
 * Projects the reader descriptor of one Chapter.
 *
 * The descriptor carries the identity and the displayed data the existing shell
 * needs, the current content token and the neighbouring eligible Chapters. It
 * carries no private page URL and no unbounded Chapter list.
 */
export const mapReaderDescriptor = (
  input: ReaderDescriptorInput,
): ReaderDescriptor => {
  const { work, chapter } = input;
  const author = work.author === null ? "" : work.author.trim();
  return {
    workSlug: work.slug,
    workTitle: work.title,
    workType: READER_WORK_TYPE_CONTRACT_VALUES[work.type],
    authorName: author.length === 0 ? null : author,
    chapterId: chapter.id,
    chapterNumber: chapter.number,
    chapterTitle: chapter.title,
    contentToken: input.contentToken,
    previousChapter:
      input.previousChapter === null
        ? null
        : {
            chapterNumber: input.previousChapter.number,
            title: input.previousChapter.title,
          },
    nextChapter:
      input.nextChapter === null
        ? null
        : {
            chapterNumber: input.nextChapter.number,
            title: input.nextChapter.title,
          },
    content: input.content,
  };
};
