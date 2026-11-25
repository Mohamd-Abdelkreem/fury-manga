import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, act, renderHook, waitFor } from "@testing-library/react";
import {
  AxiosError,
  AxiosHeaders,
  type InternalAxiosRequestConfig,
} from "axios";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authApi } from "@/features/auth/api/auth.api";
import { AUTH_SESSION_QUERY_KEY } from "@/features/auth/hooks/auth.hooks";
import { usersApi } from "@/features/users/api/users.api";
import { clearAccessToken } from "@/services/api/api-client";

import type {
  AuthUserData,
  ReaderDescriptor,
  ReaderProgress,
} from "@fury/contracts";

import { readerApi, SafeReaderError } from "../api/reader.api";
import { useReaderResume, useReaderVisit } from "./reader.hooks";
import { readerDescriptorScope, readerKeys } from "../model/reader.keys";
import {
  readerChapterReturnPath,
  useReaderAccess,
  useReaderDescriptor,
  useReaderProgress,
} from "./reader.hooks";

const workSlug = "example-work";
const chapterNumber = 3;
const chapterId = "22222222-2222-4222-8222-222222222222";
const pageId = "33333333-3333-4333-8333-333333333333";
const contentToken = "a".repeat(64);

const sessionAccount = (id: string): AuthUserData => ({
  user: {
    id,
    fullName: "Journey Reader",
    email: "reader@example.test",
    role: "USER" as const,
    status: "ACTIVE" as const,
    emailVerifiedAt: "2026-11-04T10:00:00.000Z",
    createdAt: "2026-11-04T10:00:00.000Z",
    updatedAt: "2026-11-04T10:00:00.000Z",
  },
});

const anonymousRefreshFailure = (): AxiosError =>
  new AxiosError("failed", "ERR_BAD_REQUEST", undefined, undefined, {
    data: {
      success: false,
      statusCode: 401,
      code: "UNAUTHORIZED",
      message: "There is no session.",
      requestId: "auth-request",
      timestamp: "2026-11-04T10:00:00.000Z",
      path: "/api/v1/auth/refresh",
    },
    status: 401,
    statusText: "Unauthorized",
    headers: new AxiosHeaders(),
    config: {} as InternalAxiosRequestConfig,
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

const signOut = (client: QueryClient): void => {
  client.setQueryData<AuthUserData | null>(AUTH_SESSION_QUERY_KEY, null);
  vi.spyOn(usersApi, "getMe").mockRejectedValue(anonymousRefreshFailure());
};

const createClient = (): QueryClient =>
  new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });

const descriptorFixture = (): ReaderDescriptor => ({
  workSlug,
  workTitle: "Example Work",
  workType: "manga",
  authorName: "Example Author",
  chapterId,
  chapterNumber,
  chapterTitle: "Chapter 3",
  contentToken,
  previousChapter: { chapterNumber: 2, title: "Chapter 2" },
  nextChapter: { chapterNumber: 4, title: "Chapter 4" },
  content: {
    contentType: "illustrated",
    pages: [
      {
        pageId,
        assetId: "44444444-4444-4444-8444-444444444444",
        width: 800,
        height: 1200,
        byteLength: 1024,
      },
    ],
  },
});

const progressFixture = (): ReaderProgress => ({
  state: "saved",
  chapterId,
  workSlug,
  version: 2,
  lastCommandId: "55555555-5555-4555-8555-555555555555",
  locator: {
    kind: "illustrated",
    pageId,
    assetId: "44444444-4444-4444-8444-444444444444",
    offset: 0.25,
  },
  percentage: 25,
  completedAt: null,
  updatedAt: "2026-11-04T10:00:00.000Z",
  anchorStatus: "valid",
});

const ReaderQueryProvider = ({
  client,
  children,
}: Readonly<{ client: QueryClient; children: ReactNode }>) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);

const wrapperFor = (client: QueryClient) => {
  const ReaderWrapper = ({ children }: { children: ReactNode }) => (
    <ReaderQueryProvider client={client}>{children}</ReaderQueryProvider>
  );
  return ReaderWrapper;
};

beforeEach(() => {
  vi.spyOn(authApi, "refresh").mockRejectedValue(anonymousRefreshFailure());
  vi.spyOn(usersApi, "getMe").mockRejectedValue(anonymousRefreshFailure());
});

