import type { CommunityConflictCode } from "@fury/contracts";
import type { z } from "zod";

import { HTTP_STATUS } from "../../core/constants/http-status.constants.js";
import { AppError } from "../../core/errors/app.error.js";
import { ValidationException } from "../../core/errors/validation.error.js";

const CONFLICT_MESSAGES: Readonly<Record<CommunityConflictCode, string>> = {
  COMMUNITY_STALE: "The community record changed before the action completed.",
  COMMUNITY_REPORT_ACTIVE:
    "You already have an active report for this comment.",
  COMMUNITY_COMMAND_MISMATCH:
    "This command identity is bound to another action.",
  COMMUNITY_COMMAND_CLOSED: "This command attempt is closed.",
  COMMUNITY_WRITE_ROLLED_BACK:
    "The community action did not commit because of a transaction conflict.",
};

export class CommunityCommandConflictException extends AppError {
  constructor(code: CommunityConflictCode) {
    super(CONFLICT_MESSAGES[code], HTTP_STATUS.CONFLICT, code);
    this.name = "CommunityCommandConflictException";
  }
}

const isRollbackSqlState = (code: unknown): boolean =>
  code === "40001" || code === "40P01";

export const isConfirmedCommunityRollback = (error: unknown): boolean => {
  if (typeof error !== "object" || error === null || !("code" in error))
    return false;
  if (error.code === "P2034" || isRollbackSqlState(error.code)) return true;
  if (
    !("meta" in error) ||
    typeof error.meta !== "object" ||
    error.meta === null
  )
    return false;

  const meta = error.meta;
  if (error.code === "P2010" && "code" in meta && isRollbackSqlState(meta.code))
    return true;
  if (!("driverAdapterError" in meta)) return false;
  const adapter = meta.driverAdapterError;
  if (typeof adapter !== "object" || adapter === null || !("cause" in adapter))
    return false;
  const cause = adapter.cause;
  return (
    typeof cause === "object" &&
    cause !== null &&
    "originalCode" in cause &&
    isRollbackSqlState(cause.originalCode)
  );
};

export class CommunityUnavailableException extends AppError {
  constructor() {
    super(
      "The requested community record is unavailable.",
      HTTP_STATUS.NOT_FOUND,
      "COMMUNITY_UNAVAILABLE",
    );
    this.name = "CommunityUnavailableException";
  }
}

export const parseCommunityInput = <Output>(
  schema: z.ZodType<Output>,
  input: unknown,
  source: "body" | "query" = "body",
): Output => {
  const parsed = schema.safeParse(input);
  if (parsed.success) return parsed.data;
  throw new ValidationException(
    parsed.error.issues.map((issue) => ({
      field: [source, ...issue.path.map(String)].join("."),
      message:
        issue.code === "unrecognized_keys" ? "Unknown field." : issue.message,
    })),
  );
};

export const isActiveReportCollision = (error: unknown): boolean => {
  const constraint = "community_reports_active_pair_key";
  if (typeof error !== "object" || error === null || !("code" in error))
    return false;
  if (error.code === "23505")
    return "constraint" in error && error.constraint === constraint;
  if (
    error.code !== "P2002" ||
    !("meta" in error) ||
    typeof error.meta !== "object" ||
    error.meta === null
  )
    return false;
  const meta = error.meta;
  if ("target" in meta && meta.target === constraint) return true;
  if (!("driverAdapterError" in meta)) return false;
  const adapter = meta.driverAdapterError;
  if (typeof adapter !== "object" || adapter === null || !("cause" in adapter))
    return false;
  const cause = adapter.cause;
  return (
    typeof cause === "object" &&
    cause !== null &&
    "originalCode" in cause &&
    cause.originalCode === "23505" &&
    "originalMessage" in cause &&
    typeof cause.originalMessage === "string" &&
    cause.originalMessage.includes('constraint "' + constraint + '"')
  );
};
