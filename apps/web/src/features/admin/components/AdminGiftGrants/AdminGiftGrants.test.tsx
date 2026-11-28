import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { AxiosError } from "axios";
import { afterEach, expect, it, vi } from "vitest";
import {
  admin,
  adminHarness,
  frame,
  giftPage,
  paging,
  reader,
  readerDetail,
  rejected,
  mockAdminTransport,
  restoreAdminAdapter,
  wire,
} from "../../test/admin-transport";
import { AdminGiftGrants } from "./AdminGiftGrants";
import { useBulkGiftGrant } from "../../hooks/use-bulk-gift-grant";
import { useGiftGrantActions } from "../../hooks/use-admin-gift-actions";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(restoreAdminAdapter);

const firstOperation = "928d226d-5b4e-4776-b04c-34239c74d09d";
const nextOperation = "620d226d-5b4e-4776-b04c-34239c74d09d";

it("previews without writing, reconfirms changed eligibility, and restores the committed receipt after reload", async () => {
  const { wrapper, client } = adminHarness();
  const submitted: unknown[] = [];
  let committed = false;
  let receiptReads = 0;
  const initial = {
    confirmation: { giftId: frame.id, token: "furyTokenOne" },
    operationId: firstOperation,
    totalUsers: 12,
    excludedCount: 3,
    alreadyOwnedCount: 4,
    eligibleCount: 5,
  };
  const updated = {
    ...initial,
    confirmation: { giftId: frame.id, token: "furyTokenTwo" },
    operationId: nextOperation,
    alreadyOwnedCount: 5,
    eligibleCount: 4,
  };
  const completed = {
    state: "completed",
    operationId: nextOperation,
    eligibleCount: 4,
    grantedCount: 3,
    skippedCount: 1,
    alreadyOwnedCount: 0,
  };
  mockAdminTransport((config) => {
    if (config.url === "/admin/gifts/designs")
      return wire(config, giftPage([frame]));
    if (config.url === "/admin/users")
      return wire(config, {
        items: [reader],
        pagination: paging(1, 100),
        counts: { active: 1, suspended: 0, hasGifts: 0 },
      });
    if (config.url === `/admin/users/${reader.id}`)
      return wire(config, readerDetail);
    if (config.url === "/admin/gifts/grants")
      return wire(config, { items: [], pagination: paging(0, 6) });
    if (config.url?.endsWith("/bulk/preview")) return wire(config, initial);
    if (config.url?.endsWith("/bulk/confirm")) {
      const body: unknown = JSON.parse(String(config.data));
      submitted.push(body);
      if (submitted.length === 1)
        return wire(config, { state: "changed", preview: updated });
      committed = true;
      throw new AxiosError("Acknowledgement lost", "ERR_NETWORK", config);
    }
    if (config.url?.endsWith(nextOperation)) {
      receiptReads++;
      if (!committed) throw rejected(config, 404, "NOT_FOUND");
      return wire(config, completed);
    }
    throw new Error(`Unexpected request ${config.url ?? ""}`);
  });
  const view = render(<AdminGiftGrants />, { wrapper });
  await screen.findByRole("option", { name: /حلقة محفوظة/ });
  fireEvent.click(screen.getByRole("button", { name: "منح جماعي عام" }));
  const start = await screen.findByRole("button", {
    name: /بدء المنح الجماعي \(5 مستخدم\)/,
  });
  fireEvent.click(start);
  const dialog = screen.getByRole("dialog");
  expect(dialog).toHaveTextContent(/لعدد \(5\)/);
  fireEvent.click(within(dialog).getByRole("button", { name: "إلغاء" }));
  expect(submitted).toHaveLength(0);
  fireEvent.click(start);
  fireEvent.click(
    within(screen.getByRole("dialog")).getByRole("button", {
      name: "تأكيد المنح للجميع",
    }),
  );
  expect(await screen.findByText(/تغيّرت قائمة المؤهلين/)).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: /بدء المنح الجماعي \(4 مستخدم\)/ }),
  ).toBeInTheDocument();
  fireEvent.click(
    within(screen.getByRole("dialog")).getByRole("button", {
      name: "تأكيد المنح للجميع",
    }),
  );
  await waitFor(() => {
    expect(submitted).toHaveLength(2);
  });
  expect(submitted[0]).toMatchObject({
    giftId: frame.id,
    confirmation: initial.confirmation,
  });
  expect(submitted[1]).toMatchObject({
    giftId: frame.id,
    confirmation: updated.confirmation,
  });
  view.unmount();
  client.removeQueries({ queryKey: ["admin-live"] });
  render(<AdminGiftGrants />, { wrapper });
  expect(await screen.findByText("اكتمل المنح الجماعي")).toBeInTheDocument();
  expect(
    screen.getByText(/مُنحت الهدية لـ 3 مستخدم. تم تخطي 1/),
  ).toBeInTheDocument();
  expect(receiptReads).toBeGreaterThan(0);
  expect(submitted).toHaveLength(2);
});

