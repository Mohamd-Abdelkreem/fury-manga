import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authApi } from "@/features/auth/api/auth.api";
import { imageBoundary } from "@/features/public-catalog/components/public-image.test-helper";
import { usersApi } from "@/features/users/api/users.api";

import { LIBRARY_PAGE_SIZE, type LibraryListData } from "@fury/contracts";

import { libraryApi } from "../../api/library.api";
import {
  libraryAccessSnapshot,
  libraryScope,
} from "../../hooks/library.access";
import { SafeLibraryError } from "../../model/library.errors";
import { LibraryScreen } from "./LibraryScreen";

const workId = "11111111-1111-4111-8111-111111111111";
const otherWorkId = "22222222-2222-4222-8222-222222222222";

const savedAt = "2026-11-02T10:00:00.000Z";

const availableEntry = {
  availability: "available",
  workId,
  savedAt,
  work: {
    slug: "example-work",
    title: "Example Work",
    type: "manga",
    storyStatus: "ongoing",
    coverPath: "/api/v1/content/works/example-work/cover",
  },
  latestChapter: {
    number: 4,
    title: "Latest Chapter",
    contentType: "illustrated",
    publishedAt: "2026-11-01T10:00:00.000Z",
  },
} as const;

const unavailableEntry = {
  availability: "unavailable",
  workId: otherWorkId,
  savedAt,
} as const;

const listResponse = (
  items: LibraryListData["items"],
  totals: LibraryListData["totals"],
): LibraryListData => ({
  items,
  pagination: {
    page: 1,
    limit: LIBRARY_PAGE_SIZE,
    total: items.length,
    totalPages: items.length === 0 ? 0 : 1,
    hasNextPage: false,
    hasPreviousPage: false,
  },
  totals,
});

const emptyTotals = {
  bookmarkCount: 0,
  availableIllustratedCount: 0,
  availableTextCount: 0,
  unavailableCount: 0,
};

const createClient = (): QueryClient =>
  new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });

const LibraryProvider = ({ children }: Readonly<{ children: ReactNode }>) => (
  <QueryClientProvider client={createClient()}>{children}</QueryClientProvider>
);

const signIn = () => {
  vi.spyOn(authApi, "refresh").mockResolvedValue({
    accessToken: "session-token",
    refreshToken: "refresh-token",
  } as never);
  vi.spyOn(usersApi, "getMe").mockResolvedValue({
    user: {
      id: "33333333-3333-4333-8333-333333333333",
      fullName: "Library Reader",
      email: "reader@example.test",
      role: "USER",
      status: "ACTIVE",
      emailVerifiedAt: "2026-11-01T10:00:00.000Z",
      createdAt: "2026-11-01T10:00:00.000Z",
      updatedAt: "2026-11-01T10:00:00.000Z",
    },
  });
};

afterEach(() => {
  vi.restoreAllMocks();
});

beforeEach(() => {
  imageBoundary();
});

