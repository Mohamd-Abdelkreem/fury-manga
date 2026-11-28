import type {
  ListAdminCommentsInput,
  ListAdminReportsInput,
  ListFilterChoicesInput,
  ResolveReportsInput,
} from "@fury/contracts";
import {
  type CommentReportOutcome,
  CommentReportStatus,
  CommentVisibility,
  ModerationEventKind,
  Prisma,
} from "@fury/database";

import type { PaginationQuery } from "../../core/pagination/index.js";
import { CommunityCommandConflictException } from "./community.errors.js";
import { ACTIVE_REPORT_STATUSES } from "./community.rules.js";

type Transaction = Prisma.TransactionClient;

const PERSON_SELECT = { id: true, fullName: true } satisfies Prisma.UserSelect;
const WORK_SELECT = {
  id: true,
  title: true,
  slug: true,
} satisfies Prisma.WorkSelect;
const TARGET_SELECT = {
  work: { select: WORK_SELECT },
  chapter: {
    select: {
      id: true,
      number: true,
      title: true,
      work: { select: WORK_SELECT },
    },
  },
} satisfies Prisma.CommentSelect;
const COMMENT_SELECT = {
  ...TARGET_SELECT,
  id: true,
  version: true,
  visibility: true,
  body: true,
  createdAt: true,
  updatedAt: true,
  author: { select: PERSON_SELECT },
  _count: { select: { likes: { where: { liked: true } }, reports: true } },
} satisfies Prisma.CommentSelect;
const REPORT_SELECT = {
  id: true,
  commentId: true,
  version: true,
  status: true,
  reason: true,
  createdAt: true,
  reportedBody: true,
  reporter: { select: PERSON_SELECT },
  comment: { select: { ...TARGET_SELECT, author: { select: PERSON_SELECT } } },
} satisfies Prisma.CommentReportSelect;

const COMMENT_ORDER = [
  { createdAt: "desc" },
  { id: "desc" },
] satisfies Prisma.CommentOrderByWithRelationInput[];
const REPORT_ORDER = [
  { createdAt: "desc" },
  { id: "desc" },
] satisfies Prisma.CommentReportOrderByWithRelationInput[];

const COMMENT_TARGET_JOINS = Prisma.sql`
  LEFT JOIN chapters ch ON ch.id = c.chapter_id
  JOIN works w ON w.id = COALESCE(c.work_id, ch.work_id)
`;
const COMMENTS_SOURCE = Prisma.sql`
  FROM community_comments c
  JOIN users au ON au.id = c.author_id
  ${COMMENT_TARGET_JOINS}
`;
const REPORTS_SOURCE = Prisma.sql`
  FROM community_comment_reports r
  JOIN community_comments c ON c.id = r.comment_id
  JOIN users au ON au.id = c.author_id
  JOIN users reporter ON reporter.id = r.reporter_id
  ${COMMENT_TARGET_JOINS}
`;
const HAS_REPORTS = Prisma.sql`EXISTS (SELECT 1 FROM community_comment_reports filing WHERE filing.comment_id = c.id)`;

const literalSearchPattern = (search: string): string =>
  "%" + search.replace(/[\\%_]/gu, "\\$&") + "%";

const commentSearchPredicate = (
  selection: ListAdminCommentsInput,
): Prisma.Sql => {
  const filters = [Prisma.sql`TRUE`];
  const { workId, chapterId, visibility, reported, q } = selection;
  if (workId !== undefined) filters.push(Prisma.sql`w.id = ${workId}::uuid`);
  if (chapterId !== undefined)
    filters.push(Prisma.sql`ch.id = ${chapterId}::uuid`);
  if (visibility !== undefined)
    filters.push(
      Prisma.sql`c.visibility = ${visibility}::community_comment_visibility`,
    );
  if (reported !== undefined)
    filters.push(reported ? HAS_REPORTS : Prisma.sql`NOT ${HAS_REPORTS}`);
  if (q) {
    const search = literalSearchPattern(q);
    filters.push(Prisma.sql`
      (c.body ILIKE ${search} OR au.full_name ILIKE ${search} OR au.id::text ILIKE ${search}
       OR w.title ILIKE ${search} OR ch.number::text ILIKE ${search})
    `);
  }
  return Prisma.sql`WHERE ${Prisma.join(filters, " AND ")}`;
};

