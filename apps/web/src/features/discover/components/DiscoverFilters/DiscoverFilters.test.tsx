import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { normalizeCatalogSearch } from "@/features/public-catalog/model/catalog-query";

import { DiscoverFilters } from "./DiscoverFilters";

const client = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});

afterEach(() => {
  client.clear();
  vi.unstubAllGlobals();
});

describe("DiscoverFilters", () => {
  it("shares the stories filter bar structure, full work types, hidden query, and /discover action", () => {
    const { query } = normalizeCatalogSearch(
      "category=saved&q=Fury&sort=chapter-latest",
    );
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(() => new Promise(() => {})),
    );

    render(
      <QueryClientProvider client={client}>
        <DiscoverFilters
          query={query}
          categories={{
            items: [{ slug: "saved", displayName: "تصنيف محفوظ" }],
            pagination: {
              page: 1,
              limit: 24,
              total: 1,
              totalPages: 1,
              hasNextPage: false,
              hasPreviousPage: false,
            },
          }}
        />
      </QueryClientProvider>,
    );

    expect(screen.getByRole("combobox", { name: "التصنيفات" })).toHaveValue(
      "saved",
    );
    expect(screen.getByRole("combobox", { name: "الحالة" })).toHaveValue("");
    expect(screen.getByRole("combobox", { name: "النوع" })).toHaveValue("");
    expect(screen.getByRole("option", { name: "مانجا" })).toHaveValue("manga");
    expect(screen.getByRole("option", { name: "قصة نصية" })).toHaveValue(
      "text-story",
    );
    expect(screen.getByRole("combobox", { name: "بحسب" })).toHaveValue(
      "chapter-latest",
    );
    expect(screen.getByRole("option", { name: "الافتراضي" })).toHaveValue(
      "newest",
    );
    expect(screen.getByRole("option", { name: "تحديث" })).toHaveValue(
      "chapter-latest",
    );
    expect(screen.getByDisplayValue("Fury")).toHaveAttribute("name", "q");
    expect(
      screen.getByRole("button", { name: "البحث" }).closest("form"),
    ).toHaveAttribute("action", "/discover");
  });

  it("resets unsubmitted select edits when pagination changes query identity", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(() => new Promise(() => {})),
    );
    const { query } = normalizeCatalogSearch("sort=chapter-latest");
    const view = (page: number) => (
      <QueryClientProvider client={client}>
        <DiscoverFilters query={{ ...query, page }} />
      </QueryClientProvider>
    );

    const { rerender } = render(view(1));
    fireEvent.change(screen.getByRole("combobox", { name: "بحسب" }), {
      target: { value: "title-asc" },
    });
    expect(screen.getByRole("combobox", { name: "بحسب" })).toHaveValue(
      "title-asc",
    );
    rerender(view(2));
    expect(screen.getByRole("combobox", { name: "بحسب" })).toHaveValue(
      "chapter-latest",
    );
  });
});
