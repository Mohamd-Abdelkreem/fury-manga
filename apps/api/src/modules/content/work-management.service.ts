import { randomUUID } from "node:crypto";

import {
  positiveIntegerSchema,
  type AdminWork,
  type AdminWorkListItem,
  type AdminWorkListQuery,
} from "@fury/contracts";
import { Prisma, PublicationStatus, type DatabaseClient } from "@fury/database";

import { NotFoundException } from "../../core/errors/not-found.error.js";
import type { PaginationQuery } from "../../core/pagination/pagination.js";
import { buildPaginationMeta } from "../../core/pagination/pagination.js";
import {
  isTransactionConflict,
  isWorkSlugConflict,
  rethrowWriteConflict,
} from "./content-write-conflict.js";
import {
  ContentConflictException,
  ContentFeaturedConflictException,
  ContentStaleWriteException,
  ContentWorkSlugConflictException,
} from "./content.errors.js";
import { mapAdminWork, mapAdminWorkListItem } from "./content.mapper.js";
import {
  findAdminWork,
  buildAdminWorkWhere,
  findPublishedFeaturedWork,
  findFirstFreeFeaturedPosition,
  listAdminWorks,
  lockCategoryEligibilityState,
  readWorkReadiness,
} from "./content.queries.js";
import {
  assertImmutableValue,
  assertFeaturedPositionAvailable,
  assertPublicationTransition,
  assertWorkReady,
  normalizeWorkTags,
  toDatabaseStoryStatus,
  toDatabaseWorkType,
} from "./content.rules.js";
import type { ContentList, PublicationDependencies } from "./content.types.js";
import type { MediaService } from "../media/media.service.js";
import type { WorkMediaSelection } from "../media/media.types.js";
import type {
  CreateWorkBodyDto,
  ReplaceWorkCategoriesBodyDto,
  UpdateWorkBodyDto,
} from "./dto/content.dto.js";

export class WorkManagementService {
  constructor(
    private readonly database: DatabaseClient,
    private readonly mediaReferences?: Pick<MediaService, "saveWorkReferences">,
    private readonly publicationDependencies: PublicationDependencies = {
      currentTime: () => new Date(),
      createIdentifier: randomUUID,
    },
  ) {}