it("replays the exact individual command after a lost response", async () => {
  const { wrapper } = adminHarness();
  let issuedId: string | undefined;
  let posts = 0;
  const grant = {
    id: firstOperation,
    giftId: frame.id,
    giftName: frame.name,
    giftType: frame.type,
    userId: reader.id,
    userName: reader.name,
    userEmail: reader.email,
    grantedByUserId: admin.user.id,
    grantedByName: admin.user.fullName,
    reason: "تكريم مساهمة وتفاعل مميز في مجتمع Fury",
    grantedAt: frame.createdAt,
    revokedAt: null,
    revokedByUserId: null,
    notificationTitle: null,
    notificationBody: null,
  };
  mockAdminTransport((config) => {
    if (config.url === "/admin/gifts/designs")
      return wire(config, giftPage([frame]));
    if (config.url === "/admin/users")
      return wire(config, {
        items: [reader],
        pagination: paging(1, 100),
        counts: { active: 1, suspended: 0, hasGifts: 0 },
      });
    if (config.url === `/admin/users/${reader.id}`)
      return wire(config, readerDetail);
    if (config.url === "/admin/gifts/grants" && config.method === "post") {
      posts++;
      const payload = JSON.parse(String(config.data)) as { grantId: string };
      expect(payload).toMatchObject({
        giftId: frame.id,
        userId: reader.id,
      });
      if (posts === 1) {
        issuedId = payload.grantId;
        throw new AxiosError("Original reply lost", "ERR_NETWORK", config);
      }
      expect(payload.grantId).toBe(issuedId);
      return wire(config, { ...grant, id: issuedId });
    }
    if (config.url === "/admin/gifts/grants") {
      const params = config.params as {
        limit?: number;
        status?: string;
        grantId?: string;
      };
      if (params.limit === 1)
        expect(config.params).toEqual({
          giftId: frame.id,
          userId: reader.id,
          page: 1,
          limit: 1,
          ...(params.grantId === undefined ? {} : { grantId: issuedId }),
          ...(params.status === undefined ? {} : { status: "active" }),
        });
      return wire(config, {
        items: issuedId === undefined ? [] : [{ ...grant, id: issuedId }],
        pagination: paging(issuedId === undefined ? 0 : 1, params.limit ?? 6),
      });
    }
    throw new Error(`Unexpected request ${config.url ?? ""}`);
  });
  render(<AdminGiftGrants />, { wrapper });
  const send = screen.getByRole("button", { name: "تأكيد ومنح الهدية" });
  await waitFor(() => expect(send).toBeEnabled());
  fireEvent.click(send);
  expect(await screen.findByText("تعذر تأكيد المنح")).toBeInTheDocument();
  fireEvent.click(send);
  expect(await screen.findByText("تم تأكيد المنح")).toBeInTheDocument();
  expect(posts).toBe(2);
});

