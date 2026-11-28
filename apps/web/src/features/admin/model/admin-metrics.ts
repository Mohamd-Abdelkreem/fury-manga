import type { AdminDashboardMetrics } from "@fury/contracts";

export function overviewCount(
  metrics: AdminDashboardMetrics | undefined,
  name: keyof AdminDashboardMetrics,
) {
  return metrics?.[name] ?? "—";
}
