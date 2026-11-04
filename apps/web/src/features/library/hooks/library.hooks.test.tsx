import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authApi } from "@/features/auth/api/auth.api";
import {
  AUTH_SESSION_QUERY_KEY,
  useSession,
} from "@/features/auth/hooks/auth.hooks";
import { isPublicWorkDenied } from "@/features/public-catalog/hooks/public-catalog.access";
import { usersApi } from "@/features/users/api/users.api";
import { clearAccessToken } from "@/services/api/api-client";

import type {
  AuthUserData,
  LibraryListData,
  LibrarySummaryData,
  PersonalWorkState,
} from "@fury/contracts";

import { libraryApi } from "../api/library.api";
import { SafeLibraryError } from "../model/library.errors";
import { libraryKeys, librarySelection } from "../model/library.keys";
import { libraryCopy } from "../model/library.presentation";
import {
  acceptLibraryRead,
  isLibraryScopeDenied,
  publishLibraryDenial,
  rememberLibraryWork,
  libraryAccessSnapshot,
  recoverLibraryRelation,
  recoverLibraryScope,
  issueLibraryRead,
  libraryScope,
  librarySessionScope,
  observeLibraryDenial,
  subscribeLibraryAccess,
} from "./library.access";
import {
  useLibraryAccess,
  useLibraryCommandGuard,
  useLibraryList,
  useLibrarySummary,
  usePublicRatingSummary,
  useRemoveBookmark,
  useSaveBookmark,
  useSetRating,
  useWorkLibraryStateBySlug,
} from "./library.hooks";

const workId = "11111111-1111-4111-8111-111111111111";

const sessionAccount = (id: string): AuthUserData => ({
  user: {
    id,
    fullName: "Journey Reader",
    email: "reader@example.test",
    role: "USER" as const,
    status: "ACTIVE" as const,
    emailVerifiedAt: "2026-11-02T10:00:00.000Z",
    createdAt: "2026-11-02T10:00:00.000Z",
    updatedAt: "2026-11-02T10:00:00.000Z",
  },
});

/**
 * The session of the client is a real one: the central auth query answers with the
 * account that currently holds the session, so an ordinary refresh of the session
 * keeps the account and only a real sign-in or sign-out changes it.
 */
const signIn = (client: QueryClient, id: string): void => {
  client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount(id));
  vi.spyOn(authApi, "refresh").mockResolvedValue({
    accessToken: "access-token",
    refreshToken: "refresh-token",
  } as never);
  vi.spyOn(usersApi, "getMe").mockImplementation(() =>
    Promise.resolve(
      client.getQueryData<AuthUserData>(AUTH_SESSION_QUERY_KEY) ??
        sessionAccount(id),
    ),
  );
};

const createClient = (): QueryClient =>
  new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });

/**
 * A list read that stays pending until the test answers it, so the state between two
 * sessions can be observed.
 */
const deferredLibraryList = () => {
  const releases: ((value: LibraryListData) => void)[] = [];
  const spy = vi.spyOn(libraryApi, "listBookmarks").mockImplementation(
    () =>
      new Promise<LibraryListData>((resolve) => {
        releases.push(resolve);
      }),
  );
  return { spy, releases };
};

const eligibleWorkState = (): PersonalWorkState => ({
  workId: "11111111-1111-4111-8111-111111111111",
  availability: "available",
  bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
  rating: null,
});

const unavailableWorkState = (): PersonalWorkState => ({
  workId: "11111111-1111-4111-8111-111111111111",
  availability: "unavailable",
  bookmark: null,
  rating: null,
});

const libraryListData = (title: string): LibraryListData => ({
  items: [
    {
      workId: "22222222-2222-4222-8222-222222222222",
      savedAt: "2026-11-02T10:00:00.000Z",
      availability: "available",
      work: {
        slug: "example-work",
        title,
        type: "manga",
        storyStatus: "ongoing",
        coverPath: "/api/v1/content/works/example-work/cover",
      },
      latestChapter: null,
    },
  ],
  totals: {
    bookmarkCount: 1,
    availableIllustratedCount: 1,
    availableTextCount: 0,
    unavailableCount: 0,
  },
  pagination: {
    page: 1,
    limit: 25,
    total: 1,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false,
  },
});

const librarySummaryData = (): LibrarySummaryData => ({
  bookmarkCount: 1,
  ratingCount: 0,
  savedWorks: [
    {
      workId: "22222222-2222-4222-8222-222222222222",
      savedAt: "2026-11-02T10:00:00.000Z",
      availability: "available",
      work: {
        slug: "example-work",
        title: "Work of the account",
        type: "manga",
        storyStatus: "ongoing",
        coverPath: "/api/v1/content/works/example-work/cover",
      },
      latestChapter: null,
    },
  ],
});

const LibraryQueryProvider = ({
  client,
  children,
}: Readonly<{ client: QueryClient; children: ReactNode }>) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);

let sessionQuery: QueryClient;

beforeEach(() => {
  sessionQuery = createClient();
});

afterEach(() => {
  clearAccessToken();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("library read hooks", () => {
  it("does not read a personal list without a current session", async () => {
    const list = vi.spyOn(libraryApi, "listBookmarks");
    const { result } = renderHook(() => useLibraryList(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <LibraryQueryProvider client={sessionQuery}>
          {children}
        </LibraryQueryProvider>
      ),
    });

    await waitFor(() => {
      expect(result.current.fetchStatus).toBe("idle");
    });
    expect(list).not.toHaveBeenCalled();
  });

  it("does not apply a reply that belongs to an earlier session", async () => {
    const client = createClient();
    signIn(client, "user-a");
    const releases: ((value: LibraryListData) => void)[] = [];
    const list = vi.spyOn(libraryApi, "listBookmarks").mockImplementation(
      () =>
        new Promise<LibraryListData>((resolve) => {
          releases.push(resolve);
        }),
    );

    const { result } = renderHook(() => useLibraryList(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <LibraryQueryProvider client={client}>{children}</LibraryQueryProvider>
      ),
    });
    await waitFor(() => {
      expect(result.current.fetchStatus).toBe("fetching");
    });

    // A different account is a real session change while the reply is in flight,
    // so the reply of the previous session must not become the current state and
    // the new account reads its own state.
    signIn(client, "user-b");
    await waitFor(() => {
      expect(list).toHaveBeenCalledTimes(2);
    });

    releases[0]?.(libraryListData("Work of the first account"));
    await waitFor(() => {
      expect(result.current.data?.items).toBeUndefined();
    });
    expect(result.current.isError).toBe(false);

    releases[1]?.(libraryListData("Work of the second account"));
    await waitFor(() => {
      expect(result.current.data?.items[0]?.title).toBe(
        "Work of the second account",
      );
    });
  });

  it("does not read the personal summary without a current session", async () => {
    const summary = vi.spyOn(libraryApi, "getSummary");
    const { result } = renderHook(() => useLibrarySummary(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <LibraryQueryProvider client={sessionQuery}>
          {children}
        </LibraryQueryProvider>
      ),
    });

    await waitFor(() => {
      expect(result.current.fetchStatus).toBe("idle");
    });
    expect(summary).not.toHaveBeenCalled();
  });

  it("reads the public rating summary independently of any session", async () => {
    const publicSummary = vi
      .spyOn(libraryApi, "getPublicRatingSummary")
      .mockResolvedValue({
        workSlug: "example-work",
        aggregate: { count: 2, average: 4 },
      });

    const { result } = renderHook(
      () => usePublicRatingSummary("example-work"),
      {
        wrapper: ({ children }: { children: ReactNode }) => (
          <LibraryQueryProvider client={sessionQuery}>
            {children}
          </LibraryQueryProvider>
        ),
      },
    );

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data?.aggregate).toEqual({ count: 2, average: 4 });
    expect(publicSummary).toHaveBeenCalledTimes(1);
  });

  it("never sends a public rating read with session credentials", async () => {
    const requests: Request[] = [];
    vi.stubGlobal("fetch", (request: Request) => {
      requests.push(request);
      return Promise.resolve(
        new Response(
          JSON.stringify({
            success: true,
            statusCode: 200,
            message: "Loaded",
            data: {
              workSlug: "example-work",
              aggregate: { count: 0, average: null },
            },
            requestId: "library-request",
            timestamp: "2026-11-02T10:00:00.000Z",
            path: "/api/v1/library/works/example-work/rating-summary",
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );
    });

    const { result } = renderHook(
      () => usePublicRatingSummary("example-work"),
      {
        wrapper: ({ children }: { children: ReactNode }) => (
          <LibraryQueryProvider client={sessionQuery}>
            {children}
          </LibraryQueryProvider>
        ),
      },
    );

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    const request = requests[0];
    expect(request?.credentials).toBe("omit");
    expect(request?.headers.has("authorization")).toBe(false);
  });
});

describe("library session isolation", () => {
  it("hides the loaded personal data of an account when another account signs in", async () => {
    const client = createClient();
    signIn(client, "user-a");
    const { spy, releases } = deferredLibraryList();

    const { result } = renderHook(() => useLibraryList(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <LibraryQueryProvider client={client}>{children}</LibraryQueryProvider>
      ),
    });
    await waitFor(() => {
      expect(result.current.fetchStatus).toBe("fetching");
    });
    releases[0]?.(libraryListData("Work of the first account"));
    await waitFor(() => {
      expect(result.current.data?.items[0]?.title).toBe(
        "Work of the first account",
      );
    });

    // The data of the first account must not be shown to the second account, and
    // the second account reads its own state.
    signIn(client, "user-b");
    await waitFor(() => {
      expect(spy).toHaveBeenCalledTimes(2);
    });
    expect(result.current.data?.items).toBeUndefined();

    releases[1]?.(libraryListData("Work of the second account"));
    await waitFor(() => {
      expect(result.current.data?.items[0]?.title).toBe(
        "Work of the second account",
      );
    });
  });

  it("hides the loaded personal data when the session ends", async () => {
    const client = createClient();
    signIn(client, "user-a");
    vi.spyOn(libraryApi, "listBookmarks").mockResolvedValue(
      libraryListData("Work of the signed in account"),
    );

    const { result } = renderHook(() => useLibraryList(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <LibraryQueryProvider client={client}>{children}</LibraryQueryProvider>
      ),
    });
    await waitFor(() => {
      expect(result.current.data?.items[0]?.title).toBe(
        "Work of the signed in account",
      );
    });

    client.setQueryData(AUTH_SESSION_QUERY_KEY, null);
    await waitFor(() => {
      expect(result.current.data?.items).toBeUndefined();
    });
  });

  it("keeps the loaded data of the same account through an ordinary refresh", async () => {
    const client = createClient();
    signIn(client, "user-a");
    const list = vi
      .spyOn(libraryApi, "listBookmarks")
      .mockResolvedValue(libraryListData("Work of the signed in account"));

    const { result } = renderHook(() => useLibraryList(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <LibraryQueryProvider client={client}>{children}</LibraryQueryProvider>
      ),
    });
    await waitFor(() => {
      expect(result.current.data?.items[0]?.title).toBe(
        "Work of the signed in account",
      );
    });

    // A refresh of the same account is not a new session, so the data stays and
    // the scope is not replaced.
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    await waitFor(() => {
      expect(result.current.data?.items[0]?.title).toBe(
        "Work of the signed in account",
      );
    });
    expect(list).toHaveBeenCalledTimes(1);
  });

  it("advances the epoch on an auth-cache removal while every library hook is unmounted", () => {
    const client = createClient();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    const { unmount } = renderHook(() => useLibraryList(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <LibraryQueryProvider client={client}>{children}</LibraryQueryProvider>
      ),
    });
    const firstScope = librarySessionScope(client);

    // The logout clears the auth query while no library hook observes the client.
    unmount();
    client.clear();
    const afterLogout = librarySessionScope(client);
    expect(afterLogout).not.toBe(firstScope);

    // The same account signs in again, which is a new session of the same account.
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    const afterSignIn = librarySessionScope(client);
    expect(afterSignIn).not.toBe(afterLogout);
  });

  it("does not apply a deferred read that belongs to an earlier session", async () => {
    const client = createClient();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    const releases: ((value: LibraryListData) => void)[] = [];
    vi.spyOn(libraryApi, "listBookmarks").mockImplementation(
      () =>
        new Promise<LibraryListData>((resolve) => {
          releases.push(resolve);
        }),
    );

    const { result } = renderHook(() => useLibraryList(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <LibraryQueryProvider client={client}>{children}</LibraryQueryProvider>
      ),
    });
    await waitFor(() => {
      expect(result.current.fetchStatus).toBe("fetching");
    });

    // The account changes while the read is in flight, so the reply of the first
    // account never becomes the state of the second one.
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-b"));
    await waitFor(() => {
      expect(releases.length).toBe(2);
    });
    releases[0]?.(libraryListData("Work of the first account"));
    await waitFor(() => {
      expect(result.current.data?.items).toBeUndefined();
    });
  });

  it("keeps the epoch on an ordinary refresh of the same account", async () => {
    const client = createClient();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    const { result } = renderHook(() => useLibraryList(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <LibraryQueryProvider client={client}>{children}</LibraryQueryProvider>
      ),
    });
    await waitFor(() => {
      expect(result.current.fetchStatus).toBe("fetching");
    });
    const firstScope = librarySessionScope(client);

    // The session query answers with the same account again.
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    expect(librarySessionScope(client)).toBe(firstScope);
  });

  it("keeps the public aggregate of a Work independent of the session", async () => {
    const client = createClient();
    signIn(client, "user-a");
    const publicSummary = vi
      .spyOn(libraryApi, "getPublicRatingSummary")
      .mockResolvedValue({
        workSlug: "example-work",
        aggregate: { count: 2, average: 4 },
      });

    const { result } = renderHook(
      () => usePublicRatingSummary("example-work"),
      {
        wrapper: ({ children }: { children: ReactNode }) => (
          <LibraryQueryProvider client={client}>
            {children}
          </LibraryQueryProvider>
        ),
      },
    );
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    signIn(client, "user-b");
    await waitFor(() => {
      expect(result.current.data?.aggregate).toEqual({
        count: 2,
        average: 4,
      });
    });
    expect(publicSummary).toHaveBeenCalledTimes(1);
  });

  it("releases a command guard of the previous session", async () => {
    const client = createClient();
    signIn(client, "user-a");
    vi.spyOn(libraryApi, "saveBookmark").mockReturnValue(new Promise(() => {}));

    const { result } = renderHook(
      () => ({
        // The session is read by the mounted view, as the application does.
        session: useSession(),
        guard: useLibraryCommandGuard(workId),
        save: useSaveBookmark(workId),
      }),
      {
        wrapper: ({ children }: { children: ReactNode }) => (
          <LibraryQueryProvider client={client}>
            {children}
          </LibraryQueryProvider>
        ),
      },
    );
    void result.current.save.run();
    await waitFor(() => {
      expect(result.current.guard.pending).toBe(true);
    });
    const previousScope = result.current.guard.sessionScope;

    signIn(client, "user-b");
    await waitFor(() => {
      expect(result.current.guard.pending).toBe(false);
    });
    expect(result.current.guard.sessionScope).not.toBe(previousScope);
  });

  it("keeps two clients independent", async () => {
    const first = createClient();
    const second = createClient();
    signIn(first, "user-a");
    signIn(second, "user-a");
    const { spy, releases } = deferredLibraryList();

    const firstHook = renderHook(() => useLibraryList(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <LibraryQueryProvider client={first}>{children}</LibraryQueryProvider>
      ),
    });
    const secondHook = renderHook(() => useLibraryList(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <LibraryQueryProvider client={second}>{children}</LibraryQueryProvider>
      ),
    });
    await waitFor(() => {
      expect(spy).toHaveBeenCalledTimes(2);
    });
    releases[0]?.(libraryListData("Work of the first client"));
    releases[1]?.(libraryListData("Work of the second client"));
    await waitFor(() => {
      expect(firstHook.result.current.data?.items[0]?.title).toBe(
        "Work of the first client",
      );
      expect(secondHook.result.current.data?.items[0]?.title).toBe(
        "Work of the second client",
      );
    });

    // The first client changes its account and the second one keeps its own.
    signIn(first, "user-b");
    await waitFor(() => {
      expect(firstHook.result.current.data?.items).toBeUndefined();
    });
    expect(secondHook.result.current.data?.items[0]?.title).toBe(
      "Work of the second client",
    );
  });
});

