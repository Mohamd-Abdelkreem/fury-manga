import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { AUTH_SESSION_QUERY_KEY } from "@/features/auth/hooks/auth.hooks";
import { AdminUserDetail } from "./AdminUserDetail";
import {
  admin,
  adminHarness,
  frame,
  now,
  paging,
  reader,
  readerDetail,
  mockAdminTransport,
  rejected,
  restoreAdminAdapter,
  wire,
} from "../../test/admin-transport";

afterEach(restoreAdminAdapter);

it("shows persisted private notes and revokes an older active grant from the second page", async () => {
  const { wrapper } = adminHarness();
  const grantId = "5fa45538-bf98-426f-b8bc-f944e735c4f0";
  const writes: string[] = [];
  const grant = {
    id: grantId,
    giftId: frame.id,
    giftName: frame.name,
    giftType: frame.type,
    userId: reader.id,
    userName: reader.name,
    userEmail: reader.email,
    grantedByUserId: null,
    grantedByName: null,
    reason: "تقدير المشاركة",
    grantedAt: now,
    revokedAt: null,
    revokedByUserId: null,
    notificationTitle: null,
    notificationBody: null,
  };
  mockAdminTransport((config) => {
    if (config.url === `/admin/gifts/grants/${grantId}/revocation`) {
      writes.push(config.url);
      return wire(config, { ...grant, revokedAt: now });
    }
    if (config.url === "/admin/gifts/grants") {
      const { page } = config.params as { page: number };
      expect(config.params).toMatchObject({
        userId: reader.id,
        status: "active",
        limit: 20,
      });
      return wire(config, {
        items:
          page === 1
            ? [{ ...grant, id: frame.id, giftName: "هدية أحدث" }]
            : writes.length
              ? []
              : [grant],
        pagination: paging(writes.length ? 24 : 25, 20, page),
      });
    }
    expect(config.url).toBe(`/admin/users/${reader.id}`);
    return wire(config, {
      ...readerDetail,
      moderationNotes: [
        {
          id: frame.id,
          content: "ملاحظة داخلية محفوظة",
          actor: { id: reader.id, name: "مدير" },
          createdAt: now,
        },
      ],
    });
  });
  render(<AdminUserDetail userId={reader.id} />, { wrapper });
  expect(await screen.findByText("ملاحظة داخلية محفوظة")).toBeInTheDocument();
  expect(await screen.findByText("هدية أحدث")).toBeInTheDocument();
  expect(screen.queryByText(frame.name)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "الصفحة التالية" }));
  fireEvent.click(
    await screen.findByRole("button", { name: `سحب هدية ${frame.name}` }),
  );
  fireEvent.click(
    within(screen.getByRole("dialog")).getByRole("button", {
      name: "تأكيد السحب",
    }),
  );
  expect(await screen.findByText("تم سحب الهدية")).toBeInTheDocument();
  await waitFor(() =>
    expect(screen.queryByText(frame.name)).not.toBeInTheDocument(),
  );
  expect(writes).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "تعليق الحساب" }));
  const suspend = screen.getByRole("dialog");
  expect(
    within(suspend).getByRole("button", { name: "تأكيد التعليق" }),
  ).toBeDisabled();
  expect(
    within(suspend).getByRole("textbox", { name: "سبب التعليق" }),
  ).toHaveFocus();
});

