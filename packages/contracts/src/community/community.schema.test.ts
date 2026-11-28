import { describe, expect, it } from "vitest";

import {
  closeAttemptInputSchema,
  closeAttemptResponseSchema,
  communityAckSchema,
  communityErrorResponseSchema,
  communityReceiptResponseSchema,
  communityWriteResponseSchemas,
  createCommentInputSchema,
  discussionQuerySchema,
  discussionTargetInputSchema,
  editCommentInputSchema,
  fileReportInputSchema,
  publicDiscussionPageSchema,
  setLikeInputSchema,
  viewerDiscussionPageSchema,
} from "../index.ts";

const commandId = "10000000-0000-4000-8000-000000000001";
const commentId = "10000000-0000-4000-8000-000000000002";
const workId = "10000000-0000-4000-8000-000000000003";
const chapterId = "10000000-0000-4000-8000-000000000004";
const createdAt = "2026-11-25T12:00:00.000Z";

const createAck = {
  commandId,
  commentId,
  operation: "createComment",
  reportId: null,
  version: 1,
};
const envelope = {
  success: true,
  statusCode: 200,
  message: "Community action accepted.",
  requestId: "test-request",
  timestamp: createdAt,
  path: "/api/v1/community/works/a-work/comments",
};

describe("community discussion inputs", () => {
  it("resolves only Work slugs and explicit Chapter UUIDs", () => {
    expect(
      discussionTargetInputSchema.parse({
        kind: "chapter",
        workSlug: " A-Work ",
        chapterId,
      }),
    ).toEqual({ kind: "chapter", workSlug: "a-work", chapterId });
    expect(
      discussionTargetInputSchema.safeParse({
        kind: "chapter",
        workSlug: "a-work",
        chapterId: "1",
      }).success,
    ).toBe(false);
    expect(
      discussionTargetInputSchema.safeParse({
        kind: "work",
        workSlug: "a-work",
        chapterId,
      }).success,
    ).toBe(false);
  });

  it("accepts only a single decimal page with a safe SQL offset", () => {
    const finalPage = Math.floor(Number.MAX_SAFE_INTEGER / 25) + 1;
    expect(discussionQuerySchema.parse({})).toEqual({ page: 1 });
    expect(discussionQuerySchema.parse({ page: String(finalPage) })).toEqual({
      page: finalPage,
    });
    for (const page of ["0", "1e3", ["1", "2"], String(finalPage + 1)]) {
      expect(discussionQuerySchema.safeParse({ page }).success).toBe(false);
    }
    expect(
      discussionQuerySchema.safeParse({ page: "1", limit: "50" }).success,
    ).toBe(false);
  });
});

describe("community write inputs", () => {
  it("trims outer whitespace and keeps exactly 1,000 UTF-16 units", () => {
    const text = "ع".repeat(998) + "😀";
    expect(
      createCommentInputSchema.parse({
        commandId,
        text: "\uFEFF" + text + "\n",
      }),
    ).toEqual({ commandId, text });
    expect(
      editCommentInputSchema.safeParse({
        commandId,
        expectedVersion: 1,
        text: text + "a",
      }).success,
    ).toBe(false);
    expect(
      createCommentInputSchema.parse({
        commandId,
        text: " <b>literal</b>\nnext line ",
      }).text,
    ).toBe("<b>literal</b>\nnext line");
  });

  it.each([
    ["missing", undefined],
    ["blank", " \t\n"],
    ["NUL", "text\u0000"],
    ["unpaired surrogate", "text\uD800"],
  ])("rejects %s comment text", (_case, text) => {
    expect(
      createCommentInputSchema.safeParse({ commandId, text }).success,
    ).toBe(false);
  });

  it("ignores no forged authority and accepts a desired like state at version zero", () => {
    expect(
      createCommentInputSchema.safeParse({
        commandId,
        text: "hello",
        authorId: workId,
      }).success,
    ).toBe(false);
    expect(
      editCommentInputSchema.safeParse({
        commandId,
        expectedVersion: 0,
        text: "hello",
      }).success,
    ).toBe(false);
    expect(
      setLikeInputSchema.parse({
        commandId,
        liked: false,
        expectedLikeVersion: 0,
      }),
    ).toEqual({ commandId, liked: false, expectedLikeVersion: 0 });
    expect(
      setLikeInputSchema.safeParse({
        commandId,
        liked: "false",
        expectedLikeVersion: 0,
      }).success,
    ).toBe(false);
  });

  it("normalizes a blank optional report description and requires a recognized reason", () => {
    const filing = { commandId, expectedVersion: 1 };
    for (const reason of [
      "abuse",
      "inappropriate",
      "spoiler",
      "spam",
      "other",
    ]) {
      expect(
        fileReportInputSchema.parse({ ...filing, reason, description: " " }),
      ).toEqual({ ...filing, reason });
    }
    expect(fileReportInputSchema.safeParse(filing).success).toBe(false);
    expect(
      fileReportInputSchema.safeParse({ ...filing, reason: "unknown" }).success,
    ).toBe(false);
    expect(
      fileReportInputSchema.safeParse({
        ...filing,
        reason: "other",
        description: "😀".repeat(500),
      }).success,
    ).toBe(true);
    expect(
      fileReportInputSchema.safeParse({
        ...filing,
        reason: "other",
        description: "😀".repeat(500) + "x",
      }).success,
    ).toBe(false);
  });
});

