import {
  AxiosError,
  AxiosHeaders,
  type InternalAxiosRequestConfig,
} from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  apiClient,
  clearAccessToken,
  setAccessToken,
} from "@/services/api/api-client";
import { communityApi } from "./community.api";

const commandId = "11111111-1111-4111-8111-111111111111";
const workId = "22222222-2222-4222-8222-222222222222";
const chapterId = "33333333-3333-4333-8333-333333333333";
const commentId = "44444444-4444-4444-8444-444444444444";
const reportId = "55555555-5555-4555-8555-555555555555";
const work = { kind: "work", workSlug: "sample-work" } as const;
const chapter = { ...work, kind: "chapter", chapterId } as const;
const adapter = apiClient.defaults.adapter;
const timestamp = "2026-11-25T08:00:00.000Z";
const envelope = (data: unknown, statusCode = 200) => ({
  success: true,
  data,
  statusCode,
  message: "OK",
  requestId: "request",
  timestamp,
  path: "/api/v1/community",
});
const page = (target: typeof work | typeof chapter) => ({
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
});
const ack = (operation: string, report: string | null = null) => ({
  commandId,
  commentId,
  operation,
  reportId: report,
  version: 2,
});

function reply(data: unknown, status = 200) {
  const transport = vi.fn((config: InternalAxiosRequestConfig) =>
    Promise.resolve({
      config,
      data,
      status,
      statusText: "OK",
      headers: new AxiosHeaders(),
    }),
  );
  apiClient.defaults.adapter = transport;
  return transport;
}

afterEach(() => {
  if (adapter !== undefined) apiClient.defaults.adapter = adapter;
  clearAccessToken();
  vi.unstubAllGlobals();
  document.cookie = "csrfToken=; Max-Age=0";
});

