import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type {
  AuthUserData,
  CatalogWorkDetail,
  PersonalWorkState,
} from "@fury/contracts";
import { authApi } from "@/features/auth/api/auth.api";
import { AUTH_SESSION_QUERY_KEY } from "@/features/auth/hooks/auth.hooks";
import { imageBoundary } from "@/features/public-catalog/components/public-image.test-helper";
import { usersApi } from "@/features/users/api/users.api";

import { libraryApi } from "@/features/library/api/library.api";
import {
  libraryScope,
  publishLibraryDenial,
} from "@/features/library/hooks/library.access";
import { useWorkLibraryStateById } from "@/features/library/hooks/library.hooks";
import { SafeLibraryError } from "@/features/library/model/library.errors";
import { libraryCopy } from "@/features/library/model/library.presentation";

import { StorySidebar } from "./StorySidebar";

const workId = "11111111-1111-4111-8111-111111111111";

const work: CatalogWorkDetail = {
  slug: "example-work",
  title: "Example Work",
  alternativeTitle: null,
  type: "manga",
  storyStatus: "ongoing",
  synopsis: "A complete synopsis that satisfies the public catalog contract.",
  author: "Example Author",
  artist: null,
  tags: [],
  categories: [],
  coverPath: "/api/v1/content/works/example-work/cover",
  backgroundPath: null,
  publishedAt: "2026-11-01T10:00:00.000Z",
};

const LibraryProvider = ({ children }: Readonly<{ children: ReactNode }>) => (
  <QueryClientProvider
    client={
      new QueryClient({
        defaultOptions: { queries: { retry: false, gcTime: 0 } },
      })
    }
  >
    {children}
  </QueryClientProvider>
);

const SidebarProvider = ({
  client,
  children,
}: Readonly<{ client: QueryClient; children: ReactNode }>) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);

const sessionAccount = (id: string): AuthUserData => ({
  user: {
    id,
    fullName: "Library Reader",
    email: "reader@example.test",
    role: "USER" as const,
    status: "ACTIVE" as const,
    emailVerifiedAt: "2026-11-01T10:00:00.000Z",
    createdAt: "2026-11-01T10:00:00.000Z",
    updatedAt: "2026-11-01T10:00:00.000Z",
  },
});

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

beforeEach(() => {
  imageBoundary();
});

afterEach(() => {
  vi.restoreAllMocks();
});

const enabledSaveControl = async (): Promise<HTMLElement> => {
  const control = await screen.findByRole("button", {
    name: /احفظ في المكتبة/,
  });
  await waitFor(() => {
    expect(control).toBeEnabled();
  });
  return control;
};

