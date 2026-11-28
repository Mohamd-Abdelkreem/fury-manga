import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import sharp from "sharp";

import {
  createGiftDesignInputSchema,
  type GiftType,
  type MediaClass,
} from "@fury/contracts";
import { createDatabaseClient, type Prisma } from "@fury/database";

import { createMediaConfig } from "../core/config/media.config.js";
import { AppearanceRenditions } from "../infrastructure/media/appearance-rendition.js";
import { ImageProcessor } from "../infrastructure/media/image-processor.js";
import { MediaStorage } from "../infrastructure/media/media-storage.js";
import { GiftGrantService } from "../modules/gifts/gift-grant.service.js";
import { GiftService } from "../modules/gifts/gift.service.js";
import { MediaService } from "../modules/media/media.service.js";

export const createGiftMediaFixture = async () => {
  const databaseUrl = process.env["DATABASE_URL"];
  if (databaseUrl === undefined)
    throw new Error("Testcontainers DATABASE_URL is required.");
  const root = await mkdtemp(join(tmpdir(), "fury-gift-media-"));
  const database = createDatabaseClient(databaseUrl);
  const storage = new MediaStorage(createMediaConfig(root));
  const processor = new ImageProcessor();
  const media = new MediaService(database, storage, processor);
  const gifts = new GiftService(
    database,
    media,
    new AppearanceRenditions(database, storage, processor),
  );
  const accountIds: string[] = [];

  const createAccount = async (
    role: "ADMIN" | "USER" = "ADMIN",
    overrides: Partial<
      Pick<
        Prisma.UserCreateInput,
        "emailVerifiedAt" | "status" | "passwordHash"
      >
    > & {
      email?: string;
    } = {},
  ) => {
    const id = randomUUID();
    await database.user.create({
      data: {
        id,
        role,
        email: `gift-media-${id}@example.test`,
        fullName: "Gift Media Fixture",
        passwordHash: "test-only",
        status: "ACTIVE",
        emailVerifiedAt: new Date(),
        ...overrides,
      },
    });
    accountIds.push(id);
    return id;
  };

  const upload = async (
    actorUserId: string,
    mediaClass: MediaClass,
    size = 192,
  ) => {
    const source = await sharp({
      create: {
        width: size,
        height: size,
        channels: 4,
        background: { r: 42, g: 92, b: 190, alpha: 0.5 },
      },
    })
      .png()
      .toBuffer();
    return (
      await media.upload({
        actorUserId,
        mediaClass,
        attemptId: randomUUID(),
        source,
        sourceName: "gift.png",
        declaredType: "image/png",
      })
    ).asset;
  };

  const bindDesign = async (
    actorUserId: string,
    mediaAssetId: string,
    type: GiftType,
    status: "active" | "archived" = "active",
  ) => {
    const input = createGiftDesignInputSchema.parse({
      name: "Gift design",
      description: "Transparent gift artwork",
      type,
      status: "active",
      mediaAssetId,
    });
    return database.$transaction(async (transaction) => {
      const acceptedId = await gifts.bindAcceptedMedia(
        transaction,
        actorUserId,
        input,
      );
      return transaction.giftDesign.create({
        data: {
          ...input,
          status,
          mediaAssetId: acceptedId,
          tone: input.tone ?? null,
          accentColor: input.accentColor ?? null,
        },
      });
    });
  };

  const close = async () => {
    const assets = { uploadedByUserId: { in: accountIds } };
    try {
      await database.accountAvatarBinding.deleteMany({
        where: { userId: { in: accountIds } },
      });
      await database.accountAppearanceSlot.deleteMany({
        where: { userId: { in: accountIds } },
      });
      await database.giftBulkTarget.deleteMany({
        where: { operation: { gift: { mediaAsset: assets } } },
      });
      await database.giftBulkOperation.deleteMany({
        where: {
          OR: [
            { gift: { mediaAsset: assets } },
            { giftId: null, actorUserId: { in: accountIds } },
          ],
        },
      });
      await database.starterGiftReceipt.deleteMany({
        where: { gift: { mediaAsset: assets } },
      });
      await database.notification.deleteMany({
        where: {
          OR: [
            { recipientUserId: { in: accountIds } },
            { giftMediaAsset: assets },
          ],
        },
      });
      await database.giftGrantCommand.deleteMany({
        where: { actorUserId: { in: accountIds } },
      });
      await database.giftGrant.deleteMany({
        where: { gift: { mediaAsset: assets } },
      });
      await database.giftDesign.deleteMany({ where: { mediaAsset: assets } });
      await database.uploadAttempt.deleteMany({
        where: { actorUserId: { in: accountIds } },
      });
      await database.mediaAsset.deleteMany({ where: assets });
      await database.user.deleteMany({ where: { id: { in: accountIds } } });
    } finally {
      await database.$disconnect();
      await rm(root, { recursive: true, force: true });
    }
  };

  const createDesign = async (
    actorId: string,
    type: GiftType = "avatar_frame",
  ) => {
    const asset = await upload(actorId, type);
    const input = {
      commandId: randomUUID(),
      name: "Measured Gift",
      description: "Transparent artwork",
      type,
      mediaAssetId: asset.id,
      status: "active" as const,
    };
    const design = await gifts.create(actorId, input);
    return { asset, design, input };
  };

  const grants = new GiftGrantService(
    database,
    () => new Date("2026-11-27T12:00:00.000Z"),
  );
  return {
    root,
    database,
    databaseUrl,
    storage,
    media,
    gifts,
    grants,
    createDesign,
    createAccount,
    upload,
    bindDesign,
    close,
  };
};
