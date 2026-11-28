import { randomUUID } from "node:crypto";

import { Prisma } from "@fury/database";

import { READER_ELIGIBLE_CHAPTER_SQL } from "../content/content.queries.js";

import type {
  NotificationDisplay,
  NotificationSource,
} from "./notification.types.js";

const insertNotificationRows = (
  transaction: Prisma.TransactionClient,
  rows: Prisma.Sql,
) => transaction.$executeRaw`
  INSERT INTO notifications
    (id, recipient_user_id, source_type, event_id, destination_id, title, message, gift_name, gift_type, gift_media_asset_id)
  ${rows}
  ON CONFLICT (recipient_user_id, source_type, event_id) DO NOTHING
`;

export const writeNotificationOnce = async (
  transaction: Prisma.TransactionClient,
  recipientUserId: string,
  source: NotificationSource,
  display: NotificationDisplay,
): Promise<void> => {
  const gift = source.type === "gift_grant" ? source : null;
  const destinationId =
    source.type === "gift_grant" ? source.giftId : source.chapterId;
  await insertNotificationRows(
    transaction,
    Prisma.sql`
    VALUES (${randomUUID()}::uuid, ${recipientUserId}::uuid, ${source.type}::notification_source_type,
      ${source.eventId}::uuid, ${destinationId}::uuid, ${display.title}, ${display.message},
      ${gift?.giftName ?? null}, ${gift?.giftType ?? null}::gift_type, ${gift?.giftMediaAssetId ?? null}::uuid)
  `,
  );
};

export const writeChapterPublicationNotifications = async (
  transaction: Prisma.TransactionClient,
  event: { workId: string; chapterId: string; eventId: string },
): Promise<void> => {
  await insertNotificationRows(
    transaction,
    Prisma.sql`
    SELECT gen_random_uuid(), b.user_id, 'chapter_publication', ${event.eventId}::uuid, c.id,
      'نُشر فصل جديد', left('نُشر فصل جديد من ' || w.title, 500), NULL, NULL, NULL
    FROM bookmarks b
    JOIN users u ON u.id = b.user_id
    JOIN chapters c ON c.id = ${event.chapterId}::uuid AND c.work_id = b.work_id
    JOIN works w ON w.id = c.work_id
    WHERE b.work_id = ${event.workId}::uuid
      AND u.status = 'ACTIVE' AND u.email_verified_at IS NOT NULL
      AND ${READER_ELIGIBLE_CHAPTER_SQL}
  `,
  );
};