describe("library command hooks", () => {
  it("keeps a single in-flight command when the action is triggered twice", async () => {
    let resolveSave: (() => void) | undefined;
    const save = vi.spyOn(libraryApi, "saveBookmark").mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSave = () => {
            resolve({
              workId,
              bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
            });
          };
        }),
    );

    const { result } = renderHook(() => useSaveBookmark(workId), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <LibraryQueryProvider client={sessionQuery}>
          {children}
        </LibraryQueryProvider>
      ),
    });

    void result.current.run();
    void result.current.run();
    await waitFor(() => {
      expect(result.current.state.pending).toBe(true);
    });
    expect(save).toHaveBeenCalledTimes(1);

    resolveSave?.();
    await waitFor(() => {
      expect(result.current.state.pending).toBe(false);
    });
  });

  it("does not replay a command after an uncertain outcome", async () => {
    const save = vi
      .spyOn(libraryApi, "saveBookmark")
      .mockRejectedValue(new Error("network down"));

    const { result } = renderHook(() => useSaveBookmark(workId), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <LibraryQueryProvider client={sessionQuery}>
          {children}
        </LibraryQueryProvider>
      ),
    });

    await result.current.run();
    await waitFor(() => {
      expect(result.current.state.uncertain).toBe(true);
    });
    expect(save).toHaveBeenCalledTimes(1);
  });

  it.each([
    [400, "validation"],
    [404, "unavailable"],
    [409, "conflict"],
    [429, "rateLimited"],
  ] as const)(
    "keeps the %i outcome of a failed command instead of a silent no-op",
    async (statusCode, outcome) => {
      vi.spyOn(libraryApi, "saveBookmark").mockRejectedValue(
        new SafeLibraryError("HTTP_ERROR", statusCode),
      );

      const { result } = renderHook(() => useSaveBookmark(workId), {
        wrapper: ({ children }: { children: ReactNode }) => (
          <LibraryQueryProvider client={sessionQuery}>
            {children}
          </LibraryQueryProvider>
        ),
      });

      await result.current.run();
      await waitFor(() => {
        expect(result.current.state.outcome).toBe(outcome);
      });
      expect(result.current.state.pending).toBe(false);
      expect(result.current.state.message).not.toBeNull();
    },
  );

  it("reports a denied command without presenting it as a success", async () => {
    vi.spyOn(libraryApi, "removeBookmark").mockRejectedValue(
      new SafeLibraryError("FORBIDDEN", 403),
    );

    const { result } = renderHook(() => useRemoveBookmark(workId), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <LibraryQueryProvider client={sessionQuery}>
          {children}
        </LibraryQueryProvider>
      ),
    });

    await result.current.run();
    await waitFor(() => {
      expect(result.current.state.denied).toBe(true);
    });
    expect(result.current.state.pending).toBe(false);
    expect(result.current.state.uncertain).toBe(false);
  });

  it("reads the authoritative stable identity back after an uncertain outcome", async () => {
    const save = vi
      .spyOn(libraryApi, "saveBookmark")
      .mockRejectedValue(new SafeLibraryError("NETWORK_ERROR", 0));
    const readState = vi
      .spyOn(libraryApi, "getWorkStateById")
      .mockResolvedValue({
        workId,
        availability: "available",
        bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
        rating: null,
      });

    const { result } = renderHook(() => useSaveBookmark(workId), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <LibraryQueryProvider client={sessionQuery}>
          {children}
        </LibraryQueryProvider>
      ),
    });

    await result.current.run();
    await waitFor(() => {
      expect(readState).toHaveBeenCalledTimes(1);
    });
    // The uncertain write is never replayed and the authoritative read establishes
    // the current state without claiming that this request caused it.
    expect(save).toHaveBeenCalledTimes(1);
    // The authoritative read establishes the current state, but it does not prove
    // that this request caused it, so the outcome stays unknown for the caller.
    await waitFor(() => {
      expect(result.current.state.uncertain).toBe(true);
    });
    await waitFor(() => {
      expect(result.current.state.pending).toBe(false);
    });
  });

  it("keeps the outcome unknown when the authoritative readback fails", async () => {
    const save = vi
      .spyOn(libraryApi, "saveBookmark")
      .mockRejectedValue(new SafeLibraryError("NETWORK_ERROR", 0));
    vi.spyOn(libraryApi, "getWorkStateById").mockRejectedValue(
      new SafeLibraryError("NETWORK_ERROR", 0),
    );

    const { result } = renderHook(() => useSaveBookmark(workId), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <LibraryQueryProvider client={sessionQuery}>
          {children}
        </LibraryQueryProvider>
      ),
    });

    await result.current.run();
    await waitFor(() => {
      expect(result.current.state.uncertain).toBe(true);
    });
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("keeps the guard across a remount of the view that started the command", async () => {
    let releaseSave: (() => void) | undefined;
    vi.spyOn(libraryApi, "saveBookmark").mockImplementation(
      () =>
        new Promise((resolve) => {
          releaseSave = () => {
            resolve({
              workId,
              bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
            });
          };
        }),
    );
    const remove = vi.spyOn(libraryApi, "removeBookmark").mockResolvedValue({
      workId,
      bookmark: null,
    });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <LibraryQueryProvider client={sessionQuery}>
        {children}
      </LibraryQueryProvider>
    );

    const first = renderHook(() => useSaveBookmark(workId), { wrapper });
    const saving = first.result.current.run();
    await waitFor(() => {
      expect(first.result.current.state.pending).toBe(true);
    });

    // The view that started the command is gone, but the guard belongs to the
    // client, so the next view of the same Work still cannot start a command.
    first.unmount();
    const second = renderHook(() => useRemoveBookmark(workId), { wrapper });
    await second.result.current.run();
    expect(remove).not.toHaveBeenCalled();

    releaseSave?.();
    await saving;
    await waitFor(() => {
      expect(second.result.current.state.pending).toBe(false);
    });
  });

  it("shares one guard between the save and the removal of the same Work", async () => {
    let releaseSave: (() => void) | undefined;
    const save = vi.spyOn(libraryApi, "saveBookmark").mockImplementation(
      () =>
        new Promise((resolve) => {
          releaseSave = () => {
            resolve({
              workId,
              bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
            });
          };
        }),
    );
    const remove = vi.spyOn(libraryApi, "removeBookmark").mockResolvedValue({
      workId,
      bookmark: null,
    });

    const { result } = renderHook(
      () => ({
        save: useSaveBookmark(workId),
        remove: useRemoveBookmark(workId),
      }),
      {
        wrapper: ({ children }: { children: ReactNode }) => (
          <LibraryQueryProvider client={sessionQuery}>
            {children}
          </LibraryQueryProvider>
        ),
      },
    );

    const saving = result.current.save.run();
    await waitFor(() => {
      expect(result.current.save.state.pending).toBe(true);
    });
    await result.current.remove.run();
    expect(remove).not.toHaveBeenCalled();

    releaseSave?.();
    await saving;
    await waitFor(() => {
      expect(result.current.save.state.pending).toBe(false);
    });
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("invalidates only the scopes that the command changed", async () => {
    vi.spyOn(libraryApi, "saveBookmark").mockResolvedValue({
      workId,
      bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
    });
    const invalidate = vi.spyOn(sessionQuery, "invalidateQueries");

    const { result } = renderHook(
      () => useSaveBookmark(workId, { workSlug: "example-work" }),
      {
        wrapper: ({ children }: { children: ReactNode }) => (
          <LibraryQueryProvider client={sessionQuery}>
            {children}
          </LibraryQueryProvider>
        ),
      },
    );

    await result.current.run();
    await waitFor(() => {
      expect(result.current.state.outcome).toBe("confirmed");
    });
    const keys = invalidate.mock.calls.map((call) => call[0]?.queryKey);
    const scope = librarySessionScope(sessionQuery);
    expect(keys).toContainEqual(libraryKeys.summary(scope));
    expect(keys).toContainEqual(libraryKeys.listDomain(scope));
    expect(keys).toContainEqual(libraryKeys.workStateById(scope, workId));
    expect(keys).toContainEqual(
      libraryKeys.workStateBySlug(scope, "example-work"),
    );
    // A bookmark did not change the public aggregate of any Work.
    expect(keys).not.toContainEqual(
      libraryKeys.publicRatingSummary("example-work"),
    );
    expect(keys).not.toContainEqual(libraryKeys.all());
  });

  it("invalidates the matching public aggregate after a rating", async () => {
    vi.spyOn(libraryApi, "setRating").mockResolvedValue({
      workId,
      rating: { score: 4 },
      aggregate: { count: 1, average: 4 },
    });
    const invalidate = vi.spyOn(sessionQuery, "invalidateQueries");

    const { result } = renderHook(
      () => useSetRating(workId, { workSlug: "example-work" }),
      {
        wrapper: ({ children }: { children: ReactNode }) => (
          <LibraryQueryProvider client={sessionQuery}>
            {children}
          </LibraryQueryProvider>
        ),
      },
    );

    await result.current.run(4);
    await waitFor(() => {
      expect(result.current.state.outcome).toBe("confirmed");
    });
    const keys = invalidate.mock.calls.map((call) => call[0]?.queryKey);
    expect(keys).toContainEqual(
      libraryKeys.publicRatingSummary("example-work"),
    );
    // A rating does not change the personal list.
    expect(keys).not.toContainEqual(
      libraryKeys.listDomain(librarySessionScope(sessionQuery)),
    );
    expect(keys).not.toContainEqual(libraryKeys.all());
  });

  it("invalidates the library scope after a confirmed command", async () => {
    const remove = vi.spyOn(libraryApi, "removeBookmark").mockResolvedValue({
      workId,
      bookmark: null,
    });
    const invalidate = vi.spyOn(sessionQuery, "invalidateQueries");

    const { result } = renderHook(() => useRemoveBookmark(workId), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <LibraryQueryProvider client={sessionQuery}>
          {children}
        </LibraryQueryProvider>
      ),
    });

    await result.current.run();
    await waitFor(() => {
      expect(remove).toHaveBeenCalledTimes(1);
    });
    expect(invalidate).toHaveBeenCalled();
  });
});

