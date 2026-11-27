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
  adminCommentSchema,
  listAdminCommentsInputSchema,
  listFilterChoicesInputSchema,
  setVisibilityInputSchema,
  type AuthUserData,
} from "@fury/contracts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ProtectedRoute } from "@/components/auth/protected-route";
import { AUTH_SESSION_QUERY_KEY } from "@/features/auth/hooks/auth.hooks";
import { rotateAuthGeneration } from "@/features/auth/hooks/auth.session-generation";
import {
  apiClient,
  clearAccessToken,
  setAccessToken,
} from "@/services/api/api-client";
import { AdminComments } from "./AdminComments";

const route = vi.hoisted(() => ({ commentId: "" }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/comments",
  useRouter: () => ({ replace: vi.fn() }),
  useSearchParams: () =>
    new URLSearchParams({
      ...(route.commentId === "" ? {} : { commentId: route.commentId }),
    }),
}));

const timestamp = "2026-11-25T04:00:00.000Z";
const id = "1c8ba2e4-b85e-44f0-9d98-f11e65ffa7dc";
const chapterId = "1c8ba2e4-b85e-44f0-9d98-f11e65ffa7dd";
const account: AuthUserData = {
  user: {
    id,
    fullName: "Moderator",
    email: "moderator@example.test",
    role: "ADMIN",
    status: "ACTIVE",
    emailVerifiedAt: timestamp,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
};
const work = { id, slug: "sample-work", title: "Sample Work" };
const chapter = { id: chapterId, number: 2, title: "Sample Chapter" };
const comment = adminCommentSchema.parse({
  id,
  work,
  chapter,
  body: "Persisted comment",
  author: { id, name: "Reader" },
  createdAt: timestamp,
  updatedAt: timestamp,
  visibility: "visible",
  version: 1,
  likeCount: 0,
  reportCount: 0,
});
const previousAdapter = apiClient.defaults.adapter;

function renderComments(reload = false, guard = false) {
  if (!reload) rotateAuthGeneration();
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  client.setQueryData(AUTH_SESSION_QUERY_KEY, account);
  const view = render(
    <QueryClientProvider client={client}>
      {guard ? (
        <ProtectedRoute allowedRoles={["ADMIN"]}>
          <AdminComments />
        </ProtectedRoute>
      ) : (
        <AdminComments />
      )}
    </QueryClientProvider>,
  );
  return Object.assign(client, {
    unmount: view.unmount,
    navigate: (commentId: string) => {
      route.commentId = commentId;
      view.rerender(
        <QueryClientProvider client={client}>
          <AdminComments />
        </QueryClientProvider>,
      );
    },
  });
}

const page = <T,>(items: T[], current = 1) => ({
  items,
  pagination: {
    page: current,
    limit: 8,
    total: items.length,
    totalPages: items.length ? 1 : 0,
    hasNextPage: false,
    hasPreviousPage: current > 1,
  },
});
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
const jsonBody = (config: InternalAxiosRequestConfig): unknown =>
  JSON.parse(String(config.data));

beforeEach(() => {
  route.commentId = "";
});
afterEach(() => {
  clearAccessToken();
  if (previousAdapter !== undefined)
    apiClient.defaults.adapter = previousAdapter;
  sessionStorage.clear();
});

describe("live admin comments", () => {
  it("reports a Work choices connection failure and retries that choice read once", async () => {
    let reads = 0;
    apiClient.defaults.adapter = async (config) => {
      if (config.url?.endsWith("/choices/search")) {
        if (++reads === 1)
          throw new AxiosError("Offline", "ERR_NETWORK", config);
        return response(
          config,
          page([{ id, label: "Sample Work — sample-work" }]),
        );
      }
      return Promise.resolve(
        response(config, {
          ...page([comment]),
          totals: {
            total: 1,
            visible: 1,
            hidden: 0,
            authorDeleted: 0,
            reported: 0,
          },
        }),
      );
    };
    renderComments();
    expect(await screen.findByText(comment.body)).toBeVisible();
    expect(
      await screen.findByText("تعذّر تحميل خيارات التصفية. أعد المحاولة."),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "إعادة المحاولة" }));
    expect(
      await screen.findByRole("option", { name: "Sample Work — sample-work" }),
    ).toBeVisible();
    expect(reads).toBe(2);
  });

  it("keeps the selected Work identifiable across choice pages and retries only the throttled Chapter read", async () => {
    const firstLabel = "Sample Work — sample-work";
    const secondLabel = "Sample Work — second-work";
    const secondWork = { id: chapterId, label: secondLabel };
    const lastWorkId = crypto.randomUUID();

    const rest = Array.from({ length: 6 }, (_, index) => ({
      id: crypto.randomUUID(),
      label: `Additional Work ${String(index)}`,
    }));
    const IDs: (string | undefined)[] = [];
    const choiceReads: string[] = [];
    apiClient.defaults.adapter = async (config) => {
      if (config.url?.endsWith("/choices/search")) {
        const filter = listFilterChoicesInputSchema.parse(jsonBody(config));
        choiceReads.push(filter.kind);
        if (filter.kind === "work") {
          const rows =
            filter.page === 1
              ? [{ id, label: firstLabel }, secondWork, ...rest]
              : [{ id: lastWorkId, label: "Last Work page" }];
          const choicePage = page(rows, filter.page);
          return response(config, {
            ...choicePage,
            pagination: {
              ...choicePage.pagination,
              total: 9,
              totalPages: 2,
              hasNextPage: filter.page === 1,
            },
          });
        }
        if (choiceReads.filter((kind) => kind === "chapter").length === 1)
          throw new AxiosError(
            "Limited",
            "ERR_BAD_REQUEST",
            config,
            undefined,
            {
              ...response(config, undefined),
              status: 429,
              headers: new AxiosHeaders({ "retry-after": "23" }),
              data: {
                success: false,
                statusCode: 429,
                code: "RATE_LIMIT_EXCEEDED",
                message: "Limited",
                requestId: "moderation-test",
                timestamp,
                path: config.url,
              },
            },
          );
        return response(
          config,
          page(
            filter.workId === id
              ? [{ id: chapterId, label: "الفصل 2 — Sample Chapter" }]
              : [],
          ),
        );
      }
      const { workId } = listAdminCommentsInputSchema.parse(jsonBody(config));
      IDs.push(workId);
      const rows = workId === secondWork.id ? [] : [comment];
      return Promise.resolve(
        response(config, {
          ...page(rows),
          totals: {
            total: 1,
            visible: 1,
            hidden: 0,
            authorDeleted: 0,
            reported: 0,
          },
        }),
      );
    };
    renderComments();
    await screen.findByRole("option", { name: firstLabel });
    const workSelect = screen.getByRole("combobox", {
      name: "تصفية حسب العمل",
    });
    fireEvent.change(workSelect, { target: { value: id } });
    expect(
      await screen.findByText(
        `تمهّل ${(23).toLocaleString("ar")} ثانية ثم أعد المحاولة.`,
      ),
    ).toBeVisible();
    const workReads = choiceReads.filter((kind) => kind === "work").length;
    fireEvent.click(screen.getByRole("button", { name: "إعادة المحاولة" }));
    await screen.findByRole("option", { name: "الفصل 2 — Sample Chapter" });
    expect(choiceReads.filter((kind) => kind === "work")).toHaveLength(
      workReads,
    );
    expect(choiceReads.filter((kind) => kind === "chapter")).toHaveLength(2);
    fireEvent.click(
      screen.getByRole("button", { name: "خيارات الأعمال التالية" }),
    );
    await screen.findByRole("option", { name: "Last Work page" });
    expect(
      screen.getByRole("option", { name: firstLabel, selected: true }),
    ).toBeVisible();
    fireEvent.click(
      screen.getByRole("button", { name: "خيارات الأعمال السابقة" }),
    );
    await screen.findByRole("option", { name: secondLabel });
    fireEvent.change(workSelect, { target: { value: secondWork.id } });
    expect(await screen.findByText("لا توجد تعليقات مطابقة")).toBeVisible();
    expect(IDs.at(-1)).toBe(secondWork.id);
    expect(
      screen.queryByRole("option", { name: "الفصل 2 — Sample Chapter" }),
    ).toBeNull();
  });

  it("moves focus into the detail hide form, back on cancel and to confirmation after saving", async () => {
    let hidden = false;
    const releaseHide = Promise.withResolvers<undefined>();
    apiClient.defaults.adapter = async (config) => {
      if (
        config.url?.endsWith("/choices/search") ||
        config.url?.endsWith("/history")
      )
        return response(config, page([]));
      if (config.url?.endsWith("/reports/search"))
        return response(config, {
          ...page([]),
          totals: { open: 0, underReview: 0, resolved: 0, dismissed: 0 },
        });
      if (config.method === "put") {
        const { commandId } = setVisibilityInputSchema.parse(jsonBody(config));
        await releaseHide.promise;
        hidden = true;
        return response(config, {
          operation: "setVisibility",
          commandId,
          commentId: id,
          reportId: null,
          version: 2,
        });
      }
      const current = hidden
        ? { ...comment, visibility: "hidden", version: 2 }
        : comment;
      if (config.method === "get")
        return response(config, {
          comment: current,
          hiddenReason: hidden ? "Reason" : null,
        });
      return Promise.resolve(
        response(config, {
          ...page([current]),
          totals: {
            total: 1,
            visible: hidden ? 0 : 1,
            hidden: hidden ? 1 : 0,
            authorDeleted: 0,
            reported: 0,
          },
        }),
      );
    };
    renderComments();
    const queueOpener = await screen.findByTitle("عرض التفاصيل");
    queueOpener.focus();
    fireEvent.click(queueOpener);
    const dialog = within(await screen.findByRole("dialog"));
    const hide = await dialog.findByRole("button", { name: "إخفاء التعليق" });
    hide.focus();
    fireEvent.click(hide);
    const reason = dialog.getByRole("textbox", { name: "سبب الإخفاء" });
    expect(reason).toHaveFocus();
    const cancel = dialog.getByRole("button", { name: "إلغاء" });
    cancel.focus();
    fireEvent.click(cancel);
    const reopened = dialog.getByRole("button", { name: "إخفاء التعليق" });
    expect(reopened).toHaveFocus();
    fireEvent.click(reopened);
    const confirm = dialog.getByRole("button", { name: "تأكيد الإخفاء" });
    confirm.focus();
    fireEvent.click(confirm);
    expect(dialog.getByRole("textbox", { name: "سبب الإخفاء" })).toHaveFocus();
    act(() => {
      releaseHide.resolve(undefined);
    });
    const saved = await dialog.findByText("حُفظ قرار المراجعة.");
    expect(saved).toHaveFocus();
    fireEvent.keyDown(saved, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(queueOpener).toHaveFocus();
  });

  it.each(["restore", "cancel pending hide"] as const)(
    "preserves keyboard ownership in the existing detail dialog during %s",
    async (flow) => {
      let hidden = flow === "restore";
      let version = 1;
      const release = Promise.withResolvers<undefined>();
      const submitted = Promise.withResolvers<undefined>();
      const write = vi.fn();
      apiClient.defaults.adapter = async (config) => {
        if (
          config.url?.endsWith("/choices/search") ||
          config.url?.endsWith("/history")
        )
          return response(config, page([]));
        if (config.url?.endsWith("/reports/search"))
          return response(config, {
            ...page([]),
            totals: { open: 0, underReview: 0, resolved: 0, dismissed: 0 },
          });
        if (config.method === "put") {
          const input = setVisibilityInputSchema.parse(jsonBody(config));
          write(input.visibility);
          submitted.resolve(undefined);
          await release.promise;
          hidden = input.visibility === "hidden";
          version += 1;
          return response(config, {
            operation: "setVisibility",
            commandId: input.commandId,
            commentId: id,
            reportId: null,
            version,
          });
        }
        const current = {
          ...comment,
          version,
          visibility: hidden ? "hidden" : "visible",
        };
        if (config.method === "get")
          return response(config, {
            comment: current,
            hiddenReason: hidden ? "Reason" : null,
          });
        return response(config, {
          ...page([current]),
          totals: {
            total: 1,
            visible: hidden ? 0 : 1,
            hidden: hidden ? 1 : 0,
            authorDeleted: 0,
            reported: 0,
          },
        });
      };
      renderComments();
      const opener = await screen.findByTitle("عرض التفاصيل");
      opener.focus();
      fireEvent.click(opener);
      const dialogNode = await screen.findByRole("dialog");
      const dialog = within(dialogNode);
      if (flow === "restore") {
        const restore = await dialog.findByRole("button", {
          name: "استعادة التعليق",
        });
        restore.focus();
        fireEvent.click(restore);
      } else {
        fireEvent.click(
          await dialog.findByRole("button", { name: "إخفاء التعليق" }),
        );
        const confirm = dialog.getByRole("button", { name: "تأكيد الإخفاء" });
        confirm.focus();
        fireEvent.click(confirm);
        await submitted.promise;
        const cancel = dialog.getByRole("button", { name: "إلغاء" });
        cancel.focus();
        fireEvent.click(cancel);
      }
      await submitted.promise;
      expect(dialogNode.contains(document.activeElement)).toBe(true);
      act(() => {
        release.resolve(undefined);
      });
      const result = await dialog.findByText("حُفظ قرار المراجعة.");
      expect(result).toHaveFocus();
      fireEvent.keyDown(result, { key: "Escape" });
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(opener).toHaveFocus();
      expect(write).toHaveBeenCalledExactlyOnceWith(
        flow === "restore" ? "visible" : "hidden",
      );
    },
  );

  it("retires quick-hide when the mounted comments route opens another record", async () => {
    const requested = Promise.withResolvers<undefined>();
    const queued = Promise.withResolvers<undefined>();
    const writes = vi.fn();
    apiClient.defaults.adapter = async (config) => {
      if (config.method === "put") writes();
      if (config.url?.endsWith("/choices/search"))
        return response(config, page([]));
      if (config.url?.endsWith("/comments/search"))
        return response(config, {
          ...page([comment]),
          totals: {
            total: 1,
            visible: 1,
            hidden: 0,
            authorDeleted: 0,
            reported: 0,
          },
        });
      if (config.url?.endsWith(`/comments/${id}`)) {
        requested.resolve(undefined);
        await queued.promise;
        return response(config, { comment, hiddenReason: null });
      }
      if (config.url?.endsWith(`/comments/${chapterId}`))
        return response(config, {
          comment: {
            ...comment,
            id: chapterId,
            body: "Current deep-linked comment",
          },
          hiddenReason: null,
        });
      return response(config, page([]));
    };
    const client = renderComments();
    fireEvent.click(await screen.findByTitle("إخفاء التعليق عن القراء"));
    await requested.promise;
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByRole("textbox"), {
      target: { value: "Old reason" },
    });
    client.navigate(chapterId);
    expect(
      await screen.findByText("Current deep-linked comment"),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(screen.queryByDisplayValue("Old reason")).toBeNull();
    await act(() => {
      queued.resolve(undefined);
      return queued.promise;
    });
    client.navigate("");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(writes).not.toHaveBeenCalled();
  });

  it.each(["confirm", "cancel", "missing"] as const)(
    "keeps the selected quick-hide decision when an incoming row moves it to the next page (%s)",
    async (outcome) => {
      const rows = Array.from({ length: 8 }, (_, i) => ({
        ...comment,
        id: `c159d67c-7724-48ae-adea-${String(i).padStart(12, "0")}`,
        body: `Other row ${String(i)}`,
      }));
      let moved = false;
      let missing = false;
      const writes: unknown[] = [];
      apiClient.defaults.adapter = (config) =>
        Promise.resolve().then(() => {
          if (config.method === "put") {
            const input = setVisibilityInputSchema.parse(jsonBody(config));
            writes.push({ url: config.url, ...input });
            return response(config, {
              operation: "setVisibility",
              commandId: input.commandId,
              commentId: id,
              reportId: null,
              version: 2,
            });
          }
          if (config.url?.endsWith(`/comments/${id}`)) {
            if (missing)
              throw new AxiosError(
                "Unavailable",
                "ERR_BAD_REQUEST",
                config,
                undefined,
                {
                  ...response(config, undefined),
                  status: 404,
                  data: {
                    success: false,
                    statusCode: 404,
                    code: "COMMUNITY_UNAVAILABLE",
                    message: "Unavailable",
                    requestId: "request",
                    timestamp,
                    path: config.url,
                  },
                },
              );
            return response(config, { comment, hiddenReason: null });
          }
          if (config.url?.endsWith("/choices/search"))
            return response(config, page([]));
          const items = moved ? rows : [...rows.slice(0, 7), comment];
          const total = moved ? 9 : 8;
          return response(config, {
            ...page(items),
            pagination: {
              ...page(items).pagination,
              total,
              totalPages: moved ? 2 : 1,
              hasNextPage: moved,
            },
            totals: {
              total,
              visible: total,
              hidden: 0,
              authorDeleted: 0,
              reported: 0,
            },
          });
        });
      const client = renderComments();
      const hideButtons = await screen.findAllByTitle(
        "إخفاء التعليق عن القراء",
      );
      const last = hideButtons.at(-1);
      if (last === undefined || hideButtons.length !== 8)
        throw new Error("Expected a full comment page");
      last.focus();
      fireEvent.click(last);
      const dialog = within(
        await screen.findByRole("dialog", { name: "تأكيد إخفاء التعليق" }),
      );
      const confirm = dialog.getByRole("button", { name: "إخفاء التعليق" });
      await waitFor(() => expect(confirm).toBeEnabled());
      fireEvent.change(dialog.getByRole("textbox"), {
        target: { value: "Retained reason" },
      });
      moved = true;
      await act(async () => {
        await client.refetchQueries({
          queryKey: ["community", "admin", "queue"],
        });
      });
      expect(await screen.findByText("Other row 7")).toBeInTheDocument();
      expect(dialog.getByRole("textbox")).toHaveValue("Retained reason");
      if (outcome === "missing") {
        missing = true;
        await act(async () => {
          await client.refetchQueries({
            queryKey: ["community", "admin", "detail"],
          });
        });
        expect(
          await dialog.findByText("لم يعد العنصر متاحًا. حدّث القائمة."),
        ).toBeInTheDocument();
        expect(dialog.queryByRole("textbox")).toBeNull();
        expect(confirm).toBeDisabled();
        fireEvent.click(confirm);
      } else if (outcome === "cancel") {
        const cancel = dialog.getByRole("button", { name: "إلغاء" });
        cancel.focus();
        fireEvent.keyDown(cancel, { key: "Escape" });
        expect(screen.queryByRole("dialog")).toBeNull();
        expect(
          screen.getByRole("textbox", { name: "بحث في التعليقات" }),
        ).toHaveFocus();
      } else {
        fireEvent.click(confirm);
        expect(
          await screen.findByText("حُفظ قرار المراجعة."),
        ).toBeInTheDocument();
      }
      expect(writes).toMatchObject(
        outcome === "confirm"
          ? [
              {
                url: `/community/admin/comments/${id}/visibility`,
                expectedVersion: 1,
                reason: "Retained reason",
              },
            ]
          : [],
      );
      expect(writes).toHaveLength(outcome === "confirm" ? 1 : 0);
    },
  );

  it("retires private filters after a server denial and a new moderator takes over", async () => {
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
      if (config.url?.endsWith("/choices/search"))
        return Promise.resolve(response(config, page([])));
      return Promise.resolve(
        response(config, {
          ...page([comment]),
          totals: {
            total: 1,
            visible: 1,
            hidden: 0,
            authorDeleted: 0,
            reported: 0,
          },
        }),
      );
    });
    apiClient.defaults.adapter = transport;
    const client = renderComments();
    const search = () =>
      screen.getByRole("textbox", { name: "بحث في التعليقات" });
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
    act(() => {
      client.setQueryData(AUTH_SESSION_QUERY_KEY, {
        user: { ...account.user, id: "3f4766b0-a054-4c4c-978e-0844f89761d2" },
      });
    });
    await waitFor(() => {
      expect(transport.mock.calls.length).toBeGreaterThan(calls);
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
  it("queries the exact selected Chapter and keeps search prose in the request body", async () => {
    const chapterLabel = "الفصل 2 — Sample Chapter";
    const sameTitleLabel = "الفصل 3 — Sample Chapter";
    const otherChapterId = "1c8ba2e4-b85e-44f0-9d98-f11e65ffa7de";
    const firstPage = [
      { id: chapterId, label: chapterLabel },
      { id: otherChapterId, label: sameTitleLabel },
      ...Array.from({ length: 6 }, (_, index) => ({
        id: `1c8ba2e4-b85e-44f0-9d98-${String(index).padStart(12, "0")}`,
        label: `Other Chapter ${String(index)}`,
      })),
    ];
    const transport = vi.fn((config: InternalAxiosRequestConfig) => {
      if (config.url?.endsWith("/choices/search")) {
        const filter = listFilterChoicesInputSchema.parse(jsonBody(config));
        if (filter.kind === "work")
          return Promise.resolve(
            response(config, page([{ id, label: work.title }])),
          );
        const choices = page(
          filter.page === 1 ? firstPage : [{ id, label: "Next page Chapter" }],
          filter.page,
        );
        return Promise.resolve(
          response(config, {
            ...choices,
            pagination: {
              ...choices.pagination,
              total: 9,
              totalPages: 2,
              hasNextPage: filter.page === 1,
            },
          }),
        );
      }
      const filter = listAdminCommentsInputSchema.parse(jsonBody(config));
      const rows = filter.q === "private search" ? [] : [comment];
      return Promise.resolve(
        response(config, {
          ...page(rows, filter.page),
          totals: {
            total: 1,
            visible: 1,
            hidden: 0,
            authorDeleted: 0,
            reported: 0,
          },
        }),
      );
    });
    apiClient.defaults.adapter = transport;
    renderComments();
    expect(await screen.findByText(comment.body)).toBeInTheDocument();
    fireEvent.change(
      screen.getByRole("combobox", { name: "تصفية حسب العمل" }),
      { target: { value: id } },
    );
    const selector = await screen.findByRole("combobox", {
      name: "تصفية حسب الفصل",
    });
    await screen.findByRole("option", { name: sameTitleLabel });
    const option = await screen.findByRole("option", { name: chapterLabel });
    expect(option).toHaveValue(chapterId);
    fireEvent.change(selector, {
      target: { value: option.getAttribute("value") },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "خيارات الفصول التالية" }),
    );
    await screen.findByRole("option", { name: "Next page Chapter" });
    expect(
      screen.getByRole("option", { name: chapterLabel, selected: true }),
    ).toBeVisible();
    fireEvent.change(
      screen.getByRole("textbox", { name: "بحث في التعليقات" }),
      { target: { value: "private search" } },
    );
    expect(
      await screen.findByText("لا توجد تعليقات مطابقة"),
    ).toBeInTheDocument();
    const request = transport.mock.calls
      .map(([config]) => config)
      .find(
        (config) =>
          config.url?.endsWith("/comments/search") &&
          String(config.data).includes("private search"),
      );
    expect(request).toMatchObject({ url: "/community/admin/comments/search" });
    if (request === undefined)
      throw new Error("Expected an exact-filter request");
    expect(jsonBody(request)).toMatchObject({
      q: "private search",
      chapterId,
      workId: id,
      page: 1,
    });
  });

  it.each(["committed", "connection lost"] as const)(
    "retains quick-hide focus during a decision whose response is %s",
    async (outcome) => {
      let hidden = false;
      const decision = Promise.withResolvers<undefined>();
      const visibilityCommands: unknown[] = [];
      apiClient.defaults.adapter = async (config) => {
        if (config.url?.endsWith("/choices/search"))
          return Promise.resolve(response(config, page([])));
        if (config.method === "put") {
          const input = setVisibilityInputSchema.parse(jsonBody(config));
          visibilityCommands.push(input);
          await decision.promise;
          if (outcome === "connection lost")
            throw new AxiosError("No reply", "ERR_NETWORK", config);
          hidden = true;
          return Promise.resolve(
            response(config, {
              operation: "setVisibility",
              commandId: input.commandId,
              commentId: id,
              reportId: null,
              version: 2,
            }),
          );
        }
        const current = hidden
          ? { ...comment, visibility: "hidden", version: 2 }
          : comment;
        if (config.url?.endsWith(`/comments/${id}`))
          return Promise.resolve(
            response(config, {
              comment: current,
              hiddenReason: hidden ? "Decision" : null,
            }),
          );
        return Promise.resolve(
          response(config, {
            ...page([current]),
            totals: {
              total: 1,
              visible: hidden ? 0 : 1,
              hidden: hidden ? 1 : 0,
              authorDeleted: 0,
              reported: 0,
            },
          }),
        );
      };
      renderComments();
      const open = await screen.findByTitle("إخفاء التعليق عن القراء");
      open.focus();
      fireEvent.click(open);
      const dialog = await screen.findByRole("dialog", {
        name: "تأكيد إخفاء التعليق",
      });
      const field = within(dialog).getByRole("textbox", {
        name: "سبب الإخفاء",
      });
      const confirm = within(dialog).getByRole("button", {
        name: "إخفاء التعليق",
      });
      fireEvent.change(field, { target: { value: "س".repeat(1001) } });
      await waitFor(() => expect(confirm).toBeEnabled());
      fireEvent.click(confirm);
      const correction = await within(dialog).findByText(
        "اختصر سبب الإخفاء إلى ١٠٠٠ حرف أو أقل.",
      );
      expect(field).toHaveFocus();
      expect(field).toHaveAttribute("aria-describedby", correction.id);
      expect(visibilityCommands).toHaveLength(0);
      fireEvent.change(field, { target: { value: "قرار موجز" } });
      confirm.focus();
      fireEvent.click(confirm);
      const cancel = within(dialog).getByRole("button", { name: "إلغاء" });
      await waitFor(() => expect(confirm).toBeDisabled());
      expect(cancel).toHaveFocus();
      act(() => {
        decision.resolve(undefined);
      });
      if (outcome === "connection lost") {
        expect(
          await within(dialog).findByRole("button", {
            name: "تحقّق من حالة الإجراء",
          }),
        ).toBeVisible();
        expect(field).toHaveValue("قرار موجز");
        expect(cancel).toHaveFocus();
        fireEvent.keyDown(cancel, { key: "Escape" });
        expect(screen.queryByRole("dialog")).toBeNull();
        expect(
          screen.getByRole("textbox", { name: "بحث في التعليقات" }),
        ).toHaveFocus();
        expect(visibilityCommands).toHaveLength(1);
        return;
      }
      expect(
        await screen.findByText("حُفظ قرار المراجعة."),
      ).toBeInTheDocument();
      expect(await screen.findByText("مخفي من الإدارة")).toBeInTheDocument();
      expect(visibilityCommands).toMatchObject([
        { visibility: "hidden", expectedVersion: 1, reason: "قرار موجز" },
      ]);
      expect(screen.queryByRole("dialog")).toBeNull();
    },
  );

  it("returns to a valid filtered page when the last visible row is hidden", async () => {
    const remaining = Array.from({ length: 8 }, (_, index) => ({
      ...comment,
      id: crypto.randomUUID(),
      body: `Visible matching comment ${String(index)}`,
    }));
    const requests: number[] = [];
    let writes = 0;
    let failed = false;
    let noMatches = false;
    const queueResponse = (config: InternalAxiosRequestConfig) => {
      if (config.url?.endsWith("/choices/search"))
        return response(config, page([]));
      if (config.method === "put") {
        writes++;
        const { commandId } = setVisibilityInputSchema.parse(jsonBody(config));
        return response(config, {
          operation: "setVisibility",
          commandId,
          commentId: id,
          reportId: null,
          version: 2,
        });
      }
      if (config.url?.endsWith(`/comments/${id}`))
        return response(config, { comment, hiddenReason: null });
      const query = listAdminCommentsInputSchema.parse(jsonBody(config));
      requests.push(query.page);
      if (failed) throw new AxiosError("Queue unavailable", "ERR_NETWORK");
      const hidden = (row: typeof comment) => ({
        ...row,
        visibility: "hidden",
      });
      const allRows = noMatches
        ? [...remaining, comment].map(hidden)
        : [...remaining, writes === 0 ? comment : hidden(comment)];
      const rows = allRows.filter(
        (row) =>
          query.visibility === undefined || row.visibility === query.visibility,
      );
      const totalPages = Math.ceil(rows.length / 8);
      return response(config, {
        ...page(rows.slice((query.page - 1) * 8, query.page * 8), query.page),
        pagination: {
          ...page(rows, query.page).pagination,
          totalPages,
          hasNextPage: query.page < totalPages,
        },
        totals: {
          total: 9,
          visible: allRows.filter(({ visibility }) => visibility === "visible")
            .length,
          hidden: allRows.filter(({ visibility }) => visibility === "hidden")
            .length,
          authorDeleted: 0,
          reported: 0,
        },
      });
    };
    apiClient.defaults.adapter = (config) =>
      Promise.resolve().then(() => queueResponse(config));
    const client = renderComments();
    const visibility = await screen.findByRole("combobox", {
      name: "تصفية حسب الحالة",
    });
    fireEvent.change(visibility, { target: { value: "visible" } });
    fireEvent.click(
      await screen.findByRole("button", { name: "الصفحة التالية" }),
    );
    fireEvent.click(await screen.findByTitle("إخفاء التعليق عن القراء"));
    const dialog = await screen.findByRole("dialog", {
      name: "تأكيد إخفاء التعليق",
    });
    const confirm = within(dialog).getByRole("button", {
      name: "إخفاء التعليق",
    });
    await waitFor(() => expect(confirm).toBeEnabled());
    fireEvent.click(confirm);
    expect(await screen.findByText("Visible matching comment 0")).toBeVisible();
    expect(visibility).toHaveValue("visible");
    expect(requests.slice(-2)).toEqual([2, 1]);
    expect(writes).toBe(1);
    failed = true;
    await act(() =>
      client.invalidateQueries({ queryKey: ["community", "admin", "queue"] }),
    );
    expect(
      await screen.findByRole("button", { name: "إعادة المحاولة" }),
    ).toBeVisible();
    expect(screen.queryByText("لا توجد تعليقات مطابقة")).toBeNull();
    failed = false;
    noMatches = true;
    fireEvent.click(screen.getByRole("button", { name: "إعادة المحاولة" }));
    expect(await screen.findByText("لا توجد تعليقات مطابقة")).toBeVisible();
    expect(writes).toBe(1);
  });

  it("restores a visibility receipt after reload when the comment detail fails", async () => {
    let failDetail = false;
    const writes: string[] = [];
    const readbacks: string[] = [];
    apiClient.defaults.adapter = (config) =>
      Promise.resolve().then(() => {
        const path = config.url ?? "";
        if (path.endsWith("/choices/search")) return response(config, page([]));
        if (config.method === "put") {
          writes.push(
            setVisibilityInputSchema.parse(jsonBody(config)).commandId,
          );
          throw new AxiosError("Reply lost", "ERR_NETWORK", config);
        }
        if (path.includes("/commands/")) {
          const commandId = path.split("/").at(-1) ?? "";
          readbacks.push(commandId);
          return response(config, {
            state: "committed",
            ack: {
              operation: "setVisibility",
              commandId,
              commentId: id,
              reportId: null,
              version: 2,
            },
          });
        }
        if (path.endsWith(`/comments/${id}`)) {
          if (failDetail)
            throw new AxiosError("Detail unavailable", "ERR_NETWORK", config);
          return response(config, { comment, hiddenReason: null });
        }
        return response(config, {
          ...page([comment]),
          totals: {
            total: 1,
            visible: 1,
            hidden: 0,
            authorDeleted: 0,
            reported: 0,
          },
        });
      });
    const first = renderComments();
    fireEvent.click(await screen.findByTitle("إخفاء التعليق عن القراء"));
    const quickHide = within(await screen.findByRole("dialog"));
    const confirm = quickHide.getByRole("button", { name: "إخفاء التعليق" });
    await waitFor(() => expect(confirm).toBeEnabled());
    fireEvent.click(confirm);
    await quickHide.findByText(/تعذّر تأكيد الإجراء/);
    first.unmount();
    failDetail = true;
    route.commentId = id;
    const current = renderComments(true);
    const detail = within(
      await screen.findByRole("dialog", { name: "تفاصيل التعليق" }),
    );
    expect(
      await detail.findByRole("button", { name: "إعادة المحاولة" }),
    ).toBeVisible();
    expect(detail.queryByRole("button", { name: "إخفاء التعليق" })).toBeNull();
    const receipt = await detail.findByRole("button", {
      name: "تحقّق من حالة الإجراء",
    });
    receipt.focus();
    fireEvent.click(receipt);
    expect(await detail.findByText("حُفظ قرار المراجعة.")).toHaveFocus();
    expect(readbacks).toEqual(writes);
    expect(writes).toHaveLength(1);
    act(() => {
      current.setQueryData(AUTH_SESSION_QUERY_KEY, null);
    });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(
      screen.queryByRole("button", { name: "تحقّق من حالة الإجراء" }),
    ).toBeNull();
  });

  it.each([
    ["quick hide", "closed"],
    ["quick hide", "committed"],
    ["queue", "closed"],
    ["queue", "committed"],
  ] as const)(
    "retains %s focus on a %s visibility outcome",
    async (placement, outcome) => {
      let current = comment;
      const writes: string[] = [];
      const recoveries: string[] = [];
      apiClient.defaults.adapter = (config) =>
        Promise.resolve().then(() => {
          const path = config.url ?? "";
          if (path.endsWith("/choices/search"))
            return response(config, page([]));
          if (config.method === "put") {
            writes.push(
              setVisibilityInputSchema.parse(jsonBody(config)).commandId,
            );
            throw new AxiosError("Reply lost", "ERR_NETWORK", config);
          }
          if (path.includes("/commands/")) {
            const commandId =
              path.split("/").at(path.endsWith("/closure") ? -2 : -1) ?? "";
            recoveries.push(commandId);
            return response(
              config,
              outcome === "closed"
                ? { state: "closed", commandId, operation: "setVisibility" }
                : {
                    state: "committed",
                    ack: {
                      operation: "setVisibility",
                      commandId,
                      commentId: id,
                      reportId: null,
                      version: 2,
                    },
                  },
            );
          }
          if (path.endsWith(`/comments/${id}`))
            return response(config, { comment: current, hiddenReason: null });
          return response(config, {
            ...page([current]),
            totals: {
              total: 1,
              visible: 1,
              hidden: 0,
              authorDeleted: 0,
              reported: 0,
            },
          });
        });
      const client = renderComments();
      const opener = await screen.findByTitle("إخفاء التعليق عن القراء");
      opener.focus();
      fireEvent.click(opener);
      const dialog = within(await screen.findByRole("dialog"));
      const field = dialog.getByRole("textbox", { name: "سبب الإخفاء" });
      fireEvent.change(field, {
        target: { value: "Keep the original moderator reason" },
      });
      const confirm = dialog.getByRole("button", { name: "إخفاء التعليق" });
      await waitFor(() => expect(confirm).toBeEnabled());
      fireEvent.click(confirm);
      await dialog.findByText(/تعذّر تأكيد الإجراء/);

      if (placement === "queue") {
        fireEvent.click(dialog.getByRole("button", { name: "إلغاء" }));
        expect(screen.queryByRole("dialog")).toBeNull();
      } else if (outcome === "closed") {
        current = {
          ...comment,
          version: 2,
          body: "Edited while quick hide waited",
        };
        await act(() =>
          client.refetchQueries({ queryKey: ["community", "admin", "detail"] }),
        );
        await dialog.findByText(current.body);
      }
      const recovery = screen.getByRole("button", {
        name:
          outcome === "closed"
            ? "أغلق المحاولة السابقة"
            : "تحقّق من حالة الإجراء",
      });
      recovery.focus();
      fireEvent.click(recovery);
      const status = await screen.findByText(
        outcome === "committed"
          ? "حُفظ قرار المراجعة."
          : placement === "quick hide"
            ? /أُغلقت المحاولة دون تنفيذ.*راجع أحدث نسخة/
            : /أُغلقت المحاولة دون تنفيذ/,
      );
      if (placement === "quick hide" && outcome === "committed") {
        expect(screen.queryByRole("dialog")).toBeNull();
        expect(opener).toHaveFocus();
      } else {
        expect(status).toHaveFocus();
      }
      if (placement === "quick hide" && outcome === "closed") {
        expect(field).toHaveValue("Keep the original moderator reason");
        expect(confirm).toBeDisabled();
        expect(
          dialog.getByRole("button", { name: "راجعت أحدث نسخة" }),
        ).toBeEnabled();
      }
      expect(recoveries).toEqual(writes);
      expect(writes).toHaveLength(1);
    },
  );

  it.each(["quick", "detail"] as const)(
    "restores a %s hide draft only after the same admin and current record are verified",
    async (placement) => {
      let accountStatus = 200;
      let version = 1;
      let verifiedAccount = account;
      const write = vi.fn();
      const phrase = "Private Chapter queue search";
      const earlier = Array.from({ length: 8 }, (_, index) => ({
        ...comment,
        id: crypto.randomUUID(),
        body: `${phrase} ${String(index)}`,
      }));
      const requests: ReturnType<typeof listAdminCommentsInputSchema.parse>[] =
        [];
      setAccessToken("test-moderator-session");
      apiClient.defaults.adapter = (config) =>
        Promise.resolve().then(() => {
          const path = config.url ?? "";
          if (path === "/users/me") {
            if (accountStatus !== 200)
              throw new AxiosError(
                "Service unavailable",
                "ERR_BAD_RESPONSE",
                config,
                undefined,
                {
                  ...response(config, undefined),
                  status: accountStatus,
                  data: undefined,
                },
              );
            return response(config, verifiedAccount);
          }
          if (config.method === "put") write();
          if (path.endsWith("/choices/search")) {
            const filter = jsonBody(config) as { kind: string };
            return response(
              config,
              page([
                filter.kind === "work"
                  ? { id: work.id, label: work.title }
                  : { id: chapter.id, label: chapter.title },
              ]),
            );
          }
          if (path.endsWith("/history")) return response(config, page([]));
          if (path.endsWith("/reports/search"))
            return response(config, {
              ...page([]),
              totals: { open: 0, underReview: 0, resolved: 0, dismissed: 0 },
            });
          const current = {
            ...comment,
            version,
            body: version === 1 ? comment.body : "Competing comment version",
          };
          if (path.endsWith(`/comments/${id}`))
            return response(config, { comment: current, hiddenReason: null });
          const filter = listAdminCommentsInputSchema.parse(jsonBody(config));
          requests.push(filter);
          const rows = filter.q === phrase ? [...earlier, current] : [current];
          const totalPages = Math.ceil(rows.length / 8);
          const result = page(
            rows.slice((filter.page - 1) * 8, filter.page * 8),
            filter.page,
          );
          return response(config, {
            ...result,
            pagination: {
              ...result.pagination,
              total: rows.length,
              totalPages,
              hasNextPage: filter.page < totalPages,
            },
            totals: {
              total: rows.length,
              visible: rows.length,
              hidden: 0,
              authorDeleted: 0,
              reported: 0,
            },
          });
        });
      const client = renderComments(false, true);
      const open = async () => {
        fireEvent.click(
          await screen.findByTitle(
            placement === "quick" ? "إخفاء التعليق عن القراء" : "عرض التفاصيل",
          ),
        );
        const dialog = within(await screen.findByRole("dialog"));
        if (placement === "detail")
          fireEvent.click(
            await dialog.findByRole("button", { name: "إخفاء التعليق" }),
          );
        return dialog.findByRole("textbox", { name: "سبب الإخفاء" });
      };
      const search = () =>
        screen.getByRole("textbox", { name: "بحث في التعليقات" });
      const filter = (name: string) => screen.getByRole("combobox", { name });
      await screen.findByRole("option", { name: work.title });
      fireEvent.change(filter("تصفية حسب العمل"), {
        target: { value: work.id },
      });
      await screen.findByRole("option", { name: chapter.title });
      fireEvent.change(filter("تصفية حسب الفصل"), {
        target: { value: chapter.id },
      });
      fireEvent.change(filter("تصفية حسب الحالة"), {
        target: { value: "visible" },
      });
      fireEvent.change(search(), { target: { value: phrase } });
      fireEvent.click(
        await screen.findByRole("button", { name: "الصفحة التالية" }),
      );
      expect(await screen.findByText(comment.body)).toBeVisible();
      fireEvent.change(await open(), {
        target: { value: "Unsent hide reason" },
      });
      const interrupt = async () => {
        accountStatus = 503;
        await act(() =>
          client.refetchQueries({ queryKey: AUTH_SESSION_QUERY_KEY }),
        );
        expect(await screen.findByRole("alert")).toBeVisible();
        expect(screen.queryByRole("dialog")).toBeNull();
        accountStatus = 200;
      };
      const retry = () =>
        fireEvent.click(screen.getByRole("button", { name: "إعادة المحاولة" }));
      await interrupt();
      requests.length = 0;
      version = 2;
      retry();
      const restored = within(await screen.findByRole("dialog"));
      expect(
        await restored.findByRole("textbox", { name: "سبب الإخفاء" }),
      ).toHaveValue("Unsent hide reason");
      expect(
        await restored.findByRole("button", { name: "راجعت أحدث نسخة" }),
      ).toBeEnabled();
      expect(
        restored.getByRole("button", {
          name: placement === "quick" ? "إخفاء التعليق" : "تأكيد الإخفاء",
        }),
      ).toBeDisabled();
      expect(search()).toHaveValue(phrase);
      expect(filter("تصفية حسب العمل")).toHaveDisplayValue(work.title);
      expect(filter("تصفية حسب الفصل")).toHaveDisplayValue(chapter.title);
      expect(filter("تصفية حسب الحالة")).toHaveValue("visible");
      expect(requests).toContainEqual({
        page: 2,
        q: phrase,
        visibility: "visible",
        workId: work.id,
        chapterId: chapter.id,
      });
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
      await interrupt();
      verifiedAccount = {
        user: { ...account.user, id: "a82dd101-4923-41b0-b461-000000000001" },
      };
      retry();
      expect(await open()).toHaveValue("");
      expect(search()).toHaveValue("");
      expect(filter("تصفية حسب العمل")).toHaveValue("all");
      expect(write).not.toHaveBeenCalled();
    },
  );

  it("keeps the quick-hide reason after a stale response and requires review before retrying", async () => {
    let version = 1;
    const writes: ReturnType<typeof setVisibilityInputSchema.parse>[] = [];
    apiClient.defaults.adapter = (config) => {
      if (config.url?.endsWith("/choices/search"))
        return Promise.resolve(response(config, page([])));
      if (config.method === "put") {
        const input = setVisibilityInputSchema.parse(jsonBody(config));
        writes.push(input);
        if (input.expectedVersion === 1) {
          version = 2;
          return Promise.reject(
            new AxiosError("Stale", "ERR_BAD_REQUEST", config, undefined, {
              ...response(config, undefined),
              status: 409,
              data: {
                success: false,
                statusCode: 409,
                code: "COMMUNITY_STALE",
                message: "Stale",
                requestId: "request",
                timestamp,
                path: config.url ?? "",
              },
            }),
          );
        }
        version = 3;
        return Promise.resolve(
          response(config, {
            operation: "setVisibility",
            commandId: input.commandId,
            commentId: id,
            reportId: null,
            version,
          }),
        );
      }
      const current = {
        ...comment,
        version,
        body: version === 1 ? comment.body : "Updated comment",
        visibility: version === 3 ? "hidden" : "visible",
      };
      if (config.url?.endsWith(`/comments/${id}`))
        return Promise.resolve(
          response(config, {
            comment: current,
            hiddenReason: version === 3 ? "Decision" : null,
          }),
        );
      return Promise.resolve(
        response(config, {
          ...page([current]),
          totals: {
            total: 1,
            visible: version === 3 ? 0 : 1,
            hidden: version === 3 ? 1 : 0,
            authorDeleted: 0,
            reported: 0,
          },
        }),
      );
    };
    renderComments();
    fireEvent.click(await screen.findByTitle("إخفاء التعليق عن القراء"));
    const dialog = within(
      await screen.findByRole("dialog", { name: "تأكيد إخفاء التعليق" }),
    );
    const reason = dialog.getByRole("textbox", { name: "سبب الإخفاء" });
    const confirm = dialog.getByRole("button", { name: "إخفاء التعليق" });
    fireEvent.change(reason, { target: { value: "Retained reason" } });
    await waitFor(() => expect(confirm).toBeEnabled());
    fireEvent.click(confirm);
    expect(await dialog.findByText("Updated comment")).toBeInTheDocument();
    expect(reason).toHaveValue("Retained reason");
    expect(confirm).toBeDisabled();
    expect(writes).toHaveLength(1);
    fireEvent.click(dialog.getByRole("button", { name: "راجعت أحدث نسخة" }));
    fireEvent.click(confirm);
    expect(await screen.findByText("حُفظ قرار المراجعة.")).toBeInTheDocument();
    expect(writes).toMatchObject([
      { expectedVersion: 1, reason: "Retained reason" },
      { expectedVersion: 2, reason: "Retained reason" },
    ]);
  });

  it("keeps a detail-hide draft when the current comment changes before confirmation", async () => {
    route.commentId = id;
    let version = 1;
    const writes: ReturnType<typeof setVisibilityInputSchema.parse>[] = [];
    apiClient.defaults.adapter = (config) => {
      if (config.method === "put") {
        const input = setVisibilityInputSchema.parse(jsonBody(config));
        writes.push(input);
        version = 3;
        return Promise.resolve(
          response(config, {
            operation: "setVisibility",
            commandId: input.commandId,
            commentId: id,
            reportId: null,
            version,
          }),
        );
      }
      if (config.url === `/community/admin/comments/${id}`)
        return Promise.resolve(
          response(config, {
            comment: {
              ...comment,
              version,
              body: version > 1 ? "New authoritative body" : comment.body,
              visibility: version === 3 ? "hidden" : "visible",
            },
            hiddenReason: version === 3 ? "Retained detail reason" : null,
          }),
        );
      if (
        config.url?.endsWith("/choices/search") ||
        config.url?.endsWith("/history")
      )
        return Promise.resolve(response(config, page([])));
      return Promise.resolve(
        response(config, {
          ...page([]),
          totals: config.url?.endsWith("/reports/search")
            ? { open: 0, underReview: 0, resolved: 0, dismissed: 0 }
            : {
                total: 0,
                visible: 0,
                hidden: 0,
                authorDeleted: 0,
                reported: 0,
              },
        }),
      );
    };
    const client = renderComments();
    const dialog = within(
      await screen.findByRole("dialog", { name: "تفاصيل التعليق" }),
    );
    fireEvent.click(
      await dialog.findByRole("button", { name: "إخفاء التعليق" }),
    );
    const reason = dialog.getByRole("textbox", { name: "سبب الإخفاء" });
    const submit = dialog.getByRole("button", { name: "تأكيد الإخفاء" });
    fireEvent.change(reason, { target: { value: "Retained detail reason" } });
    version = 2;
    await act(async () => {
      await client.refetchQueries({
        queryKey: ["community", "admin", "detail"],
      });
    });
    expect(
      await dialog.findByText("New authoritative body"),
    ).toBeInTheDocument();
    expect(submit).toBeDisabled();
    fireEvent.click(submit);
    expect(writes).toEqual([]);
    expect(reason).toHaveValue("Retained detail reason");
    fireEvent.click(dialog.getByRole("button", { name: "راجعت أحدث نسخة" }));
    fireEvent.click(submit);
    expect(await dialog.findByText("حُفظ قرار المراجعة.")).toBeInTheDocument();
    expect(writes).toMatchObject([
      { expectedVersion: 2, reason: "Retained detail reason" },
    ]);
  });

  it("loads a direct comment detail independently of the current queue page", async () => {
    route.commentId = id;
    apiClient.defaults.adapter = (config) => {
      if (config.url === `/community/admin/comments/${id}`) {
        return Promise.resolve(
          response(config, { comment, hiddenReason: null }),
        );
      }
      const totals = config.url?.includes("/reports/")
        ? { open: 0, underReview: 0, resolved: 0, dismissed: 0 }
        : { total: 0, visible: 0, hidden: 0, authorDeleted: 0, reported: 0 };
      return Promise.resolve(
        response(config, {
          ...page([]),
          ...(config.url?.includes("/choices/") ||
          config.url?.endsWith("/history")
            ? {}
            : { totals }),
        }),
      );
    };
    renderComments();
    const dialog = await screen.findByRole("dialog", {
      name: "تفاصيل التعليق",
    });
    expect(await within(dialog).findByText(comment.body)).toBeInTheDocument();
    expect(
      await within(dialog).findByText("لا توجد إجراءات إشرافية في هذه الصفحة."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("row")).toBeNull();
  });
});