describe("community acknowledgements and receipts", () => {
  it("accepts first creation and replay with the same Ack and checks the operation and HTTP status", () => {
    const first = { ...envelope, statusCode: 201, data: createAck };
    const replay = { ...envelope, data: createAck };
    expect(
      communityWriteResponseSchemas.createComment.parse(first).data,
    ).toEqual(createAck);
    expect(
      communityWriteResponseSchemas.createComment.parse(replay).data,
    ).toEqual(createAck);
    expect(
      communityWriteResponseSchemas.editComment.safeParse(first).success,
    ).toBe(false);
    expect(
      communityWriteResponseSchemas.editComment.safeParse(replay).success,
    ).toBe(false);
  });

  it("requires coherent report, comment and version fields", () => {
    expect(
      communityAckSchema.safeParse({ ...createAck, version: 0 }).success,
    ).toBe(false);
    expect(
      communityAckSchema.safeParse({
        ...createAck,
        operation: "setLike",
        version: 0,
      }).success,
    ).toBe(true);
    expect(
      communityAckSchema.safeParse({ ...createAck, operation: "fileReport" })
        .success,
    ).toBe(false);
    expect(
      communityAckSchema.safeParse({
        ...createAck,
        operation: "resolveReports",
        version: null,
      }).success,
    ).toBe(true);
    expect(
      communityAckSchema.safeParse({
        ...createAck,
        operation: "resolveReports",
        version: null,
        reportId: workId,
      }).success,
    ).toBe(false);
    expect(
      communityAckSchema.safeParse({
        ...createAck,
        commandId: "forged",
        body: "Private text",
      }).success,
    ).toBe(false);
  });

  it("distinguishes unconfirmed reads from terminal closure responses, without leaking original input", () => {
    const unconfirmed = {
      ...envelope,
      data: { state: "unconfirmed", commandId },
    };
    const closed = {
      ...envelope,
      data: { state: "closed", commandId, operation: "resolveReports" },
    };
    expect(communityReceiptResponseSchema.safeParse(unconfirmed).success).toBe(
      true,
    );
    expect(closeAttemptResponseSchema.safeParse(unconfirmed).success).toBe(
      false,
    );
    expect(closeAttemptResponseSchema.parse(closed)).toEqual(closed);
    expect(
      closeAttemptResponseSchema.safeParse({
        ...closed,
        data: { ...closed.data, digest: "private" },
      }).success,
    ).toBe(false);
    expect(
      closeAttemptResponseSchema.safeParse({
        ...envelope,
        data: { state: "committed", ack: createAck },
      }).success,
    ).toBe(true);
    expect(
      closeAttemptInputSchema.safeParse({ operation: "resolveReports" })
        .success,
    ).toBe(true);
    expect(
      closeAttemptInputSchema.safeParse({ operation: "closeAttempt" }).success,
    ).toBe(false);
  });

  it("requires the defined status and code for a confirmed rollback", () => {
    const rollback = {
      ...envelope,
      success: false,
      statusCode: 409,
      code: "COMMUNITY_WRITE_ROLLED_BACK",
    };
    expect(communityErrorResponseSchema.safeParse(rollback).success).toBe(true);
    expect(
      communityErrorResponseSchema.safeParse({ ...rollback, statusCode: 503 })
        .success,
    ).toBe(false);
  });
});

