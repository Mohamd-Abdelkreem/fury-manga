import type { AdminActivity } from "@fury/contracts";

const activityLabels: Record<AdminActivity["type"], string> = {
  user_registered: "تسجيل مستخدم",
  work_created: "إنشاء عمل",
  work_published: "نشر عمل",
  chapter_published: "نشر فصل",
  report_opened: "بلاغ جديد",
  moderation_recorded: "إجراء إشرافي",
  support_received: "رسالة تواصل جديدة",
};

const dateFormat = new Intl.DateTimeFormat("ar-EG", {
  dateStyle: "medium",
  timeStyle: "short",
});

export function adminDate(timestamp: string | null) {
  return timestamp === null ? "—" : dateFormat.format(new Date(timestamp));
}

export const presentOverviewActivity = (event: AdminActivity) => ({
  id: event.id,
  title: activityLabels[event.type],
  description: event.title,
  timestamp: adminDate(event.timestamp),
});
