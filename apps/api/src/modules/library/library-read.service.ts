import type {
  LibraryEntry,
  LibraryListData,
  LibraryDashboardSummaryData,
  PersonalWorkState,
  PublicWorkRatingData,
} from "@fury/contracts";
import {
  LIBRARY_PAGE_SIZE,
  LIBRARY_SUMMARY_PREVIEW_LIMIT,
} from "@fury/contracts";
import { Prisma, UserStatus } from "@fury/database";

import { UnauthorizedException } from "../../core/errors/unauthorized.error.js";
import {
  buildPaginationMeta,
  parsePagination,
} from "../../core/pagination/index.js";
import { LibraryWorkUnavailableException } from "./library.errors.js";
import {
  mapLibraryEntries,
  mapPersonalWorkState,
  mapPublicWorkRatingData,
} from "./library.mapper.js";
import {
  countLibraryBookmarks,
  countLibraryEntries,
  countLibraryRatings,
  findEligibleLibraryWorkById,
  findEligibleLibraryWorkBySlug,
  findLibraryChapters,
  findLibraryLatestChapterIds,
  findLibraryWorks,
  listLibraryEntries,
  readLibraryOwnerState,
  readLibraryPersonalRelations,
  readLibraryRatingAggregate,
  readLibraryTotals,
  type LibraryOwnedEntryRow,
} from "./library.queries.js";
import type { ReaderResume } from "@fury/contracts";
import type {
  LibraryDatabase,
  LibraryResumeProvider,
  LibrarySelection,
} from "./library.types.js";

import { countOwnedAppearanceDesigns } from "../appearance/appearance.queries.js";
import { countUnreadNotifications } from "../notifications/notification.queries.js";

export class LibraryReadService {
  constructor(
    private readonly database: LibraryDatabase,
    private readonly resumeProvider?: LibraryResumeProvider,
  ) {}

