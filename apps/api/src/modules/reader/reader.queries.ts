import {
  MediaAssetStatus,
  MediaClass,
  MediaReferenceSlot,
  MediaScope,
  Prisma,
  type UserStatus,
} from "@fury/database";

import {
  READER_ELIGIBLE_CHAPTER_SQL,
  READER_ELIGIBLE_WORK_SQL,
} from "../content/index.js";

import { lockCategoryEligibilityState } from "../content/content.queries.js";

/**
 * The reader's read client. It reads the reader's own persisted facts and the
 * content facts the reader describes, and it decides no eligibility itself.
 */
export type ReaderReadClient = Pick<
  Prisma.TransactionClient,
  | "readingProgress"
  | "chapterOpen"
  | "chapter"
  | "chapterPage"
  | "work"
  | "user"
> &
  Readonly<{
    $queryRaw: <T>(
      query: TemplateStringsArray | Prisma.Sql,
      ...values: unknown[]
    ) => Promise<T>;
    $executeRaw: (
      query: TemplateStringsArray | Prisma.Sql,
      ...values: unknown[]
    ) => Promise<number>;
  }>;

export const READER_WORK_SELECT = {
  id: true,
  title: true,
  slug: true,
  type: true,
  author: true,
} as const satisfies Prisma.WorkSelect;

export const READER_CHAPTER_SELECT = {
  id: true,
  workId: true,
  number: true,
  title: true,
  contentType: true,
  publishedAt: true,
  textContent: true,
} as const satisfies Prisma.ChapterSelect;

export const READER_PROGRESS_SELECT = {
  id: true,
  userId: true,
  chapterId: true,
  version: true,
  locator: true,
  percentage: true,
  completedAt: true,
  acceptedOrder: true,
  updatedAt: true,
  lastCommandId: true,
  lastCommandHash: true,
} as const satisfies Prisma.ReadingProgressSelect;

export const READER_VISIT_SELECT = {
  id: true,
  userId: true,
  chapterId: true,
  visitId: true,
  occurredAt: true,
} as const satisfies Prisma.ChapterOpenSelect;

export const READER_PAGE_SELECT = {
  id: true,
  position: true,
  mediaReferences: {
    where: { retiredAt: null, slot: MediaReferenceSlot.CHAPTER_PAGE },
    select: {
      asset: {
        select: {
          id: true,
          status: true,
          mediaClass: true,
          scope: true,
          width: true,
          height: true,
          byteLength: true,
          sha256: true,
        },
      },
    },
    take: 1,
  },
} as const satisfies Prisma.ChapterPageSelect;

export type ReaderWorkRow = Prisma.WorkGetPayload<{
  select: typeof READER_WORK_SELECT;
}>;

export type ReaderChapterRow = Prisma.ChapterGetPayload<{
  select: typeof READER_CHAPTER_SELECT;
}>;

export type ReaderProgressRow = Prisma.ReadingProgressGetPayload<{
  select: typeof READER_PROGRESS_SELECT;
}>;

export type ReaderVisitRow = Prisma.ChapterOpenGetPayload<{
  select: typeof READER_VISIT_SELECT;
}>;

export type ReaderPageRow = Prisma.ChapterPageGetPayload<{
  select: typeof READER_PAGE_SELECT;
}>;

/**
 * The caller's own latest accepted position for one Work, with the identity the
 * projection needs.
 */
export type ReaderWorkProgressRow = Readonly<{
  workId: string;
  workSlug: string;
  chapterNumber: number;
  id: string;
  userId: string;
  chapterId: string;
  version: number;
  locator: Prisma.JsonValue;
  percentage: number;
  completedAt: Date | null;
  acceptedOrder: bigint;
  updatedAt: Date;
  lastCommandId: string;
  lastCommandHash: string;
}>;

/**
 * The stored canonical document of one Chapter.
 */
export type ReaderChapterDocumentRow = Readonly<{
  id: string;
  textContent: Prisma.JsonValue | null;
}>;

/**
 * One active page of a Chapter with the asset that is still serving it.
 */
