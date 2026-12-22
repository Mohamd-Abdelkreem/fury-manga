import { z } from "zod";

import {
  adminRecordVersionSchema,
  adminResponse,
  adminTimestampSchema,
} from "../admin/admin-shared.schema.ts";
import { successEnvelopeSchema } from "../http/http.schema.ts";

const advertisingSettingsSchema = z.strictObject({
  globalEnabled: z.boolean(),
  homeBannerEnabled: z.boolean(),
  version: adminRecordVersionSchema,
  updatedAt: adminTimestampSchema,
  providerStatus: z.literal("unavailable"),
});

const homeAdvertisingSchema = z.strictObject({
  mode: z.enum(["disabled", "local-preview"]),
});

export const updateAdvertisingSettingsInputSchema = z.strictObject({
  key: z.enum(["global", "home-banner"]),
  enabled: z.boolean(),
  expectedVersion: adminRecordVersionSchema,
});

export const advertisingSettingsResponseSchema = adminResponse(
  advertisingSettingsSchema,
);
export const homeAdvertisingResponseSchema = successEnvelopeSchema.safeExtend({
  statusCode: z.literal(200),
  data: homeAdvertisingSchema,
});

export type AdvertisingSettings = z.infer<typeof advertisingSettingsSchema>;
export type HomeAdvertising = z.infer<typeof homeAdvertisingSchema>;
export type UpdateAdvertisingSettingsInput = z.infer<
  typeof updateAdvertisingSettingsInputSchema
>;
