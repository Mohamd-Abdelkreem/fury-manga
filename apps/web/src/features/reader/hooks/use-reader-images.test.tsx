import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from "vitest";

import { authApi } from "@/features/auth/api/auth.api";
import { mediaApi } from "@/features/media/api/media.api";
import { usersApi } from "@/features/users/api/users.api";
import { clearAccessToken } from "@/services/api/api-client";

import type { AuthUserData, ReaderDescriptor } from "@fury/contracts";

import type { ImageReadingMode } from "@/features/content/model/progressive-images";

import { readerApi, SafeReaderError } from "../api/reader.api";
import {
  readerAccessSnapshot,
  observeReaderDenial,
  issueReaderRead,
  acceptReaderRead,
  recoverReaderScope,
  readerSessionScopeFor,
} from "../model/reader-access";
import { readerDescriptorScope, readerKeys } from "../model/reader.keys";
import { useReaderImages, type ReaderImagePage } from "./use-reader-images";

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

const pages: readonly ReaderImagePage[] = Array.from(
  { length: 12 },
  (_, index) => ({
    pageId: `00000000-0000-4000-8000-00000000000${String(index)}`,
    assetId: `10000000-0000-4000-8000-00000000000${String(index)}`,
    width: 600,
    height: 800,
    byteLength: 4,
  }),
);

const chapterScope = readerDescriptorScope("example-work", 3);

const sessionScopeOf = (client: QueryClient): string =>
  readerSessionScopeFor(client, "user-a");

const createClient = (): QueryClient =>
  new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });

const withClient = (client: QueryClient) => {
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return Wrapper;
};

const signIn = (client: QueryClient, id: string): void => {
  client.setQueryData(["auth", "session"], sessionAccount(id));
};

const imageBlob = (): Blob =>
  new Blob([new Uint8Array(4)], { type: "image/png" });

let live: Set<string>;
let sequence: number;
let getPageContent: MockInstance<typeof readerApi.getPageContent>;
let readContent: MockInstance<typeof mediaApi.readContent>;

beforeEach(() => {
  live = new Set();
  sequence = 0;
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  );
  vi.spyOn(URL, "createObjectURL").mockImplementation(() => {
    const url = `blob:page-${String(sequence++)}`;
    live.add(url);
    return url;
  });
  vi.spyOn(URL, "revokeObjectURL").mockImplementation((url) => {
    live.delete(url);
  });
  vi.spyOn(authApi, "refresh").mockRejectedValue(new Error("no session"));
  vi.spyOn(usersApi, "getMe").mockRejectedValue(new Error("no session"));
  readContent = vi
    .spyOn(mediaApi, "readContent")
    .mockResolvedValue(imageBlob());
  getPageContent = vi.spyOn(readerApi, "getPageContent").mockResolvedValue({
    bytes: imageBlob(),
    contentType: "image/png",
  });
});

