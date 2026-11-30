import type * as nextNavigation from "next/navigation";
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
  createCommentInputSchema,
  deleteOwnCommentInputSchema,
  editCommentInputSchema,
  type AuthUserData,
  type DiscussionTargetInput,
  type ViewerComment,
} from "@fury/contracts";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AUTH_SESSION_QUERY_KEY } from "@/features/auth/hooks/auth.hooks";
import {
  AUTH_GENERATION_STORAGE_KEY,
  rotateAuthGeneration,
} from "@/features/auth/hooks/auth.session-generation";
import { apiClient, clearAccessToken } from "@/services/api/api-client";
import { CommentsSection } from "./CommentsSection";

const route = vi.hoisted(() => ({ pathname: "/story/reader-work" }));
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof nextNavigation>()),
  usePathname: () => route.pathname,
}));

const workId = "53d8b884-a5cb-4b7b-aff0-3a97c785372e";
const chapterId = "53d8b884-a5cb-4b7b-aff0-3a97c785372f";
const commentId = "53d8b884-a5cb-4b7b-aff0-3a97c7853730";
const timestamp = "2026-11-25T04:00:00.000Z";
const account: AuthUserData = {
  user: {
    id: workId,
    fullName: "Reader",
    email: "reader@example.test",
    role: "USER",
    status: "ACTIVE",
    emailVerifiedAt: timestamp,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
};
const previousAdapter = apiClient.defaults.adapter;

function renderDiscussion(
  target: DiscussionTargetInput,
  session: "participant" | "guest" | "unknown" = "participant",
  reload = false,
) {
  if (!reload) rotateAuthGeneration();
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 30_000 } },
  });
  if (session !== "unknown")
    client.setQueryData(
      AUTH_SESSION_QUERY_KEY,
      session === "guest" ? null : account,
    );
  const tree = (selection: DiscussionTargetInput) => (
    <QueryClientProvider client={client}>
      <CommentsSection target={selection} />
    </QueryClientProvider>
  );
  const view = render(tree(target));
  return Object.assign(client, {
    navigate: (selection: DiscussionTargetInput) =>
      view.rerender(tree(selection)),
    unmount: view.unmount,
  });
}

const envelope = (data: unknown, path: string, statusCode = 200) => ({
  success: true,
  statusCode,
  message: "Success",
  data,
  requestId: "comment-test",
  timestamp,
  path,
});
const pagination = (total: number) => ({
  page: 1,
  limit: 25,
  total,
  totalPages: total === 0 ? 0 : 1,
  hasNextPage: false,
  hasPreviousPage: false,
});

afterEach(() => {
  if (previousAdapter !== undefined)
    apiClient.defaults.adapter = previousAdapter;
  vi.unstubAllGlobals();
  clearAccessToken();
  route.pathname = "/story/reader-work";
  sessionStorage.clear();
});

function rejectCommand(
  config: InternalAxiosRequestConfig,
  status: number,
  code: string,
  headers = new AxiosHeaders(),
) {
  const {
    success: _success,
    data: _data,
    ...failure
  } = envelope(null, config.url ?? "", status);
  return new AxiosError(
    "Request rejected",
    "ERR_BAD_REQUEST",
    config,
    undefined,
    {
      config,
      status,
      statusText: "Rejected",
      headers,
      data: { ...failure, success: false, code },
    },
  );
}

function pagedDiscussion() {
  const target = { kind: "work", workSlug: "reader-work" } as const;
  const original = {
    id: commentId,
    authorName: "Reader",
    body: "Reviewed comment",
    createdAt: timestamp,
    likeCount: 0,
    decoration: null,
    version: 1,
    isOwn: true,
    liked: false,
    likeVersion: 0,
    hasActiveReport: false,
  } satisfies ViewerComment;
  const fillers = Array.from({ length: 25 }, (_, index) => ({
    ...original,
    id: `53d8b884-a5cb-4b7b-aff0-${String(index).padStart(12, "0")}`,
    body: `Sibling comment ${index}`,
  }));

  return {
    target,
    original,
    fillers,
    setup: (
      read: (
        page: number,
        viewer: boolean,
      ) => ViewerComment[] | Promise<ViewerComment[]>,
      write: (config: InternalAxiosRequestConfig) => unknown = () => {
        throw new Error("Unexpected discussion write");
      },
      reload = false,
      session: "participant" | "guest" | "unknown" = "participant",
      refresh?: (config: InternalAxiosRequestConfig) => Promise<never>,
    ) => {
      const result = async (page: number, viewer: boolean, path: string) => {
        const rows = await read(page, viewer);
        const totalPages = Math.ceil(rows.length / 25);
        const items = rows.slice((page - 1) * 25, page * 25);
        return {
          target: {
            ...target,
            workId,
            workSlug: path.split("/").at(-2) ?? target.workSlug,
          },
          items: viewer
            ? items
            : items.map((row) => ({
                id: row.id,
                authorName: row.authorName,
                body: row.body,
                createdAt: row.createdAt,
                likeCount: row.likeCount,
                decoration: null,
              })),
          pagination: {
            page,
            limit: 25,
            total: rows.length,
            totalPages,
            hasNextPage: page < totalPages,
            hasPreviousPage: page > 1,
          },
        };
      };
      vi.stubGlobal("fetch", async (request: Request) => {
        const url = new URL(request.url);
        return Response.json(
          envelope(
            await result(
              Number(url.searchParams.get("page") ?? 1),
              false,
              url.pathname,
            ),
            url.pathname,
          ),
        );
      });
      apiClient.defaults.adapter = async (config) => {
        const path = config.url ?? "";
        if (path === "/auth/refresh" && refresh !== undefined)
          return refresh(config);
        const data =
          config.method === "get" && !path.includes("/commands/")
            ? await result(
                Number(
                  new URLSearchParams(
                    config.params as Record<string, string>,
                  ).get("page") ?? 1,
                ),
                true,
                path,
              )
            : await write(config);
        const status = path.endsWith("/reports") ? 201 : 200;
        return {
          config,
          status,
          statusText: "OK",
          headers: new AxiosHeaders(),
          data: envelope(data, path, status),
        };
      };
      return renderDiscussion(target, session, reload);
    },
  };
}

