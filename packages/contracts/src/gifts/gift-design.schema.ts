import { z } from "zod";

import { expectedVersionSchema } from "../content/content.schema.ts";
import {
  commonHttpErrorCodeSchema,
  errorEnvelopeSchema,
  nonEmptyBoundedString,
  paginationMetaSchema,
  paginationQuerySchema,
  successEnvelopeSchema,
} from "../http/http.schema.ts";

import { giftTypeSchema } from "./gift-kind.ts";

export const giftIdSchema = z.uuid().overwrite((id) => id.toLowerCase());
export const giftStatusSchema = z.enum(["active", "disabled", "archived"]);
export const giftToneSchema = z.enum(["ember", "gold", "midnight"]);

const giftVersionSchema = expectedVersionSchema.max(2_147_483_647);
const giftTimestampSchema = z.iso.datetime({ offset: true });
export const giftPaginationShape = {
  ...paginationQuerySchema.shape,
  page: paginationQuerySchema.shape.page.pipe(z.number().max(100_000)),
};

export const giftDesignParamsSchema = z.strictObject({ giftId: giftIdSchema });
export const giftDesignListQuerySchema = z.strictObject({
  ...giftPaginationShape,
  type: giftTypeSchema.optional(),
  status: giftStatusSchema.optional(),
  search: z
    .string()
    .trim()
    .pipe(z.union([z.literal(""), nonEmptyBoundedString(100)]))
    .optional(),
});

export const giftNameSchema = z
  .string()
  .trim()
  .pipe(nonEmptyBoundedString(120));

const giftDesignFields = {
  name: giftNameSchema,
  description: z.string().trim().pipe(nonEmptyBoundedString(300)),
  type: giftTypeSchema,
  mediaAssetId: giftIdSchema,
  accentColor: z
    .string()
    .regex(/^#[\da-f]{6}$/iu)
    .nullable()
    .optional(),
  tone: giftToneSchema.nullable().optional(),
};

const giftDesignMetadataSchema = z
  .strictObject(giftDesignFields)
  .refine(({ type, tone }) => tone == null || type === "comment_decoration", {
    path: ["tone"],
    message: "Only comment decorations can specify a tone",
  });

export const createGiftDesignInputSchema = giftDesignMetadataSchema.safeExtend({
  status: giftStatusSchema.exclude(["archived"]),
});

export const editGiftDesignInputSchema = giftDesignMetadataSchema.safeExtend({
  expectedVersion: giftVersionSchema,
  targetStatus: giftStatusSchema.optional(),
});

export const createGiftDesignCommandSchema =
  createGiftDesignInputSchema.safeExtend({
    commandId: giftIdSchema,
  });

export const appearanceRenditionPurposeSchema = z.enum([
  "thumbnail",
  "display",
]);
export const giftRenditionQuerySchema = z.strictObject({
  purpose: appearanceRenditionPurposeSchema.default("thumbnail"),
  density: z.enum(["1", "2"]).default("1"),
  version: z
    .string()
    .regex(/^\d{1,10}$/u)
    .refine((version) => Number(version) <= 2_147_483_647),
});

export const giftDesignLifecycleInputSchema = z.strictObject({
  expectedVersion: giftVersionSchema,
  targetStatus: giftStatusSchema,
});

export const giftDesignSchema = giftDesignMetadataSchema.safeExtend({
  id: giftIdSchema,
  tone: giftToneSchema.nullable(),
  accentColor: z
    .string()
    .regex(/^#[\da-f]{6}$/iu)
    .nullable()
    .optional(),
  status: giftStatusSchema,
  version: giftVersionSchema,
  createdAt: giftTimestampSchema,
  updatedAt: giftTimestampSchema,
  recipientCount: z.number().int().nonnegative(),
  thumbnail: z
    .strictObject({
      path: z
        .string()
        .regex(/^\/admin\/gifts\/designs\/[0-9a-f-]{36}\/rendition$/u),
      version: giftVersionSchema,
    })
    .optional(),
});

export const giftDesignResponseSchema = successEnvelopeSchema.safeExtend({
  data: giftDesignSchema,
});
export const giftDesignListResponseSchema = successEnvelopeSchema.safeExtend({
  data: z.strictObject({
    items: z.array(giftDesignSchema),
    pagination: paginationMetaSchema,
    counts: z.strictObject({
      frames: z.number().int().nonnegative(),
      decorations: z.number().int().nonnegative(),
      activeGrants: z.number().int().nonnegative(),
    }),
  }),
});

export const giftErrorResponseSchema = errorEnvelopeSchema.extend({
  code: z.enum([
    ...commonHttpErrorCodeSchema.options,
    "VERSION_CONFLICT",
    "MEDIA_UNAVAILABLE",
    "MEDIA_TARGET_CONFLICT",
    "MEDIA_PROCESSING_BUSY",
    "GIFT_COMMAND_CONFLICT",
    "PENDING_RECOVERY",
    "GIFT_INELIGIBLE",
    "GIFT_TRANSITION_INVALID",
    "GIFT_CONFIRMATION_INVALID",
    "GIFT_CONFIRMATION_CLOSED",
  ]),
});

export type CreateGiftDesignInput = z.infer<typeof createGiftDesignInputSchema>;
export type EditGiftDesignInput = z.infer<typeof editGiftDesignInputSchema>;
export type GiftDesignLifecycleInput = z.infer<
  typeof giftDesignLifecycleInputSchema
>;
export type GiftDesignListQuery = z.infer<typeof giftDesignListQuerySchema>;
export type GiftDesignDto = z.infer<typeof giftDesignSchema>;

export type CreateGiftDesignCommand = z.infer<
  typeof createGiftDesignCommandSchema
>;
export type AppearanceRenditionPurpose = z.infer<
  typeof appearanceRenditionPurposeSchema
>;
export type GiftRenditionQuery = z.infer<typeof giftRenditionQuerySchema>;
