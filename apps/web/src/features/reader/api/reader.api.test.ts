import {
  AxiosError,
  AxiosHeaders,
  CanceledError,
  type AxiosAdapter,
  type InternalAxiosRequestConfig,
} from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  apiClient,
  clearAccessToken,
  setAccessToken,
} from "@/services/api/api-client";

import { SafeReaderError, readerApi } from "./reader.api";

const defaultAdapter = apiClient.defaults.adapter;

const workSlug = "example-work";
const chapterNumber = 3;
const chapterId = "22222222-2222-4222-8222-222222222222";
const pageId = "33333333-3333-4333-8333-333333333333";
const contentToken = "a".repeat(64);

const successEnvelope = (data: unknown) => ({
  success: true,
  statusCode: 200,
  message: "Loaded",
  data,
  requestId: "reader-request",
  timestamp: "2026-11-04T10:00:00.000Z",
  path: "/api/v1/reader",
});

const respondWith =
  (data: unknown, status = 200): AxiosAdapter =>
  (config) =>
    Promise.resolve({
      data: { ...successEnvelope(data), statusCode: status },
      status,
      statusText: "OK",
      headers: new AxiosHeaders(),
      config,
    });

const respondWithBytes =
  (bytes: Blob, contentType: string): AxiosAdapter =>
  (config) =>
    Promise.resolve({
      data: bytes,
      status: 200,
      statusText: "OK",
      headers: new AxiosHeaders({ "content-type": contentType }),
      config,
    });

const respondWithFailure =
  (status: number, code: string, errors?: unknown): AxiosAdapter =>
  (config) =>
    Promise.reject(
      new AxiosError("failed", "ERR_BAD_REQUEST", config, undefined, {
        data: {
          success: false,
          statusCode: status,
          code,
          message: "The protected reading request was refused.",
          ...(errors === undefined ? {} : { errors }),
          requestId: "reader-request",
          timestamp: "2026-11-04T10:00:00.000Z",
          path: "/api/v1/reader",
        },
        status,
        statusText: "Error",
        headers: new AxiosHeaders(),
        config,
      }),
    );

const illustratedDescriptor = () => ({
  workSlug,
  workTitle: "Example Work",
  workType: "manga" as const,
  authorName: "Example Author",
  chapterId,
  chapterNumber,
  chapterTitle: "Chapter 3",
  contentToken,
  previousChapter: { chapterNumber: 2, title: "Chapter 2" },
  nextChapter: { chapterNumber: 4, title: "Chapter 4" },
  content: {
    contentType: "illustrated" as const,
    pages: [
      {
        pageId,
        assetId: "44444444-4444-4444-8444-444444444444",
        width: 800,
        height: 1200,
        byteLength: 1024,
      },
    ],
  },
});

const savedProgress = () => ({
  state: "saved" as const,
  chapterId,
  workSlug,
  version: 2,
  lastCommandId: "66666666-6666-4666-8666-666666666666",
  locator: {
    kind: "illustrated" as const,
    pageId,
    assetId: "44444444-4444-4444-8444-444444444444",
    offset: 0.25,
  },
  percentage: 25,
  completedAt: null,
  updatedAt: "2026-11-04T10:00:00.000Z",
  anchorStatus: "valid" as const,
});

const availableResume = () => ({
  state: "available" as const,
  workSlug,
  destination: {
    chapterId,
    chapterNumber,
    locator: {
      kind: "illustrated" as const,
      pageId,
      assetId: "44444444-4444-4444-8444-444444444444",
      offset: 0.25,
    },
  },
  anchorStatus: "valid" as const,
  percentage: 25,
  completedAt: null,
  version: 2,
});

const saveCommand = () => ({
  commandId: "66666666-6666-4666-8666-666666666666",
  expectedVersion: 1,
  contentToken,
  position: {
    kind: "illustrated" as const,
    pageId,
    assetId: "44444444-4444-4444-8444-444444444444",
    offset: 0.25,
  },
  readingEdge: {
    kind: "illustrated" as const,
    pageId,
    assetId: "44444444-4444-4444-8444-444444444444",
    fraction: 0.25,
  },
  approximatePercentage: 25,
});