describe("persisted discussion", () => {
  it("keeps the editor steady until a save is confirmed and dismisses confirmation after two seconds", async () => {
    const { original, setup } = pagedDiscussion();
    const editedText = "Updated comment";
    const writeStarted = Promise.withResolvers<undefined>();
    const saved = Promise.withResolvers<undefined>();
    const refreshed = Promise.withResolvers<ViewerComment[]>();
    let writes = 0;
    let current = original;
    const client = setup(
      () => (current === original ? [original] : refreshed.promise),
      async (config) => {
        const input = editCommentInputSchema.parse(
          JSON.parse(String(config.data)),
        );
        writes++;
        writeStarted.resolve(undefined);
        await saved.promise;
        current = { ...original, body: input.text, version: 2 };
        return {
          operation: "editComment",
          commandId: input.commandId,
          commentId: original.id,
          reportId: null,
          version: 2,
        };
      },
    );
    const edit = await screen.findByRole("button", { name: "تعديل" });
    fireEvent.click(edit);
    fireEvent.change(screen.getByRole("textbox", { name: "تعديل التعليق" }), {
      target: { value: editedText },
    });
    const save = screen.getByRole("button", { name: "حفظ التعديل" });
    const card = within(screen.getByRole("article"));
    save.focus();
    fireEvent.click(save);
    await act(() => writeStarted.promise);
    expect(card.queryByRole("group")).toBeNull();
    expect(card.queryByRole("status")).toBeNull();
    expect(save).toHaveFocus();
    expect(save).toBeEnabled();
    expect(save).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(save);

    vi.useFakeTimers();
    try {
      await act(async () => {
        saved.resolve(undefined);
        await vi.advanceTimersByTimeAsync(0);
      });
      const confirmation = screen.getByText("حُفظ تعديلك.");
      expect(screen.getByText(editedText)).toBeVisible();
      expect(screen.queryByText(original.body)).toBeNull();
      confirmation.focus();
      await act(() => vi.advanceTimersByTimeAsync(1_999));
      expect(confirmation).toBeVisible();
      await act(() => vi.advanceTimersByTimeAsync(1));
      expect(confirmation).not.toBeInTheDocument();
      expect(screen.getByText(editedText)).toBeVisible();
      expect(writes).toBe(1);
      expect(screen.getByRole("article")).toContainElement(
        document.activeElement as HTMLElement,
      );
      await act(async () => {
        refreshed.resolve([current]);
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(screen.getByText(editedText)).toBeVisible();
    } finally {
      vi.useRealTimers();
      client.clear();
    }
  });

  it.each(["acknowledgement", "receipt"] as const)(
    "keeps the card stable until deletion is confirmed by %s despite failed and late list reads",
    async (confirmation) => {
      const { original, fillers, setup } = pagedDiscussion();
      const oldReply = Promise.withResolvers<ViewerComment[]>();
      const deleteStarted = Promise.withResolvers<undefined>();
      const deleteResponse = Promise.withResolvers<undefined>();
      let phase: "initial" | "old" | "failing" | "fresh" = "initial";
      let oldReads = 0;
      let deletes = 0;
      let commandId = "";
      const ack = () => ({
        operation: "deleteOwnComment",
        commandId,
        commentId: original.id,
        reportId: null,
        version: 2,
      });
      const client = setup(
        () => {
          if (phase === "old") {
            oldReads++;
            return oldReply.promise;
          }
          if (phase === "failing")
            throw new AxiosError("List offline", "ERR_NETWORK");
          return phase === "fresh" ? fillers : [original, ...fillers];
        },
        async (config) => {
          if (config.method === "get") {
            expect(config.url?.split("/").at(-1)).toBe(commandId);
            phase = "failing";
            return { state: "committed", ack: ack() };
          }
          deletes++;
          commandId = deleteOwnCommentInputSchema.parse(
            JSON.parse(String(config.data)),
          ).commandId;
          deleteStarted.resolve(undefined);
          await deleteResponse.promise;
          if (confirmation === "receipt")
            throw new AxiosError("Reply lost", "ERR_NETWORK", config);
          phase = "failing";
          return ack();
        },
      );
      const row = within(
        (await screen.findByText(original.body)).closest("article")!,
      );
      const remove = await row.findByRole("button", { name: "حذف" });
      phase = "old";
      let pendingReads: Promise<void> | undefined;
      act(() => {
        pendingReads = client.refetchQueries({ queryKey: ["community"] });
      });
      await waitFor(() => expect(oldReads).toBe(2));
      remove.focus();
      fireEvent.click(remove);
      await act(() => deleteStarted.promise);
      expect(row.queryByRole("group")).toBeNull();
      expect(row.queryByRole("status")).toBeNull();
      expect(row.getByText(original.body)).toBeVisible();
      expect(remove).toBeEnabled();
      expect(remove).toHaveFocus();
      expect(remove).toHaveAttribute("aria-disabled", "true");
      fireEvent.click(remove);
      deleteResponse.resolve(undefined);
      if (confirmation === "receipt") {
        fireEvent.click(
          await row.findByRole("button", { name: "تحقّق من حالة الإجراء" }),
        );
      }
      const confirmationNotice = await screen.findByText("حُذف تعليقك.");
      expect(confirmationNotice).toBeVisible();
      expect(confirmationNotice).toHaveClass("form-notice");
      const retry = await screen.findByRole("button", {
        name: "إعادة المحاولة",
      });
      await act(async () => {
        oldReply.resolve([original, ...fillers]);
        await pendingReads;
      });
      expect(screen.queryByText(original.body)).toBeNull();
      expect(screen.getByText(fillers[0]!.body)).toBeVisible();
      expect(
        screen.getByRole("button", { name: "الصفحة التالية" }),
      ).toBeEnabled();
      phase = "fresh";
      fireEvent.click(retry);
      await waitFor(() =>
        expect(
          screen.queryByRole("navigation", { name: "صفحات التعليقات" }),
        ).toBeNull(),
      );
      expect(screen.queryByText(original.body)).toBeNull();
      expect(deletes).toBe(1);
    },
  );

  it("keeps a rate-limited retry bound to the delayed original comment", async () => {
    const { original, setup } = pagedDiscussion();
    const reads: string[] = [];
    const writes: string[] = [];
    let committed = false;
    const text = "One persisted comment from the original send";
    setup(
      () => (committed ? [{ ...original, body: text }] : []),
      (config) => {
        if (config.method === "get") {
          const commandId = config.url?.split("/").at(-1) ?? "";
          reads.push(commandId);
          return committed
            ? {
                state: "committed",
                ack: {
                  commandId,
                  operation: "createComment",
                  commentId,
                  reportId: null,
                  version: 1,
                },
              }
            : { state: "unconfirmed", commandId };
        }
        const command = createCommentInputSchema.parse(
          JSON.parse(String(config.data)),
        );
        writes.push(command.commandId);
        if (writes.length === 1)
          throw new AxiosError("Reply lost", "ERR_NETWORK", config);
        throw rejectCommand(config, 429, "RATE_LIMIT_EXCEEDED");
      },
    );
    const draft = await screen.findByRole("textbox");
    const submit = screen.getByRole("button", { name: "إرسال تعليق" });
    fireEvent.change(draft, { target: { value: text } });
    fireEvent.click(submit);
    const check = await screen.findByRole("button", {
      name: "تحقّق من حالة الإجراء",
    });
    await waitFor(() =>
      expect(check).toHaveAttribute("aria-disabled", "false"),
    );
    fireEvent.click(check);
    fireEvent.click(
      await screen.findByRole("button", { name: "أعد محاولة الإجراء" }),
    );
    expect(
      await screen.findByText("تمهّل قليلًا ثم أعد المحاولة."),
    ).toBeVisible();
    expect(draft).toHaveValue(text);
    expect(submit).toBeDisabled();
    fireEvent.click(submit);
    committed = true;
    fireEvent.click(check);
    expect(await screen.findByText("نُشر تعليقك.")).toBeVisible();
    expect(await screen.findByText(text, { exact: true })).toBeVisible();
    expect(draft).toHaveValue("");
    expect(writes).toEqual([reads[0], reads[0]]);
    expect(reads).toEqual([writes[0], writes[0]]);
  });

  it("keeps the public page readable while rejecting impossible viewer flags", async () => {
    const { original, setup } = pagedDiscussion();
    let valid = false;
    const unexpectedWrite = vi.fn();
    setup(
      (_page, viewer) => [
        viewer && !valid
          ? { ...original, liked: true, likeVersion: 1 }
          : original,
      ],
      unexpectedWrite,
    );
    expect(await screen.findByText(original.body)).toBeVisible();
    expect(screen.queryByRole("button", { name: /إلغاء الإعجاب/ })).toBeNull();
    const retry = await screen.findByRole("button", { name: "إعادة المحاولة" });
    valid = true;
    fireEvent.click(retry);
    expect(
      await screen.findByRole("button", { name: "إعجاب (0)" }),
    ).toHaveAttribute("aria-pressed", "false");
    expect(unexpectedWrite).not.toHaveBeenCalled();
  });

  it("checks the same key after closure rollback and keeps the draft through a failed readback", async () => {
    const { setup } = pagedDiscussion();
    let commandId = "";
    const calls: string[] = [];
    setup(
      () => [],
      (config) => {
        if (config.url?.endsWith("/closure")) {
          expect(config.url.split("/").at(-2)).toBe(commandId);
          calls.push("close");
          if (calls.length === 2)
            throw rejectCommand(config, 409, "COMMUNITY_WRITE_ROLLED_BACK");
          return { state: "closed", commandId, operation: "createComment" };
        }
        if (config.method === "get") {
          expect(config.url?.split("/").at(-1)).toBe(commandId);
          calls.push("read");
          if (calls.length === 3)
            throw new AxiosError("Read failed", "ERR_NETWORK", config);
          return { state: "unconfirmed", commandId };
        }
        calls.push("send");
        ({ commandId } = JSON.parse(String(config.data)) as {
          commandId: string;
        });
        throw new AxiosError("Reply lost", "ERR_NETWORK", config);
      },
    );
    const field = await screen.findByRole("textbox");
    fireEvent.change(field, { target: { value: "Draft for reconciliation" } });
    fireEvent.click(screen.getByRole("button", { name: "إرسال تعليق" }));
    const group = within(
      await screen.findByRole("group", { name: "إرسال تعليق" }),
    );
    const close = group.getByRole("button", { name: "أغلق المحاولة السابقة" });
    const read = group.getByRole("button", { name: "تحقّق من حالة الإجراء" });
    await waitFor(() =>
      expect(close).toHaveAttribute("aria-disabled", "false"),
    );
    fireEvent.click(close);
    expect(await group.findByText(/تعذّر حفظ إغلاق المحاولة/)).toBeVisible();
    expect(close).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(close);
    fireEvent.click(read);
    await waitFor(() => expect(read).toHaveAttribute("aria-disabled", "false"));
    expect(close).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(close);
    expect(calls).toEqual(["send", "close", "read"]);
    fireEvent.click(read);
    await waitFor(() =>
      expect(close).toHaveAttribute("aria-disabled", "false"),
    );
    expect(
      group.queryByRole("button", { name: "أعد محاولة الإجراء" }),
    ).toBeNull();
    fireEvent.click(close);
    expect(await screen.findByText(/أُغلقت المحاولة دون تنفيذ/)).toBeVisible();
    expect(calls).toEqual(["send", "close", "read", "read", "close"]);
    expect(field).toHaveValue("Draft for reconciliation");
  });

  it("reports closure alongside the newer version while preserving the draft", async () => {
    const { original, setup } = pagedDiscussion();
    let row = original;
    let commandId = "";
    let writes = 0;
    const client = setup(
      () => [row],
      (config) => {
        if (config.url?.endsWith("/closure")) {
          expect(config.url.split("/").at(-2)).toBe(commandId);
          return { state: "closed", commandId, operation: "editComment" };
        }
        writes++;
        ({ commandId } = JSON.parse(String(config.data)) as {
          commandId: string;
        });
        throw new AxiosError("Reply lost", "ERR_NETWORK", config);
      },
    );
    fireEvent.click(await screen.findByRole("button", { name: "تعديل" }));
    const field = screen.getByRole("textbox", { name: "تعديل التعليق" });
    fireEvent.change(field, { target: { value: "Keep the old draft" } });
    const save = screen.getByRole("button", { name: "حفظ التعديل" });
    fireEvent.click(save);
    await screen.findByText(/تعذّر تأكيد الإجراء/);
    row = { ...row, body: "A newer body", version: 2 };
    await act(() => client.refetchQueries({ queryKey: ["community"] }));
    await screen.findByText("A newer body");
    fireEvent.click(
      screen.getByRole("button", { name: "أغلق المحاولة السابقة" }),
    );
    expect(
      await screen.findByText(/أُغلقت المحاولة دون تنفيذ.*راجع أحدث نسخة/),
    ).toBeVisible();
    expect(field).toHaveValue("Keep the old draft");
    expect(save).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "راجعت أحدث نسخة" }),
    ).toBeEnabled();
    expect(writes).toBe(1);
  });

  it.each([false, true])(
    "updates only the like button after saving and refreshing (initially liked: %s)",
    async (initiallyLiked) => {
      const { original, setup } = pagedDiscussion();
      const writeStarted = Promise.withResolvers<undefined>();
      const saved = Promise.withResolvers<undefined>();
      const viewerRefetch = Promise.withResolvers<undefined>();
      const refetchedRows = Promise.withResolvers<ViewerComment[]>();
      const initialRows = [
        {
          ...original,
          liked: initiallyLiked,
          likeCount: initiallyLiked ? 1 : 0,
          likeVersion: 1,
        },
      ];
      const updatedRows = [
        {
          ...original,
          liked: !initiallyLiked,
          likeCount: initiallyLiked ? 0 : 1,
          likeVersion: 2,
        },
      ];
      const transport = vi.fn(async (request: InternalAxiosRequestConfig) => {
        const input = JSON.parse(String(request.data)) as {
          commandId: string;
          liked: boolean;
          expectedLikeVersion: number;
        };
        writeStarted.resolve(undefined);
        await saved.promise;
        return {
          operation: "setLike",
          commandId: input.commandId,
          commentId: original.id,
          reportId: null,
          version: 2,
        };
      });
      let committed = false;
      const client = setup((_page, viewer) => {
        if (!committed) return initialRows;
        if (!viewer) return updatedRows;
        viewerRefetch.resolve(undefined);
        return refetchedRows.promise;
      }, transport);
      const row = within(
        (await screen.findByText(original.body)).closest("article")!,
      );
      const button = await row.findByRole("button", { name: /إعجاب/ });
      const initialLabel = initiallyLiked ? "إلغاء الإعجاب (1)" : "إعجاب (0)";
      const updatedLabel = initiallyLiked ? "إعجاب (0)" : "إلغاء الإعجاب (1)";
      const expectStableCard = () => {
        expect(row.queryByRole("group")).toBeNull();
        expect(row.queryByRole("status")).toBeNull();
        expect(row.getByRole("button", { name: "تعديل" })).toBeEnabled();
        expect(row.getByRole("button", { name: "حذف" })).toBeEnabled();
        expect(button).toBeEnabled();
        expect(button).toHaveFocus();
      };

      button.focus();
      fireEvent.click(button);
      await act(() => writeStarted.promise);
      expectStableCard();
      expect(button).toHaveAccessibleName(initialLabel);
      fireEvent.click(button);

      committed = true;
      await act(async () => {
        saved.resolve(undefined);
        await viewerRefetch.promise;
      });
      expectStableCard();
      expect(button).toHaveAccessibleName(initialLabel);
      fireEvent.click(button);

      refetchedRows.resolve(updatedRows);
      expect(await row.findByRole("button", { name: updatedLabel })).toBe(
        button,
      );
      expect(button).toHaveAttribute("aria-pressed", String(!initiallyLiked));
      expectStableCard();
      expect(transport).toHaveBeenCalledTimes(1);
      expect(
        JSON.parse(String(transport.mock.calls[0]?.[0].data)),
      ).toMatchObject({
        liked: !initiallyLiked,
        expectedLikeVersion: 1,
      });
      client.clear();
    },
  );

  it.each(["like acknowledgement", "unlike receipt"] as const)(
    "announces a committed %s before the viewer flag is current",
    async (mode) => {
      const { original, setup } = pagedDiscussion();
      const originallyLiked = mode === "unlike receipt";
      let liked = originallyLiked;
      let outage: "none" | "viewer" | "both" = "none";
      let commandId = "";
      let writes = 0;
      const ack = () => ({
        operation: "setLike",
        commandId,
        commentId: original.id,
        reportId: null,
        version: 3,
      });
      const client = setup(
        (_page, viewer) => {
          if (outage === "both" || (viewer && outage === "viewer"))
            throw new AxiosError("List unavailable", "ERR_NETWORK");
          return [
            {
              ...original,
              liked,
              likeCount: liked ? 1 : 0,
              likeVersion: liked === originallyLiked ? 2 : 3,
            },
          ];
        },
        (request) => {
          if (request.method === "get") {
            expect(request.url?.split("/").at(-1)).toBe(commandId);
            outage = "both";
            return { state: "committed", ack: ack() };
          }
          writes++;
          const input = JSON.parse(String(request.data)) as {
            commandId: string;
            liked: boolean;
          };
          commandId = input.commandId;
          liked = input.liked;
          if (originallyLiked)
            throw new AxiosError("Reply lost", "ERR_NETWORK");
          outage = "viewer";
          return ack();
        },
      );
      const row = within(
        (await screen.findByText(original.body)).closest("article")!,
      );
      fireEvent.click(await row.findByRole("button", { name: /إعجاب/ }));
      if (originallyLiked) {
        fireEvent.click(
          await row.findByRole("button", { name: "تحقّق من حالة الإجراء" }),
        );
      }
      expect(
        await row.findByText("حُفظ تغيير الإعجاب على التعليق."),
      ).toBeVisible();
      const retry = await screen.findByRole("button", {
        name: "إعادة المحاولة",
      });
      const waiting = row.getByRole("button", {
        name: originallyLiked ? /^إعجاب$/u : /^إعجاب \(1\)$/u,
      });
      expect(waiting).not.toHaveAttribute("aria-pressed");
      expect(waiting).toBeDisabled();
      outage = "none";
      fireEvent.click(retry);
      await waitFor(() =>
        expect(row.getByRole("button", { name: /إعجاب/ })).toHaveAttribute(
          "aria-pressed",
          String(!originallyLiked),
        ),
      );
      expect(row.getByRole("button", { name: /إعجاب/ })).toHaveTextContent(
        liked ? "(1)" : "(0)",
      );
      expect(writes).toBe(1);
      client.clear();
    },
  );

  it("announces an off-page committed like readback after paging and reload", async () => {
    const { original, fillers, setup } = pagedDiscussion();
    let written: string | undefined;
    let rows: ViewerComment[] = [original, ...fillers];
    const transport = vi.fn((config: InternalAxiosRequestConfig) => {
      if (config.method === "get") {
        expect(config.url?.split("/").at(-1)).toBe(written);
        return {
          state: "committed",
          ack: {
            commandId: written,
            operation: "setLike",
            commentId: original.id,
            reportId: null,
            version: 1,
          },
        };
      }
      written = (JSON.parse(String(config.data)) as { commandId: string })
        .commandId;
      rows = [
        ...fillers,
        { ...original, liked: true, likeCount: 1, likeVersion: 1 },
      ];
      throw new AxiosError("Committed reply lost", "ERR_NETWORK", config);
    });
    const view = setup(() => rows, transport);
    const card = within(
      (await screen.findByText(original.body)).closest("article")!,
    );
    fireEvent.click(await card.findByRole("button", { name: /إعجاب/ }));
    await card.findByText(/تعذّر تأكيد الإجراء/);
    fireEvent.click(screen.getByRole("button", { name: "الصفحة التالية" }));
    await screen.findByText("الصفحة 2");
    view.unmount();
    setup(() => rows, transport, true);
    await screen.findByText(fillers[0]!.body);
    const group = within(
      await screen.findByRole("group", { name: new RegExp(original.id) }),
    );
    const read = group.getByRole("button", { name: "تحقّق من حالة الإجراء" });
    read.focus();
    fireEvent.click(read);
    expect(
      await screen.findByText("حُفظ تغيير الإعجاب على التعليق."),
    ).toHaveFocus();
    expect(screen.queryByText(original.body)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "الصفحة التالية" }));
    const returned = within(
      (await screen.findByText(original.body)).closest("article")!,
    );
    expect(
      await returned.findByRole("button", { name: /إلغاء الإعجاب \(1\)/ }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(transport.mock.calls.map(([request]) => request.method)).toEqual([
      "put",
      "get",
    ]);
  });

  it.each(["participant", "guest"] as const)(
    "preserves successful public comments and retries a failed initial session as %s",
    async (outcome) => {
      const { target, original } = pagedDiscussion();
      const { version, isOwn, liked, likeVersion, hasActiveReport, ...row } =
        original;
      const data = {
        target: { ...target, workId },
        items: [row],
        pagination: pagination(1),
      };
      vi.stubGlobal("fetch", (request: Request) =>
        Promise.resolve(
          Response.json(envelope(data, new URL(request.url).pathname)),
        ),
      );
      let sessionReads = 0;
      const adapter = vi.fn(async (config: InternalAxiosRequestConfig) => {
        const path = config.url ?? "";
        let payload: unknown;
        if (path === "/auth/refresh") {
          sessionReads++;
          if (sessionReads === 1)
            throw new AxiosError(
              "Raw session transport failure",
              "ERR_NETWORK",
              config,
            );
          if (outcome === "guest")
            throw rejectCommand(config, 401, "UNAUTHORIZED");
          payload = { ...account, tokens: { accessToken: "test-session" } };
        } else if (path === "/users/me") {
          payload = account;
        } else if (
          path.startsWith("/community/me/works/") &&
          config.method === "get"
        ) {
          payload = {
            ...data,
            items: [
              { ...row, version, isOwn, liked, likeVersion, hasActiveReport },
            ],
          };
        } else {
          throw new Error(`Unexpected request: ${path}`);
        }
        return await Promise.resolve({
          config,
          status: 200,
          statusText: "OK",
          headers: new AxiosHeaders(),
          data: envelope(payload, path),
        });
      });
      apiClient.defaults.adapter = adapter;
      renderDiscussion(target, "unknown");
      expect(await screen.findByText(row.body)).toBeVisible();
      expect(
        await screen.findByText(/تعذّر التحقق من تسجيل الدخول/),
      ).toBeVisible();
      expect(screen.queryByRole("textbox")).toBeNull();
      expect(screen.queryByRole("link", { name: /سجّل الدخول/ })).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "إعادة المحاولة" }));
      if (outcome === "participant")
        expect(await screen.findByRole("textbox")).toBeVisible();
      else
        expect(
          await screen.findByRole("link", { name: /سجّل الدخول/ }),
        ).toHaveAttribute("href", "/auth/login");
      expect(screen.getByText(row.body)).toBeVisible();
      expect(sessionReads).toBe(2);
      expect(
        adapter.mock.calls.filter(
          ([request]) =>
            request.method !== "get" && request.url?.includes("/community"),
        ),
      ).toHaveLength(0);
    },
  );
  it.each(["edit", "report"] as const)(
    "preserves a repeated %s opener and announces its delayed result off-page",
    async (operation) => {
      const { original, fillers, setup } = pagedDiscussion();
      const started = Promise.withResolvers<undefined>();
      const release = Promise.withResolvers<undefined>();
      let row = { ...original, isOwn: operation === "edit" };
      const writes = vi.fn(async (config: InternalAxiosRequestConfig) => {
        started.resolve(undefined);
        await release.promise;
        if (operation === "report")
          throw rejectCommand(config, 409, "COMMUNITY_STALE");
        const body = JSON.parse(String(config.data)) as { commandId: string };
        return {
          commandId: body.commandId,
          operation: "editComment",
          commentId: row.id,
          reportId: null,
          version: 3,
        };
      });
      const client = setup(
        () => [...fillers.slice(0, 1), row, ...fillers.slice(1)],
        writes,
      );
      const card = within(
        (await screen.findByText(row.body)).closest("article")!,
      );
      const open = card.getByRole("button", {
        name: operation === "edit" ? "تعديل" : "إبلاغ",
      });
      fireEvent.click(open);
      const field = card.getByRole("textbox");
      fireEvent.change(field, { target: { value: "Keep this draft" } });
      if (operation === "report")
        fireEvent.change(card.getByRole("combobox"), {
          target: { value: "spam" },
        });
      row = { ...row, version: 2 };
      await act(async () => {
        await client.refetchQueries({ queryKey: ["community"] });
      });
      const submit = card.getByRole("button", {
        name: operation === "edit" ? "حفظ التعديل" : "إرسال البلاغ",
      });
      await waitFor(() => expect(submit).toBeDisabled());
      fireEvent.click(open);
      expect(field).toHaveValue("Keep this draft");
      expect(submit).toBeDisabled();
      if (operation === "report")
        expect(card.getByRole("combobox")).toHaveValue("spam");
      expect(writes).not.toHaveBeenCalled();
      fireEvent.click(card.getByRole("button", { name: "راجعت أحدث نسخة" }));
      fireEvent.click(submit);
      await started.promise;
      fireEvent.click(screen.getByRole("button", { name: "الصفحة التالية" }));
      await screen.findByText(fillers.at(-1)!.body);
      const previous = screen.getByRole("button", { name: "الصفحة السابقة" });
      previous.focus();
      await act(async () => {
        release.resolve(undefined);
        await release.promise;
      });
      expect(
        await screen.findByText(
          operation === "edit" ? "حُفظ تعديلك." : /تغيّر التعليق أو البلاغ/,
        ),
      ).toBeVisible();
      expect(previous).toHaveFocus();
      fireEvent.click(previous);
      const returned = within(
        (await screen.findByText(row.body)).closest("article")!,
      );
      if (operation === "edit")
        expect(returned.queryByRole("textbox")).toBeNull();
      else {
        expect(returned.getByRole("textbox")).toHaveValue("Keep this draft");
        expect(returned.getByRole("combobox")).toHaveValue("spam");
        fireEvent.click(returned.getByRole("button", { name: "إلغاء" }));
        expect(returned.queryByRole("textbox")).toBeNull();
      }
      expect(writes).toHaveBeenCalledOnce();
    },
  );

  it("keeps confirmed rollback feedback through readback and focuses the terminal outcome", async () => {
    const { setup, original } = pagedDiscussion();
    const keys: string[] = [];
    const reads: string[] = [];
    setup(
      () => [],
      (config) => {
        if (config.method === "get") {
          const commandId = config.url?.split("/").at(-1) ?? "";
          reads.push(commandId);
          return { state: "unconfirmed", commandId };
        }
        const command = JSON.parse(String(config.data)) as {
          commandId: string;
          text: string;
        };
        keys.push(command.commandId);
        expect(command.text).toBe("Original comment");
        if (keys.length <= 2)
          throw rejectCommand(config, 409, "COMMUNITY_WRITE_ROLLED_BACK");
        if (keys.length === 3)
          throw new AxiosError("Reply lost", "ERR_NETWORK", config);
        return {
          commandId: command.commandId,
          operation: "createComment",
          commentId: original.id,
          reportId: null,
          version: 1,
        };
      },
    );
    const field = await screen.findByRole("textbox");
    fireEvent.change(field, { target: { value: "Original comment" } });
    fireEvent.click(screen.getByRole("button", { name: "إرسال تعليق" }));
    const recovery = within(
      await screen.findByRole("group", { name: "إرسال تعليق" }),
    );
    expect(
      await recovery.findByText(/لم يُحفظ الإجراء بسبب تعارض مؤقت/),
    ).toBeVisible();
    expect(screen.queryByText(/لم نتأكد من حفظ الإجراء/)).toBeNull();
    expect(field).toHaveValue("Original comment");
    expect(keys).toHaveLength(1);
    fireEvent.click(
      recovery.getByRole("button", { name: "تحقّق من حالة الإجراء" }),
    );
    const retry = await recovery.findByRole("button", {
      name: "أعد محاولة الإجراء",
    });
    expect(screen.queryByText(/لم نتأكد من حفظ الإجراء/)).toBeNull();
    retry.focus();
    fireEvent.click(retry);
    const read = recovery.getByRole("button", {
      name: "تحقّق من حالة الإجراء",
    });
    await waitFor(() => expect(read).toHaveFocus());
    expect(field).toHaveValue("Original comment");
    expect(keys).toEqual([reads[0], reads[0]]);
    fireEvent.click(read);
    const nextRetry = await recovery.findByRole("button", {
      name: "أعد محاولة الإجراء",
    });
    nextRetry.focus();
    fireEvent.click(nextRetry);
    await waitFor(() => expect(read).toHaveFocus());
    expect(field).toHaveValue("Original comment");
    fireEvent.click(read);
    const lastRetry = await recovery.findByRole("button", {
      name: "أعد محاولة الإجراء",
    });
    lastRetry.focus();
    fireEvent.click(lastRetry);
    expect(await screen.findByText("نُشر تعليقك.")).toHaveFocus();
    expect(field).toHaveValue("");
    expect(keys).toEqual(Array(4).fill(reads[0]));
    expect(reads).toEqual(Array(3).fill(keys[0]));
  });

  it("clears the real composer's draft and ignores an old inline acknowledgement after a target change", async () => {
    const { target, setup, original } = pagedDiscussion();
    const started = Promise.withResolvers<undefined>();
    const release = Promise.withResolvers<undefined>();
    const writes = vi.fn(async (config: InternalAxiosRequestConfig) => {
      started.resolve(undefined);
      await release.promise;
      const { commandId } = JSON.parse(String(config.data)) as {
        commandId: string;
      };
      return {
        commandId,
        operation: "editComment",
        commentId: original.id,
        reportId: null,
        version: 2,
      };
    });
    const client = setup(() => [original], writes);
    fireEvent.change(await screen.findByRole("textbox"), {
      target: { value: "Old target draft" },
    });
    fireEvent.click(await screen.findByRole("button", { name: "تعديل" }));
    fireEvent.change(screen.getByRole("textbox", { name: "تعديل التعليق" }), {
      target: { value: "Old edit" },
    });
    fireEvent.click(screen.getByRole("button", { name: "حفظ التعديل" }));
    await started.promise;
    act(() => {
      client.navigate({ ...target, workSlug: "second-work" });
    });
    expect(await screen.findByRole("textbox")).toHaveValue("");
    expect(screen.queryByDisplayValue("Old target draft")).toBeNull();
    await act(async () => {
      release.resolve(undefined);
      await release.promise;
    });
    expect(screen.queryByText("حُفظ تعديلك.")).toBeNull();
    expect(screen.queryByDisplayValue("Old edit")).toBeNull();
    expect(writes).toHaveBeenCalledOnce();
    act(() => {
      client.navigate(target);
    });
    expect(await screen.findByRole("textbox")).toHaveValue("");
  });

  it("closes only the named off-page attempt after reload and keeps focus in the discussion", async () => {
    const { original, fillers, setup } = pagedDiscussion();
    const second = { ...original, id: chapterId, body: "Second comment" };
    let rows = [original, second, ...fillers];
    const commands = new Map<string, string>();
    const closed: string[] = [];
    const transport = (config: InternalAxiosRequestConfig) => {
      const path = config.url?.split("/") ?? [];
      if (path.at(-1) === "closure") {
        const commandId = path.at(-2) ?? "";
        closed.push(commandId);
        return { state: "closed", commandId, operation: "setLike" };
      }
      const { commandId } = JSON.parse(String(config.data)) as {
        commandId: string;
      };
      commands.set(path.at(-2) ?? "", commandId);
      throw new AxiosError("Reply lost", "ERR_NETWORK", config);
    };
    const read = () => rows;
    const firstView = setup(read, transport);
    for (const entry of [original, second]) {
      const card = within(
        (await screen.findByText(entry.body)).closest("article")!,
      );
      fireEvent.click(card.getByRole("button", { name: /إعجاب/ }));
      expect(await card.findByText(/لم نتأكد من حفظ الإجراء/)).toBeVisible();
    }
    firstView.unmount();
    rows = [...fillers, original, second];
    setup(read, transport, true);
    await screen.findByText(fillers[0]!.body);
    const group = (id: string) =>
      screen.getByRole("group", { name: new RegExp(id) });
    const close = within(group(second.id)).getByRole("button", {
      name: "أغلق المحاولة السابقة",
    });
    close.focus();
    fireEvent.click(close);
    expect(await screen.findByText(/أُغلقت المحاولة دون تنفيذ/)).toHaveFocus();
    expect(group(original.id)).toBeVisible();
    expect(closed).toEqual([commands.get(second.id)]);
    expect(commands.size).toBe(2);
  });

  it.each(["success", "outage"] as const)(
    "retires a rejected edit's unavailable row during a %s refresh",
    async (refresh) => {
      const { original, fillers, setup } = pagedDiscussion();
      let removed = false;
      let failing = refresh === "outage";
      const write = vi.fn((config: InternalAxiosRequestConfig) => {
        removed = true;
        throw new AxiosError(
          "Unavailable",
          "ERR_BAD_REQUEST",
          config,
          undefined,
          {
            config,
            status: 404,
            statusText: "Not found",
            headers: new AxiosHeaders(),
            data: {
              success: false,
              statusCode: 404,
              code: "COMMUNITY_UNAVAILABLE",
              message: "Not found",
              requestId: "comment-test",
              timestamp,
              path: config.url ?? "",
            },
          },
        );
      });
      const sibling = fillers.slice(0, 1);
      setup(() => {
        if (removed && failing)
          throw new AxiosError("Connection lost", "ERR_NETWORK");
        return removed ? sibling : [original, ...sibling];
      }, write);
      const affected = (await screen.findByText(original.body)).closest(
        "article",
      );
      if (affected === null)
        throw new Error("Expected the affected comment card");
      fireEvent.click(within(affected).getByRole("button", { name: "تعديل" }));
      const field = screen.getByRole("textbox", { name: "تعديل التعليق" });
      fireEvent.change(field, { target: { value: "Eligible draft" } });
      const form = field.closest("form");
      if (form === null) throw new Error("Expected an edit form");
      field.focus();
      fireEvent.submit(form);
      expect(
        await screen.findByText("لم يعد العنصر متاحًا. حدّث القائمة."),
      ).toBeInTheDocument();
      expect(screen.getByText("Sibling comment 0")).toBeInTheDocument();
      expect(screen.queryByText(original.body)).toBeNull();
      expect(
        screen.queryByRole("textbox", { name: "تعديل التعليق" }),
      ).toBeNull();
      expect(
        screen.getByRole("heading", { name: "تعليقات العمل" }),
      ).toHaveFocus();
      expect(write).toHaveBeenCalledOnce();
      if (failing) {
        const retry = await screen.findByRole("button", {
          name: "إعادة المحاولة",
        });
        expect(screen.queryByText(original.body)).toBeNull();
        failing = false;
        removed = false;
        fireEvent.click(retry);
        expect(await screen.findByText(original.body)).toBeVisible();
        expect(write).toHaveBeenCalledOnce();
      }
    },
  );

  it.each(["edit", "report"] as const)(
    "retains the %s draft when an incoming row moves it off-page",
    async (operation) => {
      const { original, fillers, setup } = pagedDiscussion();
      const row = { ...original, isOwn: operation === "edit" };
      let moved = false;
      const write = vi.fn();
      const client = setup(
        () =>
          moved
            ? [...fillers, { ...row, version: 2, body: "Refreshed comment" }]
            : [...fillers.slice(0, -1), row],
        write,
      );
      const card = (await screen.findByText(row.body)).closest("article");
      if (card === null) throw new Error("Expected the editable row");
      const item = within(card);
      fireEvent.click(
        await item.findByRole("button", {
          name: operation === "edit" ? "تعديل" : "إبلاغ",
        }),
      );
      fireEvent.change(item.getByRole("textbox"), {
        target: { value: "Off-page draft" },
      });
      if (operation === "report")
        fireEvent.change(item.getByRole("combobox"), {
          target: { value: "spam" },
        });
      moved = true;
      await act(async () => {
        await client.refetchQueries({ queryKey: ["community"] });
      });
      expect(await screen.findByText("Sibling comment 24")).toBeInTheDocument();
      expect(screen.queryByDisplayValue("Off-page draft")).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "الصفحة التالية" }));
      const updated = (await screen.findByText("Refreshed comment")).closest(
        "article",
      );
      if (updated === null) throw new Error("Expected the moved row");
      const current = within(updated);
      expect(await current.findByRole("textbox")).toHaveValue("Off-page draft");
      if (operation === "report")
        expect(current.getByRole("combobox")).toHaveValue("spam");
      expect(
        current.getByRole("button", {
          name: operation === "edit" ? "حفظ التعديل" : "إرسال البلاغ",
        }),
      ).toBeDisabled();
      expect(write).not.toHaveBeenCalled();
      act(() => {
        client.setQueryData(AUTH_SESSION_QUERY_KEY, null);
      });
      expect(screen.queryByDisplayValue("Off-page draft")).toBeNull();
    },
  );

  it("retires a draft after a complete viewer read confirms the comment is gone", async () => {
    const { original, setup } = pagedDiscussion();
    let visible = true;
    const client = setup(() => (visible ? [original] : []));
    fireEvent.click(await screen.findByRole("button", { name: "تعديل" }));
    fireEvent.change(screen.getByRole("textbox", { name: "تعديل التعليق" }), {
      target: { value: "Draft on the old visible row" },
    });
    const refresh = () =>
      act(() => client.refetchQueries({ queryKey: ["community"] }));
    visible = false;
    await refresh();
    expect(
      await screen.findByText("لا توجد تعليقات على هذا المحتوى بعد."),
    ).toBeInTheDocument();
    visible = true;
    await refresh();
    fireEvent.click(await screen.findByRole("button", { name: "تعديل" }));
    expect(screen.getByRole("textbox", { name: "تعديل التعليق" })).toHaveValue(
      original.body,
    );
  });

  it("returns to the last valid page from a settled refresh after owner deletion", async () => {
    const { original, fillers, setup } = pagedDiscussion();
    const refreshed = Promise.withResolvers<undefined>();
    let deleted = false;
    let viewerReadUnavailable = true;
    setup(
      async (page, viewer) => {
        if (deleted && page === 2) {
          await refreshed.promise;
          if (viewer && viewerReadUnavailable)
            throw new AxiosError("Unavailable", "ERR_NETWORK");
        }
        return deleted ? fillers : [...fillers, original];
      },
      (config) => {
        deleted = true;
        return {
          operation: "deleteOwnComment",
          commandId: deleteOwnCommentInputSchema.parse(
            JSON.parse(String(config.data)),
          ).commandId,
          commentId,
          reportId: null,
          version: 2,
        };
      },
    );
    await screen.findByRole("textbox");
    fireEvent.click(
      await screen.findByRole("button", { name: "الصفحة التالية" }),
    );
    await screen.findByText(original.body);
    const remove = await screen.findByRole("button", {
      name: "حذف",
    });
    remove.focus();
    fireEvent.click(remove);
    expect(await screen.findByText("حُذف تعليقك.")).toBeInTheDocument();
    expect(screen.getByText("الصفحة 2")).toBeInTheDocument();
    await act(() => {
      refreshed.resolve(undefined);
      return refreshed.promise;
    });
    const retry = await screen.findByRole("button", { name: "إعادة المحاولة" });
    expect(screen.getByText("الصفحة 2")).toBeInTheDocument();
    viewerReadUnavailable = false;
    fireEvent.click(retry);
    expect(await screen.findByText("Sibling comment 0")).toBeInTheDocument();
    expect(screen.queryByText("الصفحة 2")).toBeNull();
    expect(
      screen.getByRole("heading", { name: "تعليقات العمل" }),
    ).toHaveFocus();
    expect(screen.getByText("حُذف تعليقك.")).toBeInTheDocument();
  });

  it.each([null, 403, 503] as const)(
    "clamps a public-only page after a successful refresh with session status %s",
    async (status) => {
      const { original, fillers, setup } = pagedDiscussion();
      const refreshed = Promise.withResolvers<undefined>();
      const started = Promise.withResolvers<undefined>();
      let removed = false;
      let unavailable = true;
      const read = vi.fn(async (page: number, viewer: boolean) => {
        if (viewer) throw new Error("Guest requested the viewer projection");
        if (removed && page === 2 && unavailable) {
          started.resolve(undefined);
          await refreshed.promise;
          throw new Error("Public discussion unavailable");
        }
        return removed ? fillers : [...fillers, original];
      });
      const sessionMessage =
        status === 403
          ? /تعذّر تنفيذ الإجراء بهذا الحساب/
          : /تعذّر التحقق من تسجيل الدخول/;
      const client = setup(
        read,
        undefined,
        false,
        status === null ? "guest" : "unknown",
        (config) =>
          Promise.reject(
            rejectCommand(
              config,
              status ?? 503,
              status === 403 ? "FORBIDDEN" : "SERVICE_UNAVAILABLE",
            ),
          ),
      );
      if (status !== null)
        expect(await screen.findByText(sessionMessage)).toBeVisible();
      fireEvent.click(
        await screen.findByRole("button", { name: "الصفحة التالية" }),
      );
      await screen.findByText(original.body);
      removed = true;
      let refresh: Promise<void>;
      await act(async () => {
        refresh = client.refetchQueries({
          queryKey: ["community"],
          type: "active",
        });
        await started.promise;
      });
      expect(screen.getByText("الصفحة 2")).toBeInTheDocument();
      await act(async () => {
        refreshed.resolve(undefined);
        await refresh;
      });
      const failure = await screen.findByText(/تعذّر تحميل التعليقات/);
      const retry = within(failure).getByRole("button", {
        name: "إعادة المحاولة",
      });
      expect(screen.getByText("الصفحة 2")).toBeInTheDocument();
      unavailable = false;
      fireEvent.click(retry);
      expect(await screen.findByText("Sibling comment 0")).toBeVisible();
      expect(screen.queryByText("الصفحة 2")).toBeNull();
      expect(read.mock.calls.every(([, viewer]) => !viewer)).toBe(true);
      if (status !== null)
        expect(screen.getByText(sessionMessage)).toBeVisible();
    },
  );

  it("restores the mounted Work composer with a fresh command after cross-tab key removal", async () => {
    const { original, setup } = pagedDiscussion();
    const session = Promise.withResolvers<undefined>();
    const submitted: string[] = [];
    setup(
      () => [original],
      (config) => {
        const { commandId } = createCommentInputSchema.parse(
          JSON.parse(String(config.data)),
        );
        submitted.push(commandId);
        if (submitted.length === 1)
          throw new AxiosError("No reply", "ERR_NETWORK");
        return {
          commandId,
          operation: "createComment",
          commentId,
          reportId: null,
          version: 1,
        };
      },
    );
    const discussionAdapter = apiClient.defaults.adapter;
    if (typeof discussionAdapter !== "function")
      throw new Error("Missing fixture adapter");
    apiClient.defaults.adapter = async (config) => {
      const path = config.url ?? "";
      if (path !== "/auth/refresh" && path !== "/users/me")
        return discussionAdapter(config);
      if (path === "/users/me") await session.promise;
      return {
        config,
        status: 200,
        statusText: "OK",
        headers: new AxiosHeaders(),
        data: envelope(
          path === "/users/me"
            ? account
            : {
                ...account,
                tokens: { accessToken: "test-session" },
              },
          path,
        ),
      };
    };
    fireEvent.change(await screen.findByRole("textbox"), {
      target: { value: "Original draft" },
    });
    fireEvent.click(screen.getByRole("button", { name: "إرسال تعليق" }));
    await screen.findByRole("button", { name: "تحقّق من حالة الإجراء" });
    act(() => {
      localStorage.removeItem(AUTH_GENERATION_STORAGE_KEY);
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: AUTH_GENERATION_STORAGE_KEY,
          storageArea: localStorage,
        }),
      );
    });
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByText(original.body)).toBeVisible();
    session.resolve(undefined);
    const composer = await screen.findByRole("textbox");
    expect(composer).toHaveValue("");
    expect(
      screen.queryByRole("button", { name: "تحقّق من حالة الإجراء" }),
    ).toBeNull();
    expect(submitted).toHaveLength(1);
    fireEvent.change(composer, {
      target: { value: "Fresh deliberate comment" },
    });
    fireEvent.click(screen.getByRole("button", { name: "إرسال تعليق" }));
    await screen.findByText("نُشر تعليقك.");
    expect(submitted).toHaveLength(2);
    expect(new Set(submitted).size).toBe(2);
  });

  it.each(["participant", "guest"] as const)(
    "retries a failed cross-tab session check on the mounted Work and recovers as %s",
    async (outcome) => {
      const { original, setup } = pagedDiscussion();
      const unavailable = Promise.withResolvers<undefined>();
      const communityWrite = vi.fn(() => {
        throw new Error("Unexpected discussion write");
      });
      setup(() => [original], communityWrite);
      const discussionAdapter = apiClient.defaults.adapter;
      if (typeof discussionAdapter !== "function")
        throw new Error("Missing fixture adapter");
      let refreshReads = 0;
      apiClient.defaults.adapter = async (config) => {
        const path = config.url ?? "";
        if (path !== "/auth/refresh" && path !== "/users/me")
          return discussionAdapter(config);
        if (path === "/auth/refresh") {
          refreshReads++;
          if (refreshReads === 1) {
            await unavailable.promise;
            throw rejectCommand(config, 503, "SERVICE_UNAVAILABLE");
          }
          if (outcome === "guest")
            throw rejectCommand(config, 401, "UNAUTHORIZED");
        }
        return {
          config,
          status: 200,
          statusText: "OK",
          headers: new AxiosHeaders(),
          data: envelope(
            path === "/users/me"
              ? account
              : { ...account, tokens: { accessToken: "test-session" } },
            path,
          ),
        };
      };

      fireEvent.change(await screen.findByRole("textbox"), {
        target: { value: "Previous session draft" },
      });
      const signIn = { name: /سجّل الدخول/ };
      const retry = { name: "إعادة المحاولة" };
      act(() => {
        localStorage.removeItem(AUTH_GENERATION_STORAGE_KEY);
        window.dispatchEvent(
          new StorageEvent("storage", {
            key: AUTH_GENERATION_STORAGE_KEY,
            storageArea: localStorage,
          }),
        );
      });
      await waitFor(() => expect(refreshReads).toBe(1));
      expect(screen.queryByRole("textbox")).toBeNull();
      expect(screen.queryByRole("link", signIn)).toBeNull();
      expect(screen.queryByRole("button", retry)).toBeNull();
      expect(screen.getByText(original.body)).toBeVisible();
      act(() => {
        unavailable.resolve(undefined);
      });

      expect(
        await screen.findByText(/تعذّر التحقق من تسجيل الدخول/),
      ).toBeVisible();
      expect(screen.queryByRole("link", signIn)).toBeNull();
      expect(screen.queryByRole("textbox")).toBeNull();
      expect(screen.getByText(original.body)).toBeVisible();
      fireEvent.click(screen.getByRole("button", retry));
      if (outcome === "participant") {
        expect(await screen.findByRole("textbox")).toHaveValue("");
        expect(screen.queryByRole("link", signIn)).toBeNull();
      } else {
        expect(await screen.findByRole("link", signIn)).toHaveAttribute(
          "href",
          "/auth/login",
        );
        expect(screen.queryByRole("textbox")).toBeNull();
      }
      expect(screen.queryByRole("button", retry)).toBeNull();
      expect(screen.getByText(original.body)).toBeVisible();
      expect(refreshReads).toBe(2);
      expect(communityWrite).not.toHaveBeenCalled();
    },
  );

  it("retires the mounted composer's draft on session denial and keeps the denial through an outage", async () => {
    const { original, setup } = pagedDiscussion();
    const write = vi.fn(() => {
      throw new Error("Unexpected discussion write");
    });
    const client = setup(() => [original], write);
    const discussionAdapter = apiClient.defaults.adapter;
    if (typeof discussionAdapter !== "function")
      throw new Error("Missing fixture adapter");
    const outcomes = [503, 200, 403, 503, 200];
    let checks = 0;
    let accountReadAfterRefresh = false;
    apiClient.defaults.adapter = async (config) => {
      const path = config.url ?? "";
      if (path !== "/auth/refresh" && path !== "/users/me")
        return discussionAdapter(config);
      const status = accountReadAfterRefresh ? 200 : outcomes[checks++];
      accountReadAfterRefresh = path === "/auth/refresh" && status === 200;
      if (status === 403) throw rejectCommand(config, 403, "FORBIDDEN");
      if (status === 503)
        throw rejectCommand(config, 503, "SERVICE_UNAVAILABLE");
      expect(status).toBe(200);
      return {
        config,
        status: 200,
        statusText: "OK",
        headers: new AxiosHeaders(),
        data: envelope(
          path === "/users/me"
            ? account
            : { ...account, tokens: { accessToken: "test-session" } },
          path,
        ),
      };
    };
    const composer = await screen.findByRole("textbox");
    fireEvent.change(composer, { target: { value: "Previous account draft" } });
    const refreshSession = () =>
      act(() => client.refetchQueries({ queryKey: AUTH_SESSION_QUERY_KEY }));
    await refreshSession();
    expect(composer).toHaveValue("Previous account draft");
    const failure = await screen.findByText(/تعذّر التحقق من تسجيل الدخول/);
    expect(screen.getByText(original.body)).toBeVisible();
    fireEvent.click(
      within(failure).getByRole("button", { name: "إعادة المحاولة" }),
    );
    await waitFor(() => expect(failure).not.toBeInTheDocument());
    expect(composer).toHaveValue("Previous account draft");
    expect(write).not.toHaveBeenCalled();
    await refreshSession();

    const denied =
      "تعذّر تنفيذ الإجراء بهذا الحساب. حدّث الصفحة وتحقق من تسجيل الدخول.";
    const retry = { name: "إعادة المحاولة" };
    expect(await screen.findByText(denied)).toBeVisible();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("button", { name: "تعديل" })).toBeNull();
    expect(screen.queryByRole("link", { name: /سجّل الدخول/ })).toBeNull();
    expect(screen.getByText(original.body)).toBeVisible();
    fireEvent.click(screen.getByRole("button", retry));
    await waitFor(() => expect(checks).toBe(4));
    await waitFor(() =>
      expect(screen.getByRole("button", retry)).toHaveAttribute(
        "aria-disabled",
        "false",
      ),
    );
    expect(screen.getByText(denied)).toBeVisible();
    expect(screen.queryByRole("textbox")).toBeNull();

    fireEvent.click(screen.getByRole("button", retry));
    expect(await screen.findByRole("textbox")).toHaveValue("");
    expect(screen.queryByText(denied)).toBeNull();
    expect(screen.getByText(original.body)).toBeVisible();
    expect(write).not.toHaveBeenCalled();
  });

  it.each([
    [403, "FORBIDDEN", null, /تعذّر تنفيذ الإجراء بهذا الحساب/],
    [429, "RATE_LIMIT_EXCEEDED", "12", /تمهّل (?:12|١٢) ثانية ثم أعد المحاولة/],
    [429, "RATE_LIMIT_EXCEEDED", "later", /تمهّل قليلًا ثم أعد المحاولة/],
    [429, "RATE_LIMIT_EXCEEDED", null, /تمهّل قليلًا ثم أعد المحاولة/],
  ] as const)(
    "shows the initial session recovery for %i (%s) with retry header %s",
    async (status, code, retryAfter, message) => {
      const { original, setup } = pagedDiscussion();
      const write = vi.fn(() => {
        throw new Error("Unexpected discussion write");
      });
      setup(
        () => [original],
        write,
        false,
        "unknown",
        (config) => {
          const headers = new AxiosHeaders();
          if (retryAfter !== null) headers.set("Retry-After", retryAfter);
          return Promise.reject(rejectCommand(config, status, code, headers));
        },
      );
      expect(await screen.findByText(message)).toBeVisible();
      expect(await screen.findByText(original.body)).toBeVisible();
      expect(
        screen.getByRole("button", { name: "إعادة المحاولة" }),
      ).toBeVisible();
      expect(screen.queryByRole("textbox")).toBeNull();
      expect(screen.queryByRole("link", { name: /سجّل الدخول/ })).toBeNull();
      expect(write).not.toHaveBeenCalled();
    },
  );

  it("keeps guest reads credential-free and renders markup-shaped comments as text", async () => {
    const target = { kind: "work", workSlug: "reader-work" } as const;
    const sentinel = "<em>Plain reader text</em>";
    const author = "<strong>Plain reader name</strong>";
    const fetch = vi.fn((request: Request) =>
      Promise.resolve(
        new Response(
          JSON.stringify(
            envelope(
              {
                target: { ...target, workId },
                items: [
                  {
                    id: commentId,
                    authorName: author,
                    body: sentinel,
                    createdAt: timestamp,
                    likeCount: 0,
                    decoration: null,
                  },
                ],
                pagination: pagination(1),
              },
              new URL(request.url).pathname,
            ),
          ),
        ),
      ),
    );
    vi.stubGlobal("fetch", fetch);
    renderDiscussion(target, "guest");
    expect(await screen.findByText(sentinel)).toBeInTheDocument();
    expect(screen.getByText(sentinel).querySelector("em")).toBeNull();
    expect(screen.getByText(author).querySelector("strong")).toBeNull();
    expect(
      screen.getByRole("link", { name: "سجّل الدخول للمتابعة." }),
    ).toHaveAttribute("href", "/auth/login");
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(fetch.mock.calls[0]?.[0].credentials).toBe("omit");
  });

  it("focuses an invalid composer and shows success only after the protected Chapter write settles", async () => {
    const target = {
      kind: "chapter",
      workSlug: "reader-work",
      chapterId,
    } as const;
    const viewer = Promise.withResolvers<undefined>();
    let items: ViewerComment[] = [];
    const path = `/community/works/reader-work/chapters/${chapterId}/comments`;
    vi.stubGlobal("fetch", () =>
      Promise.resolve(
        new Response(
          JSON.stringify(
            envelope(
              {
                target: { ...target, workId },
                items: [],
                pagination: pagination(0),
              },
              path,
            ),
          ),
        ),
      ),
    );
    const outgoing = vi.fn(async (config: InternalAxiosRequestConfig) => {
      if (config.method === "post") {
        const body: unknown = JSON.parse(String(config.data));
        if (typeof body !== "object" || body === null || !("commandId" in body))
          throw new Error("Expected a command");
        if (config.url?.endsWith("/deletion")) {
          items = [];
          return {
            config,
            status: 200,
            statusText: "OK",
            headers: new AxiosHeaders(),
            data: envelope(
              {
                commandId: body.commandId,
                operation: "deleteOwnComment",
                commentId,
                reportId: null,
                version: 2,
              },
              config.url,
            ),
          };
        }
        await viewer.promise;
        items = [
          {
            id: commentId,
            body: "تعليق محفوظ",
            authorName: "Reader",
            createdAt: timestamp,
            likeCount: 0,
            decoration: null,
            version: 1,
            isOwn: true,
            liked: false,
            likeVersion: 0,
            hasActiveReport: false,
          },
        ];
        return {
          config,
          status: 201,
          statusText: "Created",
          headers: new AxiosHeaders(),
          data: envelope(
            {
              commandId: body.commandId,
              operation: "createComment",
              commentId,
              reportId: null,
              version: 1,
            },
            path,
            201,
          ),
        };
      }
      return {
        config,
        status: 200,
        statusText: "OK",
        headers: new AxiosHeaders(),
        data: envelope(
          {
            target: { ...target, workId },
            items,
            pagination: pagination(items.length),
          },
          path,
        ),
      };
    });
    apiClient.defaults.adapter = outgoing;
    renderDiscussion(target);
    const field = await screen.findByRole("textbox", {
      name: "اكتب تعليقًا على الفصل",
    });
    const submit = screen.getByRole("button", { name: "إرسال تعليق" });
    fireEvent.click(submit);
    const correction = await screen.findByText("اكتب تعليقًا قبل الإرسال.");
    expect(field).toHaveFocus();
    expect(field).toHaveAttribute("aria-describedby", correction.id);
    expect(
      outgoing.mock.calls.filter(([request]) => request.method === "post"),
    ).toHaveLength(0);
    fireEvent.change(field, { target: { value: "س".repeat(1001) } });
    fireEvent.click(submit);
    expect(
      await screen.findByText("اختصر نص التعليق إلى ١٠٠٠ حرف أو أقل."),
    ).toBeInTheDocument();
    expect(field).toHaveValue("س".repeat(1001));
    expect(
      outgoing.mock.calls.filter(([request]) => request.method === "post"),
    ).toHaveLength(0);
    fireEvent.change(field, { target: { value: "تعليق محفوظ" } });
    fireEvent.click(submit);
    await waitFor(() => {
      expect(submit).toBeDisabled();
    });
    expect(screen.queryByText("نُشر تعليقك.")).toBeNull();
    viewer.resolve(undefined);
    expect(await screen.findByText("نُشر تعليقك.")).toBeInTheDocument();
    expect(
      await within(screen.getByRole("article")).findByText("تعليق محفوظ"),
    ).toBeInTheDocument();
    expect(
      outgoing.mock.calls
        .filter(([request]) => request.method === "post")
        .map(([request]) => request.url),
    ).toEqual([path]);
    const deleteButton = screen.getByRole("button", {
      name: "حذف",
    });
    deleteButton.focus();
    fireEvent.click(deleteButton);
    expect(await screen.findByText("حُذف تعليقك.")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByText("تعليق محفوظ")).toBeNull();
      expect(
        screen.getByRole("heading", { name: "تعليقات الفصل" }),
      ).toHaveFocus();
    });
    expect(
      outgoing.mock.calls.filter(([request]) =>
        request.url?.endsWith("/deletion"),
      ),
    ).toHaveLength(1);
  });

  it.each(["edit", "report"] as const)(
    "retains a %s draft while waiting for the reader to review the current revision",
    async (operation) => {
      const target = { kind: "work", workSlug: "reader-work" } as const;
      const row = {
        id: commentId,
        authorName: "Reader",
        body: "First revision",
        createdAt: timestamp,
        likeCount: 0,
        decoration: null,
      };
      const page = (items: unknown[]) => ({
        target: { ...target, workId },
        items,
        pagination: pagination(items.length),
      });
      const writes: unknown[] = [];
      let version = 1;
      vi.stubGlobal("fetch", (request: Request) =>
        Promise.resolve(
          Response.json(envelope(page([row]), new URL(request.url).pathname)),
        ),
      );
      apiClient.defaults.adapter = (config) => {
        const path = config.url ?? "";
        const viewer = {
          ...row,
          body: version === 1 ? row.body : "Second revision",
          version,
          isOwn: operation === "edit",
          liked: false,
          likeVersion: 0,
          hasActiveReport: false,
        };
        if (config.method === "get")
          return Promise.resolve({
            config,
            status: 200,
            statusText: "",
            headers: new AxiosHeaders(),
            data: envelope(page([viewer]), path),
          });
        const body: unknown = JSON.parse(String(config.data));
        writes.push(body);
        const commandId =
          body !== null && typeof body === "object" && "commandId" in body
            ? body.commandId
            : null;
        const status = operation === "edit" ? 200 : 201;
        return Promise.resolve({
          config,
          status,
          statusText: "",
          headers: new AxiosHeaders(),
          data: envelope(
            {
              commandId,
              operation: operation === "edit" ? "editComment" : "fileReport",
              commentId,
              reportId: operation === "report" ? chapterId : null,
              version: operation === "edit" ? 3 : 1,
            },
            path,
            status,
          ),
        });
      };
      const client = renderDiscussion(target);
      fireEvent.click(
        await screen.findByRole("button", {
          name: operation === "edit" ? "تعديل" : "إبلاغ",
        }),
      );
      const card = within(screen.getByRole("article"));
      const opener = card.getByRole("button", {
        name: operation === "edit" ? "تعديل" : "إبلاغ",
      });
      const cancel = card.getByRole("button", { name: "إلغاء" });
      cancel.focus();
      fireEvent.click(cancel);
      expect(opener).toHaveFocus();
      expect(card.queryByRole("textbox")).toBeNull();
      fireEvent.click(opener);
      const field = card.getByRole("textbox", {
        name: operation === "edit" ? "تعديل التعليق" : "وصف البلاغ",
      });
      fireEvent.change(field, { target: { value: "Retained draft" } });
      if (operation === "report")
        fireEvent.change(card.getByRole("combobox"), {
          target: { value: "spam" },
        });
      version = 2;
      await act(async () => {
        await client.refetchQueries({ queryKey: ["community", "viewer"] });
      });
      const submit = card.getByRole("button", {
        name: operation === "edit" ? "حفظ التعديل" : "إرسال البلاغ",
      });
      expect(await card.findByText("Second revision")).toBeInTheDocument();
      expect(submit).toBeDisabled();
      const form = field.closest("form");
      if (form === null) throw new Error("Expected an inline discussion form");
      fireEvent.submit(form);
      expect(writes).toEqual([]);
      expect(field).toHaveValue("Retained draft");
      fireEvent.click(card.getByRole("button", { name: "راجعت أحدث نسخة" }));
      submit.focus();
      fireEvent.click(submit);
      expect(
        await card.findByText(
          operation === "edit" ? "حُفظ تعديلك." : "أُرسل البلاغ للمراجعة.",
        ),
      ).toBeInTheDocument();
      expect(card.queryByRole("textbox")).toBeNull();
      if (operation === "report")
        expect(card.getByRole("status")).toHaveFocus();
      else
        expect(screen.getByRole("article")).toContainElement(
          document.activeElement as HTMLElement,
        );
      expect(writes).toMatchObject([
        operation === "edit"
          ? { expectedVersion: 2, text: "Retained draft" }
          : {
              expectedVersion: 2,
              reason: "spam",
              description: "Retained draft",
            },
      ]);
    },
  );

  it.each([
    ["write-denied", "work"],
    ["write-denied", "chapter"],
    ["refresh-failed", "work"],
  ] as const)(
    "keeps public rows and shows reader recovery when %s for a %s",
    async (failure, kind) => {
      const target: DiscussionTargetInput =
        kind === "work"
          ? { kind, workSlug: "reader-work" }
          : { kind, workSlug: "reader-work", chapterId };
      if (kind === "chapter") route.pathname = "/story/reader-work/chapter/17";
      const row = {
        id: commentId,
        authorName: "Reader",
        body: "Current public row",
        createdAt: timestamp,
        likeCount: 0,
        decoration: null,
      };
      const page = (items: unknown[]) => ({
        target: { ...target, workId },
        items,
        pagination: pagination(items.length),
      });
      vi.stubGlobal("fetch", (request: Request) =>
        Promise.resolve(
          Response.json(envelope(page([row]), new URL(request.url).pathname)),
        ),
      );
      let failRead = false;
      let writes = 0;
      apiClient.defaults.adapter = (config) =>
        Promise.resolve().then(() => {
          if (config.method === "post") {
            writes += 1;
            throw new AxiosError(
              "Denied",
              "ERR_BAD_REQUEST",
              config,
              undefined,
              {
                config,
                status: 401,
                statusText: "Unauthorized",
                headers: new AxiosHeaders(),
                data: {
                  statusCode: 401,
                  success: false,
                  code: "UNAUTHORIZED",
                  requestId: "comment-test",
                  message: "Unauthorized",
                  timestamp,
                  path: config.url,
                },
              },
            );
          }
          if (failRead)
            throw new AxiosError("Unavailable", "ERR_NETWORK", config);
          return {
            config,
            status: 200,
            statusText: "OK",
            headers: new AxiosHeaders(),
            data: envelope(page([]), config.url ?? ""),
          };
        });
      const client = renderDiscussion(target);
      const field = await screen.findByRole("textbox");
      fireEvent.change(field, { target: { value: "Eligible draft" } });
      if (failure === "write-denied") {
        fireEvent.click(screen.getByRole("button", { name: "إرسال تعليق" }));
        expect(
          await screen.findByRole("link", { name: "سجّل الدخول للمتابعة." }),
        ).toHaveAttribute(
          "href",
          kind === "chapter"
            ? "/auth/login?returnTo=%2Fstory%2Freader-work%2Fchapter%2F17"
            : "/auth/login",
        );
        expect(screen.queryByRole("textbox")).toBeNull();
      } else {
        failRead = true;
        await act(async () => {
          await client.refetchQueries({ queryKey: ["community", "viewer"] });
        });
        await waitFor(() =>
          expect(
            screen.getByRole("button", { name: "إرسال تعليق" }),
          ).toBeDisabled(),
        );
        expect(field).toHaveValue("Eligible draft");
        expect(
          screen.queryByText("لا توجد تعليقات على هذا المحتوى بعد."),
        ).toBeNull();
      }
      expect(await screen.findByText("Current public row")).toBeInTheDocument();
      failRead = false;
      fireEvent.click(
        await screen.findByRole("button", { name: "إعادة المحاولة" }),
      );
      await waitFor(() =>
        expect(
          screen.getByRole("button", { name: "إرسال تعليق" }),
        ).toBeEnabled(),
      );
      expect(screen.getByRole("textbox")).toHaveValue(
        failure === "write-denied" ? "" : "Eligible draft",
      );
      expect(writes).toBe(failure === "write-denied" ? 1 : 0);
    },
  );

  it("keeps public discussion available and retries a viewer-only error", async () => {
    const target = { kind: "work", workSlug: "reader-work" } as const;
    const row = {
      id: commentId,
      authorName: "Reader",
      body: "Public discussion",
      createdAt: timestamp,
      likeCount: 0,
      decoration: null,
    };
    const page = (items: unknown[]) => ({
      target: { ...target, workId },
      items,
      pagination: pagination(items.length),
    });
    vi.stubGlobal("fetch", (request: Request) =>
      Promise.resolve(
        Response.json(envelope(page([row]), new URL(request.url).pathname)),
      ),
    );
    let available = false;
    apiClient.defaults.adapter = (config) => {
      if (!available)
        return Promise.reject(
          new AxiosError("Viewer unavailable", "ERR_NETWORK"),
        );
      return Promise.resolve({
        config,
        status: 200,
        statusText: "",
        headers: new AxiosHeaders(),
        data: envelope(
          page([
            {
              ...row,
              version: 1,
              isOwn: true,
              liked: false,
              likeVersion: 0,
              hasActiveReport: false,
            },
          ]),
          config.url ?? "",
        ),
      });
    };
    renderDiscussion(target);
    expect(await screen.findByText(row.body)).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).toBeNull();
    available = true;
    fireEvent.click(
      await screen.findByRole("button", { name: "إعادة المحاولة" }),
    );
    expect(
      await screen.findByRole("textbox", { name: "اكتب تعليقًا على العمل" }),
    ).toBeInTheDocument();
  });
});
