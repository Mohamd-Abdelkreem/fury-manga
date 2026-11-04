import {
  AxiosError,
  AxiosHeaders,
  type AxiosAdapter,
  type InternalAxiosRequestConfig,
} from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  apiClient,
  clearAccessToken,
  setAccessToken,
} from "@/services/api/api-client";

import { libraryApi } from "./library.api";
import {
  SafeLibraryError,
  libraryCommandOutcome,
} from "../model/library.errors";

const defaultAdapter = apiClient.defaults.adapter;
const workId = "11111111-1111-4111-8111-111111111111";

const successEnvelope = (data: unknown) => ({
  success: true,
  statusCode: 200,
  message: "Loaded",
  data,
  requestId: "library-request",
  timestamp: "2026-11-02T10:00:00.000Z",
  path: "/api/v1/library/bookmarks",
});

const respondWith =
  (data: unknown, status = 200): AxiosAdapter =>
  (config) =>
    Promise.resolve({
      data: successEnvelope(data),
      status,
      statusText: "OK",
      headers: new AxiosHeaders(),
      config,
    });

afterEach(() => {
  clearAccessToken();
  if (defaultAdapter !== undefined) apiClient.defaults.adapter = defaultAdapter;
  vi.unstubAllGlobals();
});

describe("library browser transport", () => {
  it("sends the session bearer header on a personal list read", async () => {
    setAccessToken("library-session");
    const requests: InternalAxiosRequestConfig[] = [];
    apiClient.defaults.adapter = (config) => {
      requests.push(config);
      return respondWith({
        items: [],
        pagination: {
          page: 1,
          limit: 25,
          total: 0,
          totalPages: 0,
          hasNextPage: false,
          hasPreviousPage: false,
        },
        totals: {
          bookmarkCount: 0,
          availableIllustratedCount: 0,
          availableTextCount: 0,
          unavailableCount: 0,
        },
      })(config);
    };

    const list = await libraryApi.listBookmarks({});
    expect(list.totals.bookmarkCount).toBe(0);
    expect(requests[0]?.headers.get("Authorization")).toBe(
      "Bearer library-session",
    );
    expect(requests[0]?.method).toBe("get");
  });

  it("sends no body at all on a bookmark save", async () => {
    const requests: InternalAxiosRequestConfig[] = [];
    apiClient.defaults.adapter = (config) => {
      requests.push(config);
      return respondWith({
        workId,
        bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
      })(config);
    };

    const saved = await libraryApi.saveBookmark(workId);
    expect(saved.workId).toBe(workId);
    const request = requests[0];
    expect(request?.method).toBe("put");
    expect(request?.data).toBeUndefined();
    expect(request?.headers.get("Content-Type")).toBeFalsy();
  });

  it("sends the score body on a rating write", async () => {
    const requests: InternalAxiosRequestConfig[] = [];
    apiClient.defaults.adapter = (config) => {
      requests.push(config);
      return respondWith({
        workId,
        rating: { score: 4 },
        aggregate: { count: 1, average: 4 },
      })(config);
    };

    const rated = await libraryApi.setRating(workId, 4);
    expect(rated.rating).toEqual({ score: 4 });
    expect(requests[0]?.data).toBe(JSON.stringify({ score: 4 }));
    expect(requests[0]?.headers.get("Content-Type")).toContain(
      "application/json",
    );
  });

  it("rejects an invalid score before any request is sent", async () => {
    let called = false;
    apiClient.defaults.adapter = (config) => {
      called = true;
      return respondWith({})(config);
    };

    await expect(libraryApi.setRating(workId, 6)).rejects.toBeInstanceOf(
      SafeLibraryError,
    );
    expect(called).toBe(false);
  });

  it("keeps the public rating summary credential-free on the final request", async () => {
    setAccessToken("library-session");
    const requests: Request[] = [];
    vi.stubGlobal("fetch", (request: Request) => {
      requests.push(request);
      return Promise.resolve(
        new Response(
          JSON.stringify(
            successEnvelope({
              workSlug: "example-work",
              aggregate: { count: 2, average: 4 },
            }),
          ),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );
    });

    const summary = await libraryApi.getPublicRatingSummary("example-work");
    expect(summary.aggregate).toEqual({ count: 2, average: 4 });
    const request = requests[0];
    expect(request?.credentials).toBe("omit");
    expect(request?.cache).toBe("no-store");
    expect(request?.headers.has("authorization")).toBe(false);
    expect(request?.headers.has("cookie")).toBe(false);
    expect(request?.method).toBe("GET");
  });

  it("refuses an unknown response shape instead of caching raw transport data", async () => {
    apiClient.defaults.adapter = (config) =>
      respondWith({ items: [{ unexpected: true }] })(config);

    await expect(
      libraryApi.listBookmarks({
        q: "x",
        contentType: "all",
        status: "all",
        sort: "default",
        page: 1,
      }),
    ).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  });

  it("maps a server failure to an allowlisted safe error without raw body data", async () => {
    apiClient.defaults.adapter = (config) =>
      Promise.reject(
        new AxiosError("failed", "ERR_BAD_REQUEST", config, undefined, {
          data: {
            success: false,
            statusCode: 404,
            code: "NOT_FOUND",
            message: "The requested Work is not available.",
            requestId: "library-request",
            timestamp: "2026-11-02T10:00:00.000Z",
            path: "/api/v1/library/works/x/state",
          },
          status: 404,
          statusText: "Not Found",
          headers: new AxiosHeaders(),
          config,
        }),
      );

    const failure = await libraryApi
      .getWorkStateById(workId)
      .catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(SafeLibraryError);
    expect((failure as SafeLibraryError).code).toBe("NOT_FOUND");
    expect((failure as SafeLibraryError).statusCode).toBe(404);
    expect(JSON.stringify(failure)).not.toContain(workId);
  });

  it("keeps a refused payload an allowlisted rejection instead of an unknown answer", async () => {
    apiClient.defaults.adapter = (config) =>
      Promise.reject(
        new AxiosError("failed", "ERR_BAD_REQUEST", config, undefined, {
          data: {
            success: false,
            statusCode: 413,
            code: "PAYLOAD_TOO_LARGE",
            message: "The request payload is too large.",
            requestId: "library-request",
            timestamp: "2026-11-02T10:00:00.000Z",
            path: "/api/v1/library/ratings/x",
          },
          status: 413,
          statusText: "Payload Too Large",
          headers: new AxiosHeaders(),
          config,
        }),
      );

    const failure = await libraryApi
      .setRating(workId, 4)
      .catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(SafeLibraryError);
    expect((failure as SafeLibraryError).code).toBe("PAYLOAD_TOO_LARGE");
    expect((failure as SafeLibraryError).statusCode).toBe(413);
    expect(libraryCommandOutcome(failure)).toBe("validation");
    expect(JSON.stringify(failure)).not.toContain(workId);
  });
});
