import {
  communityAckSchema,
  type CommunityAck,
  type CommunityOperation,
  type CommunityReceipt,
} from "@fury/contracts";
import { CommunityCommandState, Prisma, type UserRole } from "@fury/database";

import {
  CommunityCommandConflictException,
  isConfirmedCommunityRollback,
} from "./community.errors.js";
import {
  assertCommunityActor,
  assertCommunityOperationRole,
  computeCommunityCommandDigest,
} from "./community.rules.js";
import type {
  CommunityCommandEffect,
  CommunityCommandIntent,
  CommunityCommandResult,
  CommunityDatabase,
  CommunityReceiptRecord,
  TerminalCommunityReceipt,
} from "./community.types.js";

const readCommunityActor = async (
  transaction: Prisma.TransactionClient,
  actorId: string,
): Promise<UserRole> => {
  const actor = await transaction.user.findUnique({
    where: { id: actorId },
    select: { role: true, status: true, emailVerifiedAt: true },
  });
  return assertCommunityActor(actor);
};

const findReceipt = (
  transaction: Prisma.TransactionClient,
  actorId: string,
  commandId: string,
): Promise<CommunityReceiptRecord | null> =>
  transaction.communityCommandReceipt.findUnique({
    where: { actorId_commandId: { actorId, commandId } },
    select: {
      commandId: true,
      operation: true,
      state: true,
      digest: true,
      commentId: true,
      reportId: true,
      version: true,
    },
  });

const toAck = (receipt: CommunityReceiptRecord): CommunityAck =>
  communityAckSchema.parse({
    commandId: receipt.commandId,
    operation: receipt.operation,
    commentId: receipt.commentId,
    reportId: receipt.reportId,
    version: receipt.version,
  });

const toTerminalReceipt = (
  receipt: CommunityReceiptRecord,
): TerminalCommunityReceipt => {
  if (receipt.state === CommunityCommandState.closed) {
    return {
      state: CommunityCommandState.closed,
      commandId: receipt.commandId,
      operation: receipt.operation,
    };
  }
  return { state: CommunityCommandState.committed, ack: toAck(receipt) };
};

const readLockedReceipt = async (
  transaction: Prisma.TransactionClient,
  actorId: string,
  commandId: string,
  operation: CommunityOperation,
): Promise<CommunityReceiptRecord | null> => {
  await transaction.$queryRaw`
    SELECT id FROM users WHERE id = ${actorId}::uuid FOR SHARE
  `;
  const role = await readCommunityActor(transaction, actorId);
  assertCommunityOperationRole(role, operation);

  await transaction.$queryRaw`
    SELECT pg_advisory_xact_lock(
      hashtextextended('community-command:' || ${actorId}::uuid::text || ':' || ${commandId}::uuid::text, 0)
    ) IS NULL AS locked
  `;
  const receipt = await findReceipt(transaction, actorId, commandId);
  if (receipt !== null) assertCommunityOperationRole(role, receipt.operation);
  return receipt;
};

const inCommandTransaction = async <Result>(
  database: CommunityDatabase,
  execute: (transaction: Prisma.TransactionClient) => Promise<Result>,
): Promise<Result> => {
  try {
    const committed = await database.$transaction(execute, {
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
    });
    return committed;
  } catch (error: unknown) {
    if (isConfirmedCommunityRollback(error)) {
      throw new CommunityCommandConflictException(
        "COMMUNITY_WRITE_ROLLED_BACK",
      );
    }
    throw error;
  }
};

export const runCommunityCommand = async (
  database: CommunityDatabase,
  actorId: string,
  intent: CommunityCommandIntent,
  apply: (
    transaction: Prisma.TransactionClient,
  ) => Promise<CommunityCommandEffect>,
): Promise<CommunityCommandResult> => {
  const {
    operation,
    input: { commandId },
  } = intent;
  const digest = computeCommunityCommandDigest(intent);
  return inCommandTransaction(database, async (transaction) => {
    const receipt = await readLockedReceipt(
      transaction,
      actorId,
      commandId,
      operation,
    );
    if (receipt !== null) {
      if (receipt.state === CommunityCommandState.closed) {
        throw new CommunityCommandConflictException("COMMUNITY_COMMAND_CLOSED");
      }
      if (receipt.operation !== operation || receipt.digest !== digest) {
        throw new CommunityCommandConflictException(
          "COMMUNITY_COMMAND_MISMATCH",
        );
      }
      return { ack: toAck(receipt), replayed: true };
    }

    const effect = await apply(transaction);
    const ack = communityAckSchema.parse({ ...effect, commandId, operation });
    await transaction.communityCommandReceipt.create({
      data: {
        ...ack,
        actorId,
        digest,
        state: CommunityCommandState.committed,
        decidedAt: new Date(),
      },
    });
    return { ack, replayed: false };
  });
};

export const getCommunityReceipt = async (
  database: CommunityDatabase,
  actorId: string,
  commandId: string,
): Promise<CommunityReceipt> => {
  const receipt = await database.$transaction(
    async (transaction): Promise<CommunityReceipt> => {
      const role = await readCommunityActor(transaction, actorId);
      const stored = await findReceipt(transaction, actorId, commandId);
      if (stored === null) return { state: "unconfirmed", commandId };
      assertCommunityOperationRole(role, stored.operation);
      return toTerminalReceipt(stored);
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
  );
  return receipt;
};

export const closeCommunityAttempt = async (
  database: CommunityDatabase,
  actorId: string,
  commandId: string,
  operation: CommunityOperation,
): Promise<TerminalCommunityReceipt> =>
  inCommandTransaction(database, async (transaction) => {
    const receipt = await readLockedReceipt(
      transaction,
      actorId,
      commandId,
      operation,
    );
    if (receipt !== null) {
      if (receipt.operation !== operation) {
        throw new CommunityCommandConflictException(
          "COMMUNITY_COMMAND_MISMATCH",
        );
      }
      return toTerminalReceipt(receipt);
    }
    await transaction.communityCommandReceipt.create({
      data: {
        actorId,
        commandId,
        operation,
        state: CommunityCommandState.closed,
        decidedAt: new Date(),
      },
    });
    return { state: CommunityCommandState.closed, commandId, operation };
  });