export type ReaderChapterPageFact = Prisma.ChapterPageGetPayload<{
  select: typeof READER_CHAPTER_PAGE_FACT_SELECT;
}>;

/**
 * One active page with the asset that is still serving it. The asset facts are
 * the authorized representation of the page: its content type, its byte length
 * and its digest.
 */
export type ReaderActivePageRow = Readonly<{
  pageId: string;
  asset: Readonly<{
    id: string;
    contentType: string | null;
    byteLength: number | null;
    sha256: string | null;
    width: number | null;
    height: number | null;
  }>;
}>;

/**
 * The eligible neighbouring Chapter of one Chapter. It carries the canonical
 * number and the displayed title only, so a neighbour never discloses more than
 * the reader shell shows.
 */
export type ReaderNeighborChapter = Readonly<{
  number: number;
  title: string;
}>;

export const findReaderEligibleWork = async (
  transaction: ReaderReadClient,
  workSlug: string,
): Promise<ReaderWorkRow | null> => {
  const ids = await transaction.$queryRaw<{ id: string }[]>`
    SELECT w.id FROM works w
    WHERE w.slug = ${workSlug} AND ${READER_ELIGIBLE_WORK_SQL}
    LIMIT 1
  `;
  const id = ids[0]?.id;
  if (id === undefined) return null;
  return transaction.work.findUnique({
    where: { id },
    select: READER_WORK_SELECT,
  });
};

export const findReaderEligibleChapter = async (
  transaction: ReaderReadClient,
  workId: string,
  number: number,
): Promise<ReaderChapterRow | null> => {
  const ids = await transaction.$queryRaw<{ id: string }[]>`
    SELECT c.id FROM chapters c
    WHERE c.work_id = ${workId}::uuid AND c.number = ${number}
      AND ${READER_ELIGIBLE_CHAPTER_SQL}
    LIMIT 1
  `;
  const id = ids[0]?.id;
  if (id === undefined) return null;
  return transaction.chapter.findUnique({
    where: { id },
    select: READER_CHAPTER_SELECT,
  });
};

/**
 * The eligible Chapter above or below one Chapter. The neighbours are ordered by
 * the canonical number and skip gaps, so an unpublished Chapter in between never
 * becomes the neighbour.
 */
export const findReaderNeighborChapter = async (
  transaction: ReaderReadClient,
  workId: string,
  number: number,
  direction: "previous" | "next",
): Promise<ReaderNeighborChapter | null> => {
  const comparison =
    direction === "next"
      ? Prisma.sql`c.number > ${number}`
      : Prisma.sql`c.number < ${number}`;
  const ordering =
    direction === "next" ? Prisma.sql`c.number ASC` : Prisma.sql`c.number DESC`;
  const rows = await transaction.$queryRaw<ReaderNeighborChapter[]>`
    SELECT c.number, c.title FROM chapters c
    WHERE c.work_id = ${workId}::uuid AND ${comparison}
      AND ${READER_ELIGIBLE_CHAPTER_SQL}
    ORDER BY ${ordering}
    LIMIT 1
  `;
  return rows[0] ?? null;
};

/**
 * The page-reference filter of the reader. Only an active page bound to exactly
 * one available administrator chapter-page asset can be delivered, so the same
 * filter is used for the first resolution and for the recheck after the
 * asynchronous storage read.
 */
const READER_PAGE_REFERENCE_WHERE = {
  retiredAt: null,
  slot: MediaReferenceSlot.CHAPTER_PAGE,
  asset: {
    mediaClass: MediaClass.CHAPTER_PAGE,
    scope: MediaScope.ADMIN,
    status: MediaAssetStatus.AVAILABLE,
  },
} as const;

export const READER_ACTIVE_PAGE_SELECT = {
  id: true,
  mediaReferences: {
    where: READER_PAGE_REFERENCE_WHERE,
    select: {
      asset: {
        select: {
          id: true,
          contentType: true,
          byteLength: true,
          sha256: true,
          width: true,
          height: true,
        },
      },
    },
  },
} as const satisfies Prisma.ChapterPageSelect;

