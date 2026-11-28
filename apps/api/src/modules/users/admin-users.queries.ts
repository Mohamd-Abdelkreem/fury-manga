import { ADMIN_USER_DETAIL_LIMIT, type AdminUserQuery } from "@fury/contracts";
import { Prisma, UserRole, UserStatus } from "@fury/database";

import type { PaginationQuery } from "../../core/pagination/index.js";

const activeGrant = { revokedAt: null } satisfies Prisma.GiftGrantWhereInput;

const userRow = {
  id: true,
  fullName: true,
  email: true,
  role: true,
  status: true,
  statusVersion: true,
  createdAt: true,
  _count: { select: { receivedGiftGrants: { where: activeGrant } } },
} satisfies Prisma.UserSelect;
export type AdminUserRecord = Prisma.UserGetPayload<{ select: typeof userRow }>;

const statuses = {
  active: UserStatus.ACTIVE,
  suspended: UserStatus.SUSPENDED,
  pending_verification: UserStatus.PENDING_VERIFICATION,
} as const;
const roles = { admin: UserRole.ADMIN, user: UserRole.USER } as const;

export const readAdminUserPage = async (
  transaction: Prisma.TransactionClient,
  query: AdminUserQuery,
  pagination: PaginationQuery,
) => {
  const search = query.search?.replace(/[\\%_]/gu, "\\$&");
  const where: Prisma.UserWhereInput = {
    ...(search
      ? {
          OR: [
            { fullName: { contains: search, mode: "insensitive" } },
            { email: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
    ...(query.status ? { status: statuses[query.status] } : {}),
    ...(query.role ? { role: roles[query.role] } : {}),
    ...(query.gifts === "has_gifts"
      ? { receivedGiftGrants: { some: activeGrant } }
      : {}),
    ...(query.gifts === "no_gifts"
      ? { receivedGiftGrants: { none: activeGrant } }
      : {}),
  };
  const items = await transaction.user.findMany({
    where,
    select: userRow,
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    skip: pagination.skip,
    take: pagination.take,
  });
  const total = await transaction.user.count({ where });
  const active = await transaction.user.count({
    where: { status: UserStatus.ACTIVE },
  });
  const suspended = await transaction.user.count({
    where: { status: UserStatus.SUSPENDED },
  });
  const hasGifts = await transaction.user.count({
    where: { receivedGiftGrants: { some: activeGrant } },
  });
  return { items, total, counts: { active, suspended, hasGifts } };
};

export const readLastAccountActivity = async (
  transaction: Prisma.TransactionClient,
  userIds: string[],
) => {
  if (userIds.length === 0) return new Map<string, Date | null>();
  const rows = await transaction.$queryRaw<
    { id: string; last_active_at: Date | null }[]
  >`
    SELECT u.id, GREATEST(
      (SELECT max(occurred_at) FROM chapter_opens WHERE user_id = u.id),
      (SELECT max(updated_at) FROM reading_progress WHERE user_id = u.id),
      (SELECT max(saved_at) FROM bookmarks WHERE user_id = u.id),
      (SELECT max(updated_at) FROM work_ratings WHERE user_id = u.id),
      (SELECT max(created_at) FROM community_comments WHERE author_id = u.id),
      (SELECT max(decided_at) FROM community_command_receipts WHERE actor_id = u.id
        AND state = 'committed' AND operation IN ('createComment', 'editComment', 'deleteOwnComment', 'setLike', 'fileReport'))
    ) AS last_active_at
    FROM users u WHERE u.id IN (${Prisma.join(userIds.map((id) => Prisma.sql`${id}::uuid`))})
  `;
  return new Map(rows.map(({ id, last_active_at }) => [id, last_active_at]));
};

export const findAdminUser = (
  transaction: Prisma.TransactionClient,
  id: string,
) => transaction.user.findUnique({ where: { id }, select: userRow });

const person = { id: true, fullName: true } satisfies Prisma.UserSelect;

export const readAdminUserHistory = async (
  transaction: Prisma.TransactionClient,
  userId: string,
) => {
  const account = await transaction.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      bookmarks: {
        take: ADMIN_USER_DETAIL_LIMIT,
        orderBy: [{ savedAt: "desc" }, { workId: "asc" }],
        select: {
          savedAt: true,
          work: {
            select: {
              id: true,
              title: true,
              slug: true,
              publicationStatus: true,
              _count: { select: { chapters: true } },
            },
          },
        },
      },
      readingProgress: {
        take: ADMIN_USER_DETAIL_LIMIT,
        orderBy: { acceptedOrder: "desc" },
        select: {
          updatedAt: true,
          chapter: {
            select: {
              id: true,
              title: true,
              number: true,
              work: { select: { id: true, title: true } },
            },
          },
        },
      },
      receivedGiftGrants: {
        where: activeGrant,
        take: ADMIN_USER_DETAIL_LIMIT,
        orderBy: [{ grantedAt: "desc" }, { id: "asc" }],
        select: {
          id: true,
          giftId: true,
          grantedAt: true,
          reason: true,
          grantedBy: { select: { fullName: true } },
          gift: { select: { name: true, type: true } },
        },
      },
      receivedAdminNotes: {
        take: ADMIN_USER_DETAIL_LIMIT,
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        select: {
          id: true,
          createdAt: true,
          content: true,
          actor: { select: person },
        },
      },
      receivedStatusEvents: {
        take: ADMIN_USER_DETAIL_LIMIT,
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        select: {
          id: true,
          createdAt: true,
          status: true,
          reason: true,
          version: true,
          actor: { select: person },
        },
      },
      _count: {
        select: {
          bookmarks: true,
          readingProgress: true,
          receivedGiftGrants: { where: activeGrant },
          receivedAdminNotes: true,
          receivedStatusEvents: true,
        },
      },
    },
  });
  const discussion = { comment: { authorId: userId } };
  const events = await transaction.moderationEvent.findMany({
    where: discussion,
    take: ADMIN_USER_DETAIL_LIMIT,
    orderBy: [{ at: "desc" }, { id: "asc" }],
    select: {
      id: true,
      commentId: true,
      at: true,
      kind: true,
      fromState: true,
      toState: true,
      reason: true,
      note: true,
      actor: { select: person },
    },
  });
  const discussionTotal = await transaction.moderationEvent.count({
    where: discussion,
  });
  return { ...account, events, discussionTotal };
};

export type UserHistory = Awaited<ReturnType<typeof readAdminUserHistory>>;

export const lockAdminUserSubject = (
  transaction: Prisma.TransactionClient,
  userId: string,
) =>
  transaction.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid AND role = 'USER' FOR UPDATE`;

export const recordAdminUserNote = async (
  transaction: Prisma.TransactionClient,
  note: { id: string; userId: string; actorId: string; content: string },
) => {
  // The immutable note is also the receipt. A conflicting payload cannot replace it.
  await transaction.adminUserNote.createMany({
    data: [note],
    skipDuplicates: true,
  });
  return transaction.adminUserNote.findUnique({
    where: note,
    select: {
      id: true,
      content: true,
      createdAt: true,
      actor: { select: person },
    },
  });
};

export const countActiveAccounts = (transaction: Prisma.TransactionClient) =>
  transaction.user.count({
    where: { status: UserStatus.ACTIVE, emailVerifiedAt: { not: null } },
  });