const reportSearchPredicate = (
  selection: ListAdminReportsInput,
): Prisma.Sql => {
  const filters = [Prisma.sql`TRUE`];
  const { commentId, status, reason, q } = selection;
  if (commentId !== undefined)
    filters.push(Prisma.sql`r.comment_id = ${commentId}::uuid`);
  if (status !== undefined)
    filters.push(Prisma.sql`r.status = ${status}::community_report_status`);
  if (reason !== undefined)
    filters.push(Prisma.sql`r.reason = ${reason}::community_report_reason`);
  if (q) {
    const search = literalSearchPattern(q);
    filters.push(Prisma.sql`
      (reporter.full_name ILIKE ${search} OR au.full_name ILIKE ${search}
       OR w.title ILIKE ${search} OR r.description ILIKE ${search} OR r.id::text ILIKE ${search})
    `);
  }
  return Prisma.sql`WHERE ${Prisma.join(filters, " AND ")}`;
};

const countSelection = async (
  transaction: Transaction,
  selection: Prisma.Sql,
): Promise<number> => {
  const [count] = await transaction.$queryRaw<
    { total: bigint }[]
  >`SELECT count(*) AS total ${selection}`;
  return Number(count?.total ?? 0n);
};

export const searchModerationComments = async (
  transaction: Transaction,
  selection: ListAdminCommentsInput,
  page: PaginationQuery,
) => {
  const filtered = Prisma.sql`${COMMENTS_SOURCE} ${commentSearchPredicate(selection)}`;
  const total = await countSelection(transaction, filtered);
  if (page.skip >= total) return { total, comments: [] };
  const ids = await transaction.$queryRaw<{ id: string }[]>`
    SELECT c.id ${filtered} ORDER BY c.created_at DESC, c.id DESC LIMIT ${page.take} OFFSET ${page.skip}
  `;
  const comments = await transaction.comment.findMany({
    where: { id: { in: ids.map(({ id }) => id) } },
    select: COMMENT_SELECT,
    orderBy: COMMENT_ORDER,
  });
  return { total, comments };
};

export const searchModerationReports = async (
  transaction: Transaction,
  selection: ListAdminReportsInput,
  page: PaginationQuery,
) => {
  const filtered = Prisma.sql`${REPORTS_SOURCE} ${reportSearchPredicate(selection)}`;
  const total = await countSelection(transaction, filtered);
  if (page.skip >= total) return { total, reports: [] };
  const ids = await transaction.$queryRaw<{ id: string }[]>`
    SELECT r.id ${filtered} ORDER BY r.created_at DESC, r.id DESC LIMIT ${page.take} OFFSET ${page.skip}
  `;
  const reports = await transaction.commentReport.findMany({
    where: { id: { in: ids.map(({ id }) => id) } },
    select: REPORT_SELECT,
    orderBy: REPORT_ORDER,
  });
  return { total, reports };
};

export const readModerationCommentTotals = async (transaction: Transaction) => {
  const [totals] = await transaction.$queryRaw<
    {
      total: bigint;
      visible: bigint;
      hidden: bigint;
      authorDeleted: bigint;
      reported: bigint;
    }[]
  >`
    SELECT count(*) AS total, count(*) FILTER (WHERE visibility = 'visible') AS visible,
      count(*) FILTER (WHERE visibility = 'hidden') AS hidden,
      count(*) FILTER (WHERE visibility = 'author_deleted') AS "authorDeleted",
      count(*) FILTER (WHERE ${HAS_REPORTS}) AS reported
    FROM community_comments c
  `;
  if (totals === undefined)
    throw new Error("Missing community comment aggregates.");
  return {
    total: Number(totals.total),
    visible: Number(totals.visible),
    hidden: Number(totals.hidden),
    authorDeleted: Number(totals.authorDeleted),
    reported: Number(totals.reported),
  };
};

