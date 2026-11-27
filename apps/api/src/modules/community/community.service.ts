import { randomUUID } from "node:crypto";

import {
  createCommentInputSchema,
  deleteOwnCommentInputSchema,
  editCommentInputSchema,
  fileReportInputSchema,
  setLikeInputSchema,
  type CommunityOperation,
  type CreateCommentInput,
  type DeleteOwnCommentInput,
  type DiscussionTargetInput,
  type EditCommentInput,
  type FileReportInput,
  type SetLikeInput,
} from "@fury/contracts";
import { CommentVisibility, Prisma } from "@fury/database";

import { ForbiddenException } from "../../core/errors/forbidden.error.js";
import {
  closeCommunityAttempt,
  runCommunityCommand,
} from "./community-command.js";
import {
  CommunityCommandConflictException,
  CommunityUnavailableException,
  isActiveReportCollision,
  parseCommunityInput,
} from "./community.errors.js";
import {
  changeVisibleComment,
  discussionTargetColumns,
  findActiveCommunityReport,
  findCommentDiscussionTarget,
  findEligibleDiscussionTarget,
  lockDiscussionComment,
  lockEligibleDiscussionTarget,
  readCommunityAccount,
} from "./community.queries.js";
import {
  assertCommunityActor,
  assertCommunityVersion,
} from "./community.rules.js";
import type {
  CommunityCommandEffect,
  CommunityCommandResult,
  CommunityDatabase,
  CommunityWriteDependencies,
  TerminalCommunityReceipt,
} from "./community.types.js";

export class CommunityService {
  constructor(
    private readonly database: CommunityDatabase,
    private readonly dependencies: CommunityWriteDependencies = {
      createId: randomUUID,
      now: () => new Date(),
    },
  ) {}

  async closeAttempt(
    actorId: string,
    commandId: string,
    operation: CommunityOperation,
  ): Promise<TerminalCommunityReceipt> {
    return closeCommunityAttempt(this.database, actorId, commandId, operation);
  }

  async createComment(
    actorId: string,
    target: DiscussionTargetInput,
    request: CreateCommentInput,
  ): Promise<CommunityCommandResult> {
    const input = parseCommunityInput(createCommentInputSchema, request);
    return runCommunityCommand(
      this.database,
      actorId,
      { operation: "createComment", target, input },
      async (transaction) => {
        const resolved = await findEligibleDiscussionTarget(
          transaction,
          target,
        );
        if (resolved === null) throw new CommunityUnavailableException();
        await lockEligibleDiscussionTarget(transaction, resolved);
        const now = this.dependencies.now();
        const comment = await transaction.comment.create({
          data: {
            id: this.dependencies.createId(),
            authorId: actorId,
            ...discussionTargetColumns(resolved),
            body: input.text,
            createdAt: now,
            updatedAt: now,
          },
          select: { id: true, version: true },
        });
        return {
          commentId: comment.id,
          version: comment.version,
          reportId: null,
        };
      },
    );
  }

  async editComment(
    actorId: string,
    commentId: string,
    request: EditCommentInput,
  ): Promise<CommunityCommandResult> {
    const input = parseCommunityInput(editCommentInputSchema, request);
    return runCommunityCommand(
      this.database,
      actorId,
      { operation: "editComment", target: { commentId }, input },
      async (transaction) =>
        this.changeOwnedComment(transaction, {
          actorId,
          commentId,
          expectedVersion: input.expectedVersion,
          change: { body: input.text },
        }),
    );
  }

  async deleteOwnComment(
    actorId: string,
    commentId: string,
    request: DeleteOwnCommentInput,
  ): Promise<CommunityCommandResult> {
    const input = parseCommunityInput(deleteOwnCommentInputSchema, request);
    return runCommunityCommand(
      this.database,
      actorId,
      { operation: "deleteOwnComment", target: { commentId }, input },
      async (transaction) =>
        this.changeOwnedComment(transaction, {
          actorId,
          commentId,
          expectedVersion: input.expectedVersion,
          change: { visibility: CommentVisibility.author_deleted },
        }),
    );
  }

