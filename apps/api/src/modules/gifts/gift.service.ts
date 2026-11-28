import {
  giftMediaClassForKind,
  type CreateGiftDesignCommand,
  type EditGiftDesignInput,
  type GiftDesignLifecycleInput,
  type GiftDesignListQuery,
  type GiftRenditionQuery,
  type GiftType,
} from "@fury/contracts";
import {
  GiftStatus,
  MediaAssetStatus,
  MediaScope,
  type DatabaseClient,
  type Prisma,
} from "@fury/database";

import { NotFoundException } from "../../core/errors/not-found.error.js";
import type { AppearanceRenditions } from "../../infrastructure/media/appearance-rendition.js";
import { adminRenditionWidth } from "../../infrastructure/media/rendition-size.js";
import { MediaUnavailableException } from "../media/media.errors.js";
import { toDatabaseAdminClass } from "../media/media.rules.js";
import type { MediaService } from "../media/media.service.js";
import {
  giftDesignFilter,
  giftDesignOrder,
  giftDesignSelection,
} from "./gift-design.queries.js";
import {
  GiftCommandConflictException,
  GiftTransitionException,
  GiftVersionConflictException,
} from "./gift.errors.js";
import { giftPagination, mapGiftDesign } from "./gift.mapper.js";
import {
  assertGiftAdministrator,
  giftCommandFingerprint,
  isAllowedGiftTransition,
  lockGiftAdministrator,
  lockGiftCommand,
} from "./gift.rules.js";

export class GiftService {
  constructor(
    private readonly database: DatabaseClient,
    private readonly media: MediaService,
    private readonly renditions: AppearanceRenditions,
  ) {}

  async bindAcceptedMedia(
    transaction: Prisma.TransactionClient,
    actorUserId: string,
    design: Readonly<{ type: GiftType; mediaAssetId: string }>,
  ): Promise<string> {
    const assetId = await this.media.requireAdminAssetForBinding(
      transaction,
      actorUserId,
      design.mediaAssetId,
      giftMediaClassForKind(design.type),
    );
    return assetId;
  }

  async create(
    actorId: string,
    { commandId, ...design }: CreateGiftDesignCommand,
    starterKey?: string,
  ) {
    const tone = design.tone ?? null;
    const fingerprint = giftCommandFingerprint([
      design.name,
      design.description,
      design.type,
      design.status,
      design.mediaAssetId,
      tone,
      starterKey ?? null,
      ...(design.accentColor == null ? [] : [design.accentColor]),
    ]);
    const saved = await this.database.$transaction(
      async (transaction) => {
        await lockGiftAdministrator(transaction, actorId);
        await lockGiftCommand(
          transaction,
          "gift-create",
          `${actorId}:${commandId}`,
        );
        const prior = await transaction.giftDesign.findUnique({
          where: {
            createActorId_createCommandId: {
              createActorId: actorId,
              createCommandId: commandId,
            },
          },
          select: { ...giftDesignSelection, createFingerprint: true },
        });
        if (prior) {
          if (prior.createFingerprint !== fingerprint)
            throw new GiftCommandConflictException();
          return prior;
        }
        await this.prepareArtwork(transaction, actorId, design);
        return transaction.giftDesign.create({
          data: {
            ...design,
            accentColor: design.accentColor ?? null,
            tone,
            starterKey: starterKey ?? null,
            createActorId: actorId,
            createCommandId: commandId,
            createFingerprint: fingerprint,
          },
          select: giftDesignSelection,
        });
      },
      { timeout: 15_000 },
    );
    return mapGiftDesign(saved);
  }

  async edit(
    actorId: string,
    giftId: string,
    { expectedVersion, targetStatus, ...design }: EditGiftDesignInput,
  ) {
    const saved = await this.database.$transaction(
      async (transaction) => {
        await lockGiftAdministrator(transaction, actorId);
        const current = await this.lockDesign(
          transaction,
          giftId,
          expectedVersion,
        );
        if (
          current.type !== design.type ||
          current.status === GiftStatus.archived ||
          (targetStatus !== undefined &&
            !isAllowedGiftTransition(current.status, targetStatus))
        ) {
          throw new GiftTransitionException();
        }
        await this.prepareArtwork(transaction, actorId, design);
        return transaction.giftDesign.update({
          where: { id: giftId },
          data: {
            ...design,
            tone: design.tone ?? null,
            accentColor:
              design.accentColor === undefined
                ? current.accentColor
                : design.accentColor,
            ...(targetStatus === undefined ? {} : { status: targetStatus }),
            version: { increment: 1 },
          },
          select: giftDesignSelection,
        });
      },
      { timeout: 15_000 },
    );
    return mapGiftDesign(saved);
  }

