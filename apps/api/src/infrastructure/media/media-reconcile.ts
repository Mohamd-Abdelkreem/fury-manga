import {
  MediaAssetStatus,
  UploadAttemptState,
  type DatabaseClient,
  type MediaAsset,
  type UploadAttempt,
} from "@fury/database";

import {
  hasAccountAvatarReference,
  hasGiftMediaReference,
  lockMediaAsset,
} from "./media-asset.queries.js";
import type { MediaStorage } from "./media-storage.js";
import { mediaSha256 } from "./media-digest.js";

export type MediaReconcileReport = Readonly<{
  inspected: number;
  acceptedUploads: number;
  rejectedUploads: number;
  completedRemovals: number;
  markedUnavailable: number;
  restoredAvailable: number;
  removedOrphanStages: number;
}>;

const bytesMatch = (asset: MediaAsset, bytes: Buffer): boolean =>
  asset.byteLength !== null &&
  asset.sha256 !== null &&
  bytes.length === asset.byteLength &&
  mediaSha256(bytes) === asset.sha256;

export class MediaReconciler {
  constructor(
    private readonly database: DatabaseClient,
    private readonly storage: MediaStorage,
  ) {}

  async run(limit = 100): Promise<MediaReconcileReport> {
    if (!Number.isInteger(limit) || limit < 1 || limit > 1_000) {
      throw new Error(
        "Reconciliation limit must be an integer from 1 to 1000.",
      );
    }
    this.storage.checkHealth();
    const report = {
      inspected: 0,
      acceptedUploads: 0,
      rejectedUploads: 0,
      completedRemovals: 0,
      markedUnavailable: 0,
      restoredAvailable: 0,
      removedOrphanStages: 0,
    };

    const attempts = await this.database.uploadAttempt.findMany({
      where: { state: UploadAttemptState.PENDING },
      orderBy: [{ createdAt: "asc" }, { actorUserId: "asc" }, { id: "asc" }],
      take: limit,
    });
    for (const attempt of attempts) {
      report.inspected += 1;
      const outcome = await this.reconcilePendingUpload(attempt);
      if (outcome !== null) report[outcome] += 1;
    }

    const remaining = Math.max(0, limit - report.inspected);
    const assets = await this.database.mediaAsset.findMany({
      where: {
        status: {
          in: [
            MediaAssetStatus.REMOVING,
            MediaAssetStatus.AVAILABLE,
            MediaAssetStatus.UNAVAILABLE,
          ],
        },
      },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      take: remaining,
    });
    for (const asset of assets) {
      report.inspected += 1;
      if (asset.status === MediaAssetStatus.REMOVING) {
        const outcome = await this.reconcileRemoval(asset.id);
        if (outcome !== null) report[outcome] += 1;
        continue;
      }
      const bytes = await this.storage.readPublishedIfPresent(asset.id);
      const valid = bytes !== null && bytesMatch(asset, bytes);
      if (valid && asset.status === MediaAssetStatus.UNAVAILABLE) {
        const restored = await this.database.mediaAsset.updateMany({
          where: { id: asset.id, status: MediaAssetStatus.UNAVAILABLE },
          data: { status: MediaAssetStatus.AVAILABLE },
        });
        report.restoredAvailable += restored.count;
      } else if (!valid && asset.status === MediaAssetStatus.AVAILABLE) {
        const unavailable = await this.database.mediaAsset.updateMany({
          where: { id: asset.id, status: MediaAssetStatus.AVAILABLE },
          data: { status: MediaAssetStatus.UNAVAILABLE },
        });
        report.markedUnavailable += unavailable.count;
      }
    }

    const stagedIds = await this.storage.listStagedAssetIds(limit);
    for (const assetId of stagedIds) {
      const asset = await this.database.mediaAsset.findUnique({
        where: { id: assetId },
        select: { status: true },
      });
      if (
        asset?.status !== MediaAssetStatus.PENDING &&
        !(await hasGiftMediaReference(this.database, assetId))
      ) {
        await this.storage.removeStagedIfPresent(assetId);
        report.removedOrphanStages += 1;
      }
    }
    return report;
  }