describe("library public aggregate", () => {
  it("publishes the absence of a Work to the public catalog", async () => {
    const client = createClient();
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockRejectedValue(
      new SafeLibraryError("NOT_FOUND", 404),
    );

    const { result } = renderHook(
      () => usePublicRatingSummary("example-work"),
      {
        wrapper: ({ children }: { children: ReactNode }) => (
          <LibraryQueryProvider client={client}>
            {children}
          </LibraryQueryProvider>
        ),
      },
    );

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });
    expect(isPublicWorkDenied(client, "example-work")).toBe(true);
  });
});

describe("library command completion", () => {
  it("publishes nothing when the session changed while the command was in flight", async () => {
    const client = createClient();
    signIn(client, "user-a");
    let releaseSave: (() => void) | undefined;
    vi.spyOn(libraryApi, "saveBookmark").mockImplementation(
      () =>
        new Promise((resolve) => {
          releaseSave = () => {
            resolve({
              workId,
              bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
            });
          };
        }),
    );
    const confirmed = vi.fn();

    const { result } = renderHook(
      () => useSaveBookmark(workId, { onConfirmed: confirmed }),
      {
        wrapper: ({ children }: { children: ReactNode }) => (
          <LibraryQueryProvider client={client}>
            {children}
          </LibraryQueryProvider>
        ),
      },
    );
    void result.current.run();
    await waitFor(() => {
      expect(result.current.state.pending).toBe(true);
    });

    // Another account signs in while the command is in flight, so the answer of
    // the older command belongs to a session that does not exist any more.
    signIn(client, "user-b");
    releaseSave?.();
    await waitFor(() => {
      expect(confirmed).not.toHaveBeenCalled();
    });
    expect(result.current.state.outcome).toBeNull();
  });

  it("recovers a failed readback with the explicit retry and never replays the write", async () => {
    const client = createClient();
    signIn(client, "user-a");
    const save = vi
      .spyOn(libraryApi, "saveBookmark")
      .mockRejectedValueOnce(new Error("network down"))
      .mockResolvedValue({
        workId,
        bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
      });
    const readback = vi.spyOn(libraryApi, "getWorkStateById");
    readback.mockRejectedValueOnce(new SafeLibraryError("NETWORK_ERROR", 0));

    const { result } = renderHook(() => useSaveBookmark(workId), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <LibraryQueryProvider client={client}>{children}</LibraryQueryProvider>
      ),
    });
    await result.current.run();
    await waitFor(() => {
      expect(result.current.state.uncertain).toBe(true);
    });
    expect(save).toHaveBeenCalledTimes(1);
    expect(readback).toHaveBeenCalledTimes(1);

    // The retry only reads, and it dispatches the read again.
    readback.mockResolvedValue({
      workId,
      availability: "available",
      bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
      rating: null,
    });
    await result.current.retry();
    await waitFor(() => {
      expect(readback).toHaveBeenCalledTimes(2);
    });
    expect(save).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(result.current.state.uncertain).toBe(true);
    });

    // The guard is released by the retry, so a new command is permitted now that
    // the current state is established.
    await result.current.run();
    await waitFor(() => {
      expect(save).toHaveBeenCalledTimes(2);
    });
  });

  it("refreshes only the scopes of the Work it changed after a readback", async () => {
    const client = createClient();
    signIn(client, "user-a");
    vi.spyOn(libraryApi, "saveBookmark").mockRejectedValue(
      new Error("network down"),
    );
    vi.spyOn(libraryApi, "getWorkStateById").mockResolvedValue({
      workId,
      availability: "available",
      bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
      rating: null,
    });
    const invalidate = vi.spyOn(client, "invalidateQueries");

    const { result } = renderHook(
      () => useSaveBookmark(workId, { workSlug: "example-work" }),
      {
        wrapper: ({ children }: { children: ReactNode }) => (
          <LibraryQueryProvider client={client}>
            {children}
          </LibraryQueryProvider>
        ),
      },
    );
    await result.current.run();
    await waitFor(() => {
      expect(result.current.state.uncertain).toBe(true);
    });

    const scope = librarySessionScope(client);
    const keys = invalidate.mock.calls.map((call) => call[0]?.queryKey);
    expect(keys).toContainEqual(libraryKeys.workStateById(scope, workId));
    expect(keys).toContainEqual(
      libraryKeys.workStateBySlug(scope, "example-work"),
    );
    expect(keys).not.toContainEqual(libraryKeys.all());
  });
});

describe("library command authority", () => {
  it("joins a running check instead of racing it", async () => {
    const client = createClient();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    vi.spyOn(libraryApi, "saveBookmark").mockRejectedValue(
      new Error("network down"),
    );
    const readback = vi
      .spyOn(libraryApi, "getWorkStateById")
      .mockRejectedValue(new SafeLibraryError("NETWORK_ERROR", 0));

    const { result } = renderHook(() => useSaveBookmark(workId), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <LibraryQueryProvider client={client}>{children}</LibraryQueryProvider>
      ),
    });
    await result.current.run();
    await waitFor(() => {
      expect(result.current.state.uncertain).toBe(true);
    });

    // Two rapid checks join the running one instead of racing it.
    await Promise.all([result.current.retry(), result.current.retry()]);
    expect(readback).toHaveBeenCalledTimes(2);
  });

  it("publishes nothing when the account changed while the command was in flight", async () => {
    const client = createClient();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    let release: (() => void) | undefined;
    vi.spyOn(libraryApi, "saveBookmark").mockImplementation(
      () =>
        new Promise((resolve) => {
          release = () => {
            resolve({
              workId,
              bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
            });
          };
        }),
    );
    const confirmed = vi.fn();

    const { result } = renderHook(
      () => useSaveBookmark(workId, { onConfirmed: confirmed }),
      {
        wrapper: ({ children }: { children: ReactNode }) => (
          <LibraryQueryProvider client={client}>
            {children}
          </LibraryQueryProvider>
        ),
      },
    );
    void result.current.run();
    await waitFor(() => {
      expect(result.current.state.pending).toBe(true);
    });

    // The account changes while the command is in flight, so the answer of that
    // command belongs to a session that does not exist any more.
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-b"));
    release?.();
    await waitFor(() => {
      expect(result.current.state.pending).toBe(false);
    });
    expect(confirmed).not.toHaveBeenCalled();
    expect(result.current.state.outcome).toBe(null);
  });

  it("does not report an unknown outcome for an obsolete command", async () => {
    const client = createClient();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    vi.spyOn(libraryApi, "saveBookmark").mockRejectedValue(
      new Error("network down"),
    );
    let releaseRead: (() => void) | undefined;
    vi.spyOn(libraryApi, "getWorkStateById").mockImplementation(
      () =>
        new Promise((resolve) => {
          releaseRead = () => {
            resolve({
              workId,
              availability: "available",
              bookmark: null,
              rating: null,
            });
          };
        }),
    );
    const uncertain = vi.fn();

    const { result } = renderHook(
      () => useSaveBookmark(workId, { onUncertain: uncertain }),
      {
        wrapper: ({ children }: { children: ReactNode }) => (
          <LibraryQueryProvider client={client}>
            {children}
          </LibraryQueryProvider>
        ),
      },
    );
    void result.current.run();
    await waitFor(() => {
      expect(result.current.state.uncertain).toBe(true);
    });

    // The account changes while the readback is pending. The operation of the former
    // account is retired at once, so the new account sees no outcome and no message.
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-b"));
    await waitFor(() => {
      expect(result.current.state.uncertain).toBe(false);
    });
    expect(result.current.state.outcome).toBe(null);
    expect(result.current.state.message).toBe(null);

    // The obsolete continuation answers nothing into the new scope.
    await act(async () => {
      releaseRead?.();
      await Promise.resolve();
    });
    expect(result.current.state.outcome).toBe(null);
    expect(result.current.state.message).toBe(null);
    expect(uncertain).not.toHaveBeenCalled();
  });
});

describe("library denial authority", () => {
  it("advances the barrier on a repeated denial, so an earlier read cannot reopen the scope", () => {
    const client = createClient();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    const scope = libraryScope("list");
    const older = issueLibraryRead(client, scope);
    const denial = new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409);

    expect(publishLibraryDenial(client, [scope], denial)).toBe(true);
    const newer = issueLibraryRead(client, scope);
    expect(publishLibraryDenial(client, [scope], denial)).toBe(true);

    // A read that was dispatched before the repeated denial stays out of the state.
    expect(acceptLibraryRead(client, scope, {}, older)).toBe(false);
    expect(acceptLibraryRead(client, scope, {}, newer)).toBe(false);
  });

  it("keeps the stronger authority kind when a weaker denial follows", () => {
    const client = createClient();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    const scope = libraryScope("list");

    publishLibraryDenial(
      client,
      [scope],
      new SafeLibraryError("UNAUTHORIZED", 401),
    );
    expect(libraryAccessSnapshot(client, scope).denialKind).toBe("account");

    publishLibraryDenial(
      client,
      [scope],
      new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409),
    );
    expect(libraryAccessSnapshot(client, scope).denialKind).toBe("account");
  });

  it("projects an account denial to the personal consumers of the client", () => {
    const client = createClient();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    const list = libraryScope("list");
    const summary = libraryScope("summary");
    const work = libraryScope("work-state", "example-work");
    const publicRating = libraryScope("public-rating", "example-work");
    issueLibraryRead(client, list);
    issueLibraryRead(client, summary);
    issueLibraryRead(client, work);
    issueLibraryRead(client, publicRating);

    publishLibraryDenial(
      client,
      [list],
      new SafeLibraryError("UNAUTHORIZED", 401),
    );
    expect(libraryAccessSnapshot(client, list).denialKind).toBe("account");
    expect(libraryAccessSnapshot(client, summary).denialKind).toBe("account");
    expect(libraryAccessSnapshot(client, work).denialKind).toBe("account");
    // A public resource belongs to no account.
    expect(libraryAccessSnapshot(client, publicRating).denialKind).toBe(null);
  });

  it("projects a Work denial to the scope by the slug and by the stable identity", () => {
    const client = createClient();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    const byId = libraryScope("work-state", workId);
    const bySlug = libraryScope("work-state", "example-work");
    issueLibraryRead(client, byId);
    issueLibraryRead(client, bySlug);
    rememberLibraryWork(client, bySlug, workId);

    publishLibraryDenial(
      client,
      [byId],
      new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409),
    );
    expect(libraryAccessSnapshot(client, byId).denialKind).toBe("relation");
    expect(libraryAccessSnapshot(client, bySlug).denialKind).toBe("relation");
  });

  it("keeps the denial of one client out of another client", () => {
    const first = createClient();
    const second = createClient();
    first.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    second.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    const scope = libraryScope("list");
    issueLibraryRead(first, scope);
    issueLibraryRead(second, scope);

    publishLibraryDenial(
      first,
      [scope],
      new SafeLibraryError("UNAUTHORIZED", 401),
    );
    expect(libraryAccessSnapshot(first, scope).denialKind).toBe("account");
    expect(libraryAccessSnapshot(second, scope).denialKind).toBe(null);
  });
});

