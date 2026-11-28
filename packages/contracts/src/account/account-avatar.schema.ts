import { z } from "zod";

import { expectedVersionSchema } from "../content/content.schema.ts";

export const accountVersionSchema = expectedVersionSchema.max(2_147_483_647);

const avatarAssetIdSchema = z.uuid().overwrite((id) => id.toLowerCase());

export const setAccountAvatarInputSchema = z.strictObject({
  assetId: avatarAssetIdSchema.nullable(),
  expectedVersion: accountVersionSchema,
});

export const accountAvatarSchema = z.strictObject({
  assetId: avatarAssetIdSchema.nullable(),
  version: accountVersionSchema,
});

export type SetAccountAvatarInput = z.infer<typeof setAccountAvatarInputSchema>;
export type AccountAvatar = z.infer<typeof accountAvatarSchema>;