describe("discussion transport", () => {
  it("rejects an active viewer like absent from the total without dropping valid historical versions", async () => {
    const empty = page(work);
    const row = {
      id: commentId,
      authorName: "Author",
      body: "Discussion text",
      createdAt: timestamp,
      likeCount: 0,
      decoration: null,
      version: 1,
      isOwn: false,
      liked: false,
      likeVersion: 2,
      hasActiveReport: true,
    };
    const payload = {
      ...empty,
      pagination: { ...empty.pagination, total: 1, totalPages: 1 },
      items: [row],
    };
    reply(envelope({ ...payload, items: [{ ...row, liked: true }] }));
    await expect(communityApi.listViewerDiscussion(work)).rejects.toMatchObject(
      { code: "INVALID_RESPONSE" },
    );
    reply(envelope(payload));
    await expect(communityApi.listViewerDiscussion(work)).resolves.toEqual(
      payload,
    );
  });
  it("rejects a successful envelope whose claimed discussion row is missing", async () => {
    const response = page(work);
    reply(
      envelope({
        ...response,
        pagination: { ...response.pagination, total: 1, totalPages: 1 },
      }),
    );
    await expect(communityApi.listViewerDiscussion(work)).rejects.toMatchObject(
      {
        code: "INVALID_RESPONSE",
        certainty: "rejected",
      },
    );
  });

  it.each([work, chapter])(
    "issues credential-free public GET for $kind",
    async (target) => {
      setAccessToken("private-token");
      document.cookie = "csrfToken=private-csrf";
      const fetch = vi.fn((_request: Request) =>
        Promise.resolve(new Response(JSON.stringify(envelope(page(target))))),
      );
      vi.stubGlobal("fetch", fetch);
      const controller = new AbortController();
      await expect(
        communityApi.listDiscussion(target, 1, controller.signal),
      ).resolves.toEqual(page(target));
      expect(fetch).toHaveBeenCalledOnce();
      const [request] = fetch.mock.calls[0] ?? [];
      expect(request).toBeInstanceOf(Request);
      if (!(request instanceof Request))
        throw new Error("Expected a Fetch request");
      expect(request.credentials).toBe("omit");
      expect(request.headers.get("Authorization")).toBeNull();
      expect(request.headers.get("x-csrf-token")).toBeNull();
      const path = target.kind === "chapter" ? `/chapters/${chapterId}` : "";
      expect(new URL(request.url).pathname).toBe(
        `/api/v1/community/works/sample-work${path}/comments`,
      );
    },
  );

  it("keeps viewer credentials private and checks parent, chapter and page identity", async () => {
    setAccessToken("reader-token");
    const transport = reply(envelope(page(chapter)));
    const signal = new AbortController().signal;
    await expect(
      communityApi.listViewerDiscussion(chapter, 1, signal),
    ).resolves.toEqual(page(chapter));
    expect(transport).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        url: `/community/me/works/sample-work/chapters/${chapterId}/comments`,
        furySkipAuthReplay: true,
        signal,
      }),
    );
    expect(transport.mock.calls[0]?.[0].headers.get("Authorization")).toBe(
      "Bearer reader-token",
    );
    await expect(communityApi.listViewerDiscussion(work)).rejects.toMatchObject(
      { code: "INVALID_RESPONSE" },
    );
    await expect(
      communityApi.listViewerDiscussion(chapter, 2),
    ).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  });

  it.each([
    [
      "createComment",
      "post",
      "/community/works/sample-work/comments",
      () =>
        communityApi.createComment(work, { commandId, text: " Test comment " }),
      null,
      201,
    ],
    [
      "editComment",
      "patch",
      `/community/comments/${commentId}`,
      () =>
        communityApi.editComment(commentId, {
          commandId,
          text: "Edit",
          expectedVersion: 1,
        }),
      null,
      200,
    ],
    [
      "deleteOwnComment",
      "post",
      `/community/comments/${commentId}/deletion`,
      () =>
        communityApi.deleteOwnComment(commentId, {
          commandId,
          expectedVersion: 1,
        }),
      null,
      200,
    ],
    [
      "setLike",
      "put",
      `/community/comments/${commentId}/like`,
      () =>
        communityApi.setLike(commentId, {
          commandId,
          liked: true,
          expectedLikeVersion: 1,
        }),
      null,
      200,
    ],
    [
      "fileReport",
      "post",
      `/community/comments/${commentId}/reports`,
      () =>
        communityApi.fileReport(commentId, {
          commandId,
          expectedVersion: 1,
          reason: "spam",
        }),
      reportId,
      201,
    ],
  ] as const)(
    "dispatches %s once through its method and CSRF boundary",
    async (operation, method, url, send, report, status) => {
      setAccessToken("reader-token");
      document.cookie = "csrfToken=csrf-value";
      const data = ack(operation, report);
      const transport = reply(envelope(data, status), status);
      await expect(send()).resolves.toEqual(data);
      expect(transport).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ url, method, furySkipAuthReplay: true }),
      );
      const request = transport.mock.calls[0]?.[0];
      expect(request?.headers.get("Authorization")).toBe("Bearer reader-token");
      expect(request?.headers.get("x-csrf-token")).toBe("csrf-value");
    },
  );

  it("accepts replay status and rejects mismatched status or write acknowledgements as uncertain", async () => {
    const input = { commandId, text: "text" };
    reply(envelope(ack("createComment")));
    await expect(communityApi.createComment(chapter, input)).resolves.toEqual(
      ack("createComment"),
    );
    reply(envelope(ack("createComment"), 201));
    await expect(
      communityApi.createComment(chapter, input),
    ).rejects.toMatchObject({
      code: "INVALID_RESPONSE",
      certainty: "uncertain",
    });
    reply(envelope({ ...ack("editComment"), commentId: reportId }));
    await expect(
      communityApi.editComment(commentId, { ...input, expectedVersion: 1 }),
    ).rejects.toMatchObject({
      code: "INVALID_RESPONSE",
      certainty: "uncertain",
    });
  });

  it.each([
    { state: "unconfirmed", commandId },
    { state: "closed", commandId, operation: "createComment" },
    { state: "committed", ack: ack("createComment") },
  ])("validates the $state receipt at its original key", async (receipt) => {
    const transport = reply(envelope(receipt));
    await expect(communityApi.getReceipt(commandId)).resolves.toEqual(receipt);
    await expect(communityApi.getReceipt(reportId)).rejects.toMatchObject({
      code: "INVALID_RESPONSE",
    });
    if (receipt.state === "unconfirmed") {
      await expect(
        communityApi.closeAttempt(commandId, { operation: "createComment" }),
      ).rejects.toMatchObject({
        code: "INVALID_RESPONSE",
        certainty: "uncertain",
      });
    } else {
      await expect(
        communityApi.closeAttempt(commandId, { operation: "createComment" }),
      ).resolves.toEqual(receipt);
      await expect(
        communityApi.closeAttempt(commandId, { operation: "fileReport" }),
      ).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
    }
    expect(transport.mock.calls[0]?.[0]).toMatchObject({
      method: "get",
      url: `/community/me/commands/${commandId}`,
    });
    expect(transport.mock.calls[2]?.[0]).toMatchObject({
      method: "post",
      url: `/community/me/commands/${commandId}/closure`,
    });
  });

  it("drops raw server prose, unsafe field names and Axios config from a denied read or invalid write", async () => {
    function reject(status: number, code: string) {
      apiClient.defaults.adapter = (config) =>
        Promise.reject(
          new AxiosError("private-note", "ERR_BAD_REQUEST", config, undefined, {
            config,
            status,
            statusText: "Error",
            headers: new AxiosHeaders(),
            data: {
              success: false,
              statusCode: status,
              code,
              message: "private-note",
              requestId: "private-note",
              timestamp,
              path: "/community/private-note",
              errors: [
                { field: "body.text", message: "private-note" },
                { field: "body.unknown-private-note", message: "private-note" },
              ],
            },
          }),
        );
    }
    reject(401, "UNAUTHORIZED");
    await expect(communityApi.listViewerDiscussion(work)).rejects.toMatchObject(
      {
        code: "UNAUTHORIZED",
        certainty: "rejected",
        fields: [],
      },
    );
    reject(400, "VALIDATION_ERROR");
    const error: unknown = await communityApi
      .createComment(work, { commandId, text: "private-note" })
      .catch((failure: unknown) => failure);
    expect(error).toMatchObject({
      message: "VALIDATION_ERROR",
      fields: ["body.text"],
    });
    expect(JSON.stringify(error)).not.toContain("private-note");
    expect(error).not.toHaveProperty("config");
    reject(409, "COMMUNITY_STALE");
    await expect(
      communityApi.createComment(work, { commandId, text: "canonical" }),
    ).rejects.toMatchObject({
      code: "INVALID_RESPONSE",
      certainty: "uncertain",
    });
    reject(409, "COMMUNITY_WRITE_ROLLED_BACK");
    await expect(
      communityApi.createComment(work, { commandId, text: "canonical" }),
    ).rejects.toMatchObject({
      code: "COMMUNITY_WRITE_ROLLED_BACK",
      certainty: "rolled-back",
    });
  });
});
