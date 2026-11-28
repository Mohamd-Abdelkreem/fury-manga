import type { DiscussionTargetInput } from "@fury/contracts";
import { CommentVisibility, type Prisma } from "@fury/database";

import type { PaginationQuery } from "../../core/pagination/index.js";
import {
  PUBLIC_READY_WORK_SQL,
  READER_ELIGIBLE_CHAPTER_SQL,
  lockCategoryEligibilityState,
  lockDiscussionTargetAuthority,
} from "../content/content.queries.js";
import { CommunityUnavailableException } from "./community.errors.js";
import { ACTIVE_REPORT_STATUSES } from "./community.rules.js";
import type { DiscussionTarget } from "./community.types.js";

type Transaction = Prisma.TransactionClient;

const PUBLIC_DISCUSSION_SELECT = {
  id: true,
  body: true,
  authorId: true,
  createdAt: true,
  author: { select: { fullName: true } },
  _count: { select: { likes: { where: { liked: true } } } },
} satisfies Prisma.CommentSelect;

const COMMENT_ORDER = [
  { createdAt: "desc" },
  { id: "desc" },
] satisfies Prisma.CommentOrderByWithRelationInput[];

export const readCommunityAccount = (
  transaction: Transaction,
  actorId: string,
) =>
  transaction.user.findUnique({
    where: { id: actorId },
    select: { status: true, emailVerifiedAt: true, role: true },
  });

export const findEligibleDiscussionTarget = async (
  transaction: Transaction,
  target: DiscussionTargetInput,
): Promise<DiscussionTarget | null> => {
  if (target.kind === "work") {
    const [work] = await transaction.$queryRaw<
      { workId: string; workSlug: string }[]
    >`
      SELECT w.id AS "workId", w.slug AS "workSlug" FROM works w
      WHERE w.slug = ${target.workSlug} AND ${PUBLIC_READY_WORK_SQL}
    `;
    return work === undefined ? null : { kind: "work", ...work };
  }
  const [chapter] = await transaction.$queryRaw<
    {
      workId: string;
      workSlug: string;
      chapterId: string;
    }[]
  >`
    SELECT w.id AS "workId", w.slug AS "workSlug", c.id AS "chapterId"
    FROM chapters c JOIN works w ON w.id = c.work_id
    WHERE w.slug = ${target.workSlug} AND c.id = ${target.chapterId}::uuid
      AND ${READER_ELIGIBLE_CHAPTER_SQL}
  `;
  return chapter === undefined ? null : { kind: "chapter", ...chapter };
};

export const discussionTargetColumns = (
  target: DiscussionTarget,
): { workId: string } | { chapterId: string } =>
  target.kind === "work"
    ? { workId: target.workId }
    : { chapterId: target.chapterId };

const visibleDiscussionWhere = (
  target: DiscussionTarget,
): Prisma.CommentWhereInput => ({
  ...discussionTargetColumns(target),
  visibility: CommentVisibility.visible,
});

export const countDiscussionComments = (
  transaction: Transaction,
  target: DiscussionTarget,
) => transaction.comment.count({ where: visibleDiscussionWhere(target) });

export const readPublicDiscussionPage = (
  transaction: Transaction,
  target: DiscussionTarget,
  page: PaginationQuery,
) =>
  transaction.comment.findMany({
    where: visibleDiscussionWhere(target),
    orderBy: COMMENT_ORDER,
    skip: page.skip,
    take: page.take,
    select: PUBLIC_DISCUSSION_SELECT,
  });

export const readViewerDiscussionPage = (
  transaction: Transaction,
  target: DiscussionTarget,
  page: PaginationQuery,
  actorId: string,
) =>
  transaction.comment.findMany({
    where: visibleDiscussionWhere(target),
    orderBy: COMMENT_ORDER,
    skip: page.skip,
    take: page.take,
    select: {
      ...PUBLIC_DISCUSSION_SELECT,
      authorId: true,
      version: true,
      likes: {
        where: { userId: actorId },
        select: { liked: true, version: true },
      },
      reports: {
        where: {
          reporterId: actorId,
          status: { in: [...ACTIVE_REPORT_STATUSES] },
        },
        select: { id: true },
      },
    },
  });

export const lockEligibleDiscussionTarget = async (
  transaction: Transaction,
  target: DiscussionTarget,
): Promise<void> => {
  await lockCategoryEligibilityState(transaction);
  await lockDiscussionTargetAuthority(
    transaction,
    target.workId,
    target.kind === "chapter" ? { id: target.chapterId } : null,
  );
  const current = await findEligibleDiscussionTarget(transaction, target);
  if (current === null || current.workId !== target.workId)
    throw new CommunityUnavailableException();
};

export const findCommentDiscussionTarget = async (
  transaction: Transaction,
  commentId: string,
): Promise<DiscussionTarget | null> => {
  const [target] = await transaction.$queryRaw<
    { workId: string; workSlug: string; chapterId: string | null }[]
  >`
    SELECT w.id AS "workId", w.slug AS "workSlug", cm.chapter_id AS "chapterId"
    FROM community_comments cm LEFT JOIN chapters c ON c.id = cm.chapter_id
    JOIN works w ON w.id = COALESCE(cm.work_id, c.work_id)
    WHERE cm.id = ${commentId}::uuid
  `;
  if (target === undefined) return null;
  const { workId, workSlug, chapterId } = target;
  return chapterId === null
    ? { kind: "work", workId, workSlug }
    : { kind: "chapter", workId, workSlug, chapterId };
};

export const lockDiscussionComment = async (
  transaction: Transaction,
  commentId: string,
) => {
  const [comment] = await transaction.$queryRaw<
    {
      id: string;
      authorId: string;
      body: string;
      version: number;
      visibility: CommentVisibility;
    }[]
  >`
    SELECT id, author_id AS "authorId", body, version, visibility
    FROM community_comments WHERE id = ${commentId}::uuid FOR UPDATE
  `;
  return comment ?? null;
};

export const findActiveCommunityReport = (
  transaction: Transaction,
  commentId: string,
  actorId: string,
) =>
  transaction.commentReport.findFirst({
    where: {
      commentId,
      reporterId: actorId,
      status: { in: [...ACTIVE_REPORT_STATUSES] },
    },
    select: { id: true },
  });

export const changeVisibleComment = (
  transaction: Transaction,
  comment: { id: string; version: number },
  change:
    { body: string } | { visibility: typeof CommentVisibility.author_deleted },
  updatedAt: Date,
) =>
  transaction.comment.updateMany({
    where: {
      id: comment.id,
      version: comment.version,
      visibility: CommentVisibility.visible,
    },
    data: { ...change, updatedAt, version: { increment: 1 } },
  });
