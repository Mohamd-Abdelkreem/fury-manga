import { HTTP_STATUS } from "../../core/constants/http-status.constants.js";
import { AppError } from "../../core/errors/app.error.js";

/**
 * The stored reading position changed before this request completed. The caller
 * must read the current position and retry with its authoritative version.
 */
export class ReaderProgressConflictException extends AppError {
  constructor(
    message = "The stored reading progress changed before this request completed.",
  ) {
    super(message, HTTP_STATUS.CONFLICT, "READING_PROGRESS_CONFLICT");
    this.name = "ReaderProgressConflictException";
  }
}

/**
 * The supplied content token or anchor no longer describes the current content,
 * so the stored position cannot be restored to the same place.
 */
export class ReaderContentChangedException extends AppError {
  constructor(
    message = "The chapter content changed after the supplied content token was issued.",
  ) {
    super(message, HTTP_STATUS.CONFLICT, "READER_CONTENT_CHANGED");
    this.name = "ReaderContentChangedException";
  }
}

/**
 * The same command identity was already accepted with a different canonical
 * input, so this request is not a replay of the accepted command.
 */
export class ReaderCommandConflictException extends AppError {
  constructor(
    message = "The command identity was already accepted with a different input.",
  ) {
    super(message, HTTP_STATUS.CONFLICT, "READER_COMMAND_CONFLICT");
    this.name = "ReaderCommandConflictException";
  }
}

/**
 * The visit identity is already bound to a different Chapter, so the visit
 * cannot be recorded against this Chapter.
 */
export class ReaderVisitConflictException extends AppError {
  constructor(
    message = "The visit identity is already bound to a different chapter.",
  ) {
    super(message, HTTP_STATUS.CONFLICT, "READER_VISIT_CONFLICT");
    this.name = "ReaderVisitConflictException";
  }
}

/**
 * The Chapter content is not currently eligible for reading.
 */
export class ReaderContentUnavailableException extends AppError {
  constructor(
    message = "The chapter content is not currently available for reading.",
  ) {
    super(
      message,
      HTTP_STATUS.SERVICE_UNAVAILABLE,
      "READER_CONTENT_UNAVAILABLE",
    );
    this.name = "ReaderContentUnavailableException";
  }
}

/**
 * The requested Work or Chapter does not exist for this reader.
 */
export class ReaderChapterUnavailableException extends AppError {
  constructor(message = "The requested chapter is not available.") {
    super(message, HTTP_STATUS.NOT_FOUND, "NOT_FOUND");
    this.name = "ReaderChapterUnavailableException";
  }
}

/**
 * An internal reader invariant was broken. It never reaches the client as a
 * reader-specific code.
 */
export class ReaderInvariantException extends AppError {
  constructor(message: string) {
    super(message, HTTP_STATUS.INTERNAL_SERVER_ERROR, "INTERNAL_SERVER_ERROR");
    this.name = "ReaderInvariantException";
  }
}

const readerErrorRecord = (value: unknown): Record<string, unknown> | null =>
  typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : null;

const readerDatabaseCause = (
  error: unknown,
): Record<string, unknown> | null => {
  const failure = readerErrorRecord(error);
  const meta = readerErrorRecord(failure?.["meta"]);
  const adapter = readerErrorRecord(meta?.["driverAdapterError"]);
  return readerErrorRecord(adapter?.["cause"]);
};

/** Only this constraint establishes a raced actor/visit replay. */
export const isReaderVisitUniqueViolation = (error: unknown): boolean => {
  const failure = readerErrorRecord(error);
  const meta = readerErrorRecord(failure?.["meta"]);
  const cause = readerDatabaseCause(error);
  if (cause?.["originalCode"] === "23505") {
    const message = cause["originalMessage"];
    return (
      typeof message === "string" &&
      /constraint "chapter_opens_user_visit_key"/u.test(message)
    );
  }
  if (failure?.["code"] !== "P2002") return false;
  const target = meta?.["target"];
  if (target === "chapter_opens_user_visit_key") return true;
  return (
    meta?.["modelName"] === "ChapterOpen" &&
    Array.isArray(target) &&
    target.length === 2 &&
    target.includes("user_id") &&
    target.includes("visit_id")
  );
};

export const isReaderProgressWriteConflict = (error: unknown): boolean => {
  const cause = readerDatabaseCause(error);
  if (isReaderTransactionConflict(error)) return true;
  const message = cause?.["originalMessage"];
  return (
    cause?.["originalCode"] === "23505" &&
    typeof message === "string" &&
    /constraint "reading_progress_user_chapter_key"/u.test(message)
  );
};

export const isReaderTransactionConflict = (error: unknown): boolean => {
  const failure = readerErrorRecord(error);
  const cause = readerDatabaseCause(error);
  return (
    failure?.["code"] === "P2034" ||
    cause?.["originalCode"] === "40001" ||
    cause?.["originalCode"] === "40P01"
  );
};
