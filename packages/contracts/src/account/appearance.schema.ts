import { z } from "zod";

import {
  giftIdSchema,
  giftPaginationShape,
  giftToneSchema,
} from "../gifts/gift-design.schema.ts";
import { giftTypeSchema } from "../gifts/gift-kind.ts";
import {
  nonEmptyBoundedString,
  paginationMetaSchema,
} from "../http/http.schema.ts";
import {
  accountAvatarSchema,
  accountVersionSchema,
} from "./account-avatar.schema.ts";

const appearanceSlotSchema = z.strictObject({
  designId: giftIdSchema.nullable(),
  version: accountVersionSchema,
});

export const appearanceSelectionsSchema = z.strictObject({
  avatarFrame: appearanceSlotSchema,
  commentDecoration: appearanceSlotSchema,
});

export const accountAppearanceSchema = z.strictObject({
  avatar: accountAvatarSchema,
  selections: appearanceSelectionsSchema,
});

export const setAppearanceSelectionInputSchema = z.strictObject({
  kind: giftTypeSchema,
  designId: giftIdSchema.nullable(),
  expectedVersion: accountVersionSchema,
});

export const appearanceSelectionSchema = appearanceSlotSchema.extend({
  kind: giftTypeSchema,
});

export const ownedAppearanceQuerySchema = z.strictObject({
  ...giftPaginationShape,
  kind: giftTypeSchema.optional(),
});

const ownedDesignFields = {
  id: giftIdSchema,
  kind: giftTypeSchema,
  label: nonEmptyBoundedString(120),
  description: nonEmptyBoundedString(300),
  tone: giftToneSchema.nullable(),
  accentColor: z
    .string()
    .regex(/^#[\da-f]{6}$/iu)
    .nullable(),
  version: accountVersionSchema,
};

const ownedDesignSchema = z.discriminatedUnion("availability", [
  z
    .strictObject({
      ...ownedDesignFields,
      availability: z.literal("available"),
      thumbnail: z.strictObject({
        designId: giftIdSchema,
        purpose: z.literal("thumbnail"),
        width: z.number().int().positive(),
        height: z.number().int().positive(),
        version: accountVersionSchema,
      }),
    })
    .refine(
      ({ id, version, thumbnail }) =>
        thumbnail.designId === id && thumbnail.version === version,
      {
        path: ["thumbnail"],
        message: "Thumbnail must reference this version of the design",
      },
    ),
  z.strictObject({
    ...ownedDesignFields,
    availability: z.literal("unavailable"),
    thumbnail: z.null(),
  }),
]);

export const ownedAppearanceSchema = z.strictObject({
  items: z.array(ownedDesignSchema),
  selections: appearanceSelectionsSchema,
  pagination: paginationMetaSchema,
});

export type AccountAppearance = z.infer<typeof accountAppearanceSchema>;
export type AppearanceSelection = z.infer<typeof appearanceSelectionSchema>;
export type SetAppearanceSelectionInput = z.infer<
  typeof setAppearanceSelectionInputSchema
>;
export type OwnedAppearanceQuery = z.infer<typeof ownedAppearanceQuerySchema>;
export type OwnedAppearance = z.infer<typeof ownedAppearanceSchema>;
export type OwnedAppearanceDesign = z.infer<typeof ownedDesignSchema>;