/**
 * One active page of one Chapter with the asset that is still serving it. The
 * page must belong to the Chapter and carry exactly one available administrator
 * chapter-page reference, so a retired page, a replaced reference and a
 * wrong-class asset all resolve to no page at all.
 */
export const findReaderActivePage = async (
  transaction: ReaderReadClient,
  chapterId: string,
  pageId: string,
): Promise<ReaderActivePageRow | null> => {
  const pages = await transaction.chapterPage.findMany({
    where: {
      id: pageId,
      chapterId,
      retiredAt: null,
      mediaReferences: { some: READER_PAGE_REFERENCE_WHERE },
    },
    select: READER_ACTIVE_PAGE_SELECT,
    take: 1,
  });
  const page = pages[0];
  if (page === undefined) return null;
  const references = page.mediaReferences;
  if (references.length !== 1) return null;
  const asset = references[0]?.asset;
  if (asset === undefined) return null;
  return { pageId: page.id, asset };
};

/**
 * The ordered active pages of one Chapter with their asset facts. The reader
 * describes a page by its identity and its asset facts, so the asset of every
 * active page is selected beside the page.
 */
export const listReaderChapterPages = async (
  transaction: ReaderReadClient,
  chapterId: string,
): Promise<ReaderPageRow[]> =>
  transaction.chapterPage.findMany({
    where: { chapterId, retiredAt: null },
    orderBy: [{ position: "asc" }, { id: "asc" }],
    select: READER_PAGE_SELECT,
  });

/**
 * The current state of the calling account. The reader rechecks it inside the
 * delivery transaction, so an account that became ineligible after the
 * middleware authenticated it cannot still receive protected content.
 */
export const readReaderOwnerState = async (
  transaction: ReaderReadClient,
  userId: string,
): Promise<Readonly<{
  status: UserStatus;
  emailVerifiedAt: Date | null;
}> | null> =>
  transaction.user.findUnique({
    where: { id: userId },
    select: { status: true, emailVerifiedAt: true },
  });

/**
 * The Work a resume is addressed to, with its current eligibility. The resume
 * needs both, because an ineligible Work that still owns retained history is an
 * unavailable result rather than a not-found one.
 */
export const findReaderWorkBySlug = async (
  transaction: ReaderReadClient,
  workSlug: string,
): Promise<Readonly<{
  id: string;
  slug: string;
  eligible: boolean;
}> | null> => {
  const rows = await transaction.$queryRaw<
    { id: string; slug: string; eligible: boolean }[]
  >`
    SELECT w.id, w.slug, ${READER_ELIGIBLE_WORK_SQL} AS eligible
    FROM works w WHERE w.slug = ${workSlug} LIMIT 1
  `;
  return rows[0] ?? null;
};

/**
 * Locks the reader's writes for one Work until the transaction ends.
 *
 * The lock is per account and Work, so two saves for the same Work cannot commit
 * at the same time, and the accepted order the database sequence assigns stays
 * consistent across the Work's Chapters.
 */
export const lockReaderWorkProgress = async (
  transaction: ReaderReadClient,
  userId: string,
  workId: string,
): Promise<void> => {
  // The lock returns no value, so it is executed rather than read.
  await transaction.$executeRaw`
    SELECT pg_advisory_xact_lock(hashtextextended('reader-progress:' || ${userId} || ':' || ${workId}, 0))
  `;
};

/**
 * Allocates the next acceptance order from the database sequence. The allocation
 * is not transactional, so a rolled-back change leaves a gap and never an
 * accepted state.
 */
export const allocateReaderAcceptedOrder = async (
  transaction: ReaderReadClient,
): Promise<bigint> => {
  const rows = await transaction.$queryRaw<{ next_order: bigint }[]>`
    SELECT nextval('reading_progress_accepted_order_seq') AS next_order
  `;
  const nextOrder = rows[0]?.next_order;
  if (nextOrder === undefined) {
    throw new Error("The acceptance sequence did not return an order.");
  }
  return nextOrder;
};

