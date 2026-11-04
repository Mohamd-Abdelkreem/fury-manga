import type { LibraryListQuery } from "@fury/contracts";

import type { LibrarySessionScope } from "./library.state";

/**
 * Query keys carry only non-secret scope. A session scope is a browser-local
 * counter, never a credential, and it fences replies that belong to an older
 * session.
 *
 * Every private key carries the session scope of its own session, so the data of
 * one account is never served to another account and the data of an ended session
 * is never served to a new one. The public aggregate carries no scope, because it
 * is the same for every visitor.
 */
export const LIBRARY_QUERY_ROOT = "library";

export const libraryKeys = {
  all: (): readonly unknown[] => [LIBRARY_QUERY_ROOT],
  /** The domain of the personal list, whatever the current selection is. */
  listDomain: (sessionScope: LibrarySessionScope): readonly unknown[] => [
    LIBRARY_QUERY_ROOT,
    "bookmarks",
    sessionScope,
  ],
  list: (
    sessionScope: LibrarySessionScope,
    query: LibraryListQuery,
  ): readonly unknown[] => [
    LIBRARY_QUERY_ROOT,
    "bookmarks",
    sessionScope,
    query.contentType,
    query.status,
    query.sort,
    query.page,
    query.q ?? "",
  ],
  summary: (sessionScope: LibrarySessionScope): readonly unknown[] => [
    LIBRARY_QUERY_ROOT,
    "summary",
    sessionScope,
  ],
  workStateBySlug: (
    sessionScope: LibrarySessionScope,
    workSlug: string,
  ): readonly unknown[] => [
    LIBRARY_QUERY_ROOT,
    "work-state",
    sessionScope,
    "slug",
    workSlug,
  ],
  workStateById: (
    sessionScope: LibrarySessionScope,
    workId: string,
  ): readonly unknown[] => [
    LIBRARY_QUERY_ROOT,
    "work-state",
    sessionScope,
    "id",
    workId,
  ],
  publicRatingSummary: (workSlug: string): readonly unknown[] => [
    LIBRARY_QUERY_ROOT,
    "rating-summary",
    workSlug,
  ],
};

export const librarySelection = (
  overrides: Partial<LibraryListQuery> = {},
): LibraryListQuery => ({
  contentType: "all",
  status: "all",
  sort: "default",
  page: 1,
  ...overrides,
});
