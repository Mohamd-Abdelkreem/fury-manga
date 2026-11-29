import { readerKeys } from "@/features/reader/model/reader.keys";
import { readerSessionScopeFor } from "@/features/reader/model/reader-access";
import {
  DEFAULT_READER_PREFERENCES,
  READER_PREFERENCES_KEY,
} from "@/features/reader/model/reader.preferences";
import {
  cleanup,
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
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

import type {
  AuthUserData,
  ReaderProgress,
  StructuredTextDocument,
} from "@fury/contracts";

import { publicCatalogApi } from "@/features/public-catalog/api/public-catalog.api";
import { publicDetailFixture } from "@/features/public-catalog/api/public-catalog.test-helper";
import { readerApi } from "@/features/reader/api/reader.api";

import {
  TextChapterReader,
  type TextChapterIdentity,
} from "./TextChapterReader";

vi.mock("../TextDiscussion/TextDiscussion", () => ({
  TextDiscussion: ({
    target,
  }: {
    target: { workSlug: string; chapterId: string };
  }) => (
    <div data-testid="discussion-target">
      {target.workSlug}/{target.chapterId}
    </div>
  ),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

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

const identity: TextChapterIdentity = {
  workId: "city-of-amber",
  chapterId: "f17b8a12-256d-4cca-8494-e04fef9ec1c9",
  workTitle: "City of Amber",
  authorName: "Author Name",
  chapterNumber: 3,
  chapterTitle: "The Gate",
  previousChapter: { chapterNumber: 2, title: "The Road" },
  nextChapter: { chapterNumber: 4, title: "The Market" },
};

const document: StructuredTextDocument = {
  version: 1,
  blocks: [
    { type: "heading", level: 2, text: "The Gate" },
    {
      type: "paragraph",
      content: [
        { text: "Bold", bold: true },
        { text: "Italic", italic: true },
        { text: "Read", href: "/story/city-of-amber" },
        { text: "Outside", href: "https://attacker.example" },
      ],
    },
    { type: "list", ordered: false, items: ["First"] },
  ],
};

const blocks = [
  { index: 0, digest: "a".repeat(64) },
  { index: 1, digest: "b".repeat(64) },
  { index: 2, digest: "c".repeat(64) },
];

const acknowledged: ReaderProgress = {
  state: "saved",
  chapterId: "22222222-2222-4222-8222-222222222222",
  workSlug: "city-of-amber",
  version: 3,
  lastCommandId: "44444444-4444-4444-8444-444444444444",
  locator: {
    kind: "text",
    documentDigest: "d".repeat(64),
    blockIndex: 0,
    blockDigest: "a".repeat(64),
    offset: 1,
  },
  percentage: 12,
  completedAt: null,
  updatedAt: "2026-11-04T10:00:00.000Z",
  anchorStatus: "valid",
};

const renderReader = (
  overrides: Partial<Parameters<typeof TextChapterReader>[0]> = {},
  session?: AuthUserData,
): ReturnType<typeof render> => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  client.setQueryDefaults(readerKeys.all(), { gcTime: Infinity });
  if (session !== undefined) {
    client.setQueryData(["auth", "session"], session);
    client.setQueryData(
      readerKeys.descriptor(
        readerSessionScopeFor(client, session.user.id),
        identity.workId,
        3,
      ),
      {
        workSlug: identity.workId,
        workTitle: identity.workTitle,
        workType: "novel",
        authorName: null,
        chapterId: "22222222-2222-4222-8222-222222222222",
        chapterNumber: 3,
        chapterTitle: identity.chapterTitle,
        contentToken: "a".repeat(64),
        previousChapter: null,
        nextChapter: null,
        content: {
          contentType: "text",
          document,
          documentDigest: "d".repeat(64),
          blocks,
        },
      },
    );
  }
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(
    <TextChapterReader
      identity={identity}
      textDocument={document}
      blocks={blocks}
      anchor="none"
      restoredBlockIndex={null}
      restoredOffset={null}
      documentDigest={"d".repeat(64)}
      contentToken={"a".repeat(64)}
      acknowledged={null}
      {...overrides}
    />,
    { wrapper: Wrapper },
  );
};

const rect = (top: number, height: number): DOMRect => ({
  top,
  bottom: top + height,
  height,
  left: 0,
  right: 800,
  width: 800,
  x: 0,
  y: top,
  toJSON: () => ({}),
});

let blockShift = 0;
let scrollTo: MockInstance<Window["scrollTo"]> | null = null;

const settleRestoration = async () => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
  for (
    let frame = 0;
    frame < 8 && (scrollTo?.mock.calls.length ?? 0) === 0;
    frame += 1
  ) {
    await act(async () => {
      vi.advanceTimersToNextFrame();
      await Promise.resolve();
    });
  }
  expect(scrollTo).toHaveBeenCalled();
  for (let frame = 0; frame < 2; frame += 1) {
    await act(async () => {
      vi.advanceTimersToNextFrame();
      await Promise.resolve();
    });
  }
};

beforeEach(() => {
  vi.spyOn(publicCatalogApi, "listChapters").mockResolvedValue(
    publicDetailFixture("city-of-amber").chapters,
  );
  window.localStorage.clear();
  blockShift = 0;
  vi.stubGlobal("innerHeight", 800);
  // The content region reports its geometry to the reader, so the layout of the
  // content is observed like a browser observes it.
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private readonly callback: ResizeObserverCallback) {}
      observe(target: Element) {
        this.callback([], this);
        void target;
      }
      unobserve() {}
      disconnect() {}
    },
  );
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
    function (this: Element) {
      const parent = this.parentElement;
      const index = parent === null ? 0 : [...parent.children].indexOf(this);
      const top = index * 100 - blockShift;
      return {
        top,
        bottom: top + 100,
        height: 100,
        left: 0,
        right: 800,
        width: 800,
        x: 0,
        y: top,
        toJSON: () => ({}),
      };
    },
  );
  scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("TextChapterReader", () => {
  it("passes the protected Chapter UUID and Work slug into its discussion", () => {
    renderReader();
    expect(screen.getByTestId("discussion-target")).toHaveTextContent(
      "city-of-amber/f17b8a12-256d-4cca-8494-e04fef9ec1c9",
    );
  });

  it("names the protected identity of the requested Chapter", () => {
    renderReader();

    expect(
      screen.getByRole("heading", { level: 1, name: /الفصل 3: The Gate/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "City of Amber" })).toHaveAttribute(
      "href",
      "/story/city-of-amber",
    );
    expect(screen.getByRole("link", { name: /السابق: 2/ })).toHaveAttribute(
      "href",
      "/story/city-of-amber/chapter/02",
    );
    expect(screen.getByRole("link", { name: /التالي: 4/ })).toHaveAttribute(
      "href",
      "/story/city-of-amber/chapter/04",
    );
    expect(
      screen.getByRole("link", { name: "العودة إلى تفاصيل العمل" }),
    ).toHaveAttribute("href", "/story/city-of-amber");
  });

  it("renders the canonical document of the protected Chapter", () => {
    const { container } = renderReader();

    expect(
      screen.getByRole("heading", { level: 2, name: "The Gate" }),
    ).toBeInTheDocument();
    expect(container.querySelector("strong")).not.toBeNull();
    expect(container.querySelector("em")).not.toBeNull();
    expect(container.querySelector("ul")).not.toBeNull();
    expect(screen.getByRole("link", { name: "Read" })).toHaveAttribute(
      "href",
      "/story/city-of-amber",
    );
    expect(
      screen.queryByRole("link", { name: "Outside" }),
    ).not.toBeInTheDocument();
    expect(container.querySelector("blockquote")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("script")).toBeNull();
  });

  it("measures the position inside the canonical content region only", async () => {
    const { container } = renderReader();
    const article = container.querySelector("article");
    if (article === null) throw new Error("The article is missing");
    article.getBoundingClientRect = () => rect(0, 1600);
    for (const [index, child] of [...article.children].entries()) {
      child.getBoundingClientRect = () => rect(index * 100, 100);
    }
    window.dispatchEvent(new Event("scroll"));

    await waitFor(() => {
      expect(screen.getByRole("progressbar")).toHaveAttribute("value", "100");
    });
  });

  it("records the deliberate visit when the protected content is displayed", async () => {
    const open = vi.spyOn(readerApi, "recordOpen").mockResolvedValue({
      visitId: "77777777-7777-4777-8777-777777777777",
      occurredAt: "2026-11-04T10:00:00.000Z",
    });
    const { container } = renderReader({}, account);
    const article = container.querySelector("article");
    if (article === null) throw new Error("The article is missing");
    article.getBoundingClientRect = () => rect(0, 1600);
    for (const [index, child] of [...article.children].entries()) {
      child.getBoundingClientRect = () => rect(index * 100, 100);
    }
    window.dispatchEvent(new Event("scroll"));

    await waitFor(() => {
      expect(open).toHaveBeenCalledTimes(1);
    });
  });

  it("returns the reader to the acknowledged block and advances nothing", async () => {
    const save = vi.spyOn(readerApi, "saveProgress").mockResolvedValue({
      outcome: "saved",
      progress: {
        state: "saved",
        chapterId: "22222222-2222-4222-8222-222222222222",
        workSlug: "city-of-amber",
        version: 3,
        lastCommandId: "44444444-4444-4444-8444-444444444444",
        locator: {
          kind: "text",
          documentDigest: "d".repeat(64),
          blockIndex: 1,
          blockDigest: "b".repeat(64),
          offset: 0.5,
        },
        percentage: 40,
        completedAt: null,
        updatedAt: "2026-11-04T10:00:00.000Z",
        anchorStatus: "valid",
      },
    });
    vi.useFakeTimers();
    renderReader(
      {
        anchor: "valid",
        restoredBlockIndex: 1,
        restoredOffset: 0.5,
        acknowledged,
      },
      account,
    );

    await settleRestoration();
    expect(scrollTo).toHaveBeenCalledWith({ top: 100, behavior: "instant" });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(save).not.toHaveBeenCalled();
  });

  it("saves the deliberate movement that leaves the restored place", async () => {
    const save = vi.spyOn(readerApi, "saveProgress").mockResolvedValue({
      outcome: "saved",
      progress: {
        state: "saved",
        chapterId: "22222222-2222-4222-8222-222222222222",
        workSlug: "city-of-amber",
        version: 3,
        lastCommandId: "44444444-4444-4444-8444-444444444444",
        locator: {
          kind: "text",
          documentDigest: "d".repeat(64),
          blockIndex: 1,
          blockDigest: "b".repeat(64),
          offset: 0.5,
        },
        percentage: 40,
        completedAt: null,
        updatedAt: "2026-11-04T10:00:00.000Z",
        anchorStatus: "valid",
      },
    });
    vi.useFakeTimers();
    renderReader(
      {
        anchor: "valid",
        restoredBlockIndex: 1,
        restoredOffset: 0.5,
        acknowledged,
      },
      account,
    );
    await settleRestoration();
    expect(scrollTo).toHaveBeenCalled();
    // The reader moves to another place of the canonical content.
    blockShift = 150;
    vi.spyOn(window, "scrollY", "get").mockReturnValue(250);
    act(() => {
      window.dispatchEvent(new WheelEvent("wheel", { deltaY: 250 }));
      window.dispatchEvent(new Event("scroll"));
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("keeps the reader preferences local and resettable", async () => {
    window.localStorage.setItem(
      READER_PREFERENCES_KEY,
      JSON.stringify({ fontSize: 22, lineHeight: 2.3 }),
    );
    renderReader();

    await screen.findByText("22px");
    fireEvent.click(screen.getByRole("button", { name: "تكبير حجم الخط" }));
    await waitFor(() => {
      expect(
        JSON.parse(window.localStorage.getItem(READER_PREFERENCES_KEY) ?? "{}"),
      ).toMatchObject({ fontSize: 23, lineHeight: 2.3 });
    });
    fireEvent.click(
      screen.getByRole("button", { name: "الإعدادات الافتراضية" }),
    );
    await waitFor(() => {
      expect(
        JSON.parse(window.localStorage.getItem(READER_PREFERENCES_KEY) ?? "{}"),
      ).toEqual(DEFAULT_READER_PREFERENCES);
    });
  });

  it("persists no private content in the browser", async () => {
    renderReader();

    await screen.findByText("19px");
    await waitFor(() => {
      expect(
        window.localStorage.getItem(READER_PREFERENCES_KEY),
      ).not.toBeNull();
    });
    expect(window.localStorage.getItem(READER_PREFERENCES_KEY)).not.toContain(
      "The Gate",
    );
    expect(window.localStorage.length).toBe(1);
  });

  it("shows the honest failure state", () => {
    renderReader({ viewState: "error" });
    expect(screen.getByText("تعذّر عرض الفصل")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "إعادة المحاولة" }),
    ).toBeInTheDocument();
  });

  it("shows the honest unavailable state", () => {
    renderReader({ viewState: "unavailable" });
    expect(screen.getByText("الفصل غير متاح حاليًا")).toBeInTheDocument();
  });

  it("describes the completion as saved in the account", () => {
    renderReader();
    expect(
      screen.getByRole("status", { name: "حالة حفظ موضع القراءة" }),
    ).toHaveTextContent("يُحفظ");
    expect(
      screen.getByRole("status", { name: "حالة حفظ موضع القراءة" }),
    ).not.toHaveTextContent("هذه الجلسة");
  });

  it("claims the completion only after the server acknowledged it", () => {
    renderReader({
      acknowledged: {
        state: "saved",
        chapterId: "22222222-2222-4222-8222-222222222222",
        workSlug: "city-of-amber",
        version: 3,
        lastCommandId: "55555555-5555-4555-8555-555555555555",
        locator: {
          kind: "text",
          documentDigest: "d".repeat(64),
          blockIndex: 0,
          blockDigest: "a".repeat(64),
          offset: 0.25,
        },
        percentage: 100,
        completedAt: "2026-11-04T10:00:00.000Z",
        updatedAt: "2026-11-04T10:00:00.000Z",
        anchorStatus: "valid",
      },
    });
    expect(
      screen.getByRole("status", { name: "حالة حفظ موضع القراءة" }),
    ).toHaveTextContent("اكتمل الفصل");
  });

  it("does not render advertisement placements inside the reader", () => {
    const { container } = renderReader();
    expect(container.querySelector("[data-ad-placement]")).toBeNull();
  });
});
