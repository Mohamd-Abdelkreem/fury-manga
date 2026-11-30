import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import type * as NextNavigation from "next/navigation";
import { afterEach, describe, expect, it, vi } from "vitest";
import { publicSuccessFixture } from "@/features/public-catalog/api/public-catalog.test-helper";
import { CategoriesDirectory } from "./CategoriesDirectory";

vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof NextNavigation>()),
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

const clients: QueryClient[] = [];
afterEach(() => {
  vi.unstubAllGlobals();
  for (const client of clients.splice(0)) client.clear();
  window.history.replaceState(null, "", "/");
});
const pagination = {
  page: 1,
  limit: 24 as const,
  total: 2,
  totalPages: 1,
  hasNextPage: false,
  hasPreviousPage: false,
};
const renderDirectory = (q?: string) => {
  const search = q === undefined ? "" : new URLSearchParams({ q }).toString();
  window.history.replaceState(null, "", `/categories?${search}`);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  clients.push(client);
  const directory = () => (
    <QueryClientProvider client={client}>
      <CategoriesDirectory
        query={{ page: 1, ...(q === undefined ? {} : { q }) }}
      />
    </QueryClientProvider>
  );
  const rendered = render(directory());
  return {
    readCurrentUrl: () => {
      rendered.rerender(directory());
    },
  };
};
describe("persisted category directory", () => {
  it("loads the category results in place when its search form is submitted", async () => {
    const response = Promise.withResolvers<Response>();
    const categoryResponse = (slug: string, displayName: string) =>
      new Response(
        JSON.stringify(
          publicSuccessFixture({
            items: [{ slug, displayName }],
            pagination: { ...pagination, total: 1 },
          }),
        ),
      );
    vi.stubGlobal("fetch", (input: RequestInfo | URL) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      return url.searchParams.get("q") === "غموض"
        ? response.promise
        : Promise.resolve(categoryResponse("first", "أول"));
    });
    const directory = renderDirectory();
    await screen.findByRole("link", { name: /أول/ });
    const search = screen.getByRole("searchbox");
    fireEvent.change(search, { target: { value: "غموض" } });
    const form = search.closest("form");
    if (form === null) throw new Error("Expected the category search form");
    expect(fireEvent.submit(form)).toBe(false);
    expect(new URLSearchParams(window.location.search).get("q")).toBe("غموض");
    directory.readCurrentUrl();

    expect(
      screen.getByRole("heading", { name: "جارٍ تحميل المحتوى" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /أول/ })).not.toBeInTheDocument();
    expect(screen.getByRole("searchbox")).toHaveValue("غموض");
    response.resolve(categoryResponse("mystery", "غموض"));
    expect(await screen.findByRole("link", { name: /غموض/ })).toHaveAttribute(
      "href",
      "/discover?category=mystery",
    );
  });

  it("keeps server order and immutable discovery links without invented descriptions", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(() =>
        Promise.resolve(
          new Response(
            JSON.stringify(
              publicSuccessFixture({
                items: [
                  { slug: "second", displayName: "ثانٍ" },
                  { slug: "first", displayName: "أول" },
                ],
                pagination,
              }),
            ),
          ),
        ),
      ),
    );
    renderDirectory();
    const links = await screen.findAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/discover?category=second",
      "/discover?category=first",
    ]);
    const search = screen.getByRole("searchbox", {
      name: "ابحث في أسماء التصنيفات",
    });
    search.focus();
    expect(search).toHaveFocus();
    expect(search).toHaveAttribute("name", "q");
    expect(search.closest("form")).toHaveAttribute("method", "get");
    expect(
      screen.getAllByText("استكشف الأعمال المنشورة في هذا التصنيف"),
    ).toHaveLength(2);
  });
  it("keeps URL search selected and distinguishes failed reads from filtered empty", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(new Response("{}", { status: 503 }))
        .mockImplementation(() =>
          Promise.resolve(
            new Response(
              JSON.stringify(
                publicSuccessFixture({
                  items: [],
                  pagination: { ...pagination, total: 0, totalPages: 0 },
                }),
              ),
            ),
          ),
        ),
    );
    renderDirectory("غموض");
    expect(screen.getByRole("searchbox")).toHaveValue("غموض");
    const retry = await screen.findByRole("button", { name: "إعادة المحاولة" });
    retry.focus();
    fireEvent.click(retry);
    await screen.findByRole("heading", { name: "لا توجد نتائج مطابقة" });
    expect(screen.getByRole("searchbox")).toHaveValue("غموض");
    await waitFor(() => expect(screen.getByRole("main")).toHaveFocus());
    expect(
      screen.queryByText("لا يوجد محتوى منشور الآن"),
    ).not.toBeInTheDocument();
  });
});