it.each([
  { status: 503, code: "SERVICE_UNAVAILABLE" },
  { status: 403, code: "FORBIDDEN" },
])(
  "replays the committed private note after a lost reply and a background detail refresh returning $status",
  async ({ status, code }) => {
    const { client, wrapper } = adminHarness();
    const content = "مراجعة خاصة لحساب القارئ";
    const writes: { content: string; attemptId: string }[] = [];
    const firstResponse = Promise.withResolvers<null>();
    let detailUnavailable = false;
    let saved:
      | {
          id: string;
          content: string;
          createdAt: string;
          actor: { id: string; name: string };
        }
      | undefined;
    mockAdminTransport(async (config) => {
      if (config.url === "/admin/gifts/grants")
        return wire(config, { items: [], pagination: paging(0, 20) });
      if (config.url?.endsWith("/notes")) {
        const attempt = JSON.parse(
          String(config.data),
        ) as (typeof writes)[number];
        writes.push(attempt);
        saved ??= {
          id: attempt.attemptId,
          content: attempt.content,
          createdAt: now,
          actor: { id: reader.id, name: "مدير" },
        };
        if (writes.length === 1) {
          await firstResponse.promise;
          throw rejected(config, 503, "SERVICE_UNAVAILABLE");
        }
        return wire(config, saved);
      }
      if (detailUnavailable) throw rejected(config, status, code);
      return wire(config, {
        ...readerDetail,
        moderationNotes: saved ? [saved] : [],
        totals: { ...readerDetail.totals, moderationNotes: saved ? 1 : 0 },
      });
    });
    render(<AdminUserDetail userId={reader.id} />, { wrapper });
    const field = await screen.findByRole("textbox", {
      name: "ملاحظة إدارية خاصة",
    });
    const save = screen.getByRole("button", { name: "حفظ الملاحظة" });
    fireEvent.change(field, { target: { value: "  " } });
    expect(save).toBeDisabled();
    fireEvent.change(field, { target: { value: content } });
    fireEvent.click(save);
    fireEvent.click(save);
    await waitFor(() => {
      expect(writes).toHaveLength(1);
    });
    expect(screen.queryByText("تم حفظ الملاحظة")).toBeNull();
    firstResponse.resolve(null);
    expect(await screen.findByText("تعذر تأكيد حفظ الملاحظة")).toBeVisible();
    expect(field).toHaveValue(content);

    detailUnavailable = true;
    await act(async () => {
      await client.invalidateQueries({
        predicate: ({ queryKey }) =>
          queryKey[4] === reader.id && queryKey[3] === "detail",
      });
    });
    expect(await screen.findByText("تعذر تحميل المستخدم")).toBeVisible();
    expect(
      screen.queryByRole("textbox", { name: "ملاحظة إدارية خاصة" }),
    ).toBeNull();
    expect(screen.queryByText(content, { selector: "p" })).toBeNull();

    detailUnavailable = false;
    fireEvent.click(screen.getByRole("button", { name: "إعادة المحاولة" }));
    const restored = await screen.findByRole("textbox", {
      name: "ملاحظة إدارية خاصة",
    });
    expect(restored).toHaveValue(content);
    expect(await screen.findByText(content, { selector: "p" })).toBeVisible();
    expect(writes).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "حفظ الملاحظة" }));
    expect(await screen.findByText("تم حفظ الملاحظة")).toBeVisible();
    expect(await screen.findByText(content)).toBeVisible();
    expect(restored).toHaveValue("");
    expect(writes).toHaveLength(2);
    expect(writes[0]?.content).toBe(content);
    expect(writes[0]?.attemptId).toMatch(/^[0-9a-f-]{36}$/u);
    expect(writes[1]).toEqual(writes[0]);
  },
);

