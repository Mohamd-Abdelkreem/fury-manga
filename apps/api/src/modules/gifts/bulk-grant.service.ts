import type {
  BulkGiftGrantConfirmation,
  BulkGiftGrantPreview,
  BulkGiftGrantProgress,
  BulkGiftGrantReconciliation,
  ConfirmBulkGiftGrantInput,
} from "@fury/contracts";
import { GiftBulkOutcome, Prisma, type DatabaseClient } from "@fury/database";

import { NotFoundException } from "../../core/errors/not-found.error.js";

import {
  matchesBulkSnapshot,
  readBulkTicket,
  signBulkTicket,
} from "./bulk-confirmation.js";
import {
  bulkRecipientCounts,
  insertBulkTargets,
} from "./bulk-grant.queries.js";
import type {
  BulkGrantDependencies,
  StartedBulkOperation,
} from "./bulk-grant.types.js";
import type { GiftGrantService } from "./gift-grant.service.js";
import {
  GiftCommandConflictException,
  GiftConfirmationClosedException,
  GiftConfirmationException,
  GiftIneligibleException,
} from "./gift.errors.js";
import {
  assertGiftAdministrator,
  giftCommandFingerprint,
  isGiftEligible,
  lockGiftAdministrator,
  lockGiftCommand,
} from "./gift.rules.js";

export class BulkGrantService {
  constructor(
    private readonly database: DatabaseClient,
    private readonly grants: GiftGrantService,
    private readonly dependencies: BulkGrantDependencies,
  ) {}

  async preview(
    actorId: string,
    giftId: string,
  ): Promise<BulkGiftGrantPreview> {
    const preview = await this.database.$transaction(
      async (transaction) => {
        await assertGiftAdministrator(transaction, actorId);
        const { counts, version } = await this.currentSnapshot(
          transaction,
          giftId,
        );
        return this.preparePreview(actorId, giftId, version, counts);
      },
      { isolationLevel: "RepeatableRead" },
    );
    return preview;
  }

  async confirm(
    actorId: string,
    input: ConfirmBulkGiftGrantInput,
  ): Promise<BulkGiftGrantConfirmation> {
    await assertGiftAdministrator(this.database, actorId);
    const ticket = readBulkTicket(
      this.dependencies.secret,
      input.confirmation.token,
    );
    if (
      !ticket ||
      ticket.actorId !== actorId ||
      ticket.giftId !== input.giftId
    ) {
      throw new GiftConfirmationException();
    }
    const snapshot = await this.confirmSnapshot(actorId, input, ticket);
    if (snapshot.state === "changed") return snapshot;
    if (snapshot.state === "ineligible") throw new GiftIneligibleException();
    const report = await this.executeBatch(actorId, snapshot.operation);
    return report;
  }

  async readProgress(
    actorId: string,
    operationId: string,
  ): Promise<BulkGiftGrantProgress> {
    return this.database.$transaction(
      async (transaction) => {
        // A missing receipt must wait for any confirmation already writing it.
        await this.lockConfirmation(transaction, actorId, operationId);
        await assertGiftAdministrator(transaction, actorId);
        const operation = await this.findOwnedOperation(
          transaction,
          actorId,
          operationId,
        );
        return this.countProgress(transaction, operation);
      },
      { isolationLevel: "ReadCommitted", timeout: 15_000 },
    );
  }

  async resume(actorId: string, operationId: string) {
    await assertGiftAdministrator(this.database, actorId);
    const operation = await this.findOwnedOperation(
      this.database,
      actorId,
      operationId,
    );
    return this.executeBatch(actorId, operation);
  }

  async reconcile(
    actorId: string,
    operationId: string,
  ): Promise<BulkGiftGrantReconciliation> {
    return this.database.$transaction(
      async (transaction) => {
        await this.lockConfirmation(transaction, actorId, operationId);
        await lockGiftAdministrator(transaction, actorId);
        const existing = await transaction.giftBulkOperation.findUnique({
          where: { id: operationId },
        });
        if (existing !== null) {
          if (existing.actorUserId !== actorId)
            throw new NotFoundException("Bulk gift operation not found.");
          if (existing.giftId !== null)
            return this.countProgress(transaction, {
              ...existing,
              giftId: existing.giftId,
            });
        }
        await transaction.giftBulkOperation.upsert({
          where: {
            actorUserId_confirmationId: {
              actorUserId: actorId,
              confirmationId: operationId,
            },
          },
          create: {
            actorUserId: actorId,
            confirmationId: operationId,
            eligibleCount: 0,
          },
          update: {},
        });
        return { state: "not_started", operationId };
      },
      { isolationLevel: "ReadCommitted", timeout: 15_000 },
    );
  }