describe("StorySidebar personal library controls", () => {
  it("offers a real save control instead of a disabled placeholder", async () => {
    signIn();
    vi.spyOn(libraryApi, "getWorkStateBySlug").mockResolvedValue({
      workId,
      availability: "available",
      bookmark: null,
      rating: null,
    });
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: work.slug,
      aggregate: { count: 0, average: null },
    });

    render(
      <LibraryProvider>
        <StorySidebar work={work} />
      </LibraryProvider>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /احفظ في المكتبة/ }),
      ).toBeEnabled();
    });
    expect(screen.getByText("التعليقات غير متاحة بعد.")).toBeInTheDocument();
  });

  it("saves the bookmark through the library API and reflects the retained state", async () => {
    signIn();
    vi.spyOn(libraryApi, "getWorkStateBySlug").mockResolvedValue({
      workId,
      availability: "available",
      bookmark: null,
      rating: null,
    });
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: work.slug,
      aggregate: { count: 0, average: null },
    });
    const save = vi.spyOn(libraryApi, "saveBookmark").mockResolvedValue({
      workId,
      bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
    });

    render(
      <LibraryProvider>
        <StorySidebar work={work} />
      </LibraryProvider>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /احفظ في المكتبة/ }),
      ).toBeEnabled();
    });
    fireEvent.click(screen.getByRole("button", { name: /احفظ في المكتبة/ }));

    await waitFor(() => {
      expect(save).toHaveBeenCalledTimes(1);
    });
    expect(save.mock.calls[0]?.[0]).toBe(workId);
  });

  it("refreshes the retained state after a confirmed save", async () => {
    signIn();
    const state = vi.spyOn(libraryApi, "getWorkStateBySlug").mockResolvedValue({
      workId,
      availability: "available",
      bookmark: null,
      rating: null,
    });
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: work.slug,
      aggregate: { count: 0, average: null },
    });
    vi.spyOn(libraryApi, "saveBookmark").mockResolvedValue({
      workId,
      bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
    });

    render(
      <LibraryProvider>
        <StorySidebar work={work} />
      </LibraryProvider>,
    );
    await waitFor(() => {
      expect(state).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /احفظ في المكتبة/ }),
      ).toBeEnabled();
    });

    fireEvent.click(screen.getByRole("button", { name: /احفظ في المكتبة/ }));
    await waitFor(() => {
      expect(state).toHaveBeenCalledTimes(2);
    });
  });

  it("shows the owner's retained score and the public aggregate", async () => {
    signIn();
    vi.spyOn(libraryApi, "getWorkStateBySlug").mockResolvedValue({
      workId,
      availability: "available",
      bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
      rating: { score: 4 },
    });
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: work.slug,
      aggregate: { count: 2, average: 3.5 },
    });

    render(
      <LibraryProvider>
        <StorySidebar work={work} />
      </LibraryProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole("radio", { name: "4 من 5" })).toBeChecked();
    });
    expect(screen.getByText("3.5")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /محفوظ/ })).toBeInTheDocument();
  });

  it("sends the chosen score through the rating command", async () => {
    signIn();
    vi.spyOn(libraryApi, "getWorkStateBySlug").mockResolvedValue({
      workId,
      availability: "available",
      bookmark: null,
      rating: null,
    });
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: work.slug,
      aggregate: { count: 0, average: null },
    });
    const rate = vi.spyOn(libraryApi, "setRating").mockResolvedValue({
      workId,
      rating: { score: 5 },
      aggregate: { count: 1, average: 5 },
    });

    render(
      <LibraryProvider>
        <StorySidebar work={work} />
      </LibraryProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole("radio", { name: "5 من 5" })).toBeEnabled();
    });
    fireEvent.click(screen.getByRole("radio", { name: "5 من 5" }));

    await waitFor(() => {
      expect(rate).toHaveBeenCalledTimes(1);
    });
    expect(rate.mock.calls[0]?.[0]).toBe(workId);
    expect(rate.mock.calls[0]?.[1]).toBe(5);
  });
  it("keeps the admitted controls unavailable without a current session", async () => {
    vi.spyOn(libraryApi, "getWorkStateBySlug").mockResolvedValue({
      workId,
      availability: "available",
      bookmark: null,
      rating: null,
    });
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: work.slug,
      aggregate: { count: 0, average: null },
    });

    render(
      <LibraryProvider>
        <StorySidebar work={work} />
      </LibraryProvider>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /احفظ في المكتبة/ }),
      ).toBeDisabled();
    });
    expect(screen.getByRole("radio", { name: "5 من 5" })).toBeDisabled();
  });

  it("issues one command while a duplicate activation is still pending", async () => {
    signIn();
    vi.spyOn(libraryApi, "getWorkStateBySlug").mockResolvedValue({
      workId,
      availability: "available",
      bookmark: null,
      rating: null,
    });
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: work.slug,
      aggregate: { count: 0, average: null },
    });
    let resolveSave:
      | ((value: { workId: string; bookmark: { savedAt: string } }) => void)
      | undefined;
    const save = vi.spyOn(libraryApi, "saveBookmark").mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSave = resolve;
        }),
    );

    render(
      <LibraryProvider>
        <StorySidebar work={work} />
      </LibraryProvider>,
    );

    const control = await enabledSaveControl();
    fireEvent.click(control);
    fireEvent.click(control);
    expect(save).toHaveBeenCalledTimes(1);

    resolveSave?.({
      workId,
      bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
    });
    await waitFor(() => {
      expect(control).toBeEnabled();
    });
  });

  it("reports a lost response as uncertain and recovers through an authoritative readback", async () => {
    signIn();
    vi.spyOn(libraryApi, "getWorkStateBySlug")
      .mockResolvedValueOnce({
        workId,
        availability: "available",
        bookmark: null,
        rating: null,
      })
      .mockResolvedValue({
        workId,
        availability: "available",
        bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
        rating: null,
      });
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: work.slug,
      aggregate: { count: 0, average: null },
    });
    // The authoritative readback reads the stable identity of the Work.
    vi.spyOn(libraryApi, "getWorkStateById").mockResolvedValue({
      workId,
      availability: "available",
      bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
      rating: null,
    });
    const save = vi
      .spyOn(libraryApi, "saveBookmark")
      .mockRejectedValue(new SafeLibraryError("NETWORK_ERROR", 0));

    render(
      <LibraryProvider>
        <StorySidebar work={work} />
      </LibraryProvider>,
    );

    const control = await enabledSaveControl();
    fireEvent.click(control);
    await waitFor(() => {
      expect(screen.getByText(/لم نتأكد من نتيجة الطلب/)).toBeInTheDocument();
    });
    // The lost write is never replayed, and the authoritative read establishes the
    // current state without claiming that this request caused it.
    expect(save).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /محفوظ/ })).toBeInTheDocument();
    });
    expect(screen.getByText(/لم نتأكد من نتيجة الطلب/)).toBeInTheDocument();
  });

  it("keeps the outcome unknown when the readback after a lost response fails", async () => {
    signIn();
    vi.spyOn(libraryApi, "getWorkStateBySlug")
      .mockResolvedValueOnce({
        workId,
        availability: "available",
        bookmark: null,
        rating: null,
      })
      .mockRejectedValue(new SafeLibraryError("NETWORK_ERROR", 0));
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: work.slug,
      aggregate: { count: 0, average: null },
    });
    // The authoritative readback reads the stable identity of the Work.
    vi.spyOn(libraryApi, "getWorkStateById").mockResolvedValue({
      workId,
      availability: "available",
      bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
      rating: null,
    });
    const save = vi
      .spyOn(libraryApi, "saveBookmark")
      .mockRejectedValue(new SafeLibraryError("NETWORK_ERROR", 0));

    render(
      <LibraryProvider>
        <StorySidebar work={work} />
      </LibraryProvider>,
    );

    const control = await enabledSaveControl();
    fireEvent.click(control);
    await waitFor(() => {
      expect(screen.getByText(/لم نتأكد من نتيجة الطلب/)).toBeInTheDocument();
    });
    expect(save).toHaveBeenCalledTimes(1);
    expect(
      screen.queryByRole("button", { name: /محفوظ/ }),
    ).not.toBeInTheDocument();
  });

  it("reports a lost rating response as uncertain and never as a success", async () => {
    signIn();
    vi.spyOn(libraryApi, "getWorkStateBySlug").mockResolvedValue({
      workId,
      availability: "available",
      bookmark: null,
      rating: null,
    });
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: work.slug,
      aggregate: { count: 0, average: null },
    });
    const rate = vi
      .spyOn(libraryApi, "setRating")
      .mockRejectedValue(new SafeLibraryError("NETWORK_ERROR", 0));

    render(
      <LibraryProvider>
        <StorySidebar work={work} />
      </LibraryProvider>,
    );

    const radio = await screen.findByRole("radio", { name: "5 من 5" });
    await waitFor(() => {
      expect(radio).toBeEnabled();
    });
    fireEvent.click(radio);

    await waitFor(() => {
      expect(screen.getByText(/لم نتأكد من نتيجة الطلب/)).toBeInTheDocument();
    });
    expect(rate).toHaveBeenCalledTimes(1);
    expect(
      screen.queryByText("لا يمكنك تنفيذ هذا الإجراء على هذه المحفوظات."),
    ).toBeNull();
  });

  it("returns the keyboard focus to the save control after its command settles", async () => {
    signIn();
    vi.spyOn(libraryApi, "getWorkStateBySlug").mockResolvedValue({
      workId,
      availability: "available",
      bookmark: null,
      rating: null,
    });
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: work.slug,
      aggregate: { count: 0, average: null },
    });
    vi.spyOn(libraryApi, "saveBookmark").mockResolvedValue({
      workId,
      bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
    });

    render(
      <LibraryProvider>
        <StorySidebar work={work} />
      </LibraryProvider>,
    );

    const control = await enabledSaveControl();
    control.focus();
    fireEvent.click(control);

    await waitFor(() => {
      expect(document.activeElement).toBe(control);
    });
  });

  it("returns the keyboard focus to the chosen rating after its command settles", async () => {
    signIn();
    vi.spyOn(libraryApi, "getWorkStateBySlug")
      .mockResolvedValueOnce({
        workId,
        availability: "available",
        bookmark: null,
        rating: null,
      })
      .mockResolvedValue({
        workId,
        availability: "available",
        bookmark: null,
        rating: { score: 5 },
      });
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: work.slug,
      aggregate: { count: 1, average: 5 },
    });
    vi.spyOn(libraryApi, "setRating").mockResolvedValue({
      workId,
      rating: { score: 5 },
      aggregate: { count: 1, average: 5 },
    });

    render(
      <LibraryProvider>
        <StorySidebar work={work} />
      </LibraryProvider>,
    );

    const radio = await screen.findByRole("radio", { name: "5 من 5" });
    await waitFor(() => {
      expect(radio).toBeEnabled();
    });
    radio.focus();
    fireEvent.click(radio);

    await waitFor(() => {
      expect(document.activeElement).toBe(radio);
    });
  });

  it("names an unavailable Work instead of failing silently", async () => {
    signIn();
    vi.spyOn(libraryApi, "getWorkStateBySlug").mockResolvedValue({
      workId,
      availability: "available",
      bookmark: null,
      rating: null,
    });
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: work.slug,
      aggregate: { count: 0, average: null },
    });
    vi.spyOn(libraryApi, "saveBookmark").mockRejectedValue(
      new SafeLibraryError("HTTP_ERROR", 404),
    );

    render(
      <LibraryProvider>
        <StorySidebar work={work} />
      </LibraryProvider>,
    );

    const control = await enabledSaveControl();
    fireEvent.click(control);
    await waitFor(() => {
      expect(
        screen.getByText("هذا العمل لم يعد متاحًا. يمكنك إزالة المحفوظة فقط."),
      ).toBeInTheDocument();
    });
  });

  it("stops the controls when the personal read fails", async () => {
    signIn();
    vi.spyOn(libraryApi, "getWorkStateBySlug").mockRejectedValue(
      new SafeLibraryError("NETWORK_ERROR", 0),
    );
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: work.slug,
      aggregate: { count: 0, average: null },
    });

    render(
      <LibraryProvider>
        <StorySidebar work={work} />
      </LibraryProvider>,
    );

    const control = await screen.findByRole("button", {
      name: /احفظ في المكتبة/,
    });
    await waitFor(() => {
      expect(screen.getByText(/لم يكتمل تحديث محفوظاتك/)).toBeInTheDocument();
    });
    expect(control).toBeDisabled();
    expect(screen.getByRole("radio", { name: "3 من 5" })).toBeDisabled();
  });

  it("shows the failure of the later operation instead of the first one", async () => {
    signIn();
    vi.spyOn(libraryApi, "getWorkStateBySlug").mockResolvedValue({
      workId,
      availability: "available",
      bookmark: null,
      rating: null,
    });
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: work.slug,
      aggregate: { count: 0, average: null },
    });
    vi.spyOn(libraryApi, "saveBookmark").mockRejectedValue(
      new SafeLibraryError("RATE_LIMIT_EXCEEDED", 429),
    );
    vi.spyOn(libraryApi, "setRating").mockRejectedValue(
      new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409),
    );

    render(
      <LibraryProvider>
        <StorySidebar work={work} />
      </LibraryProvider>,
    );
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /احفظ في المكتبة/ }),
      ).toBeEnabled();
    });

    // The save fails and the rating fails afterwards. The later failure is the
    // current outcome, so it is the one that is shown.
    fireEvent.click(screen.getByRole("button", { name: /احفظ في المكتبة/ }));
    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("radio", { name: "4 من 5" }));
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain("تغيّرت");
    });
  });

  it("offers a deliberate retry when the personal read failed", async () => {
    signIn();
    vi.spyOn(libraryApi, "getWorkStateBySlug").mockRejectedValue(
      new SafeLibraryError("NETWORK_ERROR", 0),
    );
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: work.slug,
      aggregate: { count: 0, average: null },
    });

    render(
      <LibraryProvider>
        <StorySidebar work={work} />
      </LibraryProvider>,
    );

    const retry = await screen.findByRole("button", { name: "إعادة المحاولة" });
    expect(retry).toBeInTheDocument();
  });

  it("keeps the removal of an owned relation possible for an unavailable Work", async () => {
    signIn();
    vi.spyOn(libraryApi, "getWorkStateBySlug").mockResolvedValue({
      workId,
      availability: "unavailable",
      bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
      rating: null,
    });
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: work.slug,
      aggregate: { count: 0, average: null },
    });

    render(
      <LibraryProvider>
        <StorySidebar work={work} />
      </LibraryProvider>,
    );

    const control = await screen.findByRole("button", { name: /محفوظ/ });
    await waitFor(() => {
      expect(control).toBeEnabled();
    });
    expect(screen.getByRole("radio", { name: "3 من 5" })).toBeDisabled();
  });

  it("does not dispatch the removal of an owned relation while the account is denied", async () => {
    signIn();
    vi.spyOn(libraryApi, "getWorkStateBySlug").mockResolvedValue({
      workId,
      availability: "available",
      bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
      rating: null,
    });
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: work.slug,
      aggregate: { count: 0, average: null },
    });
    const remove = vi
      .spyOn(libraryApi, "removeBookmark")
      .mockRejectedValue(new SafeLibraryError("UNAUTHORIZED", 401));

    render(
      <LibraryProvider>
        <StorySidebar work={work} />
      </LibraryProvider>,
    );

    const control = await screen.findByRole("button", { name: /محفوظ/ });
    await waitFor(() => {
      expect(control).toBeEnabled();
    });

    // The account denial of the answer stops the removal of the owned relation.
    fireEvent.click(control);
    await waitFor(() => {
      expect(remove).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(control).toBeDisabled();
    });
    fireEvent.click(control);
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it("never grants the creation of a relation for an unknown stable identity", async () => {
    signIn();
    vi.spyOn(libraryApi, "getWorkStateBySlug").mockResolvedValue({
      workId,
      availability: "unknown",
      bookmark: null,
      rating: null,
    });
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: work.slug,
      aggregate: { count: 0, average: null },
    });

    render(
      <LibraryProvider>
        <StorySidebar work={work} />
      </LibraryProvider>,
    );

    await screen.findByRole("button", { name: /احفظ في المكتبة/ });
    expect(
      screen.getByRole("button", { name: /احفظ في المكتبة/ }),
    ).toBeDisabled();
    expect(screen.getByRole("radio", { name: "3 من 5" })).toBeDisabled();
  });

  it("renders the same admitted controls for a text Work", async () => {
    signIn();
    const textWork: CatalogWorkDetail = { ...work, type: "novel" };
    vi.spyOn(libraryApi, "getWorkStateBySlug").mockResolvedValue({
      workId,
      availability: "available",
      bookmark: null,
      rating: null,
    });
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: textWork.slug,
      aggregate: { count: 2, average: 3 },
    });

    render(
      <LibraryProvider>
        <StorySidebar work={textWork} />
      </LibraryProvider>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /احفظ في المكتبة/ }),
      ).toBeEnabled();
    });
    expect(screen.getByText("3.0")).toBeInTheDocument();
    expect(document.querySelector("aside")?.textContent ?? "").toContain(
      "رواية",
    );
  });

  it("blocks the creation while the relation of the Work is denied", async () => {
    signIn();
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    vi.spyOn(libraryApi, "getWorkStateBySlug").mockResolvedValue({
      workId,
      availability: "available",
      bookmark: null,
      rating: null,
    });
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: work.slug,
      aggregate: { count: 0, average: null },
    });

    render(
      <SidebarProvider client={client}>
        <StorySidebar work={work} />
      </SidebarProvider>,
    );
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /احفظ في المكتبة/ }),
      ).toBeEnabled();
    });

    // A command of that Work lost a race, so the relation is denied until a newer
    // matching eligible read reconciles it.
    publishLibraryDenial(
      client,
      [libraryScope("work-state", work.slug)],
      new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409),
    );
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /احفظ في المكتبة/ }),
      ).toBeDisabled();
    });
  });

  it("follows the session with the rendered control eligibility", async () => {
    signIn();
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    vi.spyOn(libraryApi, "getWorkStateBySlug").mockResolvedValue({
      workId,
      availability: "available",
      bookmark: null,
      rating: null,
    });
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: work.slug,
      aggregate: { count: 0, average: null },
    });

    render(
      <SidebarProvider client={client}>
        <StorySidebar work={work} />
      </SidebarProvider>,
    );
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /احفظ في المكتبة/ }),
      ).toBeEnabled();
    });

    // The session ends, so the control is no longer eligible for a personal action.
    client.clear();
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /احفظ في المكتبة/ }),
      ).toBeDisabled();
    });
  });

  it("keeps the unknown outcome and its recovery after a remount", async () => {
    signIn();
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    vi.spyOn(libraryApi, "getWorkStateBySlug").mockResolvedValue({
      workId,
      availability: "available",
      bookmark: null,
      rating: null,
    });
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: work.slug,
      aggregate: { count: 0, average: null },
    });
    vi.spyOn(libraryApi, "saveBookmark").mockRejectedValue(
      new Error("network down"),
    );
    vi.spyOn(libraryApi, "getWorkStateById").mockRejectedValue(
      new SafeLibraryError("NETWORK_ERROR", 0),
    );

    const { unmount } = render(
      <SidebarProvider client={client}>
        <StorySidebar work={work} />
      </SidebarProvider>,
    );
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /احفظ في المكتبة/ }),
      ).toBeEnabled();
    });
    fireEvent.click(screen.getByRole("button", { name: /احفظ في المكتبة/ }));
    await screen.findByRole("button", { name: "التحقق من الحالة" });

    // The view is replaced, and the unknown outcome and its recovery survive it.
    unmount();
    render(
      <SidebarProvider client={client}>
        <StorySidebar work={work} />
      </SidebarProvider>,
    );
    expect(
      await screen.findByRole("button", { name: "التحقق من الحالة" }),
    ).toBeInTheDocument();
  });

  it("keeps a known conflict announced as a conflict when the check of its state fails", async () => {
    signIn();
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    vi.spyOn(libraryApi, "getWorkStateBySlug").mockResolvedValue({
      workId,
      availability: "available",
      bookmark: null,
      rating: null,
    });
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: work.slug,
      aggregate: { count: 0, average: null },
    });
    // The save lost a race, so the server answers with a conflict.
    vi.spyOn(libraryApi, "saveBookmark").mockRejectedValue(
      new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409),
    );
    // The owned readback of the stable identity does not answer.
    const readback = vi
      .spyOn(libraryApi, "getWorkStateById")
      .mockRejectedValue(new SafeLibraryError("NETWORK_ERROR", 0));

    render(
      <SidebarProvider client={client}>
        <StorySidebar work={work} />
      </SidebarProvider>,
    );
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /احفظ في المكتبة/ }),
      ).toBeEnabled();
    });
    fireEvent.click(screen.getByRole("button", { name: /احفظ في المكتبة/ }));

    // The known conflict is announced as a conflict, and the read of the current
    // state is offered.
    expect(await screen.findByRole("alert")).toHaveTextContent(
      libraryCopy.commandOutcome.conflict.message,
    );
    expect(
      screen.getByRole("button", { name: "التحقق من الحالة" }),
    ).toBeInTheDocument();

    // The offered check only reads, and its own read fails.
    fireEvent.click(screen.getByRole("button", { name: "التحقق من الحالة" }));
    await waitFor(() => {
      expect(readback).toHaveBeenCalledTimes(2);
    });

    // The announcement stays the known conflict, and the failed read never turns it
    // into an unknown write.
    expect(screen.getByRole("alert")).toHaveTextContent(
      libraryCopy.commandOutcome.conflict.message,
    );
    expect(
      screen.queryByText(libraryCopy.commandOutcome.uncertain.message),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "التحقق من الحالة" }),
    ).toBeInTheDocument();
  });

  it("makes the removal of an owned unavailable relation possible again and keeps the rating closed", async () => {
    signIn();
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    vi.spyOn(libraryApi, "getWorkStateBySlug").mockResolvedValue({
      workId,
      availability: "unavailable",
      bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
      rating: { score: 4 },
    });
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: work.slug,
      aggregate: { count: 0, average: null },
    });
    // The removal lost a race, so the server answers with a conflict.
    const removal = vi
      .spyOn(libraryApi, "removeBookmark")
      .mockRejectedValueOnce(
        new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409),
      )
      .mockResolvedValue({ workId, bookmark: null });
    // The authoritative read proves that the account still owns the relation of a
    // Work that is not available any more.
    vi.spyOn(libraryApi, "getWorkStateById").mockResolvedValue({
      workId,
      availability: "unavailable",
      bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
      rating: { score: 4 },
    });

    render(
      <SidebarProvider client={client}>
        <StorySidebar work={work} />
      </SidebarProvider>,
    );
    const control = await screen.findByRole("button", { name: /محفوظ/ });
    await waitFor(() => {
      expect(control).toBeEnabled();
    });

    fireEvent.click(control);

    // The relation conflict is reconciled by the owned readback, so the removal of
    // the owned relation is possible again.
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /محفوظ/ })).toBeEnabled();
    });
    // The rating of a Work that is not available stays closed, and the removal is
    // the only action the answer made possible.
    expect(screen.getByRole("radio", { name: "3 من 5" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: /محفوظ/ }));
    await waitFor(() => {
      expect(removal).toHaveBeenCalledTimes(2);
    });
  });

  it("converges the retained state after a lost save is settled by the readback", async () => {
    signIn();
    const state = vi.spyOn(libraryApi, "getWorkStateBySlug");
    state.mockResolvedValueOnce({
      workId,
      availability: "available",
      bookmark: null,
      rating: null,
    });
    // After the save was committed on the server, the state answers with the relation.
    state.mockResolvedValue({
      workId,
      availability: "available",
      bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
      rating: null,
    });
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: work.slug,
      aggregate: { count: 0, average: null },
    });
    // The save is committed on the server, but its response is lost.
    vi.spyOn(libraryApi, "saveBookmark").mockRejectedValue(
      new Error("network down"),
    );
    vi.spyOn(libraryApi, "getWorkStateById").mockResolvedValue({
      workId,
      availability: "available",
      bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
      rating: null,
    });

    render(
      <LibraryProvider>
        <StorySidebar work={work} />
      </LibraryProvider>,
    );
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /احفظ في المكتبة/ }),
      ).toBeEnabled();
    });

    fireEvent.click(screen.getByRole("button", { name: /احفظ في المكتبة/ }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /محفوظ/ })).toBeInTheDocument();
    });
  });

  it("hides the saved state of the previous account from the next one", async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    signIn();
    // The session query answers with the account that currently holds the session.
    vi.spyOn(usersApi, "getMe").mockImplementation(() =>
      Promise.resolve(
        client.getQueryData<AuthUserData>(AUTH_SESSION_QUERY_KEY) ??
          sessionAccount("user-a"),
      ),
    );
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    const releases: ((value: PersonalWorkState) => void)[] = [];
    vi.spyOn(libraryApi, "getWorkStateBySlug").mockImplementation(
      () =>
        new Promise<PersonalWorkState>((resolve) => {
          releases.push(resolve);
        }),
    );
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: work.slug,
      aggregate: { count: 0, average: null },
    });

    render(
      <SidebarProvider client={client}>
        <StorySidebar work={work} />
      </SidebarProvider>,
    );
    await waitFor(() => {
      expect(releases.length).toBe(1);
    });
    releases[0]?.({
      workId,
      availability: "available",
      bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
      rating: null,
    });
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /محفوظ/ })).toBeInTheDocument();
    });

    // Another account signs in, so the saved state of the first account is gone.
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-b"));
    await waitFor(() => {
      expect(releases.length).toBe(2);
    });
    expect(
      screen.queryByRole("button", { name: /محفوظ/ }),
    ).not.toBeInTheDocument();
  });

  it.each(["manga", "novel"] as const)(
    "renders the %s work on the server with no personal answer and no client-only bailout",
    (type) => {
      const html = renderToStaticMarkup(
        <LibraryProvider>
          <StorySidebar work={{ ...work, type }} />
        </LibraryProvider>,
      );

      expect(html).toContain("احفظ في المكتبة");
      expect(html).not.toContain(">محفوظ<");
      expect(html).toContain('aria-pressed="false"');
    },
  );

  it("closes every protected action after an actual failed GET", async () => {
    signIn();
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    vi.spyOn(libraryApi, "getWorkStateBySlug").mockRejectedValue(
      new SafeLibraryError("UNAUTHORIZED", 401),
    );
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: work.slug,
      aggregate: { count: 0, average: null },
    });

    render(
      <SidebarProvider client={client}>
        <StorySidebar work={work} />
      </SidebarProvider>,
    );

    // The failed read is answered with the failure of the read, and the account
    // denial closes every protected action of the account.
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /احفظ في المكتبة/ }),
      ).toBeDisabled();
    });
    expect(screen.getByLabelText("3 من 5")).toBeDisabled();
    expect(
      await screen.findByText(/لم يكتمل تحديث محفوظاتك/),
    ).toBeInTheDocument();
  });

  it("closes the new relation when the Work is denied by its stable identity", async () => {
    signIn();
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    vi.spyOn(libraryApi, "getWorkStateBySlug").mockResolvedValue({
      workId,
      availability: "available",
      bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
      rating: { score: 4 },
    });
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: work.slug,
      aggregate: { count: 3, average: 4 },
    });

    render(
      <SidebarProvider client={client}>
        <StorySidebar work={work} />
      </SidebarProvider>,
    );

    const saveControl = await screen.findByRole("button", { name: /محفوظ/ });
    await waitFor(() => {
      expect(saveControl).toBeEnabled();
    });
    expect(screen.getByLabelText("4 من 5")).toBeEnabled();

    // The Work is denied by its stable identity and the sidebar reads it by its
    // slug, so the same Work is closed here as well.
    publishLibraryDenial(
      client,
      [libraryScope("work-state", workId)],
      new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409),
    );

    await waitFor(() => {
      expect(screen.getByLabelText("4 من 5")).toBeDisabled();
    });
    // The relation of that Work is unresolved, so the removal waits as well. It is
    // permitted again once a newer eligible read establishes the current state.
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /محفوظ/ })).toBeDisabled();
    });
  });

  it("closes the protected actions when another personal read of the account is denied", async () => {
    signIn();
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    // The Work state of the sidebar is answered, so the saved relation is known.
    vi.spyOn(libraryApi, "getWorkStateBySlug").mockResolvedValue({
      workId,
      availability: "available",
      bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
      rating: { score: 4 },
    });
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: work.slug,
      aggregate: { count: 3, average: 4 },
    });
    // The same Work read by its stable identity is denied for the account.
    vi.spyOn(libraryApi, "getWorkStateById").mockRejectedValue(
      new SafeLibraryError("UNAUTHORIZED", 401),
    );

    render(
      <SidebarProvider client={client}>
        <StorySidebar work={work} />
      </SidebarProvider>,
    );
    const saveControl = await screen.findByRole("button", { name: /محفوظ/ });
    await waitFor(() => {
      expect(saveControl).toBeEnabled();
    });

    // The real request of the other representation of that Work fails for the
    // account, so the account denial reaches every personal scope of the account.
    const { result } = renderHook(() => useWorkLibraryStateById(workId), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <SidebarProvider client={client}>{children}</SidebarProvider>
      ),
    });
    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    // The confirmed saved state stays on the screen, and the closed scope offers no
    // protected action any more.
    await waitFor(() => {
      expect(saveControl).toBeDisabled();
    });
    expect(screen.getByLabelText("4 من 5")).toBeDisabled();
  });
});

