import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authApi } from "@/features/auth/api/auth.api";
import { AUTH_SESSION_QUERY_KEY } from "@/features/auth/hooks/auth.hooks";
import type { AuthUserData, LibrarySummaryData } from "@fury/contracts";
import { imageBoundary } from "@/features/public-catalog/components/public-image.test-helper";
import { usersApi } from "@/features/users/api/users.api";

import { libraryApi } from "@/features/library/api/library.api";
import { useSaveBookmark } from "@/features/library/hooks/library.hooks";
import {
  libraryAccessSnapshot,
  libraryScope,
} from "@/features/library/hooks/library.access";
import { SafeLibraryError } from "@/features/library/model/library.errors";

import { DashboardOverview } from "./DashboardOverview";

const workId = "11111111-1111-4111-8111-111111111111";

const DashboardProvider = ({ children }: Readonly<{ children: ReactNode }>) => (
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

const DashboardClientProvider = ({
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

describe("DashboardOverview bound to the personal library summary", () => {
  it("shows the real saved and rated counts", async () => {
    signIn();
    vi.spyOn(libraryApi, "getSummary").mockResolvedValue({
      bookmarkCount: 4,
      ratingCount: 2,
      savedWorks: [],
    });

    render(
      <DashboardProvider>
        <DashboardOverview />
      </DashboardProvider>,
    );

    await waitFor(() => {
      expect(screen.getByLabelText("إحصائيات الحساب")).toHaveTextContent(
        "الأعمال المحفوظة في المكتبة",
      );
    });
    const metrics = screen.getByLabelText("إحصائيات الحساب");
    expect(metrics.textContent).toContain((4).toLocaleString("ar-EG"));
    expect(metrics.textContent).toContain((2).toLocaleString("ar-EG"));
  });

  it("hides the counts of the previous account from the next one", async () => {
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
    const releases: ((value: LibrarySummaryData) => void)[] = [];
    vi.spyOn(libraryApi, "getSummary").mockImplementation(
      () =>
        new Promise<LibrarySummaryData>((resolve) => {
          releases.push(resolve);
        }),
    );

    render(
      <DashboardClientProvider client={client}>
        <DashboardOverview />
      </DashboardClientProvider>,
    );
    await waitFor(() => {
      expect(releases.length).toBe(1);
    });
    releases[0]?.({ bookmarkCount: 7, ratingCount: 5, savedWorks: [] });
    await waitFor(() => {
      expect(screen.getByLabelText("إحصائيات الحساب")).toHaveTextContent(
        (7).toLocaleString("ar-EG"),
      );
    });

    // Another account signs in, so the counts of the first account are gone.
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-b"));
    await waitFor(() => {
      expect(releases.length).toBe(2);
    });
    expect(screen.queryByLabelText("إحصائيات الحساب")).not.toBeInTheDocument();

    releases[1]?.({ bookmarkCount: 2, ratingCount: 1, savedWorks: [] });
    await waitFor(() => {
      expect(screen.getByLabelText("إحصائيات الحساب")).toHaveTextContent(
        (2).toLocaleString("ar-EG"),
      );
    });
  });

  it("answers a first failure with an error and a retry instead of a load", async () => {
    signIn();
    vi.spyOn(libraryApi, "getSummary").mockRejectedValue(
      new SafeLibraryError("NETWORK_ERROR", 0),
    );

    render(
      <DashboardProvider>
        <DashboardOverview />
      </DashboardProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("تعذّر عرض ملخص الحساب")).toBeInTheDocument();
    });
    expect(screen.queryByText("جارٍ تجهيز لوحة حسابك")).toBeNull();
    expect(
      screen.getByRole("button", { name: "إعادة المحاولة" }),
    ).toBeInTheDocument();
  });

  it("offers a deliberate retry when the retained summary could not be refreshed", async () => {
    signIn();
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    const summary = vi.spyOn(libraryApi, "getSummary").mockResolvedValue({
      bookmarkCount: 1,
      ratingCount: 0,
      savedWorks: [],
    });

    render(
      <DashboardClientProvider client={client}>
        <DashboardOverview />
      </DashboardClientProvider>,
    );
    await waitFor(() => {
      expect(screen.getByLabelText("إحصائيات الحساب")).toBeInTheDocument();
    });

    // A later refresh fails while the confirmed summary stays on the screen.
    summary.mockRejectedValue(new SafeLibraryError("NETWORK_ERROR", 0));
    await client.refetchQueries({ type: "active" });
    expect(
      await screen.findByRole("button", { name: "إعادة المحاولة" }),
    ).toBeInTheDocument();
  });

  it("does not fabricate a notification, progress or gift count", async () => {
    signIn();
    vi.spyOn(libraryApi, "getSummary").mockResolvedValue({
      bookmarkCount: 0,
      ratingCount: 0,
      savedWorks: [],
    });

    render(
      <DashboardProvider>
        <DashboardOverview />
      </DashboardProvider>,
    );

    await waitFor(() => {
      expect(
        screen.getByText("إشعارات حسابك التي لم تقرأها بعد."),
      ).toBeInTheDocument();
    });
    expect(
      screen.getByText(
        "يمكنك إدارة إطارات الصور وزخارف التعليقات من إعدادات الحساب.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText("لا توجد قراءة يمكنك متابعتها حاليًا."),
    ).toBeInTheDocument();
  });

  it("renders persisted unread and owned gift counts in the existing cards", async () => {
    signIn();
    vi.spyOn(libraryApi, "getSummary").mockResolvedValue({
      bookmarkCount: 0,
      ratingCount: 0,
      unreadNotificationCount: 3,
      ownedGiftCount: 4,
      savedWorks: [],
    });
    render(
      <DashboardProvider>
        <DashboardOverview />
      </DashboardProvider>,
    );
    const unread = await screen.findByText("إشعارات غير مقروءة");
    const gifts = screen.getByText("تصاميم وزخارف ممتلكة");
    expect(unread.previousElementSibling).toHaveTextContent("٣");
    expect(gifts.previousElementSibling).toHaveTextContent("٤");
    expect(
      screen.getByText("إطارات الصور وزخارف التعليقات الممنوحة لحسابك."),
    ).toBeVisible();
    expect(screen.getByText("إشعارات حسابك التي لم تقرأها بعد.")).toBeVisible();
  });

  it("shows the saved preview from the server", async () => {
    signIn();
    vi.spyOn(libraryApi, "getSummary").mockResolvedValue({
      bookmarkCount: 1,
      ratingCount: 0,
      savedWorks: [
        {
          availability: "available",
          workId,
          savedAt: "2026-11-02T10:00:00.000Z",
          work: {
            slug: "example-work",
            title: "Example Work",
            type: "manga",
            storyStatus: "ongoing",
            coverPath: "/api/v1/content/works/example-work/cover",
          },
          latestChapter: null,
        },
      ],
    });

    render(
      <DashboardProvider>
        <DashboardOverview />
      </DashboardProvider>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Example Work" }),
      ).toBeInTheDocument();
    });
    expect(screen.getByText("عمل مصوّر")).toBeInTheDocument();
  });

  it("reports an empty library without inventing a saved Work", async () => {
    signIn();
    vi.spyOn(libraryApi, "getSummary").mockResolvedValue({
      bookmarkCount: 0,
      ratingCount: 0,
      savedWorks: [],
    });

    render(
      <DashboardProvider>
        <DashboardOverview />
      </DashboardProvider>,
    );

    await waitFor(() => {
      expect(
        screen.getByText("مكتبتك فارغة. احفظ عملًا لتراه هنا."),
      ).toBeInTheDocument();
    });
  });

  it("presents an actual failed GET of the summary as a failure and closes the personal scopes", async () => {
    signIn();
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    vi.spyOn(libraryApi, "getSummary").mockRejectedValue(
      new SafeLibraryError("UNAUTHORIZED", 401),
    );

    render(
      <DashboardClientProvider client={client}>
        <DashboardOverview />
      </DashboardClientProvider>,
    );

    // The failed read is a failure and not an empty dashboard, so no count of the
    // account is shown.
    await waitFor(() => {
      expect(screen.getByText("تعذّر عرض ملخص الحساب")).toBeInTheDocument();
    });
    expect(screen.queryByLabelText("إحصائيات الحساب")).not.toBeInTheDocument();

    // The failed read reached the one owner of the denial, so the scope of the
    // summary is closed and the account denial reaches every personal scope,
    // including the scope that mounts later.
    expect(libraryAccessSnapshot(client, libraryScope("summary")).denied).toBe(
      true,
    );
    expect(libraryAccessSnapshot(client, libraryScope("list")).denied).toBe(
      true,
    );
  });
});

