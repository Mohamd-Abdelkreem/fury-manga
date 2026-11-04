import { ChapterContentType, StoryStatus, WorkType } from "@fury/database";
import { describe, expect, it } from "vitest";

import {
  LibraryInvariantException,
  classifyLibraryWriteFailure,
} from "./library.errors.js";
import {
  CHAPTER_CONTENT_TYPE_CONTRACT_VALUES,
  STORY_STATUS_CONTRACT_VALUES,
  WORK_TYPE_CONTRACT_VALUES,
  isLibraryRatingScore,
  validateRatingAggregate,
} from "./library.rules.js";

describe("library enum projection", () => {
  it("projects every canonical Work type onto its wire value", () => {
    expect(WORK_TYPE_CONTRACT_VALUES).toEqual({
      [WorkType.MANGA]: "manga",
      [WorkType.MANHWA]: "manhwa",
      [WorkType.MANHUA]: "manhua",
      [WorkType.COMICS]: "comics",
      [WorkType.NOVEL]: "novel",
      [WorkType.TEXT_STORY]: "text-story",
    });
  });

  it("projects every canonical story status onto its wire value", () => {
    expect(STORY_STATUS_CONTRACT_VALUES).toEqual({
      [StoryStatus.ONGOING]: "ongoing",
      [StoryStatus.COMPLETED]: "completed",
      [StoryStatus.HIATUS]: "hiatus",
      [StoryStatus.CANCELLED]: "cancelled",
    });
  });

  it("projects every canonical Chapter content type onto its wire value", () => {
    expect(CHAPTER_CONTENT_TYPE_CONTRACT_VALUES).toEqual({
      [ChapterContentType.ILLUSTRATED]: "illustrated",
      [ChapterContentType.TEXT]: "text",
    });
  });
});

describe("library rating rules", () => {
  it("accepts only an editable integer score", () => {
    for (const score of [1, 2, 3, 4, 5]) {
      expect(isLibraryRatingScore(score)).toBe(true);
    }
    for (const score of [0, 6, -1, 2.5, "3", null, undefined, Number.NaN]) {
      expect(isLibraryRatingScore(score)).toBe(false);
    }
  });

  it("keeps the aggregate consistent with its vote count", () => {
    expect(validateRatingAggregate(0, null)).toEqual({
      count: 0,
      average: null,
    });
    expect(validateRatingAggregate(3, 4)).toEqual({ count: 3, average: 4 });
  });

  it("rejects an inconsistent aggregate instead of defaulting it", () => {
    expect(() => validateRatingAggregate(0, 4)).toThrow(
      LibraryInvariantException,
    );
    expect(() => validateRatingAggregate(2, null)).toThrow(
      LibraryInvariantException,
    );
    expect(() => validateRatingAggregate(2, 5.5)).toThrow(
      LibraryInvariantException,
    );
    expect(() => validateRatingAggregate(2, 0.5)).toThrow(
      LibraryInvariantException,
    );
    expect(() => validateRatingAggregate(-1, null)).toThrow(
      LibraryInvariantException,
    );
    expect(() => validateRatingAggregate(1.5, 3)).toThrow(
      LibraryInvariantException,
    );
  });
});

