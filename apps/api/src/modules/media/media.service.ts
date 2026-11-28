import { randomUUID } from "node:crypto";

import {
  paginationMetaSchema,
  type MediaClass as ContractMediaClass,
  type MediaAssetDto,
  type MediaAttemptDto,
  type MediaReferenceCreate,
  type MediaReferenceDto,
  type MediaReferenceReplace,
  type MediaReferenceRetire,
  type MediaReferenceTargetKind,
  type PaginationMeta,
} from "@fury/contracts";
import {
  MediaAssetStatus,
  MediaClass,
  MediaReferenceAction,
  MediaReferenceSlot,
  MediaScope,
  Prisma,
  PublicationStatus,
  UploadAttemptState,
  UserRole,
  UserStatus,
  type DatabaseClient,
  type MediaAsset,
  type UploadAttempt,
} from "@fury/database";

import { AppError } from "../../core/errors/app.error.js";
import { ForbiddenException } from "../../core/errors/forbidden.error.js";
import { UnauthorizedException } from "../../core/errors/unauthorized.error.js";
import { ContentNotReadyException } from "../content/content.errors.js";
import type { ImageProcessor } from "../../infrastructure/media/image-processor.js";
import type { ValidatedImage } from "../../infrastructure/media/image-validation.js";
import {
  hasAccountAvatarReference,
  lockMediaAsset,
} from "../../infrastructure/media/media-asset.queries.js";
import { readVerifiedMedia } from "../../infrastructure/media/media-read-integrity.js";
import { mediaSha256 } from "../../infrastructure/media/media-digest.js";
import {
  MediaReconciler,
  type MediaReconcileReport,
} from "../../infrastructure/media/media-reconcile.js";
import type { MediaStorage } from "../../infrastructure/media/media-storage.js";
import {
  mapMediaAsset,
  mapMediaAttempt,
  mapMediaReference,
} from "./media.mapper.js";
import {
  MediaUnavailableException,
  MediaVersionConflictException,
  MediaAssetNotFoundException,
  MediaTargetNotFoundException,
  MediaReferenceNotFoundException,
  UploadAttemptNotFoundException,
  MediaTargetConflictException,
  ChapterPageReferenceWriteException,
  MediaInUseException,
  UploadAttemptConflictException,
  UploadInProgressException,
} from "./media.errors.js";
import {
  findActorUploadAttempt,
  findMediaAsset,
  findActiveMediaReference,
  findOwnedAvatarAsset,
  hasBlockingMediaReferences,
  mediaReferenceTargetExists,
} from "./media.queries.js";
import {
  mediaReferenceRule,
  toDatabaseAdminClass,
  toDatabaseMediaClass,
  workMediaReferenceRule,
} from "./media.rules.js";
import type {
  MediaUploadReservation,
  SavedWorkMedia,
  UploadAdminCommand,
  UploadMediaCommand,
  WorkMediaSelection,
} from "./media.types.js";
import { isTransactionWriteConflict } from "./media.write-conflict.js";

export class MediaService {
  constructor(
    private readonly database: DatabaseClient,
    private readonly storage: MediaStorage,
    private readonly imageProcessor: ImageProcessor,
  ) {}

  async reconcile(limit?: number): Promise<MediaReconcileReport> {
    const reconciler = new MediaReconciler(this.database, this.storage);
    const report = await reconciler.run(limit);
    return report;
  }

  async uploadAdmin(
    command: UploadAdminCommand,
  ): Promise<{ asset: MediaAssetDto; replayed: boolean }> {
    const result = await this.upload(command);
    return result;
  }

  async resumeInternalAdminUpload(command: UploadAdminCommand) {
    const initial = await this.reserveAdminUpload(
      command.actorUserId,
      command.attemptId,
      command.mediaClass,
    );
    if (
      initial.created ||
      initial.attempt.state === UploadAttemptState.ACCEPTED
    ) {
      const uploaded = await this.completeAdminUpload(command, initial);
      return uploaded;
    }
    if (
      initial.attempt.sourceSha256 !== null &&
      initial.attempt.sourceSha256 !== mediaSha256(command.source)
    ) {
      throw new UploadAttemptConflictException();
    }
    // Internal import holds the starter key lock, so a pending attempt is from an interrupted run.
    if (initial.attempt.state === UploadAttemptState.PENDING) {
      await new MediaReconciler(
        this.database,
        this.storage,
      ).reconcilePendingUpload(initial.attempt);
    }
    const reservation = await this.restoreInterruptedAttempt(
      command,
      initial.assetId,
    );
    const uploaded = await this.completeAdminUpload(command, reservation);
    return uploaded;
  }

  async upload(
    command: UploadMediaCommand,
  ): Promise<{ asset: MediaAssetDto; replayed: boolean }> {
    const reservation = await this.reserveUpload(
      command.actorUserId,
      command.attemptId,
      command.mediaClass,
    );
    const result = await this.completeUpload(command, reservation);
    return result;
  }

