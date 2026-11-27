import {
  INITIAL_ADMIN_CONTACT_MESSAGES,
  INITIAL_ADMIN_METRICS,
  INITIAL_ADMIN_USERS,
} from "../data/adminFixtures";
import type {
  AdminContactMessage,
  AdminDashboardMetrics,
  AdminUser,
} from "../types/admin.types";

type DashboardRecords = {
  users: readonly AdminUser[];
  contactMessages: readonly AdminContactMessage[];
};

function countDelta(current: number, initial: number, baseline: number) {
  return baseline + current - initial;
}

export function deriveAdminMetrics(
  records: DashboardRecords,
): AdminDashboardMetrics {
  // The dashboard totals include records beyond the interactive fixture sample.
  return {
    publishedChapters: INITIAL_ADMIN_METRICS.publishedChapters,
    activeUsers: countDelta(
      records.users.filter((user) => user.status === "active").length,
      INITIAL_ADMIN_USERS.filter((user) => user.status === "active").length,
      INITIAL_ADMIN_METRICS.activeUsers,
    ),
    openReports: INITIAL_ADMIN_METRICS.openReports,
    unreadMessages: countDelta(
      records.contactMessages.filter((message) => !message.isRead).length,
      INITIAL_ADMIN_CONTACT_MESSAGES.filter((message) => !message.isRead)
        .length,
      INITIAL_ADMIN_METRICS.unreadMessages,
    ),
  };
}
