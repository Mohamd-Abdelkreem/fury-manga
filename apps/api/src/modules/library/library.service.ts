import type {
  BookmarkData,
  BookmarkRemovalData,
  WorkRatingData,
} from "@fury/contracts";
import { Prisma, UserStatus } from "@fury/database";

import { AppError } from "../../core/errors/app.error.js";
import { UnauthorizedException } from "../../core/errors/unauthorized.error.js";
import { ValidationException } from "../../core/errors/validation.error.js";
import {
  LibraryWriteConflictException,
  LibraryWorkUnavailableException,
  classifyLibraryWriteFailure,
} from "./library.errors.js";
import {
  mapBookmarkData,
  mapBookmarkRemovalData,
  mapWorkRatingData,
} from "./library.mapper.js";
import { isLibraryRatingScore } from "./library.rules.js";
import {
  createLibraryBookmark,
  createLibraryRating,
  deleteLibraryBookmark,
  findEligibleLibraryWorkById,
  findLibraryBookmark,
  findLibraryRating,
  lockLibraryOwner,
  lockLibraryWork,
  readLibraryRatingAggregate,
  replaceLibraryRatingScore,
} from "./library.queries.js";
import type {
  LibraryAggregate,
  LibraryDatabase,
  LibraryDependencies,
  LibraryWriteRelation,
} from "./library.types.js";

export class LibraryService {
  constructor(
    private readonly database: LibraryDatabase,
    private readonly dependencies: LibraryDependencies,
  ) {}

  async saveBookmark(userId: string, workId: string): Promise<BookmarkData> {
    try {
      const savedAt = await this.database.$transaction(
        (transaction) =>
          this.saveBookmarkInTransaction(transaction, userId, workId),
        { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
      );
      const data = mapBookmarkData(workId, savedAt);
      return data;
    } catch (error: unknown) {
      const recovered = await this.recoverWriteFailure(
        "bookmark",
        error,
        async () => {
          const savedAt = await this.readSavedBookmark(userId, workId);
          return savedAt === null ? null : mapBookmarkData(workId, savedAt);
        },
      );
      return recovered;
    }
  }

  async removeBookmark(
    userId: string,
    workId: string,
  ): Promise<BookmarkRemovalData> {
    try {
      await this.database.$transaction(
        (transaction) =>
          this.removeBookmarkInTransaction(transaction, userId, workId),
        { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
      );
      const data = mapBookmarkRemovalData(workId);
      return data;
    } catch (error: unknown) {
      const recovered = await this.recoverWriteFailure("bookmark", error, () =>
        mapBookmarkRemovalData(workId),
      );
      return recovered;
    }
  }

  async setRating(
    userId: string,
    workId: string,
    score: number,
  ): Promise<WorkRatingData> {
    this.assertEditableScore(score);
    try {
      const aggregate = await this.database.$transaction(
        (transaction) =>
          this.setRatingInTransaction(transaction, userId, workId, score),
        { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
      );
      const data = mapWorkRatingData(workId, score, aggregate);
      return data;
    } catch (error: unknown) {
      const recovered = await this.recoverWriteFailure(
        "workRating",
        error,
        () => this.readRatingOutcome(userId, workId),
      );
      return recovered;
    }
  }

  // Helper methods

  private async saveBookmarkInTransaction(
    transaction: Prisma.TransactionClient,
    userId: string,
    workId: string,
  ): Promise<Date> {
    await this.lockOwner(transaction, userId);
    await lockLibraryWork(transaction, workId);
    await this.assertEligibleTarget(transaction, workId);
    const existing = await findLibraryBookmark(transaction, userId, workId);
    if (existing !== null) return existing.savedAt;
    const created = await createLibraryBookmark(
      transaction,
      userId,
      workId,
      this.dependencies.currentTime(),
    );
    return created.savedAt;
  }

  private async removeBookmarkInTransaction(
    transaction: Prisma.TransactionClient,
    userId: string,
    workId: string,
  ): Promise<void> {
    await this.lockOwner(transaction, userId);
    await lockLibraryWork(transaction, workId);
    await deleteLibraryBookmark(transaction, userId, workId);
  }

  private async setRatingInTransaction(
    transaction: Prisma.TransactionClient,
    userId: string,
    workId: string,
    score: number,
  ): Promise<LibraryAggregate> {
    await this.lockOwner(transaction, userId);
    await lockLibraryWork(transaction, workId);
    await this.assertEligibleTarget(transaction, workId);
    const existing = await findLibraryRating(transaction, userId, workId);
    if (existing === null) {
      await createLibraryRating(transaction, userId, workId, score);
    } else if (existing.score !== score) {
      await replaceLibraryRatingScore(transaction, userId, workId, score);
    }
    const aggregate = await readLibraryRatingAggregate(transaction, workId);
    return aggregate;
  }

  private async lockOwner(
    transaction: Prisma.TransactionClient,
    userId: string,
  ): Promise<void> {
    const exists = await lockLibraryOwner(transaction, userId);
    const owner = exists
      ? await transaction.user.findUnique({
          where: { id: userId },
          select: { status: true, emailVerifiedAt: true },
        })
      : null;
    if (
      owner === null ||
      owner.status !== UserStatus.ACTIVE ||
      owner.emailVerifiedAt === null
    ) {
      throw new UnauthorizedException(
        "The account is unavailable. Sign in again.",
      );
    }
  }

  private async assertEligibleTarget(
    transaction: Prisma.TransactionClient,
    workId: string,
  ): Promise<void> {
    const eligible = await findEligibleLibraryWorkById(transaction, workId);
    if (eligible === null) throw new LibraryWorkUnavailableException();
  }

  /**
   * A rolled-back write is never reported as a success. A same-target uniqueness
   * failure is the one case where the authoritative state already exists, so it is
   * read back instead of the write being replayed.
   */
  private async recoverWriteFailure<T>(
    relation: LibraryWriteRelation,
    error: unknown,
    readback: () => T | null | Promise<T | null>,
  ): Promise<T> {
    if (error instanceof AppError) throw error;
    const failure = classifyLibraryWriteFailure(error, relation);
    if (failure.kind === "conflict") {
      throw new LibraryWriteConflictException();
    }
    if (failure.kind === "unavailable-target") {
      throw new LibraryWorkUnavailableException();
    }
    if (failure.kind === "same-target-replay") {
      const recovered = await readback();
      if (recovered !== null) return recovered;
    }
    throw error;
  }

  private async readSavedBookmark(
    userId: string,
    workId: string,
  ): Promise<Date | null> {
    const savedAt = await this.database.$transaction(
      async (transaction) => {
        const existing = await findLibraryBookmark(transaction, userId, workId);
        return existing?.savedAt ?? null;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
    return savedAt;
  }

  private assertEditableScore(score: number): void {
    if (!isLibraryRatingScore(score)) {
      throw new ValidationException([
        {
          field: "body.score",
          message: "Choose an integer score from one to five.",
        },
      ]);
    }
  }

  private async readRatingOutcome(
    userId: string,
    workId: string,
  ): Promise<WorkRatingData | null> {
    const outcome = await this.database.$transaction(
      async (transaction) => {
        const existing = await findLibraryRating(transaction, userId, workId);
        if (existing === null) return null;
        const aggregate = await readLibraryRatingAggregate(transaction, workId);
        const data = mapWorkRatingData(workId, existing.score, aggregate);
        return data;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
    return outcome;
  }
}
