import { z } from "zod";

import { renditionGeometrySchema } from "./comment-artwork.schema.ts";
import {
  chapterDiscussionParamsSchema,
  discussionCommentParamsSchema,
  workDiscussionParamsSchema,
} from "../community/community.schema.ts";
import {
  appearanceRenditionPurposeSchema,
  giftIdSchema,
} from "../gifts/gift-design.schema.ts";
import { giftTypeSchema } from "../gifts/gift-kind.ts";
import { successEnvelopeSchema } from "../http/http.schema.ts";
import {
  accountAvatarSchema,
  accountVersionSchema,
} from "./account-avatar.schema.ts";
import {
  accountAppearanceSchema,
  appearanceSelectionSchema,
  ownedAppearanceSchema,
} from "./appearance.schema.ts";

export const appearanceSlotKindSchema = z.enum([
  "user_avatar",
  "avatar_frame",
  "comment_decoration",
]);
export const appearanceKindParamsSchema = z.strictObject({
  kind: giftTypeSchema,
});
export const appearanceDesignParamsSchema = z.strictObject({
  designId: giftIdSchema,
});
export const appearanceSelectionBodySchema = z.strictObject({
  designId: giftIdSchema.nullable(),
  expectedVersion: accountVersionSchema,
});
export const appearanceEmptyQuerySchema = z.strictObject({});
export const accountRenditionQuerySchema = z.strictObject({
  purpose: appearanceRenditionPurposeSchema.default("thumbnail"),
  density: z.enum(["1", "2"]).default("1"),
  layout: z.enum(["compact", "standard"]).default("standard"),
  version: z
    .string()
    .regex(/^\d{1,10}$/u)
    .refine((version) => Number(version) <= 2_147_483_647),
});
export const commentRenditionQuerySchema = accountRenditionQuerySchema
  .omit({ version: true, purpose: true })
  .extend({
    revision: z.string().regex(/^[0-9a-f]{64}$/u),
  });

export const accountAppearanceReadSchema = accountAppearanceSchema.extend({
  avatarRendition: renditionGeometrySchema
    .extend({ version: accountVersionSchema })
    .nullable(),
});
export const accountAppearanceResponseSchema = successEnvelopeSchema.safeExtend(
  { data: accountAppearanceReadSchema },
);
export const accountAvatarResponseSchema = successEnvelopeSchema.safeExtend({
  data: accountAvatarSchema,
});
export const ownedAppearanceResponseSchema = successEnvelopeSchema.safeExtend({
  data: ownedAppearanceSchema,
});
export const appearanceSelectionResponseSchema =
  successEnvelopeSchema.safeExtend({ data: appearanceSelectionSchema });

export type AccountRenditionQuery = z.infer<typeof accountRenditionQuerySchema>;
export type CommentRenditionQuery = z.infer<typeof commentRenditionQuerySchema>;
export type AppearanceSlotKind = z.infer<typeof appearanceSlotKindSchema>;

const artworkParamsShape = {
  ...discussionCommentParamsSchema.shape,
  kindSlot: appearanceSlotKindSchema,
};
export const workArtworkParamsSchema =
  workDiscussionParamsSchema.extend(artworkParamsShape);
export const chapterArtworkParamsSchema =
  chapterDiscussionParamsSchema.extend(artworkParamsShape);
