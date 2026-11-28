import { NotificationSourceType, type Prisma } from "@fury/database";

export const giftGrantSelection = {
  id: true,
  giftId: true,
  userId: true,
  grantedByUserId: true,
  reason: true,
  grantedAt: true,
  revokedAt: true,
  revokedByUserId: true,
  revocationReason: true,
  gift: { select: { name: true, type: true } },
  recipient: { select: { fullName: true, email: true } },
  grantedBy: { select: { fullName: true } },
} satisfies Prisma.GiftGrantSelect;

export type SelectedGiftGrant = Prisma.GiftGrantGetPayload<{
  select: typeof giftGrantSelection;
}>;

export const giftGrantNotices = async (
  transaction: Prisma.TransactionClient,
  grants: readonly SelectedGiftGrant[],
) => {
  const notices = await transaction.notification.findMany({
    where: {
      sourceType: NotificationSourceType.gift_grant,
      eventId: { in: grants.map(({ id }) => id) },
    },
    select: {
      eventId: true,
      recipientUserId: true,
      title: true,
      message: true,
      giftName: true,
      giftType: true,
    },
  });
  return new Map(
    notices.map((notice) => [
      `${notice.eventId}:${notice.recipientUserId}`,
      notice,
    ]),
  );
};

export type GiftGrantNotices = Awaited<ReturnType<typeof giftGrantNotices>>;
