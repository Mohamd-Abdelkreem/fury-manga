import type { NotificationListQuery } from "@fury/contracts";
import { Prisma, type DatabaseClient } from "@fury/database";

import { NotFoundException } from "../../core/errors/not-found.error.js";
import { buildPaginationMeta } from "../../core/pagination/index.js";
import { assertActiveAccount } from "../users/account-authority.js";
import {
  issueNotificationCutoff,
  readNotificationCutoff,
} from "./notification-cutoff.js";
import { mapNotificationPage } from "./notification.mapper.js";
import {
  countUnreadNotifications,
  markNotificationRead,
  markNotificationsThroughSnapshot,
  readNotificationPage,
  readNotificationDestinations,
} from "./notification.queries.js";

export class NotificationService {
  constructor(
    private readonly database: DatabaseClient,
    private readonly cutoffSecret: string,
  ) {}

  async list(actorId: string, query: NotificationListQuery) {
    return this.database.$transaction(
      async (transaction) => {
        await assertActiveAccount(transaction, actorId);
        const [snapshot] = await transaction.$queryRaw<[{ value: string }]>`
        SELECT pg_current_snapshot()::text AS value
      `;
        const rows = await readNotificationPage(transaction, actorId, query);
        const total = await transaction.notification.count({
          where: { recipientUserId: actorId },
        });
        const unreadCount = await countUnreadNotifications(
          transaction,
          actorId,
        );
        const destinations = await readNotificationDestinations(
          transaction,
          actorId,
          rows,
        );
        return {
          items: mapNotificationPage(rows, destinations),
          pagination: buildPaginationMeta({ ...query, total }),
          unreadCount,
          cutoff: issueNotificationCutoff(
            this.cutoffSecret,
            actorId,
            snapshot.value,
          ),
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  async countUnread(actorId: string) {
    return this.database.$transaction(
      async (transaction) => {
        await assertActiveAccount(transaction, actorId);
        return {
          unreadCount: await countUnreadNotifications(transaction, actorId),
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  async markOne(actorId: string, id: string) {
    return this.database.$transaction(
      async (transaction) => {
        await this.lockActiveRecipient(transaction, actorId);
        await markNotificationRead(transaction, actorId, id);
        const notice = await transaction.notification.findFirst({
          where: { id, recipientUserId: actorId },
          select: { readAt: true },
        });
        if (!notice?.readAt)
          throw new NotFoundException(
            "الإشعار غير متاح. أعد تحميل قائمة الإشعارات.",
          );
        return {
          id,
          readAt: notice.readAt.toISOString(),
          unreadCount: await countUnreadNotifications(transaction, actorId),
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  }

  async markAll(actorId: string, cutoff: string) {
    const snapshot = readNotificationCutoff(this.cutoffSecret, actorId, cutoff);
    return this.database.$transaction(
      async (transaction) => {
        await this.lockActiveRecipient(transaction, actorId);
        await markNotificationsThroughSnapshot(transaction, actorId, snapshot);
        return {
          unreadCount: await countUnreadNotifications(transaction, actorId),
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  }

  // Helper methods
  private async lockActiveRecipient(
    transaction: Prisma.TransactionClient,
    actorId: string,
  ) {
    await transaction.$queryRaw`SELECT id FROM users WHERE id = ${actorId}::uuid FOR SHARE`;
    await assertActiveAccount(transaction, actorId);
  }
}
