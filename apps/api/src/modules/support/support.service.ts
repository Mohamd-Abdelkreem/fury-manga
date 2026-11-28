import type {
  ContactSubmissionInput,
  IssueSubmissionInput,
  SupportListQuery,
  SupportNoteInput,
  SupportStatusInput,
} from "@fury/contracts";
import {
  Prisma,
  SupportKind,
  UserStatus,
  type DatabaseClient,
} from "@fury/database";

import { NotFoundException } from "../../core/errors/not-found.error.js";
import { UnauthorizedException } from "../../core/errors/unauthorized.error.js";
import {
  buildPaginationMeta,
  parsePagination,
} from "../../core/pagination/index.js";
import { sha256 } from "../../infrastructure/security/index.js";
import {
  lockActiveAdministrator,
  readActiveAdministrator,
} from "../users/admin-authority.js";
import {
  SupportAttemptException,
  SupportVersionException,
} from "./support.errors.js";
import { mapSupportDetail, mapSupportSummary } from "./support.mapper.js";
import {
  readSupportDetail,
  readSupportNeighbors,
  readSupportPage,
} from "./support.queries.js";
import { supportStatusChange } from "./support.rules.js";

export class SupportService {
  constructor(private readonly database: DatabaseClient) {}

  async submitContact(
    userId: string | null,
    { attemptId, name, email, subject, message }: ContactSubmissionInput,
  ) {
    return this.submit({
      attemptId,
      userId,
      kind: SupportKind.contact,
      name,
      email,
      subject,
      message,
    });
  }

  async submitIssue(
    userId: string | null,
    { attemptId, type, url, description, email }: IssueSubmissionInput,
  ) {
    return this.submit({
      attemptId,
      userId,
      kind: SupportKind.issue,
      issueType: type,
      affectedUrl: url,
      message: description,
      email: email || null,
    });
  }

  async list(actorId: string, query: SupportListQuery) {
    const pagination = parsePagination(query);
    return this.database.$transaction(
      async (transaction) => {
        await readActiveAdministrator(transaction, actorId);
        const page = await readSupportPage(transaction, query, pagination);
        return {
          items: page.items.map(mapSupportSummary),
          pagination: buildPaginationMeta({ ...pagination, total: page.total }),
          counts: page.counts,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  async detail(actorId: string, submissionId: string) {
    return this.database.$transaction(
      async (transaction) => {
        await readActiveAdministrator(transaction, actorId);
        const record = await this.ensureSubmission(transaction, submissionId);
        return {
          ...mapSupportDetail(record),
          navigation: await readSupportNeighbors(transaction, record),
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  async changeStatus(
    actorId: string,
    submissionId: string,
    input: SupportStatusInput,
  ) {
    return this.database.$transaction(async (transaction) => {
      await lockActiveAdministrator(transaction, actorId);
      const current = await this.lockSubmission(
        transaction,
        submissionId,
        input.expectedVersion,
      );
      const next = supportStatusChange(
        { status: current.status, archivedFrom: current.archivedFrom },
        input.action,
      );
      if (next.status === current.status) return mapSupportDetail(current);
      await transaction.supportSubmission.update({
        where: { id: submissionId },
        data: { ...next, version: { increment: 1 } },
        select: { id: true },
      });
      return mapSupportDetail(
        await this.ensureSubmission(transaction, submissionId),
      );
    });
  }

  async saveNote(
    actorId: string,
    submissionId: string,
    input: SupportNoteInput,
  ) {
    return this.database.$transaction(async (transaction) => {
      await lockActiveAdministrator(transaction, actorId);
      const current = await this.lockSubmission(
        transaction,
        submissionId,
        input.expectedVersion,
      );
      if (current.internalNote === input.internalNote)
        return mapSupportDetail(current);
      await transaction.supportSubmission.update({
        where: { id: submissionId },
        data: { internalNote: input.internalNote, version: { increment: 1 } },
        select: { id: true },
      });
      return mapSupportDetail(
        await this.ensureSubmission(transaction, submissionId),
      );
    });
  }

  // Helper methods

  private async submit(
    input: Omit<Prisma.SupportSubmissionCreateManyInput, "fingerprint">,
  ) {
    const { attemptId, userId } = input;
    const fingerprint = sha256(JSON.stringify(input));
    await this.database.$transaction(async (transaction) => {
      if (userId != null) {
        await transaction.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR SHARE`;
        const owner = await transaction.user.findUnique({
          where: { id: userId },
          select: { status: true, emailVerifiedAt: true },
        });
        if (
          owner?.status !== UserStatus.ACTIVE ||
          owner.emailVerifiedAt === null
        )
          throw new UnauthorizedException(
            "The account is unavailable. Sign in again.",
          );
      }
      const created = await transaction.supportSubmission.createMany({
        data: { ...input, fingerprint },
        skipDuplicates: true,
      });
      if (created.count === 1) return;
      const accepted = await transaction.supportSubmission.findUnique({
        where: { attemptId },
        select: { fingerprint: true },
      });
      if (accepted?.fingerprint !== fingerprint)
        throw new SupportAttemptException();
    });
    return { accepted: true as const };
  }

  private async ensureSubmission(
    transaction: Prisma.TransactionClient,
    submissionId: string,
  ) {
    const row = await readSupportDetail(transaction, submissionId);
    if (row === null)
      throw new NotFoundException("Support submission not found.");
    return row;
  }

  private async lockSubmission(
    transaction: Prisma.TransactionClient,
    submissionId: string,
    expectedVersion: number,
  ) {
    await transaction.$queryRaw`SELECT id FROM support_submissions WHERE id = ${submissionId}::uuid FOR UPDATE`;
    const current = await this.ensureSubmission(transaction, submissionId);
    if (current.version !== expectedVersion)
      throw new SupportVersionException();
    return current;
  }
}