describe("LibraryScreen bound to the persisted library", () => {
  it("renders the persisted saved Works with their saved dates and server totals", async () => {
    signIn();
    vi.spyOn(libraryApi, "listBookmarks").mockResolvedValue(
      listResponse([availableEntry], {
        bookmarkCount: 1,
        availableIllustratedCount: 1,
        availableTextCount: 0,
        unavailableCount: 0,
      }),
    );

    render(
      <LibraryProvider>
        <LibraryScreen />
      </LibraryProvider>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Example Work" }),
      ).toBeInTheDocument();
    });
    const summary = screen.getByLabelText("ملخص المكتبة");
    expect(summary).toHaveTextContent("إجمالي المحفوظات");
    expect(summary.textContent).toContain("1");
    expect(screen.getByText("الفصل 4")).toBeInTheDocument();
  });

  it("points the card at the canonical Chapter of the saved resume", async () => {
    signIn();
    vi.spyOn(libraryApi, "listBookmarks").mockResolvedValue(
      listResponse(
        [
          {
            ...availableEntry,
            resume: {
              state: "available",
              workSlug: "example-work",
              destination: {
                chapterId: "22222222-2222-4222-8222-222222222222",
                chapterNumber: 3,
                locator: {
                  kind: "illustrated",
                  pageId: "33333333-3333-4333-8333-333333333333",
                  assetId: "44444444-4444-4444-8444-444444444444",
                  offset: 0.25,
                },
              },
              anchorStatus: "valid",
              percentage: 25,
              completedAt: null,
              version: 2,
            },
          },
        ],
        {
          bookmarkCount: 1,
          availableIllustratedCount: 1,
          availableTextCount: 0,
          unavailableCount: 0,
        },
      ),
    );

    render(
      <LibraryProvider>
        <LibraryScreen />
      </LibraryProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole("link", { name: "الفصل 3" })).toBeInTheDocument();
    });
    expect(screen.getByRole("link", { name: "الفصل 3" })).toHaveAttribute(
      "href",
      "/story/example-work/chapter/03",
    );
  });

  it("shows a minimal unavailable entry without a title link or metadata", async () => {
    signIn();
    vi.spyOn(libraryApi, "listBookmarks").mockResolvedValue(
      listResponse([unavailableEntry], {
        bookmarkCount: 1,
        availableIllustratedCount: 0,
        availableTextCount: 0,
        unavailableCount: 1,
      }),
    );

    render(
      <LibraryProvider>
        <LibraryScreen />
      </LibraryProvider>,
    );

    await waitFor(() => {
      expect(
        document.querySelector('article[data-availability="unavailable"]'),
      ).not.toBeNull();
    });
    const card = document.querySelector(
      'article[data-availability="unavailable"]',
    );
    expect(
      screen.queryByRole("heading", { name: "Withdrawn Work" }),
    ).not.toBeInTheDocument();
    expect(card?.textContent ?? "").not.toContain("عمل مصوّر");
    expect(card?.textContent ?? "").not.toContain("عمل نصي");
    expect(card?.textContent ?? "").toContain("غير متاح حاليًا");
    const summary = screen.getByLabelText("ملخص المكتبة");
    expect(summary.textContent).toContain("غير متاحة حاليًا");
  });

  it("sends the family selection to the server and resets the page", async () => {
    signIn();
    const list = vi
      .spyOn(libraryApi, "listBookmarks")
      .mockResolvedValue(listResponse([], emptyTotals));

    render(
      <LibraryProvider>
        <LibraryScreen />
      </LibraryProvider>,
    );

    await waitFor(() => {
      expect(list).toHaveBeenCalled();
    });
    fireEvent.click(screen.getByRole("button", { name: /نصي/ }));
    await waitFor(() => {
      expect(list).toHaveBeenCalledWith(
        expect.objectContaining({ contentType: "text", page: 1 }),
        expect.anything(),
      );
    });
  });

  it("reports an empty library separately from a filtered-empty selection", async () => {
    signIn();
    const list = vi
      .spyOn(libraryApi, "listBookmarks")
      .mockResolvedValue(listResponse([], emptyTotals));

    render(
      <LibraryProvider>
        <LibraryScreen />
      </LibraryProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("مكتبتك فارغة")).toBeInTheDocument();
    });
    expect(list).toHaveBeenCalled();
  });

  it("counts the matches of the selection and not only the current page", async () => {
    signIn();
    vi.spyOn(libraryApi, "listBookmarks").mockResolvedValue({
      ...listResponse([availableEntry], {
        bookmarkCount: 26,
        availableIllustratedCount: 26,
        availableTextCount: 0,
        unavailableCount: 0,
      }),
      pagination: {
        page: 1,
        limit: LIBRARY_PAGE_SIZE,
        total: 26,
        totalPages: 2,
        hasNextPage: true,
        hasPreviousPage: false,
      },
    });

    render(
      <LibraryProvider>
        <LibraryScreen />
      </LibraryProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("26 أعمال ظاهرة")).toBeInTheDocument();
    });
  });

  it("offers the way back when the last page loses its last entry", async () => {
    signIn();
    const list = vi
      .spyOn(libraryApi, "listBookmarks")
      .mockResolvedValueOnce({
        ...listResponse([availableEntry], {
          bookmarkCount: 26,
          availableIllustratedCount: 26,
          availableTextCount: 0,
          unavailableCount: 0,
        }),
        pagination: {
          page: 1,
          limit: LIBRARY_PAGE_SIZE,
          total: 26,
          totalPages: 2,
          hasNextPage: true,
          hasPreviousPage: false,
        },
      })
      .mockResolvedValue({
        ...listResponse([], {
          bookmarkCount: 25,
          availableIllustratedCount: 25,
          availableTextCount: 0,
          unavailableCount: 0,
        }),
        pagination: {
          page: 2,
          limit: LIBRARY_PAGE_SIZE,
          total: 25,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: true,
        },
      });

    render(
      <LibraryProvider>
        <LibraryScreen />
      </LibraryProvider>,
    );

    const next = await screen.findByRole("button", { name: "التالي" });
    fireEvent.click(next);

    // The second page is beyond the last page now: the caller is told so and is
    // given the way back instead of a false state without matches.
    await waitFor(() => {
      expect(
        screen.getByText("لا توجد نتائج في هذه الصفحة"),
      ).toBeInTheDocument();
    });
    expect(screen.queryByText("لا توجد أعمال مطابقة")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "الصفحة الأولى" }));
    await waitFor(() => {
      expect(list).toHaveBeenCalledTimes(3);
    });
  });

  it("shows the known failure of a removal instead of a silent no-op", async () => {
    signIn();
    vi.spyOn(libraryApi, "listBookmarks").mockResolvedValue(
      listResponse([availableEntry], {
        bookmarkCount: 1,
        availableIllustratedCount: 1,
        availableTextCount: 0,
        unavailableCount: 0,
      }),
    );
    vi.spyOn(libraryApi, "removeBookmark").mockRejectedValue(
      new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409),
    );

    render(
      <LibraryProvider>
        <LibraryScreen />
      </LibraryProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("Example Work")).toBeInTheDocument();
    });
    fireEvent.click(
      screen.getByRole("button", { name: "إزالة Example Work من المكتبة" }),
    );
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain("تغيّرت");
    });
  });

  it("offers the check-state action for an unknown write", async () => {
    signIn();
    vi.spyOn(libraryApi, "listBookmarks").mockResolvedValue(
      listResponse([availableEntry], {
        bookmarkCount: 1,
        availableIllustratedCount: 1,
        availableTextCount: 0,
        unavailableCount: 0,
      }),
    );
    const remove = vi
      .spyOn(libraryApi, "removeBookmark")
      .mockRejectedValue(new SafeLibraryError("NETWORK_ERROR", 0));
    const readback = vi
      .spyOn(libraryApi, "getWorkStateById")
      .mockRejectedValueOnce(new SafeLibraryError("NETWORK_ERROR", 0))
      .mockResolvedValue({
        // The removal was committed on the server, so the Work has no relation of the
        // account any more and the stable identity is unknown.
        workId,
        availability: "unknown",
        bookmark: null,
        rating: null,
      });

    render(
      <LibraryProvider>
        <LibraryScreen />
      </LibraryProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("Example Work")).toBeInTheDocument();
    });
    fireEvent.click(
      screen.getByRole("button", { name: "إزالة Example Work من المكتبة" }),
    );
    const check = await screen.findByRole("button", {
      name: "التحقق من الحالة",
    });
    expect(readback).toHaveBeenCalledTimes(1);

    // The retry only reads, so the write is never replayed.
    fireEvent.click(check);
    await waitFor(() => {
      expect(readback).toHaveBeenCalledTimes(2);
    });
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it("keeps the selection editable when the selection failed", async () => {
    signIn();
    vi.spyOn(libraryApi, "listBookmarks").mockRejectedValue(
      new SafeLibraryError("NETWORK_ERROR", 0),
    );

    render(
      <LibraryProvider>
        <LibraryScreen />
      </LibraryProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("تعذّر عرض المكتبة")).toBeInTheDocument();
    });
    // The toolbar stays, so the selection can be corrected without a reload.
    const search = screen.getByRole("searchbox");
    expect(search).toBeInTheDocument();
    expect(search).toHaveAttribute("maxlength", "100");
  });

  it("converges the list after a lost removal is settled by the readback", async () => {
    signIn();
    const list = vi.spyOn(libraryApi, "listBookmarks");
    list.mockResolvedValueOnce(
      listResponse([availableEntry], {
        bookmarkCount: 1,
        availableIllustratedCount: 1,
        availableTextCount: 0,
        unavailableCount: 0,
      }),
    );
    // The removal is committed on the server, but its response is lost.
    vi.spyOn(libraryApi, "removeBookmark").mockRejectedValue(
      new Error("network down"),
    );
    // The removal was committed on the server, so the Work has no relation of the
    // account any more and the stable identity is unknown.
    vi.spyOn(libraryApi, "getWorkStateById").mockResolvedValue({
      workId,
      availability: "unknown",
      bookmark: null,
      rating: null,
    });

    render(
      <LibraryProvider>
        <LibraryScreen />
      </LibraryProvider>,
    );
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Example Work" }),
      ).toBeInTheDocument();
    });

    // The list answers without the removed entry after the readback settled it.
    list.mockResolvedValue(
      listResponse([], {
        bookmarkCount: 0,
        availableIllustratedCount: 0,
        availableTextCount: 0,
        unavailableCount: 0,
      }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "إزالة Example Work من المكتبة" }),
    );
    await waitFor(() => {
      expect(
        screen.queryByRole("heading", { name: "Example Work" }),
      ).not.toBeInTheDocument();
    });
  });

  it("answers a first failure with an error and a retry instead of a load", async () => {
    signIn();
    const list = vi
      .spyOn(libraryApi, "listBookmarks")
      .mockRejectedValueOnce(new SafeLibraryError("NETWORK_ERROR", 0))
      .mockResolvedValue(
        listResponse([availableEntry], {
          bookmarkCount: 1,
          availableIllustratedCount: 1,
          availableTextCount: 0,
          unavailableCount: 0,
        }),
      );

    render(
      <LibraryProvider>
        <LibraryScreen />
      </LibraryProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("تعذّر عرض المكتبة")).toBeInTheDocument();
    });
    expect(screen.queryByText("جارٍ تحميل مكتبتك")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "إعادة المحاولة" }));
    await waitFor(() => {
      expect(screen.getByText("Example Work")).toBeInTheDocument();
    });
    expect(list).toHaveBeenCalledTimes(2);
  });

  it("traverses the pages with the shared pagination family", async () => {
    signIn();
    const firstPage = listResponse([availableEntry], {
      bookmarkCount: 30,
      availableIllustratedCount: 30,
      availableTextCount: 0,
      unavailableCount: 0,
    });
    const secondPage = listResponse([unavailableEntry], {
      bookmarkCount: 30,
      availableIllustratedCount: 30,
      availableTextCount: 0,
      unavailableCount: 0,
    });
    const list = vi
      .spyOn(libraryApi, "listBookmarks")
      .mockResolvedValueOnce({
        ...firstPage,
        pagination: {
          page: 1,
          limit: LIBRARY_PAGE_SIZE,
          total: 30,
          totalPages: 2,
          hasNextPage: true,
          hasPreviousPage: false,
        },
      })
      .mockResolvedValue({
        ...secondPage,
        pagination: {
          page: 2,
          limit: LIBRARY_PAGE_SIZE,
          total: 30,
          totalPages: 2,
          hasNextPage: false,
          hasPreviousPage: true,
        },
      });

    render(
      <LibraryProvider>
        <LibraryScreen />
      </LibraryProvider>,
    );

    const pager = await screen.findByRole("navigation", {
      name: "صفحات المحفوظات",
    });
    expect(pager).toBeInTheDocument();
    expect(within(pager).getByRole("status")).toHaveTextContent(
      "الصفحة 1 من 2",
    );

    fireEvent.click(screen.getByRole("button", { name: "التالي" }));
    await waitFor(() => {
      const current = screen.getByRole("navigation", {
        name: "صفحات المحفوظات",
      });
      expect(within(current).getByRole("status")).toHaveTextContent(
        "الصفحة 2 من 2",
      );
    });
    expect(list).toHaveBeenCalledTimes(2);
    expect(list.mock.calls[1]?.[0]).toMatchObject({ page: 2 });
  });
  it("confirms a removal through the server and offers a real new-save undo", async () => {
    signIn();
    vi.spyOn(libraryApi, "listBookmarks").mockResolvedValue(
      listResponse([availableEntry], {
        bookmarkCount: 1,
        availableIllustratedCount: 1,
        availableTextCount: 0,
        unavailableCount: 0,
      }),
    );
    const remove = vi.spyOn(libraryApi, "removeBookmark").mockResolvedValue({
      workId,
      bookmark: null,
    });
    const save = vi.spyOn(libraryApi, "saveBookmark").mockResolvedValue({
      workId,
      bookmark: { savedAt: "2026-11-03T10:00:00.000Z" },
    });

    render(
      <LibraryProvider>
        <LibraryScreen />
      </LibraryProvider>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Example Work" }),
      ).toBeInTheDocument();
    });
    fireEvent.click(
      screen.getByRole("button", { name: "إزالة Example Work من المكتبة" }),
    );
    await waitFor(() => {
      expect(remove).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(screen.getByText("أُزيل العمل من محفوظاتك.")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "تراجع" }));
    await waitFor(() => {
      expect(save).toHaveBeenCalledTimes(1);
    });
    expect(save.mock.calls[0]?.[0]).toBe(workId);
  });

  it("presents an actual failed GET of the list as a failure and not as an empty library", async () => {
    signIn();
    const client = createClient();
    vi.spyOn(libraryApi, "listBookmarks").mockRejectedValue(
      new SafeLibraryError("UNAUTHORIZED", 401),
    );

    render(
      <QueryClientProvider client={client}>
        <LibraryScreen />
      </QueryClientProvider>,
    );

    // The failed read is a failure and not an empty library, so the saved Works of
    // the account are not shown.
    await waitFor(() => {
      expect(screen.getByText("تعذّر عرض المكتبة")).toBeInTheDocument();
    });
    expect(screen.queryByText("Example Work")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("الأعمال المحفوظة")).not.toBeInTheDocument();

    // The failed read reached the one owner of the denial, so the scope of the list
    // is closed and the account denial reaches every personal scope, including the
    // scope that mounts later.
    expect(libraryAccessSnapshot(client, libraryScope("list")).denied).toBe(
      true,
    );
    expect(libraryAccessSnapshot(client, libraryScope("summary")).denied).toBe(
      true,
    );
  });
});

