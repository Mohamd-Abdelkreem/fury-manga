import { AxiosHeaders } from "axios";
import { apiClient } from "@/services/api/api-client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MockInstance } from "vitest";

import type {
  AuthUserData,
  ReaderSaveData,
  ReaderProgress,
} from "@fury/contracts";

import { readerApi, SafeReaderError } from "../api/reader.api";
import {
  SAVE_MAX_WAIT_MS,
  SAVE_TRAILING_MS,
  useReaderProgress,
  type ReaderMovement,
} from "./use-reader-progress";

import { readerDescriptorScope, readerKeys } from "../model/reader.keys";
import {
  readerSessionScopeFor,
  issueReaderRead,
  observeReaderDenial,
} from "../model/reader-access";

import {
  useReaderProgress as useProgressRead,
  reconcileReaderDescriptor,
} from "./reader.hooks";

import { readerSaveBodySchema } from "@fury/contracts";

const account: AuthUserData = {
  user: {
    id: "1b3d904e-a46c-4dd8-9cb7-d0767546ea95",
    fullName: "Journey Reader",
    email: "reader@example.test",
    role: "USER",
    status: "ACTIVE",
    emailVerifiedAt: "2026-11-04T10:00:00.000Z",
    createdAt: "2026-11-04T10:00:00.000Z",
    updatedAt: "2026-11-04T10:00:00.000Z",
  },
};

const defaultAdapter = apiClient.defaults.adapter;

const contentToken = "a".repeat(64);

const movement = (fraction: number, percentage: number): ReaderMovement => ({
  position: {
    kind: "illustrated",
    pageId: "33333333-3333-4333-8333-333333333333",
    assetId: "44444444-4444-4444-8444-444444444444",
    offset: fraction,
  },
  readingEdge: {
    kind: "illustrated",
    pageId: "33333333-3333-4333-8333-333333333333",
    assetId: "44444444-4444-4444-8444-444444444444",
    fraction,
  },
  percentage,
});

const saveData = (): ReaderSaveData => ({
  outcome: "saved",
  progress: {
    state: "saved",
    chapterId: "22222222-2222-4222-8222-222222222222",
    workSlug: "example-work",
    version: 2,
    lastCommandId: "55555555-5555-4555-8555-555555555555",
    locator: {
      kind: "illustrated",
      pageId: "33333333-3333-4333-8333-333333333333",
      assetId: "44444444-4444-4444-8444-444444444444",
      offset: 0.25,
    },
    percentage: 25,
    completedAt: null,
    updatedAt: "2026-11-04T10:00:00.000Z",
    anchorStatus: "valid",
  },
});

type SavedBody = Readonly<{
  commandId: string;
  expectedVersion: number;
  approximatePercentage: number;
}>;

let getProgress: MockInstance<typeof readerApi.getProgress>;

let saveProgress: MockInstance<
  (
    workSlug: string,
    chapterNumber: number,
    expectedChapterId: string,
    body: unknown,
    signal?: AbortSignal,
  ) => Promise<ReaderSaveData>
>;

const savedBody = (index = 0): SavedBody | undefined =>
  saveProgress.mock.calls[index]?.[3] as SavedBody | undefined;

const createClient = (): QueryClient => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  client.setQueryDefaults(readerKeys.all(), { gcTime: Infinity });
  client.setQueryData(["auth", "session"], account);
  client.setQueryData(
    readerKeys.descriptor(
      readerSessionScopeFor(client, account.user.id),
      "example-work",
      3,
    ),
    {
      workSlug: "example-work",
      workTitle: "Example",
      workType: "manga",
      authorName: null,
      chapterId: "22222222-2222-4222-8222-222222222222",
      chapterNumber: 3,
      chapterTitle: "Chapter 3",
      contentToken: "a".repeat(64),
      previousChapter: null,
      nextChapter: null,
      content: {
        contentType: "illustrated",
        pages: [
          {
            pageId: "33333333-3333-4333-8333-333333333333",
            assetId: "44444444-4444-4444-8444-444444444444",
            width: 600,
            height: 900,
            byteLength: 4,
          },
        ],
      },
    },
  );
  return client;
};

const withClient = (client: QueryClient) => {
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return Wrapper;
};

const renderProgress = (
  acknowledged: Parameters<typeof useReaderProgress>[0]["acknowledged"] = {
    state: "none",
  },
) => {
  const client = createClient();
  return {
    client,
    ...renderHook(
      () =>
        useReaderProgress({
          workSlug: "example-work",
          chapterNumber: 3,
          contentToken,
          acknowledged,
        }),
      { wrapper: withClient(client) },
    ),
  };
};