  // Helper methods
  private async findOwnedOperation(
    database: Prisma.TransactionClient,
    actorId: string,
    operationId: string,
  ) {
    const operation = await database.giftBulkOperation.findFirst({
      where: { id: operationId, actorUserId: actorId },
    });
    if (operation?.giftId == null)
      throw new NotFoundException("Bulk gift operation not found.");
    return { ...operation, giftId: operation.giftId };
  }

  private async closeConfirmation(
    transaction: Prisma.TransactionClient,
    actorUserId: string,
    confirmationId: string,
  ) {
    await transaction.giftBulkOperation.create({
      data: { confirmationId, actorUserId, eligibleCount: 0 },
    });
  }

  private lockConfirmation(
    transaction: Prisma.TransactionClient,
    actorId: string,
    operationId: string,
  ) {
    return lockGiftCommand(
      transaction,
      "gift-bulk-confirm",
      `${actorId}:${operationId}`,
    );
  }
  private async currentSnapshot(
    transaction: Prisma.TransactionClient,
    giftId: string,
  ) {
    const gift = await transaction.giftDesign.findUnique({
      where: { id: giftId },
      select: { status: true, version: true },
    });
    if (!gift || !isGiftEligible(gift)) throw new GiftIneligibleException();
    const counts = await bulkRecipientCounts(transaction, giftId);
    return { counts, version: gift.version };
  }

  private preparePreview(
    actorId: string,
    giftId: string,
    version: number,
    { hash, ...counts }: Awaited<ReturnType<typeof bulkRecipientCounts>>,
  ): BulkGiftGrantPreview {
    const operationId = this.dependencies.createIdentifier();
    const token = signBulkTicket(this.dependencies.secret, {
      actorId,
      giftId,
      operationId,
      expiresAt: (this.dependencies.now ?? Date.now)() + 15 * 60_000,
      snapshot: { hash, eligibleCount: counts.eligibleCount, version },
    });
    return { ...counts, operationId, confirmation: { giftId, token } };
  }

  private async confirmSnapshot(
    actorId: string,
    input: ConfirmBulkGiftGrantInput,
    ticket: NonNullable<ReturnType<typeof readBulkTicket>>,
  ) {
    const { giftId, reason, notificationTitle, notificationBody } = input;
    const fingerprint = giftCommandFingerprint([
      reason ?? null,
      notificationTitle ?? null,
      notificationBody ?? null,
    ]);
    for (let attempt = 0; ; attempt++) {
      try {
        const confirmed = await this.database.$transaction(
          async (transaction) => {
            // Claim the operation before waiting on the administrator row.
            await this.lockConfirmation(
              transaction,
              actorId,
              ticket.operationId,
            );
            await lockGiftAdministrator(transaction, actorId);
            const existing = await transaction.giftBulkOperation.findUnique({
              where: {
                actorUserId_confirmationId: {
                  actorUserId: actorId,
                  confirmationId: ticket.operationId,
                },
              },
            });
            if (existing) {
              if (existing.giftId === null)
                throw new GiftConfirmationClosedException();
              if (
                existing.fingerprint !== fingerprint ||
                existing.giftId !== giftId
              ) {
                throw new GiftCommandConflictException();
              }
              return {
                state: "confirmed" as const,
                operation: { ...existing, giftId },
              };
            }

            const snapshot = await this.currentSnapshot(
              transaction,
              giftId,
            ).catch((error: unknown) => {
              if (error instanceof GiftIneligibleException) return null;
              throw error;
            });
            if (snapshot === null) {
              await this.closeConfirmation(
                transaction,
                actorId,
                ticket.operationId,
              );
              return { state: "ineligible" as const };
            }
            const { counts, version } = snapshot;
            if (
              ticket.expiresAt === undefined ||
              ticket.expiresAt <= (this.dependencies.now ?? Date.now)() ||
              !matchesBulkSnapshot(ticket.snapshot, { ...counts, version })
            ) {
              await this.closeConfirmation(
                transaction,
                actorId,
                ticket.operationId,
              );
              return {
                state: "changed" as const,
                preview: this.preparePreview(actorId, giftId, version, counts),
              };
            }
            const operation = await transaction.giftBulkOperation.create({
              data: {
                id: ticket.operationId,
                confirmationId: ticket.operationId,
                actorUserId: actorId,
                giftId,
                fingerprint,
                reason: reason ?? null,
                notificationTitle: notificationTitle ?? null,
                notificationBody: notificationBody ?? null,
                eligibleCount: counts.eligibleCount,
              },
            });
            await insertBulkTargets(transaction, giftId, operation.id);
            return {
              state: "confirmed" as const,
              operation: { ...operation, giftId },
            };
          },
          { isolationLevel: "RepeatableRead", timeout: 15_000 },
        );
        return confirmed;
      } catch (error) {
        // A repeatable-read snapshot can predate a closure that won the lock.
        // The actor/confirmation unique key forces that contender to read again.
        if (
          attempt >= 2 ||
          !(error instanceof Prisma.PrismaClientKnownRequestError) ||
          (error.code !== "P2034" && error.code !== "P2002")
        )
          throw error;
      }
    }
  }