export const readModerationReportTotals = async (transaction: Transaction) => {
  const statuses = await transaction.commentReport.groupBy({
    by: ["status"],
    _count: { _all: true },
  });
  const counts = new Map(
    statuses.map(({ status, _count }) => [status, _count._all]),
  );
  return {
    open: counts.get(CommentReportStatus.open) ?? 0,
    underReview: counts.get(CommentReportStatus.under_review) ?? 0,
    resolved: counts.get(CommentReportStatus.resolved) ?? 0,
    dismissed: counts.get(CommentReportStatus.dismissed) ?? 0,
  };
};

export const readModerationComment = (
  transaction: Transaction,
  commentId: string,
) =>
  transaction.comment.findUnique({
    where: { id: commentId },
    select: COMMENT_SELECT,
  });

export const readModerationReport = (
  transaction: Transaction,
  reportId: string,
) =>
  transaction.commentReport.findUnique({
    where: { id: reportId },
    select: {
      ...REPORT_SELECT,
      description: true,
      reportedCommentVersion: true,
      outcome: true,
      resolutionNote: true,
      closedAt: true,
      closer: { select: PERSON_SELECT },
      comment: { select: COMMENT_SELECT },
    },
  });

export const readModerationHideReason = async (
  transaction: Transaction,
  commentId: string,
  version: number,
) => {
  const hide = await transaction.moderationEvent.findFirst({
    where: {
      commentId,
      reportId: null,
      kind: ModerationEventKind.hide,
      version,
    },
    select: { reason: true },
  });
  return hide?.reason ?? null;
};

export const readModerationHistory = async (
  transaction: Transaction,
  commentId: string,
  page: PaginationQuery,
) => {
  const where = { commentId };
  const total = await transaction.moderationEvent.count({ where });
  if (page.skip >= total) return { total, events: [] };
  const events = await transaction.moderationEvent.findMany({
    where,
    orderBy: [{ at: "desc" }, { id: "desc" }],
    skip: page.skip,
    take: page.take,
    select: {
      id: true,
      kind: true,
      actor: { select: PERSON_SELECT },
      at: true,
      commentId: true,
      reportId: true,
      fromState: true,
      toState: true,
      reason: true,
      outcome: true,
      note: true,
    },
  });
  return { total, events };
};

const workChoices = (selection: ListFilterChoicesInput): Prisma.Sql => {
  const work =
    selection.workId === undefined
      ? Prisma.empty
      : Prisma.sql`AND w.id = ${selection.workId}::uuid`;
  const search = selection.q
    ? Prisma.sql`AND w.title ILIKE ${literalSearchPattern(selection.q)}`
    : Prisma.empty;
  return Prisma.sql`
    FROM works w WHERE (
      EXISTS (SELECT 1 FROM community_comments c WHERE c.work_id = w.id)
      OR EXISTS (SELECT 1 FROM chapters ch JOIN community_comments c ON c.chapter_id = ch.id WHERE ch.work_id = w.id)
    ) ${work} ${search}
  `;
};

const chapterChoices = (
  selection: Extract<ListFilterChoicesInput, { kind: "chapter" }>,
): Prisma.Sql => {
  const search = selection.q
    ? Prisma.sql`AND ch.title ILIKE ${literalSearchPattern(selection.q)}`
    : Prisma.empty;
  return Prisma.sql`
    FROM chapters ch WHERE ch.work_id = ${selection.workId}::uuid
      AND EXISTS (SELECT 1 FROM community_comments c WHERE c.chapter_id = ch.id) ${search}
  `;
};

export const readModerationFilterChoices = async (
  transaction: Transaction,
  selection: ListFilterChoicesInput,
  page: PaginationQuery,
) => {
  const source =
    selection.kind === "work"
      ? workChoices(selection)
      : chapterChoices(selection);
  const total = await countSelection(transaction, source);
  if (page.skip >= total) return { total, items: [] };
  const fields =
    selection.kind === "work"
      ? Prisma.sql`w.id, w.title, w.slug, NULL::integer AS number`
      : Prisma.sql`ch.id, ch.title, NULL::text AS slug, ch.number`;
  const items = await transaction.$queryRaw<
    (
      | { id: string; title: string; slug: string; number: null }
      | { id: string; title: string; slug: null; number: number }
    )[]
  >`
    SELECT ${fields} ${source} ORDER BY title, id LIMIT ${page.take} OFFSET ${page.skip}
  `;
  return { total, items };
};

