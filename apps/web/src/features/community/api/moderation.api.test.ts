import { AxiosHeaders, type InternalAxiosRequestConfig } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  apiClient,
  clearAccessToken,
  setAccessToken,
} from "@/services/api/api-client";
import { moderationApi } from "./moderation.api";

const commandId = "11111111-1111-4111-8111-111111111111";
const commentId = "22222222-2222-4222-8222-222222222222";
const reportId = "33333333-3333-4333-8333-333333333333";
const nextReport = "44444444-4444-4444-8444-444444444444";
const adapter = apiClient.defaults.adapter;
const pagination = {
  page: 2,
  limit: 8,
  total: 0,
  totalPages: 0,
  hasNextPage: false,
  hasPreviousPage: true,
};
const page = { items: [], pagination };

function respond(data: unknown) {
  const transport = vi.fn((config: InternalAxiosRequestConfig) =>
    Promise.resolve({
      config,
      status: 200,
      statusText: "OK",
      headers: new AxiosHeaders(),
      data: {
        success: true,
        statusCode: 200,
        message: "OK",
        data,
        requestId: "moderation",
        timestamp: "2026-11-25T08:00:00.000Z",
        path: "/api/v1/community/admin",
      },
    }),
  );
  apiClient.defaults.adapter = transport;
  return transport;
}

afterEach(() => {
  if (adapter !== undefined) apiClient.defaults.adapter = adapter;
  clearAccessToken();
  document.cookie = "csrfToken=; Max-Age=0";
});

it("rejects contradictory report attribution before accepting a matching detail retry", async () => {
  const createdAt = "2026-11-25T08:00:00.000Z";
  const author = { id: commentId, name: "Reader" };
  const work = { id: commandId, slug: "sample-work", title: "Work" };
  const comment = {
    id: commentId,
    version: 2,
    visibility: "visible",
    body: "Current text",
    createdAt,
    updatedAt: createdAt,
    author,
    work,
    chapter: null,
    likeCount: 0,
    reportCount: 1,
  };
  const report = {
    id: reportId,
    commentId,
    version: 1,
    status: "open",
    reason: "spam",
    createdAt,
    reporter: { id: nextReport, name: "Reporter" },
    author,
    work,
    chapter: null,
    snippet: "Earlier text",
    reportedBody: "Earlier text",
    reportedCommentVersion: 1,
    description: null,
    outcome: null,
    resolutionNote: null,
    closedAt: null,
    closedBy: null,
  };
  respond({ comment, report: { ...report, work: { ...work, id: reportId } } });
  await expect(moderationApi.getAdminReport(reportId)).rejects.toMatchObject({
    code: "INVALID_RESPONSE",
    certainty: "rejected",
  });
  respond({ comment: { ...comment, reportCount: 0 }, report });
  await expect(moderationApi.getAdminReport(reportId)).rejects.toMatchObject({
    code: "INVALID_RESPONSE",
    certainty: "rejected",
  });
  respond({ comment, report });
  await expect(moderationApi.getAdminReport(reportId)).resolves.toEqual({
    comment,
    report,
  });
});

it("withholds repeated active filings from a queue until a valid retry", async () => {
  const summary = {
    id: reportId,
    commentId,
    version: 1,
    status: "open",
    reason: "spam",
    createdAt: "2026-11-25T08:00:00.000Z",
    reporter: { id: nextReport, name: "Reporter" },
    author: { id: commentId, name: "Author" },
    work: { id: commandId, slug: "sample-work", title: "Work" },
    chapter: null,
    snippet: "Earlier text",
  };
  const queue = {
    items: [summary, { ...summary, id: nextReport, status: "under_review" }],
    pagination: {
      ...pagination,
      page: 1,
      total: 2,
      totalPages: 1,
      hasPreviousPage: false,
    },
    totals: { open: 1, underReview: 1, resolved: 0, dismissed: 0 },
  };
  respond(queue);
  await expect(
    moderationApi.listAdminReports({ commentId }),
  ).rejects.toMatchObject({
    code: "INVALID_RESPONSE",
    certainty: "rejected",
  });
  const valid = {
    ...queue,
    items: [summary, { ...summary, id: nextReport, status: "dismissed" }],
    totals: { open: 1, underReview: 0, resolved: 0, dismissed: 1 },
  };
  respond(valid);
  await expect(moderationApi.listAdminReports({ commentId })).resolves.toEqual(
    valid,
  );
});