  async getWorkStateBySlug(
    userId: string,
    workSlug: string,
  ): Promise<PersonalWorkState> {
    const state = await this.database.$transaction(
      async (transaction) => {
        await this.assertCurrentOwner(transaction, userId);
        const work = await findEligibleLibraryWorkBySlug(transaction, workSlug);
        if (work === null) throw new LibraryWorkUnavailableException();
        const relations = await readLibraryPersonalRelations(
          transaction,
          userId,
          work.id,
        );
        const state = mapPersonalWorkState(work.id, "available", relations);
        return state;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    const result = await this.attachResumeToState(state, userId);
    return result;
  }

  async getWorkStateById(
    userId: string,
    workId: string,
  ): Promise<PersonalWorkState> {
    const state = await this.database.$transaction(
      async (transaction) => {
        await this.assertCurrentOwner(transaction, userId);
        const relations = await readLibraryPersonalRelations(
          transaction,
          userId,
          workId,
        );
        if (relations.savedAt === null && relations.score === null) {
          const state = mapPersonalWorkState(workId, "unknown", relations);
          return state;
        }
        const eligible = await findEligibleLibraryWorkById(transaction, workId);
        const state = mapPersonalWorkState(
          workId,
          eligible === null ? "unavailable" : "available",
          relations,
        );
        return state;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    const result = await this.attachResumeToState(state, userId);
    return result;
  }

  /**
   * Reads the public aggregate for an eligible Work. It is credential-independent,
   * so it authorizes no personal state and exposes no Work identifier or rater.
   */
  async getPublicRatingSummary(
    workSlug: string,
  ): Promise<PublicWorkRatingData> {
    const summary = await this.database.$transaction(
      async (transaction) => {
        const work = await findEligibleLibraryWorkBySlug(transaction, workSlug);
        if (work === null) throw new LibraryWorkUnavailableException();
        const aggregate = await readLibraryRatingAggregate(
          transaction,
          work.id,
        );
        const summary = mapPublicWorkRatingData(work.slug, aggregate);
        return summary;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    return summary;
  }

  /**
   * Lists the caller's saved Works in one snapshot. The count of the normalized
   * selection is read first, and an empty or out-of-range page returns no row query.
   */
  async listBookmarks(
    userId: string,
    selection: LibrarySelection,
  ): Promise<LibraryListData> {
    const data = await this.database.$transaction(
      async (transaction) => {
        await this.assertCurrentOwner(transaction, userId);
        const pagination = parsePagination({
          page: selection.page,
          limit: LIBRARY_PAGE_SIZE,
        });
        const total = await countLibraryEntries(transaction, userId, selection);
        const totals = await readLibraryTotals(transaction, userId);
        const meta: LibraryListData["pagination"] = {
          ...buildPaginationMeta({ ...pagination, total }),
          limit: LIBRARY_PAGE_SIZE,
        };
        if (total === 0 || pagination.skip >= total) {
          return { items: [], pagination: meta, totals };
        }
        const rows = await listLibraryEntries(
          transaction,
          userId,
          selection,
          pagination.skip,
          pagination.take,
        );
        const items = await this.loadEntries(transaction, rows);
        return { items, pagination: meta, totals };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    const resumes = await this.readResumes(
      userId,
      data.items.map((item) => item.workId),
    );
    const items = data.items.map((item) =>
      this.attachResume(item, resumes.get(item.workId) ?? null),
    );
    return { ...data, items };
  }

  async getSummary(userId: string): Promise<LibraryDashboardSummaryData> {
    const summary = await this.database.$transaction(
      async (transaction) => {
        await this.assertCurrentOwner(transaction, userId);
        const bookmarkCount = await countLibraryBookmarks(transaction, userId);
        const ratingCount = await countLibraryRatings(transaction, userId);
        const rows = await listLibraryEntries(
          transaction,
          userId,
          LibraryReadService.previewSelection,
          0,
          LIBRARY_SUMMARY_PREVIEW_LIMIT,
        );
        const savedWorks = await this.loadEntries(transaction, rows);
        const ownedGiftCount = await countOwnedAppearanceDesigns(
          transaction,
          userId,
        );
        const unreadNotificationCount = await countUnreadNotifications(
          transaction,
          userId,
        );
        return {
          bookmarkCount,
          ratingCount,
          savedWorks,
          ownedGiftCount,
          unreadNotificationCount,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    const resumes = await this.readResumes(
      userId,
      summary.savedWorks.map((item) => item.workId),
    );
    const savedWorks = summary.savedWorks.map((item) =>
      this.attachResume(item, resumes.get(item.workId) ?? null),
    );
    return { ...summary, savedWorks };
  }

  // Helper methods

  private static readonly previewSelection: LibrarySelection = {
    contentType: "all",
    status: "all",
    sort: "default",
    page: 1,
  };

  /**
   * The caller's own resume results for the given Works, taken from the shared
   * reader batch so every consumer projects the same authoritative state.
   */
  private async readResumes(
    userId: string,
    workIds: readonly string[],
  ): Promise<ReadonlyMap<string, ReaderResume>> {
    if (this.resumeProvider === undefined || workIds.length === 0) {
      return new Map();
    }
    const resumes = await this.resumeProvider.listWorkResumes(userId, workIds);
    return resumes;
  }

  private attachResume(
    item: LibraryEntry,
    resume: ReaderResume | null,
  ): LibraryEntry {
    if (resume === null) return item;
    return { ...item, resume };
  }

  /**
   * The caller's own resume result for one Work, taken from the shared reader
   * batch so the Work detail agrees with the list and the dashboard summary.
   */
  private async attachResumeToState(
    state: PersonalWorkState,
    userId: string,
  ): Promise<PersonalWorkState> {
    const resumes = await this.readResumes(userId, [state.workId]);
    const resume = resumes.get(state.workId);
    if (resume === undefined) return state;
    return { ...state, resume };
  }

  private async assertCurrentOwner(
    transaction: Prisma.TransactionClient,
    userId: string,
  ): Promise<void> {
    const owner = await readLibraryOwnerState(transaction, userId);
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

  /**
   * Loads the public Work fields and the latest eligible Chapter of the given rows in
   * a fixed number of statements, so a page never issues a query per entry. The
   * joining of the loaded records belongs to the mapper, so this method only reads.
   */
  private async loadEntries(
    transaction: Prisma.TransactionClient,
    rows: readonly LibraryOwnedEntryRow[],
  ): Promise<LibraryEntry[]> {
    const workIds = rows.map(({ workId }) => workId);
    const [works, latestChapters] = await Promise.all([
      findLibraryWorks(transaction, workIds),
      findLibraryLatestChapterIds(transaction, workIds),
    ]);
    const chapters = await findLibraryChapters(
      transaction,
      latestChapters.map(({ id }) => id),
    );
    const entries = mapLibraryEntries({
      rows,
      works,
      latestChapters,
      chapters,
    });
    return entries;
  }
}
