import {
  communityWriteResponseSchemas,
  discussionCommentParamsSchema,
  dismissReportInputSchema,
  listAdminCommentsInputSchema,
  listAdminReportsInputSchema,
  listFilterChoicesInputSchema,
  moderationHistoryQuerySchema,
  moderationReadResponseSchemas,
  moderationReportParamsSchema,
  resolveReportsInputSchema,
  setVisibilityInputSchema,
  startReviewInputSchema,
  type AdminCommentList,
  type AdminReportList,
  type CommunityAck,
  type DismissReportInput,
  type ListAdminCommentsInput,
  type ListAdminReportsInput,
  type ListFilterChoicesInput,
  type ResolveReportsInput,
  type SetVisibilityInput,
  type StartReviewInput,
} from "@fury/contracts";
import type { z } from "zod";

import { validateCommunityInput } from "../model/community.errors";
import { communitySignal, requestCommunity } from "./community.request";

const basePath = "/community/admin";

const commentParam = (
  operation:
    "getAdminComment" | "listHistory" | "setVisibility" | "resolveReports",
  commentId: string,
) =>
  validateCommunityInput(operation, discussionCommentParamsSchema, "params", {
    commentId,
  }).commentId;

const reportParam = (
  operation: "getAdminReport" | "startReview" | "dismissReport",
  reportId: string,
) =>
  validateCommunityInput(operation, moderationReportParamsSchema, "params", {
    reportId,
  }).reportId;

const search = <
  T extends { pagination: { page: number } },
  TInput extends { page: number },
>(
  operation: "listAdminComments" | "listAdminReports" | "listFilterChoices",
  path: string,
  inputSchema: z.ZodType<TInput>,
  responseSchema: z.ZodType<{ data: T; statusCode: number }>,
  input: TInput,
  matches: (result: T, requested: TInput) => boolean,
  signal?: AbortSignal,
): Promise<T> => {
  const body = validateCommunityInput(operation, inputSchema, "body", input);
  return requestCommunity(
    operation,
    responseSchema,
    {
      method: "POST",
      url: `${basePath}/${path}/search`,
      data: body,
      ...communitySignal(signal),
    },
    (result) => result.pagination.page === body.page && matches(result, body),
  );
};

const write = <T extends { commandId: string }>(
  operation:
    "setVisibility" | "startReview" | "dismissReport" | "resolveReports",
  method: "POST" | "PUT",
  path: string,
  inputSchema: z.ZodType<T>,
  input: T,
  matches: (ack: CommunityAck, body: T) => boolean,
  signal?: AbortSignal,
): Promise<CommunityAck> => {
  const body = validateCommunityInput(operation, inputSchema, "body", input);
  const schema: z.ZodType<{ data: CommunityAck; statusCode: number }> =
    communityWriteResponseSchemas[operation];
  return requestCommunity(
    operation,
    schema,
    {
      method,
      url: basePath + path,
      data: body,
      ...communitySignal(signal),
    },
    (ack) => ack.commandId === body.commandId && matches(ack, body),
  );
};

function matchesCommentTotals(
  { totals, pagination }: AdminCommentList,
  { q, workId, chapterId, reported, visibility }: ListAdminCommentsInput,
) {
  const visibilityTotal =
    visibility === "author_deleted"
      ? totals.authorDeleted
      : visibility === undefined
        ? totals.total
        : totals[visibility];
  const reportingTotal =
    reported === undefined
      ? totals.total
      : reported
        ? totals.reported
        : totals.total - totals.reported;
  const maximum = Math.min(visibilityTotal, reportingTotal);
  if (q || workId !== undefined || chapterId !== undefined)
    return pagination.total <= maximum;
  const minimum = Math.max(
    0,
    visibilityTotal - (totals.total - reportingTotal),
  );
  return pagination.total >= minimum && pagination.total <= maximum;
}

function matchesReportTotals(
  { totals, pagination }: AdminReportList,
  { q, commentId, reason, status }: ListAdminReportsInput,
) {
  const maximum =
    status === undefined
      ? totals.open + totals.underReview + totals.resolved + totals.dismissed
      : status === "under_review"
        ? totals.underReview
        : totals[status];
  return q || commentId !== undefined || reason !== undefined
    ? pagination.total <= maximum
    : pagination.total === maximum;
}

