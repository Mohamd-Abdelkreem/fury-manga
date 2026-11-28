import { z } from "zod";

import { appearanceRenditionPurposeSchema } from "../gifts/gift-design.schema.ts";

export const renditionGeometrySchema = z.strictObject({
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  purpose: appearanceRenditionPurposeSchema,
});
export const commentArtworkSchema = renditionGeometrySchema.extend({
  purpose: z.literal("display"),
  path: z
    .string()
    .regex(
      /^\/community\/(?:me\/)?works\/[a-z0-9-]+\/(?:chapters\/[0-9a-f-]{36}\/)?comments\/[0-9a-f-]{36}\/appearance\/(?:user_avatar|avatar_frame|comment_decoration)$/u,
    ),
  revision: z.string().regex(/^[0-9a-f]{64}$/u),
});
export type CommentArtwork = z.infer<typeof commentArtworkSchema>;