describe("library command access outcomes", () => {
  it.each([
    [401, "account"],
    [404, "public-parent"],
    [409, "relation"],
  ] as const)(
    "publishes the access outcome of a command that answers %i",
    async (statusCode, kind) => {
      const client = createClient();
      signIn(client, "user-a");
      vi.spyOn(libraryApi, "saveBookmark").mockRejectedValue(
        new SafeLibraryError("HTTP_ERROR", statusCode),
      );

      const { result } = renderHook(
        () => useSaveBookmark(workId, { workSlug: "example-work" }),
        {
          wrapper: ({ children }: { children: ReactNode }) => (
            <LibraryQueryProvider client={client}>
              {children}
            </LibraryQueryProvider>
          ),
        },
      );
      await result.current.run();

      await waitFor(() => {
        expect(
          libraryAccessSnapshot(
            client,
            libraryScope("work-state", "example-work"),
          ).denialKind,
        ).toBe(kind);
      });
    },
  );

  it("keeps a rejected CSRF check out of the denials of the scope", async () => {
    const client = createClient();
    signIn(client, "user-a");
    vi.spyOn(libraryApi, "saveBookmark").mockRejectedValue(
      new SafeLibraryError("FORBIDDEN", 403),
    );

    const { result } = renderHook(
      () => useSaveBookmark(workId, { workSlug: "example-work" }),
      {
        wrapper: ({ children }: { children: ReactNode }) => (
          <LibraryQueryProvider client={client}>
            {children}
          </LibraryQueryProvider>
        ),
      },
    );
    await result.current.run();

    await waitFor(() => {
      expect(result.current.state.outcome).toBe("denied");
    });
    expect(
      libraryAccessSnapshot(client, libraryScope("work-state", "example-work"))
        .denied,
    ).toBe(false);
  });
});

describe("library access ownership", () => {
  const scope = libraryScope("work-state", workId);

  it("accepts the newest read for a scope and fences an older one", () => {
    const client = createClient();
    const older = issueLibraryRead(client, scope);
    const newer = issueLibraryRead(client, scope);

    const olderValue = {};
    const newerValue = {};
    expect(acceptLibraryRead(client, scope, newerValue, newer)).toBe(true);
    expect(acceptLibraryRead(client, scope, olderValue, older)).toBe(false);
  });

  it("denies a scope after a denial and keeps later replies out", () => {
    const client = createClient();
    const ticket = issueLibraryRead(client, scope);
    const value = {};

    expect(
      observeLibraryDenial(
        client,
        scope,
        new SafeLibraryError("UNAUTHORIZED", 401),
        ticket,
      ),
    ).toBe(true);
    expect(isLibraryScopeDenied(client, scope)).toBe(true);
    expect(acceptLibraryRead(client, scope, value, ticket)).toBe(false);
  });

  it("keeps a rejected cross-origin or CSRF answer out of the denials", () => {
    const client = createClient();
    const ticket = issueLibraryRead(client, scope);

    // A rejected CSRF check refuses one command; it does not take the authority of
    // the account away, so it never denies the scope.
    expect(
      observeLibraryDenial(
        client,
        scope,
        new SafeLibraryError("FORBIDDEN", 403),
        ticket,
      ),
    ).toBe(false);
    expect(isLibraryScopeDenied(client, scope)).toBe(false);
  });

  it("denies a scope only with the read that produced it", () => {
    const client = createClient();
    const older = issueLibraryRead(client, scope);
    const newer = issueLibraryRead(client, scope);

    // A denial of an older read is out of the current state: the newer read of the
    // same scope is the one that answers for the scope now.
    expect(
      observeLibraryDenial(
        client,
        scope,
        new SafeLibraryError("UNAUTHORIZED", 401),
        older,
      ),
    ).toBe(false);
    expect(isLibraryScopeDenied(client, scope)).toBe(false);
    expect(
      observeLibraryDenial(
        client,
        scope,
        new SafeLibraryError("UNAUTHORIZED", 401),
        newer,
      ),
    ).toBe(true);
    expect(isLibraryScopeDenied(client, scope)).toBe(true);
  });

  it("advances the barrier for every newer denial", () => {
    const client = createClient();
    const first = issueLibraryRead(client, scope);
    expect(
      observeLibraryDenial(
        client,
        scope,
        new SafeLibraryError("UNAUTHORIZED", 401),
        first,
      ),
    ).toBe(true);
    const second = issueLibraryRead(client, scope);
    expect(
      observeLibraryDenial(
        client,
        scope,
        new SafeLibraryError("NOT_FOUND", 404),
        second,
      ),
    ).toBe(true);
    // The account denial is the stronger authority, so the later denial of the public
    // parent does not weaken it. The read that was dispatched before the second
    // denial stays fenced.
    expect(libraryAccessSnapshot(client, scope).denialKind).toBe("account");
    expect(acceptLibraryRead(client, scope, {}, second)).toBe(false);
  });

  it("fences a reply and clears a denial when the real session changes", () => {
    const client = createClient();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    const ticket = issueLibraryRead(client, scope);
    const value = {};

    expect(
      observeLibraryDenial(
        client,
        scope,
        new SafeLibraryError("UNAUTHORIZED", 401),
        ticket,
      ),
    ).toBe(true);
    expect(isLibraryScopeDenied(client, scope)).toBe(true);

    // A different account is a real session change: the denial of the previous
    // session does not survive it and its reply can no longer be accepted.
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-b"));
    expect(isLibraryScopeDenied(client, scope)).toBe(false);
    expect(acceptLibraryRead(client, scope, value, ticket)).toBe(false);
  });

  it("fences a reply of the previous session after a logout", () => {
    const client = createClient();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    const ticket = issueLibraryRead(client, scope);
    const value = {};

    expect(acceptLibraryRead(client, scope, value, ticket)).toBe(true);

    // A logout ends the session, so the reply of the previous session is stale.
    client.clear();
    const afterLogout = issueLibraryRead(client, scope);
    expect(afterLogout.sessionScope).not.toBe(ticket.sessionScope);
    expect(acceptLibraryRead(client, scope, value, ticket)).toBe(false);
  });

  it("recovers a denied scope only with a newer matching eligible read", () => {
    const client = createClient();
    signIn(client, "user-a");
    const deniedScope = libraryScope("work-state", workId);
    const deniedTicket = issueLibraryRead(client, deniedScope);
    expect(
      observeLibraryDenial(
        client,
        deniedScope,
        new SafeLibraryError("UNAUTHORIZED", 401),
        deniedTicket,
      ),
    ).toBe(true);
    expect(isLibraryScopeDenied(client, deniedScope)).toBe(true);

    // A read that was issued before the denial stays out of the current state.
    expect(acceptLibraryRead(client, deniedScope, {}, deniedTicket)).toBe(
      false,
    );

    // Only a newer eligible read of the same scope recovers it, even with
    // identical data. The acceptance alone never recovers it.
    const recoveryTicket = issueLibraryRead(client, deniedScope);
    const recovered = eligibleWorkState();
    expect(
      acceptLibraryRead(client, deniedScope, recovered, recoveryTicket),
    ).toBe(true);
    expect(isLibraryScopeDenied(client, deniedScope)).toBe(true);
    expect(
      recoverLibraryScope(client, deniedScope, recovered, recoveryTicket),
    ).toBe(true);
    expect(isLibraryScopeDenied(client, deniedScope)).toBe(false);
  });

  it("keeps a denied scope closed when the newer read reports an unavailable Work", () => {
    const client = createClient();
    signIn(client, "user-a");
    const deniedScope = libraryScope("work-state", workId);
    const deniedTicket = issueLibraryRead(client, deniedScope);
    expect(
      observeLibraryDenial(
        client,
        deniedScope,
        new SafeLibraryError("UNAUTHORIZED", 401),
        deniedTicket,
      ),
    ).toBe(true);

    // An unavailable Work is a true fact that stays visible, and it never reopens a
    // denied scope.
    const recoveryTicket = issueLibraryRead(client, deniedScope);
    const unavailable = unavailableWorkState();
    expect(
      acceptLibraryRead(client, deniedScope, unavailable, recoveryTicket),
    ).toBe(true);
    expect(
      recoverLibraryScope(client, deniedScope, unavailable, recoveryTicket),
    ).toBe(false);
    expect(isLibraryScopeDenied(client, deniedScope)).toBe(true);
  });

  it("does not let an unrelated scope recover a denial", () => {
    const client = createClient();
    signIn(client, "user-a");
    const deniedScope = libraryScope("work-state", workId);
    const deniedTicket = issueLibraryRead(client, deniedScope);
    expect(
      observeLibraryDenial(
        client,
        deniedScope,
        new SafeLibraryError("UNAUTHORIZED", 401),
        deniedTicket,
      ),
    ).toBe(true);

    // The list of the same account is another scope, and the account denial reaches
    // it as well. Its own newer read recovers that scope, but it never recovers the
    // scope of the Work.
    const listScope = libraryScope("list");
    const listTicket = issueLibraryRead(client, listScope);
    const list = { items: [], totals: {}, pagination: {} };
    expect(isLibraryScopeDenied(client, listScope)).toBe(true);
    expect(acceptLibraryRead(client, listScope, list, listTicket)).toBe(true);
    expect(recoverLibraryScope(client, listScope, list, listTicket)).toBe(true);
    expect(isLibraryScopeDenied(client, listScope)).toBe(false);
    expect(isLibraryScopeDenied(client, deniedScope)).toBe(true);
  });

  it("notifies subscribers when the scope changes", () => {
    const client = createClient();
    let notifications = 0;
    const unsubscribe = subscribeLibraryAccess(client, scope, () => {
      notifications += 1;
    });

    const first = issueLibraryRead(client, scope);
    observeLibraryDenial(
      client,
      scope,
      new SafeLibraryError("UNAUTHORIZED", 401),
      first,
    );
    expect(notifications).toBeGreaterThan(0);
    unsubscribe();
    const settled = notifications;
    const second = issueLibraryRead(client, scope);
    observeLibraryDenial(
      client,
      scope,
      new SafeLibraryError("UNAUTHORIZED", 401),
      second,
    );
    expect(notifications).toBe(settled);
  });
});