export const moderationApi = {
  async listAdminComments(
    query: Omit<ListAdminCommentsInput, "page"> & { page?: number },
    signal?: AbortSignal,
  ) {
    return search(
      "listAdminComments",
      "comments",
      listAdminCommentsInputSchema,
      moderationReadResponseSchemas.listAdminComments,
      { page: 1, ...query },
      (page, filter) =>
        matchesCommentTotals(page, filter) &&
        page.items.every(
          (item) =>
            (filter.workId === undefined || item.work.id === filter.workId) &&
            (filter.chapterId === undefined ||
              item.chapter?.id === filter.chapterId) &&
            (filter.visibility === undefined ||
              item.visibility === filter.visibility) &&
            (filter.reported === undefined ||
              item.reportCount > 0 === filter.reported),
        ),
      signal,
    );
  },

  async listAdminReports(
    query: Omit<ListAdminReportsInput, "page"> & { page?: number },
    signal?: AbortSignal,
  ) {
    return search(
      "listAdminReports",
      "reports",
      listAdminReportsInputSchema,
      moderationReadResponseSchemas.listAdminReports,
      { page: 1, ...query },
      (page, filter) =>
        matchesReportTotals(page, filter) &&
        page.items.every(
          (item) =>
            (filter.commentId === undefined ||
              item.commentId === filter.commentId) &&
            (filter.reason === undefined || item.reason === filter.reason) &&
            (filter.status === undefined || item.status === filter.status),
        ),
      signal,
    );
  },

  async listFilterChoices(
    query: z.input<typeof listFilterChoicesInputSchema>,
    signal?: AbortSignal,
  ) {
    const input: ListFilterChoicesInput = { ...query, page: query.page ?? 1 };
    return search(
      "listFilterChoices",
      "choices",
      listFilterChoicesInputSchema,
      moderationReadResponseSchemas.listFilterChoices,
      input,
      ({ items }, filter) =>
        filter.kind !== "work" ||
        filter.workId === undefined ||
        items.every(({ id }) => id === filter.workId),
      signal,
    );
  },

  async getAdminComment(commentId: string, signal?: AbortSignal) {
    const operation = "getAdminComment";
    const id = commentParam(operation, commentId);
    return requestCommunity(
      operation,
      moderationReadResponseSchemas[operation],
      {
        method: "GET",
        url: `${basePath}/comments/${id}`,
        ...communitySignal(signal),
      },
      ({ comment }) => comment.id === id,
    );
  },

  async getAdminReport(reportId: string, signal?: AbortSignal) {
    const operation = "getAdminReport";
    const id = reportParam(operation, reportId);
    return requestCommunity(
      operation,
      moderationReadResponseSchemas[operation],
      {
        method: "GET",
        url: `${basePath}/reports/${id}`,
        ...communitySignal(signal),
      },
      ({ report }) => report.id === id,
    );
  },

  async listHistory(commentId: string, page = 1, signal?: AbortSignal) {
    const operation = "listHistory";
    const id = commentParam(operation, commentId);
    const params = validateCommunityInput(
      operation,
      moderationHistoryQuerySchema,
      "query",
      { page },
    );
    return requestCommunity(
      operation,
      moderationReadResponseSchemas[operation],
      {
        method: "GET",
        url: `${basePath}/comments/${id}/history`,
        params,
        ...communitySignal(signal),
      },
      (result) =>
        result.pagination.page === params.page &&
        result.items.every((event) => event.commentId === id),
    );
  },

  async setVisibility(
    commentId: string,
    input: SetVisibilityInput,
    signal?: AbortSignal,
  ) {
    const id = commentParam("setVisibility", commentId);
    return write(
      "setVisibility",
      "PUT",
      `/comments/${id}/visibility`,
      setVisibilityInputSchema,
      input,
      (ack) => ack.commentId === id,
      signal,
    );
  },

  async startReview(
    reportId: string,
    input: StartReviewInput,
    signal?: AbortSignal,
  ) {
    const id = reportParam("startReview", reportId);
    return write(
      "startReview",
      "POST",
      `/reports/${id}/review`,
      startReviewInputSchema,
      input,
      (ack) => ack.reportId === id,
      signal,
    );
  },

  async dismissReport(
    reportId: string,
    input: DismissReportInput,
    signal?: AbortSignal,
  ) {
    const id = reportParam("dismissReport", reportId);
    return write(
      "dismissReport",
      "POST",
      `/reports/${id}/dismissal`,
      dismissReportInputSchema,
      input,
      (ack) => ack.reportId === id,
      signal,
    );
  },

  async resolveReports(
    commentId: string,
    input: ResolveReportsInput,
    signal?: AbortSignal,
  ) {
    const id = commentParam("resolveReports", commentId);
    return write(
      "resolveReports",
      "POST",
      `/comments/${id}/resolutions`,
      resolveReportsInputSchema,
      input,
      (ack, body) =>
        ack.commentId === id &&
        ack.reportId ===
          (body.reviewed.length === 1 ? body.reviewed[0]?.reportId : null),
      signal,
    );
  },
};
