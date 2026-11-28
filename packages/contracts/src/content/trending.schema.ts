import { z } from "zod";

import { successEnvelopeSchema } from "../http/http.schema.ts";

export const TRENDING_WORK_LIMIT = 10;

export const trendingWorksDataSchema = z.strictObject({
  items: z
    .array(
      z.strictObject({
        workId: z.uuid(),
        slug: z.string(),
        title: z.string(),
        openCount: z.number().int().positive(),
      }),
    )
    .max(TRENDING_WORK_LIMIT),
  windowStart: z.iso.datetime({ offset: true }),
  windowEnd: z.iso.datetime({ offset: true }),
});
export const trendingWorksResponseSchema = successEnvelopeSchema.safeExtend({
  statusCode: z.literal(200),
  data: trendingWorksDataSchema,
});
export type TrendingWorksData = z.output<typeof trendingWorksDataSchema>;
