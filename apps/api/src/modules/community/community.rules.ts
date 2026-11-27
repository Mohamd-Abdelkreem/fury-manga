import { createHash } from "node:crypto";

import {
  moderationOperationSchema,
  type CommunityOperation,
} from "@fury/contracts";
import { CommentReportStatus, UserRole, UserStatus } from "@fury/database";

import { ForbiddenException } from "../../core/errors/forbidden.error.js";
import { UnauthorizedException } from "../../core/errors/unauthorized.error.js";
import { CommunityCommandConflictException } from "./community.errors.js";
import type { CommunityCommandIntent } from "./community.types.js";

export const assertCommunityActor = (
  actor: {
    status: UserStatus;
    emailVerifiedAt: Date | null;
    role: UserRole;
  } | null,
): UserRole => {
  if (
    actor === null ||
    actor.status !== UserStatus.ACTIVE ||
    actor.emailVerifiedAt === null
  ) {
    throw new UnauthorizedException();
  }
  return actor.role;
};

export const assertCommunityOperationRole = (
  role: UserRole,
  operation: CommunityOperation,
): void => {
  if (
    role !== UserRole.ADMIN &&
    moderationOperationSchema.safeParse(operation).success
  ) {
    throw new ForbiddenException();
  }
};

// Receipt digests must be stable across application processes and locales.
const compareCanonicalKeys = (left: string, right: string): number => {
  if (left === right) return 0;
  return left < right ? -1 : 1;
};

const sortedFields = (fields: object): [string, unknown][] =>
  Object.entries(fields).sort(([left], [right]) =>
    compareCanonicalKeys(left, right),
  );

export const computeCommunityCommandDigest = (
  intent: CommunityCommandIntent,
): string => {
  const { commandId: _commandId, ...input } = intent.input;
  const canonicalInput =
    intent.operation === "resolveReports"
      ? {
          ...input,
          reviewed: intent.input.reviewed
            .toSorted((left, right) =>
              compareCanonicalKeys(left.reportId, right.reportId),
            )
            .map(({ reportId, version }) => [reportId, version]),
        }
      : input;
  const canonicalIntent = [
    intent.operation,
    sortedFields(intent.target),
    sortedFields(canonicalInput),
  ];
  return createHash("sha256")
    .update(JSON.stringify(canonicalIntent))
    .digest("hex");
};

export const ACTIVE_REPORT_STATUSES = [
  CommentReportStatus.open,
  CommentReportStatus.under_review,
] as const;

export const assertCommunityVersion = (
  version: number,
  expected: number,
): void => {
  if (version !== expected)
    throw new CommunityCommandConflictException("COMMUNITY_STALE");
};

export const DEFAULT_MODERATION_HIDE_REASON = "مخالف لسياسة التعليقات";
export const DEFAULT_REPORT_HIDE_REASON = "تم الحجب بناءً على تقرير المشرف";

export const isActiveCommunityReport = (status: string): boolean =>
  ACTIVE_REPORT_STATUSES.some((active) => active === status);
