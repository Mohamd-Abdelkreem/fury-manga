import type {
  ChapterContentType as ContractChapterContentType,
  StoryStatus as ContractStoryStatus,
  WorkType as ContractWorkType,
} from "@fury/contracts";
import { ChapterContentType, StoryStatus, WorkType } from "@fury/database";

import { LibraryInvariantException } from "./library.errors.js";
import type { LibraryAggregate } from "./library.types.js";

/**
 * The wire value of a canonical enum is the same string the database stores, so one
 * table serves both the projection and the raw selection filters.
 */
export const WORK_TYPE_CONTRACT_VALUES = {
  [WorkType.MANGA]: "manga",
  [WorkType.MANHWA]: "manhwa",
  [WorkType.MANHUA]: "manhua",
  [WorkType.COMICS]: "comics",
  [WorkType.NOVEL]: "novel",
  [WorkType.TEXT_STORY]: "text-story",
} as const satisfies Record<WorkType, ContractWorkType>;

export const STORY_STATUS_CONTRACT_VALUES = {
  [StoryStatus.ONGOING]: "ongoing",
  [StoryStatus.COMPLETED]: "completed",
  [StoryStatus.HIATUS]: "hiatus",
  [StoryStatus.CANCELLED]: "cancelled",
} as const satisfies Record<StoryStatus, ContractStoryStatus>;

export const CHAPTER_CONTENT_TYPE_CONTRACT_VALUES = {
  [ChapterContentType.ILLUSTRATED]: "illustrated",
  [ChapterContentType.TEXT]: "text",
} as const satisfies Record<ChapterContentType, ContractChapterContentType>;

export const isLibraryRatingScore = (value: unknown): value is number =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value >= 1 &&
  value <= 5;

export const validateRatingAggregate = (
  count: number,
  average: number | null,
): LibraryAggregate => {
  if (!Number.isSafeInteger(count) || count < 0) {
    throw new LibraryInvariantException(
      "The rating count is not a safe non-negative integer.",
    );
  }
  if (count === 0) {
    if (average !== null) {
      throw new LibraryInvariantException(
        "An unrated Work cannot carry a rating average.",
      );
    }
    return { count: 0, average: null };
  }
  if (
    average === null ||
    !Number.isFinite(average) ||
    average < 1 ||
    average > 5
  ) {
    throw new LibraryInvariantException(
      "A rated Work requires a finite average between one and five.",
    );
  }
  return { count, average };
};
