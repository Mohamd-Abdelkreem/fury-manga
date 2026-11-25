import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import ChapterReadingPage from "@/app/story/[id]/chapter/[chapterId]/page";
import { ChapterList } from "./components/ChapterList/ChapterList";
import { publicDetailFixture } from "@/features/public-catalog/api/public-catalog.test-helper";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReaderDescriptor } from "@fury/contracts";

import { readerApi } from "@/features/reader/api/reader.api";

const navigation = vi.hoisted(() => ({
  params: { id: "1", chapterId: "1" },
  push: vi.fn(),
  replace: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useParams: () => navigation.params,
  usePathname: () =>
    `/story/${navigation.params.id}/chapter/${navigation.params.chapterId}`,
  useRouter: () => ({ push: navigation.push, replace: navigation.replace }),
}));
vi.mock("@/features/auth/hooks/auth.hooks", () => ({
  useSession: () => ({
    data: {
      user: {
        id: "1b3d904e-a46c-4dd8-9cb7-d0767546ea95",
        fullName: "Reader",
        email: "reader@example.com",
        role: "USER",
        status: "ACTIVE",
        emailVerifiedAt: "2026-08-18T00:00:00.000Z",
      },
    },
    error: null,
    isPending: false,
    isFetched: true,
    isError: false,
  }),
  AUTH_SESSION_QUERY_KEY: ["auth", "session"],
}));
vi.mock("@/features/public-catalog/hooks/public-catalog.hooks", () => ({
  usePublicCatalogDetail: () => ({ data: undefined }),
  usePublicCatalogChapters: () => ({
    data: {
      items: [
        {
          number: 1,
          title: "Published chapter",
          contentType: "illustrated",
          publishedAt: null,
        },
      ],
      pagination: { page: 1, limit: 25, total: 1 },
    },
  }),
  usePublicCatalogChapter: () => ({ data: undefined }),
}));
vi.mock("@/features/home/components/Navbar/Navbar", () => ({
  Navbar: () => null,
}));
vi.mock("@/features/home/components/Footer/Footer", () => ({
  Footer: () => null,
}));
vi.mock("./components/CommentsSection/CommentsSection", () => ({
  CommentsSection: () => null,
}));

const descriptor = (
  previousChapter: { chapterNumber: number; title: string } | null,
  nextChapter: { chapterNumber: number; title: string } | null,
): ReaderDescriptor => ({
  workSlug: "example-work",
  workTitle: "Example Work",
  workType: "manga",
  authorName: "Example Author",
  chapterId: "22222222-2222-4222-8222-222222222222",
  chapterNumber: Number(navigation.params.chapterId),
  chapterTitle: "Chapter",
  contentToken: "a".repeat(64),
  previousChapter,
  nextChapter,
  content: { contentType: "illustrated", pages: [] },
});

const createClient = (): QueryClient => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  client.setQueryData(["auth", "session"], {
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
  });
  return client;
};

const renderReader = (client: QueryClient) =>
  render(<ChapterReadingPage />, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });

describe("story navigation", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
        unobserve() {}
      },
    );
    vi.spyOn(readerApi, "getProgress").mockResolvedValue({ state: "none" });
    navigation.params = { id: "1", chapterId: "1" };
    navigation.push.mockClear();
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
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("keeps persisted work chapters canonical and category links canonical", () => {
    const client = new QueryClient();
    const detail = publicDetailFixture("persisted-slug");
    const { container } = render(
      <QueryClientProvider client={client}>
        <ChapterList detail={detail} />
      </QueryClientProvider>,
    );
    expect(
      screen.getByRole("heading", { name: detail.work.title, level: 1 }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Action" })).toHaveAttribute(
      "href",
      "/discover?category=action",
    );
    expect(container.querySelector('a[href*="/chapter/"]')).not.toBeNull();
    expect(
      screen.getByText("هذه الفصول المنشورة، وقراءتها تتطلب حسابًا."),
    ).toBeInTheDocument();
    client.clear();
  });

  it.each(["1", "01"])(
    "recognizes first chapter %s and navigates forward",
    async (chapterId) => {
      navigation.params.chapterId = chapterId;
      vi.spyOn(readerApi, "getDescriptor").mockResolvedValue(
        descriptor(null, { chapterNumber: 2, title: "Chapter 2" }),
      );
      renderReader(createClient());
      await screen.findByText("Example Work - الفصل 01");
      expect(screen.getByTitle("الفصل السابق")).toBeDisabled();
      fireEvent.click(screen.getByTitle("الفصل التالي"));
      expect(navigation.push).toHaveBeenCalledWith("/story/1/chapter/02");
      for (const link of screen.getAllByRole("link", {
        name: "تفاصيل العمل",
      })) {
        expect(link).toHaveAttribute("href", "/story/1");
      }
    },
  );

  it("navigates in both directions while retaining the story slug", async () => {
    navigation.params = { id: "trait-hoarder", chapterId: "2" };
    vi.spyOn(readerApi, "getDescriptor").mockResolvedValue(
      descriptor(
        { chapterNumber: 1, title: "Chapter 1" },
        { chapterNumber: 3, title: "Chapter 3" },
      ),
    );
    renderReader(createClient());
    await screen.findByText("Example Work - الفصل 02");
    fireEvent.click(screen.getByTitle("الفصل السابق"));
    fireEvent.click(screen.getByTitle("الفصل التالي"));
    expect(navigation.push.mock.calls).toEqual([
      ["/story/trait-hoarder/chapter/01"],
      ["/story/trait-hoarder/chapter/03"],
    ]);
  });

  it("does not invent a previous chapter when the chapter has no neighbour", async () => {
    navigation.params.chapterId = "120";
    vi.spyOn(readerApi, "getDescriptor").mockResolvedValue(
      descriptor(null, null),
    );
    renderReader(createClient());
    await screen.findByText("Example Work - الفصل 120");
    await waitFor(() => {
      expect(screen.getByTitle("الفصل التالي")).toBeDisabled();
    });
    expect(screen.getByTitle("الفصل السابق")).toBeDisabled();
  });
});
