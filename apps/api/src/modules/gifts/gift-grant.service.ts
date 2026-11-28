import type {
  GiftGrantHistoryQuery,
  IssueGiftGrantInput,
  RevokeGiftGrantInput,
} from "@fury/contracts";
import { UserRole, type DatabaseClient, type Prisma } from "@fury/database";

import { NotFoundException } from "../../core/errors/not-found.error.js";
import { writeNotificationOnce } from "../notifications/notification-writer.js";
import { giftGrantNotices, giftGrantSelection } from "./gift-grant.queries.js";
import {
  GiftCommandConflictException,
  GiftCommandPendingException,
  GiftIneligibleException,
} from "./gift.errors.js";
import { giftPagination, mapGiftGrant } from "./gift.mapper.js";
import {
  assertGiftAdministrator,
  isActiveVerified,
  isGiftEligible,
  lockGiftAdministrator,
  lockGiftCommand,
} from "./gift.rules.js";

export class GiftGrantService {
  constructor(
    private readonly database: DatabaseClient,
    private readonly currentTime: () => Date,
  ) {}

  async issue(actorId: string, input: IssueGiftGrantInput) {
    const issued = await this.database.$transaction(async (transaction) => {
      await lockGiftAdministrator(transaction, actorId);
      if (input.grantId !== undefined) {
        const grantId = await this.issueCommand(transaction, actorId, {
          ...input,
          grantId: input.grantId,
        });
        return grantId === null
          ? null
          : this.projectGrant(transaction, grantId);
      }
      const grant = await this.grantEligibleDesign(transaction, actorId, input);
      return this.projectGrant(transaction, grant.id);
    });
    if (issued === null) throw new GiftIneligibleException();
    return issued;
  }

  async grantDesign(
    transaction: Prisma.TransactionClient,
    actorId: string,
    input: IssueGiftGrantInput,
  ) {
    await lockGiftAdministrator(transaction, actorId);
    return this.grantEligibleDesign(transaction, actorId, input);
  }

  async grantStarterDesign(
    transaction: Prisma.TransactionClient,
    actorId: string,
    giftId: string,
  ) {
    await lockGiftAdministrator(transaction, actorId);
    const gift = await this.lockEligibleGift(transaction, giftId);
    if (gift.starterKey === null) throw new GiftIneligibleException();
    const grant = await this.writeGrant(
      transaction,
      actorId,
      {
        giftId,
        userId: actorId,
        reason: "Starter inventory provisioning",
      },
      gift,
    );
    return grant;
  }

  async revoke(actorId: string, input: RevokeGiftGrantInput) {
    const revoked = await this.database.$transaction(async (transaction) => {
      await lockGiftAdministrator(transaction, actorId);
      await transaction.giftGrant.updateMany({
        where: { id: input.grantId, revokedAt: null },
        data: {
          revokedAt: this.currentTime(),
          revokedByUserId: actorId,
          revocationReason: input.reason ?? null,
        },
      });
      return this.projectGrant(transaction, input.grantId);
    });
    return revoked;
  }

  async history(
    actorId: string,
    { page, limit, grantId, giftId, userId, status }: GiftGrantHistoryQuery,
  ) {
    await assertGiftAdministrator(this.database, actorId);
    const history = await this.database.$transaction(
      async (transaction) => {
        const where: Prisma.GiftGrantWhereInput = {
          ...(grantId ? { id: grantId } : {}),
          ...(giftId ? { giftId } : {}),
          ...(userId ? { userId } : {}),
          ...(status === undefined
            ? {}
            : { revokedAt: status === "active" ? null : { not: null } }),
        };
        const grants = await transaction.giftGrant.findMany({
          where,
          orderBy: [{ grantedAt: "desc" }, { id: "desc" }],
          skip: (page - 1) * limit,
          take: limit,
          select: giftGrantSelection,
        });
        const total = await transaction.giftGrant.count({ where });
        const notices = await giftGrantNotices(transaction, grants);
        return {
          items: grants.map((grant) => mapGiftGrant(grant, notices)),
          pagination: giftPagination(page, limit, total),
        };
      },
      { isolationLevel: "RepeatableRead" },
    );
    return history;
  }

