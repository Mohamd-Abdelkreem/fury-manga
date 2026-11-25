import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { readerOpenBodySchema } from "@fury/contracts";
import type {
  AuthUserData,
  ReaderDescriptor,
  ReaderProgress,
} from "@fury/contracts";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from "vitest";

import { readerApi, SafeReaderError } from "@/features/reader/api/reader.api";

import { publicCatalogApi } from "@/features/public-catalog/api/public-catalog.api";
import { publicDetailFixture } from "@/features/public-catalog/api/public-catalog.test-helper";
import { readerKeys } from "@/features/reader/model/reader.keys";
import { readerSessionScopeFor } from "@/features/reader/model/reader-access";

import ChapterReadingPage from "./page";

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  push: vi.fn(),
  params: { id: "city-of-amber", chapterId: "1" },
  useSession: vi.fn(),
  usePublicCatalogDetail: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useParams: () => mocks.params,
  usePathname: () =>
    `/story/${mocks.params.id}/chapter/${mocks.params.chapterId}`,
  useRouter: () => ({ replace: mocks.replace, push: mocks.push }),
}));
vi.mock("@/features/auth/hooks/auth.hooks", () => ({
  useSession: mocks.useSession,
  AUTH_SESSION_QUERY_KEY: ["auth", "session"],
}));
vi.mock("@/features/home/components/Navbar/Navbar", () => ({
  Navbar: () => <div>Navigation</div>,
}));
vi.mock("@/features/home/components/Footer/Footer", () => ({
  Footer: () => <div>Footer</div>,
}));

const account: AuthUserData = {
  user: {
    id: "1b3d904e-a46c-4dd8-9cb7-d0767546ea95",
    fullName: "Reader",
    email: "reader@example.com",
    role: "USER",
    status: "ACTIVE",
    emailVerifiedAt: "2026-08-18T00:00:00.000Z",
    createdAt: "2026-08-18T00:00:00.000Z",
    updatedAt: "2026-08-18T00:00:00.000Z",
  },
};

const descriptor = (): ReaderDescriptor => ({
  workSlug: "example-work",
  workTitle: "Example Work",
  workType: "manga",
  authorName: "Example Author",
  chapterId: "22222222-2222-4222-8222-222222222222",
  chapterNumber: 3,
  chapterTitle: "Chapter 3",
  contentToken: "a".repeat(64),
  previousChapter: { chapterNumber: 2, title: "Chapter 2" },
  nextChapter: { chapterNumber: 4, title: "Chapter 4" },
  content: {
    contentType: "illustrated",
    pages: [
      {
        pageId: "00000000-0000-4000-8000-000000000001",
        assetId: "10000000-0000-4000-8000-000000000001",
        width: 600,
        height: 800,
        byteLength: 4,
      },
    ],
  },
});

let getDescriptor: MockInstance<typeof readerApi.getDescriptor>;
let getPageContent: MockInstance<typeof readerApi.getPageContent>;

/**
 * The client keeps the session entry long enough to be read. The mocked session
 * hook owns no observer of its own, so the entry would otherwise be collected
 * before the reader reads the identity of the current account.
 */
const textDescriptor = (): ReaderDescriptor => ({
  ...descriptor(),
  content: {
    contentType: "text",
    document: {
      version: 1,
      blocks: [{ type: "paragraph", content: [{ text: "نص الفصل" }] }],
    },
    documentDigest: "d".repeat(64),
    blocks: [{ index: 0, digest: "e".repeat(64) }],
  },
});

const createClient = (): QueryClient => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  client.setQueryData(["auth", "session"], account);
  return client;
};

const withClient = (client: QueryClient) => {
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return Wrapper;
};

const activeSession = () => {
  mocks.useSession.mockReturnValue({
    data: account,
    error: null,
    isPending: false,
    isFetched: true,
    isError: false,
  });
};

/**
 * The reader watches the visible pages of the Chapter. The browser owns that
 * observation, so the test stands in for it instead of the reader.
 */
const stubIntersectionObserver = () => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return [];
      }
    },
  );
};