describe("LibraryScreen command reconciliation inside the owned lifetime", () => {
  it("closes the library of the account when a removal is denied", async () => {
    signIn();
    vi.spyOn(libraryApi, "listBookmarks").mockResolvedValue(
      listResponse([availableEntry], {
        bookmarkCount: 1,
        availableIllustratedCount: 1,
        availableTextCount: 0,
        unavailableCount: 0,
      }),
    );
    const removal = vi
      .spyOn(libraryApi, "removeBookmark")
      .mockRejectedValue(new SafeLibraryError("UNAUTHORIZED", 401));

    render(
      <LibraryProvider>
        <LibraryScreen />
      </LibraryProvider>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Example Work" }),
      ).toBeInTheDocument();
    });
    fireEvent.click(
      screen.getByRole("button", { name: "إزالة Example Work من المكتبة" }),
    );

    // The account may not use the personal library at all, so the library of the
    // account is closed and the saved Works are gone.
    await waitFor(() => {
      expect(screen.getByText("تعذّر عرض المكتبة")).toBeInTheDocument();
    });
    expect(
      screen.queryByRole("heading", { name: "Example Work" }),
    ).not.toBeInTheDocument();
    expect(removal).toHaveBeenCalledTimes(1);
  });

  it("holds the removal of a Work while the reconciliation of its conflict runs", async () => {
    signIn();
    const totals = {
      bookmarkCount: 1,
      availableIllustratedCount: 1,
      availableTextCount: 0,
      unavailableCount: 0,
    };
    // The list of the account answers again after the conflict, so the
    // reconciliation of the conflict is still running.
    let listCalls = 0;
    let release: (() => void) | undefined;
    vi.spyOn(libraryApi, "listBookmarks").mockImplementation(() => {
      listCalls += 1;
      if (listCalls === 1) {
        return Promise.resolve(listResponse([availableEntry], totals));
      }
      return new Promise((resolve) => {
        release = () => {
          resolve(listResponse([availableEntry], totals));
        };
      });
    });
    const removal = vi
      .spyOn(libraryApi, "removeBookmark")
      .mockRejectedValue(new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409));
    // The owned readback of the stable identity answers with the current relation.
    vi.spyOn(libraryApi, "getWorkStateById").mockResolvedValue({
      workId,
      availability: "available",
      bookmark: { savedAt },
      rating: null,
    });

    render(
      <LibraryProvider>
        <LibraryScreen />
      </LibraryProvider>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Example Work" }),
      ).toBeInTheDocument();
    });
    fireEvent.click(
      screen.getByRole("button", { name: "إزالة Example Work من المكتبة" }),
    );

    // The conflict is shown, and the removal stays closed while the reconciliation
    // of the conflict is still running, because the guard of the Work is held.
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain(
        "تغيّرت حالة المحفوظة. حدّث العرض ثم أعد المحاولة.",
      );
    });
    expect(
      screen.getByRole("button", { name: "إزالة Example Work من المكتبة" }),
    ).toBeDisabled();

    // The reconciliation answers, and the removal is possible again.
    await act(async () => {
      release?.();
      await Promise.resolve();
    });
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "إزالة Example Work من المكتبة" }),
      ).toBeEnabled();
    });
    expect(removal).toHaveBeenCalledTimes(1);
  });

  it("keeps the removal of an owned relation of an unavailable Work possible", async () => {
    signIn();
    vi.spyOn(libraryApi, "listBookmarks").mockResolvedValue(
      listResponse([unavailableEntry], {
        bookmarkCount: 1,
        availableIllustratedCount: 0,
        availableTextCount: 0,
        unavailableCount: 1,
      }),
    );

    render(
      <LibraryProvider>
        <LibraryScreen />
      </LibraryProvider>,
    );

    // The Work is not available, but the account owns the relation, so the removal
    // stays possible.
    const control = await screen.findByRole("button", { name: /من المكتبة/ });
    expect(control).toBeEnabled();
    expect(screen.getAllByText("غير متاح حاليًا").length).toBeGreaterThan(0);
  });
});

