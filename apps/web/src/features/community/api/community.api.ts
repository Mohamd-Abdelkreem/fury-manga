import {
  closeAttemptInputSchema,
  closeAttemptResponseSchema,
  communityCommandParamsSchema,
  communityReceiptResponseSchema,
  communityWriteResponseSchemas,
  createCommentInputSchema,
  deleteOwnCommentInputSchema,
  discussionCommentParamsSchema,
  discussionQuerySchema,
  discussionResponseSchema,
  discussionTargetInputSchema,
  editCommentInputSchema,
  fileReportInputSchema,
  setLikeInputSchema,
  viewerDiscussionResponseSchema,
  type CloseAttemptInput,
  type CommunityAck,
  type CommunityOperation,
  type CommunityReceipt,
  type CreateCommentInput,
  type DeleteOwnCommentInput,
  type DiscussionTargetInput,
  type EditCommentInput,
  type FileReportInput,
  type PublicDiscussionPage,
  type SetLikeInput,
} from "@fury/contracts";
import type { z } from "zod";

import {
  validateCommunityInput,
  type CommunityRequest,
} from "../model/community.errors";
import { communitySignal, requestCommunity } from "./community.request";

const targetPath = (target: DiscussionTargetInput): string =>
  `/works/${target.workSlug}${target.kind === "chapter" ? `/chapters/${target.chapterId}` : ""}/comments`;

const matchesTarget = (
  requested: DiscussionTargetInput,
  response: PublicDiscussionPage["target"],
): boolean =>
  requested.workSlug === response.workSlug &&
  (requested.kind === "chapter"
    ? response.kind === "chapter" && requested.chapterId === response.chapterId
    : response.kind === "work");

const listDiscussion = <T extends PublicDiscussionPage>(
  operation: "listDiscussion" | "listViewerDiscussion",
  schema: z.ZodType<{ data: T; statusCode: number }>,
  target: DiscussionTargetInput,
  page: number,
  signal?: AbortSignal,
): Promise<T> => {
  const params = validateCommunityInput(
    operation,
    discussionTargetInputSchema,
    "params",
    target,
  );
  const query = validateCommunityInput(
    operation,
    discussionQuerySchema,
    "query",
    { page },
  );
  const prefix =
    operation === "listViewerDiscussion" ? "/community/me" : "/community";
  return requestCommunity(
    operation,
    schema,
    {
      method: "GET",
      url: prefix + targetPath(params),
      params: query,
      ...communitySignal(signal),
    },
    (result) =>
      matchesTarget(params, result.target) &&
      result.pagination.page === query.page,
  );
};

const writeComment = <T extends { commandId: string }>(
  operation: "editComment" | "deleteOwnComment" | "setLike" | "fileReport",
  method: "PATCH" | "POST" | "PUT",
  suffix: string,
  schema: z.ZodType<T>,
  commentId: string,
  input: T,
  signal?: AbortSignal,
): Promise<CommunityAck> => {
  const params = validateCommunityInput(
    operation,
    discussionCommentParamsSchema,
    "params",
    { commentId },
  );
  const body = validateCommunityInput(operation, schema, "body", input);
  const responseSchema: z.ZodType<{ data: CommunityAck; statusCode: number }> =
    communityWriteResponseSchemas[operation];
  return requestCommunity(
    operation,
    responseSchema,
    {
      method,
      url: `/community/comments/${params.commentId}${suffix}`,
      data: body,
      ...communitySignal(signal),
    },
    (ack) =>
      ack.commandId === body.commandId && ack.commentId === params.commentId,
  );
};

const receiptMatches = (
  result: CommunityReceipt,
  commandId: string,
  operation?: CommunityOperation,
): boolean => {
  if (result.state === "committed") {
    return (
      result.ack.commandId === commandId &&
      (operation === undefined || result.ack.operation === operation)
    );
  }
  return (
    result.commandId === commandId &&
    (result.state === "unconfirmed" ||
      operation === undefined ||
      result.operation === operation)
  );
};

const commandPath = (operation: CommunityRequest, commandId: string) => {
  const params = validateCommunityInput(
    operation,
    communityCommandParamsSchema,
    "params",
    { commandId },
  );
  return {
    key: params.commandId,
    url: `/community/me/commands/${params.commandId}`,
  };
};

export const communityApi = {
  listDiscussion: (
    target: DiscussionTargetInput,
    page = 1,
    signal?: AbortSignal,
  ) =>
    listDiscussion(
      "listDiscussion",
      discussionResponseSchema,
      target,
      page,
      signal,
    ),

  listViewerDiscussion: (
    target: DiscussionTargetInput,
    page = 1,
    signal?: AbortSignal,
  ) =>
    listDiscussion(
      "listViewerDiscussion",
      viewerDiscussionResponseSchema,
      target,
      page,
      signal,
    ),

  async createComment(
    target: DiscussionTargetInput,
    input: CreateCommentInput,
    signal?: AbortSignal,
  ) {
    const operation = "createComment";
    const params = validateCommunityInput(
      operation,
      discussionTargetInputSchema,
      "params",
      target,
    );
    const body = validateCommunityInput(
      operation,
      createCommentInputSchema,
      "body",
      input,
    );
    return requestCommunity(
      operation,
      communityWriteResponseSchemas.createComment,
      {
        method: "POST",
        url: `/community${targetPath(params)}`,
        data: body,
        ...communitySignal(signal),
      },
      (ack) => ack.commandId === body.commandId,
    );
  },

  async editComment(
    commentId: string,
    input: EditCommentInput,
    signal?: AbortSignal,
  ) {
    return writeComment(
      "editComment",
      "PATCH",
      "",
      editCommentInputSchema,
      commentId,
      input,
      signal,
    );
  },

  async deleteOwnComment(
    commentId: string,
    input: DeleteOwnCommentInput,
    signal?: AbortSignal,
  ) {
    return writeComment(
      "deleteOwnComment",
      "POST",
      "/deletion",
      deleteOwnCommentInputSchema,
      commentId,
      input,
      signal,
    );
  },

  async setLike(commentId: string, input: SetLikeInput, signal?: AbortSignal) {
    return writeComment(
      "setLike",
      "PUT",
      "/like",
      setLikeInputSchema,
      commentId,
      input,
      signal,
    );
  },

  async fileReport(
    commentId: string,
    input: FileReportInput,
    signal?: AbortSignal,
  ) {
    return writeComment(
      "fileReport",
      "POST",
      "/reports",
      fileReportInputSchema,
      commentId,
      input,
      signal,
    );
  },

  async getReceipt(commandId: string, signal?: AbortSignal) {
    const { key, url } = commandPath("getReceipt", commandId);
    return requestCommunity(
      "getReceipt",
      communityReceiptResponseSchema,
      {
        method: "GET",
        url,
        ...communitySignal(signal),
      },
      (receipt) => receiptMatches(receipt, key),
    );
  },

  async closeAttempt(
    commandId: string,
    input: CloseAttemptInput,
    signal?: AbortSignal,
  ) {
    const operation = "closeAttempt";
    const { key, url } = commandPath(operation, commandId);
    const body = validateCommunityInput(
      operation,
      closeAttemptInputSchema,
      "body",
      input,
    );
    return requestCommunity(
      operation,
      closeAttemptResponseSchema,
      {
        method: "POST",
        url: `${url}/closure`,
        data: body,
        ...communitySignal(signal),
      },
      (receipt) => receiptMatches(receipt, key, body.operation),
    );
  },
};