afterEach(() => {
  cleanup();
  clearAccessToken();
  vi.restoreAllMocks();
});

describe("reader read hooks", () => {
  it("does not read protected content without a current session", async () => {
    const client = createClient();
    const descriptor = vi.spyOn(readerApi, "getDescriptor");

    const { result } = renderHook(
      () => useReaderDescriptor(workSlug, chapterNumber),
      { wrapper: wrapperFor(client) },
    );

    await waitFor(() => {
      expect(result.current.fetchStatus).toBe("idle");
    });
    expect(descriptor).not.toHaveBeenCalled();
  });

  it("reads the protected descriptor for the current account", async () => {
    const client = createClient();
    signIn(client, "user-a");
    const descriptor = vi
      .spyOn(readerApi, "getDescriptor")
      .mockResolvedValue(descriptorFixture());

    const { result } = renderHook(
      () => useReaderDescriptor(workSlug, chapterNumber),
      { wrapper: wrapperFor(client) },
    );

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data?.chapterId).toBe(chapterId);
    expect(descriptor).toHaveBeenCalledWith(
      workSlug,
      chapterNumber,
      expect.anything(),
    );
  });

  it("reads the saved progress of the current account", async () => {
    const client = createClient();
    signIn(client, "user-a");
    vi.spyOn(readerApi, "getProgress").mockResolvedValue(progressFixture());

    const { result } = renderHook(
      () => useReaderProgress(workSlug, chapterNumber),
      { wrapper: wrapperFor(client) },
    );

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data?.state).toBe("saved");
  });

  it("reads the canonical resume of the Work", async () => {
    const client = createClient();
    signIn(client, "user-a");
    const resume = vi.spyOn(readerApi, "getResume").mockResolvedValue({
      state: "none",
    });

    const { result } = renderHook(() => useReaderResume("example-work"), {
      wrapper: wrapperFor(client),
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(resume).toHaveBeenCalledWith("example-work", expect.anything());
    expect(result.current.data?.state).toBe("none");
  });

  it("keeps the known content across a recoverable failure", async () => {
    const client = createClient();
    signIn(client, "user-a");
    const descriptor = vi
      .spyOn(readerApi, "getDescriptor")
      .mockResolvedValue(descriptorFixture());

    const { result } = renderHook(
      () => useReaderDescriptor(workSlug, chapterNumber),
      { wrapper: wrapperFor(client) },
    );
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    descriptor.mockRejectedValue(
      new SafeReaderError("SERVICE_UNAVAILABLE", 503, "reader-request"),
    );
    await client.invalidateQueries({ queryKey: readerKeys.all() });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });
    expect(result.current.data?.chapterId).toBe(chapterId);
  });

  it("does not close the scope after a recoverable failure", async () => {
    const client = createClient();
    signIn(client, "user-a");
    vi.spyOn(readerApi, "getDescriptor").mockRejectedValue(
      new SafeReaderError("SERVICE_UNAVAILABLE", 503, "reader-request"),
    );
    const scope = readerDescriptorScope(workSlug, chapterNumber);

    const { result } = renderHook(
      () => ({
        access: useReaderAccess(scope),
        descriptor: useReaderDescriptor(workSlug, chapterNumber),
      }),
      { wrapper: wrapperFor(client) },
    );

    await waitFor(() => {
      expect(result.current.descriptor.isError).toBe(true);
    });
    expect(result.current.access.denied).toBe(false);
    expect(result.current.access.denial).toBeNull();
  });

  it("closes the scope after a confirmed denial and keeps it closed after a remount", async () => {
    const client = createClient();
    signIn(client, "user-a");
    vi.spyOn(readerApi, "getDescriptor").mockRejectedValue(
      new SafeReaderError("NOT_FOUND", 404, "reader-request"),
    );
    const scope = readerDescriptorScope(workSlug, chapterNumber);

    const first = renderHook(
      () => ({
        access: useReaderAccess(scope),
        descriptor: useReaderDescriptor(workSlug, chapterNumber),
      }),
      { wrapper: wrapperFor(client) },
    );
    await waitFor(() => {
      expect(first.result.current.descriptor.isError).toBe(true);
    });
    expect(first.result.current.access.denied).toBe(true);
    expect(first.result.current.access.denial).toBe("content");
    first.unmount();

    const second = renderHook(() => useReaderAccess(scope), {
      wrapper: wrapperFor(client),
    });
    await waitFor(() => {
      expect(second.result.current.denied).toBe(true);
    });
  });

  it("recovers the scope with a newer matching authoritative read", async () => {
    const client = createClient();
    signIn(client, "user-a");
    const descriptor = vi
      .spyOn(readerApi, "getDescriptor")
      .mockRejectedValue(
        new SafeReaderError("NOT_FOUND", 404, "reader-request"),
      );
    const scope = readerDescriptorScope(workSlug, chapterNumber);

    const { result } = renderHook(
      () => ({
        access: useReaderAccess(scope),
        descriptor: useReaderDescriptor(workSlug, chapterNumber),
      }),
      { wrapper: wrapperFor(client) },
    );
    await waitFor(() => {
      expect(result.current.access.denied).toBe(true);
    });

    descriptor.mockResolvedValue(descriptorFixture());
    await client.invalidateQueries({ queryKey: readerKeys.all() });

    await waitFor(() => {
      expect(result.current.access.denied).toBe(false);
    });
  });

  it("does not serve the data of a former actor to the current one", async () => {
    const client = createClient();
    signIn(client, "user-a");
    const descriptor = vi
      .spyOn(readerApi, "getDescriptor")
      .mockResolvedValue(descriptorFixture());

    const { result } = renderHook(
      () => useReaderDescriptor(workSlug, chapterNumber),
      { wrapper: wrapperFor(client) },
    );
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    const firstKey = client
      .getQueryCache()
      .findAll({ queryKey: readerKeys.all() })[0]
      ?.queryKey.join("|");
    expect(firstKey).toContain("user-a");

    signIn(client, "user-b");
    descriptor.mockResolvedValue({
      ...descriptorFixture(),
      chapterTitle: "Chapter 3 of another account",
    });
    await client.invalidateQueries({ queryKey: readerKeys.all() });

    await waitFor(() => {
      expect(result.current.data?.chapterTitle).toBe(
        "Chapter 3 of another account",
      );
    });
    const currentKey = client
      .getQueryCache()
      .findAll({ queryKey: readerKeys.all() })[0]
      ?.queryKey.join("|");
    expect(currentKey).toContain("user-b");
    expect(currentKey).not.toContain("user-a");
  });

  it("does not apply a reply that belongs to an earlier session", async () => {
    const client = createClient();
    signIn(client, "user-a");
    const releases: ((value: ReaderDescriptor) => void)[] = [];
    vi.spyOn(readerApi, "getDescriptor").mockImplementation(
      () =>
        new Promise<ReaderDescriptor>((resolve) => {
          releases.push(resolve);
        }),
    );

    const { result } = renderHook(
      () => useReaderDescriptor(workSlug, chapterNumber),
      { wrapper: wrapperFor(client) },
    );
    await waitFor(() => {
      expect(result.current.fetchStatus).toBe("fetching");
    });

    signIn(client, "user-b");
    await waitFor(() => {
      expect(result.current.fetchStatus).toBe("fetching");
    });

    releases[0]?.(descriptorFixture());
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(false);
    });
    expect(result.current.data).toBeUndefined();
  });

  it("keeps the protected content out of the cache after the reader leaves", async () => {
    const client = createClient();
    signIn(client, "user-a");
    vi.spyOn(readerApi, "getDescriptor").mockResolvedValue(descriptorFixture());

    const { unmount } = renderHook(
      () => useReaderDescriptor(workSlug, chapterNumber),
      { wrapper: wrapperFor(client) },
    );
    await waitFor(() => {
      expect(
        client.getQueryCache().findAll({ queryKey: readerKeys.all() }).length,
      ).toBe(1);
    });

    unmount();
    await waitFor(() => {
      expect(
        client.getQueryCache().findAll({ queryKey: readerKeys.all() }).length,
      ).toBe(0);
    });
  });

  it("keeps the progress of a former actor out of the current scope", async () => {
    const client = createClient();
    signIn(client, "user-a");
    vi.spyOn(readerApi, "getProgress").mockResolvedValue(progressFixture());

    const { result } = renderHook(
      () => useReaderProgress(workSlug, chapterNumber),
      { wrapper: wrapperFor(client) },
    );
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    signOut(client);
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(false);
    });
    expect(result.current.data).toBeUndefined();
  });

  it("reads the progress scope on its own, without the descriptor", async () => {
    const client = createClient();
    signIn(client, "user-a");
    const progress = vi
      .spyOn(readerApi, "getProgress")
      .mockResolvedValue(progressFixture());
    const descriptor = vi.spyOn(readerApi, "getDescriptor");

    renderHook(() => useReaderProgress(workSlug, chapterNumber), {
      wrapper: wrapperFor(client),
    });

    await waitFor(() => {
      expect(progress).toHaveBeenCalled();
    });
    expect(descriptor).not.toHaveBeenCalled();
  });
});

