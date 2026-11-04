import {
  LIBRARY_ILLUSTRATED_WORK_TYPES,
  LIBRARY_TEXT_WORK_TYPES,
  type LibraryTotals,
} from "@fury/contracts";
import { Prisma } from "@fury/database";

import {
  PUBLIC_READY_CHAPTER_SQL,
  PUBLIC_READY_WORK_SQL,
} from "../content/index.js";
import { validateRatingAggregate } from "./library.rules.js";
import type {
  LibraryAggregate,
  LibraryOwnedRelations,
  LibraryOwnerState,
  LibrarySelection,
  LibraryWorkIdentity,
} from "./library.types.js";

export const LIBRARY_WORK_SELECT = {
  id: true,
  title: true,
  slug: true,
  type: true,
  storyStatus: true,
} as const satisfies Prisma.WorkSelect;

export const LIBRARY_CHAPTER_SELECT = {
  id: true,
  workId: true,
  number: true,
  title: true,
  contentType: true,
  publishedAt: true,
} as const satisfies Prisma.ChapterSelect;

export type LibraryWorkRecord = Prisma.WorkGetPayload<{
  select: typeof LIBRARY_WORK_SELECT;
}>;

export type LibraryChapterRecord = Prisma.ChapterGetPayload<{
  select: typeof LIBRARY_CHAPTER_SELECT;
}>;

export type LibraryOwnedEntryRow = Readonly<{
  workId: string;
  savedAt: Date;
  available: boolean;
}>;

/**
 * Takes a shared lock on the current owner so a concurrent account suspension or
 * removal cannot slip between the authentication boundary and the personal write.
 */
export const lockLibraryOwner = async (
  transaction: Prisma.TransactionClient,
  userId: string,
): Promise<boolean> => {
  const rows = await transaction.$queryRaw<{ id: string }[]>`
    SELECT "id"
    FROM "users"
    WHERE "id" = ${userId}::uuid
    FOR SHARE
  `;
  return rows.length > 0;
};

/**
 * Takes the Work update lock, which is the same lock the publication service uses.
 * That gives the personal write and a withdrawal one authoritative order.
 */
export const lockLibraryWork = async (
  transaction: Prisma.TransactionClient,
  workId: string,
): Promise<boolean> => {
  const rows = await transaction.$queryRaw<{ id: string }[]>`
    SELECT "id"
    FROM "works"
    WHERE "id" = ${workId}::uuid
    FOR UPDATE
  `;
  return rows.length > 0;
};

export const findEligibleLibraryWorkById = async (
  transaction: Prisma.TransactionClient,
  workId: string,
): Promise<LibraryWorkIdentity | null> => {
  const rows = await transaction.$queryRaw<LibraryWorkIdentity[]>`
    SELECT w."id" AS "id", w."title" AS "title", w."slug" AS "slug",
      w."type" AS "type", w."story_status" AS "storyStatus"
    FROM works w
    WHERE w."id" = ${workId}::uuid AND ${PUBLIC_READY_WORK_SQL}
  `;
  return rows[0] ?? null;
};

export const findEligibleLibraryWorkBySlug = async (
  transaction: Prisma.TransactionClient,
  workSlug: string,
): Promise<LibraryWorkIdentity | null> => {
  const rows = await transaction.$queryRaw<LibraryWorkIdentity[]>`
    SELECT w."id" AS "id", w."title" AS "title", w."slug" AS "slug",
      w."type" AS "type", w."story_status" AS "storyStatus"
    FROM works w
    WHERE w."slug" = ${workSlug} AND ${PUBLIC_READY_WORK_SQL}
  `;
  return rows[0] ?? null;
};

export const findLibraryBookmark = async (
  transaction: Prisma.TransactionClient,
  userId: string,
  workId: string,
): Promise<{ savedAt: Date } | null> =>
  transaction.bookmark.findUnique({
    where: { userId_workId: { userId, workId } },
    select: { savedAt: true },
  });

export const createLibraryBookmark = async (
  transaction: Prisma.TransactionClient,
  userId: string,
  workId: string,
  savedAt: Date,
): Promise<{ savedAt: Date }> =>
  transaction.bookmark.create({
    data: { userId, workId, savedAt },
    select: { savedAt: true },
  });

export const deleteLibraryBookmark = async (
  transaction: Prisma.TransactionClient,
  userId: string,
  workId: string,
): Promise<number> => {
  const deleted = await transaction.bookmark.deleteMany({
    where: { userId, workId },
  });
  return deleted.count;
};

export const readLibraryOwnerState = async (
  transaction: Prisma.TransactionClient,
  userId: string,
): Promise<LibraryOwnerState | null> =>
  transaction.user.findUnique({
    where: { id: userId },
    select: { status: true, emailVerifiedAt: true },
  });

/**
 * Reads only the caller's own relations. It never selects another account's rows,
 * so a personal readback can never disclose another owner's state.
 */
