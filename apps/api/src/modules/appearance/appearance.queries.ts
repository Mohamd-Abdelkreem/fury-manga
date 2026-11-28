import type { Prisma } from "@fury/database";
import type { GiftType, OwnedAppearanceQuery } from "@fury/contracts";

import { accountAvatarSelection } from "../users/account-avatar.queries.js";

export const appearanceDesignSelection = {
  id: true,
  type: true,
  status: true,
  version: true,
  mediaAsset: {
    select: {
      id: true,
      sha256: true,
      byteLength: true,
      scope: true,
      mediaClass: true,
      status: true,
      width: true,
      height: true,
    },
  },
} satisfies Prisma.GiftDesignSelect;

export type AppearanceDesignRecord = Prisma.GiftDesignGetPayload<{
  select: typeof appearanceDesignSelection;
}>;

export const readAppearanceAccounts = (
  transaction: Prisma.TransactionClient,
  userIds: string[],
) =>
  transaction.user.findMany({
    where: { id: { in: userIds } },
    select: {
      id: true,
      ...accountAvatarSelection,
      appearanceSlots: {
        select: {
          kind: true,
          version: true,
          gift: { select: appearanceDesignSelection },
        },
      },
    },
  });

export const readSelectedGrants = (
  transaction: Prisma.TransactionClient,
  selected: { userId: string; giftId: string }[],
) =>
  transaction.giftGrant.findMany({
    where: { revokedAt: null, OR: selected },
    select: { userId: true, giftId: true },
  });

const inventoryDesignSelection = {
  ...appearanceDesignSelection,
  name: true,
  description: true,
  tone: true,
  accentColor: true,
  version: true,
} satisfies Prisma.GiftDesignSelect;

export type InventoryDesignRecord = Prisma.GiftDesignGetPayload<{
  select: typeof inventoryDesignSelection;
}>;

export const readOwnedDesignPage = async (
  transaction: Prisma.TransactionClient,
  actorId: string,
  { kind, page, limit }: OwnedAppearanceQuery,
) => {
  const where: Prisma.GiftGrantWhereInput = {
    userId: actorId,
    revokedAt: null,
    ...(kind === undefined ? {} : { gift: { type: kind } }),
  };
  const entries = await transaction.giftGrant.findMany({
    where,
    orderBy: [
      { gift: { type: "asc" } },
      { gift: { sortOrder: "asc" } },
      { gift: { createdAt: "desc" } },
      { giftId: "asc" },
    ],
    skip: (page - 1) * limit,
    take: limit,
    select: { gift: { select: inventoryDesignSelection } },
  });
  const total = await transaction.giftGrant.count({ where });
  return { entries, total };
};

export const lockAppearanceSlot = async (
  transaction: Prisma.TransactionClient,
  userId: string,
  kind: GiftType,
) => {
  await transaction.$executeRaw`
    INSERT INTO account_appearance_slots (user_id, kind)
    VALUES (${userId}::uuid, ${kind}::gift_type)
    ON CONFLICT (user_id, kind) DO NOTHING
  `;
  await transaction.$queryRaw`
    SELECT user_id FROM account_appearance_slots
    WHERE user_id = ${userId}::uuid AND kind = ${kind}::gift_type FOR UPDATE
  `;
  return transaction.accountAppearanceSlot.findUniqueOrThrow({
    where: { userId_kind: { userId, kind } },
    select: { giftId: true, version: true },
  });
};

export const lockOwnedDesignForSelection = async (
  transaction: Prisma.TransactionClient,
  userId: string,
  giftId: string,
) => {
  // Use design -> asset lock order, as in the admin design editor.
  const [design] = await transaction.$queryRaw<{ assetId: string }[]>`
    SELECT media_asset_id AS "assetId" FROM gift_designs WHERE id = ${giftId}::uuid FOR SHARE
  `;
  if (design === undefined) return null;

  await transaction.$queryRaw`
    SELECT id FROM media_assets WHERE id = ${design.assetId}::uuid FOR SHARE
  `;
  const [grant] = await transaction.$queryRaw<{ id: string }[]>`
    SELECT id FROM gift_grants
    WHERE user_id = ${userId}::uuid AND gift_id = ${giftId}::uuid AND revoked_at IS NULL
    FOR SHARE
  `;
  if (grant === undefined) return null;

  return transaction.giftDesign.findUnique({
    where: { id: giftId },
    select: appearanceDesignSelection,
  });
};

export const readOwnedDesignForRendition = (
  transaction: Prisma.TransactionClient,
  actorId: string,
  designId: string,
) =>
  transaction.giftDesign.findFirst({
    where: {
      id: designId,
      grants: { some: { userId: actorId, revokedAt: null } },
    },
    select: appearanceDesignSelection,
  });

export const countOwnedAppearanceDesigns = (
  transaction: Prisma.TransactionClient,
  actorId: string,
) =>
  transaction.giftGrant.count({ where: { userId: actorId, revokedAt: null } });
