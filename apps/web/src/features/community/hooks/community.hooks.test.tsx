import {
  communityAckSchema,
  communityCommandParamsSchema,
  type AuthUserData,
  type CommunityAck,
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
import {
  AUTH_GENERATION_STORAGE_KEY,
  getAuthGeneration,
  rotateAuthGeneration,
} from "@/features/auth/hooks/auth.session-generation";
import { apiClient, clearAccessToken } from "@/services/api/api-client";

import { useDiscussion, useDiscussionActions } from "./community.hooks";

const target = { kind: "work", workSlug: "sample-work" } as const;
const timestamp = "2026-11-25T08:00:00.000Z";
const commentId = "be3e9354-56eb-4380-9768-39fb60bd1703";
const pendingStorageKey = "fury.community-pending.v1";
const defaultAdapter = apiClient.defaults.adapter;
const account: AuthUserData = {
  user: {
    id: "e14fc996-a06f-460f-95ed-27acc91a0705",
    role: "USER",
    status: "ACTIVE",
    email: "reader@example.test",
    fullName: "Reader",
    emailVerifiedAt: timestamp,
    createdAt: timestamp,
    updatedAt: timestamp,
  },
};

const harness = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  client.setQueryData(AUTH_SESSION_QUERY_KEY, account);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
};

const wire = (
  config: InternalAxiosRequestConfig,
  data: unknown,
  statusCode = 200,
) => ({
  config,
  status: statusCode,
  statusText: "OK",
  headers: new AxiosHeaders(),
  data: {
    success: true,
    statusCode,
    message: "OK",
    data,
    requestId: "request",
    timestamp,
    path: config.url ?? "",
  },
});
const created = (commandId: string): CommunityAck => ({
  commandId,
  operation: "createComment",
  commentId,
  reportId: null,
  version: 1,
});
const bodyOf = (
  request: InternalAxiosRequestConfig,
): { commandId: string; text: string } => {
  const body: unknown = JSON.parse(String(request.data));
  if (
    typeof body !== "object" ||
    body === null ||
    !("commandId" in body) ||
    typeof body.commandId !== "string" ||
    !("text" in body) ||
    typeof body.text !== "string"
  )
    throw new Error("Expected a create request");
  return { commandId: body.commandId, text: body.text };
};
const lost = () => new AxiosError("No reply", "ERR_NETWORK");

beforeEach(() => {
  sessionStorage.clear();
  rotateAuthGeneration();
});
afterEach(() => {
  if (defaultAdapter !== undefined) apiClient.defaults.adapter = defaultAdapter;
  vi.unstubAllGlobals();
  clearAccessToken();
});

