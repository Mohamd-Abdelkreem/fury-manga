import { z } from "zod";

import {
  adminRecordVersionSchema,
  adminResponse,
  adminTimestampSchema,
} from "../admin/admin-shared.schema.ts";
import { successEnvelopeSchema } from "../http/http.schema.ts";

const minutes = z.int().min(1).max(1440);
const advertisingSettingsSchema = z.strictObject({
  previewAvailable: z.boolean(),
  bannerEnabled: z.boolean(),
  mangaBannerEnabled: z.boolean(),
  storiesBannerEnabled: z.boolean(),
  pushEnabled: z.boolean(),
  interstitialEnabled: z.boolean(),
  popunderEnabled: z.boolean(),
  pushMinutes: minutes,
  interstitialMinutes: minutes,
  popunderMinutes: minutes,

  globalEnabled: z.boolean(),
  homeBannerEnabled: z.boolean(),
  version: adminRecordVersionSchema,
  updatedAt: adminTimestampSchema,
  providerStatus: z.literal("unavailable"),
});

const homeAdvertisingSchema = z.strictObject({
  mode: z.enum(["disabled", "local-preview"]),
});

const surfaceDecision = z.strictObject({
  banner: z.boolean(),
  push: minutes.nullable(),
  interstitial: minutes.nullable(),
  popunder: minutes.nullable(),
});
export type AdDecision = z.infer<typeof surfaceDecision>;
export const advertisingPreviewResponseSchema =
  successEnvelopeSchema.safeExtend({
    statusCode: z.literal(200),
    data: z
      .strictObject({
        home: surfaceDecision,
        manga: surfaceDecision,
        stories: surfaceDecision,
        work: surfaceDecision,
      })
      .nullable(),
  });
export const updateAdvertisingSettingsInputSchema = z.union([
  z.strictObject({
    key: z.enum(["pushMinutes", "interstitialMinutes", "popunderMinutes"]),
    minutes,
    expectedVersion: adminRecordVersionSchema,
  }),
  z.strictObject({
    key: z.enum([
      "global",
      "home-banner",
      "banner",
      "manga-banner",
      "stories-banner",
      "push",
      "interstitial",
      "popunder",
    ]),
    enabled: z.boolean(),
    expectedVersion: adminRecordVersionSchema,
  }),
]);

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