afterEach(() => {
  cleanup();
  clearAccessToken();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("private reader images", () => {
  it.each([0, 11])(
    "binds retries and reorder to the selected reused page at %i",
    async (position) => {
      const client = createClient();
      signIn(client, "user-a");
      const sharedPages = pages.map((page) => ({
        ...page,
        assetId: pages[0]?.assetId ?? "",
      }));
      const assetId = sharedPages[0]?.assetId ?? "";
      getPageContent.mockRejectedValueOnce(
        new SafeReaderError("NETWORK_ERROR", 0),
      );
      const { result, rerender, unmount } = renderHook(
        ({ currentPages, useful }) =>
          useReaderImages({
            workSlug: "example-work",
            chapterNumber: 3,
            pages: currentPages,
            position: useful,
            mode: "single",
          }),
        {
          initialProps: { currentPages: sharedPages, useful: position },
          wrapper: withClient(client),
        },
      );
      await waitFor(() => {
        expect(result.current.resources.get(assetId)?.phase).toBe("error");
      });
      expect(getPageContent.mock.calls[0]?.[2]).toEqual({
        pageId: sharedPages[position]?.pageId,
        assetId,
        byteLength: 4,
      });
      act(() => {
        result.current.retry(assetId);
      });
      await waitFor(() => {
        expect(result.current.resources.get(assetId)?.phase).toBe("ready");
      });
      expect(getPageContent.mock.calls[1]?.[2]).toEqual({
        pageId: sharedPages[position]?.pageId,
        assetId,
        byteLength: 4,
      });
      expect(getPageContent).toHaveBeenCalledTimes(2);
      expect(live.size).toBe(1);
      rerender({
        currentPages: [...sharedPages].reverse(),
        useful: 11 - position,
      });
      await waitFor(() => {
        expect(result.current.resources.get(assetId)?.phase).toBe("ready");
      });
      expect(getPageContent.mock.calls.at(-1)?.[2]).toEqual({
        pageId: sharedPages[position]?.pageId,
        assetId,
        byteLength: 4,
      });
      expect(live.size).toBe(1);
      unmount();
      expect(live.size).toBe(0);
    },
  );
  it.each(["unchanged", "replaced", "failed"] as const)(
    "reconciles a stale page only after deliberate retry (%s descriptor)",
    async (outcome) => {
      const client = createClient();
      signIn(client, "user-a");
      const page = pages[0];
      if (page === undefined) throw new Error("Missing page fixture");
      const selected = [page];
      const replacement = {
        ...page,
        assetId: "90000000-0000-4000-8000-000000000001",
      };
      const descriptor: ReaderDescriptor = {
        workSlug: "example-work",
        workTitle: "Example",
        workType: "manga",
        authorName: null,
        chapterId: "22222222-2222-4222-8222-222222222222",
        chapterNumber: 3,
        chapterTitle: "Chapter 3",
        contentToken: "a".repeat(64),
        previousChapter: null,
        nextChapter: null,
        content: {
          contentType: "illustrated",
          pages: outcome === "replaced" ? [replacement] : selected,
        },
      };
      let release: ((descriptor: ReaderDescriptor) => void) | undefined;
      const refresh = vi.spyOn(readerApi, "getDescriptor");
      if (outcome === "failed")
        refresh.mockRejectedValue(new SafeReaderError("NETWORK_ERROR", 0));
      else
        refresh.mockImplementation(
          () =>
            new Promise((resolve) => {
              release = resolve;
            }),
        );
      getPageContent.mockRejectedValueOnce(
        new SafeReaderError("READER_CONTENT_CHANGED", 409),
      );
      const { result, rerender, unmount } = renderHook(
        ({ currentPages }) =>
          useReaderImages({
            workSlug: "example-work",
            chapterNumber: 3,
            pages: currentPages,
            position: 0,
            mode: "single",
          }),
        {
          initialProps: { currentPages: selected },
          wrapper: withClient(client),
        },
      );
      await waitFor(() => {
        expect(result.current.resources.get(page.assetId)?.code).toBe(
          "READER_CONTENT_CHANGED",
        );
      });
      expect(refresh).not.toHaveBeenCalled();
      act(() => {
        result.current.retry(page.assetId);
        result.current.retry(page.assetId);
      });
      await waitFor(() => {
        expect(refresh).toHaveBeenCalledTimes(1);
      });
      if (outcome !== "failed")
        await act(async () => {
          release?.(descriptor);
          await Promise.resolve();
        });
      if (outcome === "unchanged") {
        await waitFor(() => {
          expect(result.current.resources.get(page.assetId)?.phase).toBe(
            "ready",
          );
        });
        expect(getPageContent).toHaveBeenCalledTimes(2);
      } else if (outcome === "replaced") {
        expect(getPageContent).toHaveBeenCalledTimes(1);
        expect(
          client.getQueryData(
            readerKeys.descriptor(sessionScopeOf(client), "example-work", 3),
          ),
        ).toEqual(descriptor);
        rerender({ currentPages: [replacement] });
        await waitFor(() => {
          expect(result.current.resources.get(replacement.assetId)?.phase).toBe(
            "ready",
          );
        });
        expect(result.current.resources.has(page.assetId)).toBe(false);
      } else {
        expect(getPageContent).toHaveBeenCalledTimes(1);
        expect(result.current.resources.get(page.assetId)?.phase).toBe("error");
        expect(
          readerAccessSnapshot(client, chapterScope, sessionScopeOf(client))
            .denied,
        ).toBe(false);
      }
      unmount();
      await waitFor(() => {
        expect(live.size).toBe(0);
      });
      client.clear();
    },
  );

  it("reads the protected page bytes through the reader boundary", async () => {
    const client = createClient();
    signIn(client, "user-a");

    const { result } = renderHook(
      () =>
        useReaderImages({
          workSlug: "example-work",
          chapterNumber: 3,
          pages,
          position: 0,
          mode: "continuous",
        }),
      { wrapper: withClient(client) },
    );

    await waitFor(() => {
      expect(result.current.resources.get(pages[0]?.assetId ?? "")?.phase).toBe(
        "ready",
      );
    });
    expect(getPageContent).toHaveBeenCalledWith(
      "example-work",
      3,
      expect.objectContaining({
        pageId: pages[0]?.pageId,
        assetId: pages[0]?.assetId,
        byteLength: 4,
      }),
      expect.anything(),
    );
    expect(readContent).not.toHaveBeenCalled();
  });

  it("prioritizes the visible page and keeps the window bounded", async () => {
    const client = createClient();
    signIn(client, "user-a");

    const { result } = renderHook(
      () =>
        useReaderImages({
          workSlug: "example-work",
          chapterNumber: 3,
          pages,
          position: 0,
          mode: "continuous",
        }),
      { wrapper: withClient(client) },
    );

    await waitFor(() => {
      expect(result.current.resources.size).toBeGreaterThan(0);
    });
    const read = getPageContent.mock.calls.map((call) => call[2]);
    expect(read[0]).toMatchObject({
      pageId: pages[0]?.pageId,
      assetId: pages[0]?.assetId,
      byteLength: 4,
    });
    expect(read.length).toBeLessThanOrEqual(10);
  });

  it("releases the resources of a former Chapter", async () => {
    const client = createClient();
    signIn(client, "user-a");

    const { rerender } = renderHook(
      ({ chapterNumber }: { chapterNumber: number }) =>
        useReaderImages({
          workSlug: "example-work",
          chapterNumber,
          pages,
          position: 0,
          mode: "continuous",
        }),
      { initialProps: { chapterNumber: 3 }, wrapper: withClient(client) },
    );
    await waitFor(() => {
      expect(live.size).toBeGreaterThan(0);
    });

    rerender({ chapterNumber: 4 });
    await waitFor(() => {
      expect(getPageContent).toHaveBeenCalledWith(
        "example-work",
        4,
        expect.objectContaining({
          pageId: pages[0]?.pageId,
          assetId: pages[0]?.assetId,
          byteLength: 4,
        }),
        expect.anything(),
      );
    });
  });

  it("releases the resources of a former account", async () => {
    const client = createClient();
    signIn(client, "user-a");

    const { rerender } = renderHook(
      () =>
        useReaderImages({
          workSlug: "example-work",
          chapterNumber: 3,
          pages,
          position: 0,
          mode: "continuous",
        }),
      { wrapper: withClient(client) },
    );
    await waitFor(() => {
      expect(live.size).toBeGreaterThan(0);
    });

    signIn(client, "user-b");
    rerender();
    await waitFor(() => {
      expect(live.size).toBeGreaterThan(0);
    });
  });

  it("keeps the useful page across a mode change", async () => {
    const client = createClient();
    signIn(client, "user-a");

    const { result, rerender } = renderHook(
      ({ mode }: { mode: "continuous" | "single" }) =>
        useReaderImages({
          workSlug: "example-work",
          chapterNumber: 3,
          pages,
          position: 0,
          mode,
        }),
      {
        initialProps: { mode: "continuous" as ImageReadingMode },
        wrapper: withClient(client),
      },
    );
    await waitFor(() => {
      expect(result.current.resources.size).toBeGreaterThan(0);
    });
    const before = result.current.resources.size;

    rerender({ mode: "single" });
    await waitFor(() => {
      expect(result.current.resources.size).toBeGreaterThan(0);
    });
    expect(result.current.resources.size).toBeLessThanOrEqual(before);
  });

  it("keeps a failed page retryable", async () => {
    const client = createClient();
    signIn(client, "user-a");
    getPageContent.mockRejectedValueOnce(
      new Error("the page could not be read"),
    );

    const { result } = renderHook(
      () =>
        useReaderImages({
          workSlug: "example-work",
          chapterNumber: 3,
          pages,
          position: 0,
          mode: "continuous",
        }),
      { wrapper: withClient(client) },
    );
    await waitFor(() => {
      expect(result.current.resources.get(pages[0]?.assetId ?? "")?.phase).toBe(
        "error",
      );
    });

    result.current.retry(pages[0]?.assetId ?? "");
    await waitFor(() => {
      expect(result.current.resources.get(pages[0]?.assetId ?? "")?.phase).toBe(
        "ready",
      );
    });
  });

  it("closes the Chapter when the account is refused", async () => {
    const client = createClient();
    signIn(client, "user-a");
    getPageContent.mockRejectedValue(
      new SafeReaderError("FORBIDDEN", 403, "reader-request"),
    );

    renderHook(
      () =>
        useReaderImages({
          workSlug: "example-work",
          chapterNumber: 3,
          pages,
          position: 0,
          mode: "continuous",
        }),
      { wrapper: withClient(client) },
    );

    await waitFor(() => {
      expect(
        readerAccessSnapshot(client, chapterScope, sessionScopeOf(client))
          .denied,
      ).toBe(true);
    });
    expect(
      readerAccessSnapshot(client, chapterScope, sessionScopeOf(client)).denial,
    ).toBe("account");
  });

  it("keeps the Chapter closed when a later page read succeeds", async () => {
    const client = createClient();
    signIn(client, "user-a");
    getPageContent.mockRejectedValue(
      new SafeReaderError("FORBIDDEN", 403, "reader-request"),
    );

    const { result } = renderHook(
      () =>
        useReaderImages({
          workSlug: "example-work",
          chapterNumber: 3,
          pages,
          position: 0,
          mode: "continuous",
        }),
      { wrapper: withClient(client) },
    );
    await waitFor(() => {
      expect(
        readerAccessSnapshot(client, chapterScope, sessionScopeOf(client))
          .denied,
      ).toBe(true);
    });

    const requestsBeforeRetry = getPageContent.mock.calls.length;
    getPageContent.mockResolvedValue({
      bytes: imageBlob(),
      contentType: "image/png",
    });
    result.current.retry(pages[0]?.assetId ?? "");
    expect(result.current.resources.size).toBe(0);
    expect(getPageContent.mock.calls.length).toBe(requestsBeforeRetry);
    expect(
      readerAccessSnapshot(client, chapterScope, sessionScopeOf(client)).denied,
    ).toBe(true);
  });
  it("revokes displayed URLs on scoped denial and requires newer descriptor authority", async () => {
    const client = createClient();
    signIn(client, "user-a");
    const { result, unmount } = renderHook(
      () =>
        useReaderImages({
          workSlug: "example-work",
          chapterNumber: 3,
          pages,
          position: 0,
          mode: "continuous",
        }),
      { wrapper: withClient(client) },
    );
    await waitFor(() => {
      expect(live.size).toBeGreaterThan(0);
    });
    act(() => {
      const ticket = issueReaderRead(
        client,
        chapterScope,
        sessionScopeOf(client),
      );
      observeReaderDenial(client, chapterScope, "account", ticket);
    });
    await waitFor(() => {
      expect(live.size).toBe(0);
    });
    const count = getPageContent.mock.calls.length;
    result.current.retry(pages[0]?.assetId ?? "");
    expect(getPageContent.mock.calls.length).toBe(count);
    expect(result.current.resources.size).toBe(0);
    act(() => {
      const ticket = issueReaderRead(
        client,
        chapterScope,
        sessionScopeOf(client),
      );
      expect(acceptReaderRead(client, chapterScope, ticket)).toBe(true);
      expect(recoverReaderScope(client, chapterScope, ticket)).toBe(true);
    });
    await waitFor(() => {
      expect(result.current.resources.get(pages[0]?.assetId ?? "")?.phase).toBe(
        "ready",
      );
    });
    unmount();
    expect(live.size).toBe(0);
  });
});
