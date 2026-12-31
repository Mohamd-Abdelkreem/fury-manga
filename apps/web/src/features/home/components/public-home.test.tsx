import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactElement } from "react";
import { QueryClient } from "@tanstack/react-query";
import { catalogHomeDataSchema, type CatalogHomeData } from "@fury/contracts";
import {
  imageBoundary,
  imageResponse,
  queryWrapper,
} from "@/features/public-catalog/components/public-image.test-helper";
import { publicCatalogKeys } from "@/features/public-catalog/hooks/public-catalog.keys";
import { publicSuccessFixture } from "@/features/public-catalog/api/public-catalog.test-helper";
import { HeroSection } from "./HeroSection/HeroSection";
import { HomeCoverRow } from "./HomeCoverRow";
import { PublicHome } from "./PublicHome";

const clients: QueryClient[] = [];
const mount = (element: ReactElement) => {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity } },
  });
  clients.push(client);
  return render(element, { wrapper: queryWrapper(client) });
};

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/",
}));
const publication = "2026-09-27T12:00:00.000Z";
const firstChapter = {
  number: 4,
  title: "الميناء",
  contentType: "text",
  publishedAt: publication,
} as const;
const action = { slug: "action", displayName: "مغامرة" };
const fantasy = { slug: "fantasy", displayName: "خيال" };
const work = (slug: string, title: string, category = action) => ({
  slug,
  type: "novel" as const,
  storyStatus: "ongoing" as const,
  publishedAt: publication,
  title,
  alternativeTitle: null,
  coverPath: `/api/v1/content/works/${slug}/cover`,
  categories: [category],
});
const featured = (number: number) => ({
  ...work(`banner-${number}`, `عنوان ${number}`),
  synopsis: "مغامرة بحرية محفوظة ضمن تفاصيل هذا العمل.",
  backgroundPath:
    number === 1 ? "/api/v1/content/works/banner-1/background" : null,
  firstChapterNumber: number === 1 ? firstChapter.number : null,
});
const empty: CatalogHomeData = {
  featured: [],
  featuredNextAfter: null,
  trending: [],
  categoryShortcuts: [],
  latestReleases: [],
  suggestions: [],
};

const respond = (data: unknown) => Response.json(publicSuccessFixture(data));
const nextFeatured = () =>
  screen.getByRole("button", { name: "العمل المميز التالي" });

it("places at most one approved local preview after the community and before Latest Releases", () => {
  const { rerender } = mount(
    <PublicHome
      seed={empty}
      ads={{ banner: true, push: null, popunder: null, interstitial: null }}
    />,
  );
  const previews = screen.getAllByRole("region", {
    name: "مساحة إعلانية للصفحة الرئيسية",
  });
  expect(previews).toHaveLength(1);
  const [preview] = previews;
  if (preview === undefined) throw new Error("Missing Home preview");
  const community = screen.getByRole("heading", { name: "مجتمع Fury" });
  const releases = screen.getByRole("region", { name: "أحدث الإصدارات" });
  expect(preview.previousElementSibling).toContainElement(community);
  expect(preview.nextElementSibling).toBe(releases);

  rerender(<PublicHome seed={empty} />);
  expect(preview).not.toBeInTheDocument();
  expect(releases.previousElementSibling).toContainElement(community);
});

const expectFeatured = (number: number) =>
  expect(
    screen.getByRole("heading", { name: `عنوان ${number}` }),
  ).toBeInTheDocument();
const elapse = (milliseconds: number) =>
  act(() => {
    vi.advanceTimersByTime(milliseconds);
  });
const loadArtwork = async (container: HTMLElement) => {
  const image = await waitFor(() => {
    const image = container.querySelector<HTMLImageElement>(
      "main section img, section img",
    );
    if (image === null) throw new Error("Expected the hero image");
    expect(image).toHaveAttribute("src");
    return image;
  });
  Object.defineProperty(image, "naturalWidth", { value: 640 });
  fireEvent.load(image);
  return image;
};

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  for (const client of clients.splice(0)) client.clear();
});

