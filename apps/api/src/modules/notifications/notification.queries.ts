import { Prisma } from "@fury/database";

import type { NotificationListQuery } from "@fury/contracts";

import { appearanceDesignSelection } from "../appearance/appearance.queries.js";
import { READER_ELIGIBLE_CHAPTER_SQL } from "../content/content.queries.js";

const giftMediaSelection = appearanceDesignSelection.mediaAsset;

const notificationSelection = {
  id: true,
  sourceType: true,
  destinationId: true,
  title: true,
  message: true,
  giftName: true,
  giftType: true,
  giftMediaAsset: giftMediaSelection,
  createdAt: true,
  readAt: true,
} satisfies Prisma.NotificationSelect;
export type NotificationRecord = Prisma.NotificationGetPayload<{
  select: typeof notificationSelection;
}>;

export const countUnreadNotifications = (
  transaction: Pick<Prisma.TransactionClient, "notification">,
  actorId: string,
) =>
  transaction.notification.count({
    where: { recipientUserId: actorId, readAt: null },
  });

export const readGiftNotificationThumbnail = (
  transaction: Prisma.TransactionClient,
  actorId: string,
  id: string,
) =>
  transaction.notification.findFirst({
    where: { id, recipientUserId: actorId, sourceType: "gift_grant" },
    select: { giftType: true, giftMediaAsset: giftMediaSelection },
  });

export const readNotificationPage = (
  transaction: Prisma.TransactionClient,
  actorId: string,
  { page, limit }: NotificationListQuery,
) =>
  transaction.notification.findMany({
    where: { recipientUserId: actorId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: notificationSelection,
    skip: (page - 1) * limit,
    take: limit,
  });

const readActiveNotificationGifts = (
  transaction: Prisma.TransactionClient,
  actorId: string,
  designIds: string[],
) =>
  transaction.giftGrant.findMany({
    where: { giftId: { in: designIds }, userId: actorId, revokedAt: null },
    select: { gift: { select: appearanceDesignSelection } },
  });

const readNotificationChapters = (
  transaction: Prisma.TransactionClient,
  chapterIds: string[],
) => transaction.$queryRaw<{ id: string; workSlug: string; segment: string }[]>`
  SELECT c.id, w.slug AS "workSlug", trim_scale(c.number)::text AS segment
  FROM chapters c JOIN works w ON w.id = c.work_id
  WHERE c.id IN (${Prisma.join(chapterIds.map((id) => Prisma.sql`${id}::uuid`))})
  AND ${READER_ELIGIBLE_CHAPTER_SQL}
`;

export const markNotificationRead = (
  transaction: Prisma.TransactionClient,
  actorId: string,
  notificationId: string,
) => transaction.$executeRaw`
  UPDATE notifications SET read_at = greatest(created_at, clock_timestamp())
  WHERE recipient_user_id = ${actorId}::uuid AND id = ${notificationId}::uuid AND read_at IS NULL
`;

export const markNotificationsThroughSnapshot = (
  transaction: Prisma.TransactionClient,
  actorId: string,
  snapshot: string,
) => transaction.$executeRaw`
  UPDATE notifications SET read_at = greatest(created_at, statement_timestamp())
  WHERE recipient_user_id = ${actorId}::uuid AND read_at IS NULL
    AND pg_visible_in_snapshot(delivery_xid, ${snapshot}::pg_snapshot)
`;

export const readNotificationDestinations = async (
  transaction: Prisma.TransactionClient,
  actorId: string,
  rows: NotificationRecord[],
) => {
  const designIds = Array.from(
    new Set(
      rows
        .filter(({ sourceType }) => sourceType === "gift_grant")
        .map(({ destinationId }) => destinationId),
    ),
  );
  const chapterIds = rows
    .filter(({ sourceType }) => sourceType === "chapter_publication")
    .map(({ destinationId }) => destinationId);
  const gifts = designIds.length
    ? await readActiveNotificationGifts(transaction, actorId, designIds)
    : [];
  const chapters = chapterIds.length
    ? await readNotificationChapters(transaction, chapterIds)
    : [];
  return {
    giftsByDesign: new Map(gifts.map(({ gift }) => [gift.id, gift])),
    chaptersById: new Map(chapters.map((chapter) => [chapter.id, chapter])),
  };
};
