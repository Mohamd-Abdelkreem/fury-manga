import { readerKeys } from "../model/reader.keys";
import { readerSessionScopeFor } from "../model/reader-access";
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
import { usersApi } from "@/features/users/api/users.api";
import { clearAccessToken } from "@/services/api/api-client";

import type {
  AuthUserData,
  ReaderDescriptor,
  ReaderProgress,
} from "@fury/contracts";

import { readerApi, SafeReaderError } from "../api/reader.api";
import {
  IllustratedChapterReader,
  type IllustratedReadingMode,
} from "./IllustratedChapterReader";

const account: AuthUserData = {
  user: {
    id: "1b3d904e-a46c-4dd8-9cb7-d0767546ea95",
    fullName: "Journey Reader",
    email: "reader@example.test",
    role: "USER",
    status: "ACTIVE",
    emailVerifiedAt: "2026-11-04T10:00:00.000Z",
    createdAt: "2026-11-04T10:00:00.000Z",
    updatedAt: "2026-11-04T10:00:00.000Z",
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
      {
        pageId: "00000000-0000-4000-8000-000000000002",
        assetId: "10000000-0000-4000-8000-000000000002",
        width: 600,
        height: 800,
        byteLength: 4,
      },
    ],
  },
});

const acknowledged: ReaderProgress = {
  state: "saved",
  chapterId: "22222222-2222-4222-8222-222222222222",
  workSlug: "example-work",
  version: 4,
  lastCommandId: "44444444-4444-4444-8444-444444444444",
  locator: {
    kind: "illustrated",
    pageId: "00000000-0000-4000-8000-000000000002",
    assetId: "10000000-0000-4000-8000-000000000002",
    offset: 0.8,
  },
  percentage: 90,
  completedAt: null,
  updatedAt: "2026-11-04T10:00:00.000Z",
  anchorStatus: "valid",
};

const createClient = (): QueryClient => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  client.setQueryDefaults(["reader"], { gcTime: Infinity });
  client.setQueryData(["auth", "session"], account);
  client.setQueryData(
    readerKeys.descriptor(
      readerSessionScopeFor(client, account.user.id),
      "example-work",
      3,
    ),
    descriptor(),
  );
  return client;
};

const withClient = (client: QueryClient) => {
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return Wrapper;
};

const renderReader = (
  client: QueryClient,
  mode: IllustratedReadingMode,
  current: ReaderDescriptor | null = descriptor(),
  restoration: Partial<
    Pick<
      Parameters<typeof IllustratedChapterReader>[0],
      | "restoredPageIndex"
      | "restoredOffset"
      | "anchor"
      | "contentToken"
      | "acknowledged"
    >
  > = {},
) =>
  render(
    <IllustratedChapterReader
      descriptor={current}
      mode={mode}
      {...restoration}
    />,
    { wrapper: withClient(client) },
  );

let live: Set<string>;
let sequence: number;
let getPageContent: MockInstance<typeof readerApi.getPageContent>;
let intersection: IntersectionObserverCallback | null = null;
let notifyResize: (() => void) | null = null;
let scrollTo: MockInstance<Window["scrollTo"]> | null = null;

const PAGE_HEIGHT = 1350;

const pageRect = (index: number): DOMRect => {
  const top = index * PAGE_HEIGHT;
  return {
    top,
    bottom: top + PAGE_HEIGHT,
    height: PAGE_HEIGHT,
    left: 0,
    right: 900,
    width: 900,
    x: 0,
    y: top,
    toJSON: () => ({}),
  };
};

