import { z } from "zod";

import { giftPaginationShape } from "../gifts/gift-design.schema.ts";
import { giftTypeSchema } from "../gifts/gift-kind.ts";
import {
  nonEmptyBoundedString,
  paginationMetaSchema,
  successEnvelopeSchema,
} from "../http/http.schema.ts";

const timestamp = z.iso.datetime({ offset: true });
const count = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const notificationId = z.uuid().overwrite((id) => id.toLowerCase());

export const notificationListQuerySchema = z.strictObject(giftPaginationShape);
export const notificationParamsSchema = z.strictObject({ id: notificationId });
export const notificationThumbnailQuerySchema = z.strictObject({
  density: z.enum(["1", "2"]).default("1"),
});
export const notificationCutoffSchema = z
  .string()
  .max(16_384)
  .regex(/^\d+:\d+:(?:\d+(?:,\d+)*)?\.[0-9a-f]{64}$/u);
export const notificationReadAllInputSchema = z.strictObject({
  cutoff: notificationCutoffSchema,
});

const noticeFields = {
  id: notificationId,
  title: nonEmptyBoundedString(160),
  message: nonEmptyBoundedString(500),
  createdAt: timestamp,
  readAt: timestamp.nullable(),
};

export const notificationSchema = z.discriminatedUnion("source", [
  z.strictObject({
    ...noticeFields,
    source: z.literal("gift_grant"),
    gift: z.strictObject({
      label: nonEmptyBoundedString(120),
      kind: giftTypeSchema,
      available: z.boolean(),
      thumbnail: z
        .string()
        .regex(/^\/users\/me\/notifications\/[0-9a-f-]{36}\/gift-thumbnail$/u)
        .nullable(),
    }),
    destination: z.enum([
      "/settings?section=avatar-frame",
      "/settings?section=comment-decoration",
    ]),
  }),
  z.strictObject({
    ...noticeFields,
    source: z.literal("chapter_publication"),
    destination: z
      .string()
      .regex(/^\/story\/[a-z0-9]+(?:-[a-z0-9]+)*\/chapter\/\d+(?:\.\d+)?$/u)
      .nullable(),
  }),
]);

export const notificationListSchema = z.strictObject({
  items: z.array(notificationSchema).max(100),
  pagination: paginationMetaSchema,
  unreadCount: count,
  cutoff: notificationCutoffSchema,
});
export const unreadNotificationSchema = z.strictObject({ unreadCount: count });
export const markNotificationReadSchema = unreadNotificationSchema.extend({
  id: notificationId,
  readAt: timestamp,
});
export const notificationListResponseSchema = successEnvelopeSchema.safeExtend({
  data: notificationListSchema,
});
export const unreadNotificationResponseSchema =
  successEnvelopeSchema.safeExtend({ data: unreadNotificationSchema });
export const markNotificationReadResponseSchema =
  successEnvelopeSchema.safeExtend({ data: markNotificationReadSchema });

export type NotificationListQuery = z.infer<typeof notificationListQuerySchema>;
export type NotificationEntry = z.infer<typeof notificationSchema>;
