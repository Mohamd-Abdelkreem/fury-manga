import { describe, expect, it } from "vitest";

import {
  READER_MAX_PAGES,
  READER_MAX_TEXT_BLOCKS,
  readerBodylessSchema,
  readerChapterParamsSchema,
  readerContentSchema,
  readerDescriptorSchema,
  readerDigestSchema,
  readerErrorResponseSchema,
  readerOpenBodySchema,
  readerPageParamsSchema,
  readerPageQuerySchema,
  readerProgressSchema,
  readerResumeSchema,
  readerSaveBodySchema,
  readerSaveDataSchema,
} from "./reader.schema.ts";

const pageId = "11111111-1111-4111-8111-111111111111";
const assetId = "22222222-2222-4222-8222-222222222222";
const chapterId = "33333333-3333-4333-8333-333333333333";
const commandId = "44444444-4444-4444-8444-444444444444";
const visitId = "55555555-5555-4555-8555-555555555555";
const digest = "a".repeat(64);
const otherDigest = "b".repeat(64);
const workSlug = "example-work";

const illustratedSaveBody = {
  commandId,
  expectedVersion: 3,
  contentToken: digest,
  position: {
    kind: "illustrated",
    pageId,
    assetId,
    offset: 0.25,
  },
  readingEdge: {
    kind: "illustrated",
    pageId,
    assetId,
    fraction: 0.5,
  },
  approximatePercentage: 42.5,
};

const textSaveBody = {
  commandId,
  expectedVersion: 0,
  contentToken: digest,
  position: {
    kind: "text",
    documentDigest: digest,
    blockIndex: 4,
    blockDigest: otherDigest,
    offset: 0,
  },
  readingEdge: {
    kind: "text",
    blockIndex: 4,
    fraction: 1,
  },
  approximatePercentage: 100,
};

describe("P07 reader digests and bounded positions", () => {
  it("accepts exactly 64 lowercase hexadecimal characters", () => {
    expect(readerDigestSchema.safeParse(digest).success).toBe(true);
    expect(readerDigestSchema.safeParse(digest.toUpperCase()).success).toBe(
      false,
    );
    expect(readerDigestSchema.safeParse("a".repeat(63)).success).toBe(false);
    expect(readerDigestSchema.safeParse("a".repeat(65)).success).toBe(false);
    expect(readerDigestSchema.safeParse("z".repeat(64)).success).toBe(false);
  });

  it("keeps offsets finite and inside the inclusive 0-1 range", () => {
    const withOffset = (offset: unknown) =>
      readerSaveBodySchema.safeParse({
        ...illustratedSaveBody,
        position: { ...illustratedSaveBody.position, offset },
      });

    expect(withOffset(0).success).toBe(true);
    expect(withOffset(1).success).toBe(true);
    expect(withOffset(-0.0001).success).toBe(false);
    expect(withOffset(1.0001).success).toBe(false);
    expect(withOffset(Number.NaN).success).toBe(false);
    expect(withOffset(Number.POSITIVE_INFINITY).success).toBe(false);
  });

  it.each([illustratedSaveBody, textSaveBody])(
    "accepts a viewport anchor alongside the legacy offset for $position.kind",
    (body) => {
      const withAnchor = (anchorOffset: unknown) =>
        readerSaveBodySchema.safeParse({
          ...body,
          position: { ...body.position, anchorOffset },
        });

      expect(withAnchor(0.3)).toMatchObject({
        success: true,
        data: { position: { offset: body.position.offset, anchorOffset: 0.3 } },
      });
      for (const invalid of [-0.01, 1.01, null, "0.3", Infinity]) {
        expect(withAnchor(invalid).success).toBe(false);
      }
    },
  );

  it("keeps percentages finite and inside the inclusive 0-100 range", () => {
    const withPercentage = (approximatePercentage: unknown) =>
      readerSaveBodySchema.safeParse({
        ...illustratedSaveBody,
        approximatePercentage,
      });

    expect(withPercentage(0).success).toBe(true);
    expect(withPercentage(100).success).toBe(true);
    expect(withPercentage(-0.1).success).toBe(false);
    expect(withPercentage(100.1).success).toBe(false);
    expect(withPercentage(Number.NaN).success).toBe(false);
    expect(withPercentage(Number.NEGATIVE_INFINITY).success).toBe(false);
  });

  it("keeps a text block index inside the P04 bound", () => {
    const withBlockIndex = (blockIndex: unknown) =>
      readerSaveBodySchema.safeParse({
        ...textSaveBody,
        position: { ...textSaveBody.position, blockIndex },
      });

    expect(withBlockIndex(0).success).toBe(true);
    expect(withBlockIndex(READER_MAX_TEXT_BLOCKS - 1).success).toBe(true);
    expect(withBlockIndex(READER_MAX_TEXT_BLOCKS).success).toBe(false);
    expect(withBlockIndex(-1).success).toBe(false);
    expect(withBlockIndex(1.5).success).toBe(false);
  });
});

