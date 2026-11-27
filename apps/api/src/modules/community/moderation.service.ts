import {
  adminCommentDetailSchema,
  dismissReportInputSchema,
  listAdminCommentsInputSchema,
  listAdminReportsInputSchema,
  listFilterChoicesInputSchema,
  moderationHistoryQuerySchema,
  MODERATION_PAGE_SIZE,
  resolveReportsInputSchema,
  setVisibilityInputSchema,
  startReviewInputSchema,
  type AdminCommentDetail,
  type AdminCommentList,
  type AdminReportContext,
  type AdminReportList,
  type DismissReportInput,
  type ListAdminCommentsInput,
  type ListAdminReportsInput,
  type ListFilterChoicesInput,
  type ModerationFilterChoices,
  type ModerationHistory,
  type ResolveReportsInput,
  type SetVisibilityInput,
  type StartReviewInput,
} from "@fury/contracts";
import {
  CommentReportOutcome,
  CommentReportStatus,
  CommentVisibility,
  Prisma,
  UserRole,
} from "@fury/database";

import { ForbiddenException } from "../../core/errors/forbidden.error.js";
import { parsePagination } from "../../core/pagination/index.js";
import { runCommunityCommand } from "./community-command.js";
import {
  CommunityCommandConflictException,
  CommunityUnavailableException,
  parseCommunityInput,
} from "./community.errors.js";
import {
  mapCommunityPagination,
  mapModerationComment,
  mapModerationEvent,
  mapModerationFilterChoice,
  mapModerationReportContext,
  mapModerationReportSummary,
} from "./community.mapper.js";
import {
  lockDiscussionComment,
  readCommunityAccount,
} from "./community.queries.js";
import {
  assertCommunityActor,
  assertCommunityVersion,
  DEFAULT_MODERATION_HIDE_REASON,
  DEFAULT_REPORT_HIDE_REASON,
  isActiveCommunityReport,
} from "./community.rules.js";
import type {
  CommunityCommandResult,
  CommunityDatabase,
} from "./community.types.js";
import {
  findModerationReportParent,
  lockModerationReports,
  readModerationComment,
  readModerationCommentTotals,
  readModerationFilterChoices,
  readModerationHideReason,
  readModerationHistory,
  readModerationReport,
  readModerationReportTotals,
  searchModerationComments,
  searchModerationReports,
  writeModerationVisibility,
  writeReportDispositions,
  type LockedModerationReport,
  type ModerationAudit,
} from "./moderation.queries.js";

