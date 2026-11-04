import { HTTP_STATUS } from "../../core/constants/http-status.constants.js";
import { AppError } from "../../core/errors/app.error.js";
import type {
  LibraryWriteFailure,
  LibraryWriteRelation,
} from "./library.types.js";

const LIBRARY_WRITE_CONFLICT_CODE = "LIBRARY_WRITE_CONFLICT";

export class LibraryWriteConflictException extends AppError {
  constructor(
    message = "The personal library state changed before this request completed.",
  ) {
    super(message, HTTP_STATUS.CONFLICT, LIBRARY_WRITE_CONFLICT_CODE);
    this.name = "LibraryWriteConflictException";
  }
}

export class LibraryWorkUnavailableException extends AppError {
  constructor() {
    super(
      "The requested Work is not available.",
      HTTP_STATUS.NOT_FOUND,
      "NOT_FOUND",
    );
    this.name = "LibraryWorkUnavailableException";
  }
}

export class LibraryInvariantException extends AppError {
  constructor(message: string) {
    super(message, HTTP_STATUS.INTERNAL_SERVER_ERROR, "INTERNAL_SERVER_ERROR");
    this.name = "LibraryInvariantException";
  }
}

const POSTGRES_SERIALIZATION_FAILURE = "40001";
const POSTGRES_DEADLOCK_DETECTED = "40P01";
const POSTGRES_UNIQUE_VIOLATION = "23505";
const POSTGRES_FOREIGN_KEY_VIOLATION = "23503";

const PRISMA_TRANSACTION_CONFLICT = "P2034";
const CONSTRAINT_NAME_PATTERN = /constraint "([^"]+)"/u;

const RELATION_PRIMARY_KEY_CONSTRAINTS: Readonly<
  Record<LibraryWriteRelation, string>
> = {
  bookmark: "bookmarks_pkey",
  workRating: "work_ratings_pkey",
};

const RELATION_WORK_FOREIGN_KEY_CONSTRAINTS: Readonly<
  Record<LibraryWriteRelation, string>
> = {
  bookmark: "bookmarks_work_id_fkey",
  workRating: "work_ratings_work_id_fkey",
};

type DatabaseFailure = Readonly<{
  sqlState: string | null;
  constraint: string | null;
}>;

const readDriverCause = (error: unknown): Record<string, unknown> | null => {
  if (typeof error !== "object" || error === null) return null;
  const meta = (error as { meta?: unknown }).meta;
  if (typeof meta !== "object" || meta === null) return null;
  const adapter = (meta as { driverAdapterError?: unknown }).driverAdapterError;
  if (typeof adapter !== "object" || adapter === null) return null;
  const cause = (adapter as { cause?: unknown }).cause;
  return typeof cause === "object" && cause !== null
    ? (cause as Record<string, unknown>)
    : null;
};

/**
 * Prisma wraps a driver failure, so the SQLSTATE lives in the adapter cause rather
 * than in the error code, and the constraint name only appears in its message.
 */
const readDatabaseFailure = (error: unknown): DatabaseFailure | null => {
  if (typeof error !== "object" || error === null) return null;
  const candidate = error as {
    code?: unknown;
    constraint?: unknown;
    message?: unknown;
  };
  const cause = readDriverCause(error);
  const message =
    typeof candidate.message === "string" ? candidate.message : "";
  const prismaCode = typeof candidate.code === "string" ? candidate.code : null;

  const sqlState =
    typeof cause?.["originalCode"] === "string"
      ? cause["originalCode"]
      : prismaCode === PRISMA_TRANSACTION_CONFLICT
        ? POSTGRES_SERIALIZATION_FAILURE
        : prismaCode !== null && /^[0-9][0-9A-Z]{4}$/u.test(prismaCode)
          ? prismaCode
          : message.includes(POSTGRES_DEADLOCK_DETECTED)
            ? POSTGRES_DEADLOCK_DETECTED
            : message.includes(POSTGRES_SERIALIZATION_FAILURE)
              ? POSTGRES_SERIALIZATION_FAILURE
              : null;

  const constraint =
    typeof candidate.constraint === "string"
      ? candidate.constraint
      : typeof cause?.["originalMessage"] === "string"
        ? (CONSTRAINT_NAME_PATTERN.exec(cause["originalMessage"])?.[1] ?? null)
        : null;

  if (sqlState === null && constraint === null) return null;
  return { sqlState, constraint };
};

/**
 * Classifies a personal library write failure into an exact, safe outcome.
 *
 * Only the relation's own primary-key constraint proves that this exact target was
 * already applied. An unrelated unique or foreign-key failure is never treated as an
 * idempotent replay, so a real fault can never be reported as a successful write.
 */
export const classifyLibraryWriteFailure = (
  error: unknown,
  relation: LibraryWriteRelation,
): LibraryWriteFailure => {
  const failure = readDatabaseFailure(error);
  if (failure === null) {
    return { kind: "unexpected", constraint: null };
  }
  if (
    failure.sqlState === POSTGRES_SERIALIZATION_FAILURE ||
    failure.sqlState === POSTGRES_DEADLOCK_DETECTED
  ) {
    return { kind: "conflict", constraint: failure.constraint };
  }
  if (failure.sqlState === POSTGRES_UNIQUE_VIOLATION) {
    if (failure.constraint === RELATION_PRIMARY_KEY_CONSTRAINTS[relation]) {
      return { kind: "same-target-replay", constraint: failure.constraint };
    }
    return { kind: "unexpected", constraint: failure.constraint };
  }
  if (failure.sqlState === POSTGRES_FOREIGN_KEY_VIOLATION) {
    if (
      failure.constraint === RELATION_WORK_FOREIGN_KEY_CONSTRAINTS[relation]
    ) {
      return { kind: "unavailable-target", constraint: failure.constraint };
    }
    return { kind: "unexpected", constraint: failure.constraint };
  }
  return { kind: "unexpected", constraint: failure.constraint };
};