export type ReaderProgressWrite = Readonly<{
  userId: string;
  chapterId: string;
  expectedVersion: number;
  locator: Prisma.InputJsonValue;
  percentage: number;
  completedAt: Date | null;
  lastCommandId: string;
  lastCommandHash: string;
  acceptedOrder: bigint;
  updatedAt: Date;
}>;

/**
 * Creates the reader's first position for a Chapter. The row is created once per
 * account and Chapter, so a second first save cannot multiply the state.
 */
export const createReaderProgress = async (
  transaction: ReaderReadClient,
  write: ReaderProgressWrite,
): Promise<ReaderProgressRow> =>
  transaction.readingProgress.create({
    data: {
      userId: write.userId,
      chapterId: write.chapterId,
      version: 1,
      locator: write.locator,
      percentage: write.percentage,
      completedAt: write.completedAt,
      lastCommandId: write.lastCommandId,
      lastCommandHash: write.lastCommandHash,
      acceptedOrder: write.acceptedOrder,
      updatedAt: write.updatedAt,
    },
    select: READER_PROGRESS_SELECT,
  });

/**
 * Updates the reader's position only when the stored version is still the base
 * version of the command. A stale competitor therefore writes nothing.
 */
export const updateReaderProgress = async (
  transaction: ReaderReadClient,
  write: ReaderProgressWrite,
): Promise<ReaderProgressRow | null> => {
  const updated = await transaction.readingProgress.updateMany({
    where: {
      userId: write.userId,
      chapterId: write.chapterId,
      version: write.expectedVersion,
    },
    data: {
      version: write.expectedVersion + 1,
      locator: write.locator,
      percentage: write.percentage,
      completedAt: write.completedAt,
      lastCommandId: write.lastCommandId,
      lastCommandHash: write.lastCommandHash,
      acceptedOrder: write.acceptedOrder,
      updatedAt: write.updatedAt,
    },
  });
  if (updated.count === 0) return null;
  return transaction.readingProgress.findUnique({
    where: {
      userId_chapterId: { userId: write.userId, chapterId: write.chapterId },
    },
    select: READER_PROGRESS_SELECT,
  });
};

/**
 * Records one accepted deliberate visit. The occurrence time is the server time
 * of the acceptance, so it is never a client timestamp.
 */
export const createReaderVisit = async (
  transaction: ReaderReadClient,
  input: Readonly<{
    userId: string;
    chapterId: string;
    visitId: string;
    occurredAt: Date;
  }>,
): Promise<ReaderVisitRow> =>
  transaction.chapterOpen.create({
    data: {
      userId: input.userId,
      chapterId: input.chapterId,
      visitId: input.visitId,
      occurredAt: input.occurredAt,
    },
    select: READER_VISIT_SELECT,
  });

/**
 * The actor's own accepted visits inside a window. The lower boundary is
 * included and future occurrences are excluded, so the count is the rolling
 * window the contract defines. It is an internal source only: no public
 * destination and no individual history is exposed.
 */
export const countReaderVisitsBetween = async (
  transaction: ReaderReadClient,
  userId: string,
  since: Date,
  until: Date,
): Promise<number> =>
  transaction.chapterOpen.count({
    where: { userId, occurredAt: { gte: since, lte: until } },
  });

/**
 * The caller's own latest accepted position for each of the given Works in one
 * bounded read.
 *
 * The greatest accepted order wins per Work, so the batch is one read for every
 * Work rather than a query per card, and it never reads another account's rows.
 */
