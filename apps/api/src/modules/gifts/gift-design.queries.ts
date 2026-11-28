import type { GiftDesignListQuery } from "@fury/contracts";
import type { Prisma } from "@fury/database";

export const giftDesignSelection = {
  id: true,
  name: true,
  description: true,
  type: true,
  tone: true,
  accentColor: true,
  status: true,
  version: true,
  mediaAssetId: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { grants: { where: { revokedAt: null } } } },
} satisfies Prisma.GiftDesignSelect;

export type SelectedGiftDesign = Prisma.GiftDesignGetPayload<{
  select: typeof giftDesignSelection;
}>;

export const giftDesignFilter = (
  query: GiftDesignListQuery,
): Prisma.GiftDesignWhereInput => ({
  ...(query.type ? { type: query.type } : {}),
  ...(query.status ? { status: query.status } : {}),
  ...(query.search
    ? {
        OR: [
          { name: { contains: query.search, mode: "insensitive" } },
          { description: { contains: query.search, mode: "insensitive" } },
        ],
      }
    : {}),
});

export const giftDesignOrder = [
  { sortOrder: "asc" },
  { createdAt: "desc" },
  { id: "asc" },
] satisfies Prisma.GiftDesignOrderByWithRelationInput[];