export const findModerationReportParent = (
  transaction: Transaction,
  reportId: string,
) =>
  transaction.commentReport.findUnique({
    where: { id: reportId },
    select: { commentId: true },
  });

export type LockedModerationReport = Readonly<{
  id: string;
  version: number;
  status: CommentReportStatus;
}>;

export const lockModerationReports = (
  transaction: Transaction,
  commentId: string,
  reportIds: readonly string[],
): Promise<LockedModerationReport[]> =>
  transaction.$queryRaw<LockedModerationReport[]>`
    SELECT id, version, status FROM community_comment_reports
    WHERE comment_id = ${commentId}::uuid AND id IN (${Prisma.join(reportIds.map((id) => Prisma.sql`${id}::uuid`))})
    ORDER BY id FOR UPDATE
  `;

export type ModerationAudit = Readonly<{
  actorId: string;
  commandId: string;
  at: Date;
}>;
export type ReportDisposition =
  | {
      status: typeof CommentReportStatus.under_review;
      outcome: null;
      note: null;
    }
  | {
      status: typeof CommentReportStatus.dismissed;
      outcome: typeof CommentReportOutcome.no_violation;
      note: string | null;
    }
  | {
      status: typeof CommentReportStatus.resolved;
      outcome: ResolveReportsInput["outcome"];
      note: string | null;
    };

const REPORT_EVENT_KIND = {
  [CommentReportStatus.under_review]: ModerationEventKind.review,
  [CommentReportStatus.dismissed]: ModerationEventKind.dismiss,
  [CommentReportStatus.resolved]: ModerationEventKind.resolve,
} as const;

export const writeReportDispositions = async (
  transaction: Transaction,
  commentId: string,
  reports: readonly LockedModerationReport[],
  decision: ReportDisposition & ModerationAudit,
): Promise<void> => {
  const { actorId, commandId, at, status, outcome, note } = decision;
  const updated = await transaction.commentReport.updateMany({
    where: {
      commentId,
      status: { in: [...ACTIVE_REPORT_STATUSES] },
      OR: reports.map(({ id, version }) => ({ id, version })),
    },
    data: {
      status,
      outcome,
      resolutionNote: note,
      updatedAt: at,
      closedBy: status === CommentReportStatus.under_review ? null : actorId,
      closedAt: status === CommentReportStatus.under_review ? null : at,
      version: { increment: 1 },
    },
  });
  if (updated.count !== reports.length)
    throw new CommunityCommandConflictException("COMMUNITY_STALE");
  await transaction.moderationEvent.createMany({
    data: reports.map((report) => ({
      actorId,
      commandId,
      at,
      commentId,
      reportId: report.id,
      kind: REPORT_EVENT_KIND[status],
      fromState: report.status,
      toState: status,
      version: report.version + 1,
      outcome,
      note,
    })),
  });
};

export const writeModerationVisibility = async (
  transaction: Transaction,
  comment: {
    id: string;
    version: number;
    visibility:
      typeof CommentVisibility.visible | typeof CommentVisibility.hidden;
  },
  decision: ModerationAudit &
    (
      | { visibility: typeof CommentVisibility.hidden; reason: string }
      | { visibility: typeof CommentVisibility.visible; reason: null }
    ),
): Promise<number> => {
  const { actorId, commandId, at, reason, visibility } = decision;
  const updated = await transaction.comment.updateMany({
    where: {
      id: comment.id,
      version: comment.version,
      visibility: comment.visibility,
    },
    data: { visibility, updatedAt: at, version: { increment: 1 } },
  });
  if (updated.count !== 1)
    throw new CommunityCommandConflictException("COMMUNITY_STALE");
  const version = comment.version + 1;
  await transaction.moderationEvent.create({
    data: {
      actorId,
      commandId,
      at,
      commentId: comment.id,
      version,
      kind:
        visibility === CommentVisibility.hidden
          ? ModerationEventKind.hide
          : ModerationEventKind.restore,
      fromState: comment.visibility,
      toState: visibility,
      reason,
    },
  });
  return version;
};

export const countUnresolvedReports = (transaction: Transaction) =>
  transaction.commentReport.count({
    where: { status: { in: [...ACTIVE_REPORT_STATUSES] } },
  });