describe("StorySidebar command ownership across sessions", () => {
  const uncertainMessage =
    "لم نتأكد من نتيجة الطلب. سنتحقق من الحالة المحفوظة قبل أي إجراء آخر.";

  it("removes the message and the check action of the former account at once", async () => {
    signIn();
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    // The save of the first account answers with a lost response, so its outcome is
    // unknown and the check action is offered.
    vi.spyOn(libraryApi, "saveBookmark").mockRejectedValue(
      new Error("network down"),
    );
    vi.spyOn(libraryApi, "getWorkStateBySlug").mockResolvedValue({
      workId,
      availability: "available",
      bookmark: null,
      rating: null,
    });
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: work.slug,
      aggregate: { count: 0, average: null },
    });

    render(
      <SidebarProvider client={client}>
        <StorySidebar work={work} />
      </SidebarProvider>,
    );

    const saveControl = await screen.findByRole("button", {
      name: /احفظ في المكتبة/,
    });
    await waitFor(() => {
      expect(saveControl).toBeEnabled();
    });
    fireEvent.click(saveControl);
    await waitFor(() => {
      expect(screen.getByText(uncertainMessage)).toBeInTheDocument();
    });
    expect(
      screen.getByRole("button", { name: "التحقق من الحالة" }),
    ).toBeInTheDocument();

    // Another account signs in. The message and the check action of the former
    // account disappear at once, because the operation of that account is retired.
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-b"));
    await waitFor(() => {
      expect(screen.queryByText(uncertainMessage)).not.toBeInTheDocument();
    });
    expect(
      screen.queryByRole("button", { name: "التحقق من الحالة" }),
    ).not.toBeInTheDocument();

    // The message of the former account never comes back, not even when the Work
    // state of the new session has answered again and the sidebar owns the Work
    // again.
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /احفظ في المكتبة/ }),
      ).toBeEnabled();
    });
    expect(screen.queryByText(uncertainMessage)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "التحقق من الحالة" }),
    ).not.toBeInTheDocument();
  });

  it("shows only the result of the account that owns it", async () => {
    signIn();
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    vi.spyOn(libraryApi, "saveBookmark").mockRejectedValue(
      new Error("network down"),
    );
    vi.spyOn(libraryApi, "getWorkStateBySlug").mockResolvedValue({
      workId,
      availability: "available",
      bookmark: null,
      rating: null,
    });
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: work.slug,
      aggregate: { count: 0, average: null },
    });

    render(
      <SidebarProvider client={client}>
        <StorySidebar work={work} />
      </SidebarProvider>,
    );

    const saveControl = await screen.findByRole("button", {
      name: /احفظ في المكتبة/,
    });
    await waitFor(() => {
      expect(saveControl).toBeEnabled();
    });
    fireEvent.click(saveControl);
    await waitFor(() => {
      expect(screen.getByText(uncertainMessage)).toBeInTheDocument();
    });

    // The second account owns the Work now, and its own command answers with its own
    // result. The unknown outcome of the first account is never shown again.
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-b"));
    await waitFor(() => {
      expect(screen.queryByText(uncertainMessage)).not.toBeInTheDocument();
    });
    vi.spyOn(libraryApi, "saveBookmark").mockRejectedValue(
      new SafeLibraryError("HTTP_ERROR", 400),
    );
    const secondControl = await screen.findByRole("button", {
      name: /احفظ في المكتبة/,
    });
    fireEvent.click(secondControl);
    await waitFor(() => {
      expect(
        screen.getByText("لم يُقبل الطلب. راجع القيم ثم أعد المحاولة."),
      ).toBeInTheDocument();
    });
    expect(
      screen.queryByRole("button", { name: "التحقق من الحالة" }),
    ).not.toBeInTheDocument();
  });
});