export class ModerationService {
  constructor(
    private readonly database: CommunityDatabase,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async listAdminComments(
    actorId: string,
    request: ListAdminCommentsInput,
  ): Promise<AdminCommentList> {
    return this.readAdmin(actorId, async (transaction) => {
      const input = parseCommunityInput(listAdminCommentsInputSchema, request);
      const page = parsePagination({
        page: input.page,
        limit: MODERATION_PAGE_SIZE,
      });
      const { total, comments } = await searchModerationComments(
        transaction,
        input,
        page,
      );
      const totals = await readModerationCommentTotals(transaction);
      return {
        items: comments.map(mapModerationComment),
        pagination: mapCommunityPagination(
          page.page,
          MODERATION_PAGE_SIZE,
          total,
        ),
        totals,
      };
    });
  }

  async listAdminReports(
    actorId: string,
    request: ListAdminReportsInput,
  ): Promise<AdminReportList> {
    return this.readAdmin(actorId, async (transaction) => {
      const input = parseCommunityInput(listAdminReportsInputSchema, request);
      const page = parsePagination({
        page: input.page,
        limit: MODERATION_PAGE_SIZE,
      });
      const { total, reports } = await searchModerationReports(
        transaction,
        input,
        page,
      );
      const totals = await readModerationReportTotals(transaction);
      return {
        items: reports.map(mapModerationReportSummary),
        pagination: mapCommunityPagination(
          page.page,
          MODERATION_PAGE_SIZE,
          total,
        ),
        totals,
      };
    });
  }

  async getAdminComment(
    actorId: string,
    commentId: string,
  ): Promise<AdminCommentDetail> {
    return this.readAdmin(actorId, async (transaction) => {
      const comment = await readModerationComment(transaction, commentId);
      if (comment === null) throw new CommunityUnavailableException();
      const hiddenReason =
        comment.visibility === CommentVisibility.hidden
          ? await readModerationHideReason(
              transaction,
              commentId,
              comment.version,
            )
          : null;
      return adminCommentDetailSchema.parse({
        comment: mapModerationComment(comment),
        hiddenReason,
      });
    });
  }

  async getAdminReport(
    actorId: string,
    reportId: string,
  ): Promise<AdminReportContext> {
    return this.readAdmin(actorId, async (transaction) => {
      const report = await readModerationReport(transaction, reportId);
      if (report === null) throw new CommunityUnavailableException();
      return mapModerationReportContext(report);
    });
  }

  async listHistory(
    actorId: string,
    commentId: string,
    pageNumber: number,
  ): Promise<ModerationHistory> {
    return this.readAdmin(actorId, async (transaction) => {
      const { page: validPage } = parseCommunityInput(
        moderationHistoryQuerySchema,
        { page: pageNumber },
        "query",
      );
      const page = parsePagination({
        page: validPage,
        limit: MODERATION_PAGE_SIZE,
      });
      const comment = await transaction.comment.findUnique({
        where: { id: commentId },
        select: { id: true },
      });
      if (comment === null) throw new CommunityUnavailableException();
      const { events, total } = await readModerationHistory(
        transaction,
        commentId,
        page,
      );
      return {
        items: events.map(mapModerationEvent),
        pagination: mapCommunityPagination(
          page.page,
          MODERATION_PAGE_SIZE,
          total,
        ),
      };
    });
  }

  async listFilterChoices(
    actorId: string,
    request: ListFilterChoicesInput,
  ): Promise<ModerationFilterChoices> {
    return this.readAdmin(actorId, async (transaction) => {
      const input = parseCommunityInput(listFilterChoicesInputSchema, request);
      const page = parsePagination({
        page: input.page,
        limit: MODERATION_PAGE_SIZE,
      });
      const { items, total } = await readModerationFilterChoices(
        transaction,
        input,
        page,
      );
      return {
        items: items.map(mapModerationFilterChoice),
        pagination: mapCommunityPagination(
          page.page,
          MODERATION_PAGE_SIZE,
          total,
        ),
      };
    });
  }

  async setVisibility(
    actorId: string,
    commentId: string,
    request: SetVisibilityInput,
  ): Promise<CommunityCommandResult> {
    const input = parseCommunityInput(setVisibilityInputSchema, request);
    return runCommunityCommand(
      this.database,
      actorId,
      { operation: "setVisibility", target: { commentId }, input },
      async (transaction) => {
        const comment = await this.requireLockedComment(transaction, commentId);
        assertCommunityVersion(comment.version, input.expectedVersion);
        const audit = { actorId, commandId: input.commandId, at: this.now() };
        const version = await this.applyVisibility(
          transaction,
          comment,
          audit,
          input.visibility === CommentVisibility.hidden
            ? {
                visibility: CommentVisibility.hidden,
                reason:
                  "reason" in input
                    ? input.reason
                    : DEFAULT_MODERATION_HIDE_REASON,
              }
            : { visibility: CommentVisibility.visible, reason: null },
        );
        return { commentId, version, reportId: null };
      },
    );
  }

  async startReview(
    actorId: string,
    reportId: string,
    request: StartReviewInput,
  ): Promise<CommunityCommandResult> {
    const input = parseCommunityInput(startReviewInputSchema, request);
    return runCommunityCommand(
      this.database,
      actorId,
      { operation: "startReview", target: { reportId }, input },
      async (transaction) => {
        const { commentId, report } = await this.lockReport(
          transaction,
          reportId,
          input.expectedVersion,
        );
        if (report.status !== CommentReportStatus.open)
          throw new CommunityCommandConflictException("COMMUNITY_STALE");
        await writeReportDispositions(transaction, commentId, [report], {
          actorId,
          commandId: input.commandId,
          at: this.now(),
          status: CommentReportStatus.under_review,
          outcome: null,
          note: null,
        });
        return { commentId, reportId, version: report.version + 1 };
      },
    );
  }

  async dismissReport(
    actorId: string,
    reportId: string,
    request: DismissReportInput,
  ): Promise<CommunityCommandResult> {
    const input = parseCommunityInput(dismissReportInputSchema, request);
    return runCommunityCommand(
      this.database,
      actorId,
      { operation: "dismissReport", target: { reportId }, input },
      async (transaction) => {
        const { commentId, report } = await this.lockReport(
          transaction,
          reportId,
          input.expectedVersion,
        );
        await writeReportDispositions(transaction, commentId, [report], {
          actorId,
          commandId: input.commandId,
          at: this.now(),
          status: CommentReportStatus.dismissed,
          outcome: CommentReportOutcome.no_violation,
          note: "note" in input ? input.note : null,
        });
        return { commentId, reportId, version: report.version + 1 };
      },
    );
  }

  async resolveReports(
    actorId: string,
    commentId: string,
    request: ResolveReportsInput,
  ): Promise<CommunityCommandResult> {
    const input = parseCommunityInput(resolveReportsInputSchema, request);
    return runCommunityCommand(
      this.database,
      actorId,
      { operation: "resolveReports", target: { commentId }, input },
      async (transaction) => {
        const comment = await this.requireLockedComment(transaction, commentId);
        const reports = await this.lockReviewedReports(
          transaction,
          commentId,
          input.reviewed,
        );
        const audit = { actorId, commandId: input.commandId, at: this.now() };
        if (input.outcome === CommentReportOutcome.comment_hidden) {
          assertCommunityVersion(comment.version, input.expectedCommentVersion);
          await this.applyVisibility(transaction, comment, audit, {
            visibility: CommentVisibility.hidden,
            reason: "note" in input ? input.note : DEFAULT_REPORT_HIDE_REASON,
          });
        }
        await writeReportDispositions(transaction, commentId, reports, {
          ...audit,
          status: CommentReportStatus.resolved,
          outcome: input.outcome,
          note: "note" in input ? input.note : null,
        });
        const single = reports.length === 1 ? reports[0] : undefined;
        return {
          commentId,
          reportId: single?.id ?? null,
          version: single === undefined ? null : single.version + 1,
        };
      },
    );
  }

  // Helper methods

  private async readAdmin<Result>(
    actorId: string,
    read: (transaction: Prisma.TransactionClient) => Promise<Result>,
  ): Promise<Result> {
    const result = await this.database.$transaction(
      async (transaction) => {
        if (
          assertCommunityActor(
            await readCommunityAccount(transaction, actorId),
          ) !== UserRole.ADMIN
        ) {
          throw new ForbiddenException();
        }
        return read(transaction);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    return result;
  }

  private async requireLockedComment(
    transaction: Prisma.TransactionClient,
    commentId: string,
  ) {
    const comment = await lockDiscussionComment(transaction, commentId);
    if (comment === null) throw new CommunityUnavailableException();
    return comment;
  }

  private async applyVisibility(
    transaction: Prisma.TransactionClient,
    comment: NonNullable<Awaited<ReturnType<typeof lockDiscussionComment>>>,
    audit: ModerationAudit,
    decision:
      | { visibility: typeof CommentVisibility.hidden; reason: string }
      | { visibility: typeof CommentVisibility.visible; reason: null },
  ): Promise<number> {
    if (comment.visibility === CommentVisibility.author_deleted)
      throw new CommunityCommandConflictException("COMMUNITY_STALE");
    if (comment.visibility === decision.visibility) return comment.version;
    return writeModerationVisibility(
      transaction,
      { ...comment, visibility: comment.visibility },
      { ...audit, ...decision },
    );
  }

  private async lockReport(
    transaction: Prisma.TransactionClient,
    reportId: string,
    expectedVersion: number,
  ): Promise<{ commentId: string; report: LockedModerationReport }> {
    const parent = await findModerationReportParent(transaction, reportId);
    if (parent === null) throw new CommunityUnavailableException();
    await this.requireLockedComment(transaction, parent.commentId);
    const [report] = await this.lockReviewedReports(
      transaction,
      parent.commentId,
      [{ reportId, version: expectedVersion }],
    );
    if (report === undefined)
      throw new CommunityCommandConflictException("COMMUNITY_STALE");
    return { commentId: parent.commentId, report };
  }

  private async lockReviewedReports(
    transaction: Prisma.TransactionClient,
    commentId: string,
    reviewed: ResolveReportsInput["reviewed"],
  ): Promise<LockedModerationReport[]> {
    const expected = new Map(
      reviewed.map(({ reportId, version }) => [reportId, version]),
    );
    const reports = await lockModerationReports(transaction, commentId, [
      ...expected.keys(),
    ]);
    if (
      reports.length !== reviewed.length ||
      reports.some(
        (report) =>
          expected.get(report.id) !== report.version ||
          !isActiveCommunityReport(report.status),
      )
    ) {
      throw new CommunityCommandConflictException("COMMUNITY_STALE");
    }
    return reports;
  }
}