describe("the deliberate visit of a Chapter", () => {
  it("records one visit when the protected content is displayed", async () => {
    const client = createClient();
    signIn(client, "user-a");
    const open = vi.spyOn(readerApi, "recordOpen").mockResolvedValue({
      visitId: "77777777-7777-4777-8777-777777777777",
      occurredAt: "2026-11-04T10:00:00.000Z",
    });

    const { result } = renderHook(
      () => useReaderVisit({ workSlug, chapterNumber, displayed: true }),
      { wrapper: wrapperFor(client) },
    );

    await waitFor(() => {
      expect(open).toHaveBeenCalledTimes(1);
    });
    const dispatched = open.mock.calls[0]?.[2] as
      { visitId: string } | undefined;
    expect(open.mock.calls[0]?.[0]).toBe(workSlug);
    expect(open.mock.calls[0]?.[1]).toBe(chapterNumber);
    expect(dispatched?.visitId).toBeDefined();
    expect(result.current.failed).toBe(false);
  });

  it("records no visit before the content is displayed", async () => {
    const client = createClient();
    signIn(client, "user-a");
    const open = vi.spyOn(readerApi, "recordOpen").mockResolvedValue({
      visitId: "77777777-7777-4777-8777-777777777777",
      occurredAt: "2026-11-04T10:00:00.000Z",
    });

    renderHook(
      () => useReaderVisit({ workSlug, chapterNumber, displayed: false }),
      { wrapper: wrapperFor(client) },
    );

    await waitFor(() => {
      expect(open).not.toHaveBeenCalled();
    });
  });

  it("records no visit for an entry without a session", async () => {
    const client = createClient();
    const open = vi.spyOn(readerApi, "recordOpen").mockResolvedValue({
      visitId: "77777777-7777-4777-8777-777777777777",
      occurredAt: "2026-11-04T10:00:00.000Z",
    });

    renderHook(
      () => useReaderVisit({ workSlug, chapterNumber, displayed: true }),
      { wrapper: wrapperFor(client) },
    );

    await waitFor(() => {
      expect(open).not.toHaveBeenCalled();
    });
  });

  it("keeps the visit of one entry idempotent for a repeated dispatch and a remount", async () => {
    const client = createClient();
    signIn(client, "user-a");
    const open = vi.spyOn(readerApi, "recordOpen").mockResolvedValue({
      visitId: "77777777-7777-4777-8777-777777777777",
      occurredAt: "2026-11-04T10:00:00.000Z",
    });

    const first = renderHook(
      () => useReaderVisit({ workSlug, chapterNumber, displayed: true }),
      { wrapper: wrapperFor(client) },
    );
    await waitFor(() => {
      expect(open).toHaveBeenCalledTimes(1);
    });
    const dispatched = open.mock.calls[0]?.[2] as
      { visitId: string } | undefined;
    const visitId = dispatched?.visitId;

    first.rerender();
    first.unmount();
    renderHook(
      () => useReaderVisit({ workSlug, chapterNumber, displayed: true }),
      { wrapper: wrapperFor(client) },
    );

    await waitFor(() => {
      expect(open).toHaveBeenCalledTimes(1);
    });
    expect(
      (open.mock.calls[0]?.[2] as { visitId: string } | undefined)?.visitId,
    ).toBe(visitId);
  });

  it.each(["3", "03"])(
    "retains the entry at /chapter/%s across an asynchronous remount",
    async (number) => {
      const client = createClient();
      signIn(client, "user-a");
      const open = vi.spyOn(readerApi, "recordOpen").mockResolvedValue({
        visitId: "77777777-7777-4777-8777-777777777777",
        occurredAt: "2026-11-04T10:00:00.000Z",
      });
      window.history.replaceState(
        null,
        "",
        `/story/${workSlug}/chapter/${number}`,
      );
      const renderEntry = () =>
        renderHook(
          () => useReaderVisit({ workSlug, chapterNumber, displayed: true }),
          { wrapper: wrapperFor(client) },
        );
      const first = renderEntry();
      await waitFor(() => {
        expect(open).toHaveBeenCalledTimes(1);
      });
      first.unmount();
      await act(async () => {
        await Promise.resolve();
      });
      const second = renderEntry();
      await act(async () => {
        await Promise.resolve();
      });
      expect(open).toHaveBeenCalledTimes(1);
      expect(second.result.current.failed).toBe(false);
      second.unmount();
      window.history.replaceState(null, "", "/");
    },
  );

  it.each([401, 404, 403, 503])(
    "classifies an open rejection with HTTP %i at the Chapter boundary",
    async (status) => {
      const client = createClient();
      signIn(client, "user-a");
      vi.spyOn(readerApi, "recordOpen").mockRejectedValue(
        new SafeReaderError(
          status === 404
            ? "NOT_FOUND"
            : status === 401
              ? "UNAUTHORIZED"
              : status === 403
                ? "FORBIDDEN"
                : "SERVICE_UNAVAILABLE",
          status,
        ),
      );
      const { result } = renderHook(
        () => ({
          visit: useReaderVisit({ workSlug, chapterNumber, displayed: true }),
          access: useReaderAccess(
            readerDescriptorScope(workSlug, chapterNumber),
          ),
        }),
        { wrapper: wrapperFor(client) },
      );
      await waitFor(() => {
        expect(result.current.visit.failed).toBe(true);
      });
      expect(result.current.access.denied).toBe(
        status === 401 || status === 404,
      );
    },
  );

  it("allocates another identity for another Chapter", async () => {
    const client = createClient();
    signIn(client, "user-a");
    const open = vi.spyOn(readerApi, "recordOpen").mockResolvedValue({
      visitId: "77777777-7777-4777-8777-777777777777",
      occurredAt: "2026-11-04T10:00:00.000Z",
    });

    renderHook(
      () => useReaderVisit({ workSlug, chapterNumber, displayed: true }),
      { wrapper: wrapperFor(client) },
    );
    await waitFor(() => {
      expect(open).toHaveBeenCalledTimes(1);
    });
    renderHook(
      () =>
        useReaderVisit({
          workSlug,
          chapterNumber: chapterNumber + 1,
          displayed: true,
        }),
      { wrapper: wrapperFor(client) },
    );

    await waitFor(() => {
      expect(open).toHaveBeenCalledTimes(2);
    });
    const other = open.mock.calls[1]?.[2] as { visitId: string } | undefined;
    const first = open.mock.calls[0]?.[2] as { visitId: string } | undefined;
    expect(other?.visitId).not.toBe(first?.visitId);
  });

  it("keeps a failed visit a failure without revoking the reading", async () => {
    const client = createClient();
    signIn(client, "user-a");
    vi.spyOn(readerApi, "recordOpen").mockRejectedValue(
      new SafeReaderError("SERVICE_UNAVAILABLE", 503, "reader-request"),
    );

    const { result } = renderHook(
      () => useReaderVisit({ workSlug, chapterNumber, displayed: true }),
      { wrapper: wrapperFor(client) },
    );

    await waitFor(() => {
      expect(result.current.failed).toBe(true);
    });
    expect(result.current.pending).toBe(false);
  });
});