describe("StorySidebar command reconciliation inside the owned lifetime", () => {
  it("keeps the action closed after a conflict until a newer eligible read reconciles it", async () => {
    signIn();
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    vi.spyOn(libraryApi, "removeBookmark").mockRejectedValue(
      new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409),
    );
    // The owned readback of the stable identity answers with the current relation.
    vi.spyOn(libraryApi, "getWorkStateById").mockResolvedValue({
      workId,
      availability: "available",
      bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
      rating: null,
    });
    // The Work state carries the relation of the account, and the reconciliation of
    // the conflict reads it again.
    let stateCalls = 0;
    let release: (() => void) | undefined;
    vi.spyOn(libraryApi, "getWorkStateBySlug").mockImplementation(() => {
      stateCalls += 1;
      if (stateCalls === 1) {
        return Promise.resolve({
          workId,
          availability: "available",
          bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
          rating: null,
        });
      }
      return new Promise((resolve) => {
        release = () => {
          resolve({
            workId,
            availability: "available",
            bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
            rating: null,
          });
        };
      });
    });
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: work.slug,
      aggregate: { count: 0, average: null },
    });

    render(
      <SidebarProvider client={client}>
        <StorySidebar work={work} />
      </SidebarProvider>,
    );

    const saveControl = await screen.findByRole("button", { name: /محفوظ/ });
    await waitFor(() => {
      expect(saveControl).toBeEnabled();
    });
    fireEvent.click(saveControl);

    // The conflict is shown, and the removal stays closed while the reconciliation
    // of the conflict is still running, because the guard of the Work is held.
    await waitFor(() => {
      expect(
        screen.getByText("تغيّرت حالة المحفوظة. حدّث العرض ثم أعد المحاولة."),
      ).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: /محفوظ/ })).toBeDisabled();

    // A newer eligible read reconciles the relation of the Work, and the action is
    // enabled again.
    await act(async () => {
      release?.();
      await Promise.resolve();
    });
    const reconciled = await screen.findByRole("button", { name: /محفوظ/ });
    await waitFor(() => {
      expect(reconciled).toBeEnabled();
    });
  });
});