it.each(["administrator", "target account"])(
  "clears the private note draft and retry identity when the %s changes",
  async (identity) => {
    const { client, wrapper } = adminHarness();
    const content = "ملاحظة خاصة قيد المراجعة";
    const attempts: { content: string; attemptId: string }[] = [];
    mockAdminTransport((config) => {
      if (config.url === "/admin/gifts/grants")
        return wire(config, { items: [], pagination: paging(0, 20) });
      if (config.url?.endsWith("/notes")) {
        attempts.push(
          JSON.parse(String(config.data)) as (typeof attempts)[number],
        );
        throw rejected(config, 503, "SERVICE_UNAVAILABLE");
      }
      return wire(config, {
        ...readerDetail,
        id: config.url?.split("/").at(-1),
      });
    });

    const { rerender } = render(<AdminUserDetail userId={reader.id} />, {
      wrapper,
    });
    async function enterAndSave() {
      const textbox = await screen.findByRole("textbox", {
        name: "ملاحظة إدارية خاصة",
      });
      fireEvent.change(textbox, { target: { value: content } });
      fireEvent.click(screen.getByRole("button", { name: "حفظ الملاحظة" }));
      expect(await screen.findByText("تعذر تأكيد حفظ الملاحظة")).toBeVisible();
    }
    await enterAndSave();
    if (identity === "administrator") {
      act(() => {
        client.setQueryData(AUTH_SESSION_QUERY_KEY, {
          user: { ...admin.user, id: crypto.randomUUID() },
        });
      });
    } else {
      rerender(<AdminUserDetail userId={crypto.randomUUID()} />);
    }

    await waitFor(() => {
      expect(
        screen.getByRole("textbox", {
          name: "ملاحظة إدارية خاصة",
        }),
      ).toHaveValue("");
    });
    expect(screen.queryByText("تعذر تأكيد حفظ الملاحظة")).toBeNull();
    await enterAndSave();
    expect(attempts).toHaveLength(2);
    expect(attempts[0]?.attemptId).not.toBe(attempts[1]?.attemptId);
  },
);

it.each([
  { mixed: false, badge: 23 },
  { mixed: true, badge: 25 },
])(
  "displays the full moderation-history total of $badge for bounded lists",
  async ({ mixed, badge }) => {
    const { wrapper } = adminHarness();
    const entry = { actor: { id: reader.id, name: "مدير" }, createdAt: now };
    const moderationNotes = Array.from({ length: 20 }, (_, index) => ({
      ...entry,
      id: crypto.randomUUID(),
      content: `ملاحظة محفوظة ${String(23 - index)}`,
    }));
    const statusHistory = mixed
      ? [
          {
            ...entry,
            id: crypto.randomUUID(),
            status: "suspended",
            version: 1,
            reason: "سبب تعليق موثق",
          },
        ]
      : [];
    const discussionHistory = mixed
      ? [
          {
            ...entry,
            id: crypto.randomUUID(),
            commentId: crypto.randomUUID(),
            kind: "hide",
            fromState: "visible",
            toState: "hidden",
            reason: "سبب إخفاء التعليق",
            note: null,
          },
        ]
      : [];
    mockAdminTransport((config) =>
      config.url === "/admin/gifts/grants"
        ? wire(config, { items: [], pagination: paging(0, 20) })
        : wire(config, {
            ...readerDetail,
            moderationNotes,
            statusHistory,
            discussionHistory,
            totals: {
              ...readerDetail.totals,
              moderationNotes: 23,
              statusHistory: statusHistory.length,
              discussionHistory: discussionHistory.length,
            },
          }),
    );

    render(<AdminUserDetail userId={reader.id} />, { wrapper });
    const heading = await screen.findByRole("heading", {
      name: "سجل الإشراف والملاحظات الإدارية",
    });
    expect(heading.parentElement).toHaveTextContent(
      new RegExp(`\\b${String(badge)}$`, "u"),
    );
    expect(screen.getAllByText(/^ملاحظة محفوظة /u)).toHaveLength(20);
    expect(screen.getByText("ملاحظة محفوظة 23")).toBeVisible();
    expect(screen.queryByText("ملاحظة محفوظة 3")).toBeNull();
    if (mixed) {
      expect(screen.getByText("سبب تعليق موثق")).toBeVisible();
      expect(screen.getByText("سبب إخفاء التعليق")).toBeVisible();
    }
  },
);