describe("reader login return", () => {
  it("returns to the intended local Chapter after a sign-in", () => {
    expect(readerChapterReturnPath(workSlug, chapterNumber)).toBe(
      "/story/example-work/chapter/03",
    );
  });

  it("restores the current account after the sign-in return", async () => {
    const client = createClient();
    signIn(client, "user-a");
    vi.spyOn(readerApi, "getDescriptor").mockResolvedValue(descriptorFixture());

    const { result } = renderHook(
      () => useReaderDescriptor(workSlug, chapterNumber),
      { wrapper: wrapperFor(client) },
    );
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    const firstScope = client
      .getQueryCache()
      .findAll({ queryKey: readerKeys.all() })[0]
      ?.queryKey.join("|");

    signOut(client);
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(false);
    });
    signIn(client, "user-a");

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    const currentScope = client
      .getQueryCache()
      .findAll({ queryKey: readerKeys.all() })[0]
      ?.queryKey.join("|");
    expect(currentScope).toContain("user-a");
    expect(currentScope).not.toBe(firstScope);
  });

  it("keeps the access of a former account out of the current one", async () => {
    const client = createClient();
    signIn(client, "user-a");
    vi.spyOn(readerApi, "getDescriptor").mockRejectedValue(
      new SafeReaderError("FORBIDDEN", 403, "reader-request"),
    );
    const scope = readerDescriptorScope(workSlug, chapterNumber);

    const first = renderHook(
      () => ({
        access: useReaderAccess(scope),
        descriptor: useReaderDescriptor(workSlug, chapterNumber),
      }),
      { wrapper: wrapperFor(client) },
    );
    await waitFor(() => {
      expect(first.result.current.descriptor.isError).toBe(true);
    });
    expect(first.result.current.access.denied).toBe(true);
    expect(first.result.current.access.denial).toBe("account");

    signIn(client, "user-b");
    const second = renderHook(() => useReaderAccess(scope), {
      wrapper: wrapperFor(client),
    });
    await waitFor(() => {
      expect(second.result.current.denied).toBe(false);
    });
  });
  it("allocates a new visit for A to B to A with one client", async () => {
    const client = createClient();
    signIn(client, "user-a");
    const open = vi.spyOn(readerApi, "recordOpen").mockResolvedValue({
      visitId: "77777777-7777-4777-8777-777777777777",
      occurredAt: "2026-11-04T10:00:00.000Z",
    });
    const { rerender } = renderHook(
      ({ chapter }: { chapter: number }) =>
        useReaderVisit({ workSlug, chapterNumber: chapter, displayed: true }),
      { initialProps: { chapter: 3 }, wrapper: wrapperFor(client) },
    );
    await waitFor(() => {
      expect(open).toHaveBeenCalledTimes(1);
    });
    rerender({ chapter: 4 });
    await waitFor(() => {
      expect(open).toHaveBeenCalledTimes(2);
    });
    rerender({ chapter: 3 });
    await waitFor(() => {
      expect(open).toHaveBeenCalledTimes(3);
    });
    expect(
      new Set(
        open.mock.calls.map((call) => (call[2] as { visitId: string }).visitId),
      ).size,
    ).toBe(3);
  });

  it("starts another same-Chapter visit after an intentional departure", async () => {
    const client = createClient();
    signIn(client, "user-a");
    const open = vi.spyOn(readerApi, "recordOpen").mockResolvedValue({
      visitId: "77777777-7777-4777-8777-777777777777",
      occurredAt: "2026-11-04T10:00:00.000Z",
    });
    window.history.replaceState(
      null,
      "",
      `/story/${workSlug}/chapter/${String(chapterNumber)}`,
    );
    const first = renderHook(
      () => useReaderVisit({ workSlug, chapterNumber, displayed: true }),
      { wrapper: wrapperFor(client) },
    );
    await waitFor(() => {
      expect(open).toHaveBeenCalledTimes(1);
    });
    window.history.replaceState(null, "", `/story/${workSlug}`);
    first.unmount();
    await act(async () => {
      await Promise.resolve();
    });
    window.history.replaceState(
      null,
      "",
      `/story/${workSlug}/chapter/${String(chapterNumber)}`,
    );
    renderHook(
      () => useReaderVisit({ workSlug, chapterNumber, displayed: true }),
      { wrapper: wrapperFor(client) },
    );
    await waitFor(() => {
      expect(open).toHaveBeenCalledTimes(2);
    });
    expect(open.mock.calls[1]?.[2]).not.toEqual(open.mock.calls[0]?.[2]);
    window.history.replaceState(null, "", "/");
  });
});
