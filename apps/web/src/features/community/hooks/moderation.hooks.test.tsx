import {
  type AdminCommentDetail,
  type AdminReportSummary,
  type AuthUserData,
  communityCommandParamsSchema,
  resolveReportsInputSchema,
  setVisibilityInputSchema,
} from "@fury/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import {
  AxiosError,
  AxiosHeaders,
  type InternalAxiosRequestConfig,
} from "axios";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AUTH_SESSION_QUERY_KEY } from "@/features/auth/hooks/auth.hooks";
import { rotateAuthGeneration } from "@/features/auth/hooks/auth.session-generation";
import { useDiscussion, useDiscussionActions } from "./community.hooks";
import { apiClient } from "@/services/api/api-client";
import { communityKeys } from "../model/community.keys";
import {
  useModerationActions,
  useModerationDetail,
  useModerationDraft,
  useModerationQueue,
} from "./moderation.hooks";

const timestamp = "2026-11-25T08:00:00.000Z";
const account: AuthUserData = {
  user: {
    id: "a0481426-b5eb-46a0-8c3b-8dc294d10549",
    role: "ADMIN",
    status: "ACTIVE",
    email: "admin@example.test",
    fullName: "Moderator",
    emailVerifiedAt: timestamp,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
};
const person = { id: account.user.id, name: account.user.fullName };
const commentId = "5550a760-1444-450f-809c-33fda5ac7b06";
const reportIds = [
  "8b67a02e-fd49-484a-9d6d-cdd01ac14fb8",
  "8124c301-6a6d-499f-88d6-39ecd26963e2",
  "290abff0-bbae-401a-a103-5f35ee36e1a3",
] as const;
const detail: AdminCommentDetail = {
  comment: {
    id: commentId,
    version: 1,
    visibility: "visible",
    body: "Protected comment",
    createdAt: timestamp,
    updatedAt: timestamp,
    author: person,
    work: {
      id: "7c4faf9a-ef80-40ba-af0c-2a3871f43a18",
      slug: "sample-work",
      title: "Sample Work",
    },
    chapter: null,
    likeCount: 0,
    reportCount: 2,
  },
  hiddenReason: null,
};
const report = (id: string): AdminReportSummary => ({
  id,
  commentId,
  version: 1,
  status: "open",
  reason: "spam",
  createdAt: timestamp,
  reporter: { id: `e0${id.slice(2)}`, name: "Reader" },
  author: person,
  work: detail.comment.work,
  chapter: null,
  snippet: "Report-time comment",
});
const adapter = apiClient.defaults.adapter;

function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  client.setQueryData(AUTH_SESSION_QUERY_KEY, account);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
}
const metadata = (page: number, total: number) => ({
  page,
  limit: 8,
  total,
  totalPages: Math.ceil(total / 8),
  hasNextPage: page < Math.ceil(total / 8),
  hasPreviousPage: page > 1,
});
const wire = (config: InternalAxiosRequestConfig, data: unknown) => ({
  config,
  status: 200,
  statusText: "OK",
  headers: new AxiosHeaders(),
  data: {
    success: true,
    statusCode: 200,
    message: "OK",
    data,
    requestId: "request",
    timestamp,
    path: config.url ?? "",
  },
});
const deny = (config: InternalAxiosRequestConfig, status: 403 | 409) =>
  new AxiosError("Rejected", "ERR_BAD_REQUEST", config, undefined, {
    config,
    status,
    statusText: "Rejected",
    headers: new AxiosHeaders(),
    data: {
      success: false,
      statusCode: status,
      code: status === 403 ? "FORBIDDEN" : "COMMUNITY_STALE",
      message: "Server-only detail",
      requestId: "request",
      timestamp,
      path: config.url ?? "",
    },
  });

beforeEach(() => {
  sessionStorage.clear();
  rotateAuthGeneration();
});
afterEach(() => {
  vi.unstubAllGlobals();
  if (adapter !== undefined) apiClient.defaults.adapter = adapter;
});