beforeEach(() => {
  live = new Set();
  sequence = 0;
  intersection = null;
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        notifyResize = callback;
      }
      observe() {}
      disconnect() {}
      unobserve() {}
    },
  );
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: IntersectionObserverCallback) {
        intersection = callback;
      }
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return [];
      }
    },
  );
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
    function (this: Element) {
      const parent = this.parentElement;
      const index = parent === null ? 0 : [...parent.children].indexOf(this);
      return pageRect(index);
    },
  );
  scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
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
  getPageContent = vi.spyOn(readerApi, "getPageContent").mockResolvedValue({
    bytes: new Blob([new Uint8Array(4)], { type: "image/png" }),
    contentType: "image/png",
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  clearAccessToken();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("illustrated chapter reader", () => {
  it("renders the protected pages of the descriptor", async () => {
    const client = createClient();
    renderReader(client, "full");

    await waitFor(() => {
      expect(screen.getAllByRole("img")).toHaveLength(2);
    });
    expect(screen.getByAltText("صفحة 1")).toBeInTheDocument();
    expect(screen.getByAltText("صفحة 2")).toBeInTheDocument();
  });

  it("reads the page bytes through the protected reader boundary", async () => {
    const client = createClient();
    renderReader(client, "full");

    await waitFor(() => {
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
    });
  });

  it("returns the reader to the acknowledged page and advances nothing", async () => {
    const save = vi.spyOn(readerApi, "saveProgress").mockResolvedValue({
      outcome: "saved",
      progress: acknowledged,
    });
    const client = createClient();
    const { container } = renderReader(client, "full", descriptor(), {
      restoredPageIndex: 1,
      restoredOffset: 0.8,
      anchor: "valid",
      contentToken: "a".repeat(64),
      acknowledged,
    });

    const restoredImage = await screen.findByAltText("صفحة 2");
    expect(restoredImage).toHaveAttribute("loading", "eager");
    expect(await screen.findByAltText("صفحة 1")).toHaveAttribute(
      "loading",
      "lazy",
    );
    fireEvent.load(restoredImage);
    await waitFor(() => {
      expect(scrollTo).toHaveBeenCalledWith({
        top: 1350 + 0.8 * 1350 - window.innerHeight,
        behavior: "instant",
      });
    });

    // The restored place is displayed, and that display is not reading.
    const pages = container.querySelectorAll('[class*="pageImageWrapper"]');
    intersection?.(
      [
        {
          isIntersecting: true,
          target: pages.item(1),
        } as unknown as IntersectionObserverEntry,
      ],
      {} as IntersectionObserver,
    );
    vi.useFakeTimers();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(save).not.toHaveBeenCalled();
  });

  it("saves the deliberate movement that leaves the restored place", async () => {
    const save = vi.spyOn(readerApi, "saveProgress").mockResolvedValue({
      outcome: "saved",
      progress: acknowledged,
    });
    const client = createClient();
    renderReader(client, "full", descriptor(), {
      restoredPageIndex: 1,
      restoredOffset: 0.8,
      anchor: "valid",
      contentToken: "a".repeat(64),
      acknowledged,
    });
    fireEvent.load(await screen.findByAltText("صفحة 2"));
    await waitFor(() => {
      expect(scrollTo).toHaveBeenCalled();
    });

    fireEvent.load(await screen.findByAltText("صفحة 1"));
    vi.spyOn(window, "scrollY", "get").mockReturnValue(250);
    fireEvent.wheel(window, { deltaY: 250 });
    fireEvent.scroll(window);

    await waitFor(() => {
      expect(save).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(
        screen.getByRole("status", { name: "حالة حفظ موضع القراءة" }),
      ).toHaveTextContent("حُفظ موضع القراءة");
    });
  });

  it("keeps the single mode on one page and offers the neighbouring pages", async () => {
    const client = createClient();
    renderReader(client, "single");

    await waitFor(() => {
      expect(screen.getAllByRole("img")).toHaveLength(1);
    });
    expect(screen.getByText("الصفحة 1 من 2")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "التالي" }));
    expect(screen.getByText("الصفحة 2 من 2")).toBeInTheDocument();
  });

  it("offers a deliberate retry for a page that cannot be read", async () => {
    const client = createClient();
    getPageContent.mockRejectedValueOnce(
      new SafeReaderError("SERVICE_UNAVAILABLE", 503, "reader-request"),
    );
    renderReader(client, "full");

    await waitFor(() => {
      expect(screen.getByText("تعذر تحميل صفحة الفصل.")).toBeInTheDocument();
    });
    const retry = screen.getByRole("button", { name: "إعادة المحاولة" });
    expect(retry).toBeInTheDocument();

    fireEvent.click(retry);
    await waitFor(() => {
      expect(
        screen.queryByText("تعذر تحميل صفحة الفصل."),
      ).not.toBeInTheDocument();
    });
  });

  it("shows the loading state of the Chapter while the descriptor is not there", () => {
    const client = createClient();
    renderReader(client, "full", null);

    expect(screen.getByRole("status")).toHaveTextContent("جاري تحميل الفصل...");
  });

  it("never asks for a public media address", async () => {
    const client = createClient();
    renderReader(client, "full");

    await waitFor(() => {
      expect(screen.getAllByRole("img")).toHaveLength(2);
    });
    for (const image of screen.getAllByRole("img")) {
      expect(image.getAttribute("src")).toMatch(/^blob:/u);
    }
  });
  it.each(["full", "single"] as const)(
    "preserves a tall nonfirst page through live reflow in %s mode",
    async (mode) => {
      let pageHeight = 2000;
      let width = 900;
      let offset = 0;
      vi.stubGlobal("innerHeight", 800);
      vi.spyOn(window, "scrollY", "get").mockImplementation(() => offset);
      scrollTo?.mockImplementation((options: ScrollToOptions | number) => {
        if (typeof options === "object") offset = options.top ?? offset;
      });
      vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
        function (this: Element) {
          const index = Number(this.getAttribute("data-reader-page") ?? 0);
          const top = (mode === "full" ? index * pageHeight : 0) - offset;
          return {
            top,
            bottom: top + pageHeight,
            height: pageHeight,
            width,
            left: 0,
            right: width,
            x: 0,
            y: top,
            toJSON: () => ({}),
          };
        },
      );
      const save = vi
        .spyOn(readerApi, "saveProgress")
        .mockResolvedValue({ outcome: "saved", progress: acknowledged });
      const open = vi.spyOn(readerApi, "recordOpen").mockResolvedValue({
        visitId: "77777777-7777-4777-8777-777777777777",
        occurredAt: "2026-11-04T10:00:00.000Z",
      });
      renderReader(createClient(), mode, descriptor(), {
        restoredPageIndex: 1,
        restoredOffset: 0.8,
        anchor: "valid",
        acknowledged,
        contentToken: "a".repeat(64),
      });
      const image = await screen.findByAltText("صفحة 2");
      width = 850;
      fireEvent.resize(window);
      expect(save).not.toHaveBeenCalled();
      expect(open).not.toHaveBeenCalled();
      vi.useFakeTimers();
      fireEvent.load(image);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1000);
      });
      offset = (mode === "full" ? 2000 : 0) + 800;
      fireEvent.scroll(window);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1000);
      });
      const writes = save.mock.calls.length;
      const visits = open.mock.calls.length;
      for (const [nextHeight, nextWidth, viewport] of [
        [1000, 450, 800],
        [1000, 450, 600],
        [2400, 1080, 900],
        [1800, 810, 700],
      ]) {
        pageHeight = nextHeight ?? 2000;
        width = nextWidth ?? 900;
        vi.stubGlobal("innerHeight", viewport);
        act(() => {
          notifyResize?.();
        });
        fireEvent.resize(window);
        await act(async () => {
          await vi.advanceTimersByTimeAsync(1000);
        });
        expect(offset).toBe(
          (mode === "full" ? pageHeight : 0) + 0.4 * pageHeight,
        );
        expect(save).toHaveBeenCalledTimes(writes);
        expect(open).toHaveBeenCalledTimes(visits);
      }
      offset += 100;
      fireEvent.wheel(window, { deltaY: 100 });
      fireEvent.scroll(window);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1000);
      });
      expect(save.mock.calls.length).toBeGreaterThan(writes);
    },
  );
  it("saves the full loaded visible set and ignores geometry-only changes", async () => {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
      function (this: Element) {
        const index = Number(this.getAttribute("data-reader-page") ?? 0);
        return {
          left: 0,
          right: 900,
          width: 900,
          x: 0,
          toJSON: () => ({}),
          top: index * 400,
          bottom: (index + 1) * 400,
          height: 400,
          y: index * 400,
        };
      },
    );
    vi.stubGlobal("innerHeight", 800);
    const save = vi
      .spyOn(readerApi, "saveProgress")
      .mockResolvedValue({ outcome: "saved", progress: acknowledged });
    vi.spyOn(readerApi, "recordOpen").mockResolvedValue({
      visitId: "77777777-7777-4777-8777-777777777777",
      occurredAt: "2026-11-04T10:00:00.000Z",
    });
    renderReader(createClient(), "full", descriptor(), {
      contentToken: "a".repeat(64),
      acknowledged: { state: "none" },
    });
    const first = await screen.findByAltText("صفحة 1");
    const second = await screen.findByAltText("صفحة 2");
    vi.useFakeTimers();
    fireEvent.scroll(window);
    expect(save).not.toHaveBeenCalled();
    fireEvent.load(second);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    // A displayed neighbor cannot stand in for the leading wrapper.
    expect(save).not.toHaveBeenCalled();
    fireEvent.load(first);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0]?.[3]).toMatchObject({
      position: { pageId: "00000000-0000-4000-8000-000000000001" },
      readingEdge: {
        pageId: "00000000-0000-4000-8000-000000000002",
        fraction: 1,
      },
      approximatePercentage: 100,
    });
    vi.stubGlobal("innerHeight", 400);
    fireEvent.resize(window);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(save).toHaveBeenCalledTimes(1);
    vi.spyOn(window, "scrollY", "get").mockReturnValue(100);
    fireEvent.wheel(window, { deltaY: 100 });
    fireEvent.scroll(window);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(save).toHaveBeenCalledTimes(2);
    expect(save.mock.calls[1]?.[3]).toMatchObject({
      approximatePercentage: 50,
    });
  });

  it("waits for the single-page target display before saving its identity", async () => {
    const save = vi
      .spyOn(readerApi, "saveProgress")
      .mockResolvedValue({ outcome: "saved", progress: acknowledged });
    vi.spyOn(readerApi, "recordOpen").mockResolvedValue({
      visitId: "77777777-7777-4777-8777-777777777777",
      occurredAt: "2026-11-04T10:00:00.000Z",
    });
    renderReader(createClient(), "single", descriptor(), {
      contentToken: "a".repeat(64),
      acknowledged: { state: "none" },
    });
    fireEvent.load(await screen.findByAltText("صفحة 1"));
    await waitFor(() => {
      expect(save).toHaveBeenCalledTimes(1);
    });
    fireEvent.click(screen.getByRole("button", { name: "التالي" }));
    const target = await screen.findByAltText("صفحة 2");
    expect(save).toHaveBeenCalledTimes(1);
    fireEvent.load(target);
    await waitFor(() => {
      expect(save).toHaveBeenCalledTimes(2);
    });
    expect(save.mock.calls[1]?.[3]).toMatchObject({
      position: { pageId: "00000000-0000-4000-8000-000000000002" },
      readingEdge: { pageId: "00000000-0000-4000-8000-000000000002" },
    });
  });

  it("counts useful resumed display beyond page one only after foreground load", async () => {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
      function (this: Element) {
        const index = Number(this.getAttribute("data-reader-page") ?? 0);
        return {
          left: 0,
          right: 900,
          width: 900,
          x: 0,
          toJSON: () => ({}),
          top: (index - 1) * 400,
          bottom: index * 400,
          height: 400,
          y: (index - 1) * 400,
        };
      },
    );
    let visibility: DocumentVisibilityState = "hidden";
    vi.spyOn(document, "visibilityState", "get").mockImplementation(
      () => visibility,
    );
    const open = vi.spyOn(readerApi, "recordOpen").mockResolvedValue({
      visitId: "77777777-7777-4777-8777-777777777777",
      occurredAt: "2026-11-04T10:00:00.000Z",
    });
    const save = vi.spyOn(readerApi, "saveProgress");
    renderReader(createClient(), "full", descriptor(), {
      restoredPageIndex: 1,
      restoredOffset: 0.8,
      anchor: "valid",
      contentToken: "a".repeat(64),
      acknowledged,
    });
    const target = await screen.findByAltText("صفحة 2");
    vi.useFakeTimers();
    fireEvent.load(target);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(open).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
    visibility = "visible";
    fireEvent(document, new Event("visibilitychange"));
    await act(async () => {
      await Promise.resolve();
    });
    expect(open).toHaveBeenCalledTimes(1);
    expect(save).not.toHaveBeenCalled();
  });
  it("preserves the page reached after restoration through both mode changes", async () => {
    const current = descriptor();
    const save = vi.spyOn(readerApi, "saveProgress").mockResolvedValue({
      outcome: "saved",
      progress: { ...acknowledged, version: 5 },
    });
    vi.spyOn(readerApi, "recordOpen").mockResolvedValue({
      visitId: "77777777-7777-4777-8777-777777777777",
      occurredAt: "2026-11-04T10:00:00.000Z",
    });
    const props = {
      descriptor: current,
      restoredPageIndex: 1,
      restoredOffset: 0.8,
      anchor: "valid" as const,
      contentToken: current.contentToken,
      acknowledged,
    };
    const view = render(<IllustratedChapterReader {...props} mode="single" />, {
      wrapper: withClient(createClient()),
    });
    fireEvent.load(await screen.findByAltText("صفحة 2"));
    fireEvent.click(screen.getByRole("button", { name: "السابق" }));
    fireEvent.load(await screen.findByAltText("صفحة 1"));
    await waitFor(() => {
      expect(save).toHaveBeenCalledTimes(1);
    });
    vi.useFakeTimers();
    view.rerender(<IllustratedChapterReader {...props} mode="full" />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(40);
    });
    view.rerender(<IllustratedChapterReader {...props} mode="single" />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(screen.getByText("الصفحة 1 من 2")).toBeInTheDocument();
    expect(save).toHaveBeenCalledTimes(1);
  });
  it("prioritizes a cold jump outside the initial window without claiming undisplayed reading", async () => {
    let firstVisibleIndex = 0;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
      function (this: Element) {
        const index = Number(this.getAttribute("data-reader-page") ?? 0);
        const top = (index - firstVisibleIndex) * PAGE_HEIGHT;
        return {
          top,
          bottom: top + PAGE_HEIGHT,
          height: PAGE_HEIGHT,
          left: 0,
          right: 900,
          width: 900,
          x: 0,
          y: top,
          toJSON: () => ({}),
        };
      },
    );
    const current = descriptor();
    const longChapter: ReaderDescriptor = {
      ...current,
      content: {
        contentType: "illustrated",
        pages: Array.from({ length: 12 }, (_, index) => ({
          pageId: `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
          assetId: `10000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
          width: 600,
          height: 800,
          byteLength: 4,
        })),
      },
    };
    const save = vi
      .spyOn(readerApi, "saveProgress")
      .mockResolvedValue({ outcome: "saved", progress: acknowledged });
    vi.spyOn(readerApi, "recordOpen").mockResolvedValue({
      visitId: "77777777-7777-4777-8777-777777777777",
      occurredAt: "2026-11-04T10:00:00.000Z",
    });
    const view = renderReader(createClient(), "full", longChapter, {
      contentToken: current.contentToken,
      acknowledged: { state: "none" },
    });
    fireEvent.load(await screen.findByAltText("صفحة 1"));
    await waitFor(() => {
      expect(save).toHaveBeenCalledTimes(1);
    });
    firstVisibleIndex = 11;
    vi.spyOn(window, "scrollY", "get").mockReturnValue(11 * PAGE_HEIGHT);
    fireEvent.wheel(window, { deltaY: 11 * PAGE_HEIGHT });
    fireEvent.scroll(window);
    const target = await screen.findByAltText("صفحة 12");
    expect(save).toHaveBeenCalledTimes(1);
    fireEvent.load(target);
    await waitFor(() => {
      expect(save).toHaveBeenCalledTimes(2);
    });
    expect(save.mock.calls[1]?.[3]).toMatchObject({
      position: { pageId: "00000000-0000-4000-8000-000000000012" },
    });
    expect(live.size).toBeLessThanOrEqual(20);
    view.unmount();
    expect(live.size).toBe(0);
  });
});