describe("StorySidebar recovery inside the owning operation", () => {
  const uncertainMessage =
    "لم نتأكد من نتيجة الطلب. سنتحقق من الحالة المحفوظة قبل أي إجراء آخر.";

  it("recovers a lost rating through the check-state action after a remount", async () => {
    signIn();
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    // The rating is committed on the server, but its response is lost.
    const rating = vi
      .spyOn(libraryApi, "setRating")
      .mockRejectedValue(new Error("network down"));
    // The first readback of the stable identity fails, so the outcome stays unknown.
    let readbackCalls = 0;
    vi.spyOn(libraryApi, "getWorkStateById").mockImplementation(() => {
      readbackCalls += 1;
      if (readbackCalls === 1) {
        return Promise.reject(new SafeLibraryError("NETWORK_ERROR", 0));
      }
      return Promise.resolve({
        workId,
        availability: "available",
        bookmark: null,
        rating: { score: 4 },
      });
    });
    // The sidebar knows no rating until the recovery reconciles the relation, and the
    // public aggregate carries the old mean until then.
    let recovered = false;
    vi.spyOn(libraryApi, "getWorkStateBySlug").mockImplementation(() =>
      Promise.resolve({
        workId,
        availability: "available",
        bookmark: null,
        rating: recovered ? { score: 4 } : null,
      }),
    );
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockImplementation(() =>
      Promise.resolve({
        workSlug: work.slug,
        aggregate: recovered
          ? { count: 1, average: 4 }
          : { count: 0, average: null },
      }),
    );

    const view = render(
      <SidebarProvider client={client}>
        <StorySidebar work={work} />
      </SidebarProvider>,
    );

    const ratingControl = await screen.findByLabelText("4 من 5");
    await waitFor(() => {
      expect(ratingControl).toBeEnabled();
    });
    fireEvent.click(screen.getByLabelText("4 من 5"));
    await waitFor(() => {
      expect(screen.getByText(uncertainMessage)).toBeInTheDocument();
    });
    expect(rating).toHaveBeenCalledTimes(1);
    expect(screen.getByText("لا توجد تقييمات")).toBeInTheDocument();

    // The view is replaced, and the recovery of that operation survives it.
    view.unmount();
    render(
      <SidebarProvider client={client}>
        <StorySidebar work={work} />
      </SidebarProvider>,
    );
    expect(
      await screen.findByRole("button", { name: "التحقق من الحالة" }),
    ).toBeInTheDocument();

    // The check reads the current state, and the rating of the Work converges
    // without a replay of the vote.
    recovered = true;
    fireEvent.click(screen.getByRole("button", { name: "التحقق من الحالة" }));
    await waitFor(() => {
      expect(screen.getByText("4.0")).toBeInTheDocument();
    });
    expect(rating).toHaveBeenCalledTimes(1);
  });
});