  async reserveAdminUpload(
    actorUserId: string,
    attemptId: string,
    mediaClass: UploadAdminCommand["mediaClass"],
  ): Promise<MediaUploadReservation> {
    const reservation = await this.reserveUpload(
      actorUserId,
      attemptId,
      mediaClass,
    );
    return reservation;
  }

  async reserveUpload(
    actorUserId: string,
    attemptId: string,
    mediaClass: ContractMediaClass,
  ): Promise<MediaUploadReservation> {
    const actor = await this.assertActiveActor(actorUserId);
    if (mediaClass !== "user_avatar" && actor.role !== UserRole.ADMIN) {
      throw new ForbiddenException("Administrator access required.");
    }
    const expectedClass = toDatabaseMediaClass(mediaClass);
    const existing = await findActorUploadAttempt(
      this.database,
      actorUserId,
      attemptId,
    );
    if (existing !== null) {
      if (existing.mediaClass !== expectedClass) {
        throw new UploadAttemptConflictException();
      }
      return { assetId: existing.assetId, attempt: existing, created: false };
    }

    const assetId = randomUUID();
    try {
      const attempt = await this.database.$transaction(async (transaction) => {
        await transaction.mediaAsset.create({
          data: {
            id: assetId,
            mediaClass: expectedClass,
            scope:
              mediaClass === "user_avatar" ? MediaScope.USER : MediaScope.ADMIN,
            ownerUserId: mediaClass === "user_avatar" ? actorUserId : null,
            uploadedByUserId: actorUserId,
            relativeKey: `${assetId}.bin`,
          },
        });
        const createdAttempt = await transaction.uploadAttempt.create({
          data: {
            id: attemptId,
            actorUserId,
            mediaClass: expectedClass,
            assetId,
          },
        });
        return createdAttempt;
      });
      return { assetId, attempt, created: true };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        const winner = await findActorUploadAttempt(
          this.database,
          actorUserId,
          attemptId,
        );
        if (winner !== null) {
          if (winner.mediaClass !== expectedClass) {
            throw new UploadAttemptConflictException();
          }
          return { assetId: winner.assetId, attempt: winner, created: false };
        }
      }
      throw error;
    }
  }

  async completeAdminUpload(
    command: UploadAdminCommand,
    reservation: MediaUploadReservation,
  ): Promise<{ asset: MediaAssetDto; replayed: boolean }> {
    const result = await this.completeUpload(command, reservation);
    return result;
  }

  async completeUpload(
    command: UploadMediaCommand,
    reservation: MediaUploadReservation,
  ): Promise<{ asset: MediaAssetDto; replayed: boolean }> {
    const sourceSha256 = mediaSha256(command.source);
    if (!reservation.created) {
      const result = await this.resolveAttempt(
        reservation.attempt,
        command,
        sourceSha256,
      );
      return result;
    }
    const assetId = reservation.assetId;
    if (assetId === null) throw new MediaUnavailableException();
    await this.database.uploadAttempt.update({
      where: {
        actorUserId_id: {
          actorUserId: command.actorUserId,
          id: command.attemptId,
        },
      },
      data: { sourceSha256 },
    });

    let validated: ValidatedImage;
    try {
      validated = await this.imageProcessor.process(
        command.source,
        command.mediaClass,
        command.declaredType,
        command.sourceName,
      );
    } catch (error) {
      if (error instanceof AppError) {
        await this.rejectAttempt(
          command.actorUserId,
          command.attemptId,
          assetId,
          error.code,
        );
      }
      throw error;
    }

    try {
      await this.storage.stage(assetId, validated.bytes);
      await this.database.mediaAsset.update({
        where: { id: assetId },
        data: {
          contentType: validated.contentType,
          byteLength: validated.bytes.length,
          width: validated.width,
          height: validated.height,
          sha256: validated.sha256,
        },
      });
      await this.storage.publish(assetId);
    } catch {
      throw new MediaUnavailableException();
    }

    const saved = await this.database.$transaction(async (transaction) => {
      const asset = await transaction.mediaAsset.update({
        where: { id: assetId },
        data: { status: MediaAssetStatus.AVAILABLE, availableAt: new Date() },
      });
      await transaction.uploadAttempt.update({
        where: {
          actorUserId_id: {
            actorUserId: command.actorUserId,
            id: command.attemptId,
          },
        },
        data: { state: UploadAttemptState.ACCEPTED, completedAt: new Date() },
      });
      return asset;
    });
    return { asset: mapMediaAsset(saved), replayed: false };
  }

  async readAdmin(actorUserId: string, assetId: string): Promise<Buffer> {
    const asset = await this.lookupAdminAsset(actorUserId, assetId);
    const bytes = await this.readStoredAsset(asset);
    return bytes;
  }

  async read(actorUserId: string, assetId: string): Promise<Buffer> {
    const asset = await this.lookupAsset(actorUserId, assetId);
    const bytes = await this.readStoredAsset(asset);
    return bytes;
  }

  async getAdminAsset(
    actorUserId: string,
    assetId: string,
  ): Promise<MediaAssetDto> {
    const asset = await this.lookupAdminAsset(actorUserId, assetId);
    return mapMediaAsset(asset);
  }

  async getAsset(actorUserId: string, assetId: string): Promise<MediaAssetDto> {
    const asset = await this.lookupAsset(actorUserId, assetId);
    return mapMediaAsset(asset);
  }

  async getAdminAttempt(
    actorUserId: string,
    attemptId: string,
  ): Promise<MediaAttemptDto> {
    await this.assertActiveActor(actorUserId);
    const attempt = await findActorUploadAttempt(
      this.database,
      actorUserId,
      attemptId,
    );
    if (attempt === null) throw new UploadAttemptNotFoundException();
    return mapMediaAttempt(attempt);
  }

  async listAdmin(
    actorUserId: string,
    page: number,
    limit: number,
    mediaClass?: UploadAdminCommand["mediaClass"],
  ): Promise<{ items: MediaAssetDto[]; pagination: PaginationMeta }> {
    await this.assertAdmin(actorUserId);
    const where = {
      scope: MediaScope.ADMIN,
      status: MediaAssetStatus.AVAILABLE,
      ...(mediaClass === undefined
        ? {}
        : { mediaClass: toDatabaseAdminClass(mediaClass) }),
    };
    const [assets, total] = await this.database.$transaction(
      [
        this.database.mediaAsset.findMany({
          where,
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          skip: (page - 1) * limit,
          take: limit,
        }),
        this.database.mediaAsset.count({ where }),
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    const mediaPage = this.toMediaPage(assets, page, limit, total);
    return mediaPage;
  }

  async removeOwnAvatar(
    actorUserId: string,
    assetId: string,
  ): Promise<{ id: string; status: "removed" }> {
    const asset = await this.database.$transaction(
      async (transaction) => {
        await transaction.$queryRaw`SELECT id FROM users WHERE id = ${actorUserId}::uuid FOR SHARE`;
        await this.assertActiveActor(actorUserId, transaction);
        await lockMediaAsset(transaction, assetId);
        const current = await findOwnedAvatarAsset(
          transaction,
          actorUserId,
          assetId,
        );
        if (current === null) throw new MediaAssetNotFoundException();
        if (current.status === MediaAssetStatus.REMOVED) return current;
        if (current.status === MediaAssetStatus.REMOVING)
          throw new MediaUnavailableException();
        if (
          current.status !== MediaAssetStatus.AVAILABLE &&
          current.status !== MediaAssetStatus.UNAVAILABLE
        ) {
          throw new MediaAssetNotFoundException();
        }
        if (await hasAccountAvatarReference(transaction, assetId))
          throw new MediaInUseException();
        return transaction.mediaAsset.update({
          where: { id: assetId },
          data: { status: MediaAssetStatus.REMOVING },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
    return this.removeClaimedAsset(asset);
  }

  async removeAsset(
    actorUserId: string,
    assetId: string,
  ): Promise<{ id: string; status: "removed" }> {
    const actor = await this.assertActiveActor(actorUserId);
    const ownedAvatar = await findOwnedAvatarAsset(
      this.database,
      actorUserId,
      assetId,
    );
    if (ownedAvatar !== null) {
      const removal = await this.removeOwnAvatar(actorUserId, assetId);
      return removal;
    }
    if (actor.role === UserRole.ADMIN) {
      const removal = await this.removeAdminAsset(actorUserId, assetId);
      return removal;
    }
    throw new MediaAssetNotFoundException();
  }

  async getReferenceForTarget(
    actorUserId: string,
    targetKind: MediaReferenceTargetKind,
    targetId: string,
  ): Promise<MediaReferenceDto | null> {
    await this.assertAdmin(actorUserId);
    const rule = mediaReferenceRule(targetKind);
    if (
      !(await mediaReferenceTargetExists(this.database, rule.slot, targetId))
    ) {
      throw new MediaTargetNotFoundException();
    }
    const reference = await findActiveMediaReference(
      this.database,
      rule.slot,
      targetId,
    );
    return reference === null ? null : mapMediaReference(reference);
  }

  async saveWorkReferences(
    transaction: Prisma.TransactionClient,
    actorUserId: string,
    workId: string,
    selection: WorkMediaSelection,
  ): Promise<SavedWorkMedia> {
    await this.assertAdmin(actorUserId);
    if (
      !(await mediaReferenceTargetExists(
        transaction,
        MediaReferenceSlot.WORK_COVER,
        workId,
      ))
    ) {
      throw new MediaTargetNotFoundException();
    }

    const assetIds = [selection.coverAssetId, selection.backgroundAssetId]
      .filter(
        (assetId): assetId is string =>
          assetId !== undefined && assetId !== null,
      )
      .toSorted();
    for (const assetId of new Set(assetIds)) {
      await transaction.$queryRaw`
        SELECT "id" FROM "media_assets" WHERE "id" = ${assetId}::uuid FOR UPDATE
      `;
    }
    await transaction.$queryRaw`
      SELECT "id"
      FROM "media_references"
      WHERE "work_id" = ${workId}::uuid
        AND "retired_at" IS NULL
        AND "slot" IN ('work_cover', 'work_background')
      ORDER BY "slot", "id"
      FOR UPDATE
    `;
    const activeReferences = await transaction.mediaReference.findMany({
      where: {
        workId,
        retiredAt: null,
        slot: {
          in: [
            MediaReferenceSlot.WORK_COVER,
            MediaReferenceSlot.WORK_BACKGROUND,
          ],
        },
      },
      orderBy: [{ slot: "asc" }, { id: "asc" }],
    });
    const references = new Map(
      activeReferences.map((reference) => [reference.slot, reference]),
    );
    const assets = await transaction.mediaAsset.findMany({
      where: { id: { in: [...new Set(assetIds)] } },
      select: { id: true, scope: true, mediaClass: true, status: true },
    });
    const assetsById = new Map(assets.map((asset) => [asset.id, asset]));
    let changed = false;

    for (const field of ["coverAssetId", "backgroundAssetId"] as const) {
      const assetId = selection[field];
      if (assetId === undefined) continue;
      const rule = workMediaReferenceRule(field);
      const current = references.get(rule.slot);
      if (assetId === null) {
        if (current === undefined) continue;
        const resultVersion = current.version + 1;
        const retiredAt = new Date();
        const retired = await transaction.mediaReference.updateMany({
          where: {
            id: current.id,
            assetId: current.assetId,
            version: current.version,
            retiredAt: null,
          },
          data: { retiredAt, version: resultVersion },
        });
        if (retired.count !== 1) throw new MediaVersionConflictException();
        await transaction.mediaReferenceEvent.create({
          data: {
            referenceId: current.id,
            actorUserId,
            action: MediaReferenceAction.RETIRED,
            fromAssetId: current.assetId,
            resultVersion,
          },
        });
        references.delete(rule.slot);
        changed = true;
        continue;
      }

      const asset = assetsById.get(assetId);
      if (
        asset === undefined ||
        asset.scope !== MediaScope.ADMIN ||
        asset.mediaClass !== rule.mediaClass ||
        asset.status !== MediaAssetStatus.AVAILABLE
      ) {
        throw new MediaAssetNotFoundException();
      }
      if (current?.assetId === assetId) continue;
      if (current === undefined) {
        const reference = await transaction.mediaReference.create({
          data: { assetId, workId, slot: rule.slot },
        });
        await transaction.mediaReferenceEvent.create({
          data: {
            referenceId: reference.id,
            actorUserId,
            action: MediaReferenceAction.BOUND,
            toAssetId: assetId,
            resultVersion: 0,
          },
        });
        references.set(rule.slot, reference);
        changed = true;
        continue;
      }

      const resultVersion = current.version + 1;
      const replaced = await transaction.mediaReference.updateMany({
        where: {
          id: current.id,
          assetId: current.assetId,
          version: current.version,
          retiredAt: null,
        },
        data: { assetId, version: resultVersion },
      });
      if (replaced.count !== 1) throw new MediaVersionConflictException();
      const reference = await transaction.mediaReference.findUniqueOrThrow({
        where: { id: current.id },
      });
      await transaction.mediaReferenceEvent.create({
        data: {
          referenceId: current.id,
          actorUserId,
          action: MediaReferenceAction.REPLACED,
          fromAssetId: current.assetId,
          toAssetId: assetId,
          resultVersion,
        },
      });
      references.set(rule.slot, reference);
      changed = true;
    }

    return {
      coverAssetId:
        references.get(MediaReferenceSlot.WORK_COVER)?.assetId ?? null,
      backgroundAssetId:
        references.get(MediaReferenceSlot.WORK_BACKGROUND)?.assetId ?? null,
      changed,
    };
  }

  async getReference(
    actorUserId: string,
    referenceId: string,
  ): Promise<MediaReferenceDto> {
    await this.assertAdmin(actorUserId);
    const reference = await this.database.mediaReference.findFirst({
      where: { id: referenceId, retiredAt: null },
    });
    if (reference === null) throw new MediaReferenceNotFoundException();
    return mapMediaReference(reference);
  }

  async bindReference(
    actorUserId: string,
    command: MediaReferenceCreate,
  ): Promise<{ reference: MediaReferenceDto; created: boolean }> {
    await this.assertAdmin(actorUserId);
    if (command.targetKind === "chapter_page") {
      throw new ChapterPageReferenceWriteException();
    }
    const rule = mediaReferenceRule(command.targetKind);
    if (
      !(await mediaReferenceTargetExists(
        this.database,
        rule.slot,
        command.targetId,
      ))
    ) {
      throw new MediaTargetNotFoundException();
    }
    try {
      const binding = await this.database.$transaction(
        async (transaction) => {
          await this.lockWorkForMediaChange(transaction, command.targetId);
          await transaction.$queryRaw`SELECT id FROM media_assets WHERE id = ${command.assetId}::uuid FOR UPDATE`;
          const asset = await transaction.mediaAsset.findUnique({
            where: { id: command.assetId },
          });
          if (
            asset === null ||
            asset.scope !== MediaScope.ADMIN ||
            asset.mediaClass !== rule.mediaClass ||
            asset.status !== MediaAssetStatus.AVAILABLE
          ) {
            throw new MediaAssetNotFoundException();
          }
          const existing = await findActiveMediaReference(
            transaction,
            rule.slot,
            command.targetId,
          );
          if (existing !== null) {
            if (existing.assetId === command.assetId) {
              return { reference: mapMediaReference(existing), created: false };
            }
            throw new MediaTargetConflictException();
          }
          const reference = await transaction.mediaReference.create({
            data: {
              assetId: command.assetId,
              slot: rule.slot,
              ...(rule.slot === MediaReferenceSlot.CHAPTER_PAGE
                ? { chapterPageId: command.targetId }
                : { workId: command.targetId }),
            },
          });
          await transaction.mediaReferenceEvent.create({
            data: {
              referenceId: reference.id,
              actorUserId,
              action: MediaReferenceAction.BOUND,
              toAssetId: command.assetId,
              resultVersion: 0,
            },
          });
          await this.advanceWorkVersion(transaction, command.targetId);
          return { reference: mapMediaReference(reference), created: true };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
      return binding;
    } catch (error) {
      const targetRace =
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002";
      if (targetRace || isTransactionWriteConflict(error)) {
        const winner = await findActiveMediaReference(
          this.database,
          rule.slot,
          command.targetId,
        );
        if (winner?.assetId === command.assetId) {
          return { reference: mapMediaReference(winner), created: false };
        }
        if (winner === null && isTransactionWriteConflict(error)) {
          const asset = await findMediaAsset(this.database, command.assetId);
          if (
            asset === null ||
            asset.status !== MediaAssetStatus.AVAILABLE ||
            asset.scope !== MediaScope.ADMIN ||
            asset.mediaClass !== rule.mediaClass
          ) {
            throw new MediaAssetNotFoundException();
          }
        }
        throw new MediaTargetConflictException();
      }
      throw error;
    }
  }

  async replaceReference(
    actorUserId: string,
    referenceId: string,
    command: MediaReferenceReplace,
  ): Promise<MediaReferenceDto> {
    await this.assertAdmin(actorUserId);
    await this.assertWorkReferenceWriteTarget(referenceId);
    try {
      const replacement = await this.database.$transaction(
        async (transaction) => {
          const parent = await this.lockReferenceParent(
            transaction,
            referenceId,
          );
          const ids = [command.assetId, command.expectedAssetId].sort();
          for (const id of ids) {
            await transaction.$queryRaw`SELECT id FROM media_assets WHERE id = ${id}::uuid FOR UPDATE`;
          }
          await transaction.$queryRaw`SELECT id FROM media_references WHERE id = ${referenceId}::uuid FOR UPDATE`;
          const reference = await transaction.mediaReference.findUnique({
            where: { id: referenceId },
          });
          if (reference === null || reference.retiredAt !== null) {
            throw new MediaReferenceNotFoundException();
          }
          if (
            reference.assetId === command.assetId &&
            reference.version === command.expectedVersion + 1
          ) {
            const repeated = await transaction.mediaReferenceEvent.findUnique({
              where: {
                referenceId_resultVersion: {
                  referenceId,
                  resultVersion: reference.version,
                },
              },
            });
            if (
              repeated?.action === MediaReferenceAction.REPLACED &&
              repeated.actorUserId === actorUserId &&
              repeated.fromAssetId === command.expectedAssetId &&
              repeated.toAssetId === command.assetId
            ) {
              return mapMediaReference(reference);
            }
            throw new MediaVersionConflictException();
          }
          if (
            reference.assetId !== command.expectedAssetId ||
            reference.version !== command.expectedVersion
          ) {
            throw new MediaVersionConflictException();
          }
          const asset = await transaction.mediaAsset.findUnique({
            where: { id: command.assetId },
          });
          const expectedClass =
            reference.slot === MediaReferenceSlot.WORK_COVER
              ? MediaClass.WORK_COVER
              : reference.slot === MediaReferenceSlot.WORK_BACKGROUND
                ? MediaClass.WORK_BACKGROUND
                : MediaClass.CHAPTER_PAGE;
          if (
            asset === null ||
            asset.scope !== MediaScope.ADMIN ||
            asset.mediaClass !== expectedClass ||
            asset.status !== MediaAssetStatus.AVAILABLE
          ) {
            throw new MediaAssetNotFoundException();
          }
          const resultVersion = reference.version + 1;
          const updated = await transaction.mediaReference.update({
            where: { id: reference.id },
            data: { assetId: command.assetId, version: resultVersion },
          });
          await transaction.mediaReferenceEvent.create({
            data: {
              referenceId: reference.id,
              actorUserId,
              action: MediaReferenceAction.REPLACED,
              fromAssetId: reference.assetId,
              toAssetId: command.assetId,
              resultVersion,
            },
          });
          if (parent !== null)
            await this.advanceWorkVersion(transaction, parent.workId);
          return mapMediaReference(updated);
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
      return replacement;
    } catch (error) {
      if (!isTransactionWriteConflict(error)) throw error;
      const reference = await this.database.mediaReference.findUnique({
        where: { id: referenceId },
      });
      if (
        reference !== null &&
        reference.retiredAt === null &&
        reference.assetId === command.assetId &&
        reference.version === command.expectedVersion + 1
      ) {
        const event = await this.database.mediaReferenceEvent.findUnique({
          where: {
            referenceId_resultVersion: {
              referenceId,
              resultVersion: reference.version,
            },
          },
        });
        if (
          event?.action === MediaReferenceAction.REPLACED &&
          event.actorUserId === actorUserId &&
          event.fromAssetId === command.expectedAssetId &&
          event.toAssetId === command.assetId
        ) {
          return mapMediaReference(reference);
        }
      }
      throw new MediaVersionConflictException();
    }
  }

  async retireReference(
    actorUserId: string,
    referenceId: string,
    command: MediaReferenceRetire,
  ): Promise<{ id: string; status: "retired"; version: number }> {
    await this.assertAdmin(actorUserId);
    await this.assertWorkReferenceWriteTarget(referenceId);
    try {
      const retirement: { id: string; status: "retired"; version: number } =
        await this.database.$transaction(
          async (transaction) => {
            const parent = await this.lockReferenceParent(
              transaction,
              referenceId,
            );
            await transaction.$queryRaw`SELECT id FROM media_references WHERE id = ${referenceId}::uuid FOR UPDATE`;
            const reference = await transaction.mediaReference.findUnique({
              where: { id: referenceId },
            });
            if (reference === null) throw new MediaReferenceNotFoundException();
            if (reference.retiredAt !== null) {
              const repeated = await transaction.mediaReferenceEvent.findUnique(
                {
                  where: {
                    referenceId_resultVersion: {
                      referenceId,
                      resultVersion: reference.version,
                    },
                  },
                },
              );
              if (
                repeated?.action === MediaReferenceAction.RETIRED &&
                repeated.actorUserId === actorUserId &&
                repeated.fromAssetId === command.expectedAssetId &&
                reference.version === command.expectedVersion + 1
              ) {
                return {
                  id: reference.id,
                  status: "retired",
                  version: reference.version,
                };
              }
              throw new MediaReferenceNotFoundException();
            }
            if (
              reference.assetId !== command.expectedAssetId ||
              reference.version !== command.expectedVersion
            ) {
              throw new MediaVersionConflictException();
            }
            if (
              reference.slot === MediaReferenceSlot.WORK_COVER &&
              parent?.publicationStatus === PublicationStatus.PUBLISHED
            ) {
              throw new ContentNotReadyException(["coverAssetId"]);
            }
            const resultVersion = reference.version + 1;
            await transaction.mediaReference.update({
              where: { id: reference.id },
              data: { retiredAt: new Date(), version: resultVersion },
            });
            await transaction.mediaReferenceEvent.create({
              data: {
                referenceId: reference.id,
                actorUserId,
                action: MediaReferenceAction.RETIRED,
                fromAssetId: reference.assetId,
                resultVersion,
              },
            });
            if (parent !== null)
              await this.advanceWorkVersion(transaction, parent.workId);
            return {
              id: reference.id,
              status: "retired",
              version: resultVersion,
            };
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
      return retirement;
    } catch (error) {
      if (!isTransactionWriteConflict(error)) throw error;
      const reference = await this.database.mediaReference.findUnique({
        where: { id: referenceId },
      });
      if (
        reference !== null &&
        reference.retiredAt !== null &&
        reference.assetId === command.expectedAssetId &&
        reference.version === command.expectedVersion + 1
      ) {
        const event = await this.database.mediaReferenceEvent.findUnique({
          where: {
            referenceId_resultVersion: {
              referenceId,
              resultVersion: reference.version,
            },
          },
        });
        if (
          event?.action === MediaReferenceAction.RETIRED &&
          event.actorUserId === actorUserId &&
          event.fromAssetId === command.expectedAssetId
        ) {
          return {
            id: reference.id,
            status: "retired",
            version: reference.version,
          };
        }
      }
      throw new MediaVersionConflictException();
    }
  }

  async requireAdminAssetForBinding(
    transaction: Prisma.TransactionClient,
    actorUserId: string,
    assetId: string,
    mediaClass: UploadAdminCommand["mediaClass"],
  ): Promise<string> {
    await transaction.$queryRaw`
      SELECT id FROM users WHERE id = ${actorUserId}::uuid FOR SHARE
    `;
    await this.assertAdmin(actorUserId, transaction);
    await lockMediaAsset(transaction, assetId);
    const asset = await transaction.mediaAsset.findFirst({
      where: {
        id: assetId,
        scope: MediaScope.ADMIN,
        ownerUserId: null,
        mediaClass: toDatabaseAdminClass(mediaClass),
        status: MediaAssetStatus.AVAILABLE,
      },
      select: { id: true },
    });
    if (asset === null) throw new MediaAssetNotFoundException();
    return asset.id;
  }

  async removeAdminAsset(
    actorUserId: string,
    assetId: string,
  ): Promise<{ id: string; status: "removed" }> {
    await this.assertAdmin(actorUserId);
    let asset: MediaAsset;
    try {
      asset = await this.database.$transaction(
        async (transaction) => {
          await lockMediaAsset(transaction, assetId);
          const current = await transaction.mediaAsset.findUnique({
            where: { id: assetId },
          });
          if (current === null || current.scope !== MediaScope.ADMIN) {
            throw new MediaAssetNotFoundException();
          }
          if (current.status === MediaAssetStatus.REMOVED) return current;
          if (current.status === MediaAssetStatus.REMOVING)
            throw new MediaUnavailableException();
          if (
            current.status !== MediaAssetStatus.AVAILABLE &&
            current.status !== MediaAssetStatus.UNAVAILABLE
          ) {
            throw new MediaAssetNotFoundException();
          }
          if (await hasBlockingMediaReferences(transaction, assetId)) {
            throw new MediaInUseException();
          }
          const removingAsset = await transaction.mediaAsset.update({
            where: { id: assetId },
            data: { status: MediaAssetStatus.REMOVING },
          });
          return removingAsset;
        },
        // Read references after any binding transaction holding the asset lock commits.
        { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
      );
    } catch (error) {
      if (!isTransactionWriteConflict(error)) throw error;
      if (await hasBlockingMediaReferences(this.database, assetId)) {
        throw new MediaInUseException();
      }
      const current = await findMediaAsset(this.database, assetId);
      if (current?.status === MediaAssetStatus.REMOVED) {
        return { id: assetId, status: "removed" };
      }
      throw new MediaUnavailableException();
    }
    return this.removeClaimedAsset(asset);
  }

  // Helper methods
  private async removeClaimedAsset(
    asset: MediaAsset,
  ): Promise<{ id: string; status: "removed" }> {
    if (asset.status === MediaAssetStatus.REMOVED) {
      return { id: asset.id, status: "removed" };
    }
    try {
      await this.storage.remove(asset.id);
    } catch {
      throw new MediaUnavailableException();
    }
    await this.database.mediaAsset.update({
      where: { id: asset.id },
      data: { status: MediaAssetStatus.REMOVED, removedAt: new Date() },
    });
    return { id: asset.id, status: "removed" };
  }

  private async restoreInterruptedAttempt(
    command: UploadAdminCommand,
    assetId: string | null,
  ) {
    const reservation = await this.database.$transaction(
      async (transaction) => {
        const where = {
          actorUserId_id: {
            actorUserId: command.actorUserId,
            id: command.attemptId,
          },
        };
        if (assetId !== null) await lockMediaAsset(transaction, assetId);
        const attempt = await transaction.uploadAttempt.findUniqueOrThrow({
          where,
        });
        if (
          assetId === null ||
          attempt.state !== UploadAttemptState.REJECTED ||
          attempt.safeFailureCode !== "UPLOAD_INCOMPLETE"
        ) {
          return { assetId: attempt.assetId, attempt, created: false };
        }
        await transaction.mediaAsset.update({
          where: { id: assetId },
          data: {
            status: MediaAssetStatus.PENDING,
            removedAt: null,
            width: null,
            height: null,
            byteLength: null,
            contentType: null,
            sha256: null,
          },
        });
        const restored = await transaction.uploadAttempt.update({
          where,
          data: {
            state: UploadAttemptState.PENDING,
            completedAt: null,
            safeFailureCode: null,
          },
        });
        return { assetId, attempt: restored, created: true };
      },
    );
    return reservation;
  }

  private async assertWorkReferenceWriteTarget(
    referenceId: string,
  ): Promise<void> {
    const reference = await this.database.mediaReference.findUnique({
      where: { id: referenceId },
      select: { slot: true },
    });
    if (reference === null) {
      throw new MediaReferenceNotFoundException();
    }
    if (reference.slot === MediaReferenceSlot.CHAPTER_PAGE) {
      throw new ChapterPageReferenceWriteException();
    }
  }

  private async lockWorkForMediaChange(
    transaction: Prisma.TransactionClient,
    workId: string,
  ): Promise<PublicationStatus> {
    await transaction.$queryRaw`SELECT id FROM works WHERE id = ${workId}::uuid FOR UPDATE`;
    const work = await transaction.work.findUnique({
      where: { id: workId },
      select: { publicationStatus: true },
    });
    if (work === null) throw new MediaTargetNotFoundException();
    return work.publicationStatus;
  }

  private async lockReferenceParent(
    transaction: Prisma.TransactionClient,
    referenceId: string,
  ): Promise<{ workId: string; publicationStatus: PublicationStatus } | null> {
    const reference = await transaction.mediaReference.findUnique({
      where: { id: referenceId },
      select: { workId: true },
    });
    if (reference?.workId === null || reference?.workId === undefined)
      return null;
    const publicationStatus = await this.lockWorkForMediaChange(
      transaction,
      reference.workId,
    );
    return { workId: reference.workId, publicationStatus };
  }

  private async advanceWorkVersion(
    transaction: Prisma.TransactionClient,
    workId: string,
  ): Promise<void> {
    await transaction.work.update({
      where: { id: workId },
      data: { version: { increment: 1 } },
    });
  }

  private async readStoredAsset(asset: MediaAsset): Promise<Buffer> {
    try {
      const bytes = await readVerifiedMedia(this.storage, asset);
      return bytes;
    } catch {
      throw new MediaUnavailableException();
    }
  }

  private toMediaPage(
    assets: MediaAsset[],
    page: number,
    limit: number,
    total: number,
  ): { items: MediaAssetDto[]; pagination: PaginationMeta } {
    const totalPages = Math.ceil(total / limit);
    return {
      items: assets.map(mapMediaAsset),
      pagination: paginationMetaSchema.parse({
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      }),
    };
  }

  private async lookupAdminAsset(actorUserId: string, assetId: string) {
    await this.assertAdmin(actorUserId);
    const asset = await findMediaAsset(this.database, assetId);
    if (asset === null || asset.scope !== MediaScope.ADMIN) {
      throw new MediaAssetNotFoundException();
    }
    if (asset.status === MediaAssetStatus.REMOVED) {
      throw new MediaAssetNotFoundException();
    }
    if (asset.status !== MediaAssetStatus.AVAILABLE)
      throw new MediaUnavailableException();
    return asset;
  }

  private async lookupAsset(actorUserId: string, assetId: string) {
    const actor = await this.assertActiveActor(actorUserId);
    const ownedAvatar = await findOwnedAvatarAsset(
      this.database,
      actorUserId,
      assetId,
    );
    if (ownedAvatar !== null) {
      if (ownedAvatar.status === MediaAssetStatus.REMOVED) {
        throw new MediaAssetNotFoundException();
      }
      if (ownedAvatar.status !== MediaAssetStatus.AVAILABLE)
        throw new MediaUnavailableException();
      return ownedAvatar;
    }
    const asset = await findMediaAsset(this.database, assetId);
    if (
      asset === null ||
      asset.scope !== MediaScope.ADMIN ||
      actor.role !== UserRole.ADMIN
    ) {
      throw new MediaAssetNotFoundException();
    }
    if (asset.status === MediaAssetStatus.REMOVED) {
      throw new MediaAssetNotFoundException();
    }
    if (asset.status !== MediaAssetStatus.AVAILABLE)
      throw new MediaUnavailableException();
    return asset;
  }

  private async assertAdmin(
    actorUserId: string,
    database: Pick<Prisma.TransactionClient, "user"> = this.database,
  ): Promise<void> {
    const actor = await this.assertActiveActor(actorUserId, database);
    if (actor.role !== UserRole.ADMIN) {
      throw new ForbiddenException("Administrator access required.");
    }
  }

  private async assertActiveActor(
    actorUserId: string,
    database: Pick<Prisma.TransactionClient, "user"> = this.database,
  ) {
    const actor = await database.user.findUnique({
      where: { id: actorUserId },
      select: { role: true, status: true, emailVerifiedAt: true },
    });
    if (
      actor === null ||
      actor.status !== UserStatus.ACTIVE ||
      actor.emailVerifiedAt === null
    ) {
      throw new UnauthorizedException("Authentication required.");
    }
    return actor;
  }

  private async resolveAttempt(
    attempt: UploadAttempt,
    command: UploadMediaCommand,
    sourceSha256: string,
  ): Promise<{ asset: MediaAssetDto; replayed: boolean }> {
    if (
      attempt.mediaClass !== toDatabaseMediaClass(command.mediaClass) ||
      attempt.state === UploadAttemptState.REJECTED ||
      (attempt.sourceSha256 !== null && attempt.sourceSha256 !== sourceSha256)
    ) {
      throw new UploadAttemptConflictException();
    }
    if (attempt.state === UploadAttemptState.PENDING) {
      throw new UploadInProgressException();
    }
    if (attempt.sourceSha256 !== sourceSha256) {
      throw new UploadAttemptConflictException();
    }
    if (attempt.assetId === null) throw new MediaUnavailableException();
    const asset = await findMediaAsset(this.database, attempt.assetId);
    if (asset === null || asset.status !== MediaAssetStatus.AVAILABLE)
      throw new MediaUnavailableException();
    await this.read(command.actorUserId, asset.id);
    return { asset: mapMediaAsset(asset), replayed: true };
  }

  private async rejectAttempt(
    actorUserId: string,
    attemptId: string,
    assetId: string,
    failureCode: string,
  ): Promise<void> {
    await this.database.$transaction(async (transaction) => {
      await transaction.mediaAsset.update({
        where: { id: assetId },
        data: { status: MediaAssetStatus.REMOVED, removedAt: new Date() },
      });
      await transaction.uploadAttempt.update({
        where: { actorUserId_id: { actorUserId, id: attemptId } },
        data: {
          state: UploadAttemptState.REJECTED,
          safeFailureCode: failureCode,
          completedAt: new Date(),
        },
      });
    });
  }
}