const openCommand = () => ({
  visitId: "77777777-7777-4777-8777-777777777777",
});

/**
 * The reader adapter owns one authenticated boundary. Every assertion below reads
 * the request that actually leaves the central transport, after its interceptors
 * and defaults, so a second client or a second credential path would fail here.
 */
afterEach(() => {
  clearAccessToken();
  if (defaultAdapter !== undefined) apiClient.defaults.adapter = defaultAdapter;
  document.cookie = "csrfToken=; expires=Thu, 01 Jan 1970 00:00:00 GMT";
  vi.unstubAllGlobals();
});

describe("reader browser transport", () => {
  it("reads the chapter descriptor over the central session authority", async () => {
    setAccessToken("reader-session");
    const requests: InternalAxiosRequestConfig[] = [];
    apiClient.defaults.adapter = (config) => {
      requests.push(config);
      return respondWith(illustratedDescriptor())(config);
    };

    const descriptor = await readerApi.getDescriptor(workSlug, chapterNumber);

    expect(descriptor.chapterId).toBe(chapterId);
    expect(descriptor.content.contentType).toBe("illustrated");
    const request = requests[0];
    expect(request?.method).toBe("get");
    expect(request?.url).toBe(`/reader/works/${workSlug}/chapters/3`);
    expect(request?.headers.get("Authorization")).toBe("Bearer reader-session");
    expect(request?.withCredentials).toBe(true);
    expect(request?.baseURL).toBe(apiClient.defaults.baseURL);
  });

  it("reads the chapter progress over the same boundary", async () => {
    const requests: InternalAxiosRequestConfig[] = [];
    apiClient.defaults.adapter = (config) => {
      requests.push(config);
      return respondWith(savedProgress())(config);
    };

    const progress = await readerApi.getProgress(workSlug, chapterNumber);

    expect(progress.state).toBe("saved");
    expect(requests[0]?.url).toBe(
      `/reader/works/${workSlug}/chapters/3/progress`,
    );
    expect(requests[0]?.method).toBe("get");
  });

  it("reads the work resume over the same boundary", async () => {
    const requests: InternalAxiosRequestConfig[] = [];
    apiClient.defaults.adapter = (config) => {
      requests.push(config);
      return respondWith(availableResume())(config);
    };

    const resume = await readerApi.getResume(workSlug);

    expect(resume.state).toBe("available");
    expect(requests[0]?.url).toBe(`/reader/works/${workSlug}/resume`);
    expect(requests[0]?.method).toBe("get");
  });

  it("recovers one transient page read without replaying any reader commands", async () => {
    const requests: string[] = [];
    const bytes = new Blob(["abc"], { type: "image/png" });
    apiClient.defaults.adapter = (config) => {
      requests.push(`${config.method ?? ""} ${config.url ?? ""}`);
      if (requests.length === 1)
        return Promise.reject(new AxiosError("offline", "ERR_NETWORK", config));
      return respondWithBytes(bytes, "image/png")(config);
    };
    const result = await readerApi.getPageContent(workSlug, chapterNumber, {
      pageId,
      assetId: "44444444-4444-4444-8444-444444444444",
      byteLength: 3,
    });
    expect(result.bytes).toBe(bytes);
    const path = `get /reader/works/${workSlug}/chapters/3/pages/${pageId}/content`;
    expect(requests).toEqual([path, path]);
  });

  it("reads the protected page bytes as the stored file itself", async () => {
    const requests: InternalAxiosRequestConfig[] = [];
    const bytes = new Blob([new Uint8Array([1, 2, 3])], {
      type: "image/webp",
    });
    apiClient.defaults.adapter = (config) => {
      requests.push(config);
      return respondWithBytes(bytes, "image/webp")(config);
    };

    const content = await readerApi.getPageContent(workSlug, chapterNumber, {
      pageId,
      assetId: "44444444-4444-4444-8444-444444444444",
      byteLength: 3,
    });

    expect(content.bytes).toBe(bytes);
    expect(content.contentType).toBe("image/webp");
    expect(requests[0]?.url).toBe(
      `/reader/works/${workSlug}/chapters/3/pages/${pageId}/content`,
    );
    expect(requests[0]?.method).toBe("get");
    expect(requests[0]?.params).toEqual({
      assetId: "44444444-4444-4444-8444-444444444444",
    });
  });

  it("records a deliberate open with the session bearer and the CSRF header", async () => {
    setAccessToken("reader-session");
    document.cookie = "csrfToken=reader-csrf";
    const requests: InternalAxiosRequestConfig[] = [];
    apiClient.defaults.adapter = (config) => {
      requests.push(config);
      return respondWith(
        {
          visitId: openCommand().visitId,
          occurredAt: "2026-11-04T10:00:00.000Z",
        },
        201,
      )(config);
    };

    const opened = await readerApi.recordOpen(
      workSlug,
      chapterNumber,
      openCommand(),
    );

    expect(opened.visitId).toBe(openCommand().visitId);
    const request = requests[0];
    expect(request?.method).toBe("post");
    expect(request?.url).toBe(`/reader/works/${workSlug}/chapters/3/opens`);
    expect(request?.headers.get("Authorization")).toBe("Bearer reader-session");
    expect(request?.headers.get("x-csrf-token")).toBe("reader-csrf");
    expect(JSON.parse(String(request?.data))).toEqual(openCommand());
  });

  it("saves progress with the command body and the CSRF header", async () => {
    setAccessToken("reader-session");
    document.cookie = "csrfToken=reader-csrf";
    const requests: InternalAxiosRequestConfig[] = [];
    apiClient.defaults.adapter = (config) => {
      requests.push(config);
      return respondWith({
        outcome: "saved",
        progress: savedProgress(),
      })(config);
    };

    const saved = await readerApi.saveProgress(
      workSlug,
      chapterNumber,
      chapterId,
      saveCommand(),
    );

    expect(saved.outcome).toBe("saved");
    const request = requests[0];
    expect(request?.method).toBe("put");
    expect(request?.url).toBe(`/reader/works/${workSlug}/chapters/3/progress`);
    expect(request?.headers.get("x-csrf-token")).toBe("reader-csrf");
    expect(JSON.parse(String(request?.data))).toEqual(saveCommand());
  });

  it("sends no CSRF header on a read", async () => {
    document.cookie = "csrfToken=reader-csrf";
    const requests: InternalAxiosRequestConfig[] = [];
    apiClient.defaults.adapter = (config) => {
      requests.push(config);
      return respondWith(illustratedDescriptor())(config);
    };

    await readerApi.getDescriptor(workSlug, chapterNumber);

    expect(requests[0]?.headers.get("x-csrf-token")).toBeFalsy();
  });

  it("passes the abort signal of the caller to the transport", async () => {
    const controller = new AbortController();
    const requests: InternalAxiosRequestConfig[] = [];
    apiClient.defaults.adapter = (config) => {
      requests.push(config);
      return respondWith(illustratedDescriptor())(config);
    };

    await readerApi.getDescriptor(workSlug, chapterNumber, controller.signal);

    expect(requests[0]?.signal).toBe(controller.signal);
  });

  it("refuses a permanent invalid input before any request leaves the client", async () => {
    let called = false;
    apiClient.defaults.adapter = (config) => {
      called = true;
      return respondWith({})(config);
    };

    const failure = await readerApi
      .getDescriptor("Not A Slug", chapterNumber)
      .catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(SafeReaderError);
    expect((failure as SafeReaderError).code).toBe("VALIDATION_ERROR");
    expect((failure as SafeReaderError).statusCode).toBe(400);
    expect(called).toBe(false);
  });

  it("refuses an invalid save command without an acknowledged save", async () => {
    const requests: InternalAxiosRequestConfig[] = [];
    apiClient.defaults.adapter = (config) => {
      requests.push(config);
      return respondWith({
        outcome: "saved",
        progress: savedProgress(),
      })(config);
    };

    const failure = await readerApi
      .saveProgress(workSlug, chapterNumber, chapterId, {
        commandId: "not-a-uuid",
      })
      .catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(SafeReaderError);
    expect((failure as SafeReaderError).code).toBe("VALIDATION_ERROR");
    expect(requests).toHaveLength(0);
  });

  it("refuses an unknown response shape instead of caching raw transport data", async () => {
    apiClient.defaults.adapter = (config) =>
      respondWith({ unexpected: true })(config);

    const failure = await readerApi
      .getProgress(workSlug, chapterNumber)
      .catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(SafeReaderError);
    expect((failure as SafeReaderError).code).toBe("INVALID_RESPONSE");
  });

  it("projects a server refusal to an allowlisted safe error without raw body data", async () => {
    apiClient.defaults.adapter = (config) =>
      respondWithFailure(404, "NOT_FOUND")(config);

    const failure = await readerApi
      .getDescriptor(workSlug, chapterNumber)
      .catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(SafeReaderError);
    expect((failure as SafeReaderError).code).toBe("NOT_FOUND");
    expect((failure as SafeReaderError).statusCode).toBe(404);
    expect((failure as SafeReaderError).requestId).toBe("");
    expect(JSON.stringify(failure)).not.toContain(contentToken);
    expect(JSON.stringify(failure)).not.toContain(
      "The protected reading request was refused.",
    );
  });

  it("keeps a refused field projection to the field names alone", async () => {
    apiClient.defaults.adapter = (config) =>
      respondWithFailure(400, "VALIDATION_ERROR", [
        { field: "expectedVersion", message: "must be a current version" },
        { field: "position.offset", message: "must be between 0 and 1" },
      ])(config);

    const failure = await readerApi
      .saveProgress(workSlug, chapterNumber, chapterId, saveCommand())
      .catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(SafeReaderError);
    expect((failure as SafeReaderError).code).toBe("VALIDATION_ERROR");
    expect((failure as SafeReaderError).fieldPaths).toEqual([
      "expectedVersion",
      "position.offset",
    ]);
    expect(JSON.stringify(failure)).not.toContain("must be a current version");
  });

  it("does not retry a refused write behind the caller", async () => {
    const requests: InternalAxiosRequestConfig[] = [];
    apiClient.defaults.adapter = (config) => {
      requests.push(config);
      return respondWithFailure(409, "READING_PROGRESS_CONFLICT")(config);
    };

    const failure = await readerApi
      .saveProgress(workSlug, chapterNumber, chapterId, saveCommand())
      .catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(SafeReaderError);
    expect((failure as SafeReaderError).code).toBe("READING_PROGRESS_CONFLICT");
    expect(requests).toHaveLength(1);
  });

  it("maps a transport failure to a network error without the raw cause", async () => {
    apiClient.defaults.adapter = (config) =>
      Promise.reject(new AxiosError("network down", "ERR_NETWORK", config));

    const failure = await readerApi
      .getResume(workSlug)
      .catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(SafeReaderError);
    expect((failure as SafeReaderError).code).toBe("NETWORK_ERROR");
    expect((failure as SafeReaderError).statusCode).toBe(0);
    expect(JSON.stringify(failure)).not.toContain("network down");
  });

  it.each([
    { label: "false success", patch: { success: false }, status: 200 },
    { label: "wrong envelope status", patch: { statusCode: 201 }, status: 200 },
    { label: "wrong HTTP status", patch: {}, status: 201 },
    {
      label: "unknown envelope field",
      patch: { secret: "SECRET_SENTINEL" },
      status: 200,
    },
    {
      label: "another Chapter",
      patch: { data: { ...illustratedDescriptor(), chapterNumber: 9 } },
      status: 200,
    },
    {
      label: "another Work",
      patch: { data: { ...illustratedDescriptor(), workSlug: "another-work" } },
      status: 200,
    },
  ])(
    "rejects $label without retaining the raw envelope",
    async ({ patch, status }) => {
      apiClient.defaults.adapter = (config) =>
        Promise.resolve({
          data: { ...successEnvelope(illustratedDescriptor()), ...patch },
          status,
          statusText: "OK",
          headers: new AxiosHeaders(),
          config,
        });
      const failure: unknown = await readerApi
        .getDescriptor(workSlug, chapterNumber)
        .catch((error: unknown) => error);
      expect(failure).toMatchObject({ code: "INVALID_RESPONSE" });
      expect(JSON.stringify(failure)).not.toContain("SECRET_SENTINEL");
    },
  );

  it("drops unapproved error metadata and bounds retry guidance", async () => {
    apiClient.defaults.adapter = (config) =>
      Promise.reject(
        new AxiosError(
          "raw SECRET_SENTINEL",
          "ERR_BAD_REQUEST",
          config,
          undefined,
          {
            data: {
              success: false,
              statusCode: 429,
              code: "RATE_LIMIT_EXCEEDED",
              message: "SECRET_SENTINEL",
              errors: [
                { field: "SECRET_SENTINEL", message: "SECRET_SENTINEL" },
                { field: "expectedVersion", message: "SECRET_SENTINEL" },
              ],
              requestId: "SECRET_SENTINEL",
              timestamp: "2026-11-04T10:00:00.000Z",
              path: "/api/v1/reader",
            },
            status: 429,
            statusText: "Error",
            headers: new AxiosHeaders({ "retry-after": "30" }),
            config,
          },
        ),
      );
    const failure: unknown = await readerApi
      .saveProgress(workSlug, chapterNumber, chapterId, saveCommand())
      .catch((error: unknown) => error);
    expect(failure).toMatchObject({
      code: "RATE_LIMIT_EXCEEDED",
      requestId: "",
      fieldPaths: ["expectedVersion"],
      retryAfterSeconds: 30,
    });
    expect(JSON.stringify(failure)).not.toContain("SECRET_SENTINEL");
  });

  it("keeps a cancelled request apart from a network failure", async () => {
    apiClient.defaults.adapter = (config) =>
      Promise.reject(new CanceledError("cancelled", config));

    const failure = await readerApi
      .getDescriptor(workSlug, chapterNumber)
      .catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(SafeReaderError);
    expect((failure as SafeReaderError).code).toBe("CANCELLED");
    expect((failure as SafeReaderError).statusCode).toBe(0);
  });
  it("keeps an unknown error code distinct from a proven conflict without retaining it", async () => {
    apiClient.defaults.adapter = respondWithFailure(409, "SECRET_SENTINEL");
    const failure: unknown = await readerApi
      .saveProgress(workSlug, chapterNumber, chapterId, saveCommand())
      .catch((error: unknown) => error);
    expect(failure).toMatchObject({
      code: "INVALID_RESPONSE",
      statusCode: 409,
    });
    expect(JSON.stringify(failure)).not.toContain("SECRET_SENTINEL");
  });
  it("rejects a page body whose actual length differs from its descriptor", async () => {
    apiClient.defaults.adapter = respondWithBytes(
      new Blob([new Uint8Array(3)]),
      "image/webp",
    );
    await expect(
      readerApi.getPageContent(workSlug, chapterNumber, {
        pageId,
        assetId: "44444444-4444-4444-8444-444444444444",
        byteLength: 4,
      }),
    ).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  });

  it.each(["saved", "unchanged", "replayed"] as const)(
    "refuses a schema-valid %s reply from another same-Work Chapter",
    async (outcome) => {
      const command = saveCommand();
      command.position = { ...command.position };
      apiClient.defaults.adapter = respondWith({
        outcome,
        progress: {
          ...savedProgress(),
          chapterId: "88888888-8888-4888-8888-888888888888",
          version: outcome === "unchanged" ? 1 : 2,
        },
      });
      await expect(
        readerApi.saveProgress(workSlug, chapterNumber, chapterId, command),
      ).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
    },
  );
  it.each(["saved", "unchanged", "replayed"] as const)(
    "accepts a matching intended-Chapter %s acknowledgement",
    async (outcome) => {
      const command = saveCommand();
      apiClient.defaults.adapter = respondWith({
        outcome,
        progress: {
          ...savedProgress(),
          version: outcome === "unchanged" ? 1 : 2,
          lastCommandId:
            outcome === "unchanged"
              ? "88888888-8888-4888-8888-888888888888"
              : command.commandId,
        },
      });
      await expect(
        readerApi.saveProgress(workSlug, chapterNumber, chapterId, command),
      ).resolves.toMatchObject({ outcome, progress: { chapterId } });
    },
  );
});