describe("library GET denial routing and alias recovery", () => {
  const provider = (client: QueryClient) =>
    function LibraryProvider({ children }: { children: ReactNode }) {
      return (
        <LibraryQueryProvider client={client}>{children}</LibraryQueryProvider>
      );
    };

  it("publishes an actual failed GET to the scope of that read", async () => {
    const client = createClient();
    signIn(client, "user-a");
    const summary = vi
      .spyOn(libraryApi, "getSummary")
      .mockRejectedValue(new SafeLibraryError("UNAUTHORIZED", 401));

    const { result } = renderHook(
      () => ({
        read: useLibrarySummary(),
        summaryAccess: useLibraryAccess(libraryScope("summary")),
        listAccess: useLibraryAccess(libraryScope("list")),
      }),
      { wrapper: provider(client) },
    );

    await waitFor(() => {
      expect(result.current.read.isError).toBe(true);
    });
    expect(summary).toHaveBeenCalledTimes(1);

    // The failed read reached the one owner of the denial, so the scope of that read
    // is closed for the consumer that observes it, and the account denial reaches
    // every personal scope of the account.
    expect(result.current.summaryAccess.denied).toBe(true);
    expect(result.current.summaryAccess.denialKind).toBe("account");
    expect(result.current.listAccess.denied).toBe(true);
    expect(result.current.listAccess.denialKind).toBe("account");
  });

  it("keeps a consumer that mounts after the denial closed, even on cached data", async () => {
    const client = createClient();
    signIn(client, "user-a");
    const summary = vi.spyOn(libraryApi, "getSummary");

    // The first read succeeds, so the data of the account is in the cache of the
    // client.
    summary.mockResolvedValueOnce(librarySummaryData());
    const first = renderHook(() => useLibrarySummary(), {
      wrapper: provider(client),
    });
    await waitFor(() => {
      expect(first.result.current.data).toBeDefined();
    });
    first.unmount();

    // A later read of the same scope fails with an account denial.
    summary.mockRejectedValue(new SafeLibraryError("UNAUTHORIZED", 401));
    const denied = renderHook(() => useLibrarySummary(), {
      wrapper: provider(client),
    });
    await waitFor(() => {
      expect(denied.result.current.isError).toBe(true);
    });
    denied.unmount();

    // The consumer that mounts after the denial finds the cached data, and the scope
    // is closed from its very first snapshot, so the protected data is not available
    // to it. The scope that never read anything itself inherits that closure as
    // well.
    const later = renderHook(
      () => ({
        read: useLibrarySummary(),
        access: useLibraryAccess(libraryScope("summary")),
        inherited: useLibraryAccess(libraryScope("list")),
      }),
      { wrapper: provider(client) },
    );
    expect(later.result.current.read.data).toBeDefined();
    expect(later.result.current.access.denied).toBe(true);
    expect(later.result.current.access.denialKind).toBe("account");
    expect(later.result.current.inherited.denied).toBe(true);
    expect(later.result.current.inherited.denialKind).toBe("account");
  });

  it("fences the recovery of another scope when a repeated account denial overtakes it", () => {
    const client = createClient();
    signIn(client, "user-a");
    const summaryScope = libraryScope("summary");
    const listScope = libraryScope("list");

    const denied = issueLibraryRead(client, summaryScope);
    observeLibraryDenial(
      client,
      summaryScope,
      new SafeLibraryError("UNAUTHORIZED", 401),
      denied,
    );
    // The account denial reaches the list scope of the same account as well.
    expect(isLibraryScopeDenied(client, listScope)).toBe(true);

    // A newer read of the list is accepted, but a repeated account denial arrives
    // before that read recovers the scope.
    const listTicket = issueLibraryRead(client, listScope);
    const list = { items: [], totals: {}, pagination: {} };
    expect(acceptLibraryRead(client, listScope, list, listTicket)).toBe(true);

    const repeated = issueLibraryRead(client, summaryScope);
    observeLibraryDenial(
      client,
      summaryScope,
      new SafeLibraryError("UNAUTHORIZED", 401),
      repeated,
    );

    // The barrier of the repeated denial overtakes the read, so that read never
    // recovers the list scope.
    expect(recoverLibraryScope(client, listScope, list, listTicket)).toBe(
      false,
    );
    expect(isLibraryScopeDenied(client, listScope)).toBe(true);

    // Only a newer read of that scope recovers it.
    const newer = issueLibraryRead(client, listScope);
    expect(acceptLibraryRead(client, listScope, list, newer)).toBe(true);
    expect(recoverLibraryScope(client, listScope, list, newer)).toBe(true);
    expect(isLibraryScopeDenied(client, listScope)).toBe(false);
  });

  it("recovers both representations of a Work when their read histories have different lengths", () => {
    const client = createClient();
    signIn(client, "user-a");
    const byId = libraryScope("work-state", workId);
    const bySlug = libraryScope("work-state", "example-work");

    // The scope by the stable identity reads three times, the scope by the slug
    // reads once.
    for (let index = 0; index < 3; index += 1) {
      const ticket = issueLibraryRead(client, byId);
      expect(acceptLibraryRead(client, byId, eligibleWorkState(), ticket)).toBe(
        true,
      );
      rememberLibraryWork(client, byId, workId);
    }
    const slugTicket = issueLibraryRead(client, bySlug);
    expect(
      acceptLibraryRead(client, bySlug, eligibleWorkState(), slugTicket),
    ).toBe(true);
    rememberLibraryWork(client, bySlug, workId);

    // The denial of the Work reaches both representations of it.
    expect(
      publishLibraryDenial(
        client,
        [byId, bySlug],
        new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409),
      ),
    ).toBe(true);
    expect(isLibraryScopeDenied(client, byId)).toBe(true);
    expect(isLibraryScopeDenied(client, bySlug)).toBe(true);

    // A later eligible read of the scope by the slug recovers both of them, even
    // though the two scopes have a different number of reads.
    const recovery = issueLibraryRead(client, bySlug);
    expect(
      acceptLibraryRead(client, bySlug, eligibleWorkState(), recovery),
    ).toBe(true);
    expect(
      recoverLibraryScope(client, bySlug, eligibleWorkState(), recovery),
    ).toBe(true);
    expect(isLibraryScopeDenied(client, byId)).toBe(false);
    expect(isLibraryScopeDenied(client, bySlug)).toBe(false);
  });

  it("recovers the other representation of a Work in both directions", () => {
    const client = createClient();
    signIn(client, "user-a");
    const byId = libraryScope("work-state", workId);
    const bySlug = libraryScope("work-state", "example-work");

    // The answer of the server names the Work, so the two representations of it
    // belong together.
    const idTicket = issueLibraryRead(client, byId);
    expect(acceptLibraryRead(client, byId, eligibleWorkState(), idTicket)).toBe(
      true,
    );
    rememberLibraryWork(client, byId, workId);
    const slugTicket = issueLibraryRead(client, bySlug);
    expect(
      acceptLibraryRead(client, bySlug, eligibleWorkState(), slugTicket),
    ).toBe(true);
    rememberLibraryWork(client, bySlug, workId);

    expect(
      publishLibraryDenial(
        client,
        [byId, bySlug],
        new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409),
      ),
    ).toBe(true);

    // A later eligible read of the scope by the stable identity recovers the scope
    // by the slug.
    const byIdRecovery = issueLibraryRead(client, byId);
    expect(
      acceptLibraryRead(client, byId, eligibleWorkState(), byIdRecovery),
    ).toBe(true);
    expect(
      recoverLibraryScope(client, byId, eligibleWorkState(), byIdRecovery),
    ).toBe(true);
    expect(isLibraryScopeDenied(client, bySlug)).toBe(false);

    // And a later eligible read of the scope by the slug recovers the scope by the
    // stable identity.
    expect(
      publishLibraryDenial(
        client,
        [byId, bySlug],
        new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409),
      ),
    ).toBe(true);
    expect(isLibraryScopeDenied(client, byId)).toBe(true);
    expect(isLibraryScopeDenied(client, bySlug)).toBe(true);

    const bySlugRecovery = issueLibraryRead(client, bySlug);
    expect(
      acceptLibraryRead(client, bySlug, eligibleWorkState(), bySlugRecovery),
    ).toBe(true);
    expect(
      recoverLibraryScope(client, bySlug, eligibleWorkState(), bySlugRecovery),
    ).toBe(true);
    expect(isLibraryScopeDenied(client, byId)).toBe(false);
  });

  it("keeps an unrelated Work, a public resource and another client unaffected", () => {
    const client = createClient();
    const other = createClient();
    signIn(client, "user-a");
    signIn(other, "user-b");

    const work = libraryScope("work-state", workId);
    const otherWork = libraryScope(
      "work-state",
      "22222222-2222-4222-8222-222222222222",
    );
    const publicRating = libraryScope("public-rating", "example-work");

    // A denial of the relation of one Work is a fact about that Work alone.
    expect(
      publishLibraryDenial(
        client,
        [work],
        new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409),
      ),
    ).toBe(true);
    expect(isLibraryScopeDenied(client, work)).toBe(true);
    expect(isLibraryScopeDenied(client, otherWork)).toBe(false);
    expect(isLibraryScopeDenied(client, publicRating)).toBe(false);
    expect(isLibraryScopeDenied(other, work)).toBe(false);

    // A rejected cross-origin request is not a denial of the account.
    const summaryScope = libraryScope("summary");
    const rejected = issueLibraryRead(client, summaryScope);
    expect(
      observeLibraryDenial(
        client,
        summaryScope,
        new SafeLibraryError("FORBIDDEN", 403),
        rejected,
      ),
    ).toBe(false);
    expect(isLibraryScopeDenied(client, summaryScope)).toBe(false);
  });

  it("keeps a read that was dispatched before a newer denial fenced", async () => {
    const client = createClient();
    signIn(client, "user-a");
    const releases: ((value: PersonalWorkState) => void)[] = [];
    const bySlug = vi
      .spyOn(libraryApi, "getWorkStateBySlug")
      .mockImplementation(
        () =>
          new Promise<PersonalWorkState>((resolve) => {
            releases.push(resolve);
          }),
      );

    const { result } = renderHook(
      () => useWorkLibraryStateBySlug("example-work"),
      {
        wrapper: provider(client),
      },
    );
    await waitFor(() => {
      expect(bySlug).toHaveBeenCalledTimes(1);
    });

    // The request is in flight, and the account denial arrives before it answers.
    const denied = issueLibraryRead(client, libraryScope("summary"));
    observeLibraryDenial(
      client,
      libraryScope("summary"),
      new SafeLibraryError("UNAUTHORIZED", 401),
      denied,
    );

    // The answer of the read that was dispatched before the denial does not become
    // the state of the scope, and the scope stays closed.
    releases[0]?.(eligibleWorkState());
    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });
    expect(result.current.data).toBeUndefined();
    expect(
      isLibraryScopeDenied(client, libraryScope("work-state", "example-work")),
    ).toBe(true);
  });
});

describe("library command ownership across sessions", () => {
  const wrapper = (client: QueryClient) =>
    function LibraryProvider({ children }: { children: ReactNode }) {
      return (
        <LibraryQueryProvider client={client}>{children}</LibraryQueryProvider>
      );
    };

  it("removes the message of the former account when the account changes", async () => {
    const client = createClient();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    vi.spyOn(libraryApi, "saveBookmark").mockRejectedValue(
      new SafeLibraryError("HTTP_ERROR", 400),
    );

    const { result } = renderHook(() => useSaveBookmark(workId), {
      wrapper: wrapper(client),
    });

    await result.current.run();
    await waitFor(() => {
      expect(result.current.state.message).not.toBeNull();
    });

    // The operation of the former account is retired, so the new account sees no
    // outcome and no message of the former one.
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-b"));
    await waitFor(() => {
      expect(result.current.state.message).toBe(null);
    });
    expect(result.current.state.outcome).toBe(null);
    expect(result.current.state.pending).toBe(false);
  });

  it("removes the message of the former account when the same account signs in again", async () => {
    const client = createClient();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    vi.spyOn(libraryApi, "saveBookmark").mockRejectedValue(
      new SafeLibraryError("HTTP_ERROR", 400),
    );

    const { result } = renderHook(() => useSaveBookmark(workId), {
      wrapper: wrapper(client),
    });

    await result.current.run();
    await waitFor(() => {
      expect(result.current.state.message).not.toBeNull();
    });

    // The account signs out and signs in again. The sign-out retires the operation
    // of the former session, and the sign-in of the same account starts a new scope
    // that carries no outcome of it.
    client.setQueryData(AUTH_SESSION_QUERY_KEY, null);
    await waitFor(() => {
      expect(result.current.state.message).toBe(null);
    });
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    await waitFor(() => {
      expect(result.current.state.message).toBe(null);
    });
    expect(result.current.state.outcome).toBe(null);
  });

  it("retires the outcome of the former account before a remount of the view", async () => {
    const client = createClient();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    vi.spyOn(libraryApi, "saveBookmark").mockRejectedValue(
      new SafeLibraryError("HTTP_ERROR", 400),
    );

    const first = renderHook(() => useSaveBookmark(workId), {
      wrapper: wrapper(client),
    });

    await first.result.current.run();
    await waitFor(() => {
      expect(first.result.current.state.message).not.toBeNull();
    });

    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-b"));
    await waitFor(() => {
      expect(first.result.current.state.message).toBe(null);
    });
    first.unmount();

    // The view that mounts after the change finds no outcome of the former account.
    const second = renderHook(() => useSaveBookmark(workId), {
      wrapper: wrapper(client),
    });
    expect(second.result.current.state.outcome).toBe(null);
    expect(second.result.current.state.message).toBe(null);
    expect(second.result.current.state.pending).toBe(false);
  });

  it("starts its own check when the check of a former session is still pending", async () => {
    const client = createClient();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    vi.spyOn(libraryApi, "saveBookmark").mockRejectedValue(
      new Error("network down"),
    );
    const readback = vi
      .spyOn(libraryApi, "getWorkStateById")
      .mockImplementation(() => new Promise<PersonalWorkState>(() => {}));

    const { result } = renderHook(() => useSaveBookmark(workId), {
      wrapper: wrapper(client),
    });

    void result.current.run();
    await waitFor(() => {
      expect(result.current.state.uncertain).toBe(true);
    });
    expect(readback).toHaveBeenCalledTimes(1);

    // The account changes while the check of the former session is still pending.
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-b"));
    await waitFor(() => {
      expect(result.current.state.uncertain).toBe(false);
    });

    // A command of the new account that needs a readback starts its own check
    // instead of joining the retired one.
    void result.current.run();
    await waitFor(() => {
      expect(readback).toHaveBeenCalledTimes(2);
    });
  });

  it("keeps the check of one client out of the check of another client", async () => {
    const client = createClient();
    const other = createClient();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    other.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-b"));
    vi.spyOn(libraryApi, "saveBookmark").mockRejectedValue(
      new Error("network down"),
    );
    const readback = vi
      .spyOn(libraryApi, "getWorkStateById")
      .mockRejectedValue(new SafeLibraryError("NETWORK_ERROR", 0));

    const first = renderHook(() => useSaveBookmark(workId), {
      wrapper: wrapper(client),
    });
    const second = renderHook(() => useSaveBookmark(workId), {
      wrapper: wrapper(other),
    });

    void first.result.current.run();
    void second.result.current.run();
    await waitFor(() => {
      expect(first.result.current.state.uncertain).toBe(true);
      expect(second.result.current.state.uncertain).toBe(true);
    });

    // Each client owns its own check, so the readback of one client is its own
    // request and the outcome of the other client stays untouched.
    expect(readback).toHaveBeenCalledTimes(2);
    expect(first.result.current.state.message).not.toBeNull();
    expect(second.result.current.state.message).not.toBeNull();
  });
});