describe("fixture chapter route", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    vi.spyOn(readerApi, "getProgress").mockResolvedValue({ state: "none" });
    vi.spyOn(publicCatalogApi, "listChapters").mockResolvedValue(
      publicDetailFixture("example-work").chapters,
    );
    mocks.replace.mockReset();
    mocks.push.mockReset();
    mocks.params = { id: "city-of-amber", chapterId: "1" };
    activeSession();
    mocks.usePublicCatalogDetail.mockReturnValue({ data: undefined });
    getDescriptor = vi
      .spyOn(readerApi, "getDescriptor")
      .mockResolvedValue(descriptor());
    getPageContent = vi.spyOn(readerApi, "getPageContent").mockResolvedValue({
      bytes: new Blob([new Uint8Array(4)], { type: "image/png" }),
      contentType: "image/png",
    });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it.each(["illustrated", "text"] as const)(
    "qualifies cached completion during descriptor-first %s fallback until a current acknowledgement",
    async (kind) => {
      stubIntersectionObserver();
      vi.spyOn(window, "scrollTo").mockImplementation(() => {});
      mocks.params = { id: "example-work", chapterId: "3" };
      const current = kind === "text" ? textDescriptor() : descriptor();
      getDescriptor.mockResolvedValue(current);
      vi.spyOn(readerApi, "getProgress").mockImplementation(
        () => new Promise(() => {}),
      );
      const client = createClient();
      const session = readerSessionScopeFor(client, account.user.id);
      const key = readerKeys.progress(session, "example-work", 3);
      const old: ReaderProgress = {
        state: "saved",
        chapterId: current.chapterId,
        workSlug: current.workSlug,
        version: 7,
        lastCommandId: "55555555-5555-4555-8555-555555555555",
        locator:
          kind === "text"
            ? {
                kind: "text",
                documentDigest: "f".repeat(64),
                blockIndex: 0,
                blockDigest: "f".repeat(64),
                offset: 0.5,
              }
            : {
                kind: "illustrated",
                pageId: "99999999-9999-4999-8999-999999999999",
                assetId: "88888888-8888-4888-8888-888888888888",
                offset: 0.5,
              },
        percentage: 80,
        completedAt: "2026-11-15T10:00:00.000Z",
        updatedAt: "2026-11-15T10:00:00.000Z",
        anchorStatus: "valid",
      };
      client.setQueryData(key, old);
      const view = render(<ChapterReadingPage />, {
        wrapper: withClient(client),
      });
      const changedCopy =
        "تغيّر محتوى الفصل، فبدأت القراءة من بدايته بدلًا من الموضع السابق.";
      expect(
        await screen.findByRole("status", { name: "تغيّر موضع القراءة" }),
      ).toHaveTextContent(changedCopy);
      expect(
        screen.getByRole("status", { name: "تغيّر موضع القراءة" }),
      ).toHaveTextContent(
        "إكمال الفصل السابق محفوظ؛ لا يعني ذلك قراءة المحتوى الجديد.",
      );
      await act(async () => {
        await client.cancelQueries({ queryKey: key, exact: true });
        client.setQueryData(key, {
          ...old,
          version: 8,
          locator:
            current.content.contentType === "text"
              ? {
                  kind: "text",
                  documentDigest: current.content.documentDigest,
                  blockIndex: 0,
                  blockDigest: current.content.blocks[0]?.digest,
                  offset: 0,
                }
              : {
                  kind: "illustrated",
                  pageId: current.content.pages[0]?.pageId,
                  assetId: current.content.pages[0]?.assetId,
                  offset: 0,
                },
        });
      });
      await waitFor(() =>
        expect(
          screen.queryByRole("status", { name: "تغيّر موضع القراءة" }),
        ).not.toBeInTheDocument(),
      );
      view.unmount();
      client.clear();
    },
  );

  it("hides chapter content from a visitor and uses the established safe login redirect", async () => {
    mocks.useSession.mockReturnValue({
      data: null,
      error: null,
      isPending: false,
      isFetched: true,
      isError: false,
    });
    render(<ChapterReadingPage />, { wrapper: withClient(createClient()) });

    expect(screen.queryByText("نص الفصل")).not.toBeInTheDocument();
    await waitFor(() => {
      expect(mocks.replace).toHaveBeenCalledWith(
        "/auth/login?returnTo=%2Fstory%2Fcity-of-amber%2Fchapter%2F1",
      );
    });
  });

  it("renders the chapter for an active verified account", async () => {
    getDescriptor.mockResolvedValue(textDescriptor());
    render(<ChapterReadingPage />, { wrapper: withClient(createClient()) });
    expect(await screen.findByText("نص الفصل")).toBeInTheDocument();
  });

  it("hides chapter content while the session check is pending", () => {
    mocks.useSession.mockReturnValue({
      data: null,
      error: null,
      isPending: true,
      isFetched: false,
      isError: false,
    });
    render(<ChapterReadingPage />, { wrapper: withClient(createClient()) });
    expect(screen.queryByText("نص الفصل")).not.toBeInTheDocument();
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("hides chapter content for a suspended account", async () => {
    mocks.useSession.mockReturnValue({
      data: { user: { ...account.user, status: "SUSPENDED" } },
      error: null,
      isPending: false,
      isFetched: true,
      isError: false,
    });
    render(<ChapterReadingPage />, { wrapper: withClient(createClient()) });
    expect(screen.queryByText("نص الفصل")).not.toBeInTheDocument();
    await waitFor(() => {
      expect(mocks.replace).toHaveBeenCalledWith("/auth/verify-email");
    });
  });

  it("hides chapter content and offers retry on session failure", () => {
    mocks.useSession.mockReturnValue({
      data: null,
      error: new Error("offline"),
      isPending: false,
      isFetched: true,
      isError: true,
      refetch: vi.fn(),
    });
    render(<ChapterReadingPage />, { wrapper: withClient(createClient()) });
    expect(screen.queryByText("نص الفصل")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "إعادة المحاولة" }),
    ).toBeInTheDocument();
  });
});

