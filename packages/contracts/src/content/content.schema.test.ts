import { describe, expect, it } from "vitest";

import {
  adminCategoryListDataSchema,
  adminCategoryMoveDataSchema,
  adminCategorySchema,
  adminChapterSchema,
  adminChapterListDataSchema,
  adminChapterListQuerySchema,
  adminChapterSummarySchema,
  adminWorkDataSchema,
  adminWorkListDataSchema,
  adminWorkListItemSchema,
  adminWorkListQuerySchema,
  adminWorkSchema,
  catalogSitemapDataSchema,
  catalogNoQuerySchema,
  catalogDetailDataSchema,
  catalogHomeDataSchema,
  catalogFeaturedPageDataSchema,
  catalogFeaturedQuerySchema,
  catalogCategoryListQuerySchema,
  catalogCategorySchema,
  catalogWorkListQuerySchema,
  catalogWorkSchema,
  catalogWorkListResponseSchema,
  catalogCategoryListResponseSchema,
  categoryListQuerySchema,
  categoryPositionBodySchema,
  contentErrorCodeSchema,
  contentOperationErrorCodeSchema,
  createCategoryBodySchema,
  createChapterBodySchema,
  createWorkBodySchema,
  publicChapterSchema,
  replaceWorkCategoriesBodySchema,
  structuredTextDocumentSchema,
  updateCategoryBodySchema,
  updateChapterBodySchema,
  updateWorkBodySchema,
  workTagSchema,
  workTypeSchema,
} from "./content.schema.ts";

const firstId = "11111111-1111-4111-8111-111111111111";
const secondId = "22222222-2222-4222-8222-222222222222";

const validStructuredText = {
  version: 1,
  blocks: [
    { type: "heading", level: 2, text: "عنوان" },
    {
      type: "paragraph",
      content: [
        { text: "نص", bold: true },
        { text: "رابط", italic: true, href: "/works/example" },
      ],
    },
    { type: "list", ordered: false, items: ["الأول", "الثاني"] },
  ],
} as const;

