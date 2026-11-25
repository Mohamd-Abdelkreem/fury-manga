import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { publicCatalogApi } from "@/features/public-catalog/api/public-catalog.api";
import { publicDetailFixture } from "@/features/public-catalog/api/public-catalog.test-helper";
import { ReaderChapterSelect } from "./ReaderChapterSelect";

const navigation = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => navigation }));
const pageData = (page: number) => {
  const data: Awaited<ReturnType<typeof publicCatalogApi.listChapters>> =
    publicDetailFixture("example-work").chapters;
  const chapter = data.items[0];
  if (chapter === undefined)
    throw new Error("The catalogue fixture requires a Chapter");
  data.items = Array.from({ length: page === 1 ? 25 : 2 }, (_, index) => ({
    ...chapter,
    number: page === 1 ? index * 2 + 1 : 53 + index * 2,
  }));
  data.pagination = {
    page,
    limit: 25,
    total: 27,
    totalPages: 2,
    hasNextPage: page === 1,
    hasPreviousPage: page > 1,
  };
  return data;
};
const mount = (native: boolean) =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: { queries: { retry: false, gcTime: 0 } },
        })
      }
    >
      <ReaderChapterSelect
        workSlug="example-work"
        chapterNumber={51}
        native={native}
      />
    </QueryClientProvider>,
  );
beforeEach(() => {
  navigation.push.mockReset();
});

describe("bounded reader Chapter selection", () => {
  it.each([false, true])(
    "traverses bounded pages with gaps and a late current Chapter, native=%s",
    async (native) => {
      const read = vi
        .spyOn(publicCatalogApi, "listChapters")
        .mockImplementation((_slug, page) => Promise.resolve(pageData(page)));
      mount(native);
      await waitFor(() => {
        expect(
          screen.queryByText("جارٍ تحميل قائمة الفصول."),
        ).not.toBeInTheDocument();
      });
      expect(read).toHaveBeenCalledTimes(1);
      if (!native)
        fireEvent.click(screen.getByRole("button", { name: "الفصل:" }));
      expect(screen.getAllByRole("option")).toHaveLength(26);
      expect(screen.getByRole("option", { name: "51" })).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "صفحة فصول أكثر" }));
      await waitFor(() => {
        expect(read).toHaveBeenCalledTimes(2);
      });
      await waitFor(() => {
        expect(screen.getAllByRole("option")).toHaveLength(3);
      });
      if (native)
        fireEvent.change(screen.getByRole("combobox"), {
          target: { value: "55" },
        });
      else fireEvent.click(screen.getByRole("option", { name: "55" }));
      expect(navigation.push).toHaveBeenCalledWith(
        "/story/example-work/chapter/55",
      );
      expect(
        screen.getByRole("button", { name: "صفحة فصول أكثر" }),
      ).toBeDisabled();
    },
  );

  it("recovers a failed page and supports keyboard selection and Escape focus", async () => {
    const read = vi
      .spyOn(publicCatalogApi, "listChapters")
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue(pageData(1));
    mount(false);
    fireEvent.click(
      await screen.findByRole("button", { name: "إعادة تحميل الفصول" }),
    );
    await waitFor(() => {
      expect(read).toHaveBeenCalledTimes(2);
    });
    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: "إعادة تحميل الفصول" }),
      ).not.toBeInTheDocument();
    });
    const trigger = screen.getByRole("button", { name: "الفصل:" });
    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    const current = screen.getByRole("option", { name: "51" });
    await waitFor(() => {
      expect(current).toHaveFocus();
    });
    fireEvent.keyDown(current, { key: "End" });
    const last = screen.getByRole("option", { name: "49" });
    expect(last).toHaveFocus();
    fireEvent.keyDown(last, { key: "Escape" });
    expect(trigger).toHaveFocus();
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    fireEvent.keyDown(screen.getByRole("option", { name: "51" }), {
      key: "ArrowDown",
    });
    fireEvent.keyDown(screen.getByRole("option", { name: "01" }), {
      key: "Enter",
    });
    expect(navigation.push).toHaveBeenCalledWith(
      "/story/example-work/chapter/01",
    );
  });
});
