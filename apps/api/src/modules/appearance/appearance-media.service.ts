import type {
  AccountRenditionQuery,
  AppearanceSlotKind,
  CommentRenditionQuery,
  DiscussionTargetInput,
} from "@fury/contracts";
import { Prisma, type DatabaseClient } from "@fury/database";

import type { AppearanceRenditions } from "../../infrastructure/media/appearance-rendition.js";
import { appearanceGeometry } from "../../infrastructure/media/rendition-size.js";
import {
  accountAvatarSelection,
  resolveAccountAvatar,
} from "../users/account-avatar.queries.js";
import { assertActiveAccount } from "../users/account-authority.js";
import {
  discussionTargetColumns,
  findEligibleDiscussionTarget,
} from "../community/community.queries.js";
import {
  commentArtworkRevision,
  withArtworkVersion,
  type ResolvedArtwork,
} from "./appearance-artwork.js";
import {
  AppearanceRenditionUnavailableException,
  AppearanceVersionConflictException,
} from "./appearance.errors.js";
import { readOwnedDesignForRendition } from "./appearance.queries.js";
import {
  findAvailableDesignArtwork,
  isAvailableGiftArtwork,
} from "./appearance.rules.js";
import { readGiftNotificationThumbnail } from "../notifications/notification.queries.js";
import { resolveAppearanceWithArtwork } from "./effective-appearance.js";

export class AppearanceMediaService {
  constructor(
    private readonly database: DatabaseClient,
    private readonly renditions: AppearanceRenditions,
  ) {}

  async readOwnedRendition(
    actorId: string,
    designId: string | null,
    query: AccountRenditionQuery,
  ) {
    const { kind, artwork } = await this.database.$transaction(
      async (transaction) => {
        await assertActiveAccount(transaction, actorId);
        if (designId === null) {
          const account = await transaction.user.findUniqueOrThrow({
            where: { id: actorId },
            select: accountAvatarSelection,
          });
          const avatar = resolveAccountAvatar(actorId, account);
          const asset = account.avatarBinding?.asset;
          const artwork =
            avatar.assetId !== null && asset
              ? withArtworkVersion(asset, avatar.version)
              : undefined;
          return { kind: "user_avatar" as const, artwork };
        }
        const design = await readOwnedDesignForRendition(
          transaction,
          actorId,
          designId,
        );
        if (!design || !findAvailableDesignArtwork(design.type, design))
          throw new AppearanceRenditionUnavailableException();
        return {
          kind: design.type,
          artwork: withArtworkVersion(design.mediaAsset, design.version),
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    if (!artwork) throw new AppearanceRenditionUnavailableException();
    if (artwork.version !== Number(query.version))
      throw new AppearanceVersionConflictException();
    return this.readArtwork(kind, artwork, query);
  }

  async readCommentRendition(
    actorId: string | undefined,
    requested: DiscussionTargetInput & {
      commentId: string;
      kindSlot: AppearanceSlotKind;
    },
    query: CommentRenditionQuery,
  ) {
    const artwork = await this.database.$transaction(
      async (transaction) => {
        if (requested.kind === "chapter") {
          if (actorId === undefined)
            throw new AppearanceRenditionUnavailableException();
          await assertActiveAccount(transaction, actorId);
        }
        const target = await findEligibleDiscussionTarget(
          transaction,
          requested,
        );
        if (target === null)
          throw new AppearanceRenditionUnavailableException();
        const comment = await transaction.comment.findFirst({
          where: {
            id: requested.commentId,
            ...discussionTargetColumns(target),
            visibility: "visible",
          },
          select: { authorId: true },
        });
        if (comment === null)
          throw new AppearanceRenditionUnavailableException();
        const state = (
          await resolveAppearanceWithArtwork(transaction, [comment.authorId])
        ).get(comment.authorId);
        const current = state?.artwork[requested.kindSlot];
        if (
          !current ||
          commentArtworkRevision(
            requested.commentId,
            requested.kindSlot,
            current,
          ) !== query.revision
        )
          throw new AppearanceRenditionUnavailableException();
        return current;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    return this.readArtwork(requested.kindSlot, artwork, {
      ...query,
      purpose: "display",
    });
  }

  async readGiftThumbnail(actorId: string, id: string, density: "1" | "2") {
    const notice = await this.database.$transaction(
      async (transaction) => {
        await assertActiveAccount(transaction, actorId);
        return readGiftNotificationThumbnail(transaction, actorId, id);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    const kind = notice?.giftType;
    const asset = notice?.giftMediaAsset;
    if (!kind || !asset || !isAvailableGiftArtwork(kind, asset))
      throw new AppearanceRenditionUnavailableException();
    return this.renditions.read(asset, kind, "thumbnail", 48 * Number(density));
  }

  // Helper methods
  private readArtwork(
    kind: AppearanceSlotKind,
    artwork: ResolvedArtwork,
    options: Pick<AccountRenditionQuery, "purpose" | "layout" | "density">,
  ) {
    const geometry = appearanceGeometry(
      kind,
      options.purpose,
      options,
      artwork,
    );
    return this.renditions.read(artwork, kind, options.purpose, geometry.width);
  }
}
