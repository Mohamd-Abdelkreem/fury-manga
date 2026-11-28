import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type { NotificationEntry } from "@fury/contracts";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AUTH_SESSION_QUERY_KEY } from "@/features/auth/hooks/auth.hooks";
import { rotateAuthGeneration } from "@/features/auth/hooks/auth.session-generation";
import {
  account,
  personalTestClient,
  testTime,
} from "@/features/auth/hooks/personal-scope.test-helper";
import { Navbar } from "@/features/home/components/Navbar/AccessibleNavbar";
import { notificationApi } from "@/features/notifications/api/notifications.api";

import { WorkspaceNotifications } from "./workspace-notifications";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useRouter: () => ({ push }),
}));

const chapter: NotificationEntry = {
  id: "chapter",
  source: "chapter_publication",
  title: "صدر فصل",
  message: "صدر فصل جديد من طريق الجبل",
  destination: "/story/mountain-road/chapter/2",
  createdAt: testTime,
  readAt: null,
};
const gift: NotificationEntry = {
  id: "gift",
  source: "gift_grant",
  title: "هدية جديدة",
  message: "أضيفت هدية إلى حسابك.",
  gift: {
    label: "الإطار الأزرق",
    kind: "avatar_frame",
    available: false,
    thumbnail: null,
  },
  destination: "/settings?section=avatar-frame",
  createdAt: testTime,
  readAt: null,
};
const newer: NotificationEntry = {
  ...chapter,
  id: "later",
  message: "صدر فصل جديد بعد الطلب",
  destination: null,
};
const cutoff = "10:20:." + "a".repeat(64);
const earlyName = /2 غير مقروءة/;
const singleName = /1 غير مقروءة/;
const pagination = {
  page: 1,
  limit: 25,
  total: 2,
  totalPages: 1,
  hasNextPage: false,
  hasPreviousPage: false,
};

afterEach(() => {
  vi.restoreAllMocks();
  push.mockClear();
});

describe("shared personal notification bells", () => {
  it("shares counts and confirmed reads while retaining a notice newer than the read-all cutoff", async () => {
    rotateAuthGeneration();
    const { client, wrapper } = personalTestClient("reader-a");
    let notices = [chapter, gift];
    const bulk = Promise.withResolvers<{ unreadCount: number }>();
    const unreadCount = () =>
      notices.filter(({ readAt }) => readAt === null).length;
    vi.spyOn(notificationApi, "count").mockImplementation(() =>
      Promise.resolve({ unreadCount: unreadCount() }),
    );
    const list = vi.spyOn(notificationApi, "list").mockImplementation(() =>
      Promise.resolve({
        items: notices,
        pagination,
        unreadCount: unreadCount(),
        cutoff,
      }),
    );
    vi.spyOn(notificationApi, "markOne").mockImplementation((id) => {
      notices = notices.map((entry) =>
        entry.id === id ? { ...entry, readAt: testTime } : entry,
      );
      return Promise.resolve({
        id,
        readAt: testTime,
        unreadCount: unreadCount(),
      });
    });
    const markAll = vi
      .spyOn(notificationApi, "markAll")
      .mockReturnValue(bulk.promise);
    render(
      <>
        <div data-testid="public">
          <Navbar />
        </div>
        <div data-testid="workspace">
          <WorkspaceNotifications />
        </div>
      </>,
      { wrapper },
    );
    const publicBell = within(screen.getByTestId("public"));
    const workspace = within(screen.getByTestId("workspace"));
    const trigger = (inSurface: typeof publicBell) =>
      inSurface.getByRole("button", { name: /^الإشعارات/ });
    await waitFor(() => {
      expect(screen.getAllByRole("button", { name: earlyName })).toHaveLength(
        2,
      );
    });

    fireEvent.click(trigger(publicBell));
    fireEvent.click(
      await publicBell.findByRole("link", {
        name: /صدر فصل جديد من طريق الجبل/,
      }),
    );
    expect(list).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(screen.getAllByRole("button", { name: singleName })).toHaveLength(
        2,
      );
    });
    await waitFor(() => {
      expect(push).toHaveBeenCalledWith(chapter.destination);
    });
    fireEvent.click(trigger(workspace));
    const revoked = await workspace.findByRole("link", {
      name: /الإطار الأزرق.*الهدية غير متاحة/,
    });
    expect(revoked).toHaveAttribute("href", gift.destination);
    expect(revoked).not.toHaveAttribute("aria-disabled");

    fireEvent.click(
      workspace.getByRole("button", { name: "تحديد الكل كمقروء" }),
    );
    expect(markAll).toHaveBeenCalledWith(cutoff, expect.any(AbortSignal));
    expect(screen.getAllByRole("button", { name: singleName })).toHaveLength(2);
    notices = [
      newer,
      ...notices.map((entry) => ({ ...entry, readAt: testTime })),
    ];
    act(() => {
      bulk.resolve({ unreadCount: 1 });
    });
    expect(
      await workspace.findByRole("link", {
        name: /صدر فصل جديد بعد الطلب.*الفصل غير متاح/,
      }),
    ).toHaveAttribute("aria-disabled", "true");
    expect(screen.getAllByRole("button", { name: singleName })).toHaveLength(2);

    fireEvent.click(
      workspace.getByRole("link", { name: /الإطار الأزرق.*الهدية غير متاحة/ }),
    );
    await waitFor(() => {
      expect(push).toHaveBeenCalledWith(gift.destination, { scroll: false });
    });
    expect(
      workspace.queryByRole("region", { name: "قائمة الإشعارات" }),
    ).not.toBeInTheDocument();

    act(() => {
      notices = [];
      rotateAuthGeneration();
      client.setQueryData(AUTH_SESSION_QUERY_KEY, account("reader-b"));
    });
    await waitFor(() => {
      expect(
        screen.queryAllByRole("button", { name: singleName }),
      ).toHaveLength(0);
    });
    expect(workspace.queryByText(/الإطار الأزرق/)).not.toBeInTheDocument();
  });
});