it("retains a suspension reason through a failed request and requires a fresh confirmation of the reloaded version", async () => {
  const { wrapper } = adminHarness();
  const reason = "مراجعة مخالفة موثقة";
  const writes: unknown[] = [];
  let state = { status: "active", statusVersion: 5 };
  mockAdminTransport((config) => {
    if (config.url === "/admin/gifts/grants")
      return wire(config, { items: [], pagination: paging(0, 20) });
    if (config.url?.endsWith("/status")) {
      writes.push(JSON.parse(String(config.data)));
      if (writes.length === 1)
        throw rejected(config, 503, "SERVICE_UNAVAILABLE");
      if (writes.length === 2) {
        state = { status: "active", statusVersion: 7 };
        throw rejected(config, 409, "VERSION_CONFLICT");
      }
      state = { status: "suspended", statusVersion: 8 };
      return wire(config, { id: reader.id, ...state });
    }
    return wire(config, { ...readerDetail, ...state });
  });
  render(<AdminUserDetail userId={reader.id} />, { wrapper });
  fireEvent.click(await screen.findByRole("button", { name: "تعليق الحساب" }));
  const dialog = within(screen.getByRole("dialog"));
  const field = dialog.getByRole("textbox", { name: "سبب التعليق" });
  const confirm = dialog.getByRole("button", { name: "تأكيد التعليق" });
  fireEvent.change(field, { target: { value: reason } });
  fireEvent.click(confirm);
  fireEvent.click(confirm);
  expect(await dialog.findByText(/تعذر تأكيد تحديث الحساب/)).toBeVisible();
  expect(field).toHaveValue(reason);
  expect(writes).toEqual([{ status: "suspended", expectedVersion: 5, reason }]);

  fireEvent.click(confirm);
  expect(await dialog.findByText(/أكّده من جديد/)).toBeVisible();
  expect(field).toHaveValue(reason);
  expect(writes).toHaveLength(2);
  fireEvent.click(confirm);
  expect(await screen.findByText("تم تحديث الحساب")).toBeVisible();
  expect(writes).toEqual(
    [5, 5, 7].map((expectedVersion) => ({
      status: "suspended",
      expectedVersion,
      reason,
    })),
  );
});

it("keeps the recovery link for an invalid user identity", () => {
  const { wrapper } = adminHarness();
  render(<AdminUserDetail userId="invalid" />, { wrapper });
  expect(screen.getByText("المستخدم غير موجود")).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "العودة لقائمة المستخدمين" }),
  ).toHaveAttribute("href", "/admin/users");
});

it("sends a reactivation only after confirmation using the current version", async () => {
  const { wrapper } = adminHarness();
  const writes: unknown[] = [];
  mockAdminTransport((config) => {
    if (config.url?.endsWith("/status")) {
      writes.push(JSON.parse(String(config.data)));
      return wire(config, {
        id: reader.id,
        status: "active",
        statusVersion: 8,
      });
    }
    if (config.url === "/admin/gifts/grants")
      return wire(config, { items: [], pagination: paging(0, 20) });
    return wire(config, {
      ...readerDetail,
      status: writes.length === 0 ? "suspended" : "active",
      statusVersion: writes.length === 0 ? 7 : 8,
    });
  });
  render(<AdminUserDetail userId={reader.id} />, { wrapper });
  const activate = await screen.findByRole("button", {
    name: "إلغاء تعليق الحساب",
  });
  fireEvent.click(activate);
  const dialog = () => within(screen.getByRole("dialog"));
  expect(
    dialog().getByRole("heading", { name: /إلغاء تعليق/ }),
  ).toBeInTheDocument();
  expect(writes).toHaveLength(0);
  fireEvent.click(dialog().getByRole("button", { name: "إلغاء" }));
  expect(writes).toHaveLength(0);
  fireEvent.click(activate);
  fireEvent.click(
    dialog().getByRole("button", { name: "تأكيد إعادة التنشيط" }),
  );
  await waitFor(() => {
    expect(writes).toEqual([{ status: "active", expectedVersion: 7 }]);
  });
  expect(
    await screen.findByRole("button", { name: "تعليق الحساب" }),
  ).toBeInTheDocument();
});