describe("library command reconciliation inside the owned lifetime", () => {
  const wrapper = (client: QueryClient) =>
    function LibraryProvider({ children }: { children: ReactNode }) {
      return (
        <LibraryQueryProvider client={client}>{children}</LibraryQueryProvider>
      );
    };

  it("holds the guard through the reconciliation of a conflict", async () => {
    const client = createClient();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    const save = vi
      .spyOn(libraryApi, "saveBookmark")
      .mockRejectedValue(new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409));
    const remove = vi.spyOn(libraryApi, "removeBookmark").mockResolvedValue({
      workId,
      bookmark: null,
    });
    // The summary of the account is answered after the conflict, so the
    // reconciliation of the conflict is still running.
    let summaryCalls = 0;
    let releaseSummary: (() => void) | undefined;
    vi.spyOn(libraryApi, "getSummary").mockImplementation(() => {
      summaryCalls += 1;
      if (summaryCalls === 1) return Promise.resolve(librarySummaryData());
      return new Promise((resolve) => {
        releaseSummary = () => {
          resolve(librarySummaryData());
        };
      });
    });
    vi.spyOn(libraryApi, "getWorkStateById").mockResolvedValue(
      eligibleWorkState(),
    );

    const { result } = renderHook(
      () => ({
        summary: useLibrarySummary(),
        save: useSaveBookmark(workId),
        remove: useRemoveBookmark(workId),
      }),
      { wrapper: wrapper(client) },
    );
    await waitFor(() => {
      expect(result.current.summary.data).toBeDefined();
    });

    void result.current.save.run();
    await waitFor(() => {
      expect(result.current.save.state.outcome).toBe("conflict");
    });

    // The reconciliation of the conflict is still running, so the guard is held and
    // no competing write is dispatched.
    expect(result.current.save.state.pending).toBe(true);
    void result.current.remove.run();
    expect(remove).not.toHaveBeenCalled();

    // The reconciliation answers, and the guard is released for the next action.
    await act(async () => {
      releaseSummary?.();
      await Promise.resolve();
    });
    await waitFor(() => {
      expect(result.current.save.state.pending).toBe(false);
    });
    expect(save).toHaveBeenCalledTimes(1);
    expect(remove).not.toHaveBeenCalled();
  });

  it("publishes no cache effect and no callback when the session changed before the acknowledgement", async () => {
    const client = createClient();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    let releaseSave: (() => void) | undefined;
    vi.spyOn(libraryApi, "saveBookmark").mockImplementation(
      () =>
        new Promise((resolve) => {
          releaseSave = () => {
            resolve({
              workId,
              bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
            });
          };
        }),
    );
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const confirmed = vi.fn();

    const { result } = renderHook(
      () => useSaveBookmark(workId, { onConfirmed: confirmed }),
      { wrapper: wrapper(client) },
    );

    void result.current.run();
    await waitFor(() => {
      expect(result.current.state.pending).toBe(true);
    });

    // The account changes while the command is in flight, and the answer of that
    // command belongs to a session that does not exist any more.
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-b"));
    await act(async () => {
      releaseSave?.();
      await Promise.resolve();
    });

    // The obsolete command refreshes no scope of the current account and calls back
    // into nothing.
    expect(invalidate).not.toHaveBeenCalled();
    expect(confirmed).not.toHaveBeenCalled();
    expect(result.current.state.outcome).toBe(null);
  });

  it("keeps a known acknowledgement when the refresh of the affected scopes fails", async () => {
    const client = createClient();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    vi.spyOn(libraryApi, "saveBookmark").mockResolvedValue({
      workId,
      bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
    });
    vi.spyOn(libraryApi, "getSummary").mockRejectedValue(
      new SafeLibraryError("NETWORK_ERROR", 0),
    );
    vi.spyOn(libraryApi, "getWorkStateById").mockRejectedValue(
      new SafeLibraryError("NETWORK_ERROR", 0),
    );

    const { result } = renderHook(
      () => ({
        summary: useLibrarySummary(),
        save: useSaveBookmark(workId),
      }),
      { wrapper: wrapper(client) },
    );

    await result.current.save.run();

    // The write was acknowledged by the server, so the outcome stays confirmed even
    // though the refresh of the affected scopes failed.
    await waitFor(() => {
      expect(result.current.save.state.outcome).toBe("confirmed");
    });
    expect(result.current.save.state.pending).toBe(false);
    expect(result.current.save.state.message).toBe(null);
  });
});

describe("library command recovery inside the owning operation", () => {
  const wrapper = (client: QueryClient) =>
    function LibraryProvider({ children }: { children: ReactNode }) {
      return (
        <LibraryQueryProvider client={client}>{children}</LibraryQueryProvider>
      );
    };

  it("reconciles the domains of the owner even when another hook offers the recovery", async () => {
    const client = createClient();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    vi.spyOn(libraryApi, "setRating").mockRejectedValue(
      new Error("network down"),
    );
    // The first readback of the stable identity fails, so the outcome stays unknown
    // and the recovery is offered.
    let readbackCalls = 0;
    vi.spyOn(libraryApi, "getWorkStateById").mockImplementation(() => {
      readbackCalls += 1;
      if (readbackCalls === 1) {
        return Promise.reject(new SafeLibraryError("NETWORK_ERROR", 0));
      }
      return Promise.resolve({
        workId,
        availability: "available",
        bookmark: null,
        rating: { score: 4 },
      });
    });
    const invalidate = vi.spyOn(client, "invalidateQueries");

    const { result } = renderHook(
      () => ({
        save: useSaveBookmark(workId, { workSlug: "example-work" }),
        rate: useSetRating(workId, { workSlug: "example-work" }),
      }),
      { wrapper: wrapper(client) },
    );

    // The rating of the Work is lost, so the rating owns the outcome.
    await result.current.rate.run(4);
    await waitFor(() => {
      expect(result.current.rate.state.uncertain).toBe(true);
    });
    expect(result.current.rate.state.change).toBe("rating");
    invalidate.mockClear();

    // The recovery reconciles the domains of the rating and not the domains of the
    // hook that offers it.
    await result.current.save.retry();
    const scope = librarySessionScope(client);
    const keys = invalidate.mock.calls.map((call) => call[0]?.queryKey);
    expect(keys).toContainEqual(
      libraryKeys.publicRatingSummary("example-work"),
    );
    expect(keys).not.toContainEqual(libraryKeys.listDomain(scope));
  });

  it("reconciles the domains of a bookmark when the bookmark owns the outcome", async () => {
    const client = createClient();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    vi.spyOn(libraryApi, "saveBookmark").mockRejectedValue(
      new Error("network down"),
    );
    // The first readback of the stable identity fails, so the outcome stays unknown
    // and the recovery is offered.
    let readbackCalls = 0;
    vi.spyOn(libraryApi, "getWorkStateById").mockImplementation(() => {
      readbackCalls += 1;
      if (readbackCalls === 1) {
        return Promise.reject(new SafeLibraryError("NETWORK_ERROR", 0));
      }
      return Promise.resolve({
        workId,
        availability: "available",
        bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
        rating: null,
      });
    });
    const invalidate = vi.spyOn(client, "invalidateQueries");

    const { result } = renderHook(
      () => ({
        save: useSaveBookmark(workId, { workSlug: "example-work" }),
        rate: useSetRating(workId, { workSlug: "example-work" }),
      }),
      { wrapper: wrapper(client) },
    );

    await result.current.save.run();
    await waitFor(() => {
      expect(result.current.save.state.uncertain).toBe(true);
    });
    expect(result.current.save.state.change).toBe("bookmark");
    invalidate.mockClear();

    // The recovery reconciles the domains of the bookmark and not the domains of the
    // hook that offers it.
    await result.current.rate.retry();
    const scope = librarySessionScope(client);
    const keys = invalidate.mock.calls.map((call) => call[0]?.queryKey);
    expect(keys).toContainEqual(libraryKeys.listDomain(scope));
    expect(keys).not.toContainEqual(
      libraryKeys.publicRatingSummary("example-work"),
    );
  });
});

describe("library command authority across a session change", () => {
  const wrapper = (client: QueryClient) =>
    function LibraryProvider({ children }: { children: ReactNode }) {
      return (
        <LibraryQueryProvider client={client}>{children}</LibraryQueryProvider>
      );
    };

  const deferredFailure = (error: Error) => {
    let release: (() => void) | undefined;
    const promise = new Promise<never>((_resolve, reject) => {
      release = () => {
        reject(error);
      };
    });
    return { promise, release: () => release?.() };
  };

  const deferredAnswer = () => {
    let release: (() => void) | undefined;
    const promise = new Promise<never>((_resolve) => {
      release = () => {
        _resolve(undefined as never);
      };
    });
    return { promise, release: () => release?.() };
  };

  it("does not let a late denial of a former session deny the current account", async () => {
    const client = createClient();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    const late = deferredFailure(new SafeLibraryError("UNAUTHORIZED", 401));
    const save = vi
      .spyOn(libraryApi, "saveBookmark")
      .mockImplementationOnce(() => late.promise);
    const confirmed = vi.fn();

    const { result } = renderHook(
      () => useSaveBookmark(workId, { onConfirmed: confirmed }),
      { wrapper: wrapper(client) },
    );
    void result.current.run();
    await waitFor(() => {
      expect(result.current.state.pending).toBe(true);
    });

    // Another account holds the session now and starts its own command, which stays
    // in flight while the obsolete answer arrives.
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-b"));
    const current = deferredAnswer();
    vi.spyOn(libraryApi, "saveBookmark").mockImplementationOnce(
      () => current.promise,
    );
    void result.current.run();
    await waitFor(() => {
      expect(result.current.state.pending).toBe(true);
    });

    // The late answer of the former account is denied for that account.
    await act(async () => {
      late.release();
      await Promise.resolve();
    });

    // The scopes of the current account stay open and the current command of that
    // account is not released by the obsolete answer.
    expect(isLibraryScopeDenied(client, libraryScope("list"))).toBe(false);
    expect(isLibraryScopeDenied(client, libraryScope("summary"))).toBe(false);
    expect(
      isLibraryScopeDenied(client, libraryScope("work-state", workId)),
    ).toBe(false);
    expect(confirmed).not.toHaveBeenCalled();
    expect(result.current.state.pending).toBe(true);
    // The write of the former session is never replayed.
    expect(save).toHaveBeenCalledTimes(2);
  });

  it("does not let a late conflict of a former session reconcile the current account", async () => {
    const client = createClient();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    const late = deferredFailure(
      new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409),
    );
    vi.spyOn(libraryApi, "saveBookmark").mockImplementationOnce(
      () => late.promise,
    );
    const invalidate = vi.spyOn(client, "invalidateQueries");

    const { result } = renderHook(() => useSaveBookmark(workId), {
      wrapper: wrapper(client),
    });
    void result.current.run();
    await waitFor(() => {
      expect(result.current.state.pending).toBe(true);
    });

    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-b"));
    await waitFor(() => {
      expect(librarySessionScope(client)).toContain("user-b");
    });

    await act(async () => {
      late.release();
      await Promise.resolve();
    });

    // The obsolete conflict neither denies the scopes of the current account nor
    // refreshes them.
    expect(
      isLibraryScopeDenied(client, libraryScope("work-state", workId)),
    ).toBe(false);
    expect(invalidate).not.toHaveBeenCalled();
  });

  it("does not let a late failure of the same account after a new sign-in deny it", async () => {
    const client = createClient();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    const late = deferredFailure(new SafeLibraryError("UNAUTHORIZED", 401));
    vi.spyOn(libraryApi, "saveBookmark").mockImplementationOnce(
      () => late.promise,
    );

    const { result } = renderHook(() => useSaveBookmark(workId), {
      wrapper: wrapper(client),
    });
    void result.current.run();
    await waitFor(() => {
      expect(result.current.state.pending).toBe(true);
    });

    // The same account signs out and signs in again.
    client.setQueryData(AUTH_SESSION_QUERY_KEY, null);
    await waitFor(() => {
      expect(librarySessionScope(client)).toContain("anonymous");
    });
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    await waitFor(() => {
      expect(librarySessionScope(client)).toContain("user-a");
    });

    await act(async () => {
      late.release();
      await Promise.resolve();
    });

    expect(isLibraryScopeDenied(client, libraryScope("list"))).toBe(false);
    expect(isLibraryScopeDenied(client, libraryScope("summary"))).toBe(false);
    expect(
      isLibraryScopeDenied(client, libraryScope("work-state", workId)),
    ).toBe(false);
  });

  it("stops the reconciliation when the authority changes at the cancellation boundary", async () => {
    const client = createClient();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    vi.spyOn(libraryApi, "saveBookmark").mockResolvedValue({
      workId,
      bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
    });
    const invalidate = vi.spyOn(client, "invalidateQueries");
    // The session changes exactly while the affected reads are retired.
    const cancel = client.cancelQueries.bind(client);
    vi.spyOn(client, "cancelQueries").mockImplementation(async (...args) => {
      client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-b"));
      return cancel(...args);
    });

    const { result } = renderHook(() => useSaveBookmark(workId), {
      wrapper: wrapper(client),
    });
    await result.current.run();

    // The obsolete operation refreshes no scope of the current account.
    expect(invalidate).not.toHaveBeenCalled();
    expect(
      isLibraryScopeDenied(client, libraryScope("work-state", workId)),
    ).toBe(false);
    expect(result.current.state.outcome).toBe(null);
  });
});

