import type { Prisma } from "@fury/database";

export const lockMediaAsset = async (
  transaction: Prisma.TransactionClient,
  assetId: string,
): Promise<void> => {
  await transaction.$queryRaw`
    SELECT id FROM media_assets WHERE id = ${assetId}::uuid FOR UPDATE
  `;
};

export const hasGiftMediaReference = async (
  database: Pick<Prisma.TransactionClient, "giftDesign" | "notification">,
  assetId: string,
): Promise<boolean> => {
  const design = await database.giftDesign.findFirst({
    where: { mediaAssetId: assetId },
    select: { id: true },
  });
  if (design !== null) return true;
  const notification = await database.notification.findFirst({
    where: { giftMediaAssetId: assetId },
    select: { id: true },
  });
  return notification !== null;
};

export const hasAccountAvatarReference = async (
  database: Pick<Prisma.TransactionClient, "accountAvatarBinding">,
  assetId: string,
): Promise<boolean> => {
  const binding = await database.accountAvatarBinding.findFirst({
    where: { assetId },
    select: { userId: true },
  });
  return binding !== null;
};