it("uses the new operation's recovered receipt after a completed prior operation", async () => {
  const { wrapper } = adminHarness();
  const completed = (operationId: string, grantedCount: number) => ({
    state: "completed",
    operationId,
    eligibleCount: grantedCount,
    grantedCount,
    skippedCount: 0,
    alreadyOwnedCount: 0,
  });
  let confirms = 0;
  mockAdminTransport((config) => {
    if (config.url?.endsWith("/confirm")) {
      if (++confirms === 1) return wire(config, completed(firstOperation, 1));
      throw new AxiosError("Reply lost", "ERR_NETWORK", config);
    }
    return wire(
      config,
      config.url?.endsWith(nextOperation)
        ? completed(nextOperation, 5)
        : completed(firstOperation, 1),
    );
  });
  const { result } = renderHook(() => useBulkGiftGrant(), { wrapper });
  const preview = (operationId: string) => ({
    confirmation: { giftId: frame.id, token: "confirmation" },
    operationId,
    totalUsers: 5,
    eligibleCount: 5,
    excludedCount: 0,
    alreadyOwnedCount: 0,
  });
  await act(() =>
    result.current.confirm(preview(firstOperation), { reason: "هدية اختبار" }),
  );
  expect(result.current.progress).toMatchObject({
    operationId: firstOperation,
    grantedCount: 1,
  });
  await act(async () => {
    await expect(
      result.current.confirm(preview(nextOperation), { reason: "هدية اختبار" }),
    ).rejects.toBeDefined();
  });
  await waitFor(() => {
    expect(result.current.progress).toMatchObject({
      operationId: nextOperation,
      grantedCount: 5,
    });
  });
  expect(confirms).toBe(2);
});

it("keeps a stored bulk operation when receipt reads fail after remount", async () => {
  const { wrapper, client } = adminHarness();
  const preview = (operationId: string) => ({
    confirmation: { giftId: frame.id, token: "confirmation" },
    operationId,
    totalUsers: 22,
    eligibleCount: 22,
    excludedCount: 0,
    alreadyOwnedCount: 0,
  });
  const completed = (operationId: string) => ({
    state: "completed",
    operationId,
    eligibleCount: 22,
    grantedCount: 22,
    skippedCount: 0,
    alreadyOwnedCount: 0,
  });
  let unavailable = true;
  let reads = 0;
  let confirms = 0;
  mockAdminTransport((config) => {
    if (config.url?.endsWith("/confirm")) {
      if (++confirms === 1)
        throw new AxiosError("Acknowledgement lost", "ERR_NETWORK", config);
      return wire(config, completed(nextOperation));
    }
    if (config.url?.endsWith("/resume"))
      return wire(config, completed(firstOperation));
    if (config.url?.endsWith(firstOperation)) {
      reads++;
      if (unavailable) throw rejected(config, 503, "SERVICE_UNAVAILABLE");
      return wire(config, {
        ...completed(firstOperation),
        state: "pending",
        grantedCount: 20,
      });
    }
    return wire(config, completed(nextOperation));
  });
  const original = renderHook(() => useBulkGiftGrant(), { wrapper });
  await act(async () => {
    await expect(
      original.result.current.confirm(preview(firstOperation), {}),
    ).rejects.toBeDefined();
  });
  original.unmount();
  client.removeQueries({ queryKey: ["admin-live"] });
  const previousReads = reads;
  const { result } = renderHook(() => useBulkGiftGrant(), { wrapper });
  await waitFor(() => {
    expect(reads).toBeGreaterThan(previousReads);
  });
  await act(async () => {
    await expect(
      result.current.confirm(preview(nextOperation), {}),
    ).rejects.toMatchObject({ code: "PENDING_RECOVERY" });
  });
  expect(confirms).toBe(1);
  unavailable = false;
  await act(async () => {
    await result.current.resume(firstOperation);
  });
  expect(result.current.progress).toMatchObject(completed(firstOperation));
  await act(async () => {
    await result.current.confirm(preview(nextOperation), {});
  });
  expect(result.current.progress).toMatchObject(completed(nextOperation));
  expect(confirms).toBe(2);
});