describe("discussion recovery", () => {
  it("keeps a denied session fenced from cached account updates and former write handlers", async () => {
    const { client, wrapper } = harness();
    const create = vi.fn();
    let authorize = false;
    apiClient.defaults.adapter = (config) => {
      if (config.url === "/auth/refresh") {
        if (authorize)
          return Promise.resolve(
            wire(config, {
              ...account,
              tokens: { accessToken: "test-session" },
            }),
          );
        const response = wire(config, undefined, 403);
        const { data: _data, ...envelope } = response.data;
        return Promise.reject(
          new AxiosError(
            "Session denied",
            "ERR_BAD_REQUEST",
            config,
            undefined,
            {
              ...response,
              data: { ...envelope, success: false, code: "FORBIDDEN" },
            },
          ),
        );
      }
      if (config.url === "/users/me")
        return Promise.resolve(wire(config, account));
      create(config);
      return Promise.reject(lost());
    };
    const { result } = renderHook(() => useDiscussionActions(target), {
      wrapper,
    });
    await waitFor(() => {
      expect(result.current.scope).not.toBeNull();
    });
    const actions = result.current;
    const oldSend = actions.createComment.bind(actions);
    await act(() =>
      client.refetchQueries({ queryKey: AUTH_SESSION_QUERY_KEY }),
    );
    await waitFor(() => {
      expect(result.current.scope).toBeNull();
    });
    act(() => {
      client.setQueryData(AUTH_SESSION_QUERY_KEY, { ...account });
    });
    expect(result.current.scope).toBeNull();
    await expect(oldSend({ text: "Retired draft" })).rejects.toMatchObject({
      code: "ACCESS_CHANGED",
    });
    expect(create).not.toHaveBeenCalled();

    authorize = true;
    await act(() =>
      client.refetchQueries({ queryKey: AUTH_SESSION_QUERY_KEY }),
    );
    await waitFor(() => {
      expect(result.current.scope).not.toBeNull();
    });
    await expect(oldSend({ text: "Retired draft" })).rejects.toMatchObject({
      code: "ACCESS_CHANGED",
    });
    expect(create).not.toHaveBeenCalled();
  });

  it.each(["public", "viewer", "create"] as const)(
    "withdraws both projections after %s confirms target withdrawal",
    async (deniedProjection) => {
      const { wrapper } = harness();
      const { data: emptyPage } = {
        data: {
          target: { ...target, workId: commentId },
          items: [],
          pagination: {
            page: 1,
            limit: 25,
            total: 0,
            totalPages: 0,
            hasNextPage: false,
            hasPreviousPage: false,
          },
        },
      };
      const responseGate = Promise.withResolvers<undefined>();
      const lateStarted = Promise.withResolvers<undefined>();
      let withdraw = false;
      let failReads = false;
      const read = async (projection: "public" | "viewer", path: string) => {
        if (!withdraw)
          return {
            status: 200,
            data: {
              success: true,
              statusCode: 200,
              message: "OK",
              data: emptyPage,
              requestId: "request",
              timestamp,
              path,
            },
          };
        if (failReads) throw lost();
        if (projection === deniedProjection) {
          return {
            status: 404,
            data: {
              success: false,
              statusCode: 404,
              code: "COMMUNITY_UNAVAILABLE",
              message: "Unavailable",
              requestId: "request",
              timestamp,
              path,
            },
          };
        }
        lateStarted.resolve(undefined);
        await responseGate.promise;
        return {
          status: 200,
          data: {
            success: true,
            statusCode: 200,
            message: "OK",
            data: emptyPage,
            requestId: "request",
            timestamp,
            path,
          },
        };
      };
      vi.stubGlobal("fetch", async (request: Request) => {
        const { data, status } = await read(
          "public",
          new URL(request.url).pathname,
        );
        return Response.json(data, { status });
      });
      const transport = vi.fn(async (config: InternalAxiosRequestConfig) => {
        const { status, data } =
          config.method === "post"
            ? {
                status: 404,
                data: {
                  success: false,
                  statusCode: 404,
                  code: "COMMUNITY_UNAVAILABLE",
                  message: "Unavailable",
                  requestId: "request",
                  timestamp,
                  path: config.url ?? "",
                },
              }
            : await read("viewer", config.url ?? "");
        const response = {
          config,
          status,
          statusText: "",
          headers: new AxiosHeaders(),
          data,
        };
        if (status === 404)
          throw new AxiosError(
            "Unavailable",
            "ERR_BAD_REQUEST",
            config,
            undefined,
            response,
          );
        return response;
      });
      apiClient.defaults.adapter = transport;
      const hooks = renderHook(
        () => ({
          reads: useDiscussion(target),
          actions: useDiscussionActions(target),
        }),
        { wrapper },
      );
      await waitFor(() => {
        expect(hooks.result.current.reads.public.data).toBeDefined();
        expect(hooks.result.current.reads.viewer.data).toBeDefined();
      });
      withdraw = true;
      let refresh: Promise<unknown> | undefined;
      await act(async () => {
        const { public: guest, viewer } = hooks.result.current.reads;
        refresh =
          deniedProjection === "public" ? viewer.refetch() : guest.refetch();
        await lateStarted.promise;
        if (deniedProjection === "create") {
          failReads = true;
          await expect(
            hooks.result.current.actions.createComment({ text: "Unavailable" }),
          ).rejects.toMatchObject({ code: "COMMUNITY_UNAVAILABLE" });
        } else {
          await (deniedProjection === "public"
            ? guest.refetch()
            : viewer.refetch());
        }
      });
      expect(hooks.result.current.reads.unavailable).toBe(true);
      expect(hooks.result.current.reads.public.data).toBeUndefined();
      expect(hooks.result.current.reads.viewer.data).toBeUndefined();
      await act(async () => {
        responseGate.resolve(undefined);
        await refresh;
      });
      expect(hooks.result.current.reads.public.data).toBeUndefined();
      expect(hooks.result.current.reads.viewer.data).toBeUndefined();
      await expect(
        hooks.result.current.actions.createComment({ text: "Unavailable" }),
      ).rejects.toMatchObject({ code: "ACCESS_CHANGED" });
      expect(
        transport.mock.calls.filter(([request]) => request.method === "post"),
      ).toHaveLength(deniedProjection === "create" ? 1 : 0);
      withdraw = false;
      await act(async () => {
        const { public: guest, viewer } = hooks.result.current.reads;
        await Promise.all([guest.refetch(), viewer.refetch()]);
      });
      await waitFor(() => {
        expect(hooks.result.current.reads.unavailable).toBe(false);
        expect(hooks.result.current.reads.viewer.data).toBeDefined();
      });
    },
  );

  it("allows only a deliberate identical retry after an unknown receipt, across concurrent mounts", async () => {
    const { wrapper, client } = harness();
    const first = renderHook(() => useDiscussionActions(target), { wrapper });
    const second = renderHook(() => useDiscussionActions(target), { wrapper });
    const dispatched = Promise.withResolvers<undefined>();
    const connection = Promise.withResolvers<undefined>();
    const submitted: ReturnType<typeof bodyOf>[] = [];
    const transport = vi.fn(async (config: InternalAxiosRequestConfig) => {
      if (config.method === "get") {
        return wire(config, {
          state: "unconfirmed",
          commandId: submitted[0]?.commandId,
        });
      }
      const body = bodyOf(config);
      submitted.push(body);
      if (submitted.length > 1)
        return wire(config, created(body.commandId), 201);
      dispatched.resolve(undefined);
      await connection.promise;
      throw lost();
    });
    apiClient.defaults.adapter = transport;
    const input = { text: "the original private comment" };
    await act(async () => {
      const failure = first.result.current.createComment(input);
      const observed = expect(failure).rejects.toMatchObject({
        certainty: "uncertain",
      });
      await dispatched.promise;
      await expect(
        second.result.current.createComment({ text: "duplicate" }),
      ).rejects.toMatchObject({
        code: "PENDING_COMMAND",
      });
      connection.resolve(undefined);
      await observed;
    });
    const original = submitted[0];
    if (original === undefined) throw new Error("Expected an attempted write");
    expect(transport).toHaveBeenCalledTimes(1);
    const stored = sessionStorage.getItem(pendingStorageKey);
    expect(stored).toContain(original.commandId);
    expect(stored).not.toContain(input.text);
    expect(
      JSON.stringify(
        client
          .getMutationCache()
          .getAll()
          .map((mutation) => mutation.state),
      ),
    ).not.toContain(input.text);

    await act(async () => {
      await expect(
        second.result.current.retry(original.commandId),
      ).rejects.toMatchObject({ code: "PENDING_COMMAND" });
      await expect(
        second.result.current.readReceipt(original.commandId),
      ).resolves.toMatchObject({ state: "unconfirmed" });
      input.text = "the current draft was changed";
      await expect(
        first.result.current.retry(original.commandId),
      ).resolves.toEqual({
        state: "committed",
        ack: created(original.commandId),
      });
    });
    expect(submitted).toEqual([original, original]);
    expect(second.result.current.pending).toEqual([]);
    expect(sessionStorage.getItem(pendingStorageKey)).toBeNull();
  });

  it("changes a rolled-back action to uncertain when its deliberate retry loses the reply", async () => {
    const { wrapper } = harness();
    const submitted: ReturnType<typeof bodyOf>[] = [];
    apiClient.defaults.adapter = (config) =>
      Promise.resolve().then(() => {
        if (config.method === "get")
          return wire(config, {
            state: "unconfirmed",
            commandId: submitted[0]?.commandId,
          });
        submitted.push(bodyOf(config));
        if (submitted.length > 1) throw lost();
        const error = wire(config, null, 409);
        const { data: _payload, ...failure } = error.data;
        throw new AxiosError(
          "Rolled back",
          "ERR_BAD_REQUEST",
          config,
          undefined,
          {
            ...error,
            data: {
              ...failure,
              success: false,
              code: "COMMUNITY_WRITE_ROLLED_BACK",
            },
          },
        );
      });
    const reader = renderHook(() => useDiscussionActions(target), { wrapper });
    await act(async () => {
      await expect(
        reader.result.current.createComment({ text: "Original draft" }),
      ).rejects.toMatchObject({ certainty: "rolled-back" });
    });
    const original = submitted[0];
    if (original === undefined)
      throw new Error("Expected the original command");
    expect(reader.result.current.pending).toMatchObject([
      { rolledBack: true, canRetry: false },
    ]);
    await act(async () => {
      await reader.result.current.readReceipt(original.commandId);
    });
    expect(reader.result.current.pending).toMatchObject([
      { rolledBack: true, canRetry: true },
    ]);
    await act(async () => {
      await expect(
        reader.result.current.retry(original.commandId),
      ).rejects.toMatchObject({ certainty: "uncertain" });
    });
    expect(reader.result.current.pending).toMatchObject([
      { rolledBack: false, canRetry: false },
    ]);
    expect(submitted).toEqual([original, original]);
  });

  it.each([
    { status: 429, code: "RATE_LIMIT_EXCEEDED", terminal: "committed" },
    { status: 429, code: "RATE_LIMIT_EXCEEDED", terminal: "closed" },
    { status: 409, code: "COMMUNITY_WRITE_ROLLED_BACK", terminal: "committed" },
  ] as const)(
    "keeps the original key after a $status retry until it is $terminal",
    async ({ status, code, terminal }) => {
      const { wrapper } = harness();
      const sent: ReturnType<typeof bodyOf>[] = [];
      let originalCommitted = false;
      apiClient.defaults.adapter = (config) =>
        Promise.resolve().then(() => {
          if (config.url?.endsWith("/closure"))
            return wire(config, {
              state: "closed",
              commandId: sent[0]?.commandId,
              operation: "createComment",
            });
          if (config.method === "get") {
            const commandId = config.url?.split("/").at(-1) ?? "";
            return wire(
              config,
              originalCommitted
                ? { state: "committed", ack: created(commandId) }
                : { state: "unconfirmed", commandId },
            );
          }
          sent.push(bodyOf(config));
          if (sent.length === 1) throw lost();
          const rejected = wire(config, null, status);
          const { data: _payload, ...failure } = rejected.data;
          throw new AxiosError(
            "Retry rejected",
            "ERR_BAD_REQUEST",
            config,
            undefined,
            {
              ...rejected,
              data: { ...failure, success: false, code },
            },
          );
        });
      const reader = renderHook(() => useDiscussionActions(target), {
        wrapper,
      });
      await act(async () => {
        await expect(
          reader.result.current.createComment({ text: "Original draft" }),
        ).rejects.toMatchObject({ certainty: "uncertain" });
      });
      const original = sent[0];
      if (!original) throw new Error("Missing original submission");
      await act(async () => {
        await expect(
          reader.result.current.readReceipt(original.commandId),
        ).resolves.toMatchObject({ state: "unconfirmed" });
        await expect(
          reader.result.current.retry(original.commandId),
        ).rejects.toMatchObject({
          code,
          certainty: status === 409 ? "uncertain" : "rejected",
        });
        await expect(
          reader.result.current.createComment({ text: "Another draft" }),
        ).rejects.toMatchObject({ code: "PENDING_COMMAND" });
      });
      expect(reader.result.current.pending).toMatchObject([
        { commandId: original.commandId, rolledBack: false, canRetry: false },
      ]);
      await act(async () => {
        originalCommitted = terminal === "committed";
        const finish = originalCommitted
          ? reader.result.current.readReceipt
          : reader.result.current.closeAttempt;
        await expect(finish(original.commandId)).resolves.toMatchObject({
          state: terminal,
        });
      });
      expect(reader.result.current.pending).toEqual([]);
      expect(sent).toEqual([original, original]);
    },
  );

  it("reads a lost committed acknowledgement, refreshes matching pages and sends no second write", async () => {
    const { wrapper, client } = harness();
    const workId = "a95ad6e9-610f-4f01-bef1-d54cee94b894";
    const emptyPage = {
      target: { ...target, workId },
      items: [],
      pagination: {
        page: 1,
        limit: 25,
        total: 0,
        totalPages: 0,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    };
    const fetch = vi.fn(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            success: true,
            statusCode: 200,
            data: emptyPage,
            message: "OK",
            requestId: "public",
            timestamp,
            path: "/community",
          }),
        ),
      ),
    );
    vi.stubGlobal("fetch", fetch);
    const transport = vi.fn((config: InternalAxiosRequestConfig) => {
      if (config.url?.includes("/commands/") === true) {
        return Promise.resolve(
          wire(config, {
            state: "committed",
            ack: created(config.url.split("/").at(-1) ?? ""),
          }),
        );
      }
      if (config.method === "get")
        return Promise.resolve(wire(config, emptyPage));
      return Promise.reject(lost());
    });
    apiClient.defaults.adapter = transport;
    const binding = renderHook(
      () => ({
        reads: useDiscussion(target),
        actions: useDiscussionActions(target),
      }),
      { wrapper },
    );
    await waitFor(() => {
      expect(binding.result.current.reads.viewer.data).toEqual(emptyPage);
    });
    await act(async () => {
      await expect(
        binding.result.current.actions.createComment({
          text: "Committed comment",
        }),
      ).rejects.toMatchObject({ certainty: "uncertain" });
    });
    const commandId =
      binding.result.current.actions.pending[0]?.commandId ?? "";
    await act(async () => {
      await expect(
        binding.result.current.actions.readReceipt(commandId),
      ).resolves.toEqual({
        state: "committed",
        ack: created(commandId),
      });
    });
    await waitFor(() => {
      expect(fetch).toHaveBeenCalledTimes(2);
    });
    expect(
      transport.mock.calls.filter(([request]) => request.method === "post"),
    ).toHaveLength(1);
    expect(
      transport.mock.calls.filter(([request]) =>
        request.url?.startsWith("/community/me/works/"),
      ),
    ).toHaveLength(2);
    expect(
      client
        .getMutationCache()
        .getAll()
        .every(({ state }) => typeof state.variables === "string"),
    ).toBe(true);
  });

  it("recovers after a reload using only metadata and reconciles a lost closure before using a new key", async () => {
    let commandId = "";
    let closed = false;
    const attempted: ReturnType<typeof bodyOf>[] = [];
    const transport = vi.fn((config: InternalAxiosRequestConfig) => {
      if (config.url?.endsWith("/closure") === true) {
        closed = true;
        return Promise.reject(lost());
      }
      if (config.method === "get") {
        return Promise.resolve(
          wire(
            config,
            closed
              ? { state: "closed", commandId, operation: "createComment" }
              : { state: "unconfirmed", commandId },
          ),
        );
      }
      const body = bodyOf(config);
      attempted.push(body);
      if (commandId === "") {
        commandId = body.commandId;
        return Promise.reject(lost());
      }
      return Promise.resolve(wire(config, created(body.commandId), 201));
    });
    apiClient.defaults.adapter = transport;
    const first = renderHook(() => useDiscussionActions(target), {
      wrapper: harness().wrapper,
    });
    await act(async () => {
      await expect(
        first.result.current.createComment({ text: "Before reload" }),
      ).rejects.toMatchObject({ certainty: "uncertain" });
    });
    first.unmount();
    const restored = renderHook(() => useDiscussionActions(target), {
      wrapper: harness().wrapper,
    });
    expect(restored.result.current.pending[0]).toMatchObject({
      commandId,
      canRetry: false,
    });
    expect(attempted).toHaveLength(1);
    await act(async () => {
      await restored.result.current.readReceipt(commandId);
      await expect(
        restored.result.current.retry(commandId),
      ).rejects.toMatchObject({ code: "PENDING_COMMAND" });
      await expect(
        restored.result.current.createComment({
          text: "Reentered after reload",
        }),
      ).rejects.toMatchObject({ code: "PENDING_COMMAND" });
      await expect(
        restored.result.current.closeAttempt(commandId),
      ).rejects.toMatchObject({ certainty: "uncertain" });
      await expect(
        restored.result.current.readReceipt(commandId),
      ).resolves.toMatchObject({ state: "closed" });
      await restored.result.current.createComment({
        text: "After confirmed closure",
      });
    });
    expect(attempted).toHaveLength(2);
    expect(attempted[1]).toMatchObject({ text: "After confirmed closure" });
    expect(attempted[1]?.commandId).not.toBe(commandId);
    expect(sessionStorage.getItem(pendingStorageKey)).toBeNull();
  });

  it.each(["closed", "committed"] as const)(
    "settles a %s receipt on the required read after a closure rollback",
    async (state) => {
      let commandId = "";
      const transport = vi.fn((config: InternalAxiosRequestConfig) => {
        if (config.url?.endsWith("/closure")) {
          expect(config.url.split("/").at(-2)).toBe(commandId);
          const failure = wire(config, null, 409);
          const { data: _data, ...envelope } = failure.data;
          return Promise.reject(
            new AxiosError("Rollback", "ERR_BAD_REQUEST", config, undefined, {
              ...failure,
              data: {
                ...envelope,
                success: false,
                code: "COMMUNITY_WRITE_ROLLED_BACK",
              },
            }),
          );
        }
        if (config.method === "get") {
          expect(config.url?.split("/").at(-1)).toBe(commandId);
          return Promise.resolve(
            wire(
              config,
              state === "committed"
                ? { state, ack: created(commandId) }
                : { state, commandId, operation: "createComment" },
            ),
          );
        }
        commandId = bodyOf(config).commandId;
        return Promise.reject(lost());
      });
      apiClient.defaults.adapter = transport;
      const first = renderHook(() => useDiscussionActions(target), {
        wrapper: harness().wrapper,
      });
      await act(async () => {
        await expect(
          first.result.current.createComment({ text: "In-memory draft" }),
        ).rejects.toMatchObject({ certainty: "uncertain" });
        await expect(
          first.result.current.closeAttempt(commandId),
        ).rejects.toMatchObject({ certainty: "rolled-back" });
      });
      expect(sessionStorage.getItem(pendingStorageKey)).not.toContain(
        "In-memory draft",
      );
      first.unmount();
      const { result } = renderHook(() => useDiscussionActions(target), {
        wrapper: harness().wrapper,
      });
      expect(result.current.pending[0]).toMatchObject({
        commandId,
        closureNeedsRead: true,
        canRetry: false,
      });
      await act(async () => {
        await expect(
          result.current.closeAttempt(commandId),
        ).rejects.toMatchObject({ code: "PENDING_COMMAND" });
        await expect(
          result.current.readReceipt(commandId),
        ).resolves.toMatchObject({ state });
      });
      expect(result.current.pending).toEqual([]);
      expect(transport.mock.calls.map(([config]) => config.method)).toEqual([
        "post",
        "post",
        "get",
      ]);
      expect(sessionStorage.getItem(pendingStorageKey)).toBeNull();
    },
  );

  it("allows in-view readback when browser storage cannot bind a reload", async () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("Storage unavailable", "SecurityError");
    });
    const { wrapper } = harness();
    const transport = vi.fn((config: InternalAxiosRequestConfig) => {
      if (config.method !== "get") return Promise.reject(lost());
      return Promise.resolve(
        wire(config, {
          state: "unconfirmed",
          commandId: config.url?.split("/").at(-1),
        }),
      );
    });
    apiClient.defaults.adapter = transport;
    const reader = renderHook(() => useDiscussionActions(target), { wrapper });
    await act(async () => {
      await expect(
        reader.result.current.createComment({ text: "In-view only" }),
      ).rejects.toMatchObject({ certainty: "uncertain" });
    });
    const key = reader.result.current.pending[0]?.commandId ?? "";
    await act(async () => {
      await expect(
        reader.result.current.readReceipt(key),
      ).resolves.toMatchObject({ state: "unconfirmed" });
    });
    expect(sessionStorage.getItem(pendingStorageKey)).toBeNull();
    reader.unmount();
    const restored = renderHook(() => useDiscussionActions(target), {
      wrapper: harness().wrapper,
    });
    expect(restored.result.current.pending).toEqual([]);
    expect(transport).toHaveBeenCalledTimes(2);
  });

  it.each([
    "createComment",
    "editComment",
    "fileReport",
    "setLike",
    "deleteOwnComment",
  ] as const)(
    "keeps a detached %s acknowledgement recoverable with the original key",
    async (operation) => {
      const { wrapper } = harness();
      const sent = Promise.withResolvers<string>();
      const release = Promise.withResolvers<undefined>();
      const ack = (key: string): CommunityAck =>
        communityAckSchema.parse({
          ...created(key),
          operation,
          reportId: operation === "fileReport" ? account.user.id : null,
        });
      const submit = (actions: ReturnType<typeof useDiscussionActions>) => {
        switch (operation) {
          case "createComment":
            return actions.createComment({ text: "Submitted once" });
          case "editComment":
            return actions.editComment(commentId, {
              text: "Submitted once",
              expectedVersion: 1,
            });
          case "fileReport":
            return actions.fileReport(commentId, {
              reason: "other",
              description: "Submitted once",
              expectedVersion: 1,
            });
          case "setLike":
            return actions.setLike(commentId, {
              liked: true,
              expectedLikeVersion: 0,
            });
          case "deleteOwnComment":
            return actions.deleteOwnComment(commentId, { expectedVersion: 1 });
        }
      };
      const transport = vi.fn(async (request: InternalAxiosRequestConfig) => {
        if (request.method === "get") {
          const key = request.url?.split("/").at(-1) ?? "";
          return wire(request, { state: "committed", ack: ack(key) });
        }
        const { commandId: key } = communityCommandParamsSchema
          .loose()
          .parse(JSON.parse(String(request.data)));
        sent.resolve(key);
        await release.promise;
        return wire(
          request,
          ack(key),
          operation === "createComment" || operation === "fileReport"
            ? 201
            : 200,
        );
      });
      apiClient.defaults.adapter = transport;
      const original = renderHook(() => useDiscussionActions(target), {
        wrapper,
      });
      const submitting = submit(original.result.current);
      const detached = expect(submitting).rejects.toMatchObject({
        code: "ACCESS_CHANGED",
      });
      const key = await sent.promise;
      original.unmount();
      const replacement = renderHook(() => useDiscussionActions(target), {
        wrapper,
      });
      await act(async () => {
        release.resolve(undefined);
        await detached;
      });
      expect(replacement.result.current.pending).toMatchObject([
        { commandId: key, busy: false },
      ]);
      const sibling = renderHook(
        () =>
          useDiscussionActions({ kind: "work", workSlug: "different-work" }),
        { wrapper },
      );
      expect(sibling.result.current.pending).toEqual([]);
      await expect(
        sibling.result.current.readReceipt(key),
      ).rejects.toMatchObject({ code: "ACCESS_CHANGED" });
      expect(sessionStorage.getItem(pendingStorageKey)).not.toContain(
        "Submitted once",
      );
      await expect(submit(replacement.result.current)).rejects.toMatchObject({
        code: "PENDING_COMMAND",
      });
      await act(async () => {
        await expect(
          replacement.result.current.readReceipt(key),
        ).resolves.toMatchObject({
          state: "committed",
          ack: { commandId: key },
        });
      });
      expect(replacement.result.current.pending).toEqual([]);
      expect(transport).toHaveBeenCalledTimes(2);
    },
  );

  it("blocks an offline action and sends nothing on reconnect", async () => {
    const { wrapper } = harness();
    const transport = vi.fn((config: InternalAxiosRequestConfig) =>
      Promise.resolve(wire(config, created(bodyOf(config).commandId), 201)),
    );
    apiClient.defaults.adapter = transport;
    const network = vi
      .spyOn(window.navigator, "onLine", "get")
      .mockReturnValue(false);
    const reader = renderHook(() => useDiscussionActions(target), { wrapper });
    await act(async () => {
      await expect(
        reader.result.current.createComment({ text: "Offline draft" }),
      ).rejects.toMatchObject({ code: "OFFLINE" });
      network.mockReturnValue(true);
      window.dispatchEvent(new Event("online"));
    });
    expect(transport).not.toHaveBeenCalled();
    await act(async () => {
      await reader.result.current.createComment({
        text: "Deliberate online send",
      });
    });
    expect(transport).toHaveBeenCalledOnce();
  });

  it("rejects late acknowledgements and stale handlers when the target changes", async () => {
    const { wrapper } = harness();
    const requestStarted = Promise.withResolvers<undefined>();
    const network = Promise.withResolvers<undefined>();
    apiClient.defaults.adapter = async (request) => {
      requestStarted.resolve(undefined);
      await network.promise;
      return wire(request, created(bodyOf(request).commandId), 201);
    };
    const initialProps: { slug: string } = { slug: target.workSlug };
    const binding = renderHook(
      ({ slug }: { slug: string }) =>
        useDiscussionActions({ ...target, workSlug: slug }),
      { wrapper, initialProps },
    );
    const oldAction = binding.result.current;
    const submission = oldAction.createComment({ text: "Old target draft" });
    const rejected = expect(submission).rejects.toMatchObject({
      code: "ACCESS_CHANGED",
    });
    await act(async () => {
      await requestStarted.promise;
    });
    binding.rerender({ slug: "other-work" });
    expect(binding.result.current.pending).toEqual([]);
    await act(async () => {
      network.resolve(undefined);
      await rejected;
      await expect(
        oldAction.createComment({ text: "Old remote handler" }),
      ).rejects.toMatchObject({ code: "ACCESS_CHANGED" });
    });
  });

  it("discards previous-account recovery across tabs and same-account re-login", async () => {
    const nextAccount: AuthUserData = {
      user: { ...account.user, id: commentId },
    };
    let currentAccount = account;
    const transport = vi.fn((request: InternalAxiosRequestConfig) => {
      if (request.url === "/auth/refresh") {
        return Promise.resolve(
          wire(request, {
            ...currentAccount,
            tokens: { accessToken: "session-token" },
          }),
        );
      }
      if (request.url === "/users/me")
        return Promise.resolve(wire(request, currentAccount));
      return Promise.reject(lost());
    });
    apiClient.defaults.adapter = transport;
    const { client, wrapper } = harness();
    const reader = renderHook(() => useDiscussionActions(target), { wrapper });
    await act(async () => {
      await expect(
        reader.result.current.createComment({ text: "Prior account draft" }),
      ).rejects.toMatchObject({ certainty: "uncertain" });
    });
    const stale = reader.result.current;
    const oldKey = stale.pending[0]?.commandId ?? "";
    currentAccount = nextAccount;
    await act(async () => {
      const id = crypto.randomUUID();
      localStorage.setItem(AUTH_GENERATION_STORAGE_KEY, id);
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: AUTH_GENERATION_STORAGE_KEY,
          newValue: id,
        }),
      );
      await expect(stale.readReceipt(oldKey)).rejects.toMatchObject({
        code: "ACCESS_CHANGED",
      });
    });
    await waitFor(() => {
      expect(client.getQueryData(AUTH_SESSION_QUERY_KEY)).toEqual(nextAccount);
    });
    expect(reader.result.current.pending).toEqual([]);
    expect(sessionStorage.getItem(pendingStorageKey)).toBeNull();

    await act(async () => {
      await expect(
        reader.result.current.createComment({
          text: "Same account before re-login",
        }),
      ).rejects.toMatchObject({ certainty: "uncertain" });
      const before = getAuthGeneration().id;
      rotateAuthGeneration();
      expect(getAuthGeneration().id).not.toBe(before);
    });
    expect(reader.result.current.pending).toEqual([]);
    expect(sessionStorage.getItem(pendingStorageKey)).toBeNull();
    expect(
      transport.mock.calls.some(([request]) =>
        request.url?.includes("/commands/"),
      ),
    ).toBe(false);
  });

  it("retires the uncertain key when another tab removes the generation before session revalidation", async () => {
    const session = Promise.withResolvers<undefined>();
    const transport = vi.fn(async (request: InternalAxiosRequestConfig) => {
      if (request.url === "/auth/refresh")
        return wire(request, {
          ...account,
          tokens: { accessToken: "session-token" },
        });
      if (request.url === "/users/me") {
        await session.promise;
        return wire(request, account);
      }
      throw lost();
    });
    apiClient.defaults.adapter = transport;
    const { wrapper } = harness();
    const reader = renderHook(() => useDiscussionActions(target), { wrapper });
    await act(async () => {
      await expect(
        reader.result.current.createComment({ text: "Prior draft" }),
      ).rejects.toMatchObject({ certainty: "uncertain" });
    });
    const stale = reader.result.current;
    const oldKey = stale.pending[0]?.commandId ?? "";
    await act(async () => {
      localStorage.removeItem(AUTH_GENERATION_STORAGE_KEY);
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: AUTH_GENERATION_STORAGE_KEY,
          storageArea: localStorage,
        }),
      );
      await expect(stale.readReceipt(oldKey)).rejects.toMatchObject({
        code: "ACCESS_CHANGED",
      });
    });
    expect(reader.result.current.scope).toBeNull();
    expect(reader.result.current.pending).toEqual([]);
    expect(sessionStorage.getItem(pendingStorageKey)).toBeNull();

    session.resolve(undefined);
    await waitFor(() => {
      expect(reader.result.current.scope).not.toBeNull();
    });
    expect(reader.result.current.scope).not.toBe(stale.scope);
    expect(reader.result.current.pending).toEqual([]);
    expect(transport.mock.calls.map(([request]) => request.url)).toEqual([
      "/community/works/sample-work/comments",
      "/auth/refresh",
      "/users/me",
    ]);
  });
});
