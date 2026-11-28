import type { AccountAppearance } from "@fury/contracts";
import type { Prisma } from "@fury/database";

import { resolveAccountAvatar } from "../users/account-avatar.queries.js";
import {
  readAppearanceAccounts,
  readSelectedGrants,
} from "./appearance.queries.js";
import {
  withArtworkVersion,
  type AppearanceArtwork,
} from "./appearance-artwork.js";
import { resolveAppearanceSelections } from "./appearance.rules.js";

const maxAppearanceUsers = 100;
const grantKey = (userId: string, giftId: string) => `${userId}:${giftId}`;

// Call inside a read snapshot when other projections must agree with this result.
export const resolveAppearanceWithArtwork = async (
  transaction: Prisma.TransactionClient,
  userIds: readonly string[],
): Promise<
  Map<string, { appearance: AccountAppearance; artwork: AppearanceArtwork }>
> => {
  if (userIds.length > maxAppearanceUsers)
    throw new RangeError(
      `Expected up to ${String(maxAppearanceUsers)} appearance users.`,
    );
  const ids = [...new Set(userIds)];
  if (ids.length === 0) return new Map();

  const users = await readAppearanceAccounts(transaction, ids);
  const selected = users.flatMap((user) =>
    user.appearanceSlots.flatMap(({ gift }) =>
      gift === null ? [] : [{ userId: user.id, giftId: gift.id }],
    ),
  );
  const grants =
    selected.length === 0
      ? []
      : await readSelectedGrants(transaction, selected);
  const granted = new Set(
    grants.map(({ userId, giftId }) => grantKey(userId, giftId)),
  );

  return new Map(
    users.map((user) => {
      const avatar = resolveAccountAvatar(user.id, user);
      const slots = user.appearanceSlots.map((slot) => ({
        ...slot,
        hasGrant:
          slot.gift !== null && granted.has(grantKey(user.id, slot.gift.id)),
      }));
      const selections = resolveAppearanceSelections(slots);
      const artwork: AppearanceArtwork = {};
      const asset = user.avatarBinding?.asset;
      if (avatar.assetId !== null && asset) {
        const avatarArtwork = withArtworkVersion(asset, avatar.version);
        if (avatarArtwork) artwork.user_avatar = avatarArtwork;
      }
      for (const slot of slots) {
        const confirmed =
          slot.kind === "avatar_frame"
            ? selections.avatarFrame
            : selections.commentDecoration;
        if (confirmed.designId !== null && slot.gift) {
          const designArtwork = withArtworkVersion(
            slot.gift.mediaAsset,
            slot.gift.version,
            slot.version,
          );
          if (designArtwork) artwork[slot.kind] = designArtwork;
        }
      }
      return [user.id, { appearance: { avatar, selections }, artwork }];
    }),
  );
};

export const resolveAppearanceForUsers = async (
  transaction: Prisma.TransactionClient,
  userIds: readonly string[],
): Promise<Map<string, AccountAppearance>> => {
  const resolved = await resolveAppearanceWithArtwork(transaction, userIds);
  return new Map([...resolved].map(([id, { appearance }]) => [id, appearance]));
};