it("keeps a missing receipt blocked until the server closes that exact confirmation", async () => {
  const { wrapper, client } = adminHarness();
  const preview = (operationId: string) => ({
    confirmation: { giftId: frame.id, token: "confirmation" },
    operationId,
    totalUsers: 22,
    eligibleCount: 22,
    excludedCount: 0,
    alreadyOwnedCount: 0,
  });
  let closures = 0;
  let confirms = 0;
  mockAdminTransport((config) => {
    if (config.url?.endsWith(`${firstOperation}/closure`)) {
      if (++closures === 1) throw rejected(config, 503, "SERVICE_UNAVAILABLE");
      return wire(config, {
        state: "not_started",
        operationId: firstOperation,
      });
    }
    if (config.url?.endsWith("/confirm")) {
      confirms++;
      if (confirms === 1)
        throw new AxiosError("Acknowledgement lost", "ERR_NETWORK", config);
      return wire(config, {
        state: "completed",
        operationId: nextOperation,
        eligibleCount: 22,
        grantedCount: 22,
        skippedCount: 0,
        alreadyOwnedCount: 0,
      });
    }
    throw rejected(config, 404, "NOT_FOUND");
  });
  const original = renderHook(() => useBulkGiftGrant(), { wrapper });
  await act(async () => {
    await expect(
      original.result.current.confirm(preview(firstOperation), {}),
    ).rejects.toBeDefined();
  });
  original.unmount();
  client.removeQueries({ queryKey: ["admin-live"] });
  const { result } = renderHook(() => useBulkGiftGrant(), { wrapper });
  await waitFor(() => {
    expect(result.current.receiptError).toBe(true);
  });
  expect(result.current.notStarted).toBeUndefined();
  await act(async () => {
    await expect(
      result.current.confirm(preview(nextOperation), {}),
    ).rejects.toMatchObject({ code: "PENDING_RECOVERY" });
    await result.current.retryReceipt();
  });
  expect(result.current.blocksNewConfirmation).toBe(true);
  expect(confirms).toBe(1);
  await act(async () => {
    await result.current.retryReceipt();
  });
  expect(result.current.notStarted).toBe(true);
  await act(async () => {
    await result.current.confirm(preview(nextOperation), {});
  });
  expect(result.current.progress?.operationId).toBe(nextOperation);
  expect(confirms).toBe(2);
});

it("preserves the original intent on unavailable reconciliation and allows a new choice after terminal ineligibility", async () => {
  const { wrapper } = adminHarness();
  const then = { giftId: frame.id, userId: reader.id, reason: "هدية اختبار" };
  const other = { ...then, userId: nextOperation };
  const issued: ({ grantId: string; reconcileOnly?: true } & typeof then)[] =
    [];
  mockAdminTransport((config) => {
    if (config.method !== "post")
      return wire(config, { items: [], pagination: paging(0, 1) });
    issued.push(JSON.parse(String(config.data)) as (typeof issued)[number]);
    if (issued.length === 1)
      throw new AxiosError("Reply lost", "ERR_NETWORK", config);
    if (issued.length === 2) throw rejected(config, 503, "SERVICE_UNAVAILABLE");
    if (issued.length === 3) throw rejected(config, 409, "PENDING_RECOVERY");
    if (issued.length === 4) throw rejected(config, 409, "GIFT_INELIGIBLE");
    return wire(config, {
      id: issued.at(-1)?.grantId,
      giftId: frame.id,
      giftName: frame.name,
      giftType: frame.type,
      userId: other.userId,
      userName: reader.name,
      userEmail: reader.email,
      grantedByUserId: admin.user.id,
      grantedByName: admin.user.fullName,
      reason: other.reason,
      grantedAt: frame.createdAt,
      revokedAt: null,
      revokedByUserId: null,
      notificationTitle: null,
      notificationBody: null,
    });
  });
  const { result } = renderHook(() => useGiftGrantActions(), { wrapper });
  await act(async () => {
    await expect(result.current.issue(then)).rejects.toBeDefined();
  });
  await act(async () => {
    await expect(result.current.issue(other)).rejects.toMatchObject({
      code: "SERVICE_UNAVAILABLE",
    });
  });
  await act(async () => {
    await expect(result.current.issue(other)).rejects.toMatchObject({
      code: "PENDING_RECOVERY",
    });
  });
  expect(issued.every(({ userId }) => userId === then.userId)).toBe(true);
  await act(async () => {
    await expect(result.current.issue(other)).resolves.toMatchObject({
      receipt: { userId: other.userId },
      outcome: "confirmed",
    });
  });
  const reconciliation = {
    giftId: then.giftId,
    userId: then.userId,
    grantId: issued[0]?.grantId,
    reconcileOnly: true,
  };
  expect(issued.slice(1, 4)).toEqual(Array(3).fill(reconciliation));
  expect(issued[4]).toMatchObject(other);
  expect(issued[4]?.grantId).not.toBe(issued[0]?.grantId);
});

