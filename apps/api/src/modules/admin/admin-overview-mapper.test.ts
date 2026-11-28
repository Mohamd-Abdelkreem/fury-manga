import { adminDashboardMetricsSchema } from "@fury/contracts";
import { expect, it } from "vitest";

import { mapAdminDashboardMetrics } from "./admin-overview-mapper.js";

it("preserves true zeros for empty source reads", () => {
  const empty = mapAdminDashboardMetrics(
    { publishedWorks: 0, draftWorks: 0, publishedChapters: 0 },
    0,
    0,
    0,
  );
  expect(adminDashboardMetricsSchema.parse(empty)).toEqual({
    publishedWorks: 0,
    draftWorks: 0,
    publishedChapters: 0,
    activeUsers: 0,
    openReports: 0,
    unreadMessages: 0,
  });
});

it("projects an allowlist and counts two unresolved filings on one comment as two reports", () => {
  const content = {
    publishedWorks: 4,
    draftWorks: 2,
    publishedChapters: 16,
    omittedForecast: 500,
  };
  const unresolvedFilingsOnOneComment = 2;
  const metrics = mapAdminDashboardMetrics(
    content,
    10,
    unresolvedFilingsOnOneComment,
    0,
  );
  expect(adminDashboardMetricsSchema.parse(metrics)).toEqual({
    publishedWorks: 4,
    draftWorks: 2,
    publishedChapters: 16,
    activeUsers: 10,
    openReports: 2,
    unreadMessages: 0,
  });
});