describe("LibraryScreen usable recovery inside the admitted presentation", () => {
  it("offers a usable check for a lost undo and recovers it without a replay", async () => {
    signIn();
    // The list carries the saved Work until the removal is confirmed, and the
    // removal takes it out of the list of the account.
    const totals = {
      bookmarkCount: 1,
      availableIllustratedCount: 1,
      availableTextCount: 0,
      unavailableCount: 0,
    };
    let listCalls = 0;
    vi.spyOn(libraryApi, "listBookmarks").mockImplementation(() => {
      listCalls += 1;
      if (listCalls === 1) {
        return Promise.resolve(listResponse([availableEntry], totals));
      }
      return Promise.resolve(listResponse([], totals));
    });
    const removal = vi.spyOn(libraryApi, "removeBookmark").mockResolvedValue({
      workId,
      bookmark: null,
    });
    // The undo of that removal is committed, but its response is lost.
    const save = vi
      .spyOn(libraryApi, "saveBookmark")
      .mockRejectedValue(new Error("network down"));
    // The first readback of the stable identity fails, so the outcome stays unknown
    // and the recovery is still offered.
    let readbackCalls = 0;
    vi.spyOn(libraryApi, "getWorkStateById").mockImplementation(() => {
      readbackCalls += 1;
      if (readbackCalls === 1) {
        return Promise.reject(new SafeLibraryError("NETWORK_ERROR", 0));
      }
      return Promise.resolve({
        workId,
        availability: "available",
        bookmark: { savedAt },
        rating: null,
      });
    });

    render(
      <LibraryProvider>
        <LibraryScreen />
      </LibraryProvider>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Example Work" }),
      ).toBeInTheDocument();
    });
    fireEvent.click(
      screen.getByRole("button", { name: "إزالة Example Work من المكتبة" }),
    );

    // The removal is confirmed, so the undo of it is offered and takes the focus.
    const undoControl = await screen.findByRole("button", { name: "تراجع" });
    await waitFor(() => {
      expect(undoControl).toHaveFocus();
    });
    fireEvent.click(undoControl);

    // The response of the undo is lost, so the outcome stays unknown and the check
    // is offered.
    await waitFor(() => {
      expect(
        screen.getAllByText(
          "لم نتأكد من نتيجة الطلب. سنتحقق من الحالة المحفوظة قبل أي إجراء آخر.",
        ).length,
      ).toBeGreaterThan(0);
    });
    const check = screen.getByRole("button", { name: "التحقق من الحالة" });

    // The check reads the current state, and it never replays the save or the
    // removal.
    fireEvent.click(check);
    await waitFor(() => {
      expect(readbackCalls).toBe(2);
    });
    expect(save).toHaveBeenCalledTimes(1);
    expect(removal).toHaveBeenCalledTimes(1);

    // The state is known now, so the check retires. The outcome stays unknown for
    // the caller, because a matching state never proves which request caused it.
    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: "التحقق من الحالة" }),
      ).not.toBeInTheDocument();
    });
    expect(
      screen.getAllByText(
        "لم نتأكد من نتيجة الطلب. سنتحقق من الحالة المحفوظة قبل أي إجراء آخر.",
      ).length,
    ).toBeGreaterThan(0);
  });
});

