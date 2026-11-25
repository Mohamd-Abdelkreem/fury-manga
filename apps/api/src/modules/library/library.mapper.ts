import type { ReaderResume } from "@fury/contracts";
import type {
  BookmarkData,
  BookmarkRemovalData,
  LibraryEntry,
  PersonalWorkState,
  PublicWorkRatingData,
  RatingAggregate,
  WorkRatingData,
} from "@fury/contracts";

import { LibraryInvariantException } from "./library.errors.js";
import type {
  LibraryChapterRecord,
  LibraryOwnedEntryRow,
  LibraryWorkRecord,
} from "./library.queries.js";
import {
  CHAPTER_CONTENT_TYPE_CONTRACT_VALUES,
  STORY_STATUS_CONTRACT_VALUES,
  WORK_TYPE_CONTRACT_VALUES,
  isLibraryRatingScore,
} from "./library.rules.js";
import type {
  LibraryAvailability,
  LibraryLatestChapterIdRow,
  LibraryLatestChapterRow,
  LibraryOwnedRelations,
  LibraryWorkRow,
} from "./library.types.js";

/**
 * The records of one library page after the query owner has read them. The projection
 * joins them into the wire entries without deciding eligibility and without reading
 * the database.
 */
export type LibraryEntryProjection = Readonly<{
  rows: readonly LibraryOwnedEntryRow[];
  works: readonly LibraryWorkRecord[];
  latestChapters: readonly LibraryLatestChapterIdRow[];
  chapters: readonly LibraryChapterRecord[];
}>;

/**
 * Projects the latest eligible Chapter of a Work. A Chapter without a published date
 * cannot be eligible, so it never reaches the wire.
 */
export const mapLibraryLatestChapter = (
  chapter: LibraryChapterRecord,
): LibraryLatestChapterRow => {
  if (chapter.publishedAt === null) {
    throw new LibraryInvariantException(
      "A published library Chapter requires a published date.",
    );
  }
  return {
    number: chapter.number,
    title: chapter.title,
    contentType: chapter.contentType,
    publishedAt: chapter.publishedAt,
  };
};

/**
 * Joins the loaded records of one page into the wire entries. The joining is pure: it
 * reads the selected records only, so an unavailable entry keeps its minimal shape
 * even when the internal rows still carry the withdrawn Work metadata.
 */
export const mapLibraryEntries = (
  projection: LibraryEntryProjection,
  resumes: ReadonlyMap<string, ReaderResume> = new Map(),
): LibraryEntry[] => {
  const { rows, works, latestChapters, chapters } = projection;
  const workById = new Map(works.map((work) => [work.id, work]));
  const chapterIdByWorkId = new Map(
    latestChapters.map(({ workId, id }) => [workId, id]),
  );
  const chapterById = new Map(chapters.map((chapter) => [chapter.id, chapter]));
  return rows.map((row) => {
    const work = workById.get(row.workId);
    const chapterId = chapterIdByWorkId.get(row.workId);
    const chapter =
      chapterId === undefined ? undefined : chapterById.get(chapterId);
    const latestChapter =
      chapter === undefined ? null : mapLibraryLatestChapter(chapter);
    return mapLibraryEntry(
      {
        workId: row.workId,
        savedAt: row.savedAt,
        availability: row.available ? "available" : "unavailable",
        title: work?.title ?? null,
        slug: work?.slug ?? null,
        type: work?.type ?? null,
        storyStatus: work?.storyStatus ?? null,
      },
      latestChapter,
      resumes.get(row.workId) ?? null,
    );
  });
};

/**
 * Projects an internal library row onto the discriminated wire entry.
 *
 * The unavailable variant is built literally, so no hidden Work metadata can reach
 * the projection even when the internal row still carries it.
 */
export const mapLibraryEntry = (
  row: LibraryWorkRow,
  latestChapter: LibraryLatestChapterRow | null,
  resume: ReaderResume | null = null,
): LibraryEntry => {
  if (row.availability === "unavailable") {
    return {
      availability: "unavailable",
      workId: row.workId,
      savedAt: row.savedAt.toISOString(),
      ...(resume === null ? {} : { resume }),
    };
  }
  if (
    row.title === null ||
    row.slug === null ||
    row.type === null ||
    row.storyStatus === null
  ) {
    throw new LibraryInvariantException(
      "An available library entry requires its public Work fields.",
    );
  }
  return {
    availability: "available",
    workId: row.workId,
    savedAt: row.savedAt.toISOString(),
    work: {
      slug: row.slug,
      title: row.title,
      type: WORK_TYPE_CONTRACT_VALUES[row.type],
      storyStatus: STORY_STATUS_CONTRACT_VALUES[row.storyStatus],
      coverPath: `/api/v1/content/works/${row.slug}/cover`,
    },
    latestChapter:
      latestChapter === null
        ? null
        : {
            number: latestChapter.number,
            title: latestChapter.title,
            contentType:
              CHAPTER_CONTENT_TYPE_CONTRACT_VALUES[latestChapter.contentType],
            publishedAt: latestChapter.publishedAt.toISOString(),
          },
  };
};

/**
 * Projects the caller's own personal state. The unknown variant carries neither
 * relation, so a stable Work ID can never disclose whether the Work exists.
 */
export const mapPersonalWorkState = (
  workId: string,
  availability: LibraryAvailability,
  relations: LibraryOwnedRelations,
  resume: ReaderResume | null = null,
): PersonalWorkState => {
  if (availability === "unknown") {
    if (relations.savedAt !== null || relations.score !== null) {
      throw new LibraryInvariantException(
        "An unknown personal state cannot carry an owned relation.",
      );
    }
    return {
      workId,
      availability: "unknown",
      bookmark: null,
      rating: null,
      ...(resume === null ? {} : { resume }),
    };
  }
  if (
    availability === "unavailable" &&
    relations.savedAt === null &&
    relations.score === null
  ) {
    throw new LibraryInvariantException(
      "An unavailable personal state requires an owned relation.",
    );
  }
  return {
    workId,
    availability,
    bookmark:
      relations.savedAt === null
        ? null
        : { savedAt: relations.savedAt.toISOString() },
    rating: relations.score === null ? null : { score: relations.score },
    ...(resume === null ? {} : { resume }),
  };
};

export const mapBookmarkData = (
  workId: string,
  savedAt: Date,
): BookmarkData => ({
  workId,
  bookmark: { savedAt: savedAt.toISOString() },
});

export const mapBookmarkRemovalData = (
  workId: string,
): BookmarkRemovalData => ({
  workId,
  bookmark: null,
});

export const mapWorkRatingData = (
  workId: string,
  score: number,
  aggregate: RatingAggregate,
): WorkRatingData => {
  if (!isLibraryRatingScore(score)) {
    throw new LibraryInvariantException(
      "A stored rating requires an editable score.",
    );
  }
  return { workId, rating: { score }, aggregate };
};

export const mapPublicWorkRatingData = (
  workSlug: string,
  aggregate: RatingAggregate,
): PublicWorkRatingData => ({
  workSlug,
  aggregate,
});
