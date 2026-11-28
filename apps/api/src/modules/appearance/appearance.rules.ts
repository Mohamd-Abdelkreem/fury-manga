import type { AccountAppearance, GiftType } from "@fury/contracts";
import { MediaAssetStatus, MediaScope } from "@fury/database";

import { isGiftEligible } from "../gifts/gift.rules.js";
import { toDatabaseAdminClass } from "../media/media.rules.js";
import type { AppearanceDesignRecord } from "./appearance.queries.js";

type GiftArtworkAsset = Pick<
  AppearanceDesignRecord["mediaAsset"],
  "scope" | "mediaClass" | "status" | "width" | "height"
>;

export const isAvailableGiftArtwork = (
  kind: GiftType,
  asset: GiftArtworkAsset,
): asset is GiftArtworkAsset & { width: number; height: number } =>
  asset.scope === MediaScope.ADMIN &&
  asset.mediaClass === toDatabaseAdminClass(kind) &&
  asset.status === MediaAssetStatus.AVAILABLE &&
  asset.width !== null &&
  asset.height !== null;

export const findAvailableDesignArtwork = (
  kind: GiftType,
  design:
    | (Pick<AppearanceDesignRecord, "id" | "status" | "type"> & {
        mediaAsset: GiftArtworkAsset;
      })
    | null,
) => {
  if (design?.type !== kind || !isGiftEligible(design)) return null;
  if (!isAvailableGiftArtwork(kind, design.mediaAsset)) return null;
  return {
    id: design.id,
    width: design.mediaAsset.width,
    height: design.mediaAsset.height,
  };
};

type AppearanceSlot = {
  kind: GiftType;
  version: number;
  gift: Parameters<typeof findAvailableDesignArtwork>[1];
  hasGrant: boolean;
};

export const resolveAppearanceSelections = (
  slots: readonly AppearanceSlot[],
): AccountAppearance["selections"] => {
  const selections: AccountAppearance["selections"] = {
    avatarFrame: { designId: null, version: 0 },
    commentDecoration: { designId: null, version: 0 },
  };
  for (const { kind, version, gift, hasGrant } of slots) {
    const field = kind === "avatar_frame" ? "avatarFrame" : "commentDecoration";
    const designId = hasGrant
      ? (findAvailableDesignArtwork(kind, gift)?.id ?? null)
      : null;
    selections[field] = { designId, version };
  }
  return selections;
};
