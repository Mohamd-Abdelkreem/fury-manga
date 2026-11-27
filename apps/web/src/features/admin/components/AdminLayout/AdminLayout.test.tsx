import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AUTH_SESSION_QUERY_KEY } from "@/features/auth/hooks/auth.hooks";
import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminDataProvider } from "../../context/admin-context";
import { AdminLayout } from "./AdminLayout";

let currentPath = "/admin/dashboard";

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    ...props
  }: {
    children: ReactNode;
    href: string;
    [key: string]: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => currentPath,
  useRouter: () => ({ push: vi.fn() }),
}));

describe("AdminLayout Component", () => {
  beforeEach(() => {
    currentPath = "/admin/dashboard";
  });

  it("renders the FURY brand and navigation groups with correct active state", () => {
    render(
      <AdminDataProvider>
        <AdminLayout>
          <div>محتوى تجريبي</div>
        </AdminLayout>
      </AdminDataProvider>,
    );

    // Verify Brand
    expect(screen.getByText("URY")).toBeInTheDocument();
    expect(screen.getByText("لوحة الإدارة")).toBeInTheDocument();

    // Verify Main nav items
    const dashboardLink = screen.getByRole("link", { name: /لوحة التحكم/ });
    expect(dashboardLink).toBeInTheDocument();
    expect(dashboardLink).toHaveAttribute("aria-current", "page");

    // Verify other nav items exist
    expect(screen.getByRole("link", { name: /الأعمال/ })).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /المستخدمون/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /البلاغات/ })).toHaveTextContent(
      "٣",
    );
    expect(
      screen.getByRole("link", { name: /رسائل التواصل/ }),
    ).toBeInTheDocument();

    // Verify public site link
    expect(
      screen.getByRole("link", { name: /زيارة الموقع العام/ }),
    ).toHaveAttribute("href", "/");

    // Verify content rendered
    expect(screen.getByText("محتوى تجريبي")).toBeInTheDocument();
  });

  it("uses the unavailable live count and scoped notice on moderation routes", () => {
    currentPath = "/admin/comments";
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    client.setQueryData(AUTH_SESSION_QUERY_KEY, null);
    render(
      <QueryClientProvider client={client}>
        <AdminDataProvider>
          <AdminLayout>
            <div>محتوى</div>
          </AdminLayout>
        </AdminDataProvider>
      </QueryClientProvider>,
    );
    expect(screen.getByLabelText("عدد البلاغات غير متاح")).toHaveTextContent(
      "—",
    );
    expect(
      screen.getByText(/التعليقات والبلاغات في صفحات الإشراف متصلة بالخادم/),
    ).toBeInTheDocument();
  });

  it("toggles the mobile sidebar menu and closes on Escape", () => {
    render(
      <AdminDataProvider>
        <AdminLayout>
          <div>محتوى</div>
        </AdminLayout>
      </AdminDataProvider>,
    );

    const toggleBtn = screen.getByRole("button", { name: "فتح القائمة" });
    expect(toggleBtn).toHaveAttribute("aria-expanded", "false");

    // Open sidebar
    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute("aria-expanded", "true");

    // Close on Escape
    fireEvent.keyDown(window, { key: "Escape" });
    expect(toggleBtn).toHaveAttribute("aria-expanded", "false");
  });

  it("opens and closes notifications popover on toggle and Escape", () => {
    render(
      <AdminDataProvider>
        <AdminLayout>
          <div>محتوى</div>
        </AdminLayout>
      </AdminDataProvider>,
    );

    const notifBtn = screen.getByRole("button", { name: "الإشعارات الإدارية" });
    expect(notifBtn).toHaveAttribute("aria-expanded", "false");

    // Click to open popover
    fireEvent.click(notifBtn);
    expect(notifBtn).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("التنبيهات الإدارية")).toBeInTheDocument();

    // Escape closes popover
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByText("التنبيهات الإدارية")).not.toBeInTheDocument();
  });

  it("keeps work navigation free of fixture totals", () => {
    render(
      <AdminDataProvider>
        <AdminLayout>Content</AdminLayout>
      </AdminDataProvider>,
    );

    const workLink = screen.getByRole("link", { name: "الأعمال" });
    expect(workLink).toHaveAttribute("href", "/admin/works");
    expect(workLink).not.toHaveTextContent(/[٠-٩0-9]/u);
  });
});