export const listReaderLatestWorkProgress = async (
  transaction: ReaderReadClient,
  userId: string,
  workIds: readonly string[],
): Promise<ReaderWorkProgressRow[]> => {
  if (workIds.length === 0) return [];
  return transaction.$queryRaw<ReaderWorkProgressRow[]>`
    SELECT DISTINCT ON (c.work_id)
      c.work_id AS "workId",
      w.slug AS "workSlug",
      c.number AS "chapterNumber",
      p.id AS "id",
      p.user_id AS "userId",
      p.chapter_id AS "chapterId",
      p.version AS "version",
      p.locator AS "locator",
      p.percentage AS "percentage",
      p.completed_at AS "completedAt",
      p.accepted_order AS "acceptedOrder",
      p.updated_at AS "updatedAt",
      p.last_command_id AS "lastCommandId",
      p.last_command_hash AS "lastCommandHash"
    FROM reading_progress p
    JOIN chapters c ON c.id = p.chapter_id
    JOIN works w ON w.id = c.work_id
    WHERE p.user_id = ${userId}::uuid AND c.work_id = ANY(${workIds}::uuid[])
    ORDER BY c.work_id, p.accepted_order DESC
  `;
};

/**
 * The eligible Chapters of a set, in one bounded read. A selected Chapter that
 * is no longer eligible is absent, so its retained history stays unavailable
 * rather than being reported as restorable.
 */
export const listReaderEligibleChapterIds = async (
  transaction: ReaderReadClient,
  chapterIds: readonly string[],
): Promise<Set<string>> => {
  if (chapterIds.length === 0) return new Set();
  const rows = await transaction.$queryRaw<{ id: string }[]>`
    SELECT c.id FROM chapters c
    WHERE c.id = ANY(${chapterIds}::uuid[]) AND ${READER_ELIGIBLE_CHAPTER_SQL}
  `;
  return new Set(rows.map(({ id }) => id));
};

/**
 * The active page facts of a set of Chapters, in one bounded read. They decide
 * whether an illustrated anchor still resolves.
 */
const READER_CHAPTER_PAGE_FACT_SELECT = {
  chapterId: true,
  id: true,
  mediaReferences: {
    where: { retiredAt: null, slot: MediaReferenceSlot.CHAPTER_PAGE },
    select: { asset: { select: { id: true } } },
    take: 1,
  },
} as const satisfies Prisma.ChapterPageSelect;

export const listReaderChapterPageFacts = async (
  transaction: ReaderReadClient,
  chapterIds: readonly string[],
): Promise<ReaderChapterPageFact[]> => {
  if (chapterIds.length === 0) return [];
  return transaction.chapterPage.findMany({
    where: {
      chapterId: { in: [...chapterIds] },
      retiredAt: null,
      mediaReferences: {
        some: {
          retiredAt: null,
          slot: MediaReferenceSlot.CHAPTER_PAGE,
          asset: {
            mediaClass: MediaClass.CHAPTER_PAGE,
            scope: MediaScope.ADMIN,
            status: MediaAssetStatus.AVAILABLE,
          },
        },
      },
    },
    select: READER_CHAPTER_PAGE_FACT_SELECT,
  });
};

/**
 * The stored canonical documents of a set of Chapters, in one bounded read. They
 * decide whether a text anchor still resolves.
 */
export const listReaderChapterDocuments = async (
  transaction: ReaderReadClient,
  chapterIds: readonly string[],
): Promise<ReaderChapterDocumentRow[]> => {
  if (chapterIds.length === 0) return [];
  return transaction.chapter.findMany({
    where: { id: { in: [...chapterIds] } },
    select: { id: true, textContent: true },
  });
};

/**
 * The reader's own latest accepted position across the Chapters of one Work.
 *
 * The selection is the greatest accepted order the database sequence assigned, so
 * the newest meaningful change wins without a second pointer and without a
 * timestamp comparison. The read is bounded by the user's ordered index.
 */
export const findReaderLatestWorkProgress = async (
  transaction: ReaderReadClient,
  userId: string,
  workId: string,
): Promise<ReaderProgressRow | null> => {
  const rows = await transaction.readingProgress.findMany({
    where: { userId, chapter: { workId } },
    orderBy: { acceptedOrder: "desc" },
    take: 1,
    select: READER_PROGRESS_SELECT,
  });
  return rows[0] ?? null;
};

/**
 * An eligible Chapter by its identity. The eligibility is the same published
 * catalog readiness the Chapter read uses, so a selected Chapter is never
 * resolved by a weaker rule.
 */