describe("library conflict recovery inside the owned lifetime", () => {
  const wrapper = (client: QueryClient) =>
    function LibraryProvider({ children }: { children: ReactNode }) {
      return (
        <LibraryQueryProvider client={client}>{children}</LibraryQueryProvider>
      );
    };

  it("keeps a conflict closed when its reconciliation read fails and offers a read retry", async () => {
    const client = createClient();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    const removal = vi
      .spyOn(libraryApi, "removeBookmark")
      .mockRejectedValue(new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409));
    // The authoritative read of the stable identity fails, so the current state of
    // the relation is not established.
    const readback = vi
      .spyOn(libraryApi, "getWorkStateById")
      .mockRejectedValue(new SafeLibraryError("NETWORK_ERROR", 0));

    const { result } = renderHook(() => useRemoveBookmark(workId), {
      wrapper: wrapper(client),
    });

    await result.current.run();

    // The conflict stays a conflict, the guard is released so the view never waits
    // for an answer that never comes, and the caller can read the state again.
    await waitFor(() => {
      expect(result.current.state.pending).toBe(false);
    });
    expect(result.current.state.outcome).toBe("conflict");
    expect(result.current.state.recovery).toBe(true);
    expect(
      isLibraryScopeDenied(client, libraryScope("work-state", workId)),
    ).toBe(true);
    expect(removal).toHaveBeenCalledTimes(1);
    expect(readback).toHaveBeenCalledTimes(1);
  });

  it("releases the gate with a successful explicit recovery and never replays the write", async () => {
    const client = createClient();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    const removal = vi
      .spyOn(libraryApi, "removeBookmark")
      .mockRejectedValue(new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409));
    let readbackCalls = 0;
    vi.spyOn(libraryApi, "getWorkStateById").mockImplementation(() => {
      readbackCalls += 1;
      if (readbackCalls === 1) {
        return Promise.reject(new SafeLibraryError("NETWORK_ERROR", 0));
      }
      return Promise.resolve({
        workId,
        availability: "available",
        bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
        rating: null,
      });
    });

    const { result } = renderHook(() => useRemoveBookmark(workId), {
      wrapper: wrapper(client),
    });

    await result.current.run();
    await waitFor(() => {
      expect(result.current.state.recovery).toBe(true);
    });
    expect(
      isLibraryScopeDenied(client, libraryScope("work-state", workId)),
    ).toBe(true);

    // The deliberate read-only retry establishes the current state and releases the
    // gate. The failed write is never replayed.
    await result.current.retry();
    await waitFor(() => {
      expect(
        isLibraryScopeDenied(client, libraryScope("work-state", workId)),
      ).toBe(false);
    });
    expect(removal).toHaveBeenCalledTimes(1);
    expect(readbackCalls).toBe(2);
  });

  it("holds the conflict while its authoritative read is pending and keeps the gate over a remount", async () => {
    const client = createClient();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    vi.spyOn(libraryApi, "removeBookmark").mockRejectedValue(
      new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409),
    );
    // The authoritative read never answers.
    vi.spyOn(libraryApi, "getWorkStateById").mockImplementation(
      () => new Promise<never>(() => {}),
    );

    const first = renderHook(() => useRemoveBookmark(workId), {
      wrapper: wrapper(client),
    });

    void first.result.current.run();
    await waitFor(() => {
      expect(first.result.current.state.outcome).toBe("conflict");
    });
    // The read is pending, so the guard is held and the view waits for it.
    expect(first.result.current.state.pending).toBe(true);
    expect(
      isLibraryScopeDenied(client, libraryScope("work-state", workId)),
    ).toBe(true);
    first.unmount();

    // The gate of the Work and the pending operation survive the remount of the
    // view, because the guard belongs to the client and not to the view.
    const second = renderHook(() => useRemoveBookmark(workId), {
      wrapper: wrapper(client),
    });
    expect(
      isLibraryScopeDenied(client, libraryScope("work-state", workId)),
    ).toBe(true);
    expect(second.result.current.state.pending).toBe(true);
    expect(second.result.current.state.outcome).toBe("conflict");
  });
});

describe("library reconciliation completion of the observed views", () => {
  const wrapper = (client: QueryClient) =>
    function LibraryProvider({ children }: { children: ReactNode }) {
      return (
        <LibraryQueryProvider client={client}>{children}</LibraryQueryProvider>
      );
    };

  it("releases the conflict when every observed view of the affected domains answered", async () => {
    const client = createClient();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    const removal = vi
      .spyOn(libraryApi, "removeBookmark")
      .mockRejectedValueOnce(
        new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409),
      )
      .mockResolvedValue({ workId, bookmark: null });
    // The owned readback of the stable identity answers with the current relation.
    const readback = vi
      .spyOn(libraryApi, "getWorkStateById")
      .mockResolvedValue(eligibleWorkState());
    // The list of the account answers again after the conflict.
    const list = vi
      .spyOn(libraryApi, "listBookmarks")
      .mockResolvedValue(libraryListData("Work of the account"));

    // The list is observed with a real selection, so its key carries the selection
    // of the view and not only the domain of the personal list.
    const selection = librarySelection({ page: 2, q: "example" });
    const { result } = renderHook(
      () => ({
        list: useLibraryList(selection),
        remove: useRemoveBookmark(workId, { workSlug: "example-work" }),
      }),
      { wrapper: wrapper(client) },
    );
    await waitFor(() => {
      expect(result.current.list.data).toBeDefined();
    });

    await result.current.remove.run();

    // The relation is current and every observed view answered, so the conflict is
    // settled and no second check is needed.
    await waitFor(() => {
      expect(result.current.remove.state.pending).toBe(false);
    });
    expect(result.current.remove.state.outcome).toBe("conflict");
    expect(result.current.remove.state.recovery).toBe(false);
    expect(
      isLibraryScopeDenied(client, libraryScope("work-state", workId)),
    ).toBe(false);
    expect(readback).toHaveBeenCalledTimes(1);
    // The observed list is read again with the same selection.
    expect(list).toHaveBeenCalledTimes(2);
    expect(list.mock.calls[1]?.[0]).toEqual(selection);
    expect(result.current.list.data).toBeDefined();

    // The next removal is dispatched, because the current state is known.
    await result.current.remove.run();
    await waitFor(() => {
      expect(result.current.remove.state.outcome).toBe("confirmed");
    });
    expect(removal).toHaveBeenCalledTimes(2);
  });

  it("keeps the conflict closed when an observed view failed to answer", async () => {
    const client = createClient();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    const removal = vi
      .spyOn(libraryApi, "removeBookmark")
      .mockRejectedValue(new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409));
    // The owned readback of the stable identity answers with the current relation.
    vi.spyOn(libraryApi, "getWorkStateById").mockResolvedValue(
      eligibleWorkState(),
    );
    // The list of the account fails after the conflict, so the observed view is not
    // current.
    let listCalls = 0;
    vi.spyOn(libraryApi, "listBookmarks").mockImplementation(() => {
      listCalls += 1;
      if (listCalls === 1) {
        return Promise.resolve(libraryListData("Work of the account"));
      }
      return Promise.reject(new SafeLibraryError("NETWORK_ERROR", 0));
    });

    const { result } = renderHook(
      () => ({
        list: useLibraryList(librarySelection()),
        remove: useRemoveBookmark(workId, { workSlug: "example-work" }),
      }),
      { wrapper: wrapper(client) },
    );
    await waitFor(() => {
      expect(result.current.list.data).toBeDefined();
    });

    await result.current.remove.run();

    // The observed view did not answer, so the conflict stays closed and the caller
    // can read the state again explicitly.
    await waitFor(() => {
      expect(result.current.remove.state.recovery).toBe(true);
    });
    expect(result.current.remove.state.outcome).toBe("conflict");
    expect(result.current.remove.state.pending).toBe(false);

    // A contrary write waits for the current state.
    await result.current.remove.run();
    expect(removal).toHaveBeenCalledTimes(1);
  });

  it("keeps the conflict closed while an observed view is paused", async () => {
    const client = createClient();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    const removal = vi
      .spyOn(libraryApi, "removeBookmark")
      .mockRejectedValue(new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409));
    // The owned readback answers, and the account loses its connection before the
    // refresh of the observed list.
    vi.spyOn(libraryApi, "getWorkStateById").mockImplementation(() => {
      onlineManager.setOnline(false);
      return Promise.resolve(eligibleWorkState());
    });
    vi.spyOn(libraryApi, "listBookmarks").mockResolvedValue(
      libraryListData("Work of the account"),
    );

    try {
      const { result } = renderHook(
        () => ({
          list: useLibraryList(librarySelection()),
          remove: useRemoveBookmark(workId, { workSlug: "example-work" }),
        }),
        { wrapper: wrapper(client) },
      );
      await waitFor(() => {
        expect(result.current.list.data).toBeDefined();
      });

      await result.current.remove.run();

      // The observed view cannot answer while the account is offline, so the
      // conflict stays closed and the caller can read the state again explicitly.
      await waitFor(() => {
        expect(result.current.remove.state.recovery).toBe(true);
      });
      expect(result.current.remove.state.outcome).toBe("conflict");
      expect(result.current.remove.state.pending).toBe(false);

      // A contrary write waits for the current state.
      await result.current.remove.run();
      expect(removal).toHaveBeenCalledTimes(1);
    } finally {
      onlineManager.setOnline(true);
    }
  });

  it("does not hold the conflict closed for an absent or inactive view", async () => {
    // The cache of this client keeps an unobserved query, so the summary of the
    // account stays in the cache after the view that read it is gone.
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 60_000 } },
    });
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    const removal = vi
      .spyOn(libraryApi, "removeBookmark")
      .mockRejectedValueOnce(
        new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409),
      )
      .mockResolvedValue({ workId, bookmark: null });
    vi.spyOn(libraryApi, "getWorkStateById").mockResolvedValue(
      eligibleWorkState(),
    );
    vi.spyOn(libraryApi, "listBookmarks").mockResolvedValue(
      libraryListData("Work of the account"),
    );

    const { result } = renderHook(
      () => useRemoveBookmark(workId, { workSlug: "example-work" }),
      { wrapper: wrapper(client) },
    );

    // The summary of the account was read before and is not observed any more, so
    // its cache is invalidated by the refresh and it never holds the conflict.
    const scope = librarySessionScope(client);
    client.setQueryData(libraryKeys.summary(scope), librarySummaryData());

    await result.current.run();

    await waitFor(() => {
      expect(result.current.state.pending).toBe(false);
    });
    expect(result.current.state.outcome).toBe("conflict");
    expect(result.current.state.recovery).toBe(false);
    expect(
      client.getQueryState(libraryKeys.summary(scope))?.isInvalidated,
    ).toBe(true);
    expect(removal).toHaveBeenCalledTimes(1);
  });

  it("does not hold the private relation on an independent public read", async () => {
    const client = createClient();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    const rating = vi
      .spyOn(libraryApi, "setRating")
      .mockRejectedValue(new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409));
    // The owned readback of the stable identity answers with the current relation.
    vi.spyOn(libraryApi, "getWorkStateById").mockResolvedValue({
      workId,
      availability: "available",
      bookmark: null,
      rating: { score: 4 },
    });
    // The public aggregate of the Work fails, so the public view keeps its own
    // failure.
    const publicSummary = vi
      .spyOn(libraryApi, "getPublicRatingSummary")
      .mockRejectedValue(new SafeLibraryError("NETWORK_ERROR", 0));

    const { result } = renderHook(
      () => ({
        aggregate: usePublicRatingSummary("example-work"),
        rate: useSetRating(workId, { workSlug: "example-work" }),
      }),
      { wrapper: wrapper(client) },
    );

    await result.current.rate.run(4);

    // The relation of the account is current, so the independent public read never
    // holds it.
    await waitFor(() => {
      expect(result.current.rate.state.pending).toBe(false);
    });
    expect(result.current.rate.state.outcome).toBe("conflict");
    expect(result.current.rate.state.recovery).toBe(false);
    expect(result.current.aggregate.isError).toBe(true);
    expect(publicSummary).toHaveBeenCalled();
    expect(rating).toHaveBeenCalledTimes(1);
  });

  it("keeps another client, another Work and the selection of the view untouched", async () => {
    const client = createClient();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    vi.spyOn(libraryApi, "removeBookmark").mockRejectedValue(
      new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409),
    );
    vi.spyOn(libraryApi, "getWorkStateById").mockResolvedValue(
      eligibleWorkState(),
    );
    vi.spyOn(libraryApi, "listBookmarks").mockResolvedValue(
      libraryListData("Work of the account"),
    );
    // The public aggregate of another Work is observed by another client.
    const otherAggregate = vi
      .spyOn(libraryApi, "getPublicRatingSummary")
      .mockResolvedValue({
        workSlug: "other-work",
        aggregate: { count: 1, average: 5 },
      });

    const selection = librarySelection({ page: 3 });
    const { result } = renderHook(
      () => ({
        list: useLibraryList(selection),
        remove: useRemoveBookmark(workId, { workSlug: "example-work" }),
      }),
      { wrapper: wrapper(client) },
    );

    const otherClient = createClient();
    otherClient.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-b"));
    const other = renderHook(() => useLibraryList(librarySelection()), {
      wrapper: wrapper(otherClient),
    });
    const otherAggregateView = renderHook(
      () => usePublicRatingSummary("other-work"),
      { wrapper: wrapper(otherClient) },
    );
    await waitFor(() => {
      expect(result.current.list.data).toBeDefined();
      expect(other.result.current.data).toBeDefined();
      expect(otherAggregateView.result.current.isSuccess).toBe(true);
    });
    const scope = librarySessionScope(client);
    const otherScope = librarySessionScope(otherClient);

    await result.current.remove.run();
    await waitFor(() => {
      expect(result.current.remove.state.pending).toBe(false);
    });

    // The list of the other client is neither invalidated nor read again.
    expect(
      otherClient.getQueryState(
        libraryKeys.list(otherScope, librarySelection()),
      )?.isInvalidated,
    ).toBe(false);
    // The public aggregate of the other Work is not invalidated either.
    expect(
      otherClient.getQueryState(libraryKeys.publicRatingSummary("other-work"))
        ?.isInvalidated,
    ).toBe(false);
    // The selection of the view is immutable and its list is current.
    expect(
      client.getQueryState(libraryKeys.list(scope, selection))?.isInvalidated,
    ).toBe(false);
    expect(otherAggregate).toHaveBeenCalledTimes(1);
  });
});