describe("LibraryScreen stable identity semantics", () => {
  it("keeps the saved Work when the readback says its relation is still there", async () => {
    signIn();
    const totals = {
      bookmarkCount: 1,
      availableIllustratedCount: 1,
      availableTextCount: 0,
      unavailableCount: 0,
    };
    const list = vi.spyOn(libraryApi, "listBookmarks");
    list.mockResolvedValue(listResponse([availableEntry], totals));
    // The removal was not committed and its response is lost. The readback answers
    // with the available stable identity of a Work that keeps its relation.
    const removal = vi
      .spyOn(libraryApi, "removeBookmark")
      .mockRejectedValue(new Error("network down"));
    const readback = vi
      .spyOn(libraryApi, "getWorkStateById")
      .mockResolvedValue({
        workId,
        availability: "available",
        bookmark: { savedAt },
        rating: null,
      });

    render(
      <LibraryProvider>
        <LibraryScreen />
      </LibraryProvider>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Example Work" }),
      ).toBeInTheDocument();
    });
    fireEvent.click(
      screen.getByRole("button", { name: "إزالة Example Work من المكتبة" }),
    );

    // The readback established that the relation is still there, so the Work stays
    // in the library of the account.
    await waitFor(() => {
      expect(readback).toHaveBeenCalled();
    });
    expect(
      screen.getByRole("heading", { name: "Example Work" }),
    ).toBeInTheDocument();
    expect(removal).toHaveBeenCalledTimes(1);
  });

  it("keeps the removal of an unavailable Work with a retained relation possible", async () => {
    signIn();
    vi.spyOn(libraryApi, "listBookmarks").mockResolvedValue(
      listResponse([unavailableEntry], {
        bookmarkCount: 1,
        availableIllustratedCount: 0,
        availableTextCount: 0,
        unavailableCount: 1,
      }),
    );
    // The Work is not available any more, but it keeps the relation of the account,
    // so the stable identity is unavailable and the removal stays possible.
    vi.spyOn(libraryApi, "removeBookmark").mockRejectedValue(
      new Error("network down"),
    );
    vi.spyOn(libraryApi, "getWorkStateById").mockResolvedValue({
      workId: otherWorkId,
      availability: "unavailable",
      bookmark: { savedAt },
      rating: null,
    });

    render(
      <LibraryProvider>
        <LibraryScreen />
      </LibraryProvider>,
    );

    await waitFor(() => {
      expect(screen.getAllByText("غير متاح حاليًا").length).toBeGreaterThan(0);
    });
    const control = await screen.findByRole("button", { name: /من المكتبة/ });
    expect(control).toBeEnabled();
  });
});

