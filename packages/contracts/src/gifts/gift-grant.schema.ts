import { z } from "zod";

import {
  nonEmptyBoundedString,
  paginationMetaSchema,
  successEnvelopeSchema,
} from "../http/http.schema.ts";

import {
  giftIdSchema,
  giftNameSchema,
  giftPaginationShape,
} from "./gift-design.schema.ts";
import { giftTypeSchema } from "./gift-kind.ts";

const reasonSchema = z.string().trim().pipe(nonEmptyBoundedString(300));
const notificationTitleSchema = z
  .string()
  .trim()
  .pipe(nonEmptyBoundedString(160));
const notificationBodySchema = z
  .string()
  .trim()
  .pipe(nonEmptyBoundedString(500));
const grantCopyFields = {
  reason: reasonSchema.optional(),
  notificationTitle: notificationTitleSchema.optional(),
  notificationBody: notificationBodySchema.optional(),
};

export const issueGiftGrantInputSchema = z
  .strictObject({
    giftId: giftIdSchema,
    userId: giftIdSchema,
    grantId: giftIdSchema.optional(),
    reconcileOnly: z.literal(true).optional(),
    ...grantCopyFields,
  })
  .refine(
    ({ grantId, reconcileOnly }) => !reconcileOnly || grantId !== undefined,
    {
      path: ["grantId"],
      message: "Reconciliation requires the original command ID",
    },
  );

export const giftGrantParamsSchema = z.strictObject({ grantId: giftIdSchema });
export const revokeGiftGrantInputSchema = giftGrantParamsSchema.extend({
  reason: reasonSchema.optional(),
});
export const revokeGiftGrantBodySchema = revokeGiftGrantInputSchema.omit({
  grantId: true,
});

export const previewBulkGiftGrantInputSchema = z.strictObject({
  giftId: giftIdSchema,
});

const bulkConfirmationSchema = z.strictObject({
  giftId: giftIdSchema,
  token: z.base64url().min(1).max(2_048),
});

export const confirmBulkGiftGrantInputSchema = z
  .strictObject({
    giftId: giftIdSchema,
    confirmation: bulkConfirmationSchema,
    ...grantCopyFields,
  })
  .refine(({ giftId, confirmation }) => giftId === confirmation.giftId, {
    path: ["confirmation", "giftId"],
    message: "Confirmation must target the selected gift",
  });

export const bulkGiftGrantPreviewSchema = z.strictObject({
  confirmation: bulkConfirmationSchema,
  operationId: giftIdSchema,
  totalUsers: z.number().int().nonnegative(),
  excludedCount: z.number().int().nonnegative(),
  alreadyOwnedCount: z.number().int().nonnegative(),
  eligibleCount: z.number().int().nonnegative(),
  sampleUserIds: z.array(giftIdSchema).max(20).optional(),
});
export const bulkGiftGrantPreviewResponseSchema =
  successEnvelopeSchema.safeExtend({
    data: bulkGiftGrantPreviewSchema,
  });
export const bulkGiftOperationParamsSchema = z.strictObject({
  operationId: giftIdSchema,
});
export const resumeBulkGiftGrantInputSchema = z.strictObject({});
export const reconcileBulkGiftGrantInputSchema = z.strictObject({});
const bulkGiftGrantProgressSchema = z.strictObject({
  state: z.enum(["pending", "completed"]),
  operationId: giftIdSchema,
  eligibleCount: z.number().int().nonnegative(),
  grantedCount: z.number().int().nonnegative(),
  alreadyOwnedCount: z.number().int().nonnegative(),
  skippedCount: z.number().int().nonnegative(),
});
export const bulkGiftGrantProgressResponseSchema =
  successEnvelopeSchema.safeExtend({
    data: bulkGiftGrantProgressSchema,
  });
export const reconcileBulkGiftGrantResponseSchema =
  successEnvelopeSchema.safeExtend({
    data: z.discriminatedUnion("state", [
      z.strictObject({
        state: z.literal("not_started"),
        operationId: giftIdSchema,
      }),
      bulkGiftGrantProgressSchema,
    ]),
  });
export const confirmBulkGiftGrantResponseSchema =
  successEnvelopeSchema.safeExtend({
    data: z.discriminatedUnion("state", [
      z.strictObject({
        state: z.literal("changed"),
        preview: bulkGiftGrantPreviewSchema,
      }),
      bulkGiftGrantProgressSchema,
    ]),
  });
export type BulkGiftGrantProgress = z.infer<typeof bulkGiftGrantProgressSchema>;
export type BulkGiftGrantReconciliation = z.infer<
  typeof reconcileBulkGiftGrantResponseSchema
>["data"];

export const giftGrantHistoryQuerySchema = z.strictObject({
  ...giftPaginationShape,
  grantId: giftIdSchema.optional(),
  giftId: giftIdSchema.optional(),
  userId: giftIdSchema.optional(),
  status: z.enum(["active", "revoked"]).optional(),
});

const giftGrantSchema = z.strictObject({
  id: giftIdSchema,
  giftId: giftIdSchema,
  giftName: giftNameSchema,
  giftType: giftTypeSchema,
  userId: giftIdSchema,
  userName: z.string().pipe(nonEmptyBoundedString(150)),
  userEmail: z.email().max(320),
  grantedByUserId: giftIdSchema.nullable(),
  grantedByName: z.string().pipe(nonEmptyBoundedString(150)).nullable(),
  reason: reasonSchema,
  grantedAt: z.iso.datetime({ offset: true }),
  revokedAt: z.iso.datetime({ offset: true }).nullable(),
  status: z.enum(["active", "revoked"]).optional(),
  revokedByUserId: giftIdSchema.nullable(),
  revocationReason: reasonSchema.nullable().optional(),
  notificationTitle: notificationTitleSchema.nullable(),
  notificationBody: notificationBodySchema.nullable(),
});

export const giftGrantHistoryResponseSchema = successEnvelopeSchema.safeExtend({
  data: z.strictObject({
    items: z.array(giftGrantSchema),
    pagination: paginationMetaSchema,
  }),
});
export const giftGrantResponseSchema = successEnvelopeSchema.safeExtend({
  data: giftGrantSchema,
});

export type IssueGiftGrantInput = z.infer<typeof issueGiftGrantInputSchema>;
export type RevokeGiftGrantInput = z.infer<typeof revokeGiftGrantInputSchema>;
export type PreviewBulkGiftGrantInput = z.infer<
  typeof previewBulkGiftGrantInputSchema
>;
export type ConfirmBulkGiftGrantInput = z.infer<
  typeof confirmBulkGiftGrantInputSchema
>;
export type GiftGrantHistoryQuery = z.infer<typeof giftGrantHistoryQuerySchema>;

export type GiftGrantDto = z.infer<typeof giftGrantSchema>;
export type BulkGiftGrantPreview = z.infer<typeof bulkGiftGrantPreviewSchema>;
export type BulkGiftGrantConfirmation = z.infer<
  typeof confirmBulkGiftGrantResponseSchema
>["data"];