export const readLibraryPersonalRelations = async (
  transaction: Prisma.TransactionClient,
  userId: string,
  workId: string,
): Promise<LibraryOwnedRelations> => {
  const bookmark = await transaction.bookmark.findUnique({
    where: { userId_workId: { userId, workId } },
    select: { savedAt: true },
  });
  const rating = await transaction.workRating.findUnique({
    where: { userId_workId: { userId, workId } },
    select: { score: true },
  });
  return {
    savedAt: bookmark?.savedAt ?? null,
    score: rating?.score ?? null,
  };
};

export const findLibraryRating = async (
  transaction: Prisma.TransactionClient,
  userId: string,
  workId: string,
): Promise<{ score: number; createdAt: Date; updatedAt: Date } | null> =>
  transaction.workRating.findUnique({
    where: { userId_workId: { userId, workId } },
    select: { score: true, createdAt: true, updatedAt: true },
  });

export const createLibraryRating = async (
  transaction: Prisma.TransactionClient,
  userId: string,
  workId: string,
  score: number,
): Promise<{ score: number }> =>
  transaction.workRating.create({
    data: { userId, workId, score },
    select: { score: true },
  });

export const replaceLibraryRatingScore = async (
  transaction: Prisma.TransactionClient,
  userId: string,
  workId: string,
  score: number,
): Promise<{ score: number }> =>
  transaction.workRating.update({
    where: { userId_workId: { userId, workId } },
    data: { score },
    select: { score: true },
  });

/**
 * Counts every retained vote for the Work, including votes owned by accounts that
 * were suspended afterwards, and reads the mean from the same statement.
 */
export const readLibraryRatingAggregate = async (
  transaction: Prisma.TransactionClient,
  workId: string,
): Promise<LibraryAggregate> => {
  const rows = await transaction.$queryRaw<
    { count: string; average: string | null }[]
  >`
    SELECT count(*)::text AS "count", avg("score")::text AS "average"
    FROM work_ratings
    WHERE "work_id" = ${workId}::uuid
  `;
  const row = rows[0];
  const count = Number(row?.count ?? "0");
  const average =
    row?.average === null || row?.average === undefined
      ? null
      : Number(row.average);
  return validateRatingAggregate(count, average);
};

const libraryAvailableExpression = Prisma.sql`(${PUBLIC_READY_WORK_SQL})`;

const libraryOwnedEntries = (userId: string): Prisma.Sql => Prisma.sql`
  WITH owned AS (
    SELECT
      b.work_id AS "workId",
      b.saved_at AS "savedAt",
      w.title AS "title",
      w.type AS "type",
      w.story_status AS "storyStatus",
      CASE WHEN ${libraryAvailableExpression} THEN true ELSE false END AS "available"
    FROM bookmarks b
    JOIN works w ON w.id = b.work_id
    WHERE b.user_id = ${userId}::uuid
  )
`;

const librarySubstringPattern = (search: string): string =>
  `%${search.replace(/[\\%_]/gu, "\\$&")}%`;

const librarySelectionFilter = (selection: LibrarySelection): Prisma.Sql => {
  const availableFilters: Prisma.Sql[] = [];
  if (selection.contentType === "illustrated") {
    availableFilters.push(
      Prisma.sql`"type" = ANY(${LIBRARY_ILLUSTRATED_WORK_TYPES}::work_type[])`,
    );
  }
  if (selection.contentType === "text") {
    availableFilters.push(
      Prisma.sql`"type" = ANY(${LIBRARY_TEXT_WORK_TYPES}::work_type[])`,
    );
  }
  if (selection.status === "unavailable") {
    availableFilters.push(Prisma.sql`false`);
  }
  if (selection.status !== "all" && selection.status !== "unavailable") {
    availableFilters.push(
      Prisma.sql`"storyStatus" = ${selection.status}::story_status`,
    );
  }
  if (selection.q !== undefined) {
    availableFilters.push(
      Prisma.sql`"title" ILIKE ${librarySubstringPattern(selection.q)}`,
    );
  }

  const unavailableAllowed =
    selection.contentType === "all" &&
    (selection.status === "all" || selection.status === "unavailable") &&
    selection.q === undefined;

  const availableBranch =
    availableFilters.length === 0
      ? Prisma.sql`"available"`
      : Prisma.sql`"available" AND ${Prisma.join(availableFilters, " AND ")}`;
  const unavailableBranch = unavailableAllowed
    ? Prisma.sql`NOT "available"`
    : Prisma.sql`false`;
  return Prisma.sql`(${availableBranch} OR ${unavailableBranch})`;
};