describe("library write failure classification", () => {
  it("classifies a serialization failure and a deadlock as a conflict", () => {
    expect(classifyLibraryWriteFailure({ code: "40001" }, "bookmark")).toEqual({
      kind: "conflict",
      constraint: null,
    });
    expect(
      classifyLibraryWriteFailure({ code: "40P01" }, "workRating"),
    ).toEqual({ kind: "conflict", constraint: null });
  });

  it("classifies only the relation's own primary key as a same-target replay", () => {
    expect(
      classifyLibraryWriteFailure(
        { code: "23505", constraint: "bookmarks_pkey" },
        "bookmark",
      ),
    ).toEqual({ kind: "same-target-replay", constraint: "bookmarks_pkey" });
    expect(
      classifyLibraryWriteFailure(
        { code: "23505", constraint: "work_ratings_pkey" },
        "workRating",
      ),
    ).toEqual({
      kind: "same-target-replay",
      constraint: "work_ratings_pkey",
    });
  });

  it("never treats an unrelated unique or foreign-key failure as a replay", () => {
    expect(
      classifyLibraryWriteFailure(
        { code: "23505", constraint: "users_email_key" },
        "bookmark",
      ),
    ).toEqual({ kind: "unexpected", constraint: "users_email_key" });
    expect(
      classifyLibraryWriteFailure(
        { code: "23505", constraint: "work_ratings_pkey" },
        "bookmark",
      ),
    ).toEqual({ kind: "unexpected", constraint: "work_ratings_pkey" });
    expect(
      classifyLibraryWriteFailure(
        { code: "23503", constraint: "bookmarks_user_id_fkey" },
        "bookmark",
      ),
    ).toEqual({
      kind: "unexpected",
      constraint: "bookmarks_user_id_fkey",
    });
  });

  it("classifies a vanished Work target as unavailable", () => {
    expect(
      classifyLibraryWriteFailure(
        { code: "23503", constraint: "bookmarks_work_id_fkey" },
        "bookmark",
      ),
    ).toEqual({
      kind: "unavailable-target",
      constraint: "bookmarks_work_id_fkey",
    });
  });

  it("treats an unrecognized failure as unexpected", () => {
    expect(classifyLibraryWriteFailure(new Error("boom"), "bookmark")).toEqual({
      kind: "unexpected",
      constraint: null,
    });
    expect(classifyLibraryWriteFailure(null, "bookmark")).toEqual({
      kind: "unexpected",
      constraint: null,
    });
    expect(
      classifyLibraryWriteFailure({ code: "22001" }, "workRating"),
    ).toEqual({ kind: "unexpected", constraint: null });
  });

  it("reads the SQLSTATE and constraint name from a Prisma driver-adapter error", () => {
    const prismaUniqueViolation = {
      code: "P2002",
      message:
        "Invalid `database.bookmark.create()` invocation\nUnique constraint failed on the fields: (`user_id`, `work_id`)",
      meta: {
        modelName: "Bookmark",
        driverAdapterError: {
          name: "DriverAdapterError",
          cause: {
            originalCode: "23505",
            originalMessage:
              'duplicate key value violates unique constraint "bookmarks_pkey"',
            kind: "UniqueConstraintViolation",
            constraint: { fields: ["user_id", "work_id"] },
          },
        },
      },
    };
    expect(
      classifyLibraryWriteFailure(prismaUniqueViolation, "bookmark"),
    ).toEqual({ kind: "same-target-replay", constraint: "bookmarks_pkey" });
    expect(
      classifyLibraryWriteFailure(prismaUniqueViolation, "workRating"),
    ).toEqual({ kind: "unexpected", constraint: "bookmarks_pkey" });
  });

  it("reads a Prisma foreign-key violation as a vanished target", () => {
    const prismaForeignKeyViolation = {
      code: "P2003",
      meta: {
        modelName: "WorkRating",
        driverAdapterError: {
          cause: {
            originalCode: "23503",
            originalMessage:
              'insert or update on table "work_ratings" violates foreign key constraint "work_ratings_work_id_fkey"',
            kind: "ForeignKeyViolation",
          },
        },
      },
    };
    expect(
      classifyLibraryWriteFailure(prismaForeignKeyViolation, "workRating"),
    ).toEqual({
      kind: "unavailable-target",
      constraint: "work_ratings_work_id_fkey",
    });
  });

  it("reads a Prisma transaction conflict as a conflict", () => {
    expect(classifyLibraryWriteFailure({ code: "P2034" }, "bookmark")).toEqual({
      kind: "conflict",
      constraint: null,
    });
    expect(
      classifyLibraryWriteFailure(
        {
          code: "P2034",
          message: "Transaction failed due to a write conflict.",
        },
        "bookmark",
      ),
    ).toEqual({ kind: "conflict", constraint: null });
  });
});
