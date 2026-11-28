import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import {
  adminHarness,
  paging,
  rejected,
  mockAdminTransport,
  restoreAdminAdapter,
  supportDetail,
  supportItem,
  wire,
} from "../../test/admin-transport";
import { AdminContactDetail } from "./AdminContactDetail";

afterEach(restoreAdminAdapter);

it.each(["resolved", "unread"])(
  "restores the archived status to %s without applying a follow-up read",
  async (restoredStatus) => {
    const { wrapper } = adminHarness();
    let record = {
      ...supportDetail,
      status: "archived",
      archivedFrom: restoredStatus,
      version: 2,
    };
    const writes: unknown[] = [];
    mockAdminTransport((config) => {
      if (config.url === "/admin/support")
        return wire(config, {
          items: [supportItem],
          pagination: paging(1),
          counts: { unread: 0, open: 0, resolved: 0, archived: 1 },
        });
      if (config.url?.endsWith("/status")) {
        writes.push(JSON.parse(String(config.data)) as unknown);
        record = { ...record, status: restoredStatus, version: 3 };
        return wire(config, { ...record, archivedFrom: null });
      }
      return wire(config, record);
    });
    render(<AdminContactDetail messageId={supportItem.id} />, { wrapper });
    expect(
      await screen.findByRole("link", { name: "الرد عبر البريد الإلكتروني" }),
    ).toHaveAttribute("href", supportDetail.replyMailto);
    fireEvent.change(
      screen.getByRole("combobox", { name: "تغيير حالة الرسالة" }),
      { target: { value: restoredStatus } },
    );
    await waitFor(() => {
      expect(writes).toEqual([{ action: "restore", expectedVersion: 2 }]);
    });
    const status = screen.getByRole("combobox");
    await waitFor(() => {
      expect(status).toHaveValue(restoredStatus);
      expect(status).toBeEnabled();
    });
    expect(writes).toHaveLength(1);
  },
);

it("keeps the note's original version through a background read and requires review before another write", async () => {
  const { wrapper, client } = adminHarness();
  let record: Omit<typeof supportDetail, "internalNote"> & {
    internalNote: string | null;
  } = supportDetail;
  const attempts: unknown[] = [];
  mockAdminTransport((config) => {
    if (config.url === "/admin/support")
      return wire(config, {
        items: [],
        pagination: paging(0),
        counts: { unread: 0, open: 1, resolved: 0, archived: 0 },
      });
    if (config.url?.endsWith("/note")) {
      const input = JSON.parse(String(config.data)) as {
        internalNote: string;
        expectedVersion: number;
      };
      attempts.push(input);
      if (input.expectedVersion !== record.version)
        throw rejected(config, 409, "VERSION_CONFLICT");
      record = {
        ...record,
        internalNote: input.internalNote,
        version: record.version + 1,
      };
    }
    return wire(config, record);
  });
  render(<AdminContactDetail messageId={supportItem.id} />, { wrapper });
  const draft = await screen.findByLabelText("ملاحظات المشرف الداخلية");
  fireEvent.change(draft, { target: { value: "ملاحظتي الخاصة" } });
  record = { ...record, internalNote: "ملاحظة أخرى", version: 1 };
  await act(() => client.invalidateQueries({ queryKey: ["admin-live"] }));
  fireEvent.click(screen.getByRole("button", { name: "حفظ الملاحظة" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("ملاحظة أخرى");
  expect(draft).toHaveValue("ملاحظتي الخاصة");
  const save = screen.getByRole("button", { name: "حفظ الملاحظة" });
  expect(save).toBeDisabled();
  expect(record.internalNote).toBe("ملاحظة أخرى");
  fireEvent.click(screen.getByRole("button", { name: "مراجعة أحدث نسخة" }));
  await waitFor(() => expect(save).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: "حفظ الملاحظة" }));
  expect(
    await screen.findByRole("button", { name: "تم حفظ الملاحظة" }),
  ).toBeInTheDocument();
  expect(attempts).toEqual([
    { expectedVersion: 0, internalNote: "ملاحظتي الخاصة" },
    { expectedVersion: 1, internalNote: "ملاحظتي الخاصة" },
  ]);
});

it("locks only the submitted note while its acknowledgement is pending", async () => {
  const { wrapper } = adminHarness();
  const reply = Promise.withResolvers<undefined>();
  let record: Omit<typeof supportDetail, "internalNote"> & {
    internalNote: string | null;
  } = supportDetail;
  mockAdminTransport(async (config) => {
    if (config.url?.endsWith("/note")) {
      await reply.promise;
      record = { ...record, internalNote: "الملاحظة المرسلة", version: 1 };
    }
    return wire(config, record);
  });
  render(<AdminContactDetail messageId={supportItem.id} />, { wrapper });
  const draft = await screen.findByLabelText("ملاحظات المشرف الداخلية");
  fireEvent.change(draft, { target: { value: "الملاحظة المرسلة" } });
  fireEvent.click(screen.getByRole("button", { name: "حفظ الملاحظة" }));
  await waitFor(() => expect(draft).toBeDisabled());
  expect(screen.queryByText("تم حفظ الملاحظة")).toBeNull();
  reply.resolve(undefined);
  await screen.findByRole("button", { name: "تم حفظ الملاحظة" });
  expect(draft).toBeEnabled();
  expect(draft).toHaveValue("الملاحظة المرسلة");
  fireEvent.change(draft, { target: { value: "ملاحظة غير مرسلة" } });
  expect(screen.queryByText("تم حفظ الملاحظة")).toBeNull();
  expect(record.internalNote).toBe("الملاحظة المرسلة");
});

it("retries the failed automatic mark-read with the newest version and clears feedback", async () => {
  const { wrapper } = adminHarness();
  let record = { ...supportDetail, status: "unread" };
  const writes: unknown[] = [];
  mockAdminTransport((config) => {
    if (config.url?.endsWith("/status")) {
      writes.push(JSON.parse(String(config.data)) as unknown);
      if (writes.length === 1)
        throw rejected(config, 503, "SERVICE_UNAVAILABLE");
      record = { ...record, status: "open", version: 4 };
    }
    return wire(config, record);
  });
  render(<AdminContactDetail messageId={supportItem.id} />, { wrapper });
  const retry = await screen.findByRole("button", { name: "إعادة المحاولة" });
  record = { ...record, version: 3 };
  fireEvent.click(retry);
  await waitFor(() => expect(screen.getByRole("combobox")).toHaveValue("open"));
  expect(screen.queryByRole("alert")).toBeNull();
  expect(writes).toEqual([
    { action: "read", expectedVersion: 0 },
    { action: "read", expectedVersion: 3 },
  ]);
});