export const findReaderEligibleChapterById = async (
  transaction: ReaderReadClient,
  chapterId: string,
): Promise<ReaderChapterRow | null> => {
  const ids = await transaction.$queryRaw<{ id: string }[]>`
    SELECT c.id FROM chapters c
    WHERE c.id = ${chapterId}::uuid AND ${READER_ELIGIBLE_CHAPTER_SQL}
    LIMIT 1
  `;
  const id = ids[0]?.id;
  if (id === undefined) return null;
  return transaction.chapter.findUnique({
    where: { id },
    select: READER_CHAPTER_SELECT,
  });
};

/**
 * The stored position of one Chapter. The stored locator is the persisted JSON,
 * so it is read as it is and the reader validates it against the shared contract.
 */
export const findReaderProgress = async (
  transaction: ReaderReadClient,
  userId: string,
  chapterId: string,
): Promise<ReaderProgressRow | null> =>
  transaction.readingProgress.findUnique({
    where: { userId_chapterId: { userId, chapterId } },
    select: READER_PROGRESS_SELECT,
  });

/**
 * The reader's own accepted positions, newest accepted change first. The
 * accepted order is the database sequence value, so the selection is bounded by
 * the number of rows the reader asked for rather than by a timestamp.
 */
export const listReaderProgressByAcceptedOrder = async (
  transaction: ReaderReadClient,
  userId: string,
  limit: number,
): Promise<ReaderProgressRow[]> =>
  transaction.readingProgress.findMany({
    where: { userId },
    orderBy: { acceptedOrder: "desc" },
    take: limit,
    select: READER_PROGRESS_SELECT,
  });

/**
 * The visit fact of one visit identity. The visit identity is bound to one
 * account, so a replay of the same identity finds the same fact.
 */
export const findReaderVisit = async (
  transaction: ReaderReadClient,
  userId: string,
  visitId: string,
): Promise<ReaderVisitRow | null> =>
  transaction.chapterOpen.findUnique({
    where: { userId_visitId: { userId, visitId } },
    select: READER_VISIT_SELECT,
  });

/** Locks mutable authority before a reader command checks current eligibility. */
export const lockReaderWriteTarget = async (
  transaction: Prisma.TransactionClient,
  userId: string,
  workSlug: string,
  chapterNumber: number,
): Promise<void> => {
  const work = await transaction.work.findUnique({
    where: { slug: workSlug },
    select: { id: true },
  });
  if (work !== null) await lockReaderWorkProgress(transaction, userId, work.id);
  await transaction.$queryRaw`
    SELECT id FROM users WHERE id = ${userId}::uuid FOR SHARE
  `;
  await lockCategoryEligibilityState(transaction);
  if (work === null) return;
  await transaction.$queryRaw`
    SELECT id FROM works WHERE id = ${work.id}::uuid FOR SHARE
  `;
  await transaction.$queryRaw`
    SELECT id FROM chapters
    WHERE work_id = ${work.id}::uuid AND number = ${chapterNumber}
    FOR SHARE
  `;
  await transaction.$queryRaw`
    SELECT asset.id FROM media_assets asset
    JOIN media_references reference ON reference.asset_id = asset.id
    WHERE reference.work_id = ${work.id}::uuid
      AND reference.slot = 'work_cover' AND reference.retired_at IS NULL
    ORDER BY asset.id, reference.id
    FOR SHARE OF asset, reference
  `;
  await transaction.$queryRaw`
    SELECT page.id FROM chapter_pages page
    JOIN chapters chapter ON chapter.id = page.chapter_id
    JOIN media_references reference ON reference.chapter_page_id = page.id
    JOIN media_assets asset ON asset.id = reference.asset_id
    WHERE chapter.work_id = ${work.id}::uuid AND chapter.number = ${chapterNumber}
      AND page.retired_at IS NULL AND reference.retired_at IS NULL
    ORDER BY asset.id, reference.id, page.id
    FOR SHARE OF asset, reference, page
  `;
};
