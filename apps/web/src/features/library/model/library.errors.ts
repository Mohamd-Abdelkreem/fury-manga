import {
  libraryHttpErrorCodeSchema,
  type LibraryHttpErrorCode,
} from "@fury/contracts";
import type { z } from "zod";

import type { LibraryCommandOutcome } from "./library.state";

/**
 * The codes the browser itself produces. They never come from the server, so they
 * are kept apart from the shared server vocabulary.
 */
type ClientLibraryErrorCode =
  | "INVALID_RESPONSE"
  | "NETWORK_ERROR"
  | "HTTP_ERROR"
  | "CANCELLED"
  | "ACCESS_FENCED";

export type LibraryErrorCode = LibraryHttpErrorCode | ClientLibraryErrorCode;

const CLIENT_LIBRARY_ERROR_CODES: readonly ClientLibraryErrorCode[] = [
  "INVALID_RESPONSE",
  "NETWORK_ERROR",
  "HTTP_ERROR",
  "CANCELLED",
  "ACCESS_FENCED",
];

const LIBRARY_ERROR_CODES: readonly LibraryErrorCode[] = [
  ...libraryHttpErrorCodeSchema.options,
  ...CLIENT_LIBRARY_ERROR_CODES,
];

/**
 * A transport failure that carries only an allowlisted code, a status and the
 * request id. It never keeps the raw response body, headers or field values, so
 * an error can be cached or logged without leaking personal state.
 */
export class SafeLibraryError extends Error {
  constructor(
    readonly code: LibraryErrorCode,
    readonly statusCode: number,
    readonly requestId = "",
    readonly fieldPaths: readonly string[] = [],
  ) {
    super("The personal library request could not be completed.");
    this.name = "SafeLibraryError";
    delete this.stack;
  }
}

export const isLibraryErrorCode = (value: string): value is LibraryErrorCode =>
  LIBRARY_ERROR_CODES.includes(value as LibraryErrorCode);

/**
 * The library family has exactly one conflict, so the status identifies it. The
 * status is read instead of the code because an intermediary may rename the code
 * without changing what the answer means.
 */
export const isLibraryConflict = (error: unknown): error is SafeLibraryError =>
  error instanceof SafeLibraryError && error.statusCode === 409;

/**
 * The three denials are independent. An account denial says the caller may not use
 * the personal library at all, a public-parent denial says the Work itself is not
 * available, and a relation denial says the personal relation changed underneath
 * the caller. Each of them is handled on its own.
 *
 * A rejected cross-origin request and a failed CSRF check are not denials. The
 * first never reaches the browser, and the second rejects one command without
 * touching the authority of the account, so it stays the outcome of that command.
 */
export type LibraryDenialKind = "account" | "public-parent" | "relation";

export const libraryDenialKind = (error: unknown): LibraryDenialKind | null => {
  if (!(error instanceof SafeLibraryError)) return null;
  if (error.statusCode === 401) return "account";
  if (error.statusCode === 404) return "public-parent";
  if (isLibraryConflict(error)) return "relation";
  return null;
};

export const isLibraryDenied = (error: unknown): error is SafeLibraryError =>
  libraryDenialKind(error) !== null;

/**
 * The outcome of a failed command. Every answer the server can give keeps its own
 * meaning, so the caller can tell a rejected request from an unavailable target, a
 * conflict, a rate limit and an unknown outcome.
 *
 * A body the server refused for its size is a permanent rejection, not an unknown
 * one: the request never took effect, so it is reported as a rejected request
 * instead of an outcome that still has to be read back.
 */
export const libraryCommandOutcome = (
  error: unknown,
): Exclude<LibraryCommandOutcome, "confirmed"> => {
  if (!(error instanceof SafeLibraryError)) return "uncertain";
  if (error.statusCode === 401 || error.statusCode === 403) return "denied";
  if (error.statusCode === 404) return "unavailable";
  if (error.statusCode === 409) return "conflict";
  if (error.statusCode === 429) return "rateLimited";
  if (error.statusCode === 400 || error.statusCode === 413) return "validation";
  return "uncertain";
};

export const validateLibraryInput = <T>(
  schema: z.ZodType<T>,
  value: unknown,
): T => {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new SafeLibraryError("VALIDATION_ERROR", 400);
  return parsed.data;
};

/**
 * A response is accepted only when it matches the shared contract. Anything else
 * is an invalid response and never reaches a cache as data.
 */
export const readLibraryResult = <T>(
  schema: z.ZodType<T>,
  value: unknown,
): T => {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new SafeLibraryError("INVALID_RESPONSE", 0);
  return parsed.data;
};
