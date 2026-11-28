import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import {
  adminHarness,
  paging,
  mockAdminTransport,
  restoreAdminAdapter,
  supportDetail,
  supportItem,
  wire,
} from "../../test/admin-transport";
import { AdminContact } from "./AdminContact";

afterEach(restoreAdminAdapter);

it("uses server filters and persists read and archive commands with current versions", async () => {
  const { wrapper } = adminHarness();
  let row = supportItem;
  const filters: unknown[] = [];
  const writes: unknown[] = [];
  mockAdminTransport((config) => {
    if (config.url === "/admin/support") {
      filters.push(config.params);
      return wire(config, {
        items: [row],
        pagination: paging(1),
        counts: {
          unread: Number(row.status === "unread"),
          open: Number(row.status === "open"),
          resolved: 0,
          archived: Number(row.status === "archived"),
        },
      });
    }
    if (config.url?.endsWith("/status")) {
      const input = JSON.parse(String(config.data)) as {
        action: string;
        expectedVersion: number;
      };
      writes.push(input);
      row = {
        ...row,
        version: row.version + 1,
        status: input.action === "archive" ? "archived" : "open",
      };
    }
    return wire(config, {
      ...supportDetail,
      ...row,
      archivedFrom: row.status === "archived" ? "open" : null,
    });
  });
  render(<AdminContact />, { wrapper });
  expect(await screen.findByText(supportItem.subject)).toBeInTheDocument();
  fireEvent.change(
    screen.getByRole("textbox", { name: "بحث في رسائل التواصل" }),
    { target: { value: "محفوظة" } },
  );
  await waitFor(() => {
    expect(filters).toContainEqual(
      expect.objectContaining({ search: "محفوظة", page: 1 }),
    );
  });
  const readButton = await screen.findByTitle("تعيين كمقروءة");
  fireEvent.click(readButton);
  await waitFor(() => {
    expect(writes[0]).toEqual({ action: "read", expectedVersion: 0 });
  });
  fireEvent.click(await screen.findByTitle("أرشفة الرسالة"));
  await waitFor(() => {
    expect(writes[1]).toEqual({ action: "archive", expectedVersion: 1 });
  });
  await waitFor(() => {
    expect(screen.queryByTitle("أرشفة الرسالة")).toBeNull();
  });
  const archivedUnread = screen.getByTitle("تعيين كغير مقروءة");
  expect(archivedUnread).toBeDisabled();
  fireEvent.click(archivedUnread);
  expect(writes).toHaveLength(2);
});
