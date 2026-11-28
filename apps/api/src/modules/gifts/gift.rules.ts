import { createHash } from "node:crypto";

import {
  GiftStatus,
  UserRole,
  UserStatus,
  type GiftDesign,
  type Prisma,
  type User,
} from "@fury/database";

import { ForbiddenException } from "../../core/errors/forbidden.error.js";
import { UnauthorizedException } from "../../core/errors/unauthorized.error.js";

export const isGiftEligible = (gift: Pick<GiftDesign, "status">): boolean =>
  gift.status === GiftStatus.active;

export const isAllowedGiftTransition = (
  current: GiftStatus,
  target: GiftStatus,
): boolean => current === target || current !== GiftStatus.archived;

export const isActiveVerified = (
  account: Pick<User, "status" | "emailVerifiedAt"> | null,
): boolean =>
  account?.status === UserStatus.ACTIVE && account.emailVerifiedAt !== null;

export const assertGiftAdministrator = async (
  database: Pick<Prisma.TransactionClient, "user">,
  actorId: string,
): Promise<void> => {
  const actor = await database.user.findUnique({
    where: { id: actorId },
    select: { role: true, status: true, emailVerifiedAt: true },
  });
  if (!actor || !isActiveVerified(actor))
    throw new UnauthorizedException("Authentication required.");
  if (actor.role !== UserRole.ADMIN)
    throw new ForbiddenException("Administrator access required.");
};

export const lockGiftAdministrator = async (
  transaction: Prisma.TransactionClient,
  actorId: string,
) => {
  await transaction.$queryRaw`SELECT id FROM users WHERE id = ${actorId}::uuid FOR SHARE`;
  await assertGiftAdministrator(transaction, actorId);
};

export const lockGiftCommand = async (
  transaction: Prisma.TransactionClient,
  namespace: string,
  identity: string,
) => {
  await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${namespace}), hashtext(${identity}))`;
};

export const giftCommandFingerprint = (fields: readonly unknown[]) =>
  createHash("sha256").update(JSON.stringify(fields)).digest("hex");
