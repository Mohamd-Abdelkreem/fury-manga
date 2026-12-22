import {
  MediaClass,
  MediaScope,
  type DatabaseClient,
  type MediaReferenceSlot,
  type Prisma,
} from "@fury/database";

import { hasGiftMediaReference } from "../../infrastructure/media/media-asset.queries.js";

export const hasBlockingMediaReferences = async (
  database: Pick<
    Prisma.TransactionClient,
    "mediaReference" | "giftDesign" | "notification"
  >,
  assetId: string,
): Promise<boolean> => {
  const reference = await database.mediaReference.findFirst({
    where: { assetId, retiredAt: null },
    select: { id: true },
  });
  return reference !== null || (await hasGiftMediaReference(database, assetId));
};

export const findActorUploadAttempt = (
  database: DatabaseClient,
  actorUserId: string,
  attemptId: string,
) =>
  database.uploadAttempt.findUnique({
    where: { actorUserId_id: { actorUserId, id: attemptId } },
  });

export const findMediaAsset = (database: DatabaseClient, assetId: string) =>
  database.mediaAsset.findUnique({ where: { id: assetId } });

export const findReadableMediaAsset = (
  database: DatabaseClient,
  assetId: string,
  ownerUserId: string,
  isAdmin: boolean,
) =>
  database.mediaAsset.findFirst({
    where: {
      id: assetId,
      OR: [
        {
          scope: MediaScope.USER,
          mediaClass: MediaClass.USER_AVATAR,
          ownerUserId,
        },
        ...(isAdmin ? [{ scope: MediaScope.ADMIN }] : []),
      ],
    },
  });

export const findOwnedAvatarAsset = (
  database: Pick<Prisma.TransactionClient, "mediaAsset">,
  ownerUserId: string,
  assetId: string,
) =>
  database.mediaAsset.findFirst({
    where: {
      id: assetId,
      scope: MediaScope.USER,
      mediaClass: MediaClass.USER_AVATAR,
      ownerUserId,
    },
  });

export const findActiveMediaReference = (
  database: Pick<DatabaseClient, "mediaReference">,
  slot: MediaReferenceSlot,
  targetId: string,
) =>
  database.mediaReference.findFirst({
    where: {
      slot,
      retiredAt: null,
      ...(slot === "CHAPTER_PAGE"
        ? { chapterPageId: targetId }
        : { workId: targetId }),
    },
  });

type MediaReferenceTargetClient = Pick<
  Prisma.TransactionClient,
  "chapterPage" | "work"
>;

export const mediaReferenceTargetExists = async (
  database: MediaReferenceTargetClient,
  slot: MediaReferenceSlot,
  targetId: string,
): Promise<boolean> => {
  if (slot === "CHAPTER_PAGE") {
    return (
      (await database.chapterPage.count({
        where: { id: targetId, chapter: { contentType: "ILLUSTRATED" } },
      })) === 1
    );
  }
  return (await database.work.count({ where: { id: targetId } })) === 1;
};
