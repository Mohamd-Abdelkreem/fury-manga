import { Prisma } from "@fury/database";

import { UnauthorizedException } from "../../core/errors/unauthorized.error.js";
import {
  ReaderChapterUnavailableException,
  ReaderVisitConflictException,
  isReaderVisitUniqueViolation,
  isReaderTransactionConflict,
} from "./reader.errors.js";
import {
  countReaderVisitsBetween,
  createReaderVisit,
  findReaderEligibleChapter,
  findReaderEligibleWork,
  findReaderVisit,
  readReaderOwnerState,
  lockReaderWriteTarget,
} from "./reader.queries.js";
import { mapReaderOpenData } from "./reader.mapper.js";
import {
  isReaderAccountEligible,
  READER_VISIT_WINDOW_MS,
} from "./reader.rules.js";
import type {
  ReaderDatabase,
  ReaderDependencies,
  ReaderOpenResult,
} from "./reader.types.js";

export class ChapterOpensService {
  constructor(
    private readonly database: ReaderDatabase,
    private readonly dependencies: ReaderDependencies,
  ) {}

  /**
   * Records one deliberate visit of an eligible Chapter.
   *
   * The visit identity is the deduplication identity, so a repeated dispatch,
   * remount or retry of the same visit returns the original occurrence instead
   * of a second event. Reusing one identity for another Chapter is a conflict.
   * The current authority is rechecked before a replay is acknowledged, and a
   * denied entry records nothing at all.
   */
  async recordChapterOpen(
    userId: string,
    workSlug: string,
    chapterNumber: number,
    visitId: string,
  ): Promise<ReaderOpenResult> {
    try {
      const acceptedVisit = await this.acceptVisit(
        userId,
        workSlug,
        chapterNumber,
        visitId,
      );
      return acceptedVisit;
    } catch (error) {
      if (isReaderTransactionConflict(error))
        throw new ReaderVisitConflictException();
      if (!isReaderVisitUniqueViolation(error)) throw error;
      const acceptedVisit = await this.resolveRacedVisit(
        userId,
        workSlug,
        chapterNumber,
        visitId,
      );
      return acceptedVisit;
    }
  }

  /**
   * The actor's own accepted visits in the rolling seven-day window. It is an
   * internal source for later approved consumers; no public destination and no
   * individual history is exposed.
   */
  async countRecentVisits(userId: string): Promise<number> {
    const now = this.dependencies.currentTime();
    const since = new Date(now.getTime() - READER_VISIT_WINDOW_MS);
    const visitCount = await this.database.$transaction(
      (transaction) =>
        countReaderVisitsBetween(transaction, userId, since, now),
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    return visitCount;
  }

  // Helper methods

  private async acceptVisit(
    userId: string,
    workSlug: string,
    chapterNumber: number,
    visitId: string,
  ): Promise<ReaderOpenResult> {
    const acceptedVisit = await this.database.$transaction<ReaderOpenResult>(
      async (transaction) => {
        await lockReaderWriteTarget(
          transaction,
          userId,
          workSlug,
          chapterNumber,
        );
        await this.assertCurrentReader(transaction, userId);
        const chapter = await this.resolveEligibleChapter(
          transaction,
          workSlug,
          chapterNumber,
        );
        const existing = await findReaderVisit(transaction, userId, visitId);
        if (existing !== null) {
          if (existing.chapterId !== chapter.id) {
            throw new ReaderVisitConflictException();
          }
          return { outcome: "replayed", visit: mapReaderOpenData(existing) };
        }
        const created = await createReaderVisit(transaction, {
          userId,
          chapterId: chapter.id,
          visitId,
          occurredAt: this.dependencies.currentTime(),
        });
        return { outcome: "created", visit: mapReaderOpenData(created) };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
    return acceptedVisit;
  }

  /**
   * Resolves a visit that a concurrent acceptance already recorded. The current
   * authority is rechecked before the replay is acknowledged.
   */
  private async resolveRacedVisit(
    userId: string,
    workSlug: string,
    chapterNumber: number,
    visitId: string,
  ): Promise<ReaderOpenResult> {
    const acceptedVisit = await this.database.$transaction<ReaderOpenResult>(
      async (transaction) => {
        await lockReaderWriteTarget(
          transaction,
          userId,
          workSlug,
          chapterNumber,
        );
        await this.assertCurrentReader(transaction, userId);
        const chapter = await this.resolveEligibleChapter(
          transaction,
          workSlug,
          chapterNumber,
        );
        const existing = await findReaderVisit(transaction, userId, visitId);
        if (existing === null) throw new ReaderVisitConflictException();
        if (existing.chapterId !== chapter.id) {
          throw new ReaderVisitConflictException();
        }
        return { outcome: "replayed", visit: mapReaderOpenData(existing) };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
    return acceptedVisit;
  }

  private async resolveEligibleChapter(
    transaction: Prisma.TransactionClient,
    workSlug: string,
    chapterNumber: number,
  ): Promise<{ id: string }> {
    const work = await findReaderEligibleWork(transaction, workSlug);
    if (work === null) throw new ReaderChapterUnavailableException();
    const chapter = await findReaderEligibleChapter(
      transaction,
      work.id,
      chapterNumber,
    );
    if (chapter === null) throw new ReaderChapterUnavailableException();
    return chapter;
  }

  private async assertCurrentReader(
    transaction: Prisma.TransactionClient,
    userId: string,
  ): Promise<void> {
    const owner = await readReaderOwnerState(transaction, userId);
    if (owner === null || !isReaderAccountEligible(owner)) {
      throw new UnauthorizedException(
        "The account is unavailable. Sign in again.",
      );
    }
  }
}
