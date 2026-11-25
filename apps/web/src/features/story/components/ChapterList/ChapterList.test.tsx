import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";

import { publicDetailFixture } from "@/features/public-catalog/api/public-catalog.test-helper";

import { ChapterList } from "./ChapterList";

const renderList = (slug: string) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={client}>
      <ChapterList detail={publicDetailFixture(slug)} />
    </QueryClientProvider>,
  );
};

describe("ChapterList", () => {
  it("points every published chapter at the canonical Chapter target", () => {
    renderList("example-work");

    const targets = screen
      .getAllByRole("link")
      .filter((link) =>
        (link.getAttribute("href") ?? "").includes("/chapter/"),
      );
    expect(targets.length).toBeGreaterThan(0);
    for (const target of targets) {
      expect(target.getAttribute("href")).toMatch(
        /^\/story\/example-work\/chapter\/\d+$/u,
      );
    }
  });

  it("states that reading the published chapters needs an account", () => {
    renderList("example-work");

    expect(screen.getByRole("note")).toHaveTextContent(
      "هذه الفصول المنشورة، وقراءتها تتطلب حسابًا.",
    );
  });

  it("keeps the published chapter rows and the search of the catalogue", () => {
    renderList("example-work");

    expect(
      screen.getByRole("searchbox", { name: "بحث عن فصل برقمه" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "قائمة الفصول" }),
    ).toBeInTheDocument();
  });
});
