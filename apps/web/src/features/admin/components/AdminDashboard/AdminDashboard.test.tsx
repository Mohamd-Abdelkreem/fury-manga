import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import {
  adminHarness,
  now,
  overview,
  rejected,
  mockAdminTransport,
  restoreAdminAdapter,
  wire,
} from "../../test/admin-transport";
import { AdminDashboard } from "./AdminDashboard";

afterEach(restoreAdminAdapter);

it("renders confirmed zeros and real activity without simulated metrics", async () => {
  const { wrapper } = adminHarness();
  mockAdminTransport((config) => {
    expect(config.url).toBe("/admin/overview");
    return wire(config, {
      ...overview(),
      activity: [
        {
          id: "published",
          type: "work_published",
          title: "عمل محفوظ",
          timestamp: now,
        },
      ],
    });
  });
  render(<AdminDashboard />, { wrapper });
  expect(await screen.findByText("عمل محفوظ")).toBeInTheDocument();
  const cards = screen.getByRole("region", { name: "إحصاءات الإدارة" });
  expect(within(cards).getAllByText("٠")).toHaveLength(3);
  expect(within(cards).getByText("١")).toBeInTheDocument();
  expect(screen.queryByText(/تجريبي/)).not.toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("shows the existing notice and retry surface, then confirms open reports", async () => {
  const { wrapper } = adminHarness();
  let denied = true;
  mockAdminTransport((config) => {
    if (denied) throw rejected(config, 403, "FORBIDDEN");
    const data = overview();
    return wire(config, {
      ...data,
      metrics: { ...data.metrics, openReports: 2 },
    });
  });
  render(<AdminDashboard />, { wrapper });
  const retry = await screen.findByRole("button", { name: "إعادة المحاولة" });
  expect(screen.queryByText("٠")).not.toBeInTheDocument();
  denied = false;
  fireEvent.click(retry);
  expect(
    await screen.findByText("تنبيه: بلاغات مفتوحة تحتاج للمراجعة"),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "إغلاق التنبيه" }));
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