  async setLike(
    actorId: string,
    commentId: string,
    request: SetLikeInput,
  ): Promise<CommunityCommandResult> {
    const input = parseCommunityInput(setLikeInputSchema, request);
    return runCommunityCommand(
      this.database,
      actorId,
      { operation: "setLike", target: { commentId }, input },
      async (transaction) => {
        await this.lockVisibleComment(transaction, commentId);
        const key = { userId: actorId, commentId };
        const current = await transaction.commentLike.findUnique({
          where: { userId_commentId: key },
          select: { liked: true, version: true },
        });
        const version = current?.version ?? 0;
        if ((current?.liked ?? false) === input.liked)
          return { commentId, version, reportId: null };
        assertCommunityVersion(version, input.expectedLikeVersion);
        const updated = await transaction.commentLike.upsert({
          where: { userId_commentId: key },
          create: { ...key, liked: input.liked, version: 1 },
          update: { liked: input.liked, version: { increment: 1 } },
          select: { version: true },
        });
        return { commentId, version: updated.version, reportId: null };
      },
    );
  }

  async fileReport(
    actorId: string,
    commentId: string,
    request: FileReportInput,
  ): Promise<CommunityCommandResult> {
    const input = parseCommunityInput(fileReportInputSchema, request);
    try {
      const result = await runCommunityCommand(
        this.database,
        actorId,
        { operation: "fileReport", target: { commentId }, input },
        async (transaction) =>
          this.createReport(transaction, actorId, commentId, input),
      );
      return result;
    } catch (error: unknown) {
      if (isActiveReportCollision(error))
        await this.confirmActiveReport(actorId, commentId);
      throw error;
    }
  }

  // Helper methods

  private async lockVisibleComment(
    transaction: Prisma.TransactionClient,
    commentId: string,
  ) {
    const target = await findCommentDiscussionTarget(transaction, commentId);
    if (target === null) throw new CommunityUnavailableException();
    await lockEligibleDiscussionTarget(transaction, target);
    const comment = await lockDiscussionComment(transaction, commentId);
    if (comment === null || comment.visibility !== CommentVisibility.visible)
      throw new CommunityUnavailableException();
    return comment;
  }

  private async changeOwnedComment(
    transaction: Prisma.TransactionClient,
    request: {
      actorId: string;
      commentId: string;
      expectedVersion: number;
      change:
        | { body: string }
        | { visibility: typeof CommentVisibility.author_deleted };
    },
  ): Promise<CommunityCommandEffect> {
    const comment = await this.lockVisibleComment(
      transaction,
      request.commentId,
    );
    if (comment.authorId !== request.actorId)
      throw new CommunityUnavailableException();
    assertCommunityVersion(comment.version, request.expectedVersion);
    if ("body" in request.change && request.change.body === comment.body) {
      return {
        commentId: comment.id,
        reportId: null,
        version: comment.version,
      };
    }
    const updated = await changeVisibleComment(
      transaction,
      comment,
      request.change,
      this.dependencies.now(),
    );
    if (updated.count !== 1)
      throw new CommunityCommandConflictException("COMMUNITY_STALE");
    return {
      commentId: comment.id,
      reportId: null,
      version: comment.version + 1,
    };
  }

  private async createReport(
    transaction: Prisma.TransactionClient,
    actorId: string,
    commentId: string,
    input: FileReportInput,
  ): Promise<CommunityCommandEffect> {
    const comment = await this.lockVisibleComment(transaction, commentId);
    if (comment.authorId === actorId) throw new ForbiddenException();
    await this.assertNoActiveReport(transaction, actorId, commentId);
    assertCommunityVersion(comment.version, input.expectedVersion);
    const now = this.dependencies.now();
    const report = await transaction.commentReport.create({
      data: {
        id: this.dependencies.createId(),
        commentId,
        reporterId: actorId,
        reason: input.reason,
        description: "description" in input ? input.description : null,
        reportedBody: comment.body,
        reportedCommentVersion: comment.version,
        createdAt: now,
        updatedAt: now,
      },
      select: { id: true, version: true },
    });
    return { commentId, reportId: report.id, version: report.version };
  }

  private async confirmActiveReport(
    actorId: string,
    commentId: string,
  ): Promise<void> {
    await this.database.$transaction(
      async (transaction) => {
        await transaction.$queryRaw`SELECT id FROM users WHERE id = ${actorId}::uuid FOR SHARE`;
        assertCommunityActor(await readCommunityAccount(transaction, actorId));
        const comment = await this.lockVisibleComment(transaction, commentId);
        if (comment.authorId === actorId) throw new ForbiddenException();
        await this.assertNoActiveReport(transaction, actorId, commentId);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  }

  private async assertNoActiveReport(
    transaction: Prisma.TransactionClient,
    actorId: string,
    commentId: string,
  ): Promise<void> {
    if (
      (await findActiveCommunityReport(transaction, commentId, actorId)) !==
      null
    ) {
      throw new CommunityCommandConflictException("COMMUNITY_REPORT_ACTIVE");
    }
  }
}