const libraryOrderBy = (selection: LibrarySelection): Prisma.Sql => {
  const groupFirst = Prisma.sql`CASE WHEN "available" THEN 0 ELSE 1 END ASC`;
  const availableTitle = Prisma.sql`CASE WHEN "available" THEN "title" END COLLATE "C"`;
  const unavailableSavedAt = Prisma.sql`CASE WHEN NOT "available" THEN "savedAt" END DESC`;
  switch (selection.sort) {
    case "title-asc":
      return Prisma.sql`ORDER BY ${groupFirst}, ${availableTitle} ASC, ${unavailableSavedAt}, "workId" ASC`;
    case "title-desc":
      return Prisma.sql`ORDER BY ${groupFirst}, ${availableTitle} DESC, ${unavailableSavedAt}, "workId" ASC`;
    case "status":
      return Prisma.sql`ORDER BY ${groupFirst},
        CASE WHEN "available" THEN
          CASE "storyStatus"
            WHEN 'ongoing' THEN 0
            WHEN 'completed' THEN 1
            WHEN 'hiatus' THEN 2
            WHEN 'cancelled' THEN 3
          END
        END ASC,
        ${availableTitle} ASC,
        ${unavailableSavedAt},
        "workId" ASC`;
    case "default":
      return Prisma.sql`ORDER BY "savedAt" DESC, "workId" ASC`;
  }
};

export const listLibraryEntries = async (
  transaction: Prisma.TransactionClient,
  userId: string,
  selection: LibrarySelection,
  skip: number,
  take: number,
): Promise<LibraryOwnedEntryRow[]> => {
  const rows = await transaction.$queryRaw<LibraryOwnedEntryRow[]>`
    ${libraryOwnedEntries(userId)}
    SELECT "workId", "savedAt", "available"
    FROM owned
    WHERE ${librarySelectionFilter(selection)}
    ${libraryOrderBy(selection)}
    LIMIT ${take} OFFSET ${skip}
  `;
  return rows;
};

export const countLibraryEntries = async (
  transaction: Prisma.TransactionClient,
  userId: string,
  selection: LibrarySelection,
): Promise<number> => {
  const rows = await transaction.$queryRaw<{ count: string }[]>`
    ${libraryOwnedEntries(userId)}
    SELECT count(*)::text AS "count"
    FROM owned
    WHERE ${librarySelectionFilter(selection)}
  `;
  return Number(rows[0]?.count ?? "0");
};

/**
 * The whole-library totals cover every owned bookmark in the same snapshot, not the
 * filtered selection, and the three availability subtotals sum to the saved count.
 */
export const readLibraryTotals = async (
  transaction: Prisma.TransactionClient,
  userId: string,
): Promise<LibraryTotals> => {
  const rows = await transaction.$queryRaw<
    {
      bookmarkCount: string;
      availableIllustratedCount: string;
      availableTextCount: string;
      unavailableCount: string;
    }[]
  >`
    ${libraryOwnedEntries(userId)}
    SELECT
      (count(*))::text AS "bookmarkCount",
      (count(*) FILTER (WHERE "available" AND "type" = ANY(${LIBRARY_ILLUSTRATED_WORK_TYPES}::work_type[])))::text AS "availableIllustratedCount",
      (count(*) FILTER (WHERE "available" AND "type" = ANY(${LIBRARY_TEXT_WORK_TYPES}::work_type[])))::text AS "availableTextCount",
      (count(*) FILTER (WHERE NOT "available"))::text AS "unavailableCount"
    FROM owned
  `;
  const row = rows[0];
  return {
    bookmarkCount: Number(row?.bookmarkCount ?? "0"),
    availableIllustratedCount: Number(row?.availableIllustratedCount ?? "0"),
    availableTextCount: Number(row?.availableTextCount ?? "0"),
    unavailableCount: Number(row?.unavailableCount ?? "0"),
  };
};

export const findLibraryWorks = async (
  transaction: Prisma.TransactionClient,
  workIds: readonly string[],
): Promise<LibraryWorkRecord[]> =>
  workIds.length === 0
    ? []
    : transaction.work.findMany({
        where: { id: { in: [...workIds] } },
        select: LIBRARY_WORK_SELECT,
      });

export const countLibraryBookmarks = async (
  transaction: Prisma.TransactionClient,
  userId: string,
): Promise<number> => transaction.bookmark.count({ where: { userId } });

export const countLibraryRatings = async (
  transaction: Prisma.TransactionClient,
  userId: string,
): Promise<number> => transaction.workRating.count({ where: { userId } });

/**
 * Selects the highest eligible published Chapter of each Work in one statement, so a
 * library page never issues a query per entry.
 */
export const findLibraryLatestChapterIds = async (
  transaction: Prisma.TransactionClient,
  workIds: readonly string[],
): Promise<{ workId: string; id: string }[]> => {
  if (workIds.length === 0) return [];
  const rows = await transaction.$queryRaw<{ workId: string; id: string }[]>`
    SELECT DISTINCT ON (c.work_id) c.work_id AS "workId", c.id AS "id"
    FROM chapters c
    WHERE c.work_id = ANY(${[...workIds]}::uuid[])
      AND ${PUBLIC_READY_CHAPTER_SQL}
    ORDER BY c.work_id ASC, c.number DESC, c.id ASC
  `;
  return rows;
};

export const findLibraryChapters = async (
  transaction: Prisma.TransactionClient,
  chapterIds: readonly string[],
): Promise<LibraryChapterRecord[]> =>
  chapterIds.length === 0
    ? []
    : transaction.chapter.findMany({
        where: { id: { in: [...chapterIds] } },
        select: LIBRARY_CHAPTER_SELECT,
      });