describe("moderation access", () => {
  it.each(
    (
      [
        "setVisibility",
        "startReview",
        "dismissReport",
        "resolveReports",
      ] as const
    ).flatMap((operation) =>
      (["committed", "closed"] as const).map((state) => ({ operation, state })),
    ),
  )(
    "recovers a detached $operation $state result by original key",
    async ({ operation, state }) => {
      const { wrapper } = setup();
      const sent = Promise.withResolvers<string>();
      const closure = Promise.withResolvers<undefined>();
      const release = Promise.withResolvers<undefined>();
      const context =
        operation === "setVisibility"
          ? { kind: "comment" as const, id: commentId }
          : { kind: "report" as const, id: reportIds[0] };
      const submit = (actions: ReturnType<typeof useModerationActions>) => {
        switch (operation) {
          case "setVisibility":
            return actions.setVisibility(commentId, {
              visibility: "hidden",
              expectedVersion: 1,
            });
          case "startReview":
            return actions.startReview(reportIds[0], { expectedVersion: 1 });
          case "dismissReport":
            return actions.dismissReport(reportIds[0], { expectedVersion: 1 });
          case "resolveReports":
            return actions.resolveReports(commentId, {
              outcome: "no_violation",
              reviewed: [{ reportId: reportIds[0], version: 1 }],
            });
        }
      };
      const ack = (commandId: string) => ({
        commandId,
        operation,
        commentId,
        reportId: operation === "setVisibility" ? null : reportIds[0],
        version: 2,
      });
      const transport = vi.fn(async (request: InternalAxiosRequestConfig) => {
        const ending = request.url?.split("/").at(-1) ?? "";
        if (request.method === "get") {
          return wire(
            request,
            state === "closed"
              ? { state, commandId: ending, operation }
              : { state, ack: ack(ending) },
          );
        }
        if (ending === "closure") {
          closure.resolve(undefined);
          await release.promise;
          return wire(request, {
            state: "closed",
            commandId: request.url?.split("/").at(-2),
            operation,
          });
        }
        const { commandId } = communityCommandParamsSchema
          .loose()
          .parse(JSON.parse(String(request.data)));
        sent.resolve(commandId);
        if (state === "closed")
          throw new AxiosError("Reply lost", "ERR_NETWORK", request);
        await release.promise;
        return wire(request, ack(commandId));
      });
      apiClient.defaults.adapter = transport;
      const original = renderHook(() => useModerationActions(context), {
        wrapper,
      });
      const sending = submit(original.result.current);
      const uncertain = expect(sending).rejects.toMatchObject({
        code: state === "closed" ? "TRANSPORT_FAILURE" : "ACCESS_CHANGED",
      });
      const key = await sent.promise;
      let detached = uncertain;
      if (state === "closed") {
        await uncertain;
        detached = expect(
          original.result.current.closeAttempt(key),
        ).rejects.toMatchObject({ code: "ACCESS_CHANGED" });
        await closure.promise;
      }
      original.unmount();
      const replacement = renderHook(() => useModerationActions(context), {
        wrapper,
      });
      await act(async () => {
        release.resolve(undefined);
        await detached;
      });
      expect(replacement.result.current.pending).toMatchObject([
        { commandId: key, busy: false },
      ]);
      await expect(submit(replacement.result.current)).rejects.toMatchObject({
        code: "PENDING_COMMAND",
      });
      await act(async () => {
        await expect(
          replacement.result.current.readReceipt(key),
        ).resolves.toEqual(
          state === "closed"
            ? { state, commandId: key, operation }
            : { state, ack: ack(key) },
        );
      });
      expect(replacement.result.current.pending).toEqual([]);
      expect(transport).toHaveBeenCalledTimes(state === "closed" ? 3 : 2);
    },
  );

  it.each([
    "createComment",
    "editComment",
    "deleteOwnComment",
    "setLike",
    "fileReport",
  ] as const)(
    "refreshes only the affected moderation records after %s",
    async (operation) => {
      const { client, wrapper } = setup();
      client.setDefaultOptions({
        queries: { retry: false, staleTime: 30_000 },
      });
      const target = {
        kind: "work",
        workSlug: detail.comment.work.slug,
      } as const;
      const input = { expectedVersion: 1 };
      const filingId = reportIds[0];
      const unrelatedId = reportIds[1];
      let persisted = false;
      let commandId = "";
      const ack = () => ({
        commandId,
        operation,
        commentId,
        reportId: operation === "fileReport" ? filingId : null,
        version: 2,
      });
      const transport = vi.fn((config: InternalAxiosRequestConfig) => {
        if (config.url?.endsWith("/reports/search")) {
          const rows =
            persisted && operation === "fileReport" ? [report(filingId)] : [];
          return Promise.resolve(
            wire(config, {
              items: rows,
              pagination: metadata(1, rows.length),
              totals: {
                open: rows.length,
                underReview: 0,
                resolved: 0,
                dismissed: 0,
              },
            }),
          );
        }
        if (config.method === "get")
          return Promise.resolve(
            wire(config, { state: "committed", ack: ack() }),
          );
        commandId = communityCommandParamsSchema
          .loose()
          .parse(JSON.parse(String(config.data))).commandId;
        persisted = true;
        if (operation === "fileReport")
          return Promise.reject(
            new AxiosError("Response lost", "ERR_NETWORK", config),
          );
        const status = operation === "createComment" ? 201 : 200;
        const response = wire(config, ack());
        return Promise.resolve({
          ...response,
          status,
          data: { ...response.data, statusCode: status },
        });
      });
      apiClient.defaults.adapter = transport;
      const renderQueue = () =>
        renderHook(
          () => useModerationQueue({ kind: "reports", filter: { page: 1 } }),
          { wrapper },
        );
      const queue = renderQueue();
      await waitFor(() => {
        expect(queue.result.current.data?.page.items).toEqual([]);
      });
      queue.unmount();
      const actions = renderHook(() => useDiscussionActions(target), {
        wrapper,
      });
      const scope = actions.result.current.scope;
      if (scope === null)
        throw new Error("Expected an authorized moderator session");
      const comments = communityKeys.queue(scope, "comments", "comments", 1);
      const choices = communityKeys.queue(scope, "choices", "choices", 1);
      const comment = communityKeys.detail(scope, "comment", commentId, 1);
      const siblingReport = communityKeys.detail(
        scope,
        "report",
        reportIds[2],
        1,
      );
      const unrelated = communityKeys.detail(scope, "comment", unrelatedId, 1);
      const otherSession = communityKeys.detail(
        "other session",
        "comment",
        commentId,
        1,
      );
      for (const key of [comments, choices])
        client.setQueryData(key, { value: { page: { items: [] } }, issued: 1 });
      for (const key of [comment, unrelated, otherSession])
        client.setQueryData(key, {
          value: { kind: "comment", detail },
          issued: 1,
        });
      client.setQueryData(siblingReport, {
        value: {
          kind: "report",
          detail: {
            report: report(reportIds[2]),
          },
        },
      });
      await act(async () => {
        const current = actions.result.current;
        switch (operation) {
          case "createComment":
            await current.createComment({ text: "Comment" });
            break;
          case "editComment":
            await current.editComment(commentId, { ...input, text: "Edit" });
            break;
          case "deleteOwnComment":
            await current.deleteOwnComment(commentId, input);
            break;
          case "setLike":
            await current.setLike(commentId, {
              liked: true,
              expectedLikeVersion: 0,
            });
            break;
          case "fileReport":
            await expect(
              current.fileReport(commentId, { ...input, reason: "spam" }),
            ).rejects.toMatchObject({ certainty: "uncertain" });
            await current.readReceipt(commandId);
            break;
        }
      });
      expect(client.getQueryState(comments)?.isInvalidated).toBe(true);
      expect(client.getQueryState(choices)?.isInvalidated).toBe(
        operation === "createComment",
      );
      expect(client.getQueryState(comment)?.isInvalidated).toBe(true);
      expect(client.getQueryState(siblingReport)?.isInvalidated).toBe(true);
      expect(client.getQueryState(unrelated)?.isInvalidated).toBe(false);
      expect(client.getQueryState(otherSession)?.isInvalidated).toBe(false);
      const reopened = renderQueue();
      await waitFor(() => {
        expect(
          reopened.result.current.data?.page.items.map(({ id }) => id),
        ).toEqual(operation === "fileReport" ? [filingId] : []);
      });
      expect(
        transport.mock.calls.filter(
          ([config]) =>
            !config.url?.includes("/admin/") && config.method !== "get",
        ),
      ).toHaveLength(1);
      expect(
        transport.mock.calls.filter(([config]) =>
          config.url?.endsWith("/reports/search"),
        ),
      ).toHaveLength(operation === "fileReport" ? 2 : 1);
    },
  );
  it.each(["hide", "resolution receipt"] as const)(
    "retires cached public and private rows after a confirmed %s",
    async (mode) => {
      const { wrapper } = setup();
      const target = {
        kind: "work",
        workSlug: detail.comment.work.slug,
      } as const;
      const row = {
        id: commentId,
        body: detail.comment.body,
        authorName: person.name,
        createdAt: timestamp,
        likeCount: 0,
        decoration: null,
      };
      const sibling = { ...row, id: reportIds[0], body: "Unrelated row" };
      const projection = (viewer: boolean, includesHidden: boolean) => ({
        target: { ...target, workId: detail.comment.work.id },
        items: (includesHidden ? [row, sibling] : [sibling]).map((comment) =>
          viewer
            ? {
                ...comment,
                version: 1,
                isOwn: false,
                liked: false,
                likeVersion: 0,
                hasActiveReport: false,
              }
            : comment,
        ),
        pagination: { ...metadata(1, includesHidden ? 2 : 1), limit: 25 },
      });
      let phase: "initial" | "old" | "failed" | "restored" = "initial";
      const olderReads = Promise.withResolvers<undefined>();
      const readsStarted = Promise.withResolvers<undefined>();
      let waiting = 0;
      const read = async (viewer: boolean, path: string) => {
        if (phase === "old") {
          if (++waiting === 2) readsStarted.resolve(undefined);
          await olderReads.promise;
          return projection(viewer, true);
        }
        if (phase === "failed")
          throw new AxiosError("List unavailable", "ERR_NETWORK");
        const page = projection(viewer, true);
        return {
          ...page,
          target: { ...page.target, workSlug: path.split("/").at(-2) },
        };
      };
      vi.stubGlobal("fetch", async (request: Request) => {
        const path = new URL(request.url).pathname;
        return Response.json({
          success: true,
          statusCode: 200,
          message: "OK",
          data: await read(false, path),
          requestId: "request",
          timestamp,
          path,
        });
      });
      let commandId = "";
      apiClient.defaults.adapter = async (config) => {
        const path = config.url ?? "";
        if (path.endsWith("/comments"))
          return wire(config, await read(true, path));
        if (path.includes("/me/commands/")) {
          expect(path.split("/").at(-1)).toBe(commandId);
          phase = "failed";
          return wire(config, {
            state: "committed",
            ack: {
              commandId,
              operation: "resolveReports",
              commentId,
              reportId: reportIds[0],
              version: 2,
            },
          });
        }
        if (path.endsWith("/resolutions")) {
          commandId = resolveReportsInputSchema.parse(
            JSON.parse(String(config.data)),
          ).commandId;
          throw new AxiosError("Reply lost", "ERR_NETWORK");
        }
        const input = setVisibilityInputSchema.parse(
          JSON.parse(String(config.data)),
        );
        phase = input.visibility === "hidden" ? "failed" : "restored";
        return wire(config, {
          commandId: input.commandId,
          operation: "setVisibility",
          commentId,
          reportId: null,
          version: 2,
        });
      };
      const view = renderHook(
        () => ({
          reads: useDiscussion(target),
          actions: useModerationActions(),
        }),
        { wrapper },
      );
      await waitFor(() => {
        expect(
          view.result.current.reads.viewer.data?.items.map(({ id }) => id),
        ).toEqual([commentId, sibling.id]);
      });
      await waitFor(() => {
        expect(view.result.current.reads.public.data?.items).toHaveLength(2);
      });
      phase = "old";
      act(() => {
        void view.result.current.reads.viewer.refetch();
        void view.result.current.reads.public.refetch();
      });
      await readsStarted.promise;
      await act(async () => {
        if (mode === "hide") {
          await view.result.current.actions.setVisibility(commentId, {
            visibility: "hidden",
            expectedVersion: 1,
          });
        } else {
          await expect(
            view.result.current.actions.resolveReports(commentId, {
              outcome: "comment_hidden",
              expectedCommentVersion: 1,
              reviewed: [{ reportId: reportIds[0], version: 1 }],
            }),
          ).rejects.toMatchObject({ certainty: "uncertain" });
          await view.result.current.actions.readReceipt(commandId);
        }
        olderReads.resolve(undefined);
      });
      await waitFor(() => {
        expect(view.result.current.reads.public.isError).toBe(true);
      });
      expect(
        view.result.current.reads.viewer.data?.items.map(({ id }) => id),
      ).toEqual([sibling.id]);
      await act(async () => {
        await view.result.current.actions.setVisibility(commentId, {
          visibility: "visible",
          expectedVersion: 2,
        });
      });
      await act(async () => {
        await view.result.current.reads.viewer.refetch();
        await view.result.current.reads.public.refetch();
      });
      expect(
        view.result.current.reads.viewer.data?.items.map(({ id }) => id),
      ).toEqual([commentId, sibling.id]);
    },
  );

  it.each(["before", "after"] as const)(
    "keeps denial when a successful read started %s the denied request",
    async (order) => {
      const { client, wrapper } = setup();
      const older = Promise.withResolvers<undefined>();
      const requested = Promise.withResolvers<undefined>();
      const denyReply = Promise.withResolvers<undefined>();
      const denialRequested = Promise.withResolvers<undefined>();
      let block = false;
      let holdComment = false;
      const transport = vi.fn(async (config: InternalAxiosRequestConfig) => {
        if (config.url?.endsWith("/history") === true) {
          if (block) {
            denialRequested.resolve(undefined);
            await denyReply.promise;
            throw deny(config, 403);
          }
          return wire(config, { items: [], pagination: metadata(1, 0) });
        }
        if (holdComment) {
          requested.resolve(undefined);
          await older.promise;
        }
        return wire(config, detail);
      });
      apiClient.defaults.adapter = transport;

      const hooks = renderHook(
        () => ({
          comment: useModerationDetail({ kind: "comment", id: commentId }),
          history: useModerationDetail({
            kind: "history",
            id: commentId,
            page: 1,
          }),
          actions: useModerationActions({ kind: "comment", id: commentId }),
        }),
        { wrapper },
      );
      await waitFor(() => {
        expect(hooks.result.current.comment.data).toMatchObject({ detail });
        expect(hooks.result.current.history.data).toBeDefined();
      });
      holdComment = true;
      block = true;
      let late: Promise<void> | undefined;
      let denial: Promise<void> | undefined;
      await act(async () => {
        if (order === "after") {
          denial = hooks.result.current.history.refetch();
          await denialRequested.promise;
        }
        late = hooks.result.current.comment.refetch();
        await requested.promise;
        if (order === "before") {
          denial = hooks.result.current.history.refetch();
          await denialRequested.promise;
        }
        denyReply.resolve(undefined);
        await denial;
      });
      expect(hooks.result.current.comment.data).toBeUndefined();
      expect(hooks.result.current.actions.scope).toBeNull();
      await act(async () => {
        older.resolve(undefined);
        await late;
      });
      expect(hooks.result.current.comment.data).toBeUndefined();
      await expect(
        hooks.result.current.actions.setVisibility(commentId, {
          visibility: "hidden",
          expectedVersion: 1,
        }),
      ).rejects.toMatchObject({ code: "ACCESS_CHANGED" });
      expect(
        transport.mock.calls.some(([request]) => request.method === "put"),
      ).toBe(false);
      holdComment = false;
      await act(async () => {
        await hooks.result.current.comment.refetch();
      });
      await waitFor(() => {
        expect(hooks.result.current.comment.data).toMatchObject({ detail });
      });
      act(() => {
        client.setQueryData(AUTH_SESSION_QUERY_KEY, {
          user: { ...account.user, role: "USER" },
        });
      });
      expect(hooks.result.current.comment.data).toBeUndefined();
      expect(hooks.result.current.actions.scope).toBeNull();
    },
  );

  it("distinguishes report filters and pages without copying protected search text into keys", async () => {
    const { client, wrapper } = setup();
    const queries: unknown[] = [];
    const transport = vi.fn((config: InternalAxiosRequestConfig) => {
      const input: unknown = JSON.parse(String(config.data));
      queries.push(input);
      if (
        typeof input !== "object" ||
        input === null ||
        !("page" in input) ||
        typeof input.page !== "number"
      ) {
        throw new Error("Expected a report search");
      }
      return Promise.resolve(
        wire(config, {
          items: input.page === 1 ? [report(reportIds[0])] : [],
          pagination: metadata(input.page, 1),
          totals: { open: 1, underReview: 0, resolved: 0, dismissed: 0 },
        }),
      );
    });
    apiClient.defaults.adapter = transport;
    const queue = renderHook(
      ({ page, q }) =>
        useModerationQueue({ kind: "reports", filter: { commentId, page, q } }),
      {
        wrapper,
        initialProps: { page: 1, q: "private report evidence A" },
      },
    );
    await waitFor(() => {
      expect(queue.result.current.data?.page.items).toHaveLength(1);
    });
    queue.rerender({ page: 2, q: "private report evidence A" });
    await waitFor(() => {
      expect(queue.result.current.data?.page.pagination.page).toBe(2);
    });
    expect(queue.result.current.data?.page.items).toEqual([]);
    queue.rerender({ page: 1, q: "private report evidence B" });
    await waitFor(() => {
      expect(queries).toEqual([
        { commentId, page: 1, q: "private report evidence A" },
        { commentId, page: 2, q: "private report evidence A" },
        { commentId, page: 1, q: "private report evidence B" },
      ]);
    });
    const keys = client
      .getQueryCache()
      .getAll()
      .map(({ queryKey }) => queryKey);
    expect(JSON.stringify(keys)).not.toContain("private report evidence");
  });

  it.each(["stale", "malformed"] as const)(
    "keeps the reviewed pair through an arrival and handles a %s resolution without a secondary hide",
    async (failure) => {
      const { client, wrapper } = setup();
      const stopped = Promise.withResolvers<undefined>();
      const begin = Promise.withResolvers<undefined>();
      let rows = reportIds.slice(0, 2).map(report);
      const resolutions: ReturnType<typeof resolveReportsInputSchema.parse>[] =
        [];
      const transport = vi.fn(async (config: InternalAxiosRequestConfig) => {
        if (config.url?.endsWith("/reports/search") === true) {
          return wire(config, {
            items: rows,
            pagination: metadata(1, rows.length),
            totals: {
              open: rows.length,
              underReview: 0,
              resolved: 0,
              dismissed: 0,
            },
          });
        }
        const command = resolveReportsInputSchema.parse(
          JSON.parse(String(config.data)),
        );
        resolutions.push(command);
        begin.resolve(undefined);
        await stopped.promise;
        if (failure === "stale") throw deny(config, 409);
        return wire(config, {
          commandId: command.commandId,
          operation: "resolveReports",
          commentId,
          reportId: reportIds[0],
          version: 1,
        });
      });
      apiClient.defaults.adapter = transport;
      const scope = { kind: "comment", id: commentId } as const;
      const hooks = renderHook(
        () => ({
          actions: useModerationActions(scope),
          draft: useModerationDraft(scope, "resolution"),
          queue: useModerationQueue({
            kind: "reports",
            filter: { page: 1, commentId },
          }),
        }),
        { wrapper },
      );
      await waitFor(() => {
        expect(hooks.result.current.queue.data?.page.items).toHaveLength(2);
      });
      const reviewed = rows.map(({ id, version }) => ({
        reportId: id,
        version,
      }));
      act(() => {
        hooks.result.current.draft.setValue("Private resolution note");
      });
      const submitted = hooks.result.current.actions.resolveReports(commentId, {
        reviewed,
        note: hooks.result.current.draft.value,
        outcome: "comment_hidden",
        expectedCommentVersion: 1,
      });
      const rejection = expect(submitted).rejects.toMatchObject({
        code: failure === "stale" ? "COMMUNITY_STALE" : "INVALID_RESPONSE",
        certainty: failure === "stale" ? "rejected" : "uncertain",
      });
      await act(async () => {
        await begin.promise;
        rows = reportIds.map(report);
        await hooks.result.current.queue.refetch();
      });
      await waitFor(() => {
        expect(hooks.result.current.queue.data?.page.items).toHaveLength(3);
      });
      await act(async () => {
        stopped.resolve(undefined);
        await rejection;
      });
      expect(resolutions).toHaveLength(1);
      expect(resolutions[0]?.reviewed.map(({ reportId }) => reportId)).toEqual(
        reportIds.slice(0, 2),
      );
      expect(
        transport.mock.calls.some(([request]) =>
          request.url?.endsWith("/visibility"),
        ),
      ).toBe(false);
      expect(hooks.result.current.draft.value).toBe("Private resolution note");
      expect(hooks.result.current.actions.pending).toHaveLength(
        failure === "stale" ? 0 : 1,
      );
      act(() => {
        client.setQueryData(AUTH_SESSION_QUERY_KEY, {
          user: { ...account.user, role: "USER" },
        });
      });
      expect(hooks.result.current.draft.value).toBe("");
      expect(hooks.result.current.actions.pending).toEqual([]);
    },
  );
});
