import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import {
  AxiosError,
  AxiosHeaders,
  type InternalAxiosRequestConfig,
} from "axios";
import {
  adminReportContextSchema,
  dismissReportInputSchema,
  listAdminReportsInputSchema,
  resolveReportsInputSchema,
  startReviewInputSchema,
  type AuthUserData,
  type ResolveReportsInput,
} from "@fury/contracts";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ProtectedRoute } from "@/components/auth/protected-route";
import { AUTH_SESSION_QUERY_KEY } from "@/features/auth/hooks/auth.hooks";
import { rotateAuthGeneration } from "@/features/auth/hooks/auth.session-generation";
import {
  apiClient,
  clearAccessToken,
  setAccessToken,
} from "@/services/api/api-client";
import { AdminDataProvider } from "../../context/admin-context";
import { AdminLayout } from "../AdminLayout/AdminLayout";
import { AdminReports } from "./AdminReports";

const route = vi.hoisted(() => ({ commentId: "" }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/reports",
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () =>
    route.commentId
      ? new URLSearchParams({ commentId: route.commentId })
      : new URLSearchParams(),
}));

const timestamp = "2026-11-25T04:00:00.000Z";
const commentId = "1c8ba2e4-b85e-44f0-9d98-f11e65ffa7dc";
const reportIds = [
  "1c8ba2e4-b85e-44f0-9d98-f11e65ffa7dd",
  "1c8ba2e4-b85e-44f0-9d98-f11e65ffa7de",
  "1c8ba2e4-b85e-44f0-9d98-f11e65ffa7df",
] as const;
const work = { id: commentId, slug: "sample-work", title: "Sample Work" };
const author = { id: commentId, name: "Reader" };
const account: AuthUserData = {
  user: {
    id: commentId,
    fullName: "Moderator",
    email: "moderator@example.test",
    role: "ADMIN",
    status: "ACTIVE",
    emailVerifiedAt: timestamp,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
};
const currentBody = "<strong>Current comment</strong>";
const frozenBody = "<em>Report-time comment</em>";
const previousAdapter = apiClient.defaults.adapter;

function renderReports(reload = false, guard = false) {
  if (!reload) rotateAuthGeneration();
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  client.setQueryData(AUTH_SESSION_QUERY_KEY, account);
  const view = render(
    <QueryClientProvider client={client}>
      {guard ? (
        <ProtectedRoute allowedRoles={["ADMIN"]}>
          <AdminReports />
        </ProtectedRoute>
      ) : (
        <AdminReports />
      )}
    </QueryClientProvider>,
  );
  return Object.assign(client, {
    unmount: view.unmount,
    navigate: (commentId: string) => {
      route.commentId = commentId;
      view.rerender(
        <QueryClientProvider client={client}>
          <AdminReports />
        </QueryClientProvider>,
      );
    },
  });
}

function summary(index: number, ids: readonly string[] = reportIds) {
  const id = ids[index];
  if (id === undefined) throw new Error("Expected a fixture report");
  return {
    id,
    commentId,
    work,
    chapter: null,
    reporter: { id, name: `Reporter ${String(index + 1)}` },
    author,
    createdAt: timestamp,
    reason: "abuse",
    snippet: frozenBody,
    status: "open",
    version: 1,
  };
}
function reportContext(
  index: number,
  ids: readonly string[],
  commentVersion: number,
) {
  return adminReportContextSchema.parse({
    comment: {
      id: commentId,
      work,
      chapter: null,
      author,
      body: currentBody,
      visibility: "visible",
      version: commentVersion,
      createdAt: timestamp,
      updatedAt: timestamp,
      likeCount: 0,
      reportCount: 3,
    },
    report: {
      ...summary(index, ids),
      description: "A private report",
      reportedBody: frozenBody,
      reportedCommentVersion: 1,
      outcome: null,
      closedBy: null,
      closedAt: null,
      resolutionNote: null,
    },
  });
}
const response = (config: InternalAxiosRequestConfig, data: unknown) => ({
  config,
  status: 200,
  statusText: "OK",
  headers: new AxiosHeaders(),
  data: {
    success: true,
    statusCode: 200,
    message: "OK",
    data,
    requestId: "moderation-test",
    timestamp,
    path: config.url ?? "",
  },
});
function fixture(ids: readonly string[] = reportIds) {
  const dispositions = new Map<string, ResolveReportsInput["outcome"]>();
  const closedAttempts = new Set<string>();
  let receiptUnavailable = false;
  let staleRetry = false;
  let failQueue = false;
  let commentVersion = 2;
  let detailFailed = false;
  let conflictingDetail = false;
  let missingParentCount = false;
  let loseResolution = false;
  let unconfirmedReceipt = false;
  let beforeResolution: Promise<undefined> | undefined;
  let beforeReadback: Promise<undefined> | undefined;
  const receiptKeys: string[] = [];
  const commands: ResolveReportsInput[] = [];
  const adapter = vi.fn((config: InternalAxiosRequestConfig) => {
    if (config.url?.endsWith("/closure")) {
      const commandId = config.url.split("/").at(-2);
      if (commandId === undefined) throw new Error("Expected a command key");
      receiptKeys.push(commandId);
      return Promise.resolve(beforeReadback).then(() => {
        closedAttempts.add(commandId);
        return response(config, {
          state: "closed",
          commandId,
          operation: "resolveReports",
        });
      });
    }
    if (config.url?.endsWith("/resolutions")) {
      const command = resolveReportsInputSchema.parse(
        JSON.parse(String(config.data)),
      );
      commands.push(command);
      if (staleRetry && commands.length === 2) {
        return Promise.reject(
          new AxiosError("Stale", "ERR_BAD_REQUEST", config, undefined, {
            ...response(config, null),
            status: 409,
            data: {
              success: false,
              statusCode: 409,
              code: "COMMUNITY_STALE",
              message: "Stale decision",
              requestId: "moderation-test",
              timestamp,
              path: config.url,
            },
          }),
        );
      }
      const losesResponse = loseResolution;
      loseResolution = false;
      return Promise.resolve(beforeResolution).then(() => {
        if (losesResponse)
          throw new AxiosError("Reply lost", "ERR_NETWORK", config);
        command.reviewed.forEach(({ reportId }) =>
          dispositions.set(reportId, command.outcome),
        );
        return response(config, {
          operation: "resolveReports",
          commandId: command.commandId,
          commentId,
          reportId:
            command.reviewed.length === 1
              ? command.reviewed[0]?.reportId
              : null,
          version: command.reviewed.length === 1 ? 2 : null,
        });
      });
    }
    if (config.method === "get") {
      if (config.url?.includes("/me/commands/")) {
        const key = config.url.split("/").at(-1);
        if (key === undefined) throw new Error("Expected a command key");
        receiptKeys.push(key);
        if (receiptUnavailable)
          return Promise.reject(
            new AxiosError("Receipt unavailable", "ERR_NETWORK"),
          );
        if (closedAttempts.has(key))
          return Promise.resolve(
            response(config, {
              state: "closed",
              commandId: key,
              operation: "resolveReports",
            }),
          );
        if (staleRetry || unconfirmedReceipt)
          return Promise.resolve(
            response(config, { state: "unconfirmed", commandId: key }),
          );
        return Promise.resolve(beforeReadback).then(() =>
          response(config, {
            state: "committed",
            ack: {
              operation: "resolveReports",
              commandId: key,
              commentId,
              reportId: ids[0],
              version: 2,
            },
          }),
        );
      }
      if (detailFailed)
        return Promise.reject(
          new AxiosError("Unavailable", "ERR_NETWORK", config),
        );
      const context = reportContext(
        ids.findIndex((id) => config.url?.endsWith(id)),
        ids,
        commentVersion,
      );
      const outcome = dispositions.get(context.report.id);
      return Promise.resolve(
        response(
          config,
          outcome !== undefined
            ? {
                ...context,
                report: {
                  ...context.report,
                  status: "resolved",
                  version: 2,
                  outcome,
                  closedBy: author,
                  closedAt: timestamp,
                },
              }
            : conflictingDetail
              ? {
                  ...context,
                  report: {
                    ...context.report,
                    author: context.report.reporter,
                  },
                }
              : missingParentCount
                ? {
                    ...context,
                    comment: { ...context.comment, reportCount: 0 },
                  }
                : context,
        ),
      );
    }
    const filter = listAdminReportsInputSchema.parse(
      JSON.parse(String(config.data)),
    );
    if (failQueue && filter.commentId === undefined)
      return Promise.reject(new AxiosError("Queue unavailable", "ERR_NETWORK"));
    const allItems = ids
      .map((_, index) => summary(index, ids))
      .map((item) =>
        dispositions.has(item.id)
          ? { ...item, status: "resolved", version: 2 }
          : item,
      );
    const items = allItems.filter(
      (item) => filter.status === undefined || filter.status === item.status,
    );
    const totalPages = Math.ceil(items.length / 8);
    return Promise.resolve(
      response(config, {
        items: items.slice((filter.page - 1) * 8, filter.page * 8),
        pagination: {
          page: filter.page,
          limit: 8,
          total: items.length,
          totalPages,
          hasNextPage: filter.page < totalPages,
          hasPreviousPage: filter.page > 1,
        },
        totals: {
          open: ids.length - dispositions.size,
          underReview: 0,
          resolved: dispositions.size,
          dismissed: 0,
        },
      }),
    );
  });
  apiClient.defaults.adapter = adapter;
  return {
    adapter,
    commands,
    receiptKeys,
    loseNextResolution: () => {
      loseResolution = true;
    },
    delayResolution: (until: Promise<undefined>) => {
      beforeResolution = until;
    },
    returnUnconfirmedReceipt: () => {
      unconfirmedReceipt = true;
    },
    delayReadback: (until: Promise<undefined>) => {
      beforeReadback = until;
    },
    setDetailFailed: (failed: boolean) => {
      detailFailed = failed;
    },
    setConflictingDetail: (conflicting: boolean) => {
      conflictingDetail = conflicting;
    },
    setMissingParentCount: (missing: boolean) => {
      missingParentCount = missing;
    },
    staleNextRetry: () => {
      staleRetry = true;
      loseResolution = true;
    },
    setReceiptUnavailable: (unavailable: boolean) => {
      receiptUnavailable = unavailable;
    },
    setQueueUnavailable: (unavailable: boolean) => {
      failQueue = unavailable;
    },
    closeExternally: (reportId: string) => {
      dispositions.set(reportId, "no_violation");
    },
    updateComment: () => {
      commentVersion += 1;
    },
  };
}

afterEach(() => {
  clearAccessToken();
  route.commentId = "";
  if (previousAdapter !== undefined)
    apiClient.defaults.adapter = previousAdapter;
});

describe("live report investigation", () => {
  it.each(["totals", "active pair"] as const)(
    "withholds a contradictory report queue and badge for %s until retry",
    async (contradiction) => {
      let inconsistent = true;
      apiClient.defaults.adapter = (config) => {
        const second = summary(1);
        const repeatedPair = inconsistent && contradiction === "active pair";
        const invalidTotals = inconsistent && contradiction === "totals";
        const items = repeatedPair
          ? [summary(0), { ...second, reporter: summary(0).reporter }]
          : [summary(0)];
        return Promise.resolve(
          response(config, {
            items,
            pagination: {
              page: 1,
              limit: 8,
              total: items.length,
              totalPages: 1,
              hasNextPage: false,
              hasPreviousPage: false,
            },
            totals: {
              open: invalidTotals ? 0 : items.length,
              underReview: 0,
              resolved: invalidTotals ? 1 : 0,
              dismissed: 0,
            },
          }),
        );
      };
      rotateAuthGeneration();
      const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      });
      client.setQueryData(AUTH_SESSION_QUERY_KEY, account);
      render(
        <QueryClientProvider client={client}>
          <AdminDataProvider>
            <AdminLayout>
              <AdminReports />
            </AdminLayout>
          </AdminDataProvider>
        </QueryClientProvider>,
      );
      expect(
        await screen.findByText("تعذّر تحميل البلاغات. أعد المحاولة."),
      ).toBeVisible();
      expect(screen.getByLabelText("عدد البلاغات غير متاح")).toHaveTextContent(
        "—",
      );
      expect(screen.queryByText("Reporter 1")).toBeNull();
      inconsistent = false;
      fireEvent.click(screen.getByRole("button", { name: "إعادة المحاولة" }));
      expect(await screen.findByText("Reporter 1")).toBeVisible();
      expect(screen.getByRole("link", { name: /^البلاغات/ })).toHaveTextContent(
        (1).toLocaleString("ar-EG"),
      );
    },
  );

  it("keeps the displayed hide outcome locked through a delayed send and identical retry", async () => {
    const f = fixture();
    const release = Promise.withResolvers<undefined>();
    f.delayResolution(release.promise);
    f.loseNextResolution();
    f.returnUnconfirmedReceipt();
    renderReports();
    const opener = (
      await screen.findAllByTitle("فحص المحتوى وتفاصيل البلاغ")
    )[0];
    if (opener === undefined) throw new Error("Missing primary report.");
    fireEvent.click(opener);
    const dialog = within(await screen.findByRole("dialog"));
    const outcome = await dialog.findByRole("combobox");
    fireEvent.click(dialog.getByRole("button", { name: "تنفيذ المعالجة" }));
    await waitFor(() => {
      expect(f.commands).toHaveLength(1);
    });
    expect(outcome).toBeDisabled();
    fireEvent.change(outcome, { target: { value: "no_violation" } });
    expect(outcome).toHaveValue("comment_hidden");
    release.resolve(undefined);
    const readback = dialog.getByRole("button", {
      name: "تحقّق من حالة الإجراء",
    });
    await waitFor(() =>
      expect(readback).toHaveAttribute("aria-disabled", "false"),
    );
    fireEvent.click(readback);
    fireEvent.click(
      await dialog.findByRole("button", { name: "أعد محاولة الإجراء" }),
    );
    await dialog.findByText("حُفظ قرار المراجعة.");
    expect(f.commands).toHaveLength(2);
    expect(f.commands[1]).toEqual(f.commands[0]);
    expect(f.commands[1]).toMatchObject({
      outcome: "comment_hidden",
      reviewed: [{ reportId: reportIds[0], version: 1 }],
    });
  });

  it("recovers a delayed closure after reopening the report and permits a fresh outcome", async () => {
    const f = fixture();
    const release = Promise.withResolvers<undefined>();
    f.loseNextResolution();
    f.delayReadback(release.promise);
    renderReports();
    const opener = (
      await screen.findAllByTitle("فحص المحتوى وتفاصيل البلاغ")
    )[0];
    if (opener === undefined) throw new Error("Missing primary report.");
    fireEvent.click(opener);
    let dialog = within(await screen.findByRole("dialog"));
    const originalOutcome = await dialog.findByRole("combobox");
    fireEvent.change(originalOutcome, { target: { value: "duplicate" } });
    fireEvent.click(
      await dialog.findByRole("button", { name: "تنفيذ المعالجة" }),
    );
    await dialog.findByText(/تعذّر تأكيد الإجراء/);
    expect(originalOutcome).toBeDisabled();
    expect(originalOutcome).toHaveValue("duplicate");
    fireEvent.click(
      dialog.getByRole("button", { name: "أغلق المحاولة السابقة" }),
    );
    await waitFor(() => {
      expect(f.receiptKeys).toHaveLength(1);
    });
    fireEvent.click(dialog.getByRole("button", { name: "إغلاق النافذة" }));
    fireEvent.click(opener);
    dialog = within(await screen.findByRole("dialog"));
    await dialog.findByText(/نص التعليق وقت البلاغ/);
    act(() => {
      release.resolve(undefined);
    });
    const readback = await dialog.findByRole("button", {
      name: "تحقّق من حالة الإجراء",
    });
    expect(dialog.queryByRole("combobox")).toBeNull();
    expect(dialog.queryByRole("button", { name: "تنفيذ المعالجة" })).toBeNull();
    await waitFor(() =>
      expect(readback).toHaveAttribute("aria-disabled", "false"),
    );
    fireEvent.click(readback);
    await dialog.findByText(/أُغلقت المحاولة دون تنفيذ/);
    expect(f.receiptKeys).toEqual([
      f.commands[0]?.commandId,
      f.commands[0]?.commandId,
    ]);
    const outcome = await dialog.findByRole("combobox");
    expect(outcome).toBeEnabled();
    fireEvent.change(outcome, { target: { value: "no_violation" } });
    fireEvent.click(dialog.getByRole("button", { name: "تنفيذ المعالجة" }));
    await dialog.findByText("حُفظ قرار المراجعة.");
    expect(f.commands).toHaveLength(2);
    expect(f.commands[1]?.commandId).not.toBe(f.commands[0]?.commandId);
    expect(f.commands[1]?.outcome).toBe("no_violation");
  });

  it("recovers a non-hide decision after reload without presenting a guessed outcome", async () => {
    const f = fixture();
    f.loseNextResolution();
    f.returnUnconfirmedReceipt();
    const open = async () => {
      const [opener] = await screen.findAllByTitle(
        "فحص المحتوى وتفاصيل البلاغ",
      );
      if (opener === undefined) throw new Error("Expected a report");
      fireEvent.click(opener);
      return within(await screen.findByRole("dialog"));
    };
    const first = renderReports();
    let dialog = await open();
    fireEvent.change(await dialog.findByRole("combobox"), {
      target: { value: "duplicate" },
    });
    fireEvent.click(dialog.getByRole("button", { name: "تنفيذ المعالجة" }));
    await dialog.findByText(/تعذّر تأكيد الإجراء/);
    first.unmount();
    renderReports(true);
    dialog = await open();
    await dialog.findByText(frozenBody);
    expect(dialog.queryByRole("combobox")).toBeNull();
    fireEvent.click(
      dialog.getByRole("button", { name: "تحقّق من حالة الإجراء" }),
    );
    await waitFor(() => {
      expect(f.receiptKeys).toEqual([f.commands[0]?.commandId]);
    });
    expect(f.commands).toHaveLength(1);
    expect(
      dialog.queryByRole("button", { name: "أعد محاولة الإجراء" }),
    ).toBeNull();
    expect(
      dialog.getByRole("button", { name: "أغلق المحاولة السابقة" }),
    ).toBeVisible();
  });

  it.each(["attribution", "filing count"] as const)(
    "withholds contradictory %s and gates decisions until the detail retry succeeds",
    async (contradiction) => {
      const f = fixture();
      const setMalformed =
        contradiction === "attribution"
          ? f.setConflictingDetail
          : f.setMissingParentCount;
      setMalformed(true);
      renderReports();
      const [opener] = await screen.findAllByTitle(
        "فحص المحتوى وتفاصيل البلاغ",
      );
      if (opener === undefined) throw new Error("Expected a report");
      fireEvent.click(opener);
      const dialog = within(await screen.findByRole("dialog"));
      expect(await dialog.findByRole("status")).toHaveTextContent(
        "تعذّر تنفيذ الإجراء. حدّث البيانات ثم أعد المحاولة.",
      );
      expect(dialog.queryByText(frozenBody)).toBeNull();
      expect(
        dialog.queryByRole("button", { name: "تنفيذ المعالجة" }),
      ).toBeNull();
      setMalformed(false);
      fireEvent.click(dialog.getByRole("button", { name: "إعادة المحاولة" }));
      expect(await dialog.findByText(frozenBody)).toBeVisible();
      expect(dialog.getByText(currentBody)).toBeVisible();
      expect(f.commands).toHaveLength(0);
    },
  );

  it("labels a persisted UUID-backed reporter as a registered member", async () => {
    fixture();
    renderReports();
    const name = await screen.findByText("Reporter 1");
    const row = name.closest("tr");
    if (row === null) throw new Error("Expected a report row");
    expect(within(row).getByText("عضو مسجل")).toBeInTheDocument();
  });

  it("offers a way out of a malformed comment filter without resending it", async () => {
    const { adapter } = fixture();
    route.commentId = "malformed";
    const client = renderReports();
    expect(
      await screen.findByText("راجع عامل التصفية ثم أعد عرض النتائج."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "عرض جميع البلاغات" }),
    ).toHaveAttribute("href", "/admin/reports");
    expect(screen.queryByRole("button", { name: "إعادة المحاولة" })).toBeNull();
    expect(adapter).not.toHaveBeenCalled();
    client.navigate("");
    expect(await screen.findByText("Reporter 1")).toBeInTheDocument();
    expect(JSON.parse(String(adapter.mock.calls[0]?.[0].data))).toEqual({
      page: 1,
    });
  });

  it("associates invalid search feedback with its field and clears local filters in context", async () => {
    const { adapter } = fixture();
    route.commentId = commentId;
    renderReports();
    await screen.findByText("Reporter 1");
    const search = screen.getByRole("textbox", { name: "بحث في البلاغات" });
    fireEvent.change(search, { target: { value: "invalid\u0000search" } });
    const status = await screen.findByText(
      "راجع عامل التصفية ثم أعد عرض النتائج.",
    );
    expect(search).toHaveAttribute("aria-invalid", "true");
    expect(search).toHaveAccessibleDescription(status.textContent);
    expect(adapter).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "إعادة الضبط" }));
    expect(await screen.findByText("Reporter 1")).toBeInTheDocument();
    expect(search).toHaveValue("");
    expect(
      screen.getByRole("link", { name: "عرض جميع البلاغات" }),
    ).toBeInTheDocument();
    expect(JSON.parse(String(adapter.mock.calls[0]?.[0].data))).toEqual({
      page: 1,
      commentId,
    });
    expect(screen.queryByRole("button", { name: "إعادة الضبط" })).toBeNull();
  });

  it.each([
    ["readback", false],
    ["readback", true],
    ["closure", false],
  ] as const)(
    "settles sibling %s without losing its note (focus moved: %s)",
    async (method, moved) => {
      const { commands, receiptKeys, loseNextResolution, delayReadback } =
        fixture();
      const release = Promise.withResolvers<undefined>();
      delayReadback(release.promise);
      loseNextResolution();
      renderReports();
      const openers = await screen.findAllByTitle("فحص المحتوى وتفاصيل البلاغ");
      const first = openers[0];
      const next = openers[1];
      if (first === undefined || next === undefined)
        throw new Error("Expected two reports");
      fireEvent.click(first);
      let dialog = within(await screen.findByRole("dialog"));
      fireEvent.click(
        await dialog.findByRole("button", { name: "تنفيذ المعالجة" }),
      );
      await dialog.findByText(
        "تعذّر تأكيد الإجراء. تحقّق من حالته قبل المحاولة مجددًا.",
      );
      fireEvent.click(dialog.getByRole("button", { name: "إغلاق النافذة" }));
      fireEvent.click(next);
      dialog = within(await screen.findByRole("dialog"));
      const note = await dialog.findByRole("textbox", {
        name: "ملاحظات المشرف (سجل داخلي):",
      });
      fireEvent.change(note, { target: { value: "Independent sibling note" } });
      expect(
        dialog.getByRole("button", { name: "تنفيذ المعالجة" }),
      ).toBeDisabled();
      const readback = dialog.getByRole("button", {
        name:
          method === "readback"
            ? "تحقّق من حالة الإجراء"
            : "أغلق المحاولة السابقة",
      });
      readback.focus();
      fireEvent.click(readback);
      await waitFor(() => {
        expect(receiptKeys).toEqual([commands[0]?.commandId]);
      });
      if (moved) note.focus();
      await act(async () => {
        release.resolve(undefined);
        await release.promise;
      });
      const outcome = await dialog.findByText(
        method === "readback"
          ? "حُفظ قرار المراجعة."
          : /أُغلقت المحاولة دون تنفيذ/,
      );
      expect(moved ? note : outcome).toHaveFocus();
      expect(receiptKeys).toEqual([commands[0]?.commandId]);
      expect(commands).toHaveLength(1);
      expect(note).toHaveValue("Independent sibling note");
      expect(
        dialog.getByRole("button", { name: "تنفيذ المعالجة" }),
      ).toBeEnabled();
    },
  );

  it.each([
    ["close", false],
    ["read", false],
    ["read", true],
  ] as const)(
    "settles the primary report via %s and honors focus movement: %s",
    async (action, moved) => {
      const {
        commands,
        receiptKeys,
        loseNextResolution,
        delayReadback,
        updateComment,
      } = fixture();
      const release = Promise.withResolvers<undefined>();
      delayReadback(release.promise);
      loseNextResolution();
      const view = renderReports();
      const [opener] = await screen.findAllByTitle(
        "فحص المحتوى وتفاصيل البلاغ",
      );
      if (opener === undefined) throw new Error("Expected a primary report");
      fireEvent.click(opener);
      const dialog = within(await screen.findByRole("dialog"));
      const note = await dialog.findByRole("textbox", {
        name: "ملاحظات المشرف (سجل داخلي):",
      });
      fireEvent.change(note, {
        target: { value: "Keep this primary moderator note" },
      });
      const resolve = dialog.getByRole("button", { name: "تنفيذ المعالجة" });
      fireEvent.click(resolve);
      await dialog.findByText(/تعذّر تأكيد الإجراء/);
      if (action === "close") {
        updateComment();
        await act(() =>
          view.refetchQueries({ queryKey: ["community", "admin", "detail"] }),
        );
        await dialog.findByText(/تغيّر التعليق أو البلاغ/);
      }
      const recovery = dialog.getByRole("button", {
        name:
          action === "close"
            ? "أغلق المحاولة السابقة"
            : "تحقّق من حالة الإجراء",
      });
      const exit = dialog.getByRole("button", { name: "إغلاق النافذة" });
      recovery.focus();
      fireEvent.click(recovery);
      await waitFor(() => {
        expect(receiptKeys).toEqual([commands[0]?.commandId]);
      });
      if (moved) exit.focus();
      await act(async () => {
        release.resolve(undefined);
        await release.promise;
      });
      const status = await dialog.findByText(
        action === "close"
          ? /أُغلقت المحاولة دون تنفيذ.*راجع أحدث نسخة/
          : "حُفظ قرار المراجعة.",
      );
      expect(moved ? exit : status).toHaveFocus();
      expect(commands).toHaveLength(1);
      if (action === "close") {
        expect(note).toHaveValue("Keep this primary moderator note");
        expect(resolve).toBeDisabled();
        expect(
          dialog.getByRole("button", { name: "راجعت أحدث نسخة" }),
        ).toBeEnabled();
      }
    },
  );

  it("recovers only the selected moderation attempt after reloading the queue", async () => {
    const { adapter } = fixture();
    const commands = new Map<string, string>();
    const closures: string[] = [];
    apiClient.defaults.adapter = (request) =>
      Promise.resolve().then(() => {
        const path = request.url ?? "";
        if (path.endsWith("/dismissal")) {
          const { commandId } = JSON.parse(String(request.data)) as {
            commandId: string;
          };
          commands.set(path.split("/").at(-2) ?? "", commandId);
          throw new AxiosError("Reply lost", "ERR_NETWORK", request);
        }
        if (path.endsWith("/closure")) {
          const commandId = path.split("/").at(-2) ?? "";
          closures.push(commandId);
          return response(request, {
            state: "closed",
            commandId,
            operation: "dismissReport",
          });
        }
        return adapter(request);
      });
    const first = renderReports();
    const openers = await screen.findAllByTitle("فحص المحتوى وتفاصيل البلاغ");
    for (const index of [0, 1]) {
      const opener = openers[index];
      if (!opener) throw new Error("Expected a report");
      fireEvent.click(opener);
      const dialog = within(await screen.findByRole("dialog"));
      fireEvent.click(
        await dialog.findByRole("button", { name: "رفض البلاغ" }),
      );
      await dialog.findByText(/تعذّر تأكيد الإجراء/);
      fireEvent.click(dialog.getByRole("button", { name: "إغلاق النافذة" }));
    }
    first.unmount();
    renderReports(true);
    const firstGroup = await screen.findByRole("group", {
      name: new RegExp(reportIds[0]),
    });
    const secondGroup = await screen.findByRole("group", {
      name: new RegExp(reportIds[1]),
    });
    const close = within(secondGroup).getByRole("button", {
      name: "أغلق المحاولة السابقة",
    });
    close.focus();
    fireEvent.click(close);
    expect(await screen.findByText(/أُغلقت المحاولة دون تنفيذ/)).toHaveFocus();
    expect(firstGroup).toBeVisible();
    expect(closures).toEqual([commands.get(reportIds[1])]);
    expect(commands.size).toBe(2);
  });

  it.each(["network", "inconsistent response"] as const)(
    "shows a failed %s refresh instead of the previously confirmed empty result",
    async (mode) => {
      let failing = false;
      const transport = vi.fn((config: InternalAxiosRequestConfig) =>
        Promise.resolve().then(() => {
          if (failing && mode === "network")
            throw new AxiosError("Unavailable", "ERR_NETWORK", config);
          return response(config, {
            items: [],
            pagination: {
              page: 1,
              limit: 8,
              total: failing ? 1 : 0,
              totalPages: failing ? 1 : 0,
              hasNextPage: false,
              hasPreviousPage: false,
            },
            totals: { open: 0, underReview: 0, resolved: 0, dismissed: 0 },
          });
        }),
      );
      apiClient.defaults.adapter = transport;
      const client = renderReports();
      const empty = "لا توجد بلاغات في هذه القائمة بعد.";
      expect(await screen.findByText(empty)).toBeInTheDocument();
      failing = true;
      await act(async () => {
        await client.refetchQueries({
          queryKey: ["community", "admin", "queue"],
        });
      });
      const retry = await screen.findByRole("button", {
        name: "إعادة المحاولة",
      });
      expect(screen.queryByText(empty)).toBeNull();
      failing = false;
      fireEvent.click(retry);
      expect(await screen.findByText(empty)).toBeInTheDocument();
      expect(
        transport.mock.calls.every(([config]) =>
          config.url?.endsWith("/reports/search"),
        ),
      ).toBe(true);
    },
  );

  it("restores a reviewed moderation selection after a transient session error and retires it after denial", async () => {
    const ids = [
      ...reportIds,
      ...Array.from({ length: 9 - reportIds.length }, () =>
        crypto.randomUUID(),
      ),
    ];
    const { adapter, commands, updateComment } = fixture(ids);
    const phrase = "Private report search for recovery";
    let accountStatus = 200;
    setAccessToken("test-moderator-session");
    apiClient.defaults.adapter = (config) => {
      if (config.url !== "/users/me") return adapter(config);
      if (accountStatus !== 200)
        return Promise.reject(
          new AxiosError(
            "Session read failed",
            "ERR_BAD_RESPONSE",
            config,
            undefined,
            {
              ...response(config, undefined),
              status: accountStatus,
              data: {
                success: false,
                statusCode: accountStatus,
                code:
                  accountStatus === 403 ? "FORBIDDEN" : "SERVICE_UNAVAILABLE",
                requestId: "account-read",
                message: "Session read failed",
                timestamp,
                path: "/users/me",
              },
            },
          ),
        );
      return Promise.resolve(response(config, account));
    };
    const client = renderReports(false, true);
    const open = async () => {
      const [first] = await screen.findAllByTitle("فحص المحتوى وتفاصيل البلاغ");
      if (!first) throw new Error("Expected a persisted report");
      fireEvent.click(first);
      return within(await screen.findByRole("dialog"));
    };
    const search = () =>
      screen.getByRole("textbox", { name: "بحث في البلاغات" });
    const filter = (name: string) => screen.getByRole("combobox", { name });
    await screen.findByText("Reporter 1");
    fireEvent.change(search(), { target: { value: phrase } });
    fireEvent.change(filter("تصفية حسب الحالة"), { target: { value: "open" } });
    fireEvent.change(filter("تصفية حسب السبب"), { target: { value: "abuse" } });
    fireEvent.click(
      await screen.findByRole("button", { name: "الصفحة التالية" }),
    );
    expect(
      await screen.findByText("Reporter 9", { selector: "span" }),
    ).toBeVisible();
    const dialog = await open();
    fireEvent.click(
      await dialog.findByRole("checkbox", { name: "معالجة بلاغات راجعتها" }),
    );
    fireEvent.click(
      await dialog.findByRole("button", {
        name: new RegExp(`فحص بلاغ Reporter 1 ${reportIds[0]}`),
      }),
    );
    fireEvent.click(
      await dialog.findByRole("button", { name: "إضافة البلاغ إلى القرار" }),
    );
    fireEvent.change(dialog.getByRole("textbox", { name: /ملاحظات المشرف/ }), {
      target: { value: "Unsent group note" },
    });
    const interrupt = async (status: 403 | 503) => {
      accountStatus = status;
      await act(() =>
        client.refetchQueries({ queryKey: AUTH_SESSION_QUERY_KEY }),
      );
      expect(await screen.findByRole("alert")).toBeVisible();
      expect(screen.queryByRole("dialog")).toBeNull();
      accountStatus = 200;
    };
    await interrupt(503);
    updateComment();
    fireEvent.click(screen.getByRole("button", { name: "إعادة المحاولة" }));
    const restored = within(await screen.findByRole("dialog"));
    expect(
      await restored.findByRole("textbox", { name: /ملاحظات المشرف/ }),
    ).toHaveValue("Unsent group note");
    expect(
      restored.getByRole("checkbox", { name: "معالجة بلاغات راجعتها" }),
    ).toBeChecked();
    expect(
      restored.getByRole("group", { name: /البلاغات المحددة للمراجعة/ }),
    ).toHaveTextContent(reportIds[0]);
    expect(
      restored.getByRole("button", { name: /تأكيد معالجة/ }),
    ).toBeDisabled();

    expect(search()).toHaveValue(phrase);
    expect(filter("تصفية حسب الحالة")).toHaveValue("open");
    expect(filter("تصفية حسب السبب")).toHaveValue("abuse");
    expect(
      await screen.findByText("Reporter 9", { selector: "span" }),
    ).toBeVisible();
    expect(
      adapter.mock.calls.some(
        ([request]) =>
          request.url === "/community/admin/reports/search" &&
          String(request.data).includes(phrase) &&
          listAdminReportsInputSchema.parse(JSON.parse(String(request.data)))
            .page === 2,
      ),
    ).toBe(true);
    expect(
      JSON.stringify(
        client
          .getQueryCache()
          .getAll()
          .map(({ queryKey }) => queryKey),
      ),
    ).not.toContain(phrase);
    expect(JSON.stringify(localStorage)).not.toContain(phrase);
    expect(JSON.stringify(sessionStorage)).not.toContain(phrase);
    expect(window.location.href).not.toContain(encodeURIComponent(phrase));

    // JSDOM exposes history without window.navigation. Both calls happen while
    // the guard is showing its retry surface.
    await interrupt(503);
    const originalUrl = window.location.href;
    window.history.pushState(null, "", `?commentId=${commentId}`);
    window.history.replaceState(null, "", originalUrl);
    fireEvent.click(screen.getByRole("button", { name: "إعادة المحاولة" }));
    expect(await screen.findByText("Reporter 1")).toBeVisible();
    expect(search()).toHaveValue("");
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.change(search(), { target: { value: phrase } });
    await interrupt(403);
    fireEvent.click(screen.getByRole("button", { name: "إعادة المحاولة" }));
    const fresh = await open();
    expect(search()).toHaveValue("");
    expect(
      await fresh.findByRole("textbox", { name: /ملاحظات المشرف/ }),
    ).toHaveValue("");
    expect(
      fresh.getByRole("checkbox", { name: "معالجة بلاغات راجعتها" }),
    ).not.toBeChecked();
    expect(commands).toEqual([]);
  });

  it("keeps an open decision note through a failed detail refresh and gates confirmation until retry", async () => {
    const { commands, setDetailFailed } = fixture();
    const client = renderReports();
    const buttons = await screen.findAllByTitle("فحص المحتوى وتفاصيل البلاغ");
    const first = buttons[0];
    if (first === undefined) throw new Error("Expected a report");
    fireEvent.click(first);
    const dialog = within(await screen.findByRole("dialog"));
    const note = await dialog.findByRole("textbox");
    fireEvent.change(note, { target: { value: "Retained moderation note" } });
    setDetailFailed(true);
    await act(async () => {
      await client.refetchQueries({
        queryKey: ["community", "admin", "detail"],
      });
    });
    const retry = await dialog.findByRole("button", { name: "إعادة المحاولة" });
    const confirm = dialog.getByRole("button", { name: "تنفيذ المعالجة" });
    expect(note).toHaveValue("Retained moderation note");
    expect(confirm).toBeDisabled();
    fireEvent.click(confirm);
    setDetailFailed(false);
    fireEvent.click(retry);
    await waitFor(() => expect(confirm).toBeEnabled());
    expect(note).toHaveValue("Retained moderation note");
    expect(commands).toEqual([]);
  });

  it("retires the old report and draft when the mounted queue changes comment context", async () => {
    const { commands, adapter } = fixture();
    const resumed = Promise.withResolvers<undefined>();
    const started = Promise.withResolvers<undefined>();
    let hold = false;
    apiClient.defaults.adapter = async (request) => {
      if (
        hold &&
        request.method === "get" &&
        request.url?.endsWith(reportIds[0])
      ) {
        started.resolve(undefined);
        await resumed.promise;
      }
      return adapter(request);
    };
    route.commentId = commentId;
    const client = renderReports();
    const buttons = await screen.findAllByTitle("فحص المحتوى وتفاصيل البلاغ");
    const [first, next] = buttons;
    if (first === undefined || next === undefined)
      throw new Error("Expected two report results");
    fireEvent.click(first);
    const old = within(await screen.findByRole("dialog"));
    fireEvent.change(await old.findByRole("textbox"), {
      target: { value: "Earlier decision note" },
    });
    hold = true;
    const pendingA = client.refetchQueries({
      queryKey: ["community", "admin", "detail"],
    });
    await started.promise;
    client.navigate(reportIds[2]);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    await waitFor(() => {
      expect(
        adapter.mock.calls.some(
          ([request]) =>
            request.url?.endsWith("/reports/search") &&
            String(request.data).includes(reportIds[2]),
        ),
      ).toBe(true);
    });
    client.navigate("");
    const reopened = await screen.findAllByTitle("فحص المحتوى وتفاصيل البلاغ");
    const second = reopened[1];
    if (second === undefined) throw new Error("Expected the second report");
    fireEvent.click(second);
    const current = within(await screen.findByRole("dialog"));
    expect(await current.findByRole("textbox")).toHaveValue("");
    await act(async () => {
      resumed.resolve(undefined);
      await pendingA;
    });
    expect(current.getByText("Reporter 2")).toBeInTheDocument();
    expect(current.queryByText("Reporter 1")).toBeNull();
    expect(current.getByRole("checkbox")).not.toBeChecked();
    expect(commands).toEqual([]);
  });

  it("retires private filters after a server denial and recovers through the queue retry", async () => {
    const phrase = "Private search phrase from the first moderator";
    let denied = false;
    const transport = vi.fn((config: InternalAxiosRequestConfig) => {
      if (denied)
        return Promise.reject(
          new AxiosError("Forbidden", "ERR_BAD_REQUEST", config, undefined, {
            ...response(config, undefined),
            status: 403,
            data: {
              success: false,
              statusCode: 403,
              code: "FORBIDDEN",
              message: "Forbidden",
              requestId: "request",
              timestamp,
              path: config.url ?? "",
            },
          }),
        );
      return Promise.resolve(
        response(config, {
          items: [summary(0)],
          pagination: {
            page: 1,
            limit: 8,
            total: 1,
            totalPages: 1,
            hasNextPage: false,
            hasPreviousPage: false,
          },
          totals: { open: 1, underReview: 0, resolved: 0, dismissed: 0 },
        }),
      );
    });
    apiClient.defaults.adapter = transport;
    const client = renderReports();
    const search = () =>
      screen.getByRole("textbox", { name: "بحث في البلاغات" });
    await waitFor(() => expect(search()).toBeEnabled());
    fireEvent.change(search(), { target: { value: phrase } });
    await waitFor(() => {
      expect(
        transport.mock.calls.some(([request]) =>
          String(request.data).includes(phrase),
        ),
      ).toBe(true);
    });
    denied = true;
    await act(async () => {
      await client.refetchQueries({
        queryKey: ["community", "admin", "queue"],
      });
    });
    await waitFor(() => {
      expect(search()).toHaveValue("");
      expect(search()).toBeDisabled();
    });
    const calls = transport.mock.calls.length;
    denied = false;
    fireEvent.click(
      await screen.findByRole("button", { name: "إعادة المحاولة" }),
    );
    await waitFor(() => {
      expect(transport.mock.calls.length).toBeGreaterThan(calls);
      expect(search()).toBeEnabled();
    });
    expect(search()).toHaveValue("");
    expect(
      transport.mock.calls
        .slice(calls)
        .every(([request]) => !String(request.data).includes(phrase)),
    ).toBe(true);
    expect(
      transport.mock.calls.every(([request]) => !request.url?.includes(phrase)),
    ).toBe(true);
    expect(
      JSON.stringify(
        client
          .getQueryCache()
          .getAll()
          .map(({ queryKey }) => queryKey),
      ),
    ).not.toContain(phrase);
  });
  it.each([
    ["نقل إلى قيد المراجعة", "/review", "startReview", false],
    ["رفض البلاغ", "/dismissal", "dismissReport", true],
    ["تنفيذ المعالجة", "/resolutions", "resolveReports", false],
  ] as const)(
    "keeps keyboard focus inside the dialog while %s is pending",
    async (label, suffix, operation, rejected) => {
      const { adapter } = fixture();
      const request = Promise.withResolvers<undefined>();
      let decisions = 0;
      apiClient.defaults.adapter = async (config) => {
        if (config.method !== "post" || !config.url?.endsWith(suffix))
          return adapter(config);
        decisions++;
        await request.promise;
        if (rejected) throw new AxiosError("No reply", "ERR_NETWORK", config);
        const inputSchema = {
          startReview: startReviewInputSchema,
          dismissReport: dismissReportInputSchema,
          resolveReports: resolveReportsInputSchema,
        }[operation];
        const input = inputSchema.parse(JSON.parse(String(config.data)));
        return response(config, {
          commandId: input.commandId,
          operation,
          commentId,
          reportId: reportIds[0],
          version: 2,
        });
      };
      renderReports();
      const [opener] = await screen.findAllByTitle(
        "فحص المحتوى وتفاصيل البلاغ",
      );
      if (opener === undefined) throw new Error("Expected a report");
      opener.focus();
      fireEvent.click(opener);
      const dialog = within(await screen.findByRole("dialog"));
      const submit = await dialog.findByRole("button", { name: label });
      const close = dialog.getByRole("button", { name: "إغلاق النافذة" });
      const footer = dialog.getByRole("button", { name: "إغلاق" });
      submit.focus();
      fireEvent.click(submit);
      await waitFor(() => {
        expect(decisions).toBe(1);
      });
      expect(close).toHaveFocus();
      if (rejected) footer.focus();
      act(() => {
        request.resolve(undefined);
      });
      if (rejected) {
        expect(
          await dialog.findByRole("button", { name: "تحقّق من حالة الإجراء" }),
        ).toBeVisible();
        expect(footer).toHaveFocus();
      } else {
        expect(await dialog.findByText("حُفظ قرار المراجعة.")).toHaveFocus();
      }
      fireEvent.keyDown(document.activeElement ?? close, { key: "Escape" });
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(opener).toHaveFocus();
      expect(decisions).toBe(1);
    },
  );

  it("compares stored and current text and starts in single-report mode", async () => {
    const { commands, adapter } = fixture();
    renderReports();
    const first = await screen.findAllByTitle("فحص المحتوى وتفاصيل البلاغ");
    if (first[0] === undefined)
      throw new Error("Expected an investigation control");
    first[0].focus();
    fireEvent.click(first[0]);
    const dialog = await screen.findByRole("dialog", { name: "تفاصيل البلاغ" });
    expect(await within(dialog).findByText(frozenBody)).toBeInTheDocument();
    expect(
      within(dialog).getByText(currentBody).querySelector("strong"),
    ).toBeNull();
    expect(
      within(dialog).getByRole("checkbox", { name: "معالجة بلاغات راجعتها" }),
    ).not.toBeChecked();
    fireEvent.click(
      within(dialog).getByRole("button", { name: "تنفيذ المعالجة" }),
    );
    expect(
      await within(dialog).findByText("حُفظ قرار المراجعة."),
    ).toBeInTheDocument();
    expect(commands).toMatchObject([
      {
        outcome: "comment_hidden",
        expectedCommentVersion: 2,
        reviewed: [{ reportId: reportIds[0], version: 1 }],
      },
    ]);
    expect(
      adapter.mock.calls.some(
        ([request]) => request.url?.endsWith("/visibility") === true,
      ),
    ).toBe(false);
    fireEvent.click(
      within(dialog).getByRole("button", { name: "إغلاق النافذة" }),
    );
    expect(first[0]).toHaveFocus();
  });

  it("requires explicit inspection and sends only the two reviewed reports despite a third row", async () => {
    const { commands } = fixture();
    renderReports();
    const buttons = await screen.findAllByTitle("فحص المحتوى وتفاصيل البلاغ");
    if (buttons[0] === undefined)
      throw new Error("Expected an investigation control");
    fireEvent.click(buttons[0]);
    const dialog = await screen.findByRole("dialog", { name: "تفاصيل البلاغ" });
    fireEvent.click(
      await within(dialog).findByRole("checkbox", {
        name: "معالجة بلاغات راجعتها",
      }),
    );
    fireEvent.click(
      within(dialog).getByRole("button", { name: /تأكيد معالجة/ }),
    );
    expect(
      await within(dialog).findByText(
        "اختر من بلاغ واحد إلى ١٠٠ بلاغ راجعتها، ثم أكّد القرار.",
      ),
    ).toBeInTheDocument();
    expect(commands).toHaveLength(0);
    for (const [index, id] of reportIds.slice(0, 2).entries()) {
      fireEvent.click(
        await within(dialog).findByRole("button", {
          name: `فحص بلاغ Reporter ${String(index + 1)} ${id}`,
        }),
      );
      fireEvent.click(
        await within(dialog).findByRole("button", {
          name: "إضافة البلاغ إلى القرار",
        }),
      );
    }
    expect(
      within(dialog).getByRole("button", {
        name: `فحص بلاغ Reporter 3 ${reportIds[2]}`,
      }),
    ).toBeInTheDocument();
    fireEvent.click(
      within(dialog).getByRole("button", { name: /تأكيد معالجة/ }),
    );
    expect(
      await within(dialog).findByText("حُفظ قرار المراجعة."),
    ).toBeInTheDocument();
    expect(commands[0]?.reviewed).toEqual([
      { reportId: reportIds[0], version: 1 },
      { reportId: reportIds[1], version: 1 },
    ]);
  });
  it("recovers the last filtered page after resolving its only report", async () => {
    const ids = Array.from({ length: 9 }, () => crypto.randomUUID());
    const { commands, setQueueUnavailable } = fixture(ids);
    const client = renderReports();
    const status = await screen.findByRole("combobox", {
      name: "تصفية حسب الحالة",
    });
    fireEvent.change(status, { target: { value: "open" } });
    fireEvent.click(
      await screen.findByRole("button", { name: "الصفحة التالية" }),
    );
    fireEvent.click(await screen.findByTitle("فحص المحتوى وتفاصيل البلاغ"));
    const dialog = within(
      await screen.findByRole("dialog", { name: "تفاصيل البلاغ" }),
    );
    fireEvent.click(
      await dialog.findByRole("button", { name: "تنفيذ المعالجة" }),
    );
    expect(await dialog.findByText("حُفظ قرار المراجعة.")).toBeVisible();
    expect(
      await screen.findAllByTitle("فحص المحتوى وتفاصيل البلاغ"),
    ).toHaveLength(8);
    expect(status).toHaveValue("open");
    expect(commands.map((command) => command.reviewed[0]?.reportId)).toEqual([
      ids[8],
    ]);
    fireEvent.click(dialog.getByRole("button", { name: "إغلاق النافذة" }));
    setQueueUnavailable(true);
    await act(() =>
      client.invalidateQueries({ queryKey: ["community", "admin", "queue"] }),
    );
    expect(
      await screen.findByRole("button", { name: "إعادة المحاولة" }),
    ).toBeVisible();
    expect(screen.queryByText("لا توجد بلاغات تطابق البحث")).toBeNull();
    setQueueUnavailable(false);
    fireEvent.change(status, { target: { value: "dismissed" } });
    expect(await screen.findByText("لا توجد بلاغات تطابق البحث")).toBeVisible();
    expect(commands).toHaveLength(1);
  });

  it("clears a stale retried group and preserves the note after a competing disposition", async () => {
    const { commands, staleNextRetry, setReceiptUnavailable, closeExternally } =
      fixture();
    staleNextRetry();
    renderReports();
    const [opener] = await screen.findAllByTitle("فحص المحتوى وتفاصيل البلاغ");
    if (opener === undefined) throw new Error("Expected a report");
    fireEvent.click(opener);
    const dialog = within(
      await screen.findByRole("dialog", { name: "تفاصيل البلاغ" }),
    );
    fireEvent.click(
      await dialog.findByRole("checkbox", { name: "معالجة بلاغات راجعتها" }),
    );
    const review = async (index: 0 | 1) => {
      fireEvent.click(
        await dialog.findByRole("button", {
          name: `فحص بلاغ Reporter ${String(index + 1)} ${reportIds[index]}`,
        }),
      );
      fireEvent.click(
        await dialog.findByRole("button", { name: "إضافة البلاغ إلى القرار" }),
      );
    };
    await review(0);
    await review(1);
    const note = dialog.getByRole("textbox", { name: /ملاحظات المشرف/ });
    fireEvent.change(note, { target: { value: "Retain this reviewed note" } });
    const confirm = () => dialog.getByRole("button", { name: /تأكيد معالجة/ });
    fireEvent.click(confirm());
    const read = await dialog.findByRole("button", {
      name: "تحقّق من حالة الإجراء",
    });
    setReceiptUnavailable(true);
    fireEvent.click(read);
    expect(
      await dialog.findByText("تعذّر التحقق من حالة الإجراء. أعد المحاولة."),
    ).toBeVisible();
    expect(
      dialog.getAllByRole("button", { name: "إزالة من القرار" }),
    ).toHaveLength(2);
    setReceiptUnavailable(false);
    fireEvent.click(read);
    const retry = await dialog.findByRole("button", {
      name: "أعد محاولة الإجراء",
    });
    closeExternally(reportIds[1]);
    retry.focus();
    fireEvent.click(retry);
    await waitFor(() => {
      expect(
        dialog.queryAllByRole("button", { name: "إزالة من القرار" }),
      ).toHaveLength(0);
    });
    expect(note).toHaveValue("Retain this reviewed note");
    expect(confirm()).toBeDisabled();
    fireEvent.click(confirm());
    expect(commands).toHaveLength(2);
    expect(commands[1]).toEqual(commands[0]);
    fireEvent.click(
      dialog.getByRole("button", { name: "أغلق المحاولة السابقة" }),
    );
    await dialog.findByText(/أُغلقت المحاولة دون تنفيذ/);
    expect(note).toHaveValue("Retain this reviewed note");
    await review(0);
    fireEvent.click(confirm());
    await dialog.findByText("حُفظ قرار المراجعة.");
    expect(commands).toHaveLength(3);
    expect(commands[2]?.commandId).not.toBe(commands[0]?.commandId);
    expect(commands[2]?.reviewed.map(({ reportId }) => reportId)).toEqual([
      reportIds[0],
    ]);
  });

  it("requires deliberate review of the updated comment and keeps a single-report note for correction", async () => {
    const { adapter, commands, updateComment } = fixture();
    const client = renderReports();
    const [open] = await screen.findAllByTitle("فحص المحتوى وتفاصيل البلاغ");
    if (open === undefined) throw new Error("Expected a report");
    fireEvent.click(open);
    const dialogNode = await screen.findByRole("dialog", {
      name: "تفاصيل البلاغ",
    });
    const dialog = within(dialogNode);
    const note = await dialog.findByRole("textbox", { name: /ملاحظات المشرف/ });
    const confirm = dialog.getByRole("button", { name: "تنفيذ المعالجة" });
    const oversized = "س".repeat(1001);
    fireEvent.change(note, { target: { value: oversized } });
    fireEvent.click(confirm);
    const correction = await dialog.findByText(
      "اختصر ملاحظة المشرف إلى ١٠٠٠ حرف أو أقل.",
    );
    expect(note).toHaveValue(oversized);
    expect(note).toHaveFocus();
    expect(note).toHaveAttribute("aria-describedby", correction.id);
    expect(
      adapter.mock.calls.some(([request]) =>
        request.url?.endsWith("/resolutions"),
      ),
    ).toBe(false);
    fireEvent.change(note, { target: { value: "Retained note" } });
    updateComment();
    await act(async () => {
      await client.refetchQueries({
        queryKey: ["community", "admin", "detail"],
      });
    });
    expect(
      await dialog.findByText(/نص التعليق الحالي — النسخة 3/),
    ).toBeInTheDocument();
    expect(confirm).toBeDisabled();
    fireEvent.click(confirm);
    expect(commands).toEqual([]);
    expect(note).toHaveValue("Retained note");
    fireEvent.click(dialog.getByRole("button", { name: "راجعت أحدث نسخة" }));
    fireEvent.click(confirm);
    expect(await dialog.findByText("حُفظ قرار المراجعة.")).toBeInTheDocument();
    expect(commands).toMatchObject([
      {
        expectedCommentVersion: 3,
        reviewed: [{ reportId: reportIds[0], version: 1 }],
        note: "Retained note",
      },
    ]);
  });

  it("blocks confirmation at the attempted 101st selection until a moderator reduces it", async () => {
    const ids = Array.from(
      { length: 101 },
      (_, index) =>
        `1c8ba2e4-b85e-44f0-9d98-${String(index + 1).padStart(12, "0")}`,
    );
    const { commands } = fixture(ids);
    renderReports();
    const [open] = await screen.findAllByTitle("فحص المحتوى وتفاصيل البلاغ");
    if (open === undefined) throw new Error("Expected a report");
    fireEvent.click(open);
    const dialogNode = await screen.findByRole("dialog", {
      name: "تفاصيل البلاغ",
    });
    const dialog = within(dialogNode);
    fireEvent.click(
      await dialog.findByRole("checkbox", { name: "معالجة بلاغات راجعتها" }),
    );
    const note = dialog.getByRole("textbox", { name: /ملاحظات المشرف/ });
    fireEvent.change(note, { target: { value: "Retained group note" } });
    // Keep the repeated lookups bounded to the paged candidates and inspected
    // record. The selected list grows to 100 rows and is asserted below.
    const addInspected = () =>
      waitFor(
        () => {
          const button = dialogNode.querySelector(
            'section[aria-label="البلاغ قيد الفحص"] button',
          );
          if (button?.textContent.trim() !== "إضافة البلاغ إلى القرار")
            throw new Error("Waiting for the inspected report");
          return button;
        },
        { interval: 5 },
      );
    for (const [index, id] of ids.entries()) {
      if (index > 0 && index % 8 === 0) {
        const next = dialogNode.querySelector(
          'button[aria-label="الصفحة التالية"]',
        );
        if (next === null) throw new Error("Expected the next related page");
        fireEvent.click(next);
      }
      const label = `فحص بلاغ Reporter ${String(index + 1)} ${id}`;
      const candidate = await waitFor(
        () => {
          const button = dialogNode.querySelector(
            `button[aria-label="${label}"]`,
          );
          if (button === null)
            throw new Error("Waiting for the related report");
          return button;
        },
        { interval: 5 },
      );
      fireEvent.click(candidate);
      fireEvent.click(await addInspected());
    }
    const confirm = dialog.getByRole("button", { name: /تأكيد معالجة/ });
    fireEvent.click(confirm);
    const correction = dialog.getByText(
      "اختر من بلاغ واحد إلى ١٠٠ بلاغ راجعتها، ثم أكّد القرار.",
    );
    expect(
      dialog.getByRole("group", { name: /البلاغات المحددة للمراجعة/ }),
    ).toHaveFocus();
    expect(correction).toBeInTheDocument();
    expect(note).toHaveValue("Retained group note");
    expect(commands).toEqual([]);
    const [remove] = dialog.getAllByRole("button", { name: "إزالة من القرار" });
    if (remove === undefined) throw new Error("Expected a selected report");
    fireEvent.click(remove);
    fireEvent.click(await addInspected());
    fireEvent.click(confirm);
    expect(await dialog.findByText("حُفظ قرار المراجعة.")).toBeInTheDocument();
    expect(commands).toMatchObject([
      {
        note: "Retained group note",
        reviewed: ids.slice(1).map((reportId) => ({ reportId, version: 1 })),
      },
    ]);
  });
});