it("reaches later selector pages and checks active ownership for the exact pair", async () => {
  const { wrapper } = adminHarness();
  const laterDesign = {
    ...frame,
    id: firstOperation,
    name: "هدية في الصفحة التالية",
  };
  const laterReader = {
    ...reader,
    id: nextOperation,
    name: "قارئ في الصفحة التالية",
  };
  mockAdminTransport((config) => {
    const params = config.params as
      | { page?: number; giftId?: string; userId?: string; status?: string }
      | undefined;
    if (config.url === "/admin/gifts/designs")
      return wire(config, {
        ...giftPage(params?.page === 1 ? [frame] : [laterDesign]),
        pagination: paging(113, 100, params?.page),
      });
    if (config.url === "/admin/users")
      return wire(config, {
        items: params?.page === 1 ? [reader] : [laterReader],
        pagination: paging(107, 100, params?.page),
        counts: { active: 107, suspended: 0, hasGifts: 1 },
      });
    if (config.url === `/admin/gifts/designs/${frame.id}`)
      return wire(config, frame);
    if (config.url === `/admin/gifts/designs/${laterDesign.id}`)
      return wire(config, laterDesign);
    if (config.url === `/admin/users/${reader.id}`)
      return wire(config, readerDetail);
    if (config.url === `/admin/users/${laterReader.id}`)
      return wire(config, { ...readerDetail, ...laterReader });
    const owns =
      params?.status === "active" &&
      params.giftId === laterDesign.id &&
      params.userId === laterReader.id;
    return wire(config, {
      items: owns
        ? [
            {
              id: "97890292-c53f-4068-b992-b6eb278a18f3",
              giftId: laterDesign.id,
              giftName: laterDesign.name,
              giftType: laterDesign.type,
              userId: laterReader.id,
              userName: laterReader.name,
              userEmail: laterReader.email,
              grantedByUserId: null,
              grantedByName: null,
              reason: "هدية اختبار",
              grantedAt: frame.createdAt,
              revokedAt: null,
              revokedByUserId: null,
              notificationTitle: null,
              notificationBody: null,
            },
          ]
        : [],
      pagination: paging(owns ? 1 : 0, 1),
    });
  });
  render(<AdminGiftGrants />, { wrapper });
  const gift = screen.getByLabelText(/اختر الهدية المراد منحها/);
  const recipient = screen.getByLabelText(/المستخدم المستلم/);
  await within(gift).findByRole("option", { name: "الصفحة التالية" });
  fireEvent.change(gift, { target: { value: "next-page" } });
  fireEvent.change(recipient, { target: { value: "next-page" } });
  await within(gift).findByRole("option", { name: /هدية في الصفحة التالية/ });
  await within(recipient).findByRole("option", {
    name: /قارئ في الصفحة التالية/,
  });
  fireEvent.change(gift, { target: { value: laterDesign.id } });
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "تأكيد ومنح الهدية" }),
    ).toBeEnabled(),
  );
  fireEvent.change(recipient, { target: { value: laterReader.id } });
  expect(await screen.findByText(/يمتلك هدية/)).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "تأكيد ومنح الهدية" }),
  ).toBeDisabled();
});

