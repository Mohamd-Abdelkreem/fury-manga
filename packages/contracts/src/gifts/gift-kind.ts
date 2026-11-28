import type { z } from "zod";

import { mediaClassSchema } from "../media/media.schema.ts";

export const giftTypeSchema = mediaClassSchema.extract([
  "avatar_frame",
  "comment_decoration",
]);
export type GiftType = z.infer<typeof giftTypeSchema>;

export const giftMediaClassForKind = (kind: GiftType): GiftType => kind;