describe("community discussion projections", () => {
  const comment = {
    id: commentId,
    authorName: "Public author",
    body: "Visible comment",
    createdAt,
    likeCount: 0,
    decoration: null,
  };
  const page = {
    target: { kind: "chapter", workId, workSlug: "a-work", chapterId },
    items: [comment],
    pagination: {
      page: 1,
      limit: 25,
      total: 1,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    },
  };

  it("accepts only discussion data on a public Chapter target", () => {
    expect(publicDiscussionPageSchema.parse(page)).toEqual(page);
    expect(
      publicDiscussionPageSchema.safeParse({
        ...page,
        target: { ...page.target, textContent: "protected content" },
      }).success,
    ).toBe(false);
    expect(
      publicDiscussionPageSchema.safeParse({
        ...page,
        target: { ...page.target, kind: "work" },
      }).success,
    ).toBe(false);
  });

  it("preserves the visible author and accepts comment-bound artwork without storage metadata", () => {
    const descriptor = {
      width: 104,
      height: 104,
      purpose: "display",
      path: `/community/me/works/a-work/chapters/${chapterId}/comments/${commentId}/appearance/user_avatar`,
      revision: "a".repeat(64),
    };
    const decorated = { ...comment, avatar: descriptor, frame: null };
    expect(
      publicDiscussionPageSchema.parse({ ...page, items: [decorated] })
        .items[0],
    ).toEqual(decorated);
    expect(
      viewerDiscussionPageSchema.parse({
        ...page,
        items: [
          {
            ...decorated,
            version: 1,
            isOwn: false,
            liked: false,
            likeVersion: 0,
            hasActiveReport: false,
          },
        ],
      }).items[0]?.avatar,
    ).toEqual(descriptor);
    expect(
      publicDiscussionPageSchema.safeParse({
        ...page,
        items: [
          {
            ...decorated,
            avatar: { ...descriptor, storageKey: "/private/master.bin" },
          },
        ],
      }).success,
    ).toBe(false);
  });

  it("checks row counts and distinct identities on public and viewer pages", () => {
    const viewerComment = {
      ...comment,
      isOwn: false,
      liked: false,
      likeVersion: 0,
      hasActiveReport: false,
      version: 1,
    };
    for (const [schema, row] of [
      [publicDiscussionPageSchema, comment],
      [viewerDiscussionPageSchema, viewerComment],
    ] as const) {
      expect(schema.safeParse({ ...page, items: [] }).success).toBe(false);
      expect(
        schema.safeParse({
          ...page,
          items: [row, { ...row, id: row.id.toUpperCase() }],
          pagination: { ...page.pagination, total: 2 },
        }).success,
      ).toBe(false);
      const tail = { ...page.pagination, total: 26, totalPages: 2 };
      expect(
        schema.safeParse({
          ...page,
          items: [row],
          pagination: { ...tail, page: 2, hasPreviousPage: true },
        }).success,
      ).toBe(true);
      expect(
        schema.safeParse({
          ...page,
          items: [],
          pagination: { ...tail, page: 3, hasPreviousPage: true },
        }).success,
      ).toBe(true);
    }
  });

  it.each([
    ["version", 1],
    ["isOwn", true],
    ["liked", true],
    ["likeVersion", 1],
    ["hasActiveReport", true],
    ["reportedBody", "private snapshot"],
    ["resolutionNote", "private note"],
    ["authorId", workId],
    ["mediaUrl", "/private/bytes"],
  ])("rejects %s on the public projection", (field, privateValue) => {
    const leakingPage = {
      ...page,
      items: [{ ...comment, [field]: privateValue }],
    };
    expect(publicDiscussionPageSchema.safeParse(leakingPage).success).toBe(
      false,
    );
  });

  it("requires the comment version and actor-scoped flags for a verified viewer", () => {
    const viewerFields = {
      isOwn: false,
      liked: false,
      likeVersion: 0,
      hasActiveReport: false,
    };
    expect(
      viewerDiscussionPageSchema.safeParse({
        ...page,
        items: [{ ...comment, ...viewerFields }],
      }).success,
    ).toBe(false);
    const viewerPage = {
      ...page,
      items: [{ ...comment, ...viewerFields, version: 1 }],
    };
    expect(viewerDiscussionPageSchema.parse(viewerPage)).toEqual(viewerPage);
    const row = viewerPage.items[0];
    expect(
      viewerDiscussionPageSchema.safeParse({
        ...viewerPage,
        items: [{ ...row, liked: true }],
      }).success,
    ).toBe(false);
    for (const impossible of [
      { ...row, liked: true, likeVersion: 1, likeCount: 0 },
      { ...row, isOwn: true, hasActiveReport: true },
    ]) {
      expect(
        viewerDiscussionPageSchema.safeParse({
          ...viewerPage,
          items: [impossible],
        }).success,
      ).toBe(false);
    }
    for (const eligible of [
      { ...row, isOwn: true, liked: true, likeVersion: 1, likeCount: 1 },
      {
        ...row,
        liked: false,
        likeVersion: 2,
        likeCount: 0,
        hasActiveReport: true,
      },
    ]) {
      expect(
        viewerDiscussionPageSchema.parse({ ...viewerPage, items: [eligible] })
          .items,
      ).toEqual([eligible]);
    }
  });
});
