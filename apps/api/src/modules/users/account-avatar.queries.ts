import {
  MediaAssetStatus,
  MediaClass,
  MediaScope,
  UploadAttemptState,
  type Prisma,
} from "@fury/database";

import type { AccountAvatar } from "@fury/contracts";

export const accountAvatarSelection = {
  avatarBinding: {
    select: {
      version: true,
      asset: {
        select: {
          id: true,
          width: true,
          height: true,
          sha256: true,
          byteLength: true,
          ownerUserId: true,
          scope: true,
          mediaClass: true,
          status: true,
        },
      },
    },
  },
} satisfies Prisma.UserSelect;

type AccountAvatarRecord = Prisma.UserGetPayload<{
  select: typeof accountAvatarSelection;
}>;

export const resolveAccountAvatar = (
  userId: string,
  { avatarBinding }: AccountAvatarRecord,
): AccountAvatar => {
  const asset = avatarBinding?.asset;
  const available =
    asset?.ownerUserId === userId &&
    asset.scope === MediaScope.USER &&
    asset.mediaClass === MediaClass.USER_AVATAR &&
    asset.status === MediaAssetStatus.AVAILABLE;
  return {
    assetId: available ? asset.id : null,
    version: avatarBinding?.version ?? 0,
  };
};

export const findAcceptedAvatar = (
  transaction: Prisma.TransactionClient,
  userId: string,
  assetId: string,
) =>
  transaction.mediaAsset.findFirst({
    where: {
      id: assetId,
      ownerUserId: userId,
      scope: MediaScope.USER,
      mediaClass: MediaClass.USER_AVATAR,
      status: MediaAssetStatus.AVAILABLE,
      uploadAttempt: {
        actorUserId: userId,
        state: UploadAttemptState.ACCEPTED,
      },
    },
    select: { id: true },
  });
