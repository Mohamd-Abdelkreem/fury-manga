import { z } from "zod";

import { trendingWorksDataSchema } from "../content/trending.schema.ts";
import {
  adminRecordIdSchema,
  adminResponse,
  adminTimestampSchema,
  adminTotalSchema,
} from "./admin-shared.schema.ts";

export const ADMIN_ACTIVITY_LIMIT = 20;
export const adminDashboardMetricsSchema = z.strictObject({
  publishedWorks: adminTotalSchema,
  draftWorks: adminTotalSchema,
  publishedChapters: adminTotalSchema,
  activeUsers: adminTotalSchema,
  openReports: adminTotalSchema,
  unreadMessages: adminTotalSchema,
});
export const adminActivitySchema = z.strictObject({
  id: z.string(),
  type: z.enum([
    "user_registered",
    "work_created",
    "work_published",
    "chapter_published",
    "report_opened",
    "moderation_recorded",
    "support_received",
  ]),
  title: z.string().nullable(),
  timestamp: adminTimestampSchema,
});
export const adminOverviewResponseSchema = adminResponse(
  z.strictObject({
    actor: z.strictObject({
      id: adminRecordIdSchema,
      name: z.string(),
      email: z.email(),
      role: z.literal("admin"),
    }),
    metrics: adminDashboardMetricsSchema,
    trending: trendingWorksDataSchema,
    activity: z.array(adminActivitySchema).max(ADMIN_ACTIVITY_LIMIT),
  }),
);

export type AdminDashboardMetrics = z.output<
  typeof adminDashboardMetricsSchema
>;
export type AdminActivity = z.output<typeof adminActivitySchema>;
