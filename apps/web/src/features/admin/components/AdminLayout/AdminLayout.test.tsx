import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AUTH_SESSION_QUERY_KEY } from "@/features/auth/hooks/auth.hooks";
import { rotateAuthGeneration } from "@/features/auth/hooks/auth.session-generation";
import {
  admin,
  adminHarness,
  overview,
  mockAdminTransport,
  restoreAdminAdapter,
  wire,
} from "../../test/admin-transport";
import { AdminLayout } from "./AdminLayout";

vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/dashboard",
  useRouter: () => ({ replace: vi.fn() }),
}));

afterEach(restoreAdminAdapter);

it("shows authenticated identity and confirmed sidebar counts while retaining keyboard controls", async () => {
  const { wrapper } = adminHarness();
  mockAdminTransport((config) => {
    const data = overview();
    return wire(config, {
      ...data,
      metrics: { ...data.metrics, openReports: 3, unreadMessages: 2 },
    });
  });
  render(
    <AdminLayout>
      <p>محتوى</p>
    </AdminLayout>,
    { wrapper },
  );
  expect(screen.getByText(admin.user.fullName)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "لوحة التحكم" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await waitFor(() =>
    expect(screen.getByRole("link", { name: /^البلاغات/ })).toHaveTextContent(
      "٣",
    ),
  );
  expect(
    screen.getByRole("link", { name: /^رسائل التواصل/ }),
  ).toHaveTextContent("٢");
  expect(screen.getByRole("link", { name: "الأعمال" })).toHaveAttribute(
    "href",
    "/admin/works",
  );
  const menu = screen.getByRole("button", { name: "فتح القائمة" });
  fireEvent.click(menu);
  expect(menu).toHaveAttribute("aria-expanded", "true");
  fireEvent.keyDown(window, { key: "Escape" });
  expect(menu).toHaveAttribute("aria-expanded", "false");
  const notifications = screen.getByRole("button", {
    name: /الإشعارات الإدارية/,
  });
  fireEvent.click(notifications);
  expect(
    screen.getByRole("region", { name: "قائمة الإشعارات" }),
  ).toBeInTheDocument();
  fireEvent.keyDown(window, { key: "Escape" });
  expect(
    screen.queryByRole("region", { name: "قائمة الإشعارات" }),
  ).not.toBeInTheDocument();
});

it("drops the previous admin's overview immediately on a same-browser account switch", async () => {
  const { wrapper, client } = adminHarness();
  const firstOverview = overview();
  const next = {
    ...admin,
    user: {
      ...admin.user,
      id: "79f3a761-39e2-4716-8f19-5fa371893d1e",
      fullName: "Second Admin",
    },
  };
  let calls = 0;
  mockAdminTransport((config) => {
    calls++;
    return wire(
      config,
      calls === 1
        ? {
            ...firstOverview,
            metrics: { ...firstOverview.metrics, openReports: 7 },
          }
        : {
            ...overview(next.user.fullName),
            actor: {
              ...firstOverview.actor,
              id: next.user.id,
              name: next.user.fullName,
            },
          },
    );
  });
  render(
    <AdminLayout>
      <p>محتوى</p>
    </AdminLayout>,
    { wrapper },
  );
  await waitFor(() =>
    expect(screen.getByRole("link", { name: /^البلاغات/ })).toHaveTextContent(
      "٧",
    ),
  );
  act(() => {
    rotateAuthGeneration();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, next);
  });
  expect(screen.getByText("Second Admin")).toBeInTheDocument();
  expect(screen.queryByText("First Admin")).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: /^البلاغات/ })).not.toHaveTextContent(
    "٧",
  );
  expect(
    client
      .getQueriesData({ queryKey: ["admin-live"] })
      .every(([key]) => String(key[1]).startsWith(next.user.id)),
  ).toBe(true);
});
