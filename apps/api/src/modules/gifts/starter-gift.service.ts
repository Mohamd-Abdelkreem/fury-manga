import { createGiftDesignCommandSchema } from "@fury/contracts";
import { UserRole, type DatabaseClient } from "@fury/database";

import type { MediaService } from "../media/media.service.js";
import type { GiftGrantService } from "./gift-grant.service.js";
import { GiftIneligibleException } from "./gift.errors.js";
import {
  assertGiftAdministrator,
  isActiveVerified,
  lockGiftCommand,
} from "./gift.rules.js";
import type { GiftService } from "./gift.service.js";
import {
  starterArtwork,
  starterCommandId,
  starterOwnerEmail,
} from "./starter-artwork.js";

export class StarterGiftService {
  constructor(
    private readonly database: DatabaseClient,
    private readonly media: MediaService,
    private readonly gifts: GiftService,
    private readonly grants: GiftGrantService,
  ) {}

  async importInventory(
    actorId: string,
    readArtwork: (filename: string) => Promise<Buffer>,
  ) {
    await assertGiftAdministrator(this.database, actorId);
    for (const { filename, key, ...design } of starterArtwork) {
      await this.database.$transaction(
        async (transaction) => {
          await lockGiftCommand(transaction, "gift-starter-import", key);
          const existing = await transaction.giftDesign.findUnique({
            where: { starterKey: key },
            select: { id: true },
          });
          if (existing) return;

          const source = await readArtwork(filename);
          const commandId = starterCommandId(key);
          const { asset } = await this.media.resumeInternalAdminUpload({
            actorUserId: actorId,
            mediaClass: design.type,
            attemptId: commandId,
            source,
            declaredType: "image/png",
            sourceName: filename,
          });
          const input = createGiftDesignCommandSchema.parse({
            ...design,
            commandId,
            mediaAssetId: asset.id,
          });
          await this.gifts.create(actorId, input, key);
        },
        { timeout: 30_000 },
      );
    }
  }

  async provisionOwner(expectedOwnerId?: string) {
    const provisioned = await this.database.$transaction(
      async (transaction) => {
        await lockGiftCommand(
          transaction,
          "gift-starter-owner",
          starterOwnerEmail,
        );
        const [matchingOwner] = await transaction.$queryRaw<{ id: string }[]>`
        SELECT id FROM users WHERE email = ${starterOwnerEmail} FOR UPDATE
      `;
        if (
          !matchingOwner ||
          (expectedOwnerId !== undefined &&
            matchingOwner.id !== expectedOwnerId)
        )
          throw new GiftIneligibleException();
        const owner = await transaction.user.findUniqueOrThrow({
          where: { id: matchingOwner.id },
          select: { id: true, role: true, status: true, emailVerifiedAt: true },
        });
        if (owner.role !== UserRole.ADMIN || !isActiveVerified(owner))
          throw new GiftIneligibleException();

        const priorOwner = await transaction.starterGiftReceipt.findFirst({
          select: { userId: true },
        });
        if (priorOwner && priorOwner.userId !== owner.id)
          throw new GiftIneligibleException();

        const designs = await transaction.giftDesign.findMany({
          where: { starterKey: { in: starterArtwork.map(({ key }) => key) } },
          orderBy: { id: "asc" },
          select: { id: true },
        });
        if (designs.length !== starterArtwork.length)
          throw new GiftIneligibleException();
        for (const { id: giftId } of designs) {
          const prior = await transaction.starterGiftReceipt.findUnique({
            where: { userId_giftId: { userId: owner.id, giftId } },
            select: { grantId: true },
          });
          if (prior) continue;
          const grant = await this.grants.grantStarterDesign(
            transaction,
            owner.id,
            giftId,
          );
          await transaction.starterGiftReceipt.create({
            data: { userId: owner.id, giftId, grantId: grant.id },
          });
        }
        return { userId: owner.id, designCount: designs.length };
      },
      { timeout: 15_000 },
    );
    return provisioned;
  }
}