describe("P07 reader save command", () => {
  it("accepts the strict illustrated and text command shapes", () => {
    expect(readerSaveBodySchema.safeParse(illustratedSaveBody).success).toBe(
      true,
    );
    expect(readerSaveBodySchema.safeParse(textSaveBody).success).toBe(true);
  });

  it("rejects server-owned authority, timestamps, completion flags and paths", () => {
    const forbiddenFields = [
      { userId: "66666666-6666-4666-8666-666666666666" },
      { role: "ADMIN" },
      { workId: chapterId },
      { completed: true },
      { completedAt: "2026-11-02T10:00:00.000Z" },
      { occurredAt: "2026-11-02T10:00:00.000Z" },
      { storagePath: "chapters/1/2.png" },
      { acceptedOrder: 9 },
    ];

    for (const field of forbiddenFields) {
      const result = readerSaveBodySchema.safeParse({
        ...illustratedSaveBody,
        ...field,
      });
      expect(result.success).toBe(false);
    }
  });

  it("rejects a mismatched position and reading edge content kind", () => {
    const result = readerSaveBodySchema.safeParse({
      ...illustratedSaveBody,
      readingEdge: textSaveBody.readingEdge,
    });

    expect(result.success).toBe(false);
  });

  it("rejects a negative or fractional expected version", () => {
    expect(
      readerSaveBodySchema.safeParse({
        ...illustratedSaveBody,
        expectedVersion: -1,
      }).success,
    ).toBe(false);
    expect(
      readerSaveBodySchema.safeParse({
        ...illustratedSaveBody,
        expectedVersion: 1.5,
      }).success,
    ).toBe(false);
  });

  it("rejects a command identity that is not a UUID", () => {
    expect(
      readerSaveBodySchema.safeParse({
        ...illustratedSaveBody,
        commandId: "not-a-uuid",
      }).success,
    ).toBe(false);
  });

  it("distinguishes a saved change from an unchanged or replayed acknowledgement", () => {
    const progress = {
      state: "saved",
      chapterId,
      workSlug,
      version: 4,
      lastCommandId: commandId,
      locator: illustratedSaveBody.position,
      percentage: 42.5,
      completedAt: null,
      updatedAt: "2026-11-02T10:00:00.000Z",
      anchorStatus: "valid",
    };

    expect(
      readerSaveDataSchema.safeParse({ outcome: "saved", progress }).success,
    ).toBe(true);
    expect(
      readerSaveDataSchema.safeParse({ outcome: "unchanged", progress })
        .success,
    ).toBe(true);
    expect(
      readerSaveDataSchema.safeParse({ outcome: "replayed", progress }).success,
    ).toBe(true);
    expect(
      readerSaveDataSchema.safeParse({ outcome: "accepted", progress }).success,
    ).toBe(false);
  });
});

