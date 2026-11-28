import { randomUUID } from "node:crypto";

import type { Prisma } from "@fury/database";

import type {
  NotificationDisplay,
  NotificationSource,
} from "./notification.types.js";

export const writeNotificationOnce = async (
  transaction: Prisma.TransactionClient,
  recipientUserId: string,
  source: NotificationSource,
  display: NotificationDisplay,
): Promise<void> => {
  const gift = source.type === "gift_grant" ? source : null;
  const destinationId =
    source.type === "gift_grant" ? source.giftId : source.chapterId;
  await transaction.$executeRaw`
    INSERT INTO notifications
      (id, recipient_user_id, source_type, event_id, destination_id, title, message, gift_name, gift_type, gift_media_asset_id)
    VALUES (${randomUUID()}::uuid, ${recipientUserId}::uuid, ${source.type}::notification_source_type,
      ${source.eventId}::uuid, ${destinationId}::uuid, ${display.title}, ${display.message},
      ${gift?.giftName ?? null}, ${gift?.giftType ?? null}::gift_type, ${gift?.giftMediaAssetId ?? null}::uuid)
    ON CONFLICT (recipient_user_id, source_type, event_id) DO NOTHING
  `;
};