it("rejects repeated filter choices in a successful response", async () => {
  const choice = { id: commentId, label: "Work" };
  respond({
    items: [choice, choice],
    pagination: {
      ...pagination,
      page: 1,
      total: 2,
      totalPages: 1,
      hasPreviousPage: false,
    },
  });
  await expect(
    moderationApi.listFilterChoices({ kind: "work" }),
  ).rejects.toMatchObject({
    code: "INVALID_RESPONSE",
    certainty: "rejected",
  });
});

it("reconciles an empty report page with the normalized status and search filters", async () => {
  const filtered = {
    ...page,
    totals: { open: 5, underReview: 1, resolved: 0, dismissed: 0 },
  };
  respond(filtered);
  await expect(
    moderationApi.listAdminReports({ page: 2, q: " " }),
  ).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  await expect(
    moderationApi.listAdminReports({ page: 2, status: "under_review" }),
  ).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  await expect(
    moderationApi.listAdminReports({ page: 2, status: "resolved" }),
  ).resolves.toEqual(filtered);
  await expect(
    moderationApi.listAdminReports({ page: 2, status: "open", q: "no match" }),
  ).resolves.toEqual(filtered);
});

it("reconciles the filtered comment total even on a page beyond the last", async () => {
  const beyondLast = {
    ...page,
    pagination: { ...pagination, total: 2, totalPages: 1 },
    totals: { total: 6, visible: 2, hidden: 4, authorDeleted: 0, reported: 3 },
  };
  respond(beyondLast);
  await expect(
    moderationApi.listAdminComments({ page: 2, visibility: "visible" }),
  ).resolves.toEqual(beyondLast);
  await expect(
    moderationApi.listAdminComments({ page: 2, reported: false }),
  ).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  await expect(
    moderationApi.listAdminComments({
      page: 2,
      reported: true,
      workId: commentId,
    }),
  ).resolves.toEqual(beyondLast);
  await expect(
    moderationApi.listAdminComments({
      page: 2,
      visibility: "author_deleted",
      q: "search",
    }),
  ).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
});

