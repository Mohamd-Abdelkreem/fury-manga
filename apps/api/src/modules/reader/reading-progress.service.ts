import type {
  ReaderProgress,
  ReaderResume,
  ReaderSaveData,
} from "@fury/contracts";
import { Prisma } from "@fury/database";

import { UnauthorizedException } from "../../core/errors/unauthorized.error.js";
import { ValidationException } from "../../core/errors/validation.error.js";
import {
  ReaderChapterUnavailableException,
  ReaderCommandConflictException,
  ReaderContentChangedException,
  ReaderInvariantException,
  ReaderProgressConflictException,
  isReaderProgressWriteConflict,
} from "./reader.errors.js";
import {
  buildReaderContentFacts,
  mapReaderProgress,
  mapReaderResume,
  mapReaderSaveData,
  readStoredLocator,
} from "./reader.mapper.js";
import {
  allocateReaderAcceptedOrder,
  createReaderProgress,
  findReaderEligibleChapter,
  findReaderEligibleChapterById,
  findReaderEligibleWork,
  findReaderLatestWorkProgress,
  findReaderProgress,
  findReaderWorkBySlug,
  listReaderChapterDocuments,
  listReaderChapterPageFacts,
  listReaderChapterPages,
  listReaderEligibleChapterIds,
  listReaderLatestWorkProgress,
  lockReaderWriteTarget,
  readReaderOwnerState,
  updateReaderProgress,
  type ReaderChapterDocumentRow,
  type ReaderChapterPageFact,
  type ReaderChapterRow,
  type ReaderWorkProgressRow,
} from "./reader.queries.js";
import {
  computeReaderAnchorStatus,
  computeReaderCommandHash,
  computeReaderContentToken,
  computeReaderPercentage,
  isReaderAccountEligible,
  isReaderPercentageConsistent,
  isReaderPositionCurrent,
  isReaderReadingEdgeCurrent,
  isSameReaderLocation,
  readCanonicalText,
  resolveReaderCompletion,
} from "./reader.rules.js";
import type { ReaderContentFacts } from "./reader.rules.js";
import type {
  ReaderAnchorStatus,
  ReaderDatabase,
  ReaderDependencies,
  ReaderSaveCommand,
} from "./reader.types.js";

export class ReadingProgressService {
  constructor(
    private readonly database: ReaderDatabase,
    private readonly dependencies: ReaderDependencies,
  ) {}