it.each(["active", "revoked"] as const)(
  "settles a lost individual response with a %s exact receipt before granting another reader",
  async (status) => {
    const { wrapper, client } = adminHarness();
    const other = { ...reader, id: nextOperation, name: "قارئ ثان" };
    const writes: { grantId?: string; userId: string }[] = [];
    const reconciled: unknown[] = [];
    const postedGrant = (id: string, recipient: typeof reader) => ({
      id,
      giftId: frame.id,
      giftName: frame.name,
      giftType: frame.type,
      userId: recipient.id,
      userName: recipient.name,
      userEmail: recipient.email,
      grantedByUserId: admin.user.id,
      grantedByName: admin.user.fullName,
      reason: "هدية تقديرية",
      grantedAt: frame.createdAt,
      revokedAt:
        recipient === reader && status === "revoked" ? frame.createdAt : null,
      revokedByUserId: null,
      notificationTitle: null,
      notificationBody: null,
    });
    mockAdminTransport((config) => {
      if (config.url === "/admin/gifts/designs")
        return wire(config, giftPage([frame]));
      if (config.url === "/admin/users")
        return wire(config, {
          items: [reader, other],
          pagination: paging(2, 100),
          counts: { active: 2, suspended: 0, hasGifts: writes.length },
        });
      if (config.url === `/admin/users/${other.id}`)
        return wire(config, { ...readerDetail, ...other });
      if (config.url === "/admin/gifts/grants" && config.method === "post") {
        const body = JSON.parse(
          String(config.data),
        ) as (typeof writes)[number] & { reconcileOnly?: true };
        if (body.reconcileOnly) {
          reconciled.push(body);
          return wire(
            config,
            postedGrant(writes[0]?.grantId ?? firstOperation, reader),
          );
        }
        writes.push(body);
        if (body.userId === reader.id)
          throw new AxiosError("Acknowledgement lost", "ERR_NETWORK", config);
        return wire(config, postedGrant(body.grantId ?? nextOperation, other));
      }
      const query = config.params as {
        grantId?: string;
        userId?: string;
        status?: string;
        limit?: number;
      };
      const items = writes
        .filter(
          ({ grantId, userId }) =>
            (query.grantId === undefined || grantId === query.grantId) &&
            (query.userId === undefined || userId === query.userId),
        )
        .map(({ grantId, userId }) =>
          postedGrant(
            grantId ?? firstOperation,
            userId === reader.id ? reader : other,
          ),
        )
        .filter(
          (grant) => query.status !== "active" || grant.revokedAt === null,
        );
      return wire(config, {
        items,
        pagination: paging(items.length, query.limit),
      });
    });
    render(<AdminGiftGrants />, { wrapper });
    const send = screen.getByRole("button", { name: "تأكيد ومنح الهدية" });
    await waitFor(() => expect(send).toBeEnabled());
    fireEvent.click(send);
    await screen.findByText("تعذر تأكيد المنح");
    await act(() => client.invalidateQueries({ queryKey: ["admin-live"] }));
    if (status === "active") await screen.findByText(/يمتلك هدية/);
    fireEvent.change(screen.getByLabelText(/المستخدم المستلم/), {
      target: { value: other.id },
    });
    await waitFor(() => expect(send).toBeEnabled());
    fireEvent.click(send);
    await screen.findByText("تم تأكيد المنح");
    expect(writes.map(({ userId }) => userId)).toEqual([reader.id, other.id]);
    expect(writes[0]?.grantId).toBeDefined();
    expect(writes[0]?.grantId).not.toBe(writes[1]?.grantId);
    expect(reconciled).toEqual([
      {
        grantId: writes[0]?.grantId,
        giftId: frame.id,
        userId: reader.id,
        reconcileOnly: true,
      },
    ]);
  },
);