describe("DashboardOverview fresh read after a command", () => {
  it("dispatches a current summary read after a command that settled in another view", async () => {
    signIn();
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    // The first summary read is in flight and carries the old count.
    let summaryCalls = 0;
    let releaseSummary: (() => void) | undefined;
    vi.spyOn(libraryApi, "getSummary").mockImplementation(() => {
      summaryCalls += 1;
      if (summaryCalls === 1) {
        return new Promise((resolve) => {
          releaseSummary = () => {
            resolve({ bookmarkCount: 0, ratingCount: 0, savedWorks: [] });
          };
        });
      }
      return Promise.resolve({
        bookmarkCount: 1,
        ratingCount: 0,
        savedWorks: [],
      });
    });
    const save = vi.spyOn(libraryApi, "saveBookmark").mockResolvedValue({
      workId,
      bookmark: { savedAt: "2026-11-03T10:00:00.000Z" },
    });
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));

    render(
      <DashboardClientProvider client={client}>
        <DashboardOverview />
      </DashboardClientProvider>,
    );

    // The command runs in another view, and that view is gone when the command
    // settles.
    const command = renderHook(() => useSaveBookmark(workId), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <DashboardClientProvider client={client}>
          {children}
        </DashboardClientProvider>
      ),
    });
    void command.result.current.run();
    command.unmount();

    // The answer of the summary that was sent before the command arrives, and it
    // must not answer for the command.
    await act(async () => {
      releaseSummary?.();
      await Promise.resolve();
    });

    // A read that was dispatched after the command supplies the current count.
    await new Promise((resolve) => setTimeout(resolve, 100));

    await waitFor(() => {
      expect(summaryCalls).toBeGreaterThan(1);
    });
    await waitFor(() => {
      expect(screen.getByLabelText("إحصائيات الحساب")).toHaveTextContent(
        (1).toLocaleString("ar-EG"),
      );
    });
    expect(save).toHaveBeenCalledTimes(1);
  });
});