describe("content request contracts", () => {
  it("owns the complete browser-safe P01 conflict-code vocabulary", () => {
    expect(contentErrorCodeSchema.options).toEqual([
      "CONTENT_CONFLICT",
      "CONTENT_SLUG_CONFLICT",
      "CONTENT_IMMUTABLE",
      "CONTENT_TYPE_CONFLICT",
      "CONTENT_TRANSITION_CONFLICT",
      "CONTENT_STALE_WRITE",
      "CONTENT_CATEGORY_IN_USE",
      "CONTENT_NOT_READY",
      "CONTENT_FEATURED_CONFLICT",
    ]);
    expect(contentErrorCodeSchema.safeParse("P2002").success).toBe(false);
    expect(contentOperationErrorCodeSchema.safeParse("NOT_FOUND").success).toBe(
      true,
    );
    expect(
      contentOperationErrorCodeSchema.safeParse("CONTENT_STALE_WRITE").success,
    ).toBe(true);
    expect(contentOperationErrorCodeSchema.safeParse("P2002").success).toBe(
      false,
    );
  });

  it("accepts canonical work values and rejects legacy fixture values", () => {
    expect(workTypeSchema.options).toEqual([
      "manga",
      "manhwa",
      "manhua",
      "comics",
      "novel",
      "text-story",
    ]);
    expect(workTypeSchema.safeParse("comic").success).toBe(false);
    expect(workTypeSchema.safeParse("short-story").success).toBe(false);
  });

  it("normalizes bounded Category and Work values and rejects authority fields", () => {
    expect(
      createCategoryBodySchema.parse({
        displayName: "  أكشن  ",
        slug: "  Action ",
      }),
    ).toEqual({ displayName: "أكشن", slug: "action" });
    expect(
      createWorkBodySchema.safeParse({
        title: "عمل",
        slug: "work",
        type: "manga",
        storyStatus: "ongoing",
        publicationStatus: "published",
      }).success,
    ).toBe(false);
  });

  it("accepts optional Work type for immutable-field handling", () => {
    expect(
      updateWorkBodySchema.parse({
        expectedVersion: 2,
        type: "text-story",
      }),
    ).toEqual({ expectedVersion: 2, type: "text-story" });
  });

  it("rejects duplicate Category IDs but permits an empty authoritative set", () => {
    expect(
      replaceWorkCategoriesBodySchema.safeParse({
        expectedVersion: 0,
        categoryIds: [firstId, firstId],
      }).success,
    ).toBe(false);
    expect(
      replaceWorkCategoriesBodySchema.parse({
        expectedVersion: 0,
        categoryIds: [],
      }),
    ).toEqual({ expectedVersion: 0, categoryIds: [] });
  });

  it("distinguishes omitted illustrated pages from an explicit empty set", () => {
    expect(
      createChapterBodySchema.safeParse({ number: 1, title: "فصل" }).success,
    ).toBe(true);
    expect(
      createChapterBodySchema.safeParse({ number: 1, title: "فصل", pages: [] })
        .success,
    ).toBe(true);
    expect(
      createChapterBodySchema.safeParse({
        number: 1,
        title: "فصل",
        pages: [{ assetId: firstId }, { assetId: secondId }],
      }).success,
    ).toBe(true);
  });

  it("accepts only the supported versioned structured-text vocabulary", () => {
    expect(structuredTextDocumentSchema.parse(validStructuredText)).toEqual(
      validStructuredText,
    );

    for (const block of [
      { type: "raw", html: "<script>alert(1)</script>" },
      { type: "quote", text: "fixture-only quote" },
      { type: "image", src: "/private/path" },
      { type: "embed", url: "https://example.com" },
      { type: "script", code: "alert(1)" },
    ]) {
      expect(
        structuredTextDocumentSchema.safeParse({
          version: 1,
          blocks: [block],
        }).success,
      ).toBe(false);
    }

    expect(
      structuredTextDocumentSchema.safeParse({ version: 2, blocks: [] })
        .success,
    ).toBe(false);
    expect(
      structuredTextDocumentSchema.safeParse({ version: 1, blocks: [] })
        .success,
    ).toBe(false);
  });

  it("distinguishes an incomplete text draft from an invalid empty document", () => {
    expect(
      createChapterBodySchema.parse({
        number: 1,
        title: "Text draft",
        textContent: null,
      }),
    ).toEqual({ number: 1, title: "Text draft", textContent: null });
    expect(
      updateChapterBodySchema.parse({ expectedVersion: 0, textContent: null }),
    ).toEqual({ expectedVersion: 0, textContent: null });
    expect(
      createChapterBodySchema.safeParse({
        number: 1,
        title: "Text draft",
        textContent: { version: 1, blocks: [] },
      }).success,
    ).toBe(false);
    expect(
      createChapterBodySchema.safeParse({
        number: 1,
        title: "Text draft",
        textContent: null,
        pages: [],
      }).success,
    ).toBe(false);
  });

  it("enforces structural, leaf, link, and aggregate bounds", () => {
    expect(
      structuredTextDocumentSchema.safeParse({
        version: 1,
        blocks: Array.from({ length: 501 }, () => ({
          type: "heading",
          level: 2,
          text: "x",
        })),
      }).success,
    ).toBe(false);
    expect(
      structuredTextDocumentSchema.safeParse({
        version: 1,
        blocks: [
          {
            type: "paragraph",
            content: Array.from({ length: 201 }, () => ({ text: "x" })),
          },
        ],
      }).success,
    ).toBe(false);
    expect(
      structuredTextDocumentSchema.safeParse({
        version: 1,
        blocks: [
          {
            type: "list",
            ordered: true,
            items: Array.from({ length: 201 }, () => "x"),
          },
        ],
      }).success,
    ).toBe(false);
    expect(
      structuredTextDocumentSchema.safeParse({
        version: 1,
        blocks: [{ type: "heading", level: 2, text: "x".repeat(4_001) }],
      }).success,
    ).toBe(false);
    expect(
      structuredTextDocumentSchema.safeParse({
        version: 1,
        blocks: [
          {
            type: "paragraph",
            content: [{ text: "x", href: "/" + "a".repeat(2_048) }],
          },
        ],
      }).success,
    ).toBe(false);
    expect(
      structuredTextDocumentSchema.safeParse({
        version: 1,
        blocks: Array.from({ length: 132 }, () => ({
          type: "heading",
          level: 2,
          text: "x".repeat(4_000),
        })),
      }).success,
    ).toBe(false);
  });

  it("rejects controls, unsafe links, malformed nesting, and unknown fields", () => {
    for (const href of [
      "https://example.com",
      "//example.com/path",
      "/path\\segment",
      "/path\u0000segment",
    ]) {
      expect(
        structuredTextDocumentSchema.safeParse({
          version: 1,
          blocks: [{ type: "paragraph", content: [{ text: "x", href }] }],
        }).success,
      ).toBe(false);
    }
    expect(
      structuredTextDocumentSchema.safeParse({
        version: 1,
        blocks: [{ type: "heading", level: 2, text: "bad\u0001text" }],
      }).success,
    ).toBe(false);
    expect(
      structuredTextDocumentSchema.safeParse({
        version: 1,
        blocks: [
          { type: "paragraph", content: [{ text: "x", html: "<b>x</b>" }] },
        ],
      }).success,
    ).toBe(false);
    expect(
      structuredTextDocumentSchema.safeParse({
        version: 1,
        blocks: [{ type: "paragraph", content: [{ value: "x" }] }],
      }).success,
    ).toBe(false);
  });

  it("enforces representation exclusivity, page bounds, and precise duplicate paths", () => {
    expect(
      createChapterBodySchema.safeParse({
        number: 1,
        title: "Chapter",
        textContent: validStructuredText,
        pages: [{ assetId: firstId }],
      }).success,
    ).toBe(false);
    expect(
      updateChapterBodySchema.safeParse({ expectedVersion: 0, pages: [] })
        .success,
    ).toBe(true);
    expect(
      createChapterBodySchema.safeParse({
        number: 2_147_483_648,
        title: "Chapter",
      }).success,
    ).toBe(false);
    expect(
      createChapterBodySchema.safeParse({
        number: 1,
        title: "Chapter",
        pages: Array.from({ length: 501 }, (_, index) => ({
          assetId: index % 2 === 0 ? firstId : secondId,
        })),
      }).success,
    ).toBe(false);

    const duplicate = updateChapterBodySchema.safeParse({
      expectedVersion: 0,
      pages: [
        { id: firstId, assetId: secondId },
        { id: firstId, assetId: secondId },
      ],
    });
    expect(duplicate.success).toBe(false);
    if (!duplicate.success) {
      expect(duplicate.error.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ path: ["pages", 1, "id"] }),
        ]),
      );
    }
  });

  it("normalizes title and rejects invalid page and privileged fields", () => {
    expect(
      createChapterBodySchema.parse({
        number: 1,
        title: "  Cafe\u0301  ",
        pages: [{ assetId: firstId }],
      }).title,
    ).toBe("Café");
    for (const title of ["", "   ", "x".repeat(201), "bad\u0000title"]) {
      expect(
        createChapterBodySchema.safeParse({ number: 1, title }).success,
      ).toBe(false);
    }
    expect(
      createChapterBodySchema.safeParse({
        number: 1,
        title: "Chapter",
        pages: [{ assetId: firstId, position: 1 }],
      }).success,
    ).toBe(false);
    expect(
      createChapterBodySchema.safeParse({
        number: 1,
        title: "Chapter",
        pages: [{ id: secondId, assetId: firstId }],
      }).success,
    ).toBe(false);
    expect(
      updateChapterBodySchema.safeParse({
        expectedVersion: 0,
        title: "Revised",
      }).success,
    ).toBe(true);
  });
});

