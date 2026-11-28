import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { AdminUserListProvider } from "../../context/admin-user-list-context";
import {
  admin,
  adminHarness,
  paging,
  reader,
  readerDetail,
  mockAdminTransport,
  restoreAdminAdapter,
  wire,
} from "../../test/admin-transport";
import { AdminUsers } from "./AdminUsers";

afterEach(restoreAdminAdapter);

it("sends current filters to the user list and confirms persisted suspension and reactivation", async () => {
  const { wrapper } = adminHarness();
  let state = reader;
  const writes: unknown[] = [];
  const filters: unknown[] = [];
  mockAdminTransport((config) => {
    if (config.url === "/admin/users") {
      const query = config.params as {
        search?: string;
        role?: string;
        gifts?: string;
        page: number;
        limit: number;
      };
      filters.push(query);
      const adminRow = {
        ...reader,
        id: admin.user.id,
        role: "admin",
        name: admin.user.fullName,
      };
      const items =
        query.search || query.role
          ? [state]
          : [adminRow, state].slice(0, query.limit);
      return wire(config, {
        items,
        pagination: paging(query.search || query.role ? 1 : 2, query.limit),
        counts: { active: 1, suspended: 0, hasGifts: 1 },
      });
    }
    if (config.url === `/admin/users/${reader.id}`)
      return wire(config, { ...readerDetail, ...state });
    if (config.url?.endsWith("/status")) {
      const input = JSON.parse(String(config.data)) as {
        status: string;
        expectedVersion: number;
      };
      writes.push(input);
      state = {
        ...state,
        status: input.status,
        statusVersion: input.expectedVersion + 1,
      };
      return wire(config, {
        id: reader.id,
        status: state.status,
        statusVersion: state.statusVersion,
      });
    }
    throw new Error("Unexpected request");
  });
  render(
    <AdminUserListProvider>
      <AdminUsers />
    </AdminUserListProvider>,
    { wrapper },
  );
  expect(
    await screen.findByRole("button", { name: /تعليق حساب First Admin/ }),
  ).toBeDisabled();
  fireEvent.change(screen.getByRole("textbox", { name: "البحث عن مستخدم" }), {
    target: { value: reader.name },
  });
  await waitFor(() => {
    expect(filters).toContainEqual(
      expect.objectContaining({ search: reader.name, page: 1 }),
    );
  });
  fireEvent.click(
    await screen.findByRole("button", { name: /تعليق حساب قارئ/ }),
  );
  const dialog = () => within(screen.getByRole("dialog"));
  expect(
    dialog().getByRole("button", { name: "تأكيد التعليق" }),
  ).toBeDisabled();
  fireEvent.change(dialog().getByRole("textbox", { name: "سبب التعليق" }), {
    target: { value: "   " },
  });
  expect(
    dialog().getByRole("button", { name: "تأكيد التعليق" }),
  ).toBeDisabled();
  fireEvent.change(dialog().getByRole("textbox", { name: "سبب التعليق" }), {
    target: { value: "مراجعة بلاغ" },
  });
  fireEvent.click(dialog().getByRole("button", { name: "إلغاء" }));
  expect(writes).toHaveLength(0);

  fireEvent.click(screen.getByRole("button", { name: /تعليق حساب قارئ/ }));
  fireEvent.change(dialog().getByRole("textbox", { name: "سبب التعليق" }), {
    target: { value: "  مراجعة بلاغ  " },
  });
  fireEvent.click(dialog().getByRole("button", { name: "تأكيد التعليق" }));
  const reactivate = await screen.findByRole("button", {
    name: /إلغاء تعليق قارئ/,
  });
  const suspension = {
    status: "suspended",
    expectedVersion: 0,
    reason: "مراجعة بلاغ",
  };
  fireEvent.click(reactivate);
  expect(writes).toEqual([suspension]);
  fireEvent.click(dialog().getByRole("button", { name: "إلغاء" }));
  expect(writes).toEqual([suspension]);
  fireEvent.click(reactivate);
  fireEvent.click(
    dialog().getByRole("button", { name: "تأكيد إعادة التنشيط" }),
  );
  await waitFor(() => {
    expect(writes).toEqual([
      suspension,
      { status: "active", expectedVersion: 1 },
    ]);
  });
});