describe("library command recovery ownership", () => {
  const wrapper = (client: QueryClient) =>
    function LibraryProvider({ children }: { children: ReactNode }) {
      return (
        <LibraryQueryProvider client={client}>{children}</LibraryQueryProvider>
      );
    };

  it("keeps a known conflict a conflict when the retry of its read fails", async () => {
    const client = createClient();
    signIn(client, "user-a");
    const removal = vi
      .spyOn(libraryApi, "removeBookmark")
      .mockRejectedValue(new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409));
    // The owned readback of the stable identity does not answer.
    const readback = vi
      .spyOn(libraryApi, "getWorkStateById")
      .mockRejectedValue(new SafeLibraryError("NETWORK_ERROR", 0));

    const { result } = renderHook(
      () => useRemoveBookmark(workId, { workSlug: "example-work" }),
      { wrapper: wrapper(client) },
    );

    await result.current.run();

    // The conflict is known, it stays a conflict, and the read of the current state
    // is offered.
    await waitFor(() => {
      expect(result.current.state.recovery).toBe(true);
    });
    expect(result.current.state.outcome).toBe("conflict");
    expect(result.current.state.uncertain).toBe(false);
    expect(result.current.state.message).toBe(
      libraryCopy.commandOutcome.conflict.message,
    );

    // The retry only reads, and its own read fails as well.
    await result.current.retry();
    await waitFor(() => {
      expect(readback).toHaveBeenCalledTimes(2);
    });

    // A failed read never turns a known write result into an unknown one.
    expect(result.current.state.outcome).toBe("conflict");
    expect(result.current.state.uncertain).toBe(false);
    expect(result.current.state.message).toBe(
      libraryCopy.commandOutcome.conflict.message,
    );
    expect(result.current.state.recovery).toBe(true);
    // The write is never replayed.
    expect(removal).toHaveBeenCalledTimes(1);
  });

  it("releases the gate only after a newer matching eligible read answers", async () => {
    const client = createClient();
    signIn(client, "user-a");
    const removal = vi
      .spyOn(libraryApi, "removeBookmark")
      .mockRejectedValueOnce(
        new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409),
      )
      .mockResolvedValue({ workId, bookmark: null });
    const readback = vi
      .spyOn(libraryApi, "getWorkStateById")
      .mockRejectedValue(new SafeLibraryError("NETWORK_ERROR", 0));

    const first = renderHook(
      () => useRemoveBookmark(workId, { workSlug: "example-work" }),
      { wrapper: wrapper(client) },
    );
    await first.result.current.run();
    await waitFor(() => {
      expect(first.result.current.state.recovery).toBe(true);
    });

    // The retry of the failed read fails as well, and the view is replaced.
    await first.result.current.retry();
    await waitFor(() => {
      expect(readback).toHaveBeenCalledTimes(2);
    });
    first.unmount();

    const second = renderHook(
      () => useRemoveBookmark(workId, { workSlug: "example-work" }),
      { wrapper: wrapper(client) },
    );
    // The known conflict and its recovery survive the remount.
    expect(second.result.current.state.outcome).toBe("conflict");
    expect(second.result.current.state.uncertain).toBe(false);
    expect(second.result.current.state.recovery).toBe(true);

    // Another failed check keeps the conflict and keeps the gate closed.
    await second.result.current.retry();
    await waitFor(() => {
      expect(readback).toHaveBeenCalledTimes(3);
    });
    expect(second.result.current.state.outcome).toBe("conflict");
    expect(second.result.current.state.recovery).toBe(true);
    expect(removal).toHaveBeenCalledTimes(1);

    // A newer matching eligible read establishes the current state.
    readback.mockResolvedValue(eligibleWorkState());
    await second.result.current.retry();
    await waitFor(() => {
      expect(second.result.current.state.recovery).toBe(false);
    });
    expect(second.result.current.state.outcome).toBe("conflict");
    expect(second.result.current.state.uncertain).toBe(false);

    // The gate is released, so the next removal is dispatched.
    await second.result.current.run();
    await waitFor(() => {
      expect(removal).toHaveBeenCalledTimes(2);
    });
  });

  it("keeps the recovery open when the refresh after the retry's read fails", async () => {
    const client = createClient();
    signIn(client, "user-a");
    const removal = vi
      .spyOn(libraryApi, "removeBookmark")
      .mockRejectedValue(new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409));
    const readback = vi
      .spyOn(libraryApi, "getWorkStateById")
      .mockRejectedValueOnce(new SafeLibraryError("NETWORK_ERROR", 0))
      .mockResolvedValue(eligibleWorkState());
    // The observed list of the account fails after the retry answered.
    let listCalls = 0;
    vi.spyOn(libraryApi, "listBookmarks").mockImplementation(() => {
      listCalls += 1;
      if (listCalls === 1) {
        return Promise.resolve(libraryListData("Work of the account"));
      }
      return Promise.reject(new SafeLibraryError("NETWORK_ERROR", 0));
    });

    const { result } = renderHook(
      () => ({
        list: useLibraryList(librarySelection()),
        remove: useRemoveBookmark(workId, { workSlug: "example-work" }),
      }),
      { wrapper: wrapper(client) },
    );
    await waitFor(() => {
      expect(result.current.list.data).toBeDefined();
    });

    await result.current.remove.run();
    await waitFor(() => {
      expect(result.current.remove.state.recovery).toBe(true);
    });

    // The retry answers with the current state of the relation, but the observed
    // list of the account does not.
    await result.current.remove.retry();
    await waitFor(() => {
      expect(readback).toHaveBeenCalledTimes(2);
    });

    // The remaining failure of the refresh is consumed, so the recovery stays
    // offered and the gate stays closed.
    expect(result.current.remove.state.recovery).toBe(true);
    expect(result.current.remove.state.outcome).toBe("conflict");
    await result.current.remove.run();
    expect(removal).toHaveBeenCalledTimes(1);
  });

  it("joins a pending retry of the same operation instead of racing it", async () => {
    const client = createClient();
    signIn(client, "user-a");
    vi.spyOn(libraryApi, "removeBookmark").mockRejectedValue(
      new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409),
    );
    // The first read of the conflict fails, and the read of the retry stays pending.
    const releases: ((value: PersonalWorkState) => void)[] = [];
    const readback = vi
      .spyOn(libraryApi, "getWorkStateById")
      .mockRejectedValueOnce(new SafeLibraryError("NETWORK_ERROR", 0))
      .mockImplementation(
        () =>
          new Promise<PersonalWorkState>((resolve) => {
            releases.push(resolve);
          }),
      );

    const { result } = renderHook(
      () => useRemoveBookmark(workId, { workSlug: "example-work" }),
      { wrapper: wrapper(client) },
    );
    await result.current.run();
    await waitFor(() => {
      expect(result.current.state.recovery).toBe(true);
    });

    const pending = result.current.retry();
    await waitFor(() => {
      expect(readback).toHaveBeenCalledTimes(2);
    });
    // A second check of the same operation joins the running one.
    const joined = result.current.retry();
    await act(async () => {
      releases[0]?.(eligibleWorkState());
      await Promise.resolve();
    });
    await Promise.all([pending, joined]);

    expect(readback).toHaveBeenCalledTimes(2);
  });
});

describe("library relation recovery of an owned unavailable relation", () => {
  const wrapper = (client: QueryClient) =>
    function LibraryProvider({ children }: { children: ReactNode }) {
      return (
        <LibraryQueryProvider client={client}>{children}</LibraryQueryProvider>
      );
    };

  const ownedUnavailableState = (): PersonalWorkState => ({
    workId,
    availability: "unavailable",
    bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
    rating: { score: 4 },
  });

  it("establishes the removal eligibility of an owned relation that is not available", async () => {
    const client = createClient();
    signIn(client, "user-a");
    const removal = vi
      .spyOn(libraryApi, "removeBookmark")
      .mockRejectedValueOnce(
        new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409),
      )
      .mockResolvedValue({ workId, bookmark: null });
    // The authoritative read proves that the account still owns the relation of a
    // Work that is not available any more.
    const readback = vi
      .spyOn(libraryApi, "getWorkStateById")
      .mockResolvedValue(ownedUnavailableState());

    const { result } = renderHook(
      () => useRemoveBookmark(workId, { workSlug: "example-work" }),
      { wrapper: wrapper(client) },
    );

    await result.current.run();
    await waitFor(() => {
      expect(result.current.state.outcome).toBe("conflict");
    });
    expect(readback).toHaveBeenCalledTimes(1);

    // The scope keeps its relation conflict, so nothing but the removal becomes
    // possible.
    expect(
      isLibraryScopeDenied(client, libraryScope("work-state", workId)),
    ).toBe(true);
    expect(
      libraryAccessSnapshot(client, libraryScope("work-state", workId))
        .removalEligible,
    ).toBe(true);

    // The removal is dispatched again, because the current state is known.
    await result.current.run();
    await waitFor(() => {
      expect(removal).toHaveBeenCalledTimes(2);
    });
  });

  it("never replaces a stronger denial with the removal eligibility", async () => {
    const client = createClient();
    signIn(client, "user-a");
    vi.spyOn(libraryApi, "removeBookmark").mockRejectedValue(
      new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409),
    );
    const readback = vi
      .spyOn(libraryApi, "getWorkStateById")
      .mockRejectedValueOnce(new SafeLibraryError("NETWORK_ERROR", 0))
      .mockResolvedValue(ownedUnavailableState());

    const { result } = renderHook(
      () => useRemoveBookmark(workId, { workSlug: "example-work" }),
      { wrapper: wrapper(client) },
    );
    await result.current.run();
    await waitFor(() => {
      expect(result.current.state.recovery).toBe(true);
    });

    // The account is denied while the state of the relation is read again.
    publishLibraryDenial(
      client,
      [libraryScope("work-state", workId)],
      new SafeLibraryError("UNAUTHORIZED", 401),
    );

    await result.current.retry();
    await waitFor(() => {
      expect(readback).toHaveBeenCalledTimes(2);
    });

    // The account denial keeps its strength, so the removal stays closed.
    const access = libraryAccessSnapshot(
      client,
      libraryScope("work-state", workId),
    );
    expect(access.denialKind).toBe("account");
    expect(access.removalEligible).toBe(false);
  });

  it("does not establish the removal eligibility with a stale or a foreign answer", () => {
    const client = createClient();
    signIn(client, "user-a");
    const scope = libraryScope("work-state", workId);
    // The answer of the read that was dispatched before the conflict.
    const stale = issueLibraryRead(client, scope);
    publishLibraryDenial(
      client,
      [scope],
      new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409),
    );

    expect(
      recoverLibraryRelation(client, scope, ownedUnavailableState(), stale),
    ).toBe(false);
    expect(libraryAccessSnapshot(client, scope).removalEligible).toBe(false);

    // An answer of another session establishes nothing either.
    const current = issueLibraryRead(client, scope);
    expect(
      recoverLibraryRelation(client, scope, ownedUnavailableState(), {
        ...current,
        sessionScope: "other-account:0",
      }),
    ).toBe(false);
    expect(libraryAccessSnapshot(client, scope).removalEligible).toBe(false);
  });
});