  // File operations under the asset lock are local, bounded to one asset, and
  // recoverable if the DB transaction fails. Binding uses this same lock.
  async reconcilePendingUpload(
    attempt: UploadAttempt,
  ): Promise<"acceptedUploads" | "rejectedUploads" | null> {
    return this.database.$transaction(async (transaction) => {
      if (attempt.assetId !== null)
        await lockMediaAsset(transaction, attempt.assetId);
      await transaction.$queryRaw`
        SELECT id FROM upload_attempts WHERE actor_user_id = ${attempt.actorUserId}::uuid
          AND id = ${attempt.id}::uuid FOR UPDATE
      `;
      const where = {
        actorUserId_id: { actorUserId: attempt.actorUserId, id: attempt.id },
      };
      const current = await transaction.uploadAttempt.findUnique({
        where,
        include: { asset: true },
      });
      if (current?.state !== UploadAttemptState.PENDING) return null;
      const asset = current.asset;
      if (
        asset !== null &&
        (asset.status !== MediaAssetStatus.PENDING ||
          (await hasGiftMediaReference(transaction, asset.id)))
      )
        return null;

      const bytes =
        asset === null ? null : await this.recoverPublishedBytes(asset);
      const canAccept =
        asset !== null &&
        current.sourceSha256 !== null &&
        bytes !== null &&
        bytesMatch(asset, bytes);
      const completedAt = new Date();
      if (canAccept) {
        await transaction.mediaAsset.update({
          where: { id: asset.id },
          data: {
            status: MediaAssetStatus.AVAILABLE,
            availableAt: asset.availableAt ?? completedAt,
          },
        });
        await transaction.uploadAttempt.update({
          where,
          data: { state: UploadAttemptState.ACCEPTED, completedAt },
        });
        return "acceptedUploads";
      }
      if (asset !== null) {
        await this.storage.removeStagedIfPresent(asset.id);
        await this.storage.removePublishedIfPresent(asset.id);
        await transaction.mediaAsset.update({
          where: { id: asset.id },
          data: { status: MediaAssetStatus.REMOVED, removedAt: completedAt },
        });
      }
      await transaction.uploadAttempt.update({
        where,
        data: {
          state: UploadAttemptState.REJECTED,
          safeFailureCode: "UPLOAD_INCOMPLETE",
          completedAt,
        },
      });
      return "rejectedUploads";
    });
  }

  private async recoverPublishedBytes(
    asset: MediaAsset,
  ): Promise<Buffer | null> {
    const published = await this.storage.readPublishedIfPresent(asset.id);
    if (published !== null) return published;
    const staged = await this.storage.readStaged(asset.id);
    if (staged !== null && bytesMatch(asset, staged)) {
      await this.storage.publish(asset.id);
      return staged;
    }
    return null;
  }

  private async reconcileRemoval(
    assetId: string,
  ): Promise<
    "completedRemovals" | "restoredAvailable" | "markedUnavailable" | null
  > {
    return this.database.$transaction(async (transaction) => {
      await lockMediaAsset(transaction, assetId);
      const asset = await transaction.mediaAsset.findUnique({
        where: { id: assetId },
      });
      if (asset?.status !== MediaAssetStatus.REMOVING) return null;
      if (
        (await hasAccountAvatarReference(transaction, assetId)) ||
        (await hasGiftMediaReference(transaction, assetId))
      ) {
        const bytes = await this.recoverPublishedBytes(asset);
        const recoverable = bytes !== null && bytesMatch(asset, bytes);
        await transaction.mediaAsset.update({
          where: { id: assetId },
          data: {
            status: recoverable
              ? MediaAssetStatus.AVAILABLE
              : MediaAssetStatus.UNAVAILABLE,
          },
        });
        return recoverable ? "restoredAvailable" : "markedUnavailable";
      }

      await this.storage.removePublishedIfPresent(assetId);
      await this.storage.removeStagedIfPresent(assetId);
      await transaction.mediaAsset.update({
        where: { id: assetId },
        data: { status: MediaAssetStatus.REMOVED, removedAt: new Date() },
      });
      return "completedRemovals";
    });
  }
}