  private async executeBatch(
    actorId: string,
    operation: StartedBulkOperation,
  ): Promise<BulkGiftGrantProgress> {
    const progress = await this.database.$transaction(
      async (transaction) => {
        await lockGiftAdministrator(transaction, actorId);
        await lockGiftCommand(transaction, "gift-bulk-execute", operation.id);
        const targets = await transaction.giftBulkTarget.findMany({
          where: {
            operationId: operation.id,
            outcome: GiftBulkOutcome.pending,
          },
          orderBy: { userId: "asc" },
          take: this.dependencies.batchSize,
          select: { userId: true },
        });
        for (const { userId } of targets)
          await this.executeTarget(transaction, operation, userId);
        return this.countProgress(transaction, operation);
      },
      { timeout: 15_000 },
    );
    return progress;
  }

  private async countProgress(
    transaction: Prisma.TransactionClient,
    operation: StartedBulkOperation,
  ): Promise<BulkGiftGrantProgress> {
    const counts = await transaction.giftBulkTarget.groupBy({
      by: ["outcome"],
      where: { operationId: operation.id },
      _count: true,
    });
    const byOutcome = new Map(
      counts.map((entry) => [entry.outcome, entry._count]),
    );
    return {
      state: byOutcome.has(GiftBulkOutcome.pending)
        ? ("pending" as const)
        : ("completed" as const),
      operationId: operation.id,
      eligibleCount: operation.eligibleCount,
      grantedCount: byOutcome.get(GiftBulkOutcome.granted) ?? 0,
      alreadyOwnedCount: byOutcome.get(GiftBulkOutcome.already_owned) ?? 0,
      skippedCount: byOutcome.get(GiftBulkOutcome.skipped) ?? 0,
    };
  }

  private async executeTarget(
    transaction: Prisma.TransactionClient,
    operation: StartedBulkOperation,
    userId: string,
  ) {
    const {
      id: operationId,
      actorUserId,
      giftId,
      reason,
      notificationTitle,
      notificationBody,
    } = operation;
    const grant = await this.grants
      .grantDesign(transaction, actorUserId, {
        giftId,
        userId,
        reason: reason ?? undefined,
        notificationTitle: notificationTitle ?? undefined,
        notificationBody: notificationBody ?? undefined,
      })
      .catch((error: unknown) => {
        if (error instanceof GiftIneligibleException) return null;
        throw error;
      });
    const outcome =
      grant === null
        ? GiftBulkOutcome.skipped
        : grant.created
          ? GiftBulkOutcome.granted
          : GiftBulkOutcome.already_owned;
    await transaction.giftBulkTarget.update({
      where: { operationId_userId: { operationId, userId } },
      data: { outcome, grantId: grant?.created ? grant.id : null },
    });
  }
}
