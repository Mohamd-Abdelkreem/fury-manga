import {
  giftDesignSchema,
  paginationMetaSchema,
  type GiftDesignDto,
  type GiftGrantDto,
} from "@fury/contracts";

import type {
  GiftGrantNotices,
  SelectedGiftGrant,
} from "./gift-grant.queries.js";
import type { SelectedGiftDesign } from "./gift-design.queries.js";

export const mapGiftDesign = (design: SelectedGiftDesign): GiftDesignDto =>
  giftDesignSchema.parse({
    id: design.id,
    name: design.name,
    description: design.description,
    type: design.type,
    tone: design.tone,
    accentColor: design.accentColor,
    status: design.status,
    version: design.version,
    mediaAssetId: design.mediaAssetId,
    createdAt: design.createdAt.toISOString(),
    updatedAt: design.updatedAt.toISOString(),
    recipientCount: design._count.grants,
    thumbnail: {
      path: `/admin/gifts/designs/${design.id}/rendition`,
      version: design.version,
    },
  });

export const giftPagination = (page: number, limit: number, total: number) => {
  const totalPages = Math.ceil(total / limit);
  return paginationMetaSchema.parse({
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  });
};

export const mapGiftGrant = (
  grant: SelectedGiftGrant,
  notices: GiftGrantNotices,
): GiftGrantDto => {
  const notice = notices.get(`${grant.id}:${grant.userId}`);
  return {
    id: grant.id,
    giftId: grant.giftId,
    giftName: notice?.giftName ?? grant.gift.name,
    giftType: notice?.giftType ?? grant.gift.type,
    userId: grant.userId,
    userName: grant.recipient.fullName,
    userEmail: grant.recipient.email,
    grantedByUserId: grant.grantedByUserId,
    grantedByName: grant.grantedBy?.fullName ?? null,
    reason: grant.reason,
    grantedAt: grant.grantedAt.toISOString(),
    revokedAt: grant.revokedAt?.toISOString() ?? null,
    status: grant.revokedAt === null ? "active" : "revoked",
    revokedByUserId: grant.revokedByUserId,
    revocationReason: grant.revocationReason,
    notificationTitle: notice?.title ?? null,
    notificationBody: notice?.message ?? null,
  };
};