const advance = async (ms: number) => {
  await act(async () => {
    vi.advanceTimersByTime(ms);
    await Promise.resolve();
  });
};

/** The controlled clock does not advance the microtasks, so they are flushed. */
const flush = async () => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
};

beforeEach(() => {
  vi.useFakeTimers();
  getProgress = vi
    .spyOn(readerApi, "getProgress")
    .mockResolvedValue({ state: "none" });
  saveProgress = vi
    .spyOn(readerApi, "saveProgress")
    .mockImplementation((_work, _chapter, _chapterId, body) => {
      const command = readerSaveBodySchema.parse(body);
      return Promise.resolve({
        ...saveData(),
        progress: {
          ...saveData().progress,
          version: command.expectedVersion + 1,
          lastCommandId: command.commandId,
          locator: command.position,
          percentage: command.approximatePercentage,
        },
      });
    });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  if (defaultAdapter !== undefined) apiClient.defaults.adapter = defaultAdapter;
});

describe("the coalesced save of the reader", () => {
  it("retains the original text receipt after an otherwise valid wrong-Chapter wire acknowledgement", async () => {
    saveProgress.mockRestore();
    const client = createClient();
    const session = readerSessionScopeFor(client, account.user.id);
    const descriptorKey = readerKeys.descriptor(session, "example-work", 3);
    const key = readerKeys.progress(session, "example-work", 3);
    const prior = {
      ...saveData().progress,
      version: 1,
      locator: {
        kind: "text" as const,
        documentDigest: contentToken,
        blockIndex: 0,
        blockDigest: "b".repeat(64),
        offset: 0,
      },
    };
    client.setQueryData(descriptorKey, {
      ...client.getQueryData<object>(descriptorKey),
      content: {
        contentType: "text",
        document: {
          version: 1,
          blocks: [
            { type: "paragraph", content: [{ text: "Shared identical text" }] },
          ],
        },
        documentDigest: contentToken,
        blocks: [{ index: 0, digest: "b".repeat(64) }],
      },
    });
    client.setQueryData(key, prior);
    const bodies: unknown[] = [];
    let wrongChapter = true;
    apiClient.defaults.adapter = (config) => {
      const body = readerSaveBodySchema.parse(JSON.parse(String(config.data)));
      bodies.push(body);
      return Promise.resolve({
        status: 200,
        statusText: "OK",
        headers: new AxiosHeaders(),
        config,
        data: {
          success: true,
          statusCode: 200,
          message: "Saved",
          requestId: "test",
          timestamp: "2026-11-16T10:00:00.000Z",
          path: "/api/v1/reader",
          data: {
            outcome: "saved",
            progress: {
              ...prior,
              chapterId: wrongChapter
                ? "88888888-8888-4888-8888-888888888888"
                : prior.chapterId,
              version: 2,
              lastCommandId: body.commandId,
              locator: body.position,
              percentage: body.approximatePercentage,
            },
          },
        },
      });
    };
    const cancel = vi.spyOn(client, "cancelQueries");
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(
      () =>
        useReaderProgress({
          workSlug: "example-work",
          chapterNumber: 3,
          contentToken,
          acknowledged: prior,
        }),
      { wrapper: withClient(client) },
    );
    act(() => {
      result.current.observe({
        position: { ...prior.locator, offset: 0.5 },
        readingEdge: { kind: "text", blockIndex: 0, fraction: 0.5 },
        percentage: 50,
      });
    });
    await advance(SAVE_TRAILING_MS);
    await flush();
    expect(result.current.state.phase).toBe("uncertain");
    expect(client.getQueryData(key)).toEqual(prior);
    expect(cancel).not.toHaveBeenCalled();
    expect(invalidate).not.toHaveBeenCalled();
    wrongChapter = false;
    await act(async () => {
      await result.current.retry();
    });
    expect(bodies).toHaveLength(2);
    expect(bodies[1]).toEqual(bodies[0]);
    expect(result.current.state).toMatchObject({
      phase: "idle",
      outcome: "saved",
    });
    expect(client.getQueryData(key)).toMatchObject({
      chapterId: prior.chapterId,
      version: 2,
    });
  });

  it.each(["remove", "replace"] as const)(
    "fences an unsettled receipt when its descriptor identity changes (%s) with the same token",
    async (change) => {
      let release: ((reply: ReaderSaveData) => void) | undefined;
      saveProgress.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            release = resolve;
          }),
      );
      const { result, client } = renderProgress();
      act(() => {
        result.current.observe(movement(0.2, 20));
      });
      await advance(SAVE_TRAILING_MS);
      const key = readerKeys.descriptor(
        readerSessionScopeFor(client, account.user.id),
        "example-work",
        3,
      );
      const progressKey = readerKeys.progress(
        readerSessionScopeFor(client, account.user.id),
        "example-work",
        3,
      );
      const prior = client.getQueryData(progressKey);
      const cancel = vi.spyOn(client, "cancelQueries");
      await act(async () => {
        if (change === "remove")
          client.removeQueries({ queryKey: key, exact: true });
        else
          client.setQueryData(key, {
            ...client.getQueryData<object>(key),
            chapterId: "88888888-8888-4888-8888-888888888888",
          });
        release?.(saveData());
        await Promise.resolve();
      });
      await flush();
      expect(client.getQueryData(progressKey)).toEqual(prior);
      expect(cancel).not.toHaveBeenCalled();
      expect(result.current.state.outcome).toBeNull();
      expect(saveProgress).toHaveBeenCalledTimes(1);
    },
  );

  it.each(["remove", "replace"] as const)(
    "retains a receipt when descriptor identity changes while cancellation is awaited (%s)",
    async (change) => {
      const { result, client } = renderProgress();
      const descriptorKey = readerKeys.descriptor(
        readerSessionScopeFor(client, account.user.id),
        "example-work",
        3,
      );
      const progressKey = readerKeys.progress(
        readerSessionScopeFor(client, account.user.id),
        "example-work",
        3,
      );
      const descriptor = client.getQueryData(descriptorKey);
      const prior = client.getQueryData(progressKey);
      let release: (() => void) | undefined;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      const cancel = client.cancelQueries.bind(client);
      vi.spyOn(client, "cancelQueries").mockImplementation(async (...args) => {
        await cancel(...args);
        await gate;
      });
      const invalidate = vi.spyOn(client, "invalidateQueries");
      act(() => {
        result.current.observe(movement(0.2, 20));
      });
      await advance(SAVE_TRAILING_MS);
      await flush();
      expect(result.current.state.phase).toBe("saving");
      expect(saveProgress).toHaveBeenCalledTimes(1);
      const command = saveProgress.mock.calls[0]?.[3];
      await act(async () => {
        if (change === "remove")
          client.removeQueries({ queryKey: descriptorKey, exact: true });
        else
          client.setQueryData(descriptorKey, {
            ...client.getQueryData<object>(descriptorKey),
            chapterId: "88888888-8888-4888-8888-888888888888",
          });
        release?.();
        await Promise.resolve();
      });
      await flush();
      expect(client.getQueryData(progressKey)).toEqual(prior);
      expect(invalidate).not.toHaveBeenCalled();
      expect(result.current.state.outcome).toBeNull();
      await act(async () => {
        client.setQueryData(descriptorKey, descriptor);
        await Promise.resolve();
      });
      await act(async () => {
        await result.current.retry();
      });
      expect(saveProgress).toHaveBeenCalledTimes(2);
      expect(saveProgress.mock.calls[1]?.[3]).toEqual(command);
      expect(result.current.state).toMatchObject({
        phase: "idle",
        outcome: "saved",
      });
    },
  );

  it("coalesces the movements of the reader into one save with the newest movement", async () => {
    const { result } = renderProgress();
    act(() => {
      result.current.observe(movement(0.1, 10));
    });
    await advance(300);
    act(() => {
      result.current.observe(movement(0.2, 20));
    });
    await advance(300);
    act(() => {
      result.current.observe(movement(0.3, 30));
    });

    await advance(SAVE_TRAILING_MS);
    await flush();
    expect(saveProgress).toHaveBeenCalledTimes(1);
    const body = savedBody();
    expect(body?.approximatePercentage).toBe(30);
    expect(body?.expectedVersion).toBe(0);
  });

  it.each(["queued", "in flight"] as const)(
    "keeps the acknowledged position after a reversal with an intermediate save %s",
    async (state) => {
      const prior = saveData().progress;
      const { result } = renderProgress(prior);
      let acknowledge: ((response: ReaderSaveData) => void) | undefined;
      if (state === "in flight") {
        saveProgress.mockImplementationOnce(
          () =>
            new Promise((resolve) => {
              acknowledge = resolve;
            }),
        );
      }
      const intermediate = movement(0.48, 48);
      act(() => {
        result.current.observe(intermediate);
      });
      await advance(state === "queued" ? 180 : SAVE_TRAILING_MS);

      act(() => {
        result.current.observe(movement(0.25, 25));
      });
      if (state === "in flight") {
        expect(saveProgress).toHaveBeenCalledTimes(1);
        act(() =>
          acknowledge?.({
            outcome: "saved",
            progress: {
              ...prior,
              version: 3,
              locator: intermediate.position,
              percentage: 48,
            },
          }),
        );
      }
      await advance(SAVE_TRAILING_MS);
      expect(saveProgress).toHaveBeenCalledTimes(state === "queued" ? 0 : 2);
      if (state === "in flight") {
        expect(savedBody(1)).toMatchObject({
          expectedVersion: 3,
          position: prior.locator,
        });
      }
    },
  );

  it.each(["navigation", "background"] as const)(
    "sends the queued position on %s before the debounce elapses",
    async (exit) => {
      const { result, unmount, client } = renderProgress();
      const progressKey = readerKeys.progress(
        readerSessionScopeFor(client, account.user.id),
        "example-work",
        3,
      );
      client.setQueryData(progressKey, { state: "none" });
      act(() => {
        result.current.observe(movement(0.73, 73));
      });
      await advance(150);

      if (exit === "navigation") unmount();
      else {
        vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
        document.dispatchEvent(new Event("visibilitychange"));
      }
      await flush();
      expect(savedBody()).toMatchObject({ approximatePercentage: 73 });
      expect(client.getQueryData(progressKey)).toMatchObject({
        state: "saved",
      });
    },
  );

  it("keeps the command identity of the coalesced save", async () => {
    const firstCommandId = "66666666-6666-4666-8666-666666666666";
    vi.spyOn(crypto, "randomUUID")
      .mockReturnValueOnce(firstCommandId)
      .mockReturnValue("77777777-7777-4777-8777-777777777777");
    const { result } = renderProgress();
    act(() => {
      result.current.observe(movement(0.1, 10));
    });
    await advance(100);
    act(() => {
      result.current.observe(movement(0.2, 20));
    });
    await advance(SAVE_TRAILING_MS);

    await flush();
    expect(saveProgress).toHaveBeenCalledTimes(1);
    expect(savedBody()?.commandId).toBe(firstCommandId);
  });

  it("writes nothing when the movement does not change the state", async () => {
    const { result } = renderProgress();
    act(() => {
      result.current.observe(movement(0.1, 10));
    });
    await advance(SAVE_TRAILING_MS);
    await flush();
    expect(saveProgress).toHaveBeenCalledTimes(1);

    act(() => {
      result.current.observe(movement(0.1, 10));
    });
    await advance(SAVE_TRAILING_MS * 2);
    expect(saveProgress).toHaveBeenCalledTimes(1);
  });

  it("sends the authoritative version of the acknowledged progress", async () => {
    const { result } = renderProgress({
      state: "saved",
      chapterId: "22222222-2222-4222-8222-222222222222",
      workSlug: "example-work",
      version: 7,
      lastCommandId: "55555555-5555-4555-8555-555555555555",
      locator: {
        kind: "illustrated",
        pageId: "33333333-3333-4333-8333-333333333333",
        assetId: "44444444-4444-4444-8444-444444444444",
        offset: 0.25,
      },
      percentage: 25,
      completedAt: null,
      updatedAt: "2026-11-04T10:00:00.000Z",
      anchorStatus: "valid",
    });
    act(() => {
      result.current.observe(movement(0.3, 30));
    });
    await advance(SAVE_TRAILING_MS);

    await flush();
    expect(saveProgress).toHaveBeenCalledTimes(1);
    expect(savedBody()?.expectedVersion).toBe(7);
  });

  it("reaches a save even while the reader keeps moving", async () => {
    const { result } = renderProgress();
    // A movement every hundred milliseconds keeps resetting the trailing wait, so
    // only the maximum wait can reach an acknowledgement.
    for (let index = 0; index < 60; index += 1) {
      act(() => {
        result.current.observe(movement(index / 100, index));
      });
      await advance(100);
    }
    await advance(SAVE_MAX_WAIT_MS);

    await flush();
    expect(saveProgress).toHaveBeenCalled();
  });

  it("discards the queued movement of a conflict and reads the authoritative progress again", async () => {
    saveProgress.mockRejectedValue(
      new SafeReaderError("READING_PROGRESS_CONFLICT", 409, "reader-request"),
    );
    const { result } = renderProgress();
    const read = getProgress;
    act(() => {
      result.current.observe(movement(0.1, 10));
    });
    await advance(SAVE_TRAILING_MS);
    await flush();
    expect(result.current.state.phase).toBe("conflict");
    expect(read).toHaveBeenCalled();
  });

  it("submits only a new movement after a conflict", async () => {
    saveProgress
      .mockRejectedValueOnce(
        new SafeReaderError("READING_PROGRESS_CONFLICT", 409, "reader-request"),
      )
      .mockResolvedValue(saveData());
    const { result } = renderProgress();
    act(() => {
      result.current.observe(movement(0.1, 10));
    });
    await advance(SAVE_TRAILING_MS);
    await flush();
    expect(result.current.state.phase).toBe("conflict");
    expect(saveProgress).toHaveBeenCalledTimes(1);

    act(() => {
      result.current.observe(movement(0.4, 40));
    });
    await advance(SAVE_TRAILING_MS);
    await flush();
    expect(saveProgress).toHaveBeenCalledTimes(2);
    expect(savedBody(1)?.approximatePercentage).toBe(40);
  });

  it("ignores a reply that arrives after the account changed", async () => {
    let release: ((value: ReaderSaveData) => void) | undefined;
    saveProgress.mockImplementation(
      () =>
        new Promise<ReaderSaveData>((resolve) => {
          release = resolve;
        }),
    );
    const { result, client } = renderProgress();
    act(() => {
      result.current.observe(movement(0.1, 10));
    });
    await advance(SAVE_TRAILING_MS);
    await flush();
    expect(saveProgress).toHaveBeenCalledTimes(1);

    // The account of the reader changed while the save was unsettled.
    client.setQueryData(["auth", "session"], null);
    act(() => {
      result.current.observe(movement(0.2, 20));
    });
    release?.(saveData());
    await flush();
    // The late acknowledgement of the former account never lands.
    expect(result.current.state.outcome).toBeNull();
  });

  it("keeps the failure of a rate limit apart from an uncertain acknowledgement", async () => {
    saveProgress.mockRejectedValue(
      new SafeReaderError("RATE_LIMIT_EXCEEDED", 429, "reader-request"),
    );
    const { result } = renderProgress();
    act(() => {
      result.current.observe(movement(0.1, 10));
    });
    await advance(SAVE_TRAILING_MS);
    await flush();
    expect(result.current.state.phase).toBe("failed");
  });
  it("uses the accepted version for only the newest queued movement", async () => {
    let settle: ((response: ReaderSaveData) => void) | undefined;
    saveProgress.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          settle = resolve;
        }),
    );
    const { result } = renderProgress();
    act(() => {
      result.current.observe(movement(0.1, 10));
    });
    await advance(SAVE_TRAILING_MS);
    act(() => {
      result.current.observe(movement(0.5, 50));
      result.current.observe(movement(0.9, 90));
    });
    await advance(SAVE_TRAILING_MS);
    expect(saveProgress).toHaveBeenCalledTimes(1);
    act(() => {
      settle?.({
        ...saveData(),
        progress: { ...saveData().progress, version: 1 },
      });
    });
    await flush();
    expect(saveProgress).toHaveBeenCalledTimes(2);
    expect(savedBody(1)).toMatchObject({
      expectedVersion: 1,
      approximatePercentage: 90,
    });
  });

  it.each([
    "logout",
    "actor",
    "suspension",
    "unverified",
    "denial",
    "replacement",
  ] as const)(
    "retires queued movement before dispatch after %s",
    async (change) => {
      const { result, client } = renderProgress();
      client.setQueryDefaults(readerKeys.all(), { gcTime: Infinity });
      act(() => {
        result.current.observe(movement(0.1, 10));
      });
      act(() => {
        if (change === "logout") client.setQueryData(["auth", "session"], null);
        else if (change === "actor")
          client.setQueryData(["auth", "session"], {
            ...account,
            user: { ...account.user, id: "other-reader" },
          });
        else if (change === "suspension" || change === "unverified")
          client.setQueryData(["auth", "session"], {
            ...account,
            user: {
              ...account.user,
              status:
                change === "suspension" ? "SUSPENDED" : "PENDING_VERIFICATION",
              emailVerifiedAt:
                change === "unverified" ? null : account.user.emailVerifiedAt,
            },
          });
        else if (change === "denial") {
          const scope = readerDescriptorScope("example-work", 3);
          const session = readerSessionScopeFor(client, account.user.id);
          observeReaderDenial(
            client,
            scope,
            "account",
            issueReaderRead(client, scope, session),
          );
        } else
          client.setQueryData(
            readerKeys.descriptor(
              readerSessionScopeFor(client, account.user.id),
              "example-work",
              3,
            ),
            { contentToken: "b".repeat(64) },
          );
      });
      await advance(SAVE_MAX_WAIT_MS);
      expect(saveProgress).not.toHaveBeenCalled();
    },
  );

  it("retains the exact uncertain command across remount and deliberate retry", async () => {
    saveProgress.mockRejectedValueOnce(new SafeReaderError("NETWORK_ERROR", 0));
    const client = createClient();
    const renderOwner = () =>
      renderHook(
        () =>
          useReaderProgress({
            workSlug: "example-work",
            chapterNumber: 3,
            contentToken,
            acknowledged: { state: "none" },
          }),
        { wrapper: withClient(client) },
      );
    const first = renderOwner();
    act(() => {
      first.result.current.observe(movement(0.1, 10), "initial-display");
    });
    await advance(SAVE_TRAILING_MS);
    const command = saveProgress.mock.calls[0]?.[3];
    expect(first.result.current.state.phase).toBe("uncertain");
    first.unmount();
    const second = renderOwner();
    act(() => {
      second.result.current.observe(movement(0.2, 20), "initial-display");
    });
    await advance(SAVE_MAX_WAIT_MS);
    expect(saveProgress).toHaveBeenCalledTimes(1);
    await act(async () => {
      await second.result.current.retry();
    });
    expect(saveProgress).toHaveBeenCalledTimes(2);
    expect(saveProgress.mock.calls[1]?.[3]).toEqual(command);
  });

  it("holds the pending guard through a remount until settlement", async () => {
    let settle: ((response: ReaderSaveData) => void) | undefined;
    saveProgress.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          settle = resolve;
        }),
    );
    const client = createClient();
    const renderOwner = () =>
      renderHook(
        () =>
          useReaderProgress({
            workSlug: "example-work",
            chapterNumber: 3,
            contentToken,
            acknowledged: { state: "none" },
          }),
        { wrapper: withClient(client) },
      );
    const first = renderOwner();
    act(() => {
      first.result.current.observe(movement(0.1, 10));
    });
    await advance(SAVE_TRAILING_MS);
    first.unmount();
    const second = renderOwner();
    act(() => {
      second.result.current.observe(movement(0.5, 50));
    });
    await advance(SAVE_TRAILING_MS);
    expect(saveProgress).toHaveBeenCalledTimes(1);
    act(() => {
      settle?.({
        ...saveData(),
        progress: { ...saveData().progress, version: 1 },
      });
    });
    await flush();
    expect(savedBody(1)).toMatchObject({ expectedVersion: 1 });
  });

  it("does not accept movement while conflict reconciliation is unresolved", async () => {
    let finishRead: ((progress: ReaderProgress) => void) | undefined;
    getProgress.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishRead = resolve;
        }),
    );
    saveProgress.mockRejectedValueOnce(
      new SafeReaderError("READING_PROGRESS_CONFLICT", 409),
    );
    const { result } = renderProgress();
    act(() => {
      result.current.observe(movement(0.1, 10));
    });
    await advance(SAVE_TRAILING_MS);
    act(() => {
      result.current.observe(movement(0.4, 40));
    });
    await advance(SAVE_MAX_WAIT_MS);
    expect(saveProgress).toHaveBeenCalledTimes(1);
    act(() => {
      finishRead?.({ ...saveData().progress, version: 7 });
    });
    act(() => {
      result.current.observe(movement(0.1, 10), "initial-display");
    });
    await advance(SAVE_TRAILING_MS);
    expect(saveProgress).toHaveBeenCalledTimes(1);
    act(() => {
      result.current.observe(movement(0.6, 60), "deliberate-movement");
    });
    await advance(SAVE_TRAILING_MS);
    expect(savedBody(1)?.expectedVersion).toBe(7);
  });
  it("resolves a lost acknowledgement by its receipt without another write", async () => {
    saveProgress.mockRejectedValueOnce(new SafeReaderError("NETWORK_ERROR", 0));
    const { result } = renderProgress();
    act(() => {
      result.current.observe(movement(0.25, 25));
    });
    await advance(SAVE_TRAILING_MS);
    const commandId = savedBody()?.commandId ?? "";
    getProgress.mockResolvedValue({
      ...saveData().progress,
      version: 1,
      lastCommandId: commandId,
    });
    await act(async () => {
      await result.current.reconcile();
    });
    expect(result.current.state).toEqual({
      phase: "idle",
      outcome: "replayed",
    });
    expect(saveProgress).toHaveBeenCalledTimes(1);
    act(() => {
      result.current.observe(movement(0.25, 25), "initial-display");
    });
    await advance(SAVE_MAX_WAIT_MS);
    expect(saveProgress).toHaveBeenCalledTimes(1);
  });

  it("retires queued work when its progress authority is reset", async () => {
    const { result, client } = renderProgress();
    const key = readerKeys.progress(
      readerSessionScopeFor(client, account.user.id),
      "example-work",
      3,
    );
    client.setQueryData(key, { state: "none" });
    act(() => {
      result.current.observe(movement(0.2, 20));
      client.removeQueries({ queryKey: key });
    });
    await advance(SAVE_MAX_WAIT_MS);
    expect(saveProgress).not.toHaveBeenCalled();
  });
  it("keeps failed reconciliation closed until a later authoritative read succeeds", async () => {
    saveProgress.mockRejectedValueOnce(
      new SafeReaderError("READING_PROGRESS_CONFLICT", 409),
    );
    getProgress.mockRejectedValueOnce(new SafeReaderError("NETWORK_ERROR", 0));
    const { result } = renderProgress();
    act(() => {
      result.current.observe(movement(0.1, 10));
    });
    await advance(SAVE_TRAILING_MS);
    act(() => {
      result.current.observe(movement(0.4, 40), "deliberate-movement");
    });
    await advance(SAVE_MAX_WAIT_MS);
    expect(saveProgress).toHaveBeenCalledTimes(1);
    getProgress.mockResolvedValue({ ...saveData().progress, version: 8 });
    await act(async () => {
      await result.current.reconcile();
    });
    act(() => {
      result.current.observe(movement(0.4, 40), "deliberate-movement");
    });
    await advance(SAVE_TRAILING_MS);
    expect(savedBody(1)?.expectedVersion).toBe(8);
  });
  it.each([
    ["INVALID_RESPONSE", 409],
    ["INVALID_RESPONSE", 400],
    ["HTTP_ERROR", 409],
    ["VALIDATION_ERROR", 409],
  ] as const)(
    "retains the receipt for an unproven %s/%i rejection",
    async (code, status) => {
      saveProgress.mockRejectedValueOnce(new SafeReaderError(code, status));
      const { result } = renderProgress();
      act(() => {
        result.current.observe(movement(0.2, 20));
      });
      await advance(SAVE_TRAILING_MS);
      expect(result.current.state.phase).toBe("uncertain");
      const command = saveProgress.mock.calls[0]?.[3];
      await act(async () => {
        await result.current.retry();
      });
      expect(saveProgress.mock.calls[1]?.[3]).toEqual(command);
    },
  );
  it("does not let a late background progress read overwrite the save acknowledgement", async () => {
    const client = createClient();
    const key = readerKeys.progress(
      readerSessionScopeFor(client, account.user.id),
      "example-work",
      3,
    );
    client.setQueryData(key, { state: "none" });
    let finishRead: ((progress: ReaderProgress) => void) | undefined;
    getProgress.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishRead = resolve;
        }),
    );
    const { result } = renderHook(
      () => {
        const read = useProgressRead("example-work", 3);
        const save = useReaderProgress({
          workSlug: "example-work",
          chapterNumber: 3,
          contentToken,
          acknowledged: read.data ?? null,
        });
        return { read, save };
      },
      { wrapper: withClient(client) },
    );
    act(() => {
      result.current.save.observe(movement(0.2, 20));
    });
    await advance(SAVE_TRAILING_MS);
    await flush();
    expect(result.current.read.data?.state).toBe("saved");
    await act(async () => {
      finishRead?.({ state: "none" });
      await Promise.resolve();
    });
    expect(result.current.read.data?.state).toBe("saved");
    expect(client.getQueryData<ReaderProgress>(key)?.state).toBe("saved");
    expect(saveProgress).toHaveBeenCalledTimes(1);
  });

  it("discards pre-conflict movement when a newer canonical version supersedes a late acknowledgement", async () => {
    let finishSave: ((saved: ReaderSaveData) => void) | undefined;
    saveProgress.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishSave = resolve;
        }),
    );
    const { result, client } = renderProgress();
    act(() => {
      result.current.observe(movement(0.1, 10));
    });
    await advance(SAVE_TRAILING_MS);
    act(() => {
      result.current.observe(movement(0.4, 40));
    });
    const newer = { ...saveData().progress, version: 5 };
    getProgress.mockResolvedValue(newer);
    client.setQueryData(
      readerKeys.progress(
        readerSessionScopeFor(client, account.user.id),
        "example-work",
        3,
      ),
      newer,
    );
    await act(async () => {
      finishSave?.({
        ...saveData(),
        progress: { ...saveData().progress, version: 1 },
      });
      await Promise.resolve();
    });
    await advance(SAVE_MAX_WAIT_MS);
    await flush();
    expect(saveProgress).toHaveBeenCalledTimes(1);
    expect(result.current.state.phase).toBe("conflict");
    act(() => {
      result.current.observe(movement(0.7, 70), "deliberate-movement");
    });
    await advance(SAVE_TRAILING_MS);
    expect(savedBody(1)?.expectedVersion).toBe(5);
  });

  it("requires newer descriptor authority before recovering a save denial", async () => {
    saveProgress.mockRejectedValueOnce(new SafeReaderError("NOT_FOUND", 404));
    const { result, client } = renderProgress();
    act(() => {
      result.current.observe(movement(0.1, 10));
    });
    await advance(SAVE_TRAILING_MS);
    act(() => {
      result.current.observe(movement(0.4, 40));
    });
    await advance(SAVE_MAX_WAIT_MS);
    expect(saveProgress).toHaveBeenCalledTimes(1);
    getProgress.mockResolvedValue({ state: "none" });
    await act(async () => {
      await result.current.reconcile();
    });
    expect(result.current.state.phase).toBe("failed");
    act(() => {
      result.current.observe(movement(0.5, 50), "deliberate-movement");
    });
    await advance(SAVE_TRAILING_MS);
    expect(saveProgress).toHaveBeenCalledTimes(1);
    vi.spyOn(readerApi, "getDescriptor").mockResolvedValue({
      workSlug: "example-work",
      workTitle: "Example",
      workType: "manga",
      authorName: null,
      chapterId: "22222222-2222-4222-8222-222222222222",
      chapterNumber: 3,
      chapterTitle: "Chapter",
      contentToken,
      previousChapter: null,
      nextChapter: null,
      content: { contentType: "illustrated", pages: [] },
    });
    await act(async () => {
      await reconcileReaderDescriptor(client, {
        session: readerSessionScopeFor(client, account.user.id),
        workSlug: "example-work",
        chapterNumber: 3,
      });
      await result.current.reconcile();
    });
    act(() => {
      result.current.observe(movement(0.6, 60), "deliberate-movement");
    });
    await advance(SAVE_TRAILING_MS);
    expect(saveProgress).toHaveBeenCalledTimes(2);
  });
  it("preserves the coalesced command through a same-scope remount before dispatch", async () => {
    const client = createClient();
    const firstCommandId = "66666666-6666-4666-8666-666666666666";
    vi.spyOn(crypto, "randomUUID")
      .mockReturnValueOnce(firstCommandId)
      .mockReturnValue("77777777-7777-4777-8777-777777777777");
    const renderOwner = () =>
      renderHook(
        () =>
          useReaderProgress({
            workSlug: "example-work",
            chapterNumber: 3,
            contentToken,
            acknowledged: { state: "none" },
          }),
        { wrapper: withClient(client) },
      );
    const first = renderOwner();
    act(() => {
      first.result.current.observe(movement(0.2, 20));
    });
    await advance(300);
    first.unmount();
    renderOwner();
    await advance(SAVE_TRAILING_MS - 300);
    expect(saveProgress).toHaveBeenCalledTimes(1);
    expect(savedBody()?.commandId).toBe(firstCommandId);
  });

  it("resolves an uncertain receipt from the actual progress query without another write", async () => {
    const client = createClient();
    const key = readerKeys.progress(
      readerSessionScopeFor(client, account.user.id),
      "example-work",
      3,
    );
    client.setQueryData(key, { state: "none" });
    saveProgress.mockRejectedValueOnce(new SafeReaderError("NETWORK_ERROR", 0));
    const { result } = renderHook(
      () => {
        const read = useProgressRead("example-work", 3);
        return useReaderProgress({
          workSlug: "example-work",
          chapterNumber: 3,
          contentToken,
          acknowledged: read.data ?? null,
        });
      },
      { wrapper: withClient(client) },
    );
    await flush();
    act(() => {
      result.current.observe(movement(0.25, 25));
    });
    await advance(SAVE_TRAILING_MS);
    expect(result.current.state.phase).toBe("uncertain");
    getProgress.mockResolvedValue({
      ...saveData().progress,
      version: 1,
      lastCommandId: savedBody()?.commandId ?? "",
    });
    await act(async () => {
      await client.invalidateQueries({ queryKey: key });
    });
    await advance(0);
    await flush();
    expect(result.current.state).toEqual({
      phase: "idle",
      outcome: "replayed",
    });
    await advance(SAVE_MAX_WAIT_MS);
    expect(saveProgress).toHaveBeenCalledTimes(1);
  });
});
