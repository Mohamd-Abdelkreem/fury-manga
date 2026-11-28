import type { AdminActivity, AdminDashboardMetrics } from "@fury/contracts";

import type { readRecentAdminActivity } from "./admin-overview.queries.js";

export const mapAdminDashboardMetrics = (
  content: Pick<
    AdminDashboardMetrics,
    "publishedWorks" | "draftWorks" | "publishedChapters"
  >,
  activeUsers: number,
  openReports: number,
  unreadMessages: number,
): AdminDashboardMetrics => ({
  publishedWorks: content.publishedWorks,
  draftWorks: content.draftWorks,
  publishedChapters: content.publishedChapters,
  activeUsers,
  openReports,
  unreadMessages,
});

export const mapAdminActivity = (
  records: Awaited<ReturnType<typeof readRecentAdminActivity>>,
): AdminActivity[] =>
  records.map(({ id, type, title, occurredAt }) => ({
    id,
    type,
    title,
    timestamp: occurredAt.toISOString(),
  }));
