import { Prisma, type DatabaseClient } from "@fury/database";

import { countUnresolvedReports } from "../community/moderation.queries.js";
import { readContentPublicationCounts } from "../content/content.queries.js";
import { readTrendingWorks } from "../content/trending.queries.js";
import { countUnreadSupport } from "../support/support.queries.js";
import { countActiveAccounts } from "../users/admin-users.queries.js";
import { readActiveAdministrator } from "../users/admin-authority.js";
import {
  mapAdminActivity,
  mapAdminDashboardMetrics,
} from "./admin-overview-mapper.js";
import { readRecentAdminActivity } from "./admin-overview.queries.js";

export class AdminOverviewService {
  constructor(
    private readonly database: DatabaseClient,
    private readonly currentTime: () => Date,
  ) {}

  async read(actorId: string) {
    const now = this.currentTime();
    return this.database.$transaction(
      async (transaction) => {
        const actor = await readActiveAdministrator(transaction, actorId);
        const content = await readContentPublicationCounts(transaction);
        const users = await countActiveAccounts(transaction);
        const reports = await countUnresolvedReports(transaction);
        const support = await countUnreadSupport(transaction);
        const trending = await readTrendingWorks(transaction, now);
        const activities = await readRecentAdminActivity(transaction);
        return {
          actor: {
            id: actor.id,
            name: actor.fullName,
            email: actor.email,
            role: "admin" as const,
          },
          metrics: mapAdminDashboardMetrics(content, users, reports, support),
          trending,
          activity: mapAdminActivity(activities),
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }
}