describe("DashboardOverview command authority across a session change", () => {
  it("keeps the summary of the current account loaded when a former session fails late", async () => {
    signIn();
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    vi.spyOn(libraryApi, "getSummary").mockResolvedValue({
      bookmarkCount: 1,
      ratingCount: 0,
      savedWorks: [],
    });
    // The command of the first account never answers.
    let release: (() => void) | undefined;
    vi.spyOn(libraryApi, "saveBookmark").mockImplementation(
      () =>
        new Promise((_resolve, reject) => {
          release = () => {
            reject(new SafeLibraryError("UNAUTHORIZED", 401));
          };
        }),
    );

    render(
      <DashboardClientProvider client={client}>
        <DashboardOverview />
      </DashboardClientProvider>,
    );
    await waitFor(
      () => {
        expect(screen.getByLabelText("إحصائيات الحساب")).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    // The command runs in the same client.
    const command = renderHook(() => useSaveBookmark(workId), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <DashboardClientProvider client={client}>
          {children}
        </DashboardClientProvider>
      ),
    });
    void command.result.current.run();
    await waitFor(() => {
      expect(command.result.current.state.pending).toBe(true);
    });

    // Another account holds the session now, and the dashboard reads its own summary.
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-b"));
    await waitFor(
      () => {
        expect(screen.getByLabelText("إحصائيات الحساب")).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    // The late answer of the former account arrives.
    await act(async () => {
      release?.();
      await Promise.resolve();
    });

    // The summary of the current account stays loaded and its scope stays open.
    await waitFor(() => {
      expect(screen.getByLabelText("إحصائيات الحساب")).toBeInTheDocument();
    });
    expect(screen.queryByText("تعذّر عرض ملخص الحساب")).not.toBeInTheDocument();
    expect(libraryAccessSnapshot(client, libraryScope("summary")).denied).toBe(
      false,
    );
  });

  it("closes the rightful scope when the failure belongs to the current session", async () => {
    signIn();
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    client.setQueryData(AUTH_SESSION_QUERY_KEY, sessionAccount("user-a"));
    vi.spyOn(libraryApi, "getSummary").mockResolvedValue({
      bookmarkCount: 1,
      ratingCount: 0,
      savedWorks: [],
    });
    vi.spyOn(libraryApi, "saveBookmark").mockRejectedValue(
      new SafeLibraryError("UNAUTHORIZED", 401),
    );

    render(
      <DashboardClientProvider client={client}>
        <DashboardOverview />
      </DashboardClientProvider>,
    );
    await waitFor(() => {
      expect(screen.getByLabelText("إحصائيات الحساب")).toBeInTheDocument();
    });

    const command = renderHook(() => useSaveBookmark(workId), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <DashboardClientProvider client={client}>
          {children}
        </DashboardClientProvider>
      ),
    });
    await command.result.current.run();

    // The failure belongs to the current session, so it closes the scope that owns
    // the personal data.
    await waitFor(() => {
      expect(
        libraryAccessSnapshot(client, libraryScope("summary")).denied,
      ).toBe(true);
    });
  });
});