describe("StorySidebar usable recovery inside the admitted presentation", () => {
  const uncertainMessage =
    "لم نتأكد من نتيجة الطلب. سنتحقق من الحالة المحفوظة قبل أي إجراء آخر.";

  it("retires the check-state action once the readback has answered", async () => {
    signIn();
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    // The rating is committed on the server, but its response is lost, and the
    // readback answers with the current state.
    const rating = vi
      .spyOn(libraryApi, "setRating")
      .mockRejectedValue(new Error("network down"));
    vi.spyOn(libraryApi, "getWorkStateById").mockResolvedValue({
      workId,
      availability: "available",
      bookmark: null,
      rating: { score: 4 },
    });
    const recovered = false;
    vi.spyOn(libraryApi, "getWorkStateBySlug").mockImplementation(() =>
      Promise.resolve({
        workId,
        availability: "available",
        bookmark: null,
        rating: recovered ? { score: 4 } : null,
      }),
    );
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: work.slug,
      aggregate: { count: 1, average: 4 },
    });

    render(
      <SidebarProvider client={client}>
        <StorySidebar work={work} />
      </SidebarProvider>,
    );

    const ratingControl = await screen.findByLabelText("4 من 5");
    await waitFor(() => {
      expect(ratingControl).toBeEnabled();
    });
    fireEvent.click(ratingControl);

    // The readback answered, so the state is known and there is nothing left to
    // read. The action retires instead of answering with a read that would never
    // run.
    await waitFor(() => {
      expect(screen.getByText(uncertainMessage)).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: "التحقق من الحالة" }),
      ).not.toBeInTheDocument();
    });
    expect(rating).toHaveBeenCalledTimes(1);
  });
});