describe("P07 reader progress states", () => {
  it("keeps an absent progress row distinct from an acknowledged one", () => {
    expect(readerProgressSchema.safeParse({ state: "none" }).success).toBe(
      true,
    );
    expect(readerProgressSchema.safeParse({ state: "saved" }).success).toBe(
      false,
    );
  });

  it("parses a changed anchor as a saved state that keeps its authoritative version", () => {
    const changed = readerProgressSchema.safeParse({
      state: "saved",
      chapterId,
      workSlug,
      version: 7,
      lastCommandId: commandId,
      locator: textSaveBody.position,
      percentage: 10,
      completedAt: "2026-11-02T10:00:00.000Z",
      updatedAt: "2026-11-02T10:00:00.000Z",
      anchorStatus: "changed",
    });

    expect(changed.success).toBe(true);
    if (!changed.success) return;
    expect(changed.data.state).toBe("saved");
    if (changed.data.state !== "saved") return;
    expect(changed.data.version).toBe(7);
    expect(changed.data.anchorStatus).toBe("changed");
  });

  it("rejects a saved state that claims version zero", () => {
    expect(
      readerProgressSchema.safeParse({
        state: "saved",
        chapterId,
        workSlug,
        version: 0,
        lastCommandId: commandId,
        locator: illustratedSaveBody.position,
        percentage: 10,
        completedAt: null,
        updatedAt: "2026-11-02T10:00:00.000Z",
        anchorStatus: "valid",
      }).success,
    ).toBe(false);
  });
});

describe("P07 reader resume states", () => {
  it("distinguishes no history, an available destination and retained history", () => {
    expect(readerResumeSchema.safeParse({ state: "none" }).success).toBe(true);
    expect(
      readerResumeSchema.safeParse({
        state: "available",
        workSlug,
        destination: {
          chapterId,
          chapterNumber: 3,
          locator: illustratedSaveBody.position,
        },
        anchorStatus: "valid",
        percentage: 42.5,
        completedAt: null,
        version: 4,
      }).success,
    ).toBe(true);
    expect(
      readerResumeSchema.safeParse({
        state: "unavailable",
        historyPresent: true,
        completed: true,
      }).success,
    ).toBe(true);
  });

  it("omits every private locator, token and destination from an unavailable result", () => {
    const result = readerResumeSchema.safeParse({
      state: "unavailable",
      historyPresent: true,
      completed: false,
      locator: illustratedSaveBody.position,
      contentToken: digest,
      destination: { chapterId, chapterNumber: 3 },
      workSlug,
    });

    expect(result.success).toBe(false);
  });
});

describe("P07 reader descriptor content", () => {
  const illustratedContent = {
    contentType: "illustrated",
    pages: [
      {
        pageId,
        assetId,
        width: 800,
        height: 1200,
        byteLength: 1024,
      },
    ],
  };

  it("keeps the illustrated and text content variants distinct", () => {
    expect(readerContentSchema.safeParse(illustratedContent).success).toBe(
      true,
    );
    expect(
      readerContentSchema.safeParse({
        contentType: "text",
        document: {
          version: 1,
          blocks: [{ type: "heading", level: 2, text: "مقدمة" }],
        },
        documentDigest: digest,
        blocks: [{ index: 0, digest: otherDigest }],
      }).success,
    ).toBe(true);
    expect(
      readerContentSchema.safeParse({
        contentType: "text",
        document: {
          version: 1,
          blocks: [{ type: "heading", level: 2, text: "مقدمة" }],
        },
        documentDigest: digest,
      }).success,
    ).toBe(false);
  });

  it("caps the described illustrated pages at the P04 bound", () => {
    const page = illustratedContent.pages[0];
    expect(
      readerContentSchema.safeParse({
        contentType: "illustrated",
        pages: Array.from({ length: READER_MAX_PAGES + 1 }, () => page),
      }).success,
    ).toBe(false);
  });

  it("carries no private page URL in the descriptor", () => {
    const result = readerDescriptorSchema.safeParse({
      workSlug,
      workTitle: "Example Work",
      workType: "manga",
      authorName: "مؤلف",
      chapterId,
      chapterNumber: 3,
      chapterTitle: "الفصل الثالث",
      contentToken: digest,
      previousChapter: { chapterNumber: 2, title: "الفصل الثاني" },
      nextChapter: null,
      content: illustratedContent,
      pageUrl: "/api/v1/reader/works/example-work/chapters/3/pages/1/content",
    });

    expect(result.success).toBe(false);
  });
});