describe("LibraryScreen conflict recovery inside the owned lifetime", () => {
  it("blocks a repeated removal while the relation of the Work is unresolved", async () => {
    signIn();
    vi.spyOn(libraryApi, "listBookmarks").mockResolvedValue(
      listResponse([availableEntry], {
        bookmarkCount: 1,
        availableIllustratedCount: 1,
        availableTextCount: 0,
        unavailableCount: 0,
      }),
    );
    const removal = vi
      .spyOn(libraryApi, "removeBookmark")
      .mockRejectedValue(new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409));
    // The authoritative read of the stable identity fails, so the current state of
    // the relation is not established.
    vi.spyOn(libraryApi, "getWorkStateById").mockRejectedValue(
      new SafeLibraryError("NETWORK_ERROR", 0),
    );

    render(
      <LibraryProvider>
        <LibraryScreen />
      </LibraryProvider>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Example Work" }),
      ).toBeInTheDocument();
    });
    fireEvent.click(
      screen.getByRole("button", { name: "إزالة Example Work من المكتبة" }),
    );

    // The row is retained, but the removal is closed while the relation of that Work
    // is unresolved, so a second removal is never dispatched against it.
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "إزالة Example Work من المكتبة" }),
      ).toBeDisabled();
    });
    expect(
      screen.getByRole("heading", { name: "Example Work" }),
    ).toBeInTheDocument();
    expect(removal).toHaveBeenCalledTimes(1);
  });

  it("makes a new removal possible again after the conflict was reconciled", async () => {
    signIn();
    vi.spyOn(libraryApi, "listBookmarks").mockResolvedValue(
      listResponse([availableEntry], {
        bookmarkCount: 1,
        availableIllustratedCount: 1,
        availableTextCount: 0,
        unavailableCount: 0,
      }),
    );
    const removal = vi
      .spyOn(libraryApi, "removeBookmark")
      .mockRejectedValueOnce(
        new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409),
      )
      .mockResolvedValue({ workId, bookmark: null });
    // The owned readback of the stable identity answers with the current relation.
    vi.spyOn(libraryApi, "getWorkStateById").mockResolvedValue({
      workId,
      availability: "available",
      bookmark: { savedAt },
      rating: null,
    });

    render(
      <LibraryProvider>
        <LibraryScreen />
      </LibraryProvider>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Example Work" }),
      ).toBeInTheDocument();
    });
    fireEvent.click(
      screen.getByRole("button", { name: "إزالة Example Work من المكتبة" }),
    );

    // The conflict is reconciled by the owned readback, so the removal is possible
    // again and no second check is offered.
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "إزالة Example Work من المكتبة" }),
      ).toBeEnabled();
    });
    expect(
      screen.queryByRole("button", { name: "التحقق من الحالة" }),
    ).not.toBeInTheDocument();

    // The next removal is dispatched, because the current state is known.
    fireEvent.click(
      screen.getByRole("button", { name: "إزالة Example Work من المكتبة" }),
    );
    await waitFor(() => {
      expect(removal).toHaveBeenCalledTimes(2);
    });
  });

  it("makes the removal of an owned unavailable relation possible again after a conflict", async () => {
    signIn();
    vi.spyOn(libraryApi, "listBookmarks").mockResolvedValue(
      listResponse([unavailableEntry], {
        bookmarkCount: 1,
        availableIllustratedCount: 0,
        availableTextCount: 0,
        unavailableCount: 1,
      }),
    );
    const removal = vi
      .spyOn(libraryApi, "removeBookmark")
      .mockRejectedValueOnce(
        new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409),
      )
      .mockResolvedValue({ workId: otherWorkId, bookmark: null });
    // The authoritative read proves that the account still owns the relation of a
    // Work that is not available any more.
    vi.spyOn(libraryApi, "getWorkStateById").mockResolvedValue({
      workId: otherWorkId,
      availability: "unavailable",
      bookmark: { savedAt },
      rating: null,
    });

    render(
      <LibraryProvider>
        <LibraryScreen />
      </LibraryProvider>,
    );

    const remove = await screen.findByRole("button", {
      name: "إزالة عمل محفوظ غير متاح من المكتبة",
    });
    fireEvent.click(remove);

    // The relation conflict is reconciled by the owned readback, so the removal of
    // the owned relation is possible again.
    await waitFor(() => {
      expect(
        screen.getByRole("button", {
          name: "إزالة عمل محفوظ غير متاح من المكتبة",
        }),
      ).toBeEnabled();
    });
    // The saved metadata of the unavailable Work stays minimal.
    expect(
      document.querySelector('article[data-availability="unavailable"]'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "فتح تفاصيل عمل محفوظ غير متاح" }),
    ).not.toBeInTheDocument();

    // The next removal is dispatched, because the current state is known.
    fireEvent.click(
      screen.getByRole("button", {
        name: "إزالة عمل محفوظ غير متاح من المكتبة",
      }),
    );
    await waitFor(() => {
      expect(removal).toHaveBeenCalledTimes(2);
    });
  });
});
