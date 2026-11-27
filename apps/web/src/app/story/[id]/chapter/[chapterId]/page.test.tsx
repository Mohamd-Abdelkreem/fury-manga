import {
  createCommentInputSchema,
  fileReportInputSchema,
} from "@fury/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { AxiosError, AxiosHeaders } from "axios";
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
import {
  publicDetailFixture,
  publicSuccessFixture,
} from "@/features/public-catalog/api/public-catalog.test-helper";
import { readerKeys } from "@/features/reader/model/reader.keys";
import { readerSessionScopeFor } from "@/features/reader/model/reader-access";
import type * as AuthHooks from "@/features/auth/hooks/auth.hooks";
import { rotateAuthGeneration } from "@/features/auth/hooks/auth.session-generation";
import {
  apiClient,
  clearAccessToken,
  setAccessToken,
} from "@/services/api/api-client";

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
  authSessionIsCurrent: () => true,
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
const defaultAdapter = apiClient.defaults.adapter;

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
    clearAccessToken();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    if (defaultAdapter !== undefined)
      apiClient.defaults.adapter = defaultAdapter;
  });

  it.each(
    (["illustrated", "text"] as const).flatMap((kind) =>
      (["createComment", "fileReport"] as const).map((operation) => ({
        kind,
        operation,
      })),
    ),
  )(
    "preserves eligible $kind drafts and recovers $operation across a Chapter revision",
    async ({ kind, operation }) => {
      const filing = operation === "fileReport";
      const inputSchema = filing
        ? fileReportInputSchema
        : createCommentInputSchema;
      const reportId = filing ? "987a1b47-6789-4567-8abc-123456789010" : null;
      stubIntersectionObserver();
      vi.stubGlobal("navigation", undefined);
      rotateAuthGeneration();
      mocks.params = { id: "example-work", chapterId: "3" };
      const client = createClient();
      const initial = kind === "text" ? textDescriptor() : descriptor();
      getDescriptor.mockResolvedValue(initial);
      const writes: string[] = [];
      const sent = Promise.withResolvers<string>();
      const release = Promise.withResolvers<undefined>();
      const receipts: string[] = [];
      let version = 1;
      const projection = {
        id: "33333333-3333-4333-8333-333333333333",
        authorName: "Reader",
        body: "Chapter discussion comment",
        createdAt: account.user.createdAt,
        likeCount: 0,
        decoration: null,
      };
      const page = (viewer: boolean) => ({
        target: {
          kind: "chapter",
          workSlug: initial.workSlug,
          chapterId: initial.chapterId,
          workId: account.user.id,
        },
        items: [
          viewer
            ? {
                ...projection,
                version,
                isOwn: false,
                liked: false,
                likeVersion: 0,
                hasActiveReport: false,
              }
            : projection,
        ],
        pagination: {
          page: 1,
          limit: 25,
          total: 1,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      });
      vi.stubGlobal("fetch", (request: Request) =>
        Promise.resolve(
          Response.json({
            ...publicSuccessFixture(page(false)),
            path: new URL(request.url).pathname,
          }),
        ),
      );
      const auth = await vi.importActual<typeof AuthHooks>(
        "@/features/auth/hooks/auth.hooks",
      );
      mocks.useSession.mockImplementation(auth.useSession);
      setAccessToken("test-chapter-session");
      let sessionStatus = 200;
      apiClient.defaults.adapter = async (config) => {
        const path = config.url ?? "";
        if (path === "/users/me") {
          const reply = {
            config,
            status: sessionStatus,
            statusText: sessionStatus === 200 ? "OK" : "Session unavailable",
            headers: new AxiosHeaders(),
            data: { ...publicSuccessFixture(account), path },
          };
          if (sessionStatus !== 200) {
            throw new AxiosError(
              "Service unavailable",
              "ERR_BAD_RESPONSE",
              config,
              undefined,
              {
                ...reply,
                data: {
                  ...publicSuccessFixture(undefined),
                  success: false,
                  statusCode: sessionStatus,
                  code:
                    sessionStatus === 403 ? "FORBIDDEN" : "SERVICE_UNAVAILABLE",
                  message: "Session unavailable",
                  path,
                },
              },
            );
          }
          return reply;
        }
        if (path.includes("/community/") && config.method !== "get") {
          const { commandId } = inputSchema.parse(
            JSON.parse(String(config.data)),
          );
          writes.push(commandId);
          sent.resolve(commandId);
          await release.promise;
          return {
            config,
            status: 201,
            statusText: "Created",
            headers: new AxiosHeaders(),
            data: {
              ...publicSuccessFixture({
                operation,
                commandId,
                commentId: projection.id,
                reportId,
                version: 1,
              }),
              statusCode: 201,
              path,
            },
          };
        }
        if (path.includes("/me/commands/")) {
          const commandId = path.split("/").at(-1);
          if (!commandId) throw new Error("Expected a command key");
          receipts.push(commandId);
          return {
            config,
            status: 200,
            statusText: "OK",
            headers: new AxiosHeaders(),
            data: {
              ...publicSuccessFixture({
                state: "committed",
                ack: {
                  operation,
                  commandId,
                  commentId: projection.id,
                  reportId,
                  version: 1,
                },
              }),
              path,
            },
          };
        }
        return Promise.resolve({
          config,
          status: 200,
          statusText: "OK",
          headers: new AxiosHeaders(),
          data: { ...publicSuccessFixture(page(true)), path },
        });
      };
      render(<ChapterReadingPage />, { wrapper: withClient(client) });
      const region = () =>
        within(screen.getByRole("region", { name: "تعليقات الفصل" }));
      const fill = async () => {
        await screen.findByRole("region", { name: "تعليقات الفصل" });
        fireEvent.change(await region().findByRole("textbox"), {
          target: { value: "Chapter draft" },
        });
        fireEvent.click(await region().findByRole("button", { name: "إبلاغ" }));
        fireEvent.change(region().getByLabelText("سبب البلاغ"), {
          target: { value: "spam" },
        });
        fireEvent.change(region().getByLabelText("وصف البلاغ"), {
          target: { value: "Chapter report draft" },
        });
      };
      await fill();
      sessionStatus = 503;
      await act(() =>
        client.refetchQueries({ queryKey: auth.AUTH_SESSION_QUERY_KEY }),
      );
      expect(await screen.findByRole("alert")).toBeVisible();
      expect(
        screen.queryByRole("region", { name: "تعليقات الفصل" }),
      ).toBeNull();
      sessionStatus = 200;
      version = 2;
      fireEvent.click(screen.getByRole("button", { name: "إعادة المحاولة" }));
      const restored = within(
        await screen.findByRole("region", { name: "تعليقات الفصل" }),
      );
      expect(await restored.findByDisplayValue("Chapter draft")).toBeVisible();
      expect(await restored.findByLabelText("وصف البلاغ")).toHaveValue(
        "Chapter report draft",
      );
      expect(restored.getByLabelText("سبب البلاغ")).toHaveValue("spam");
      expect(
        restored.getByRole("button", { name: "إرسال البلاغ" }),
      ).toBeDisabled();
      expect(
        restored.getByRole("button", { name: "راجعت أحدث نسخة" }),
      ).toBeEnabled();
      expect(writes).toEqual([]);
      const previousRegion = screen.getByRole("region", {
        name: "تعليقات الفصل",
      });
      const key = readerKeys.descriptor(
        readerSessionScopeFor(client, account.user.id),
        initial.workSlug,
        3,
      );
      const refresh = () => act(() => client.refetchQueries({ queryKey: key }));
      getDescriptor.mockResolvedValue({
        ...initial,
        contentToken: "b".repeat(64),
        chapterTitle: "Updated Chapter",
      });
      await refresh();
      await waitFor(() => expect(previousRegion).not.toBeInTheDocument());
      await waitFor(() =>
        expect(region().getByLabelText("وصف البلاغ")).toHaveValue(
          "Chapter report draft",
        ),
      );
      expect(region().getByDisplayValue("Chapter draft")).toBeVisible();
      expect(region().getByLabelText("سبب البلاغ")).toHaveValue("spam");
      expect(
        await region().findByRole("button", { name: "إرسال البلاغ" }),
      ).toBeDisabled();
      expect(
        region().getByRole("button", { name: "راجعت أحدث نسخة" }),
      ).toBeEnabled();
      if (filing) {
        fireEvent.click(
          region().getByRole("button", { name: "راجعت أحدث نسخة" }),
        );
      }
      const submitName = filing ? "إرسال البلاغ" : /إضافة تعليق|إرسال تعليق/;
      fireEvent.click(region().getByRole("button", { name: submitName }));
      const keyForCreate = await sent.promise;
      const submittedRegion = screen.getByRole("region", {
        name: "تعليقات الفصل",
      });
      getDescriptor.mockResolvedValue({
        ...initial,
        contentToken: "c".repeat(64),
        chapterTitle: "New revision",
      });
      await refresh();
      await waitFor(() => expect(submittedRegion).not.toBeInTheDocument());
      act(() => {
        release.resolve(undefined);
      });
      expect(
        await region().findByRole("button", {
          name: submitName,
        }),
      ).toBeDisabled();
      const recovery = await region().findByRole("group", {
        name: filing ? /إرسال البلاغ/ : "إرسال تعليق",
      });
      fireEvent.click(
        within(recovery).getByRole("button", { name: "تحقّق من حالة الإجراء" }),
      );
      expect(
        await region().findByText(
          filing ? "أُرسل البلاغ للمراجعة." : "نُشر تعليقك.",
        ),
      ).toBeVisible();
      if (filing) {
        expect(region().queryByLabelText("وصف البلاغ")).toBeNull();
        expect(region().getByDisplayValue("Chapter draft")).toBeVisible();
      } else {
        expect(region().getByDisplayValue("")).toBeVisible();
        expect(
          region().getByDisplayValue("Chapter report draft"),
        ).toBeVisible();
      }
      expect(receipts).toEqual([keyForCreate]);
      getDescriptor.mockRejectedValue(new SafeReaderError("NOT_FOUND", 404));
      await refresh();
      expect(
        screen.queryByRole("region", { name: "تعليقات الفصل" }),
      ).toBeNull();
      getDescriptor.mockResolvedValue(initial);
      await refresh();
      await screen.findByRole("region", { name: "تعليقات الفصل" });
      expect(await region().findByRole("textbox")).toHaveValue("");
      expect(region().queryByLabelText("وصف البلاغ")).toBeNull();

      const interrupt = async (status: 403 | 503) => {
        sessionStatus = status;
        await act(() =>
          client.refetchQueries({ queryKey: auth.AUTH_SESSION_QUERY_KEY }),
        );
        expect(await screen.findByRole("alert")).toBeVisible();
        expect(
          screen.queryByRole("region", { name: "تعليقات الفصل" }),
        ).toBeNull();
        sessionStatus = 200;
      };
      const retrySession = () => {
        fireEvent.click(screen.getByRole("button", { name: "إعادة المحاولة" }));
      };

      await fill();
      await interrupt(503);
      getDescriptor.mockRejectedValue(
        new SafeReaderError("SERVICE_UNAVAILABLE", 503),
      );
      retrySession();
      expect(await screen.findByText("تعذّر عرض الفصل")).toBeVisible();
      getDescriptor.mockResolvedValue(initial);
      fireEvent.click(screen.getByRole("button", { name: "إعادة المحاولة" }));
      await screen.findByRole("region", { name: "تعليقات الفصل" });
      expect(await region().findByDisplayValue("Chapter draft")).toBeVisible();
      expect(await region().findByLabelText("وصف البلاغ")).toHaveValue(
        "Chapter report draft",
      );

      await interrupt(503);
      getDescriptor.mockRejectedValue(new SafeReaderError("NOT_FOUND", 404));
      retrySession();
      expect(await screen.findByText("الفصل غير موجود")).toBeVisible();
      const chapterQueries = { queryKey: readerKeys.all() };
      await waitFor(() => expect(client.isFetching(chapterQueries)).toBe(0));
      getDescriptor.mockResolvedValue(initial);
      await act(() => client.refetchQueries(chapterQueries));
      await screen.findByRole("region", { name: "تعليقات الفصل" });
      expect(await region().findByRole("textbox")).toHaveValue("");
      expect(region().queryByLabelText("وصف البلاغ")).toBeNull();

      await fill();
      await interrupt(503);
      const originalUrl = window.location.href;
      window.history.pushState(null, "", "/story/example-work");
      window.history.replaceState(null, "", originalUrl);
      retrySession();
      await screen.findByRole("region", { name: "تعليقات الفصل" });
      expect(await region().findByRole("textbox")).toHaveValue("");
      expect(region().queryByLabelText("وصف البلاغ")).toBeNull();

      await fill();
      await interrupt(403);
      retrySession();
      await screen.findByRole("region", { name: "تعليقات الفصل" });
      expect(await region().findByRole("textbox")).toHaveValue("");
      expect(region().queryByLabelText("وصف البلاغ")).toBeNull();
      await fill();
      act(() => {
        client.setQueryData(["auth", "session"], {
          user: {
            ...account.user,
            id: projection.id,
            email: "other@example.test",
          },
        });
      });
      await waitFor(() =>
        expect(region().getByRole("textbox")).toHaveValue(""),
      );
      expect(region().queryByLabelText("وصف البلاغ")).toBeNull();
      expect(writes).toEqual([keyForCreate]);
    },
  );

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