describe("content response allowlists", () => {
  it("rejects body and page metadata from public Chapter projections", () => {
    const chapter = {
      id: firstId,
      workId: secondId,
      number: 1,
      title: "Chapter",
      contentType: "illustrated",
      publishedAt: "2026-09-22T00:00:00.000Z",
    };
    expect(publicChapterSchema.safeParse(chapter).success).toBe(true);
    expect(
      publicChapterSchema.safeParse({ ...chapter, title: undefined }).success,
    ).toBe(false);
    expect(
      publicChapterSchema.safeParse({ ...chapter, pages: [] }).success,
    ).toBe(false);
  });

  it("requires the documented nullable content representation for admin Chapters", () => {
    const chapter = {
      id: firstId,
      workId: secondId,
      number: 1,
      title: "Chapter",
      contentType: "illustrated",
      publicationStatus: "draft",
      publishedAt: null,
      version: 0,
      createdAt: "2026-09-22T00:00:00.000Z",
      updatedAt: "2026-09-22T00:00:00.000Z",
      textContent: null,
      pages: [],
      readyForPublication: false,
    };
    expect(adminChapterSchema.safeParse(chapter).success).toBe(true);
    expect(
      adminChapterListDataSchema.safeParse({
        items: [chapter],
        pagination: {
          page: 1,
          limit: 25,
          total: 1,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      }).success,
    ).toBe(false);
  });

  it("bounds and normalizes Work-scoped Chapter list filters", () => {
    expect(
      adminChapterListQuerySchema.parse({
        search: "  Cafe\u0301  ",
        sort: "published_desc",
      }),
    ).toEqual({ page: 1, limit: 25, search: "Café", sort: "published_desc" });
    for (const query of [
      { page: "100001" },
      { limit: "101" },
      { sort: "views" },
      { publicationStatus: "scheduled" },
      { search: "x".repeat(201) },
      { search: "bad\u0000text" },
      { unknown: "value" },
    ])
      expect(adminChapterListQuerySchema.safeParse(query).success).toBe(false);
  });

  it("keeps list summaries free of Chapter bodies and private page associations", () => {
    const summary = {
      id: firstId,
      workId: secondId,
      number: 1,
      title: "Chapter",
      contentType: "text",
      publicationStatus: "draft",
      publishedAt: null,
      version: 0,
      createdAt: "2026-09-22T00:00:00.000Z",
      updatedAt: "2026-09-22T00:00:00.000Z",
      readyForPublication: false,
    };
    expect(adminChapterSummarySchema.parse(summary)).toEqual(summary);
    expect(
      adminChapterSummarySchema.safeParse({ ...summary, textContent: null })
        .success,
    ).toBe(false);
    expect(
      adminChapterListDataSchema.safeParse({
        items: [{ ...summary, pages: [] }],
        pagination: {
          page: 1,
          limit: 25,
          total: 1,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      }).success,
    ).toBe(false);
  });
});

describe("category management contracts", () => {
  const category = {
    id: firstId,
    displayName: "أكشن",
    slug: "action",
    enabled: true,
    displayPosition: 1,
    worksCount: 2,
    version: 0,
    createdAt: "2026-09-22T00:00:00.000Z",
    updatedAt: "2026-09-22T00:00:00.000Z",
  };

  it("accepts optional recovery UUIDs and rejects unsupported create fields", () => {
    expect(
      createCategoryBodySchema.parse({
        id: firstId,
        displayName: " أكشن ",
        slug: " Action ",
      }),
    ).toEqual({ id: firstId, displayName: "أكشن", slug: "action" });
    expect(
      createCategoryBodySchema.parse({ displayName: "أكشن", slug: "action" }),
    ).toEqual({ displayName: "أكشن", slug: "action" });
    expect(
      createCategoryBodySchema.safeParse({
        id: "not-a-uuid",
        displayName: "أكشن",
        slug: "action",
      }).success,
    ).toBe(false);
    expect(
      createCategoryBodySchema.safeParse({
        displayName: "أكشن",
        slug: "action",
        enabled: false,
        displayPosition: 3,
      }).success,
    ).toBe(false);
  });

  it("accepts mutable category fields but rejects null, empty, and unknown input", () => {
    expect(
      updateCategoryBodySchema.parse({ expectedVersion: 2, enabled: false }),
    ).toEqual({ expectedVersion: 2, enabled: false });
    expect(
      updateCategoryBodySchema.parse({
        expectedVersion: 2,
        displayName: " الاسم ",
        slug: "ACTION",
      }),
    ).toEqual({ expectedVersion: 2, displayName: "الاسم", slug: "action" });
    expect(
      updateCategoryBodySchema.safeParse({
        expectedVersion: 2,
        enabled: null,
      }).success,
    ).toBe(false);
    expect(
      updateCategoryBodySchema.safeParse({ expectedVersion: 2 }).success,
    ).toBe(false);
    expect(
      updateCategoryBodySchema.safeParse({
        expectedVersion: 2,
        enabled: true,
        ownerId: firstId,
      }).success,
    ).toBe(false);
  });

  it("bounds and normalizes database-side category list filters", () => {
    expect(categoryListQuerySchema.parse({})).toEqual({ page: 1, limit: 25 });
    expect(
      categoryListQuerySchema.parse({
        page: "100000",
        limit: "100",
        search: "  خيال ",
        enabled: "false",
      }),
    ).toEqual({ page: 100_000, limit: 100, search: "خيال", enabled: false });
    for (const query of [
      { page: "100001" },
      { limit: "101" },
      { search: "x".repeat(101) },
      { enabled: "maybe" },
      { sort: "displayName" },
    ]) {
      expect(categoryListQuerySchema.safeParse(query).success).toBe(false);
    }
  });

  it("validates adjacent position requests and strict move outputs", () => {
    expect(
      categoryPositionBodySchema.parse({
        expectedVersion: 3,
        targetPosition: 2,
      }),
    ).toEqual({ expectedVersion: 3, targetPosition: 2 });
    expect(
      categoryPositionBodySchema.safeParse({
        expectedVersion: 3,
        targetPosition: 0,
      }).success,
    ).toBe(false);
    expect(
      categoryPositionBodySchema.safeParse({
        expectedVersion: 3,
        targetPosition: 2,
        displayName: "unsupported",
      }).success,
    ).toBe(false);
    expect(
      adminCategoryMoveDataSchema.parse({
        category,
        displacedCategory: { ...category, id: secondId, displayPosition: 2 },
      }),
    ).toEqual({
      category,
      displacedCategory: { ...category, id: secondId, displayPosition: 2 },
    });
    expect(
      adminCategoryMoveDataSchema.safeParse({
        category,
        displacedCategory: null,
        rawRecord: {},
      }).success,
    ).toBe(false);
    expect(
      adminCategoryListDataSchema.safeParse({
        items: [{ ...category, ownerId: secondId }],
        pagination: {
          page: 1,
          limit: 25,
          total: 1,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      }).success,
    ).toBe(false);
  });

  it("publishes safe category management error codes only", () => {
    expect(contentErrorCodeSchema.options).toContain("CONTENT_CATEGORY_IN_USE");
    expect(
      contentOperationErrorCodeSchema.safeParse("CONTENT_CATEGORY_IN_USE")
        .success,
    ).toBe(true);
    expect(
      adminCategorySchema.safeParse({ ...category, privateNote: "secret" })
        .success,
    ).toBe(false);
  });
});

describe("Phase 4 work editorial contracts", () => {
  const minimumSynopsis = "s".repeat(20);

  it("preserves minimal P01 create and update bodies while accepting optional recovery identity", () => {
    expect(
      createWorkBodySchema.parse({
        title: "Legacy Work",
        slug: "legacy-work",
        type: "manga",
        storyStatus: "ongoing",
      }),
    ).toEqual({
      title: "Legacy Work",
      slug: "legacy-work",
      type: "manga",
      storyStatus: "ongoing",
    });
    expect(
      createWorkBodySchema.parse({
        id: firstId,
        title: "  Legacy Work  ",
        slug: " Legacy-Work ",
        type: "text-story",
        storyStatus: "completed",
      }),
    ).toEqual({
      id: firstId,
      title: "Legacy Work",
      slug: "legacy-work",
      type: "text-story",
      storyStatus: "completed",
    });
    expect(
      createWorkBodySchema.safeParse({
        id: "not-a-uuid",
        title: "Legacy Work",
        slug: "legacy-work",
        type: "manga",
        storyStatus: "ongoing",
      }).success,
    ).toBe(false);
    expect(
      updateWorkBodySchema.parse({
        expectedVersion: 4,
        title: "Existing P01 edit",
        slug: "legacy-work",
        type: "manga",
      }),
    ).toEqual({
      expectedVersion: 4,
      title: "Existing P01 edit",
      slug: "legacy-work",
      type: "manga",
    });
  });

  it("normalizes rich create metadata, ordered tags, category IDs, media IDs and featured pair", () => {
    const work = createWorkBodySchema.parse({
      id: firstId,
      title: "  عمل  ",
      slug: "work",
      type: "manga",
      storyStatus: "ongoing",
      alternativeTitle: "  Alternative  ",
      synopsis: `  ${minimumSynopsis}  `,
      author: "  Author  ",
      artist: " Artist ",
      categoryIds: [secondId],
      tags: [" Café ", "Adventure"],
      coverAssetId: firstId,
      backgroundAssetId: null,
      featuredHome: true,
      featuredOrder: 2,
    });
    expect(work).toMatchObject({
      id: firstId,
      title: "عمل",
      alternativeTitle: "Alternative",
      synopsis: minimumSynopsis,
      author: "Author",
      artist: "Artist",
      categoryIds: [secondId],
      tags: ["Café", "Adventure"],
      coverAssetId: firstId,
      backgroundAssetId: null,
      featuredHome: true,
      featuredOrder: 2,
    });
    expect(workTagSchema.parse("  Café  ")).toBe("Café");
    expect(workTagSchema.parse("Cafe\u0301")).toBe("Café");
    expect(
      createWorkBodySchema.parse({
        title: "Work",
        slug: "work",
        type: "manga",
        storyStatus: "ongoing",
        categoryIds: [secondId.toUpperCase()],
        coverAssetId: firstId.toUpperCase(),
      }),
    ).toMatchObject({
      categoryIds: [secondId],
      coverAssetId: firstId,
    });
  });

  it("preserves PATCH omission, nullable clears, explicit empty sets, and immutable identity echoes", () => {
    expect(
      updateWorkBodySchema.parse({
        expectedVersion: 3,
        title: "Updated",
        slug: "saved-slug",
        type: "manga",
      }),
    ).toEqual({
      expectedVersion: 3,
      title: "Updated",
      slug: "saved-slug",
      type: "manga",
    });
    expect(
      updateWorkBodySchema.parse({
        expectedVersion: 3,
        alternativeTitle: null,
        synopsis: null,
        author: null,
        artist: null,
        coverAssetId: null,
        backgroundAssetId: null,
        categoryIds: [],
        tags: [],
        featuredHome: false,
        featuredOrder: null,
      }),
    ).toEqual({
      expectedVersion: 3,
      alternativeTitle: null,
      synopsis: null,
      author: null,
      artist: null,
      coverAssetId: null,
      backgroundAssetId: null,
      categoryIds: [],
      tags: [],
      featuredHome: false,
      featuredOrder: null,
    });
    const omitted = updateWorkBodySchema.parse({
      expectedVersion: 3,
      title: "Only title changes",
    });
    expect(omitted).not.toHaveProperty("categoryIds");
    expect(omitted).not.toHaveProperty("tags");
    expect(omitted).not.toHaveProperty("coverAssetId");
    expect(
      updateWorkBodySchema.safeParse({
        expectedVersion: 3,
        categoryIds: null,
      }).success,
    ).toBe(false);
    expect(
      updateWorkBodySchema.safeParse({ expectedVersion: 3, tags: null })
        .success,
    ).toBe(false);
  });

  it("enforces editorial bounds, distinct normalized sets, and the category ceiling", () => {
    const base = {
      title: "Work",
      slug: "work",
      type: "manga",
      storyStatus: "ongoing",
    } as const;
    expect(
      createWorkBodySchema.safeParse({ ...base, title: "x".repeat(201) })
        .success,
    ).toBe(false);
    expect(
      createWorkBodySchema.safeParse({
        ...base,
        alternativeTitle: "x".repeat(201),
      }).success,
    ).toBe(false);
    expect(
      createWorkBodySchema.safeParse({ ...base, synopsis: "s".repeat(19) })
        .success,
    ).toBe(false);
    expect(
      createWorkBodySchema.safeParse({ ...base, synopsis: "s".repeat(5_001) })
        .success,
    ).toBe(false);
    expect(
      createWorkBodySchema.safeParse({ ...base, author: "x".repeat(151) })
        .success,
    ).toBe(false);
    expect(
      createWorkBodySchema.safeParse({ ...base, artist: "x".repeat(151) })
        .success,
    ).toBe(false);
    expect(
      createWorkBodySchema.safeParse({ ...base, tags: ["x".repeat(41)] })
        .success,
    ).toBe(false);
    expect(
      createWorkBodySchema.safeParse({
        ...base,
        tags: Array.from({ length: 21 }, (_, index) => `tag-${String(index)}`),
      }).success,
    ).toBe(false);
    const oneHundredCategoryIds = Array.from(
      { length: 100 },
      (_, index) =>
        `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
    );
    expect(
      createWorkBodySchema.parse({
        ...base,
        categoryIds: oneHundredCategoryIds,
      }).categoryIds,
    ).toEqual(oneHundredCategoryIds);
    expect(
      createWorkBodySchema.safeParse({
        ...base,
        categoryIds: [
          ...oneHundredCategoryIds,
          "99999999-9999-4999-8999-999999999999",
        ],
      }).success,
    ).toBe(false);
    expect(
      createWorkBodySchema.safeParse({
        ...base,
        categoryIds: [firstId, firstId],
      }).success,
    ).toBe(false);
    expect(
      createWorkBodySchema.safeParse({
        ...base,
        categoryIds: [firstId, firstId.toUpperCase()],
      }).success,
    ).toBe(false);
    expect(
      createWorkBodySchema.safeParse({
        ...base,
        tags: ["Adventure", " Adventure "],
      }).success,
    ).toBe(false);
    expect(
      createWorkBodySchema.safeParse({
        ...base,
        tags: ["Café", "Cafe\u0301"],
      }).success,
    ).toBe(false);
    expect(
      createWorkBodySchema.safeParse({ ...base, coverAssetId: "not-a-uuid" })
        .success,
    ).toBe(false);
    expect(
      createWorkBodySchema.safeParse({ ...base, author: "bad\u0001text" })
        .success,
    ).toBe(false);
    expect(
      createWorkBodySchema.safeParse({
        ...base,
        publicationStatus: "published",
      }).success,
    ).toBe(false);
  });

  it("allows automatic featured positions and rejects inconsistent explicit positions", () => {
    const base = {
      title: "Work",
      slug: "work",
      type: "manga",
      storyStatus: "ongoing",
    } as const;
    expect(createWorkBodySchema.safeParse(base).success).toBe(true);
    expect(
      createWorkBodySchema.safeParse({ ...base, featuredHome: true }).success,
    ).toBe(true);
    expect(
      createWorkBodySchema.safeParse({ ...base, featuredOrder: 1 }).success,
    ).toBe(false);
    expect(
      createWorkBodySchema.safeParse({
        ...base,
        featuredHome: false,
        featuredOrder: 1,
      }).success,
    ).toBe(false);
    expect(
      createWorkBodySchema.safeParse({
        ...base,
        featuredHome: true,
        featuredOrder: null,
      }).success,
    ).toBe(false);
    expect(
      updateWorkBodySchema.safeParse({
        expectedVersion: 0,
        featuredHome: true,
      }).success,
    ).toBe(true);
  });

  it("requires a rich strict admin DTO while keeping the public projection private", () => {
    const category = {
      id: firstId,
      displayName: "Action",
      slug: "action",
      enabled: false,
      displayPosition: 1,
      worksCount: 1,
      version: 0,
      createdAt: "2026-09-22T00:00:00.000Z",
      updatedAt: "2026-09-22T00:00:00.000Z",
    };
    const work = {
      id: secondId,
      title: "Work",
      alternativeTitle: null,
      synopsis: null,
      author: null,
      artist: null,
      slug: "work",
      type: "manga",
      storyStatus: "ongoing",
      publicationStatus: "draft",
      publishedAt: null,
      featuredHome: false,
      featuredOrder: null,
      coverAssetId: null,
      backgroundAssetId: null,
      tags: [],
      version: 0,
      createdAt: "2026-09-22T00:00:00.000Z",
      updatedAt: "2026-09-22T00:00:00.000Z",
      categories: [category],
    };
    expect(adminWorkSchema.parse(work)).toEqual(work);
    expect(adminWorkDataSchema.parse({ work })).toEqual({ work });
    expect(
      adminWorkSchema.safeParse({ ...work, relativeKey: "private/path" })
        .success,
    ).toBe(false);
    expect(
      adminWorkSchema.safeParse({ ...work, rawStoragePath: "private/path" })
        .success,
    ).toBe(false);
  });
});

describe("Phase 5 publication commands", () => {
  const base = {
    title: "Ready Work",
    slug: "ready-work",
    type: "manga",
    storyStatus: "ongoing",
  };

  it("accepts atomic create and edit publication targets only", () => {
    expect(
      createWorkBodySchema.safeParse({ ...base, targetState: "published" })
        .success,
    ).toBe(true);
    expect(
      createWorkBodySchema.safeParse({ ...base, targetState: "archived" })
        .success,
    ).toBe(false);
    expect(
      updateWorkBodySchema.safeParse({
        expectedVersion: 1,
        targetState: "published",
      }).success,
    ).toBe(true);
    expect(
      updateWorkBodySchema.safeParse({
        expectedVersion: 1,
        targetState: "draft",
      }).success,
    ).toBe(false);
  });
});

describe("Phase 6 administrative Work listing", () => {
  it("normalizes bounded combined criteria and rejects unsupported queries", () => {
    expect(
      adminWorkListQuerySchema.parse({
        page: "2",
        limit: "100",
        search: "  Example  ",
        type: "manga",
        storyStatus: "ongoing",
        publicationStatus: "archived",
        sort: "chapters",
      }),
    ).toEqual({
      page: 2,
      limit: 100,
      search: "Example",
      type: "manga",
      storyStatus: "ongoing",
      publicationStatus: "archived",
      sort: "chapters",
    });
    for (const sort of ["updated", "oldest", "title", "chapters"]) {
      expect(adminWorkListQuerySchema.parse({ sort }).sort).toBe(sort);
    }
    for (const query of [
      { page: "100001" },
      { limit: "101" },
      { search: "x".repeat(201) },
      { sort: "views" },
      { unexpected: "field" },
    ]) {
      expect(adminWorkListQuerySchema.safeParse(query).success).toBe(false);
    }
  });

  it("accepts only the bounded summary and stable pagination envelope", () => {
    const item = {
      id: firstId,
      title: "Saved Work",
      alternativeTitle: null,
      slug: "saved-work",
      type: "manga",
      storyStatus: "ongoing",
      publicationStatus: "draft",
      publishedAt: null,
      featuredHome: false,
      featuredOrder: null,
      coverAssetId: null,
      chapterCount: 0,
      version: 0,
      createdAt: "2026-09-22T00:00:00.000Z",
      updatedAt: "2026-09-22T00:00:00.000Z",
    };
    const data = {
      items: [item],
      pagination: {
        page: 1,
        limit: 25,
        total: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    };
    expect(adminWorkListDataSchema.parse(data)).toEqual(data);
    expect(
      adminWorkListItemSchema.safeParse({ ...item, views: 10 }).success,
    ).toBe(false);
  });
});

describe("public catalog wire contracts", () => {
  const card = {
    slug: "saved-work",
    title: "Saved Work",
    alternativeTitle: null,
    type: "manga",
    storyStatus: "ongoing",
    publishedAt: "2026-09-27T00:00:00.000Z",
    categories: [{ slug: "action", displayName: "Action" }],
    coverPath: "/api/v1/content/works/saved-work/cover",
  };
  const pagination = {
    page: 1,
    limit: 12,
    total: 1,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false,
  };
  const envelope = {
    success: true,
    statusCode: 200,
    message: "Catalog loaded.",
    data: { items: [card], pagination },
    requestId: "catalog-contract",
    timestamp: "2026-09-27T00:00:00.000Z",
    path: "/api/v1/content/catalog/works",
  };

  it("normalizes search and defaults without dropping an unknown category", () => {
    expect(
      catalogWorkListQuerySchema.parse({
        q: "  Cafe\u0301  ",
        category: "Unknown-Category",
        page: "002",
      }),
    ).toEqual({
      view: "all",
      q: "Café",
      category: "unknown-category",
      sort: "newest",
      page: 2,
    });
    expect(catalogWorkListQuerySchema.parse({ q: "   " })).toEqual({
      view: "all",
      sort: "newest",
      page: 1,
    });
    expect(catalogCategoryListQuerySchema.parse({ q: "   " })).toEqual({
      page: 1,
    });
    expect(
      catalogWorkListQuerySchema.parse({ page: "1000", q: "x".repeat(100) })
        .page,
    ).toBe(1000);
  });

  it.each([
    { page: "0" },
    { page: "1001" },
    { page: "1.5" },
    { page: "1e2" },
    { page: ["1", "2"] },
    { q: ["first", "second"] },
    { q: "x".repeat(101) },
    { q: "\nprivate" },
    { q: null },
    { category: "" },
    { category: ["one", "two"] },
    { type: "short-story" },
    { status: "unknown" },
    { sort: "rating" },
    { limit: "100" },
    { view: "stories", type: "manga" },
  ])("rejects invalid/repeated or authority-expanding query %#", (query) => {
    expect(catalogWorkListQuerySchema.safeParse(query).success).toBe(false);
  });

  it.each(["manga", "manhwa", "manhua", "comics", "novel", "text-story"])(
    "supports public %s cards and enforces the stories restriction",
    (type) => {
      expect(catalogWorkSchema.parse({ ...card, type }).type).toBe(type);
      const result = catalogWorkListQuerySchema.safeParse({
        view: "stories",
        type,
      });
      expect(result.success).toBe(type === "novel" || type === "text-story");
      if (!result.success)
        expect(
          result.error.issues.some((issue) => issue.path[0] === "type"),
        ).toBe(true);
    },
  );

  it.each([
    { id: firstId },
    { version: 1 },
    { coverAssetId: firstId },
    { rating: 0 },
    { textContent: validStructuredText },
  ])("rejects nonpublic card field %#", (privateFields) => {
    expect(
      catalogWorkSchema.safeParse({ ...card, ...privateFields }).success,
    ).toBe(false);
  });

  it("accepts only work-scoped imagery and enabled category projections", () => {
    for (const coverPath of [
      "https://example.test/cover",
      "/api/v1/media/assets/" + firstId + "/content",
      "/api/v1/content/works/another-work/cover",
      "/private/storage/cover.jpg",
    ])
      expect(catalogWorkSchema.safeParse({ ...card, coverPath }).success).toBe(
        false,
      );
    expect(
      catalogWorkSchema.safeParse({ ...card, alternativeTitle: "" }).success,
    ).toBe(false);
    expect(
      catalogWorkSchema.safeParse({ ...card, categories: [] }).success,
    ).toBe(false);
    expect(
      catalogCategorySchema.safeParse({
        slug: "action",
        displayName: "Action",
        enabled: true,
      }).success,
    ).toBe(false);
    expect(
      catalogCategoryListQuerySchema.safeParse({ q: ["a", "b"] }).success,
    ).toBe(false);
  });

  it("requires consistent optional top-level pagination and fixed page sizes", () => {
    expect(
      catalogWorkListResponseSchema.parse(envelope).data.items,
    ).toHaveLength(1);
    expect(
      catalogWorkListResponseSchema.parse({
        ...envelope,
        paginationMeta: pagination,
      }).paginationMeta,
    ).toEqual(pagination);
    expect(
      catalogWorkListResponseSchema.safeParse({
        ...envelope,
        paginationMeta: { ...pagination, page: 2, hasPreviousPage: true },
      }).success,
    ).toBe(false);
    expect(
      catalogWorkListResponseSchema.safeParse({
        ...envelope,
        data: { items: [card, card], pagination: { ...pagination, total: 2 } },
      }).success,
    ).toBe(false);
    expect(
      catalogWorkListResponseSchema.safeParse({
        ...envelope,
        data: { items: [card], pagination: { ...pagination, limit: 25 } },
      }).success,
    ).toBe(false);
    const categoryPagination = { ...pagination, limit: 24 };
    expect(
      catalogCategoryListResponseSchema.parse({
        ...envelope,
        data: { items: card.categories, pagination: categoryPagination },
        paginationMeta: categoryPagination,
      }).data.items,
    ).toEqual(card.categories);
    expect(
      catalogCategoryListResponseSchema.safeParse({
        ...envelope,
        data: { items: card.categories, pagination: categoryPagination },
        paginationMeta: pagination,
      }).success,
    ).toBe(false);
  });
});

describe("public home contract", () => {
  const category = { slug: "action", displayName: "Action" };
  const work = {
    slug: "saved-work",
    title: "Saved Work",
    alternativeTitle: null,
    type: "novel",
    storyStatus: "ongoing",
    publishedAt: "2026-09-27T12:00:00.000Z",
    categories: [category],
    coverPath: "/api/v1/content/works/saved-work/cover",
  };
  const chapter = {
    number: 1,
    title: "Saved Chapter",
    contentType: "text",
    publishedAt: "2026-09-27T12:00:00.000Z",
  };
  const featured = {
    ...work,
    synopsis: null,
    backgroundPath: null,
    firstChapterNumber: 1,
  };
  const home = {
    featured: [featured],
    featuredNextAfter: null,
    trending: [work],
    categoryShortcuts: [category],
    latestReleases: [{ work, chapters: [chapter] }],
    suggestions: [{ category, works: [work] }],
  };
  it("accepts bounded saved projections and genuinely empty sections", () => {
    expect(catalogHomeDataSchema.parse(home)).toEqual(home);
    expect(
      catalogHomeDataSchema.parse({
        featured: [],
        featuredNextAfter: null,
        trending: [],
        categoryShortcuts: [],
        latestReleases: [],
        suggestions: [],
      }),
    ).toEqual({
      featured: [],
      featuredNextAfter: null,
      trending: [],
      categoryShortcuts: [],
      latestReleases: [],
      suggestions: [],
    });
    const drama = { slug: "drama", displayName: "Drama" };
    const shared = { ...work, categories: [category, drama] };
    expect(
      catalogHomeDataSchema.safeParse({
        ...home,
        suggestions: [
          { category, works: [shared] },
          { category: drama, works: [shared] },
        ],
      }).success,
    ).toBe(true);
  });
  it("accepts only a bounded continuation cursor and public featured cards", () => {
    expect(catalogFeaturedQuerySchema.parse({ after: "5" })).toEqual({
      after: "5",
    });
    for (const query of [
      {},
      { after: "0" },
      { after: "2147483648" },
      { after: ["5", "6"] },
    ]) {
      expect(catalogFeaturedQuerySchema.safeParse(query).success).toBe(false);
    }
    expect(
      catalogFeaturedPageDataSchema.parse({
        items: [featured],
        nextAfter: null,
      }),
    ).toEqual({
      items: [featured],
      nextAfter: null,
    });
  });
  it.each([
    { trending: [{ ...work, openCount: 10 }] },
    { rating: 4 },
    {
      featured: Array.from({ length: 6 }, (_, index) => ({
        ...featured,
        slug: `work-${String(index)}`,
        coverPath: `/api/v1/content/works/work-${String(index)}/cover`,
      })),
    },
    {
      categoryShortcuts: Array.from({ length: 13 }, (_, index) => ({
        slug: `category-${String(index)}`,
        displayName: "Saved category",
      })),
    },
    {
      latestReleases: Array.from({ length: 13 }, (_, index) => ({
        work,
        chapters: [{ ...chapter, number: index + 1 }],
      })),
    },
    {
      suggestions: Array.from({ length: 4 }, (_, index) => {
        const next = {
          slug: `category-${String(index)}`,
          displayName: "Saved",
        };
        return { category: next, works: [{ ...work, categories: [next] }] };
      }),
    },
    { featured: [featured, featured] },
    {
      featured: [
        {
          ...featured,
          backgroundPath: "/api/v1/content/works/other/background",
        },
      ],
    },
    { latestReleases: [{ work, chapters: [chapter, chapter] }] },
    { suggestions: [{ category, works: [] }] },
    { suggestions: [{ category, works: [work, work] }] },
    {
      suggestions: [
        { category: { slug: "other", displayName: "Other" }, works: [work] },
      ],
    },
    {
      latestReleases: [
        {
          work,
          chapters: [{ ...chapter, textContent: { version: 1, blocks: [] } }],
        },
      ],
    },
  ])(
    "rejects extra claims, duplicate identities, wrong membership and unbounded sections: %j",
    (override) => {
      expect(
        catalogHomeDataSchema.safeParse({ ...home, ...override }).success,
      ).toBe(false);
    },
  );
});

describe("public detail contract", () => {
  const work = {
    slug: "saved-work",
    title: "Saved Work",
    alternativeTitle: null,
    type: "novel",
    storyStatus: "ongoing",
    publishedAt: "2026-09-27T12:00:00.000Z",
    categories: [{ slug: "action", displayName: "Action" }],
    coverPath: "/api/v1/content/works/saved-work/cover",
    synopsis: "A complete saved public synopsis.",
    author: "Saved Author",
    artist: null,
    tags: [],
    backgroundPath: null,
  };
  const pagination = {
    page: 1,
    limit: 25,
    total: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPreviousPage: false,
  };
  const empty = {
    work,
    chapters: { items: [], pagination },
    firstChapter: null,
    latestChapter: null,
    similar: [],
  };
  const chapter = {
    number: 7,
    title: "Saved Chapter",
    contentType: "text",
    publishedAt: "2026-09-27T12:00:00.000Z",
  };
  it("accepts absent optional fields, zero Chapters and full-set boundary summaries", () => {
    expect(catalogDetailDataSchema.parse(empty)).toEqual(empty);
    const detail = {
      ...empty,
      chapters: {
        items: [chapter],
        pagination: { ...pagination, total: 1, totalPages: 1 },
      },
      firstChapter: chapter,
      latestChapter: chapter,
    };
    expect(catalogDetailDataSchema.parse(detail)).toEqual(detail);
    expect(
      catalogDetailDataSchema.safeParse({
        ...empty,
        work: {
          ...work,
          artist: "Saved Artist",
          tags: ["saved"],
          backgroundPath: "/api/v1/content/works/saved-work/background",
        },
      }).success,
    ).toBe(true);
  });
  it.each([
    { work: { ...work, id: "private" } },
    { work: { ...work, author: "" } },
    { work: { ...work, artist: "" } },
    {
      work: { ...work, backgroundPath: "/api/v1/media/assets/private/content" },
    },
    {
      chapters: {
        items: [{ ...chapter, textContent: {} }],
        pagination: { ...pagination, total: 1, totalPages: 1 },
      },
    },
    { chapters: { items: [], pagination: { ...pagination, limit: 100 } } },
    { firstChapter: chapter },
    { similar: [{ ...work, synopsis: undefined }] },
  ])(
    "rejects private, unsafe and contradictory detail outputs: %j",
    (override) => {
      expect(
        catalogDetailDataSchema.safeParse({ ...empty, ...override }).success,
      ).toBe(false);
    },
  );
});

describe("complete sitemap projection", () => {
  it("accepts only a complete distinct slug projection and no query", () => {
    expect(catalogSitemapDataSchema.parse({ items: [] })).toEqual({
      items: [],
    });
    expect(
      catalogSitemapDataSchema.parse({
        items: [{ slug: "saved-work" }, { slug: "second-work" }],
      }),
    ).toEqual({ items: [{ slug: "saved-work" }, { slug: "second-work" }] });
    expect(catalogNoQuerySchema.parse({})).toEqual({});
  });
  it.each([
    { items: [{ slug: "saved-work", id: "private" }] },
    { items: [{ slug: "same" }, { slug: "same" }] },
    { items: [], cursor: "private" },
    { items: [{ slug: "invalid/slug" }] },
  ])("rejects private/duplicate/invalid sitemap output %j", (value) => {
    expect(catalogSitemapDataSchema.safeParse(value).success).toBe(false);
  });
  it("rejects unsupported sitemap query parameters", () => {
    expect(catalogNoQuerySchema.safeParse({ page: "1" }).success).toBe(false);
  });
});