it("reserves intrinsic geometry and retires failed display URLs before deliberate retry", async () => {
  const save = vi.spyOn(readerApi, "saveProgress");
  const open = vi.spyOn(readerApi, "recordOpen").mockResolvedValue({
    visitId: "77777777-7777-4777-8777-777777777777",
    occurredAt: "2026-11-15T00:00:00Z",
  });
  const client = createClient();
  const view = renderReader(client, "full");
  const failedImage = await screen.findByAltText("صفحة 1");
  const oldUrl = failedImage.getAttribute("src");
  expect(failedImage).toHaveAttribute("width", "600");
  expect(failedImage).toHaveAttribute("height", "800");
  expect(failedImage.closest("[data-reader-page]")).toHaveStyle({
    aspectRatio: "600 / 800",
  });
  fireEvent.error(failedImage);
  expect(await screen.findByText("تعذر تحميل صفحة الفصل.")).toBeInTheDocument();
  expect(live.has(oldUrl ?? "")).toBe(false);
  fireEvent.load(failedImage);
  expect(open).not.toHaveBeenCalled();
  expect(save).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "إعادة المحاولة" }));
  await waitFor(() => {
    expect(screen.getByAltText("صفحة 1").getAttribute("src")).not.toBe(oldUrl);
  });
  expect(open).not.toHaveBeenCalled();
  fireEvent.load(screen.getByAltText("صفحة 1"));
  await waitFor(() => {
    expect(open).toHaveBeenCalledTimes(1);
  });
  view.unmount();
  expect(live.size).toBe(0);
});