  async listWorks(
    pagination: PaginationQuery,
    query: AdminWorkListQuery,
  ): Promise<ContentList<AdminWorkListItem>> {
    const where = buildAdminWorkWhere(query);
    const [records, total] = await this.database.$transaction(
      async (transaction) => {
        const pageRecords = await listAdminWorks(
          transaction,
          pagination,
          query,
        );
        const filteredTotal = await transaction.work.count({ where });
        return [pageRecords, filteredTotal] as const;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    return {
      items: records.map(mapAdminWorkListItem),
      pagination: buildPaginationMeta({ ...pagination, total }),
    };
  }

  async createWork(
    data: CreateWorkBodyDto,
    actorUserId?: string,
  ): Promise<AdminWork> {
    const categoryIds = data.categoryIds ?? [];
    this.assertDistinctCategoryIds(categoryIds);
    const tags = normalizeWorkTags(data.tags ?? []);
    try {
      const created = await this.saveWorkTransaction(
        data,
        async (transaction) => {
          const categories =
            categoryIds.length === 0
              ? []
              : await this.findAssignableCategories(
                  transaction,
                  categoryIds,
                  [],
                );
          const work = await transaction.work.create({
            data: {
              ...(data.id === undefined ? {} : { id: data.id }),
              title: data.title,
              slug: data.slug,
              type: toDatabaseWorkType(data.type),
              storyStatus: toDatabaseStoryStatus(data.storyStatus),
              alternativeTitle: data.alternativeTitle ?? null,
              synopsis: data.synopsis ?? null,
              author: data.author ?? null,
              artist: data.artist ?? null,
              featuredHome: data.featuredHome ?? false,
              featuredOrder: await this.resolveFeaturedOrder(
                transaction,
                data.featuredHome ?? false,
                data.featuredOrder ?? null,
              ),
            },
            select: { id: true },
          });
          if (tags.length > 0) {
            await transaction.workTag.createMany({
              data: tags.map((normalizedTag, index) => ({
                workId: work.id,
                normalizedTag,
                position: index + 1,
              })),
            });
          }
          if (categories.length > 0) {
            await transaction.workCategory.createMany({
              data: categories.map(({ id: categoryId }) => ({
                workId: work.id,
                categoryId,
              })),
            });
          }
          const mediaSelection = this.toMediaSelection(data);
          if (
            mediaSelection.coverAssetId != null ||
            mediaSelection.backgroundAssetId != null
          ) {
            await this.saveMediaReferences(
              transaction,
              actorUserId,
              work.id,
              mediaSelection,
            );
          }
          if (data.targetState === "published") {
            const candidate = await findAdminWork(transaction, work.id);
            if (candidate === null) throw new NotFoundException();
            assertWorkReady(await readWorkReadiness(transaction, candidate));
            const featuredOrder = candidate.featuredHome
              ? candidate.featuredOrder
              : null;
            const occupied =
              featuredOrder !== null &&
              (await findPublishedFeaturedWork(transaction, featuredOrder)) !==
                null;
            assertFeaturedPositionAvailable(
              candidate.featuredHome,
              featuredOrder,
              occupied,
            );
            const publishedAt = this.publicationDependencies.currentTime();
            const eventId = this.publicationDependencies.createIdentifier();
            await transaction.publicationEvent.create({
              data: { id: eventId, workId: work.id, occurredAt: publishedAt },
            });
            await transaction.work.update({
              where: { id: work.id },
              data: {
                publicationStatus: PublicationStatus.PUBLISHED,
                publishedAt,
                currentPublicationEventId: eventId,
                version: { increment: 1 },
              },
            });
          }
          const record = await findAdminWork(transaction, work.id);
          if (record === null) throw new NotFoundException();
          return record;
        },
      );
      return mapAdminWork(created);
    } catch (error: unknown) {
      if (isWorkSlugConflict(error)) {
        const occupiedIdentity =
          data.id === undefined
            ? null
            : await this.database.work.findUnique({
                where: { id: data.id },
                select: { id: true },
              });
        if (occupiedIdentity === null) {
          throw new ContentWorkSlugConflictException();
        }
      }
      return rethrowWriteConflict(error);
    }
  }

  async getWork(workId: string): Promise<AdminWork> {
    const record = await findAdminWork(this.database, workId);
    if (record === null) throw new NotFoundException();
    return mapAdminWork(record);
  }

  async updateWork(
    workId: string,
    data: UpdateWorkBodyDto,
    actorUserId?: string,
  ): Promise<AdminWork> {
    this.assertDistinctCategoryIds(data.categoryIds ?? []);
    try {
      const updatedRecord = await this.saveWorkTransaction(
        data,
        async (transaction) => {
          await lockCategoryEligibilityState(transaction);
          await transaction.$queryRaw`
            SELECT "id" FROM "works" WHERE "id" = ${workId}::uuid FOR UPDATE
          `;
          const current = await findAdminWork(transaction, workId);
          if (current === null) throw new NotFoundException();
          const mapped = mapAdminWork(current);
          assertImmutableValue("Work slug", mapped.slug, data.slug);
          assertImmutableValue("Work type", mapped.type, data.type);
          if (current.version !== data.expectedVersion) {
            throw new ContentStaleWriteException();
          }
          const transitionRequested =
            data.targetState === "published" &&
            current.publicationStatus !== PublicationStatus.PUBLISHED;
          if (transitionRequested) {
            assertPublicationTransition(
              current.publicationStatus,
              PublicationStatus.PUBLISHED,
            );
          }

          const title = data.title ?? current.title;
          const storyStatus = data.storyStatus ?? mapped.storyStatus;
          const alternativeTitle =
            data.alternativeTitle === undefined
              ? current.alternativeTitle
              : data.alternativeTitle;
          const synopsis =
            data.synopsis === undefined ? current.synopsis : data.synopsis;
          const author =
            data.author === undefined ? current.author : data.author;
          const artist =
            data.artist === undefined ? current.artist : data.artist;
          const featuredHome = data.featuredHome ?? current.featuredHome;
          const featuredOrder = await this.resolveFeaturedOrder(
            transaction,
            featuredHome,
            data.featuredOrder ?? current.featuredOrder,
          );
          const currentCategoryIds = current.categories
            .map(({ category }) => category.id)
            .toSorted();
          const requestedCategoryIds =
            data.categoryIds === undefined
              ? currentCategoryIds
              : data.categoryIds.toSorted();
          const currentTags = current.tags.map(
            ({ normalizedTag }) => normalizedTag,
          );
          const tags =
            data.tags === undefined
              ? currentTags
              : normalizeWorkTags(data.tags);
          const tagsChanged = !this.haveSameValues(tags, currentTags);
          const categoriesChanged = !this.haveSameValues(
            requestedCategoryIds,
            currentCategoryIds,
          );
          const mediaSelection = this.toMediaSelection(data);
          const coverChanged =
            mediaSelection.coverAssetId !== undefined &&
            mediaSelection.coverAssetId !== mapped.coverAssetId;
          const backgroundChanged =
            mediaSelection.backgroundAssetId !== undefined &&
            mediaSelection.backgroundAssetId !== mapped.backgroundAssetId;
          const metadataChanged =
            title !== current.title ||
            storyStatus !== mapped.storyStatus ||
            alternativeTitle !== current.alternativeTitle ||
            synopsis !== current.synopsis ||
            author !== current.author ||
            artist !== current.artist ||
            featuredHome !== current.featuredHome ||
            featuredOrder !== current.featuredOrder;
          if (
            !metadataChanged &&
            !categoriesChanged &&
            !tagsChanged &&
            !coverChanged &&
            !backgroundChanged &&
            !transitionRequested
          ) {
            return current;
          }

          if (data.categoryIds !== undefined && categoriesChanged) {
            await this.findAssignableCategories(
              transaction,
              requestedCategoryIds,
              currentCategoryIds,
            );
          }

          const claimed = await transaction.work.updateMany({
            where: { id: workId, version: data.expectedVersion },
            data: {
              title,
              storyStatus: toDatabaseStoryStatus(storyStatus),
              alternativeTitle,
              synopsis,
              author,
              artist,
              featuredHome,
              featuredOrder,
              version: { increment: 1 },
            },
          });
          if (claimed.count !== 1) throw new ContentStaleWriteException();

          if (tagsChanged) {
            await transaction.workTag.deleteMany({ where: { workId } });
            if (tags.length > 0) {
              await transaction.workTag.createMany({
                data: tags.map((normalizedTag, index) => ({
                  workId,
                  normalizedTag,
                  position: index + 1,
                })),
              });
            }
          }
          if (categoriesChanged) {
            await transaction.workCategory.deleteMany({
              where: {
                workId,
                ...(requestedCategoryIds.length === 0
                  ? {}
                  : { categoryId: { notIn: requestedCategoryIds } }),
              },
            });
            const existingIds = new Set(currentCategoryIds);
            const newIds = requestedCategoryIds.filter(
              (categoryId) => !existingIds.has(categoryId),
            );
            if (newIds.length > 0) {
              await transaction.workCategory.createMany({
                data: newIds.map((categoryId) => ({ workId, categoryId })),
              });
            }
          }
          if (coverChanged || backgroundChanged) {
            await this.saveMediaReferences(
              transaction,
              actorUserId,
              workId,
              mediaSelection,
            );
          }
          const record = await findAdminWork(transaction, workId);
          if (record === null) throw new NotFoundException();
          if (
            current.publicationStatus === PublicationStatus.PUBLISHED ||
            transitionRequested
          ) {
            assertWorkReady(await readWorkReadiness(transaction, record));
            const featuredOrder = record.featuredHome
              ? record.featuredOrder
              : null;
            const occupied =
              featuredOrder !== null &&
              (await findPublishedFeaturedWork(
                transaction,
                featuredOrder,
                workId,
              )) !== null;
            assertFeaturedPositionAvailable(
              record.featuredHome,
              featuredOrder,
              occupied,
            );
          }
          if (transitionRequested) {
            const publishedAt = this.publicationDependencies.currentTime();
            const eventId = this.publicationDependencies.createIdentifier();
            await transaction.publicationEvent.create({
              data: { id: eventId, workId, occurredAt: publishedAt },
            });
            await transaction.work.update({
              where: { id: workId },
              data: {
                publicationStatus: PublicationStatus.PUBLISHED,
                publishedAt,
                currentPublicationEventId: eventId,
              },
            });
            const publishedRecord = await findAdminWork(transaction, workId);
            if (publishedRecord === null) throw new NotFoundException();
            return publishedRecord;
          }
          return record;
        },
      );
      return mapAdminWork(updatedRecord);
    } catch (error: unknown) {
      if (
        error instanceof ContentStaleWriteException ||
        isTransactionConflict(error)
      ) {
        throw new ContentStaleWriteException();
      }
      return rethrowWriteConflict(error);
    }
  }

  async replaceWorkCategories(
    workId: string,
    data: ReplaceWorkCategoriesBodyDto,
  ): Promise<AdminWork> {
    const requestedIds = data.categoryIds.toSorted();
    try {
      const replacedWork = await this.database.$transaction(
        async (transaction) => {
          await lockCategoryEligibilityState(transaction);
          const work = await findAdminWork(transaction, workId);
          if (work === null) throw new NotFoundException();
          const categories = await transaction.category.findMany({
            where: { id: { in: data.categoryIds } },
            select: { id: true, enabled: true },
          });
          if (categories.length !== data.categoryIds.length) {
            throw new NotFoundException(
              "One or more Categories were not found.",
            );
          }
          const currentIds = work.categories
            .map(({ category }) => category.id)
            .toSorted();
          if (this.haveSameValues(requestedIds, currentIds)) {
            return mapAdminWork(work);
          }
          if (
            work.publicationStatus === PublicationStatus.PUBLISHED &&
            !categories.some(({ enabled }) => enabled)
          ) {
            throw new ContentConflictException(
              "A published Work must retain at least one enabled Category.",
            );
          }
          const newlyDisabledCategory = categories.some(
            (category) =>
              !category.enabled && !currentIds.includes(category.id),
          );
          if (newlyDisabledCategory) {
            throw new ContentConflictException(
              "A disabled Category cannot be newly assigned.",
            );
          }
          if (work.version !== data.expectedVersion) {
            throw new ContentStaleWriteException();
          }
          const claimed = await transaction.work.updateMany({
            where: { id: workId, version: data.expectedVersion },
            data: { version: { increment: 1 } },
          });
          if (claimed.count !== 1) throw new ContentStaleWriteException();
          await transaction.workCategory.deleteMany({
            where: {
              workId,
              ...(requestedIds.length === 0
                ? {}
                : { categoryId: { notIn: requestedIds } }),
            },
          });
          const missingIds = requestedIds.filter(
            (id) => !currentIds.includes(id),
          );
          if (missingIds.length > 0) {
            await transaction.workCategory.createMany({
              data: missingIds.map((categoryId) => ({ workId, categoryId })),
            });
          }
          const updatedWork = await findAdminWork(transaction, workId);
          if (updatedWork === null) throw new NotFoundException();
          return mapAdminWork(updatedWork);
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
      return replacedWork;
    } catch (error: unknown) {
      if (
        error instanceof ContentStaleWriteException ||
        isTransactionConflict(error)
      ) {
        const authoritative = await findAdminWork(this.database, workId);
        if (authoritative === null) throw new NotFoundException();
        const authoritativeIds = authoritative.categories
          .map(({ category }) => category.id)
          .toSorted();
        if (this.haveSameValues(requestedIds, authoritativeIds)) {
          return mapAdminWork(authoritative);
        }
        throw new ContentStaleWriteException();
      }
      const writeConflict = rethrowWriteConflict(error);
      return writeConflict;
    }
  }

  // Helper methods
  private async saveWorkTransaction<T>(
    data: Pick<CreateWorkBodyDto, "featuredHome" | "featuredOrder">,
    save: (transaction: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    // Concurrent automatic assignments read the same position range. Retry
    // serialization conflicts with a fresh snapshot and recheck the Work version.
    const attempts =
      data.featuredHome === true && data.featuredOrder === undefined ? 5 : 1;
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await this.database.$transaction(save, {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        });
      } catch (error) {
        if (attempt >= attempts || !isTransactionConflict(error)) throw error;
      }
    }
  }

  private async resolveFeaturedOrder(
    transaction: Prisma.TransactionClient,
    featuredHome: boolean,
    savedOrder: number | null,
  ): Promise<number | null> {
    if (!featuredHome) return null;
    if (savedOrder !== null) return savedOrder;
    const { _max } = await transaction.work.aggregate({
      where: { featuredHome: true },
      _max: { featuredOrder: true },
    });
    const next = positiveIntegerSchema.safeParse((_max.featuredOrder ?? 0) + 1);
    if (next.success) return next.data;
    const available = await findFirstFreeFeaturedPosition(transaction);
    if (available === null) throw new ContentFeaturedConflictException();
    return available;
  }

  private assertDistinctCategoryIds(categoryIds: readonly string[]): void {
    if (
      categoryIds.length > 100 ||
      new Set(categoryIds.map((categoryId) => categoryId.toLowerCase()))
        .size !== categoryIds.length
    ) {
      throw new ContentConflictException("Work categories are invalid.");
    }
  }

  private async findAssignableCategories(
    transaction: Prisma.TransactionClient,
    categoryIds: readonly string[],
    currentCategoryIds: readonly string[],
  ): Promise<{ id: string; enabled: boolean }[]> {
    this.assertDistinctCategoryIds(categoryIds);
    await lockCategoryEligibilityState(transaction);
    const categories = await transaction.category.findMany({
      where: { id: { in: [...categoryIds] } },
      select: { id: true, enabled: true },
    });
    if (categories.length !== categoryIds.length) {
      throw new NotFoundException("One or more Categories were not found.");
    }
    if (
      categories.some(
        (category) =>
          !category.enabled && !currentCategoryIds.includes(category.id),
      )
    ) {
      throw new ContentConflictException(
        "A disabled Category cannot be newly assigned.",
      );
    }
    return categories;
  }

  private toMediaSelection(
    data:
      | Pick<CreateWorkBodyDto, "coverAssetId" | "backgroundAssetId">
      | Pick<UpdateWorkBodyDto, "coverAssetId" | "backgroundAssetId">,
  ): WorkMediaSelection {
    return {
      ...(data.coverAssetId === undefined
        ? {}
        : { coverAssetId: data.coverAssetId }),
      ...(data.backgroundAssetId === undefined
        ? {}
        : { backgroundAssetId: data.backgroundAssetId }),
    };
  }

  private async saveMediaReferences(
    transaction: Prisma.TransactionClient,
    actorUserId: string | undefined,
    workId: string,
    selection: WorkMediaSelection,
  ): Promise<void> {
    if (actorUserId === undefined || this.mediaReferences === undefined) {
      throw new Error("Work media updates require the composed P02 service.");
    }
    await this.mediaReferences.saveWorkReferences(
      transaction,
      actorUserId,
      workId,
      selection,
    );
  }

  private haveSameValues(
    left: readonly string[],
    right: readonly string[],
  ): boolean {
    return (
      left.length === right.length &&
      left.every((value, index) => value === right[index])
    );
  }
}