it("keeps a lost bulk confirmation through an unavailable receipt then allows cancellation after definitive rejection", async () => {
  const { wrapper } = adminHarness();
  const replacement = { ...frame, id: nextOperation, name: "هدية بديلة مؤهلة" };
  const submitted: unknown[] = [];
  let unavailable = true;
  mockAdminTransport((config) => {
    if (config.url === "/admin/gifts/designs")
      return wire(config, giftPage([frame, replacement]));
    if (config.url === "/admin/users")
      return wire(config, {
        items: [reader],
        pagination: paging(1, 100),
        counts: { active: 1, suspended: 0, hasGifts: 0 },
      });
    if (config.url === `/admin/gifts/designs/${replacement.id}`)
      return wire(config, replacement);
    if (config.url?.endsWith("/bulk/preview")) {
      const { giftId } = JSON.parse(String(config.data)) as { giftId: string };
      return wire(config, {
        confirmation: {
          giftId,
          token: giftId === frame.id ? "furyTokenOne" : "furyTokenTwo",
        },
        operationId: giftId === frame.id ? firstOperation : nextOperation,
        totalUsers: 1,
        excludedCount: 0,
        alreadyOwnedCount: 0,
        eligibleCount: 1,
      });
    }
    if (config.url?.endsWith("/bulk/confirm")) {
      submitted.push(JSON.parse(String(config.data)));
      if (submitted.length === 1)
        throw new AxiosError("Request lost", "ERR_NETWORK", config);
      if (submitted.length === 2)
        throw rejected(config, 409, "GIFT_INELIGIBLE");
      return wire(config, {
        state: "completed",
        operationId: nextOperation,
        eligibleCount: 1,
        grantedCount: 1,
        skippedCount: 0,
        alreadyOwnedCount: 0,
      });
    }
    if (config.url?.endsWith(firstOperation))
      throw rejected(
        config,
        unavailable ? 503 : 404,
        unavailable ? "SERVICE_UNAVAILABLE" : "NOT_FOUND",
      );
    return wire(config, { items: [], pagination: paging(0, 1) });
  });
  render(<AdminGiftGrants />, { wrapper });
  await screen.findByRole("option", { name: new RegExp(frame.name) });
  fireEvent.click(await screen.findByRole("button", { name: "منح جماعي عام" }));
  const start = () =>
    screen.findByRole("button", { name: /بدء المنح الجماعي \(1 مستخدم\)/ });
  await waitFor(async () => expect(await start()).toBeEnabled());
  fireEvent.click(await start());
  const dialog = within(screen.getByRole("dialog"));
  const confirm = dialog.getByRole("button", { name: "تأكيد المنح للجميع" });
  const cancel = dialog.getByRole("button", { name: "إلغاء" });
  fireEvent.click(confirm);
  await dialog.findByText(/تعذر تأكيد النتيجة/);
  fireEvent.click(confirm);
  await waitFor(() => expect(confirm).toBeEnabled());
  expect(submitted).toHaveLength(1);
  unavailable = false;
  fireEvent.click(confirm);
  await waitFor(() => {
    expect(submitted).toHaveLength(2);
  });
  await waitFor(() => expect(cancel).toBeEnabled());
  fireEvent.click(cancel);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/اختر الهدية/), {
    target: { value: replacement.id },
  });
  await waitFor(async () => expect(await start()).toBeEnabled());
  fireEvent.click(await start());
  fireEvent.click(
    within(screen.getByRole("dialog")).getByRole("button", {
      name: "تأكيد المنح للجميع",
    }),
  );
  await screen.findByText("اكتمل المنح الجماعي");
  expect(submitted).toHaveLength(3);
  expect(submitted[1]).toEqual(submitted[0]);
  expect(submitted[2]).toMatchObject({ giftId: replacement.id });
});
