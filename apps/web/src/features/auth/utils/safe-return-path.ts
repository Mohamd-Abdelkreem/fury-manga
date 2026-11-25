import { DEFAULT_RETURN_PATH } from "../constants/auth.constants";

const ALLOWED_ROOTS = ["/dashboard", "/settings"] as const;

/**
 * The local Chapter destination of the reader. The reader opens a Chapter of a Work
 * at this path, so a sign-in that starts in the reader returns to the intended
 * Chapter instead of another destination.
 *
 * The shape is exact. A Work detail, a missing segment, a deeper path and a
 * different origin are not a Chapter destination, so they stay denied.
 */
const READER_CHAPTER_PATH =
  /^\/story\/[a-z0-9]+(?:-[a-z0-9]+)*\/chapter\/\d+$/u;

const isAllowedReturnPath = (pathname: string): boolean =>
  READER_CHAPTER_PATH.test(pathname) ||
  ALLOWED_ROOTS.some(
    (root) => pathname === root || pathname.startsWith(`${root}/`),
  );

const CREDENTIAL_QUERY_KEYS = new Set([
  "token",
  "access_token",
  "refresh_token",
  "id_token",
  "code",
  "secret",
  "password",
]);

export const sanitizeReturnPath = (
  value: string | null | undefined,
): string | null => {
  if (value === undefined || value === null || value.length === 0) return null;
  if (!value.startsWith("/") || value.startsWith("//")) return null;
  if (
    value.includes("://") ||
    value.includes(String.fromCharCode(92)) ||
    Array.from(value).some((character) => {
      const code = character.charCodeAt(0);
      return code < 32 || code === 127;
    })
  ) {
    return null;
  }
  try {
    const parsed = new URL(value, "https://fury.invalid");
    if (parsed.origin !== "https://fury.invalid") return null;
    if (!isAllowedReturnPath(parsed.pathname)) {
      return null;
    }
    for (const key of parsed.searchParams.keys()) {
      if (CREDENTIAL_QUERY_KEYS.has(key.toLowerCase())) return null;
    }
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return null;
  }
};

export const resolvePostLoginPath = (
  value: string | null | undefined,
): string => sanitizeReturnPath(value) ?? DEFAULT_RETURN_PATH;
