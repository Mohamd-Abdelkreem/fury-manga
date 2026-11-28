import { notificationSchema, type NotificationEntry } from "@fury/contracts";
import {
  findAvailableDesignArtwork,
  isAvailableGiftArtwork,
} from "../appearance/appearance.rules.js";
import { notificationDestination } from "./notification-destination.js";
import type {
  NotificationRecord,
  readNotificationDestinations,
} from "./notification.queries.js";

export const mapNotificationPage = (
  rows: NotificationRecord[],
  {
    giftsByDesign,
    chaptersById,
  }: Awaited<ReturnType<typeof readNotificationDestinations>>,
): NotificationEntry[] => {
  return rows.map((notice) => {
    const fields = {
      id: notice.id,
      source: notice.sourceType,
      title: notice.title,
      message: notice.message,
      createdAt: notice.createdAt.toISOString(),
      readAt: notice.readAt?.toISOString() ?? null,
    };
    if (notice.sourceType === "chapter_publication")
      return notificationSchema.parse({
        ...fields,
        destination: notificationDestination({
          type: "chapter_publication",
          chapter: chaptersById.get(notice.destinationId) ?? null,
        }),
      });
    const gift = giftsByDesign.get(notice.destinationId) ?? null;
    const kind = notice.giftType;
    if (kind === null) throw new Error("Gift notification kind is missing.");
    const eligible = findAvailableDesignArtwork(kind, gift) !== null;
    const asset = notice.giftMediaAsset;
    return notificationSchema.parse({
      ...fields,
      gift: {
        label: notice.giftName,
        kind,
        available: eligible,
        thumbnail:
          asset && isAvailableGiftArtwork(kind, asset)
            ? `/users/me/notifications/${notice.id}/gift-thumbnail`
            : null,
      },
      destination: notificationDestination({
        type: "gift_grant",
        giftType: kind,
      }),
    });
  });
};