describe("P07 reader bodyless operations and visit command", () => {
  it("rejects any body on a bodyless reader operation", () => {
    expect(readerBodylessSchema.safeParse(undefined).success).toBe(true);
    expect(readerBodylessSchema.safeParse({}).success).toBe(false);
    expect(readerBodylessSchema.safeParse(null).success).toBe(false);
  });

  it("accepts only the visit identity in the deliberate open command", () => {
    expect(readerOpenBodySchema.safeParse({ visitId }).success).toBe(true);
    expect(readerOpenBodySchema.safeParse({ visitId, chapterId }).success).toBe(
      false,
    );
    expect(
      readerOpenBodySchema.safeParse({
        visitId,
        occurredAt: "2026-11-02T10:00:00.000Z",
      }).success,
    ).toBe(false);
  });
});

describe("P07 reader route parameters", () => {
  it("reuses the existing Work slug and canonical Chapter number parsing", () => {
    expect(
      readerChapterParamsSchema.safeParse({
        workSlug: "Example-Work",
        chapterNumber: "3",
      }),
    ).toMatchObject({
      success: true,
      data: { workSlug: "example-work", chapterNumber: 3 },
    });
    expect(
      readerChapterParamsSchema.safeParse({
        workSlug: "example-work",
        chapterNumber: "0",
      }).success,
    ).toBe(false);
    expect(
      readerChapterParamsSchema.safeParse({
        workSlug: "example-work",
        chapterNumber: 3,
        pageId,
      }).success,
    ).toBe(false);
  });

  it("requires a page identity for the page delivery parameters", () => {
    expect(
      readerPageParamsSchema.safeParse({
        workSlug: "example-work",
        chapterNumber: 3,
        pageId,
      }).success,
    ).toBe(true);
    expect(
      readerPageParamsSchema.safeParse({
        workSlug: "example-work",
        chapterNumber: 3,
      }).success,
    ).toBe(false);
  });
});

describe("P07 reader error envelope", () => {
  it("keeps the existing validation envelope and field error shape", () => {
    const result = readerErrorResponseSchema.safeParse({
      success: false,
      statusCode: 400,
      code: "VALIDATION_ERROR",
      message: "The request body is invalid.",
      errors: [
        { field: "body.position.offset", message: "must be between 0 and 1" },
      ],
      requestId: "request-1",
      timestamp: "2026-11-02T10:00:00.000Z",
      path: "/api/v1/reader/works/example-work/chapters/3/progress",
    });

    expect(result.success).toBe(true);
  });

  it("keeps the distinct raw-query failure code and rejects an unknown code", () => {
    const base = {
      success: false,
      statusCode: 400,
      message: "Malformed query string.",
      requestId: "request-1",
      timestamp: "2026-11-02T10:00:00.000Z",
      path: "/api/v1/reader/works/example-work/resume",
    };

    expect(
      readerErrorResponseSchema.safeParse({ ...base, code: "BAD_REQUEST" })
        .success,
    ).toBe(true);
    expect(
      readerErrorResponseSchema.safeParse({
        ...base,
        code: "READER_VALIDATION_ERROR",
      }).success,
    ).toBe(false);
  });
});

describe("private page asset precondition", () => {
  it("accepts only one required descriptor asset identity", () => {
    expect(readerPageQuerySchema.parse({ assetId })).toEqual({ assetId });
    for (const query of [
      {},
      { assetId: "bad" },
      { assetId: [assetId, assetId] },
      { assetId: { id: assetId } },
      { assetId, extra: true },
    ]) {
      expect(readerPageQuerySchema.safeParse(query).success).toBe(false);
    }
  });
});