const motion = (matches: boolean) => {
  vi.stubGlobal("matchMedia", () => ({
    matches,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
};

beforeEach(() => {
  motion(true);
  imageBoundary();
  vi.stubGlobal("fetch", () => Promise.resolve(imageResponse()));
});

describe("persisted public Home", () => {
  it("shows editorial order, follows the cursor before wrap and labels reading and details accurately", async () => {
    vi.stubGlobal("fetch", (request: Request) => {
      const url = new URL(request.url);
      return Promise.resolve(
        url.pathname.endsWith("/featured") &&
          url.searchParams.get("after") === "5"
          ? respond({ items: [featured(6), featured(7)], nextAfter: null })
          : imageResponse(),
      );
    });
    mount(
      <HeroSection featured={[1, 2, 3, 4, 5].map(featured)} nextAfter={5} />,
    );
    expect(
      screen.getByRole("heading", { name: "عنوان 1" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "اقرأ الآن" })).toHaveAttribute(
      "href",
      "/story/banner-1/chapter/04",
    );
    expect(screen.getByRole("link", { name: "تفاصيل العمل" })).toHaveAttribute(
      "href",
      "/story/banner-1",
    );
    const next = screen.getByRole("button", { name: "العمل المميز التالي" });
    for (let number = 2; number <= 5; number++) {
      fireEvent.click(next);
      expect(
        screen.getByRole("heading", { name: `عنوان ${number}` }),
      ).toBeInTheDocument();
    }
    expect(
      screen.queryByRole("link", { name: "اقرأ الآن" }),
    ).not.toBeInTheDocument();
    fireEvent.click(next);
    expect(
      await screen.findByRole("heading", { name: "عنوان 6" }),
    ).toBeInTheDocument();
    fireEvent.click(next);
    expect(
      screen.getByRole("heading", { name: "عنوان 7" }),
    ).toBeInTheDocument();
    fireEvent.click(next);
    expect(
      screen.getByRole("heading", { name: "عنوان 1" }),
    ).toBeInTheDocument();
  });

  it("places ranked cards before community, groups real Chapter links, and switches canonical suggestion filters", () => {
    const leader = work("first-ranked", "خرائط الليل");
    const next = work(
      "second-ranked",
      "In the far country with a new name",
      fantasy,
    );
    const seed = catalogHomeDataSchema.parse({
      ...empty,
      featured: [featured(1)],
      trending: [leader, next],
      categoryShortcuts: [action, fantasy],
      latestReleases: [
        {
          work: leader,
          chapters: [
            firstChapter,
            { ...firstChapter, number: 1, title: "البداية" },
          ],
        },
        { work: next, chapters: [firstChapter] },
      ],
      suggestions: [
        { category: action, works: [leader] },
        { category: fantasy, works: [next] },
      ],
    });
    const client = new QueryClient();
    clients.push(client);
    client.setQueryDefaults(publicCatalogKeys.home, { refetchOnMount: false });
    render(
      <PublicHome
        seed={seed}
        communityUrl="https://community.example.test/fury"
      />,
      { wrapper: queryWrapper(client) },
    );
    const main = within(screen.getByRole("main"));
    expect(
      within(screen.getByRole("contentinfo")).getByRole("link", {
        name: "الأعمال الرائجة",
      }),
    ).toHaveAttribute("href", "/#trending");
    expect(
      main
        .getAllByRole("heading", { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual(["الأعمال الرائجة", "أحدث الإصدارات", "المقترحات"]);
    const trending = within(
      main.getByRole("region", { name: "الأعمال الرائجة" }),
    );
    expect(
      trending
        .getAllByRole("heading", { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual([leader.title, next.title]);
    expect(main.getByRole("link", { name: /انضم الآن/ })).toHaveAttribute(
      "href",
      "https://community.example.test/fury",
    );
    expect(
      main.queryByText(/تم الانضمام|5000|382|متصل الآن/),
    ).not.toBeInTheDocument();
    const releases = within(
      main.getByRole("region", { name: "أحدث الإصدارات" }),
    );
    expect(
      releases.getByRole("link", { name: "فصل 1 — البداية" }),
    ).toHaveAttribute("href", "/story/first-ranked/chapter/01");
    expect(
      releases.queryByRole("link", { name: "فصل 3" }),
    ).not.toBeInTheDocument();
    const suggestions = within(main.getByRole("region", { name: "المقترحات" }));
    fireEvent.click(suggestions.getByRole("button", { name: "خيال" }));
    expect(
      suggestions.getByRole("heading", { name: next.title }),
    ).toBeInTheDocument();
    expect(
      suggestions.getByRole("link", { name: "عرض كل أعمال التصنيف" }),
    ).toHaveAttribute("href", "/discover?category=fantasy");
  });

  it("keeps empty featured and trending sections alongside populated sections and an absent community link", () => {
    const saved = work("saved", "بين الجزر");
    const client = new QueryClient();
    clients.push(client);
    client.setQueryDefaults(publicCatalogKeys.home, { refetchOnMount: false });
    render(
      <PublicHome
        seed={{
          ...empty,
          categoryShortcuts: [action],
          latestReleases: [{ work: saved, chapters: [firstChapter] }],
          suggestions: [{ category: action, works: [saved] }],
        }}
      />,
      { wrapper: queryWrapper(client) },
    );
    const main = within(screen.getByRole("main"));
    const hero = within(main.getByRole("region", { name: "الأعمال المميزة" }));
    expect(hero.getByText("لا توجد أعمال مختارة للعرض حاليًا.")).toBeVisible();
    expect(hero.queryByRole("button")).not.toBeInTheDocument();
    const ranking = within(
      main.getByRole("region", { name: "الأعمال الرائجة" }),
    );
    expect(ranking.getByText(/آخر سبعة أيام/)).toBeVisible();
    expect(ranking.queryByRole("list")).not.toBeInTheDocument();
    expect(
      within(
        main.getByRole("navigation", { name: "تصنيفات الأعمال" }),
      ).getByRole("link", { name: action.displayName }),
    ).toHaveAttribute("href", "/discover?category=action");
    expect(
      main.getByRole("region", { name: "أحدث الإصدارات" }),
    ).toBeInTheDocument();
    expect(main.getByRole("region", { name: "المقترحات" })).toBeInTheDocument();
    expect(main.getByText("رابط المجتمع غير متاح حاليًا.")).toBeInTheDocument();
    expect(
      main.queryByRole("link", { name: /انضم الآن/ }),
    ).not.toBeInTheDocument();
  });

  it.each([true, false])(
    "keeps the Home sections when releases are empty (has suggestions: %s)",
    (hasSuggestions) => {
      const client = new QueryClient();
      clients.push(client);
      client.setQueryDefaults(publicCatalogKeys.home, {
        refetchOnMount: false,
      });
      render(
        <PublicHome
          seed={{
            ...empty,
            suggestions: hasSuggestions
              ? [{ category: action, works: [work("saved", "بين الجزر")] }]
              : [],
          }}
        />,
        { wrapper: queryWrapper(client) },
      );
      const main = within(screen.getByRole("main"));
      expect(
        main
          .getAllByRole("heading", { level: 2 })
          .map((heading) => heading.textContent),
      ).toEqual(["الأعمال الرائجة", "أحدث الإصدارات", "المقترحات"]);
      const releases = within(
        main.getByRole("region", { name: "أحدث الإصدارات" }),
      );
      expect(
        releases.getByText("لا توجد فصول منشورة متاحة حاليًا."),
      ).toBeVisible();
      expect(releases.queryByRole("link")).not.toBeInTheDocument();
      const suggestions = within(
        main.getByRole("region", { name: "المقترحات" }),
      );
      if (hasSuggestions) {
        expect(
          suggestions.getByRole("link", { name: "بين الجزر" }),
        ).toBeVisible();
      } else {
        expect(
          suggestions.getByText("لا توجد أعمال مقترحة حاليًا."),
        ).toBeVisible();
        expect(suggestions.queryByRole("button")).not.toBeInTheDocument();
      }
    },
  );

  it("does not resume automatic featured rotation on mouse leave while a link retains focus", async () => {
    motion(false);
    const { container } = mount(
      <HeroSection featured={[featured(1), featured(2)]} />,
    );
    await loadArtwork(container);
    const link = screen.getByRole("link", { name: "تفاصيل العمل" });
    act(() => {
      link.focus();
    });
    vi.useFakeTimers();
    const carousel = screen.getByRole("region", { name: "الأعمال المميزة" });
    fireEvent.mouseEnter(carousel);
    fireEvent.mouseLeave(carousel);
    act(() => {
      vi.advanceTimersByTime(14_000);
    });
    expect(
      screen.getByRole("heading", { name: "عنوان 1" }),
    ).toBeInTheDocument();
    act(() => {
      link.blur();
    });
    act(() => {
      vi.advanceTimersByTime(5_100);
    });
    expect(
      screen.getByRole("heading", { name: "عنوان 2" }),
    ).toBeInTheDocument();
  });

  it("waits for displayed artwork, then pauses while scrolled away or hidden", async () => {
    motion(false);
    let setIntersection: (visible: boolean) => void = () => {
      throw new Error("Expected the hero viewport observer");
    };
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(
          callback: (entries: { isIntersecting: boolean }[]) => void,
        ) {
          setIntersection = (visible) =>
            callback([{ isIntersecting: visible }]);
        }
        observe() {
          setIntersection(true);
        }
        disconnect() {}
      },
    );
    const { container } = mount(
      <HeroSection featured={[featured(1), featured(2)]} />,
    );
    vi.useFakeTimers();
    elapse(22_500);
    expectFeatured(1);
    vi.useRealTimers();
    act(() => setIntersection(false));
    await loadArtwork(container);
    vi.useFakeTimers();
    elapse(14_000);
    expectFeatured(1);
    const visibility = vi
      .spyOn(document, "visibilityState", "get")
      .mockReturnValue("hidden");
    fireEvent(document, new Event("visibilitychange"));
    act(() => setIntersection(true));
    elapse(14_000);
    expectFeatured(1);
    visibility.mockReturnValue("visible");
    fireEvent(document, new Event("visibilitychange"));
    elapse(4_999);
    expectFeatured(1);
    elapse(1);
    expectFeatured(2);
  });

  it("advances after the terminal recovery surface and ignores a previous slide's pending image", async () => {
    motion(false);
    const pending = Promise.withResolvers<Response>();
    vi.stubGlobal("fetch", (request: Request) => {
      const { pathname } = new URL(request.url);
      if (pathname.includes("/banner-1/")) return pending.promise;
      if (pathname.includes("/banner-2/"))
        return Promise.resolve(new Response("{}", { status: 404 }));
      return Promise.resolve(imageResponse());
    });
    mount(<HeroSection featured={[1, 2, 3].map(featured)} />);
    const hero = screen.getByRole("region", { name: "الأعمال المميزة" });
    fireEvent.mouseEnter(hero);
    fireEvent.keyDown(hero, { key: "ArrowLeft" });
    expectFeatured(2);
    await screen.findByRole("button", { name: "إعادة تحميل الصورة" });
    vi.useFakeTimers();
    pending.resolve(imageResponse());
    fireEvent.mouseLeave(hero);
    elapse(4_999);
    expectFeatured(2);
    elapse(1);
    expectFeatured(3);
  });

  it("reconciles already loaded continuation pages on an identical Home refresh and retries a failed reconciliation", async () => {
    const seed = {
      ...empty,
      featured: [1, 2, 3, 4, 5].map(featured),
      featuredNextAfter: 5,
    };
    const client = new QueryClient();
    clients.push(client);
    client.setQueryDefaults(publicCatalogKeys.home, { refetchOnMount: false });
    let later = [featured(6), featured(7)];
    let failContinuation = false;
    const continuation = vi.fn(() =>
      Promise.resolve(
        failContinuation
          ? new Response("{}", { status: 503 })
          : respond({ items: later, nextAfter: 10 }),
      ),
    );
    vi.stubGlobal("fetch", (request: Request) => {
      const { pathname } = new URL(request.url);
      if (pathname.endsWith("/featured")) return continuation();
      return Promise.resolve(
        pathname.endsWith("/home") ? respond(seed) : imageResponse(),
      );
    });
    render(<PublicHome seed={seed} />, { wrapper: queryWrapper(client) });
    expect(continuation).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "عرض العمل المميز 5" }));
    fireEvent.click(nextFeatured());
    await screen.findByRole("heading", { name: "عنوان 6" });
    const refreshHome = () =>
      act(async () => {
        await client.refetchQueries({
          queryKey: publicCatalogKeys.home,
          exact: true,
        });
      });

    later = [featured(7), featured(6)];
    await refreshHome();
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "عرض العمل المميز 7" }),
      ).toHaveAttribute("aria-pressed", "true"),
    );
    expectFeatured(6);

    failContinuation = true;
    later = [featured(7), featured(8)];
    await refreshHome();
    await screen.findByText(/تعذّر تحميل بقية الأعمال/);
    expect(
      screen.queryByRole("heading", { name: "عنوان 6" }),
    ).not.toBeInTheDocument();
    failContinuation = false;
    fireEvent.click(nextFeatured());
    await screen.findByRole("heading", { name: "عنوان 8" });
    expect(continuation).toHaveBeenCalledTimes(4);
  });

  const openSixthWork = async (
    readContinuation: (request: Request) => Promise<Response>,
  ) => {
    const seed = {
      ...empty,
      featured: [1, 2, 3, 4, 5].map(featured),
      featuredNextAfter: 5,
    };
    const client = new QueryClient();
    clients.push(client);
    client.setQueryDefaults(publicCatalogKeys.home, { refetchOnMount: false });
    vi.stubGlobal("fetch", (request: Request) => {
      const { pathname } = new URL(request.url);
      if (pathname.endsWith("/featured")) return readContinuation(request);
      return Promise.resolve(
        pathname.endsWith("/home") ? respond(seed) : imageResponse(),
      );
    });
    render(<PublicHome seed={seed} />, { wrapper: queryWrapper(client) });
    fireEvent.click(screen.getByRole("button", { name: "عرض العمل المميز 5" }));
    fireEvent.click(nextFeatured());
    await screen.findByRole("heading", { name: "عنوان 6" });

    return () =>
      act(async () => {
        await client.refetchQueries({
          queryKey: publicCatalogKeys.home,
          exact: true,
        });
      });
  };

  it("uses the first Next press on slide one to retry a failed continuation revalidation", async () => {
    const savedPage = { items: [featured(6), featured(7)], nextAfter: null };
    const retry = Promise.withResolvers<Response>();
    const readContinuation = vi
      .fn<(request: Request) => Promise<Response>>()
      .mockResolvedValueOnce(respond(savedPage))
      .mockResolvedValueOnce(new Response("{}", { status: 503 }))
      .mockReturnValueOnce(retry.promise);
    const revalidateHome = await openSixthWork(readContinuation);
    fireEvent.click(screen.getByRole("button", { name: "عرض العمل المميز 1" }));
    await revalidateHome();
    await screen.findByText(/اضغط على التالي لإعادة المحاولة/);
    expectFeatured(1);
    expect(readContinuation).toHaveBeenCalledTimes(2);

    fireEvent.click(nextFeatured());
    const loading = await screen.findByText("جارٍ تحميل الأعمال المميزة…");
    expectFeatured(1);
    expect(
      screen.queryByText(/اضغط على التالي لإعادة المحاولة/),
    ).not.toBeInTheDocument();
    expect(readContinuation).toHaveBeenCalledTimes(3);
    expect(
      readContinuation.mock.calls.map(([request]) =>
        new URL(request.url).searchParams.get("after"),
      ),
    ).toEqual(["5", "5", "5"]);
    await act(async () => {
      retry.resolve(respond(savedPage));
      await retry.promise;
    });
    await waitFor(() => {
      expect(loading).not.toBeInTheDocument();
      expectFeatured(1);
    });
    expect(readContinuation).toHaveBeenCalledTimes(3);
  });

  it.each([
    { outcome: "retained and moved", later: [7, 6], expected: 6, position: 7 },
    { outcome: "removed", later: [7, 8], expected: 7, position: 6 },
  ])(
    "keeps slide six pending until revalidation confirms it was $outcome",
    async ({ later, expected, position }) => {
      const refresh = Promise.withResolvers<Response>();
      const readContinuation = vi
        .fn<(request: Request) => Promise<Response>>()
        .mockResolvedValueOnce(
          respond({ items: [featured(6), featured(7)], nextAfter: null }),
        )
        .mockReturnValueOnce(refresh.promise);
      const revalidateHome = await openSixthWork(readContinuation);
      await revalidateHome();

      const loading = await screen.findByText("جارٍ تحميل الأعمال المميزة…");
      expect(
        screen.queryByRole("heading", { level: 1 }),
      ).not.toBeInTheDocument();
      expect(nextFeatured()).toHaveAttribute("aria-disabled", "true");
      expect(readContinuation).toHaveBeenCalledTimes(2);
      await act(async () => {
        refresh.resolve(
          respond({ items: later.map(featured), nextAfter: null }),
        );
        await refresh.promise;
      });

      await screen.findByRole("heading", { name: `عنوان ${expected}` });
      expect(loading).not.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: `عرض العمل المميز ${position}` }),
      ).toHaveAttribute("aria-pressed", "true");
      expect(readContinuation).toHaveBeenCalledTimes(2);
    },
  );

  it("rejects a slow continuation from a prior Home response", async () => {
    const seed = {
      ...empty,
      featured: [1, 2, 3, 4, 5].map(featured),
      featuredNextAfter: 5,
    };
    const client = new QueryClient();
    clients.push(client);
    client.setQueryDefaults(publicCatalogKeys.home, { refetchOnMount: false });
    const oldPage = Promise.withResolvers<Response>();
    const continuation = vi
      .fn<(request: Request) => Promise<Response>>()
      .mockReturnValueOnce(oldPage.promise)
      .mockImplementation(() =>
        Promise.resolve(respond({ items: [featured(7)], nextAfter: null })),
      );
    vi.stubGlobal("fetch", (request: Request) => {
      const { pathname } = new URL(request.url);
      if (pathname.endsWith("/featured")) return continuation(request);
      return Promise.resolve(
        pathname.endsWith("/home") ? respond(seed) : imageResponse(),
      );
    });
    render(<PublicHome seed={seed} />, { wrapper: queryWrapper(client) });
    fireEvent.click(screen.getByRole("button", { name: "عرض العمل المميز 5" }));
    fireEvent.click(nextFeatured());
    await waitFor(() => {
      expect(continuation).toHaveBeenCalledTimes(1);
    });
    await act(async () => {
      await client.refetchQueries({
        queryKey: publicCatalogKeys.home,
        exact: true,
      });
    });
    await screen.findByRole("button", { name: "عرض العمل المميز 6" });
    await act(async () => {
      oldPage.resolve(respond({ items: [featured(6)], nextAfter: null }));
      await oldPage.promise;
    });
    fireEvent.click(nextFeatured());
    await screen.findByRole("heading", { name: "عنوان 7" });
    expect(continuation).toHaveBeenCalledTimes(2);
  });

  it("exposes only reachable RTL scroll directions and removes controls when the row fits", () => {
    let resize: () => void = () => {
      throw new Error("Expected a row resize observer");
    };
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: () => void) {
          resize = callback;
        }
        observe() {}
        disconnect() {}
      },
    );
    mount(
      <HomeCoverRow
        works={Array.from({ length: 5 }, (_, n) =>
          work(`card-${n}`, `Card ${n}`),
        )}
        emptyMessage="لا توجد أعمال"
      >
        <h2>الأعمال</h2>
      </HomeCoverRow>,
    );
    const row = screen.getByRole("list");
    let width = 358;
    Object.defineProperties(row, {
      clientWidth: { get: () => width },
      scrollWidth: { value: 906 },
    });
    row.scrollLeft = -2;
    act(resize);
    const previous = screen.getByRole("button", { name: "الأعمال السابقة" });
    const next = screen.getByRole("button", { name: "الأعمال التالية" });
    expect(previous).toHaveAttribute("aria-disabled", "true");
    expect(next).toHaveAttribute("aria-disabled", "false");
    row.scrollLeft = -548;
    fireEvent.scroll(row);
    expect(previous).toHaveAttribute("aria-disabled", "false");
    expect(next).toHaveAttribute("aria-disabled", "true");
    row.scrollLeft = 0;
    width = 906;
    act(resize);
    expect(next).not.toBeInTheDocument();
    expect(previous).not.toBeInTheDocument();
  });
});