  // Helper methods
  private async issueCommand(
    transaction: Prisma.TransactionClient,
    actorId: string,
    input: IssueGiftGrantInput & { grantId: string },
  ) {
    const { giftId, userId, grantId: commandId } = input;
    await lockGiftCommand(transaction, "gift-individual", commandId);
    const receipt = await transaction.giftGrantCommand.findUnique({
      where: { id: commandId },
    });
    if (receipt !== null) {
      if (
        receipt.actorUserId !== actorId ||
        receipt.giftId !== giftId ||
        receipt.userId !== userId
      )
        throw new GiftCommandConflictException();
      return receipt.grantId;
    }

    // Before command receipts, an individual command used its ID on the grant itself.
    const legacy = await transaction.giftGrant.findUnique({
      where: { id: commandId },
      select: { giftId: true, userId: true, grantedByUserId: true },
    });
    if (legacy !== null) {
      if (
        legacy.grantedByUserId !== actorId ||
        legacy.giftId !== giftId ||
        legacy.userId !== userId
      )
        throw new GiftCommandConflictException();
      return commandId;
    }

    let grantId: string | null = null;
    try {
      const gift = await this.lockEligibleGift(transaction, giftId);
      await this.lockEligibleRecipient(transaction, userId);
      if (input.reconcileOnly) throw new GiftCommandPendingException();
      const grant = await this.writeGrant(transaction, actorId, input, gift);
      grantId = grant.id;
    } catch (error) {
      if (!(error instanceof GiftIneligibleException)) throw error;
    }
    await transaction.giftGrantCommand.create({
      data: { id: commandId, actorUserId: actorId, giftId, userId, grantId },
    });
    return grantId;
  }

  private async grantEligibleDesign(
    transaction: Prisma.TransactionClient,
    actorId: string,
    input: IssueGiftGrantInput,
  ) {
    const gift = await this.lockEligibleGift(transaction, input.giftId);
    await this.lockEligibleRecipient(transaction, input.userId);
    return this.writeGrant(transaction, actorId, input, gift);
  }

  private async lockEligibleRecipient(
    transaction: Prisma.TransactionClient,
    userId: string,
  ) {
    const [lockedRecipient] = await transaction.$queryRaw<{ id: string }[]>`
      SELECT id FROM users WHERE id = ${userId}::uuid AND role = 'USER' FOR NO KEY UPDATE
    `;
    if (!lockedRecipient) throw new GiftIneligibleException();
    const recipient = await transaction.user.findUnique({
      where: { id: userId },
      select: { role: true, status: true, emailVerifiedAt: true },
    });
    if (recipient?.role !== UserRole.USER || !isActiveVerified(recipient))
      throw new GiftIneligibleException();
  }

  private async lockEligibleGift(
    transaction: Prisma.TransactionClient,
    giftId: string,
  ) {
    await transaction.$queryRaw`SELECT id FROM gift_designs WHERE id = ${giftId}::uuid FOR SHARE`;
    const gift = await transaction.giftDesign.findUnique({
      where: { id: giftId },
      select: {
        name: true,
        type: true,
        status: true,
        starterKey: true,
        mediaAssetId: true,
      },
    });
    if (!gift || !isGiftEligible(gift)) throw new GiftIneligibleException();
    return gift;
  }

  private async writeGrant(
    transaction: Prisma.TransactionClient,
    actorId: string,
    input: IssueGiftGrantInput,
    gift: Awaited<ReturnType<GiftGrantService["lockEligibleGift"]>>,
  ) {
    const { giftId, userId } = input;
    const prior = await transaction.giftGrant.findFirst({
      where: { giftId, userId, revokedAt: null },
      select: { id: true },
    });
    if (prior) return { id: prior.id, created: false };
    const grant = await transaction.giftGrant.create({
      data: {
        ...(input.grantId !== undefined ? { id: input.grantId } : {}),
        giftId,
        userId,
        grantedByUserId: actorId,
        reason: input.reason ?? "Administrative gift",
        grantedAt: this.currentTime(),
      },
      select: { id: true },
    });
    await writeNotificationOnce(
      transaction,
      userId,
      {
        type: "gift_grant",
        eventId: grant.id,
        giftId,
        giftName: gift.name,
        giftType: gift.type,
        giftMediaAssetId: gift.mediaAssetId,
      },
      {
        title: input.notificationTitle ?? "هدية جديدة",
        message:
          input.notificationBody ?? `أضيفت هدية «${gift.name}» إلى مجموعتك.`,
      },
    );
    return { id: grant.id, created: true };
  }

  private async projectGrant(
    transaction: Prisma.TransactionClient,
    grantId: string,
  ) {
    const grant = await transaction.giftGrant.findUnique({
      where: { id: grantId },
      select: giftGrantSelection,
    });
    if (!grant) throw new NotFoundException("Gift grant not found.");
    const notices = await giftGrantNotices(transaction, [grant]);
    return mapGiftGrant(grant, notices);
  }
}
