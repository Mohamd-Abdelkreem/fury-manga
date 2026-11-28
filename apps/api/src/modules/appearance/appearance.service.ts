import {
  ownedAppearanceQuerySchema,
  setAppearanceSelectionInputSchema,
  type AccountAppearance,
  type AppearanceSelection,
  type OwnedAppearance,
  type OwnedAppearanceQuery,
  type SetAppearanceSelectionInput,
} from "@fury/contracts";
import { Prisma, type DatabaseClient } from "@fury/database";

import { appearanceGeometry } from "../../infrastructure/media/rendition-size.js";
import { UnauthorizedException } from "../../core/errors/unauthorized.error.js";
import { buildPaginationMeta } from "../../core/pagination/index.js";
import { assertActiveAccount } from "../users/account-authority.js";
import {
  AppearanceDesignIneligibleException,
  AppearanceVersionConflictException,
} from "./appearance.errors.js";
import { mapOwnedAppearanceDesign } from "./appearance.mapper.js";
import {
  lockAppearanceSlot,
  lockOwnedDesignForSelection,
  readOwnedDesignPage,
} from "./appearance.queries.js";
import { findAvailableDesignArtwork } from "./appearance.rules.js";
import { resolveAppearanceWithArtwork } from "./effective-appearance.js";

export class AppearanceService {
  constructor(private readonly database: DatabaseClient) {}

  async read(actorId: string): Promise<AccountAppearance> {
    return this.database.$transaction(
      async (transaction) =>
        (await this.readCurrentAppearance(transaction, actorId)).appearance,
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  async readWithRenditions(actorId: string) {
    return this.database.$transaction(
      async (transaction) => {
        const { appearance, artwork } = await this.readCurrentAppearance(
          transaction,
          actorId,
        );
        const avatar = artwork.user_avatar;
        return {
          ...appearance,
          avatarRendition: avatar
            ? {
                ...appearanceGeometry(
                  "user_avatar",
                  "thumbnail",
                  { density: "1", layout: "standard" },
                  avatar,
                ),
                version: avatar.version,
              }
            : null,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  async listOwned(
    actorId: string,
    input: OwnedAppearanceQuery,
  ): Promise<OwnedAppearance> {
    const query = ownedAppearanceQuerySchema.parse(input);
    return this.database.$transaction(
      async (transaction) => {
        const {
          appearance: { selections },
        } = await this.readCurrentAppearance(transaction, actorId);
        const { entries, total } = await readOwnedDesignPage(
          transaction,
          actorId,
          query,
        );
        return {
          items: entries.map(({ gift }) => mapOwnedAppearanceDesign(gift)),
          selections,
          pagination: buildPaginationMeta({
            page: query.page,
            limit: query.limit,
            total,
          }),
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  async setSelection(
    actorId: string,
    input: SetAppearanceSelectionInput,
  ): Promise<AppearanceSelection> {
    const { kind, designId, expectedVersion } =
      setAppearanceSelectionInputSchema.parse(input);
    return this.database.$transaction(
      async (transaction) => {
        await transaction.$queryRaw`SELECT id FROM users WHERE id = ${actorId}::uuid FOR SHARE`;
        await assertActiveAccount(transaction, actorId);
        const current = await lockAppearanceSlot(transaction, actorId, kind);
        const replay =
          current.giftId === designId && expectedVersion <= current.version;
        if (!replay && current.version !== expectedVersion)
          throw new AppearanceVersionConflictException();

        if (designId !== null) {
          const design = await lockOwnedDesignForSelection(
            transaction,
            actorId,
            designId,
          );
          if (findAvailableDesignArtwork(kind, design) === null)
            throw new AppearanceDesignIneligibleException();
        }
        if (replay) return { kind, designId, version: current.version };

        const saved = await transaction.accountAppearanceSlot.update({
          where: { userId_kind: { userId: actorId, kind } },
          data: { giftId: designId, version: { increment: 1 } },
          select: { version: true },
        });
        return { kind, designId, version: saved.version };
      },
      // Eligibility reads follow the row locks shared with revoke, edit and cleanup.
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  }

  // Helper methods
  private async readCurrentAppearance(
    transaction: Prisma.TransactionClient,
    actorId: string,
  ) {
    await assertActiveAccount(transaction, actorId);
    const appearances = await resolveAppearanceWithArtwork(transaction, [
      actorId,
    ]);
    const current = appearances.get(actorId);
    if (current === undefined)
      throw new UnauthorizedException(
        "جلسة الحساب غير متاحة. سجّل الدخول مجددًا.",
      );
    return current;
  }
}