describe("moderation transport", () => {
  it("sends each private search as a JSON body with CSRF and no search in URL or logs", async () => {
    const q = "private search sentinel";
    const log = vi.spyOn(console, "log");
    const warn = vi.spyOn(console, "warn");
    const error = vi.spyOn(console, "error");
    const originalLocation = window.location.href;
    const signal = new AbortController().signal;
    setAccessToken("admin-token");
    document.cookie = "csrfToken=admin-csrf";
    const comments = respond({
      ...page,
      totals: {
        total: 0,
        visible: 0,
        hidden: 0,
        authorDeleted: 0,
        reported: 0,
      },
    });
    await moderationApi.listAdminComments(
      { q, page: 2, reported: false },
      signal,
    );
    const reports = respond({
      ...page,
      totals: { open: 0, underReview: 0, resolved: 0, dismissed: 0 },
    });
    await moderationApi.listAdminReports({ q, page: 2, commentId }, signal);
    const choices = respond(page);
    await moderationApi.listFilterChoices({ q, page: 2, kind: "work" }, signal);

    for (const [transport, path, filter] of [
      [comments, "comments", { reported: false }],
      [reports, "reports", { commentId }],
      [choices, "choices", { kind: "work" }],
    ] as const) {
      expect(transport).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          method: "post",
          url: `/community/admin/${path}/search`,
          signal,
          furySkipAuthReplay: true,
        }),
      );
      const config = transport.mock.calls[0]?.[0];
      expect(config?.params).toBeUndefined();
      expect(config?.headers.get("Authorization")).toBe("Bearer admin-token");
      expect(config?.headers.get("x-csrf-token")).toBe("admin-csrf");
      const body: unknown = JSON.parse(String(config?.data));
      expect(body).toEqual({ ...filter, q, page: 2 });
    }
    expect(window.location.href).toBe(originalLocation);
    expect(
      JSON.stringify([log.mock.calls, warn.mock.calls, error.mock.calls]),
    ).not.toContain(q);
  });

  it.each([
    [
      "setVisibility",
      "put",
      `comments/${commentId}/visibility`,
      () =>
        moderationApi.setVisibility(commentId, {
          commandId,
          expectedVersion: 1,
          visibility: "hidden",
        }),
      null,
      2,
    ],
    [
      "startReview",
      "post",
      `reports/${reportId}/review`,
      () =>
        moderationApi.startReview(reportId, { commandId, expectedVersion: 1 }),
      reportId,
      2,
    ],
    [
      "dismissReport",
      "post",
      `reports/${reportId}/dismissal`,
      () =>
        moderationApi.dismissReport(reportId, {
          commandId,
          expectedVersion: 1,
          note: "private note",
        }),
      reportId,
      2,
    ],
    [
      "resolveReports",
      "post",
      `comments/${commentId}/resolutions`,
      () =>
        moderationApi.resolveReports(commentId, {
          commandId,
          reviewed: [
            { reportId, version: 1 },
            { reportId: nextReport, version: 2 },
          ],
          outcome: "comment_hidden",
          expectedCommentVersion: 1,
        }),
      null,
      null,
    ],
  ] as const)(
    "dispatches only the deliberate %s request",
    async (operation, method, path, send, report, version) => {
      const ack = {
        commandId,
        operation,
        commentId,
        reportId: report,
        version,
      };
      const transport = respond(ack);
      await expect(send()).resolves.toEqual(ack);
      expect(transport).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          method,
          url: `/community/admin/${path}`,
          furySkipAuthReplay: true,
        }),
      );
    },
  );

  it("rejects a single-report acknowledgement for a group and keeps the request body out of the error", async () => {
    respond({
      commandId,
      operation: "resolveReports",
      commentId,
      reportId,
      version: 2,
    });
    const result = moderationApi.resolveReports(commentId, {
      commandId,
      note: "confidential note",
      outcome: "no_violation",
      reviewed: [
        { reportId, version: 1 },
        { reportId: nextReport, version: 2 },
      ],
    });
    const error: unknown = await result.catch((failure: unknown) => failure);
    expect(error).toMatchObject({
      code: "INVALID_RESPONSE",
      certainty: "uncertain",
    });
    expect(JSON.stringify(error)).not.toContain("confidential note");
  });

  it("dispatches a 100-member decision once and rejects a 101st reviewed member locally", async () => {
    const reviewed = Array.from({ length: 101 }, (_, offset) => ({
      reportId: `33333333-3333-4333-8333-${String(offset).padStart(12, "0")}`,
      version: 1,
    }));
    const ack = {
      commandId,
      commentId,
      operation: "resolveReports",
      reportId: null,
      version: null,
    };
    const transport = respond(ack);
    await expect(
      moderationApi.resolveReports(commentId, {
        commandId,
        outcome: "no_violation",
        reviewed: reviewed.slice(0, 100),
      }),
    ).resolves.toEqual(ack);
    await expect(
      moderationApi.resolveReports(commentId, {
        commandId,
        outcome: "no_violation",
        reviewed,
      }),
    ).rejects.toMatchObject({
      code: "LOCAL_VALIDATION",
      certainty: "not-dispatched",
      fields: ["body.reviewed"],
    });
    expect(transport).toHaveBeenCalledTimes(1);
  });

  it("uses bodyless detail and history routes and validates matching history page", async () => {
    const transport = respond(page);
    await expect(moderationApi.listHistory(commentId, 2)).resolves.toEqual(
      page,
    );
    await expect(
      moderationApi.getAdminComment(commentId),
    ).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
    await expect(moderationApi.getAdminReport(reportId)).rejects.toMatchObject({
      code: "INVALID_RESPONSE",
    });
    expect(
      transport.mock.calls.map(([request]) => [
        request.method,
        request.url,
        request.data as unknown,
      ]),
    ).toEqual([
      ["get", `/community/admin/comments/${commentId}/history`, undefined],
      ["get", `/community/admin/comments/${commentId}`, undefined],
      ["get", `/community/admin/reports/${reportId}`, undefined],
    ]);
  });
});