describe("StorySidebar fresh read after a command", () => {
  it("dispatches a current public read after a rating instead of reusing the one in flight", async () => {
    signIn();
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    // The personal state of the Work is already loaded.
    vi.spyOn(libraryApi, "getWorkStateBySlug").mockResolvedValue({
      workId,
      availability: "available",
      bookmark: null,
      rating: null,
    });
    // The first aggregate request is still in flight and carries the old mean.
    let aggregateCalls = 0;
    let releaseAggregate: (() => void) | undefined;
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockImplementation(() => {
      aggregateCalls += 1;
      if (aggregateCalls === 1) {
        return new Promise((resolve) => {
          releaseAggregate = () => {
            resolve({
              workSlug: work.slug,
              aggregate: { count: 0, average: null },
            });
          };
        });
      }
      return Promise.resolve({
        workSlug: work.slug,
        aggregate: { count: 1, average: 4 },
      });
    });
    const rating = vi.spyOn(libraryApi, "setRating").mockResolvedValue({
      workId,
      rating: { score: 4 },
      aggregate: { count: 1, average: 4 },
    });

    render(
      <SidebarProvider client={client}>
        <StorySidebar work={work} />
      </SidebarProvider>,
    );

    // The rating is committed while the aggregate of the Work is still loading.
    const ratingControl = await screen.findByLabelText("4 من 5");
    await waitFor(() => {
      expect(ratingControl).toBeEnabled();
    });
    fireEvent.click(ratingControl);
    await waitFor(() => {
      expect(rating).toHaveBeenCalledTimes(1);
    });

    // The answer of the request that was sent before the rating arrives, and it
    // must not answer for the rating.
    await act(async () => {
      releaseAggregate?.();
      await Promise.resolve();
    });

    // A read that was dispatched after the rating supplies the current mean.
    await waitFor(() => {
      expect(aggregateCalls).toBeGreaterThan(1);
    });
    await waitFor(() => {
      expect(screen.getByText("4.0")).toBeInTheDocument();
    });
    expect(rating).toHaveBeenCalledTimes(1);
  });
});