  /**
   * Reads the caller's own position in one readable Chapter.
   *
   * The read creates no row and changes no state. A Chapter the reader cannot
   * read is one not-found outcome, and the position of a Chapter that is no longer
   * readable is not disclosed here: that presentation belongs to the resume.
   */
  async getChapterProgress(
    userId: string,
    workSlug: string,
    chapterNumber: number,
  ): Promise<ReaderProgress> {
    const progress = await this.database.$transaction(
      async (transaction) => {
        await this.assertCurrentReader(transaction, userId);
        const work = await findReaderEligibleWork(transaction, workSlug);
        if (work === null) throw new ReaderChapterUnavailableException();
        const chapter = await findReaderEligibleChapter(
          transaction,
          work.id,
          chapterNumber,
        );
        if (chapter === null) throw new ReaderChapterUnavailableException();
        const stored = await findReaderProgress(
          transaction,
          userId,
          chapter.id,
        );
        if (stored === null) {
          const projectedProgress = mapReaderProgress(work.slug, null, null);
          return projectedProgress;
        }
        const facts = await this.readContentFacts(transaction, chapter);
        const anchorStatus = this.resolveAnchorStatus(facts, stored.locator);
        const projectedProgress = mapReaderProgress(
          work.slug,
          stored,
          anchorStatus,
        );
        return projectedProgress;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    return progress;
  }

  /**
   * Derives the caller's resume result for one Work.
   *
   * The selected Chapter is the one with the greatest accepted order the
   * database sequence assigned, so the newest meaningful change wins and no
   * second pointer exists. The result never chooses a different Chapter: when the
   * selected Chapter is no longer eligible, the retained history is reported as
   * unavailable instead.
   */
  async getWorkResume(userId: string, workSlug: string): Promise<ReaderResume> {
    const resume = await this.database.$transaction(
      async (transaction) => {
        await this.assertCurrentReader(transaction, userId);
        const work = await findReaderWorkBySlug(transaction, workSlug);
        if (work === null) throw new ReaderChapterUnavailableException();
        const stored = await findReaderLatestWorkProgress(
          transaction,
          userId,
          work.id,
        );
        if (stored === null) {
          if (!work.eligible) throw new ReaderChapterUnavailableException();
          return { state: "none" } as const;
        }
        const selected = await findReaderEligibleChapterById(
          transaction,
          stored.chapterId,
        );
        if (selected === null) {
          return {
            state: "unavailable",
            historyPresent: true,
            completed: stored.completedAt !== null,
          } as const;
        }
        const facts = await this.readContentFacts(transaction, selected);
        const anchorStatus = this.resolveAnchorStatus(facts, stored.locator);
        return mapReaderResume({
          progress: stored,
          anchorStatus,
          eligibleChapter: {
            workSlug: work.slug,
            chapterNumber: selected.number,
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    return resume;
  }

  /**
   * Saves the reader's position for one Chapter.
   *
   * The command is a compare-and-set against the authoritative version, and the
   * per-account and Work lock serializes competing saves. The first committed
   * change from a base therefore wins, a stale competitor is refused without
   * writing, and a retried command returns its acknowledgement instead of
   * creating a second state.
   */
  async saveChapterProgress(
    userId: string,
    workSlug: string,
    chapterNumber: number,
    command: ReaderSaveCommand,
  ): Promise<ReaderSaveData> {
    try {
      const acknowledgement = await this.database.$transaction(
        async (transaction) => {
          await lockReaderWriteTarget(
            transaction,
            userId,
            workSlug,
            chapterNumber,
          );
          await this.assertCurrentReader(transaction, userId);
          const work = await findReaderEligibleWork(transaction, workSlug);
          if (work === null) throw new ReaderChapterUnavailableException();
          const chapter = await findReaderEligibleChapter(
            transaction,
            work.id,
            chapterNumber,
          );
          if (chapter === null) throw new ReaderChapterUnavailableException();

          const facts = await this.readContentFacts(transaction, chapter);
          if (command.contentToken !== computeReaderContentToken(facts)) {
            throw new ReaderContentChangedException();
          }
          this.assertCurrentCommand(command, facts);
          const percentage =
            facts.kind === "text"
              ? command.approximatePercentage
              : computeReaderPercentage(command.readingEdge, facts);
          if (percentage === null) throw new ReaderContentChangedException();

          const commandHash = computeReaderCommandHash(command);
          const occurredAt = this.dependencies.currentTime();
          const stored = await findReaderProgress(
            transaction,
            userId,
            chapter.id,
          );

          if (stored !== null) {
            if (command.commandId === stored.lastCommandId) {
              if (commandHash !== stored.lastCommandHash) {
                throw new ReaderCommandConflictException();
              }
              const savedProgress = mapReaderSaveData(
                "replayed",
                work.slug,
                stored,
                this.resolveAnchorStatus(facts, stored.locator),
              );
              return savedProgress;
            }
            if (command.expectedVersion !== stored.version) {
              throw new ReaderProgressConflictException();
            }
            if (
              isSameReaderLocation(
                readStoredLocator(stored.locator),
                command.position,
              ) &&
              stored.percentage === percentage
            ) {
              const savedProgress = mapReaderSaveData(
                "unchanged",
                work.slug,
                stored,
                this.resolveAnchorStatus(facts, stored.locator),
              );
              return savedProgress;
            }
            const acceptedOrder =
              await allocateReaderAcceptedOrder(transaction);
            const updated = await updateReaderProgress(transaction, {
              userId,
              chapterId: chapter.id,
              expectedVersion: command.expectedVersion,
              locator: command.position,
              percentage,
              completedAt: resolveReaderCompletion(
                percentage,
                stored.completedAt,
                occurredAt,
              ),
              lastCommandId: command.commandId,
              lastCommandHash: commandHash,
              acceptedOrder,
              updatedAt: occurredAt,
            });
            if (updated === null) throw new ReaderProgressConflictException();
            const savedProgress = mapReaderSaveData(
              "saved",
              work.slug,
              updated,
              "valid",
            );
            return savedProgress;
          }

          if (command.expectedVersion !== 0) {
            throw new ReaderProgressConflictException();
          }
          const acceptedOrder = await allocateReaderAcceptedOrder(transaction);
          const created = await createReaderProgress(transaction, {
            userId,
            chapterId: chapter.id,
            expectedVersion: 0,
            locator: command.position,
            percentage,
            completedAt: resolveReaderCompletion(percentage, null, occurredAt),
            lastCommandId: command.commandId,
            lastCommandHash: commandHash,
            acceptedOrder,
            updatedAt: occurredAt,
          });
          const savedProgress = mapReaderSaveData(
            "saved",
            work.slug,
            created,
            "valid",
          );
          return savedProgress;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
      );
      return acknowledgement;
    } catch (error: unknown) {
      if (isReaderProgressWriteConflict(error))
        throw new ReaderProgressConflictException();
      throw error;
    }
  }

  /**
   * The caller's derived resume result for several Works in one bounded read.
   *
   * It uses the same projection as the single-Work resume, so the library list,
   * the Work detail and the dashboard summary agree exactly on the same
   * authoritative state instead of each running its own lookup.
   */
  async listWorkResumes(
    userId: string,
    workIds: readonly string[],
  ): Promise<ReadonlyMap<string, ReaderResume>> {
    if (workIds.length === 0) return new Map();
    const resumes = await this.database.$transaction(
      async (transaction) => {
        await this.assertCurrentReader(transaction, userId);
        const rows = await listReaderLatestWorkProgress(
          transaction,
          userId,
          workIds,
        );
        const chapterIds = rows.map((row) => row.chapterId);
        const [eligible, pageFacts, documents] = await Promise.all([
          listReaderEligibleChapterIds(transaction, chapterIds),
          listReaderChapterPageFacts(transaction, chapterIds),
          listReaderChapterDocuments(transaction, chapterIds),
        ]);
        const results = new Map<string, ReaderResume>();
        for (const row of rows) {
          if (!eligible.has(row.chapterId)) {
            results.set(row.workId, {
              state: "unavailable",
              historyPresent: true,
              completed: row.completedAt !== null,
            });
            continue;
          }
          const anchorStatus = this.batchAnchorStatus(
            row,
            pageFacts.filter((fact) => fact.chapterId === row.chapterId),
            documents.find((document) => document.id === row.chapterId),
          );
          results.set(
            row.workId,
            mapReaderResume({
              progress: row,
              anchorStatus,
              eligibleChapter: {
                workSlug: row.workSlug,
                chapterNumber: row.chapterNumber,
              },
            }),
          );
        }
        return results;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    return resumes;
  }

  // Helper methods

  /**
   * Rejects a command that does not identify the current content. The failure
   * names the field and never the submitted value.
   */
  private assertCurrentCommand(
    command: ReaderSaveCommand,
    facts: ReaderContentFacts,
  ): void {
    if (!isReaderPositionCurrent(command.position, facts)) {
      throw new ValidationException([
        {
          field: "body.position",
          message:
            "The position must identify current content of this chapter.",
        },
      ]);
    }
    if (!isReaderReadingEdgeCurrent(command.readingEdge, facts)) {
      throw new ValidationException([
        {
          field: "body.readingEdge",
          message:
            "The reading edge must identify current content of this chapter.",
        },
      ]);
    }
    if (
      !isReaderPercentageConsistent(
        command.approximatePercentage,
        command.readingEdge,
        facts,
      )
    ) {
      throw new ValidationException([
        {
          field: "body.approximatePercentage",
          message: "The percentage must agree with the reached page.",
        },
      ]);
    }
  }

  /**
   * The current content facts of a Chapter.
   */
  private async readContentFacts(
    transaction: Prisma.TransactionClient,
    chapter: ReaderChapterRow,
  ): Promise<ReaderContentFacts> {
    const pages =
      chapter.contentType === "ILLUSTRATED"
        ? await listReaderChapterPages(transaction, chapter.id)
        : [];
    const facts = buildReaderContentFacts(chapter, pages);
    if (facts === null) {
      throw new ReaderInvariantException(
        "The stored text document does not satisfy the shared canonical document.",
      );
    }
    return facts;
  }

  /**
   * The anchor status of a stored position against the current content.
   */
  private resolveAnchorStatus(
    facts: ReaderContentFacts,
    locator: unknown,
  ): ReaderAnchorStatus {
    const status = computeReaderAnchorStatus(readStoredLocator(locator), facts);
    return status;
  }

  /**
   * The anchor status of a batched position, resolved against the current content
   * of its Chapter with the same rules as the single-Work read.
   */
  private batchAnchorStatus(
    row: ReaderWorkProgressRow,
    pageFacts: readonly ReaderChapterPageFact[],
    document: ReaderChapterDocumentRow | undefined,
  ): ReaderAnchorStatus {
    const locator = readStoredLocator(row.locator);
    if (locator.kind === "illustrated") {
      const page = pageFacts.find(
        (fact) =>
          fact.id === locator.pageId &&
          fact.mediaReferences[0]?.asset.id === locator.assetId,
      );
      return page === undefined ? "changed" : "valid";
    }
    const text = readCanonicalText(document?.textContent ?? null);
    if (text === null) return "changed";
    const status = computeReaderAnchorStatus(locator, { kind: "text", text });
    return status;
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
