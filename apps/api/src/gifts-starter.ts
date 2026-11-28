import { readFile } from "node:fs/promises";

import { giftIdSchema } from "@fury/contracts";
import { createDatabaseClient } from "@fury/database";

import { databaseConfig } from "./core/config/database.config.js";
import { getMediaConfig } from "./core/config/media.config.js";
import { AppearanceRenditions } from "./infrastructure/media/appearance-rendition.js";
import { ImageProcessor } from "./infrastructure/media/image-processor.js";
import { MediaStorage } from "./infrastructure/media/media-storage.js";
import { GiftGrantService } from "./modules/gifts/gift-grant.service.js";
import { GiftService } from "./modules/gifts/gift.service.js";
import {
  starterArtwork,
  starterOwnerEmail,
} from "./modules/gifts/starter-artwork.js";
import { StarterGiftService } from "./modules/gifts/starter-gift.service.js";
import { assertGiftAdministrator } from "./modules/gifts/gift.rules.js";
import { MediaService } from "./modules/media/media.service.js";

async function run() {
  const [operation, rawAdminId, ...extra] = process.argv.slice(2);
  const adminId = giftIdSchema.safeParse(rawAdminId).data;
  if (
    extra.length > 0 ||
    adminId === undefined ||
    (operation !== "import" &&
      operation !== "provision" &&
      operation !== "verify")
  )
    throw new Error(
      "Usage: pnpm gifts:starter <import|provision|verify> <admin-id>",
    );

  const database = createDatabaseClient(databaseConfig.url);
  try {
    const storage = new MediaStorage(getMediaConfig());
    const processor = new ImageProcessor();
    const media = new MediaService(database, storage, processor);
    const gifts = new GiftService(
      database,
      media,
      new AppearanceRenditions(database, storage, processor),
    );
    const starter = new StarterGiftService(
      database,
      media,
      gifts,
      new GiftGrantService(database, () => new Date()),
    );

    if (operation === "import") {
      await starter.importInventory(adminId, (file) =>
        readFile(
          new URL(
            `../../../docs/design/appearance-assets/${file}`,
            import.meta.url,
          ),
        ),
      );
      console.log(
        JSON.stringify({ importedKeys: starterArtwork.map(({ key }) => key) }),
      );
      return;
    }
    if (operation === "provision") {
      console.log(JSON.stringify(await starter.provisionOwner(adminId)));
      return;
    }

    await assertGiftAdministrator(database, adminId);
    const owner = await database.user.findUnique({
      where: { email: starterOwnerEmail },
      select: { id: true },
    });
    if (owner?.id !== adminId)
      throw new Error("The ID does not identify the configured starter owner.");
    const receipts = await database.starterGiftReceipt.findMany({
      take: starterArtwork.length + 1,
      include: {
        gift: true,
        grant: {
          select: { id: true, userId: true, giftId: true, revokedAt: true },
        },
      },
    });
    const keys = new Set(receipts.map(({ gift }) => gift.starterKey));
    if (
      receipts.length !== starterArtwork.length ||
      starterArtwork.some(({ key }) => !keys.has(key)) ||
      receipts.some(
        ({ grant, userId, giftId }) =>
          userId !== adminId ||
          grant.userId !== adminId ||
          grant.giftId !== giftId,
      )
    )
      throw new Error(
        "The starter receipt inventory or ownership does not match the configured owner.",
      );
    const inventory = [];
    for (const { gift, grant } of receipts) {
      const thumbnail = await gifts.readRendition(adminId, gift.id, {
        purpose: "thumbnail",
        density: "1",
        version: String(gift.version),
      });
      if (thumbnail.bytes.length === 0)
        throw new Error("A starter thumbnail is empty.");
      inventory.push({
        key: gift.starterKey,
        type: gift.type,
        grantId: grant.id,
        revokedAt: grant.revokedAt,
        thumbnailBytes: thumbnail.bytes.length,
      });
    }
    console.log(JSON.stringify({ ownerId: adminId, inventory }));
  } finally {
    await database.$disconnect();
  }
}

run().catch((error: unknown) => {
  const message =
    error instanceof Error &&
    (error.message.startsWith("Usage:") ||
      error.message.startsWith("The ") ||
      error.message.startsWith("A starter"))
      ? error.message
      : "Starter gift command failed. Check the configured database, media, and admin identity.";
  console.error(message);
  process.exitCode = 1;
});