describe("StorySidebar command authority across a session change", () => {
  it("leaves the loaded data and the actions of the new account untouched", async () => {
    signIn();
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    // The state of the account that holds the session.
    vi.spyOn(libraryApi, "getWorkStateBySlug").mockImplementation(() =>
      Promise.resolve({
        workId,
        availability: "available",
        bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
        rating: null,
      }),
    );
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: work.slug,
      aggregate: { count: 0, average: null },
    });
    // The rating of the first account never answers.
    let release: (() => void) | undefined;
    vi.spyOn(libraryApi, "setRating").mockImplementation(
      () =>
        new Promise((_resolve, reject) => {
          release = () => {
            reject(new SafeLibraryError("UNAUTHORIZED", 401));
          };
        }),
    );

    render(
      <SidebarProvider client={client}>
        <StorySidebar work={work} />
      </SidebarProvider>,
    );

    const ratingControl = await screen.findByLabelText("4 من 5");
    await waitFor(() => {
      expect(ratingControl).toBeEnabled();
    });
    fireEvent.click(ratingControl);

    // Another account holds the session now, and the sidebar reads its own state.
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-b"));
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /احفظ في المكتبة|محفوظ/ }),
      ).toBeEnabled();
    });

    // The late answer of the former account arrives.
    await act(async () => {
      release?.();
      await Promise.resolve();
    });

    // The new account sees no denial and no outcome of the former account.
    expect(
      screen.queryByText("لا يمكنك تنفيذ هذا الإجراء على هذه المحفوظات."),
    ).not.toBeInTheDocument();
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /احفظ في المكتبة|محفوظ/ }),
      ).toBeEnabled();
    });
  });
});

describe("StorySidebar conflict recovery inside the owned lifetime", () => {
  it("keeps the Work closed after a denied read and releases it with the explicit check", async () => {
    signIn();
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    const removal = vi
      .spyOn(libraryApi, "removeBookmark")
      .mockRejectedValue(new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409));
    // The authoritative read of the stable identity is denied at first.
    let readbackCalls = 0;
    vi.spyOn(libraryApi, "getWorkStateById").mockImplementation(() => {
      readbackCalls += 1;
      if (readbackCalls === 1) {
        return Promise.reject(new SafeLibraryError("UNAUTHORIZED", 401));
      }
      return Promise.resolve({
        workId,
        availability: "available",
        bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
        rating: null,
      });
    });
    vi.spyOn(libraryApi, "getWorkStateBySlug").mockResolvedValue({
      workId,
      availability: "available",
      bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
      rating: null,
    });
    vi.spyOn(libraryApi, "getPublicRatingSummary").mockResolvedValue({
      workSlug: work.slug,
      aggregate: { count: 0, average: null },
    });

    render(
      <SidebarProvider client={client}>
        <StorySidebar work={work} />
      </SidebarProvider>,
    );

    const saveControl = await screen.findByRole("button", { name: /محفوظ/ });
    await waitFor(() => {
      expect(saveControl).toBeEnabled();
    });
    fireEvent.click(saveControl);

    // The current state of the relation was not established, so the Work stays
    // closed and the check of that state is offered.
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "التحقق من الحالة" }),
      ).toBeInTheDocument();
    });
    expect(screen.getByLabelText("4 من 5")).toBeDisabled();

    // The deliberate check reads the current state and releases the gate.
    fireEvent.click(screen.getByRole("button", { name: "التحقق من الحالة" }));
    await waitFor(() => {
      expect(screen.getByLabelText("4 من 5")).toBeEnabled();
    });
    expect(
      screen.queryByRole("button", { name: "التحقق من الحالة" }),
    ).not.toBeInTheDocument();
    expect(removal).toHaveBeenCalledTimes(1);
  });
});
