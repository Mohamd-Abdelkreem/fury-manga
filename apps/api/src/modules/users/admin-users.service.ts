import { randomUUID } from "node:crypto";

import type {
  AdminUserNoteInput,
  AdminUserQuery,
  AdminUserStatusInput,
} from "@fury/contracts";
import {
  Prisma,
  UserRole,
  UserStatus,
  type DatabaseClient,
} from "@fury/database";

import { ForbiddenException } from "../../core/errors/forbidden.error.js";
import { NotFoundException } from "../../core/errors/not-found.error.js";
import {
  buildPaginationMeta,
  parsePagination,
} from "../../core/pagination/index.js";
import {
  lockActiveAdministrator,
  readActiveAdministrator,
} from "./admin-authority.js";
import {
  AdminNoteAttemptConflictException,
  UserStatusTransitionException,
  UserStatusVersionException,
} from "./admin-users.errors.js";
import {
  mapAdminNote,
  mapAdminUser,
  mapAdminUserHistory,
} from "./admin-users.mapper.js";
import {
  recordAdminUserNote,
  findAdminUser,
  lockAdminUserSubject,
  readAdminUserHistory,
  readAdminUserPage,
  readLastAccountActivity,
} from "./admin-users.queries.js";

export class AdminUsersService {
  constructor(private readonly database: DatabaseClient) {}

  async list(actorId: string, query: AdminUserQuery) {
    const pagination = parsePagination(query);
    return this.database.$transaction(
      async (transaction) => {
        await readActiveAdministrator(transaction, actorId);
        const { items, total, counts } = await readAdminUserPage(
          transaction,
          query,
          pagination,
        );
        const activity = await readLastAccountActivity(
          transaction,
          items.map(({ id }) => id),
        );
        return {
          items: items.map((row) =>
            mapAdminUser(row, activity.get(row.id) ?? null),
          ),
          pagination: buildPaginationMeta({ ...pagination, total }),
          counts,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  async detail(actorId: string, userId: string) {
    return this.database.$transaction(
      async (transaction) => {
        await readActiveAdministrator(transaction, actorId);
        const user = await findAdminUser(transaction, userId);
        if (user === null) throw new NotFoundException("Account not found.");
        const activity = await readLastAccountActivity(transaction, [userId]);
        const history = await readAdminUserHistory(transaction, userId);
        return {
          ...mapAdminUser(user, activity.get(userId) ?? null),
          ...mapAdminUserHistory(history),
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  async addNote(actorId: string, userId: string, input: AdminUserNoteInput) {
    return this.database.$transaction(async (transaction) => {
      await lockActiveAdministrator(transaction, actorId);
      if ((await findAdminUser(transaction, userId)) === null)
        throw new NotFoundException("Account not found.");
      const note = await recordAdminUserNote(transaction, {
        id: input.attemptId ?? randomUUID(),
        actorId,
        userId,
        content: input.content,
      });
      if (note === null) throw new AdminNoteAttemptConflictException();
      return mapAdminNote(note);
    });
  }

  async changeStatus(
    actorId: string,
    userId: string,
    input: AdminUserStatusInput,
  ) {
    return this.database.$transaction(async (transaction) => {
      await lockActiveAdministrator(transaction, actorId);
      await lockAdminUserSubject(transaction, userId);
      const user = await transaction.user.findUnique({
        where: { id: userId },
        select: {
          role: true,
          status: true,
          statusVersion: true,
          emailVerifiedAt: true,
        },
      });
      if (user === null) throw new NotFoundException("Account not found.");
      if (user.role !== UserRole.USER)
        throw new ForbiddenException("Administrator status cannot be changed.");

      const target =
        input.status === "active" ? UserStatus.ACTIVE : UserStatus.SUSPENDED;
      if (
        user.status === UserStatus.ACTIVE &&
        target === UserStatus.ACTIVE &&
        user.emailVerifiedAt !== null &&
        (user.statusVersion === input.expectedVersion ||
          user.statusVersion === input.expectedVersion + 1)
      ) {
        return {
          id: userId,
          status: input.status,
          statusVersion: user.statusVersion,
        };
      }
      if (user.statusVersion !== input.expectedVersion)
        throw new UserStatusVersionException();
      const source =
        target === UserStatus.ACTIVE ? UserStatus.SUSPENDED : UserStatus.ACTIVE;
      if (user.status !== source || user.emailVerifiedAt === null)
        throw new UserStatusTransitionException();
      const statusVersion = user.statusVersion + 1;
      await transaction.user.update({
        where: { id: userId },
        data: { status: target, statusVersion },
        select: { id: true },
      });
      await transaction.userStatusEvent.create({
        data: {
          userId,
          actorId,
          status: target,
          version: statusVersion,
          reason: input.status === "suspended" ? input.reason : null,
        },
        select: { id: true },
      });
      if (target === UserStatus.SUSPENDED)
        await transaction.refreshToken.deleteMany({ where: { userId } });
      return { id: userId, status: input.status, statusVersion };
    });
  }
}