describe("illustrated chapter route", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    vi.spyOn(readerApi, "getProgress").mockResolvedValue({ state: "none" });
    vi.spyOn(publicCatalogApi, "listChapters").mockResolvedValue(
      publicDetailFixture("example-work").chapters,
    );
    stubIntersectionObserver();
    mocks.replace.mockReset();
    mocks.push.mockReset();
    mocks.params = { id: "example-work", chapterId: "3" };
    activeSession();
    mocks.usePublicCatalogDetail.mockReturnValue({ data: undefined });
    getDescriptor = vi
      .spyOn(readerApi, "getDescriptor")
      .mockResolvedValue(descriptor());
    getPageContent = vi.spyOn(readerApi, "getPageContent").mockResolvedValue({
      bytes: new Blob([new Uint8Array(4)], { type: "image/png" }),
      contentType: "image/png",
    });
  });

  it("renders the protected pages of the requested Chapter", async () => {
    render(<ChapterReadingPage />, { wrapper: withClient(createClient()) });

    await waitFor(() => {
      expect(screen.getByAltText("صفحة 1")).toBeInTheDocument();
    });
    expect(getDescriptor).toHaveBeenCalledWith(
      "example-work",
      3,
      expect.anything(),
    );
    expect(getPageContent).toHaveBeenCalledWith(
      "example-work",
      3,
      expect.objectContaining({
        pageId: "00000000-0000-4000-8000-000000000001",
        assetId: "10000000-0000-4000-8000-000000000001",
        byteLength: 4,
      }),
      expect.anything(),
    );
    expect(screen.getByText("Example Work - الفصل 03")).toBeInTheDocument();
  });

  it("retains one entry visit when a cache reset remounts the displayed reader", async () => {
    const client = createClient();
    const open = vi
      .spyOn(readerApi, "recordOpen")
      .mockImplementation((_work, _chapter, body) =>
        Promise.resolve({
          visitId: readerOpenBodySchema.parse(body).visitId,
          occurredAt: "2026-11-15T10:00:00.000Z",
        }),
      );
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({
      top: 0,
      bottom: 800,
      left: 0,
      right: 600,
      width: 600,
      height: 800,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:route-entry");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    render(<ChapterReadingPage />, { wrapper: withClient(client) });
    fireEvent.load(await screen.findByAltText("صفحة 1"));
    await waitFor(() => {
      expect(open).toHaveBeenCalledTimes(1);
    });

    let resolveDescriptor: ((value: ReaderDescriptor) => void) | undefined;
    getDescriptor.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveDescriptor = resolve;
        }),
    );
    let reset: Promise<void> | undefined;
    act(() => {
      reset = client.resetQueries({ queryKey: readerKeys.all() });
    });
    expect(await screen.findByText("جاري تحميل الفصل...")).toBeInTheDocument();
    await act(async () => {
      resolveDescriptor?.(descriptor());
      await reset;
    });
    const image = await screen.findByAltText("صفحة 1");
    vi.useFakeTimers();
    fireEvent.load(image);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });
    expect(open).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it("navigates to the eligible neighbouring Chapters", async () => {
    render(<ChapterReadingPage />, { wrapper: withClient(createClient()) });

    await waitFor(() => {
      expect(screen.getByAltText("صفحة 1")).toBeInTheDocument();
    });
    const [previous] = screen.getAllByRole("button", { name: /السابق/u });
    const [next] = screen.getAllByRole("button", { name: /التالي/u });
    if (previous === undefined || next === undefined)
      throw new Error("The chapter navigation is missing");
    fireEvent.click(previous);
    expect(mocks.push).toHaveBeenCalledWith("/story/example-work/chapter/02");
    fireEvent.click(next);
    expect(mocks.push).toHaveBeenCalledWith("/story/example-work/chapter/04");
  });

  it("shows the unavailable outcome for a Chapter that is not available", async () => {
    getDescriptor.mockRejectedValue(
      new SafeReaderError("NOT_FOUND", 404, "reader-request"),
    );
    render(<ChapterReadingPage />, { wrapper: withClient(createClient()) });

    await waitFor(() => {
      expect(screen.getByText("الفصل غير موجود")).toBeInTheDocument();
    });
    expect(screen.queryByAltText("صفحة 1")).not.toBeInTheDocument();
  });

  it("shows a retryable failure when the Chapter cannot be read", async () => {
    getDescriptor.mockRejectedValue(
      new SafeReaderError("SERVICE_UNAVAILABLE", 503, "reader-request"),
    );
    render(<ChapterReadingPage />, { wrapper: withClient(createClient()) });

    await waitFor(() => {
      expect(screen.getByText("تعذّر عرض الفصل")).toBeInTheDocument();
    });
    expect(
      screen.getByRole("button", { name: "إعادة المحاولة" }),
    ).toBeInTheDocument();
  });
  it("admits progress before mounting an observing reader", async () => {
    let settle: ((progress: ReaderProgress) => void) | undefined;
    vi.spyOn(readerApi, "getProgress").mockImplementation(
      () =>
        new Promise((resolve) => {
          settle = resolve;
        }),
    );
    const save = vi.spyOn(readerApi, "saveProgress");
    render(<ChapterReadingPage />, { wrapper: withClient(createClient()) });
    await waitFor(() => {
      expect(getDescriptor).toHaveBeenCalled();
    });
    expect(screen.queryByAltText("صفحة 1")).not.toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();
    await act(async () => {
      settle?.({ state: "none" });
      await Promise.resolve();
    });
    expect(await screen.findByAltText("صفحة 1")).toBeInTheDocument();
  });

  it("fences known Chapter content after progress-only denial", async () => {
    const client = createClient();
    render(<ChapterReadingPage />, { wrapper: withClient(client) });
    await screen.findByAltText("صفحة 1");
    const session = readerSessionScopeFor(client, account.user.id);
    const progressKey = readerKeys.progress(session, "example-work", 3);
    const descriptorKey = readerKeys.descriptor(session, "example-work", 3);
    vi.spyOn(readerApi, "getProgress").mockRejectedValue(
      new SafeReaderError("NOT_FOUND", 404),
    );
    await act(async () => {
      await client.invalidateQueries({ queryKey: progressKey });
    });
    expect(screen.queryByAltText("صفحة 1")).not.toBeInTheDocument();
    act(() => {
      client.setQueryData(descriptorKey, descriptor());
    });
    expect(screen.queryByAltText("صفحة 1")).not.toBeInTheDocument();
    getDescriptor.mockResolvedValue(descriptor());
    vi.spyOn(readerApi, "getProgress").mockResolvedValue({ state: "none" });
    await act(async () => {
      await client.invalidateQueries({ queryKey: descriptorKey });
      await client.invalidateQueries({ queryKey: progressKey });
    });
    expect(await screen.findByAltText("صفحة 1")).toBeInTheDocument();
  });

  it("retains known content on transient refresh but fences denial and cache writes", async () => {
    const client = createClient();
    render(<ChapterReadingPage />, { wrapper: withClient(client) });
    await screen.findByAltText("صفحة 1");
    const key = readerKeys.descriptor(
      readerSessionScopeFor(client, account.user.id),
      "example-work",
      3,
    );
    getDescriptor.mockRejectedValue(
      new SafeReaderError("SERVICE_UNAVAILABLE", 503),
    );
    await act(async () => {
      await client.invalidateQueries({ queryKey: key });
    });
    expect(screen.getByAltText("صفحة 1")).toBeInTheDocument();
    getDescriptor.mockRejectedValue(new SafeReaderError("NOT_FOUND", 404));
    await act(async () => {
      await client.invalidateQueries({ queryKey: key });
    });
    expect(screen.queryByAltText("صفحة 1")).not.toBeInTheDocument();
    act(() => {
      client.setQueryData(key, descriptor());
    });
    expect(screen.queryByAltText("صفحة 1")).not.toBeInTheDocument();
    getDescriptor.mockResolvedValue(descriptor());
    await act(async () => {
      await client.invalidateQueries({ queryKey: key });
    });
    expect(await screen.findByAltText("صفحة 1")).toBeInTheDocument();
  });
});