  async changeLifecycle(
    actorId: string,
    giftId: string,
    input: GiftDesignLifecycleInput,
  ) {
    const saved = await this.database.$transaction(async (transaction) => {
      await lockGiftAdministrator(transaction, actorId);
      const current = await this.lockDesign(
        transaction,
        giftId,
        input.expectedVersion,
      );
      if (!isAllowedGiftTransition(current.status, input.targetStatus))
        throw new GiftTransitionException();
      if (current.status === input.targetStatus) return current;
      return transaction.giftDesign.update({
        where: { id: giftId },
        data: { status: input.targetStatus, version: { increment: 1 } },
        select: giftDesignSelection,
      });
    });
    return mapGiftDesign(saved);
  }

  async get(actorId: string, giftId: string) {
    await assertGiftAdministrator(this.database, actorId);
    const design = await this.database.giftDesign.findUnique({
      where: { id: giftId },
      select: giftDesignSelection,
    });
    if (!design) throw new NotFoundException("Gift design not found.");
    return mapGiftDesign(design);
  }

  async list(actorId: string, query: GiftDesignListQuery) {
    await assertGiftAdministrator(this.database, actorId);
    const { page, limit } = query;
    const where = giftDesignFilter(query);
    const [designs, total, frames, decorations, activeGrants] =
      await this.database.$transaction(
        [
          this.database.giftDesign.findMany({
            where,
            orderBy: giftDesignOrder,
            skip: (page - 1) * limit,
            take: limit,
            select: giftDesignSelection,
          }),
          this.database.giftDesign.count({ where }),
          this.database.giftDesign.count({ where: { type: "avatar_frame" } }),
          this.database.giftDesign.count({
            where: { type: "comment_decoration" },
          }),
          this.database.giftGrant.count({ where: { revokedAt: null } }),
        ],
        { isolationLevel: "RepeatableRead" },
      );
    return {
      items: designs.map(mapGiftDesign),
      pagination: giftPagination(page, limit, total),
      counts: {
        frames,
        decorations,
        activeGrants,
      },
    };
  }

  async readRendition(
    actorId: string,
    giftId: string,
    query: GiftRenditionQuery,
  ) {
    await assertGiftAdministrator(this.database, actorId);
    const design = await this.database.giftDesign.findUnique({
      where: { id: giftId },
      select: { version: true, type: true, mediaAsset: true },
    });
    if (!design) throw new NotFoundException("Gift design not found.");
    if (design.version !== Number(query.version))
      throw new GiftVersionConflictException();
    const { mediaAsset, type } = design;
    if (
      mediaAsset.scope !== MediaScope.ADMIN ||
      mediaAsset.ownerUserId !== null ||
      mediaAsset.status !== MediaAssetStatus.AVAILABLE ||
      mediaAsset.mediaClass !== toDatabaseAdminClass(type)
    ) {
      throw new MediaUnavailableException();
    }
    const width = adminRenditionWidth(
      type,
      query.purpose,
      Number(query.density),
    );
    const rendition = await this.renditions.read(
      mediaAsset,
      type,
      query.purpose,
      width,
    );
    return rendition;
  }

  // Helper methods
  private async lockDesign(
    transaction: Prisma.TransactionClient,
    giftId: string,
    version: number,
  ) {
    await transaction.$queryRaw`SELECT id FROM gift_designs WHERE id = ${giftId}::uuid FOR UPDATE`;
    const design = await transaction.giftDesign.findUnique({
      where: { id: giftId },
      select: giftDesignSelection,
    });
    if (!design) throw new NotFoundException("Gift design not found.");
    if (version !== design.version) throw new GiftVersionConflictException();
    return design;
  }

  private async prepareArtwork(
    transaction: Prisma.TransactionClient,
    actorId: string,
    design: Pick<CreateGiftDesignCommand, "type" | "mediaAssetId">,
  ) {
    const assetId = await this.bindAcceptedMedia(transaction, actorId, design);
    const asset = await transaction.mediaAsset.findUniqueOrThrow({
      where: { id: assetId },
    });
    for (const density of [1, 2]) {
      const width = adminRenditionWidth(design.type, "thumbnail", density);
      await this.renditions.read(
        asset,
        design.type,
        "thumbnail",
        width,
        transaction,
      );
    }
  }
}
