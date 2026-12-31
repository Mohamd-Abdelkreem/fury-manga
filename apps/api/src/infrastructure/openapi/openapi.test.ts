import { describe, expect, it } from "vitest";

import { buildOpenApiDocument } from "./openapi.js";

const communityOperations = [
  ["/community/works/{workSlug}/comments", "get", "listDiscussionForWork"],
  ["/community/works/{workSlug}/comments", "post", "createCommentForWork"],
  [
    "/community/works/{workSlug}/chapters/{chapterId}/comments",
    "get",
    "listDiscussionForChapter",
  ],
  [
    "/community/works/{workSlug}/chapters/{chapterId}/comments",
    "post",
    "createCommentForChapter",
  ],
  [
    "/community/me/works/{workSlug}/comments",
    "get",
    "listViewerDiscussionForWork",
  ],
  [
    "/community/me/works/{workSlug}/chapters/{chapterId}/comments",
    "get",
    "listViewerDiscussionForChapter",
  ],
  ["/community/comments/{commentId}", "patch", "editComment"],
  ["/community/comments/{commentId}/deletion", "post", "deleteOwnComment"],
  ["/community/comments/{commentId}/like", "put", "setLike"],
  ["/community/comments/{commentId}/reports", "post", "fileReport"],
  ["/community/me/commands/{commandId}", "get", "getReceipt"],
  ["/community/me/commands/{commandId}/closure", "post", "closeAttempt"],
  ["/community/admin/comments/search", "post", "listAdminComments"],
  ["/community/admin/reports/search", "post", "listAdminReports"],
  ["/community/admin/choices/search", "post", "listFilterChoices"],
  ["/community/admin/comments/{commentId}", "get", "getAdminComment"],
  ["/community/admin/reports/{reportId}", "get", "getAdminReport"],
  ["/community/admin/comments/{commentId}/history", "get", "listHistory"],
  ["/community/admin/comments/{commentId}/visibility", "put", "setVisibility"],
  ["/community/admin/reports/{reportId}/review", "post", "startReview"],
  ["/community/admin/reports/{reportId}/dismissal", "post", "dismissReport"],
  [
    "/community/admin/comments/{commentId}/resolutions",
    "post",
    "resolveReports",
  ],
] as const;

const giftOperations = [
  ["/admin/gifts/designs", "get"],
  ["/admin/gifts/designs", "post"],
  ["/admin/gifts/designs/{giftId}", "get"],
  ["/admin/gifts/designs/{giftId}", "patch"],
  ["/admin/gifts/designs/{giftId}/lifecycle", "patch"],
  ["/admin/gifts/designs/{giftId}/rendition", "get"],
  ["/admin/gifts/grants", "get"],
  ["/admin/gifts/grants", "post"],
  ["/admin/gifts/grants/{grantId}/revocation", "patch"],
  ["/admin/gifts/grants/bulk/preview", "post"],
  ["/admin/gifts/grants/bulk/confirm", "post"],
  ["/admin/gifts/grants/bulk/{operationId}", "get"],
  ["/admin/gifts/grants/bulk/{operationId}/resume", "post"],
  ["/admin/gifts/grants/bulk/{operationId}/closure", "post"],
] as const;

const adminBackendOperations = [
  ["/admin/users", "get"],
  ["/admin/users/{userId}", "get"],
  ["/admin/users/{userId}/notes", "post"],
  ["/admin/users/{userId}/status", "patch"],
  ["/support/contact", "post"],
  ["/support/issues", "post"],
  ["/admin/support", "get"],
  ["/admin/support/{submissionId}", "get"],
  ["/admin/support/{submissionId}/status", "patch"],
  ["/admin/support/{submissionId}/note", "patch"],
  ["/admin/overview", "get"],
  ["/content/catalog/trending", "get"],
] as const;

const expectedPaths = [
  ...adminBackendOperations.map(([path]) => path),
  ...new Set(giftOperations.map(([path]) => path)),
  "/admin/ads",
  "/advertising/home",
  "/advertising/preview",
  "/auth/register",
  "/auth/verify-email",
  "/auth/resend-verification",
  "/auth/login",
  "/auth/refresh",
  "/auth/logout",
  "/auth/logout-all",
  "/auth/forgot-password",
  "/auth/reset-password",
  "/auth/validate-reset-token",
  "/auth/change-password",
  "/community/me/works/{workSlug}/chapters/{chapterId}/comments/{commentId}/appearance/{kindSlot}",
  "/community/works/{workSlug}/comments/{commentId}/appearance/{kindSlot}",
  "/users/me/appearance",
  "/users/me/appearance/inventory",
  "/users/me/appearance/inventory/{designId}/rendition",
  "/users/me/appearance/{kind}",
  "/users/me/avatar",
  "/users/me/avatar/rendition",
  "/users/me/notifications",
  "/users/me/notifications/read-all",
  "/users/me/notifications/unread-count",
  "/users/me/notifications/{id}/read",
  "/users/me/notifications/{id}/gift-thumbnail",
  "/users/me",
  "/health/live",
  "/health/ready",
  "/openapi.json",
  ...new Set(communityOperations.map(([path]) => path)),
  "/content/catalog/works/{workSlug}",
  "/content/works/{workSlug}/background",
  "/content/catalog/sitemap-works",
  "/content/catalog/home",
  "/content/catalog/home/featured",
  "/content/catalog/works",
  "/content/catalog/categories",
  "/content/works/{workSlug}/cover",
  "/content/works",
  "/content/works/{workSlug}",
  "/content/works/{workSlug}/chapters",
  "/content/works/{workSlug}/chapters/{chapterNumber}",
  "/content/admin/categories",
  "/content/admin/categories/{categoryId}",
  "/content/admin/categories/{categoryId}/position",
  "/content/admin/works",
  "/content/admin/works/{workId}",
  "/content/admin/works/{workId}/categories",
  "/content/admin/works/{workId}/chapters",
  "/content/admin/works/{workId}/chapters/{chapterId}",
  "/content/admin/works/{workId}/publication",
  "/content/admin/works/{workId}/chapters/{chapterId}/publication",
  "/media/assets",
  "/media/assets/{assetId}",
  "/media/assets/{assetId}/content",
  "/media/uploads/{attemptId}",
  "/media/references",
  "/media/references/{referenceId}",
  "/library/bookmarks",
  "/library/bookmarks/{workId}",
  "/library/ratings/{workId}",
  "/library/summary",
  "/library/works/by-slug/{workSlug}/state",
  "/library/works/{workId}/state",
  "/library/works/{workSlug}/rating-summary",
  "/reader/works/{workSlug}/chapters/{chapterNumber}",
  "/reader/works/{workSlug}/chapters/{chapterNumber}/opens",
  "/reader/works/{workSlug}/chapters/{chapterNumber}/pages/{pageId}/content",
  "/reader/works/{workSlug}/chapters/{chapterNumber}/progress",
  "/reader/works/{workSlug}/resume",
] as const;

const contentOperations = [
  ["/content/works", "get", "200"],
  ["/content/works/{workSlug}", "get", "200"],
  ["/content/works/{workSlug}/chapters", "get", "200"],
  ["/content/works/{workSlug}/chapters/{chapterNumber}", "get", "200"],
  ["/content/admin/categories", "get", "200"],
  ["/content/admin/categories", "post", "201"],
  ["/content/admin/categories/{categoryId}", "get", "200"],
  ["/content/admin/categories/{categoryId}", "patch", "200"],
  ["/content/admin/categories/{categoryId}/position", "put", "200"],
  ["/content/admin/works", "get", "200"],
  ["/content/admin/works", "post", "201"],
  ["/content/admin/works/{workId}", "get", "200"],
  ["/content/admin/works/{workId}", "patch", "200"],
  ["/content/admin/works/{workId}/categories", "put", "200"],
  ["/content/admin/works/{workId}/chapters", "get", "200"],
  ["/content/admin/works/{workId}/chapters", "post", "201"],
  ["/content/admin/works/{workId}/chapters/{chapterId}", "get", "200"],
  ["/content/admin/works/{workId}/chapters/{chapterId}", "patch", "200"],
  ["/content/admin/works/{workId}/publication", "put", "200"],
  [
    "/content/admin/works/{workId}/chapters/{chapterId}/publication",
    "put",
    "200",
  ],
] as const;

const conflictCodesByOperation = [
  ["/content/admin/categories", "post", ["CONTENT_CONFLICT"]],
  [
    "/content/admin/categories/{categoryId}",
    "patch",
    ["CONTENT_IMMUTABLE", "CONTENT_STALE_WRITE", "CONTENT_CATEGORY_IN_USE"],
  ],
  [
    "/content/admin/categories/{categoryId}/position",
    "put",
    ["CONTENT_CONFLICT", "CONTENT_STALE_WRITE"],
  ],
  [
    "/content/admin/works",
    "post",
    ["CONTENT_CONFLICT", "CONTENT_NOT_READY", "CONTENT_FEATURED_CONFLICT"],
  ],
  [
    "/content/admin/works/{workId}",
    "patch",
    [
      "CONTENT_CONFLICT",
      "CONTENT_IMMUTABLE",
      "CONTENT_STALE_WRITE",
      "CONTENT_NOT_READY",
      "CONTENT_FEATURED_CONFLICT",
    ],
  ],
  ["/content/admin/works/{workId}/categories", "put", ["CONTENT_STALE_WRITE"]],
  [
    "/content/admin/works/{workId}/chapters",
    "post",
    ["CONTENT_CONFLICT", "CONTENT_TYPE_CONFLICT"],
  ],
  [
    "/content/admin/works/{workId}/chapters/{chapterId}",
    "patch",
    [
      "CONTENT_CONFLICT",
      "CONTENT_TYPE_CONFLICT",
      "CONTENT_STALE_WRITE",
      "CONTENT_NOT_READY",
    ],
  ],
  [
    "/content/admin/works/{workId}/publication",
    "put",
    [
      "CONTENT_TRANSITION_CONFLICT",
      "CONTENT_STALE_WRITE",
      "CONTENT_NOT_READY",
      "CONTENT_FEATURED_CONFLICT",
    ],
  ],
  [
    "/content/admin/works/{workId}/chapters/{chapterId}/publication",
    "put",
    ["CONTENT_TRANSITION_CONFLICT", "CONTENT_STALE_WRITE", "CONTENT_NOT_READY"],
  ],
] as const;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const schemaEnum = (schemas: unknown, name: string): unknown => {
  if (!isRecord(schemas)) return undefined;
  const schema = schemas[name];
  if (!isRecord(schema)) return undefined;
  return schema["enum"];
};

const responseHasJsonSchema = (
  paths: unknown,
  path: string,
  method: string,
  status: string,
): boolean => {
  if (!isRecord(paths)) return false;
  const pathItem = paths[path];
  if (!isRecord(pathItem)) return false;
  const operation = pathItem[method];
  if (!isRecord(operation)) return false;
  const responses = operation["responses"];
  if (!isRecord(responses)) return false;
  const response = responses[status];
  if (!isRecord(response)) return false;
  const content = response["content"];
  if (!isRecord(content)) return false;
  const json = content["application/json"];
  return isRecord(json) && Object.hasOwn(json, "schema");
};

const responseCodeEnum = (
  paths: unknown,
  path: string,
  method: string,
  status: string,
): unknown => {
  if (!isRecord(paths)) return undefined;
  const pathItem = paths[path];
  if (!isRecord(pathItem)) return undefined;
  const operation = pathItem[method];
  if (!isRecord(operation)) return undefined;
  const responses = operation["responses"];
  if (!isRecord(responses)) return undefined;
  const response = responses[status];
  if (!isRecord(response)) return undefined;
  const content = response["content"];
  if (!isRecord(content)) return undefined;
  const json = content["application/json"];
  if (!isRecord(json)) return undefined;
  const schema = json["schema"];
  if (!isRecord(schema)) return undefined;
  const properties = schema["properties"];
  if (!isRecord(properties)) return undefined;
  const code = properties["code"];
  return isRecord(code) ? code["enum"] : undefined;
};

describe("OpenAPI document", () => {
  it("documents a complete anonymous no-query sitemap slug projection", () => {
    const document = buildOpenApiDocument();
    const operation = document.paths?.["/content/catalog/sitemap-works"]?.get;
    expect(operation?.security).toBeUndefined();
    expect(operation?.parameters ?? []).toEqual([]);
    for (const status of ["200", "400", "429", "500", "503"])
      expect(operation?.responses?.[status]).toHaveProperty(
        "headers.Cache-Control",
      );
    const sitemap = JSON.stringify(
      document.components?.schemas?.["CatalogSitemapData"],
    );
    expect(sitemap).toContain("slug");
    expect(sitemap).not.toContain("workId");
    expect(sitemap).not.toContain("cursor");
  });
  it("documents anonymous detail/background without changing old public Chapter metadata", () => {
    const document = buildOpenApiDocument();
    for (const path of [
      "/content/catalog/works/{workSlug}",
      "/content/works/{workSlug}/background",
    ]) {
      const operation = document.paths?.[path]?.get;
      expect(operation?.security).toBeUndefined();
      for (const status of ["200", "400", "404", "429", "500", "503"])
        expect(operation?.responses?.[status]).toHaveProperty(
          "headers.Cache-Control",
        );
    }
    expect(document.components?.schemas?.["CatalogWorkDetail"]).toHaveProperty(
      "properties.synopsis",
    );
    expect(
      document.components?.schemas?.["CatalogWorkDetail"],
    ).not.toHaveProperty("properties.coverAssetId");
    expect(document.components?.schemas?.["PublicChapter"]).not.toHaveProperty(
      "properties.textContent",
    );
  });
  it("documents the anonymous home allowlist and strict no-query boundary", () => {
    const document = buildOpenApiDocument();
    const operation = document.paths?.["/content/catalog/home"]?.get;
    expect(operation?.security).toBeUndefined();
    expect(operation?.parameters ?? []).toEqual([]);
    for (const status of ["200", "400", "429", "500", "503"])
      expect(operation?.responses?.[status]).toHaveProperty(
        "headers.Cache-Control",
      );
    const home = document.components?.schemas?.["CatalogHomeData"];
    expect(home).toHaveProperty("properties.featured");
    expect(home).toHaveProperty("properties.suggestions");
    expect(home).toHaveProperty("properties.trending");
    const continuation =
      document.paths?.["/content/catalog/home/featured"]?.get;
    expect(continuation?.security).toBeUndefined();
    expect(continuation?.parameters).toEqual([
      expect.objectContaining({ name: "after", in: "query", required: true }),
    ]);
  });
  it("documents public catalog and cover authority, shapes, failures and binary headers", () => {
    const document = buildOpenApiDocument();
    for (const path of [
      "/content/catalog/works",
      "/content/catalog/categories",
      "/content/works/{workSlug}/cover",
    ]) {
      const operation = document.paths?.[path]?.get;
      expect(operation?.security).toBeUndefined();
      expect(operation?.responses).toHaveProperty("200");
      for (const status of ["400", "429", "500", "503"])
        expect(operation?.responses).toHaveProperty(status);
      expect(operation?.responses?.["200"]).toHaveProperty(
        "headers.Cache-Control",
      );
    }
    expect(
      document.paths?.["/content/works/{workSlug}/cover"]?.get?.responses?.[
        "200"
      ],
    ).toHaveProperty("content.image/webp");
    expect(document.components?.schemas?.["CatalogWork"]).toHaveProperty(
      "properties.coverPath",
    );
    expect(document.components?.schemas?.["CatalogWork"]).not.toHaveProperty(
      "properties.id",
    );
    expect(document.paths?.["/content/catalog/works"]?.get?.parameters).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: "q", in: "query" }),
      ]),
    );
  });
  it("documents bounded Chapter list filters and summary-only output", () => {
    const document = buildOpenApiDocument();
    const operation =
      document.paths?.["/content/admin/works/{workId}/chapters"]?.get;
    expect(operation?.security).toEqual([{ BearerAuth: [] }]);
    const parameters = JSON.stringify(operation?.parameters);
    for (const name of [
      "page",
      "limit",
      "search",
      "publicationStatus",
      "sort",
    ]) {
      expect(parameters).toContain(name);
    }
    const summary = JSON.stringify(
      document.components?.schemas?.["AdminChapterSummary"],
    );
    expect(summary).toContain("readyForPublication");
    expect(summary).not.toContain("textContent");
    expect(summary).not.toContain("pages");
  });
  it("documents the bounded administrative Work list query and summary", () => {
    const operation =
      buildOpenApiDocument().paths?.["/content/admin/works"]?.get;
    expect(operation?.security).toEqual([{ BearerAuth: [] }]);
    const parameters = JSON.stringify(operation?.parameters);
    expect(parameters).toContain("publicationStatus");
    expect(parameters).toContain("chapters");
    const success = JSON.stringify(
      buildOpenApiDocument().components?.schemas?.["AdminWorkListData"],
    );
    expect(success).toContain("chapterCount");
    expect(success).not.toContain("backgroundAssetId");
  });
  it("documents private media upload and binary read with bearer authority", () => {
    const document = buildOpenApiDocument();
    const upload = document.paths?.["/media/assets"]?.post;
    const content = document.paths?.["/media/assets/{assetId}/content"]?.get;
    const removal = document.paths?.["/media/assets/{assetId}"]?.delete;
    expect(upload?.security).toEqual([{ BearerAuth: [], CsrfHeader: [] }]);
    expect(upload?.requestBody).toMatchObject({
      content: { "multipart/form-data": {} },
    });
    expect(upload?.responses).toHaveProperty("201");
    expect(
      responseCodeEnum(document.paths, "/media/assets", "post", "409"),
    ).toEqual(["UPLOAD_IN_PROGRESS", "UPLOAD_ATTEMPT_CONFLICT"]);
    expect(
      responseCodeEnum(document.paths, "/media/assets", "post", "413"),
    ).toEqual(["MEDIA_LIMIT_EXCEEDED"]);
    expect(content?.security).toEqual([{ BearerAuth: [] }]);
    expect(content?.responses?.["200"]).toHaveProperty("content.image/jpeg");
    expect(content?.responses).not.toHaveProperty("409");
    expect(content?.responses).not.toHaveProperty("413");
    expect(content?.responses).not.toHaveProperty("415");
    expect(removal?.security).toEqual([{ BearerAuth: [], CsrfHeader: [] }]);
    expect(removal?.responses).toHaveProperty("200");
    expect(
      responseCodeEnum(
        document.paths,
        "/media/assets/{assetId}/content",
        "get",
        "503",
      ),
    ).toEqual(["MEDIA_UNAVAILABLE", "SERVICE_UNAVAILABLE"]);
    expect(
      responseCodeEnum(
        document.paths,
        "/media/assets/{assetId}",
        "delete",
        "409",
      ),
    ).toEqual(["MEDIA_IN_USE"]);
    const bind = document.paths?.["/media/references"]?.post;
    const replace = document.paths?.["/media/references/{referenceId}"]?.put;
    const retire = document.paths?.["/media/references/{referenceId}"]?.delete;
    expect(bind?.security).toEqual([{ BearerAuth: [], CsrfHeader: [] }]);
    expect(bind?.responses).toHaveProperty("201");
    expect(replace?.security).toEqual([{ BearerAuth: [], CsrfHeader: [] }]);
    expect(retire?.security).toEqual([{ BearerAuth: [], CsrfHeader: [] }]);
    expect(
      responseCodeEnum(
        document.paths,
        "/media/references/{referenceId}",
        "put",
        "409",
      ),
    ).toEqual(["MEDIA_TARGET_CONFLICT", "VERSION_CONFLICT"]);
    expect(
      responseCodeEnum(
        document.paths,
        "/media/references/{referenceId}",
        "delete",
        "409",
      ),
    ).toEqual([
      "MEDIA_TARGET_CONFLICT",
      "VERSION_CONFLICT",
      "CONTENT_NOT_READY",
    ]);
  });

  it("describes degraded readiness as a success envelope", () => {
    const response: unknown =
      buildOpenApiDocument().paths?.["/health/ready"]?.get?.responses?.["503"];
    expect(response).toMatchObject({
      content: {
        "application/json": {
          schema: {
            properties: { success: { const: true }, data: {} },
          },
        },
      },
    });
  });

  it("documents implicit public HEAD authority and failure headers without response bodies", () => {
    const document = buildOpenApiDocument();
    const paths = Object.entries(document.paths ?? {}).filter(
      ([path]) =>
        path.startsWith("/content/") && !path.startsWith("/content/admin/"),
    );
    expect(paths).toHaveLength(13);
    for (const [, item] of paths) {
      expect(item.head?.parameters).toEqual(item.get?.parameters);
      expect(item.head?.security).toEqual(item.get?.security);
      expect(Object.keys(item.head?.responses ?? {})).toEqual(
        Object.keys(item.get?.responses ?? {}),
      );
      expect(item.head?.responses).toHaveProperty("403");
      for (const response of Object.values(item.head?.responses ?? {})) {
        expect(response).not.toHaveProperty("content");
        expect(response).toHaveProperty(
          "headers.Cache-Control.schema.const",
          "no-store",
        );
      }
    }
    expect(document.paths?.["/content/admin/works"]?.head).toBeUndefined();
    expect(
      document.paths?.["/media/assets/{assetId}/content"]?.head,
    ).toBeUndefined();
  });

  it("does not advertise the retired account phone field", () => {
    expect(JSON.stringify(buildOpenApiDocument())).not.toContain('"phone"');
  });

  it("documents the eight library operations with their authority and failures", () => {
    const document = buildOpenApiDocument();
    const libraryOperations: readonly (readonly [
      string,
      "get" | "put" | "delete",
    ])[] = Object.entries(document.paths ?? {})
      .filter(([path]) => path.startsWith("/library/"))
      .flatMap(([path, item]) =>
        (["get", "put", "delete"] as const).flatMap((method) =>
          Object.hasOwn(item, method) ? [[path, method] as const] : [],
        ),
      );
    expect([...libraryOperations].sort()).toEqual(
      [
        ["/library/bookmarks", "get"],
        ["/library/bookmarks/{workId}", "delete"],
        ["/library/bookmarks/{workId}", "put"],
        ["/library/ratings/{workId}", "put"],
        ["/library/summary", "get"],
        ["/library/works/by-slug/{workSlug}/state", "get"],
        ["/library/works/{workId}/state", "get"],
        ["/library/works/{workSlug}/rating-summary", "get"],
      ].sort(),
    );

    const reachableErrors: Readonly<Record<string, readonly string[]>> = {
      "GET /library/bookmarks": [
        "400",
        "401",
        "403",
        "413",
        "429",
        "500",
        "503",
      ],
      "GET /library/summary": ["400", "401", "403", "413", "429", "500", "503"],
      "GET /library/works/by-slug/{workSlug}/state": [
        "400",
        "401",
        "403",
        "404",
        "413",
        "429",
        "500",
        "503",
      ],
      "GET /library/works/{workId}/state": [
        "400",
        "401",
        "403",
        "413",
        "429",
        "500",
        "503",
      ],
      "PUT /library/bookmarks/{workId}": [
        "400",
        "401",
        "403",
        "404",
        "409",
        "413",
        "429",
        "500",
        "503",
      ],
      "DELETE /library/bookmarks/{workId}": [
        "400",
        "401",
        "403",
        "409",
        "413",
        "429",
        "500",
        "503",
      ],
      "PUT /library/ratings/{workId}": [
        "400",
        "401",
        "403",
        "404",
        "409",
        "413",
        "429",
        "500",
        "503",
      ],
      "GET /library/works/{workSlug}/rating-summary": [
        "400",
        "403",
        "404",
        "413",
        "429",
        "500",
        "503",
      ],
    };

    const reachableCodes: Readonly<Record<string, readonly string[]>> = {
      "400": ["VALIDATION_ERROR", "BAD_REQUEST"],
      "401": ["UNAUTHORIZED"],
      "403": ["FORBIDDEN"],
      "404": ["NOT_FOUND"],
      "409": ["LIBRARY_WRITE_CONFLICT"],
      "413": ["PAYLOAD_TOO_LARGE"],
      "429": ["RATE_LIMIT_EXCEEDED"],
      "500": ["INTERNAL_SERVER_ERROR"],
      "503": ["SERVICE_UNAVAILABLE"],
    };

    for (const [path, method] of libraryOperations) {
      const operation = document.paths?.[path]?.[method];
      const label = method.toUpperCase() + " " + path;
      expect(operation, label).toBeDefined();
      expect(operation?.responses).toHaveProperty("200");
      expect(responseHasJsonSchema(document.paths, path, method, "200")).toBe(
        true,
      );
      // Only the failures the operation can actually reach are documented.
      expect(Object.keys(operation?.responses ?? {}).toSorted()).toEqual(
        ["200", ...(reachableErrors[label] ?? [])].toSorted(),
      );
      for (const status of reachableErrors[label] ?? []) {
        expect(operation?.responses, label + " " + status).toHaveProperty(
          status,
        );
        expect(
          responseCodeEnum(document.paths, path, method, status),
          label + " " + status,
        ).toEqual(reachableCodes[status]);
      }
    }

    const publicSummary =
      document.paths?.["/library/works/{workSlug}/rating-summary"]?.get;
    expect(publicSummary?.security).toBeUndefined();
    expect(publicSummary?.responses).not.toHaveProperty("401");
    expect(publicSummary?.responses).not.toHaveProperty("409");
    expect(publicSummary?.responses?.["200"]).not.toHaveProperty(
      "headers.Vary",
    );
    const personalList = document.paths?.["/library/bookmarks"]?.get;
    expect(personalList?.security).toEqual([{ BearerAuth: [] }]);
    expect(personalList?.responses).not.toHaveProperty("404");
    expect(personalList?.responses).not.toHaveProperty("409");
    expect(personalList?.responses?.["200"]).toHaveProperty("headers.Vary");
    const idState = document.paths?.["/library/works/{workId}/state"]?.get;
    expect(idState?.responses).not.toHaveProperty("404");
    const removal = document.paths?.["/library/bookmarks/{workId}"]?.delete;
    expect(removal?.responses).not.toHaveProperty("404");
    const ratingWrite = document.paths?.["/library/ratings/{workId}"]?.put;
    expect(ratingWrite?.security).toEqual([{ BearerAuth: [], CsrfHeader: [] }]);
    expect(ratingWrite?.requestBody).toBeDefined();
    const bookmarkSave = document.paths?.["/library/bookmarks/{workId}"]?.put;
    expect(bookmarkSave?.requestBody).toBeUndefined();
  });

  it("publishes the shared library error-code vocabulary", () => {
    const schemas = buildOpenApiDocument().components?.schemas;
    expect(schemas?.["LibraryHttpErrorCode"]).toMatchObject({
      type: "string",
      enum: [
        "VALIDATION_ERROR",
        "BAD_REQUEST",
        "UNAUTHORIZED",
        "FORBIDDEN",
        "NOT_FOUND",
        "LIBRARY_WRITE_CONFLICT",
        "PAYLOAD_TOO_LARGE",
        "RATE_LIMIT_EXCEEDED",
        "INTERNAL_SERVER_ERROR",
        "SERVICE_UNAVAILABLE",
      ],
    });
    expect(schemas?.["CommonHttpErrorCode"]).toMatchObject({
      type: "string",
    });
    expect(schemaEnum(schemas, "CommonHttpErrorCode")).toContain(
      "PAYLOAD_TOO_LARGE",
    );
  });

  it("documents the five automatic library HEAD operations without response bodies", () => {
    const document = buildOpenApiDocument();
    const libraryPaths = Object.entries(document.paths ?? {}).filter(([path]) =>
      path.startsWith("/library/"),
    );
    expect(libraryPaths).toHaveLength(7);
    let headCount = 0;
    for (const [path, item] of libraryPaths) {
      if (item.get === undefined) {
        expect(item.head).toBeUndefined();
        continue;
      }
      headCount += 1;
      expect(item.head?.parameters).toEqual(item.get.parameters);
      expect(item.head?.security).toEqual(item.get.security);
      expect(Object.keys(item.head?.responses ?? {})).toEqual(
        Object.keys(item.get.responses ?? {}),
      );
      for (const response of Object.values(item.head?.responses ?? {})) {
        expect(response).not.toHaveProperty("content");
        expect(response).toHaveProperty(
          "headers.Cache-Control.schema.const",
          "no-store",
        );
      }
      const isPublicSummary =
        path === "/library/works/{workSlug}/rating-summary";
      for (const response of Object.values(item.head?.responses ?? {})) {
        if (isPublicSummary) {
          expect(response).not.toHaveProperty("headers.Vary");
        } else {
          expect(response).toHaveProperty("headers.Vary");
        }
      }
    }
    expect(headCount).toBe(5);
  });

  it("documents the required private-page asset binding on GET and HEAD", () => {
    const page =
      buildOpenApiDocument().paths?.[
        "/reader/works/{workSlug}/chapters/{chapterNumber}/pages/{pageId}/content"
      ];
    for (const operation of [page?.get, page?.head]) {
      expect(operation?.parameters).toContainEqual(
        expect.objectContaining({
          in: "query",
          name: "assetId",
          required: true,
        }),
      );
      expect(operation?.responses).toHaveProperty("409");
    }
    expect(page?.head?.responses?.["409"]).not.toHaveProperty("content");
  });

  it("documents every public route and authentication scheme", () => {
    const document = buildOpenApiDocument();
    expect(Object.keys(document.paths ?? {}).sort()).toEqual(
      [...expectedPaths].sort(),
    );
    expect(document.components?.securitySchemes).toMatchObject({
      BearerAuth: { type: "http", scheme: "bearer" },
      RefreshCookie: { type: "apiKey", in: "cookie" },
      CsrfHeader: { type: "apiKey", in: "header" },
      CsrfCookie: { type: "apiKey", in: "cookie" },
    });
  });

  it("documents the exact P01 operation set with its authority and statuses", () => {
    const document = buildOpenApiDocument();
    const actualOperations = Object.entries(document.paths ?? {})
      .filter(
        ([path]) =>
          path.startsWith("/content") &&
          !path.startsWith("/content/catalog/") &&
          !path.endsWith("/cover") &&
          !path.endsWith("/background"),
      )
      .flatMap(([path, item]) =>
        ["get", "post", "patch", "put", "delete"].flatMap((method) =>
          Object.hasOwn(item, method) ? [[path, method]] : [],
        ),
      );
    expect(actualOperations.sort()).toEqual(
      contentOperations.map(([path, method]) => [path, method]).sort(),
    );

    for (const [path, method, successStatus] of contentOperations) {
      const operation = document.paths?.[path]?.[method];
      expect(operation, method.toUpperCase() + " " + path).toBeDefined();
      expect(operation?.responses).toHaveProperty(successStatus);
      expect(
        responseHasJsonSchema(document.paths, path, method, successStatus),
      ).toBe(true);
      expect(operation?.responses).toHaveProperty("429");
      expect(operation?.responses).toHaveProperty("500");
      expect(operation?.responses).toHaveProperty("503");
      if (path.startsWith("/content/admin")) {
        expect(operation?.responses).toHaveProperty("401");
        expect(operation?.responses).toHaveProperty("403");
        expect(operation?.security).toEqual(
          method === "get"
            ? [{ BearerAuth: [] }]
            : [{ BearerAuth: [], CsrfHeader: [] }],
        );
      } else {
        expect(operation?.security).toBeUndefined();
      }
      if (method === "get") {
        expect(operation?.requestBody).toBeUndefined();
      } else {
        expect(operation?.requestBody).toBeDefined();
      }
    }
  });

  it("registers shared P01 schemas and exact operation conflict codes", () => {
    const document = buildOpenApiDocument();
    const schemas = document.components?.schemas;
    expect(schemas?.["WorkType"]).toMatchObject({
      type: "string",
      enum: ["manga", "manhwa", "manhua", "comics", "novel", "text-story"],
    });
    expect(schemas?.["WorkTag"]).toMatchObject({
      type: "string",
      minLength: 1,
      maxLength: 40,
    });
    expect(schemas?.["StructuredTextDocument"]).toMatchObject({
      type: "object",
      additionalProperties: false,
    });
    expect(schemas?.["AdminChapter"]).toMatchObject({
      type: "object",
      additionalProperties: false,
    });
    expect(schemas?.["PublicWork"]).toMatchObject({
      type: "object",
      additionalProperties: false,
    });
    expect(schemas?.["PublicationTransition"]).toMatchObject({
      type: "object",
      additionalProperties: false,
    });
    expect(schemas?.["ContentErrorCode"]).toMatchObject({
      type: "string",
      enum: [
        "CONTENT_CONFLICT",
        "CONTENT_SLUG_CONFLICT",
        "CONTENT_IMMUTABLE",
        "CONTENT_TYPE_CONFLICT",
        "CONTENT_TRANSITION_CONFLICT",
        "CONTENT_STALE_WRITE",
        "CONTENT_CATEGORY_IN_USE",
        "CONTENT_NOT_READY",
        "CONTENT_FEATURED_CONFLICT",
      ],
    });
    for (const [path, method, expectedCodes] of conflictCodesByOperation) {
      expect(
        responseCodeEnum(document.paths, path, method, "409"),
        method.toUpperCase() + " " + path,
      ).toEqual(expectedCodes);
    }
    expect(
      document.paths?.["/content/works/{workSlug}"]?.get?.responses,
    ).toHaveProperty("404");
  });

  it("documents rich strict Work drafts, legacy compatibility, and private admin fields", () => {
    const document = buildOpenApiDocument();
    const schemas = document.components?.schemas;
    const create = document.paths?.["/content/admin/works"]?.post;
    const update = document.paths?.["/content/admin/works/{workId}"]?.patch;

    expect(schemas).toHaveProperty("CreateWorkBody");
    expect(schemas).toHaveProperty("UpdateWorkBody");
    expect(schemas).toHaveProperty("AdminWorkData");
    expect(schemas).toHaveProperty("AdminWorkListData");
    expect(schemas?.["CreateWorkBody"]).toMatchObject({
      type: "object",
      additionalProperties: false,
      required: ["title", "slug", "type", "storyStatus"],
    });
    expect(schemas?.["CreateWorkBody"]).toHaveProperty(
      "properties.categoryIds",
    );
    expect(schemas?.["CreateWorkBody"]).toHaveProperty(
      "properties.coverAssetId",
    );
    expect(schemas?.["CreateWorkBody"]).toHaveProperty("properties.tags");
    expect(schemas?.["UpdateWorkBody"]).toMatchObject({
      type: "object",
      additionalProperties: false,
      required: ["expectedVersion"],
    });
    expect(schemas?.["UpdateWorkBody"]).toHaveProperty(
      "properties.alternativeTitle",
    );
    expect(schemas?.["UpdateWorkBody"]).toHaveProperty(
      "properties.categoryIds",
    );
    expect(schemas?.["AdminWork"]).toMatchObject({
      type: "object",
      additionalProperties: false,
    });
    expect(schemas?.["AdminWork"]).toHaveProperty("properties.synopsis");
    expect(schemas?.["AdminWork"]).toHaveProperty("properties.coverAssetId");
    expect(schemas?.["PublicWork"]).not.toHaveProperty("properties.synopsis");
    expect(schemas?.["PublicWork"]).not.toHaveProperty("properties.tags");
    expect(create?.security).toEqual([{ BearerAuth: [], CsrfHeader: [] }]);
    expect(create?.description).toContain("minimal P01 body");
    expect(create?.responses).toHaveProperty("404");
    expect(update?.security).toEqual([{ BearerAuth: [], CsrfHeader: [] }]);
    expect(update?.description).toContain("nullable fields clear explicitly");
    expect(update?.responses).toHaveProperty("404");
  });

  it("documents the title-bearing public Chapter allowlist", () => {
    const document = buildOpenApiDocument();
    const chapter = document.components?.schemas?.["PublicChapter"];
    expect(chapter).toMatchObject({
      type: "object",
      additionalProperties: false,
    });
    expect(chapter).toHaveProperty("properties.title");
    expect(chapter).not.toHaveProperty("properties.textContent");
    expect(chapter).not.toHaveProperty("properties.pages");
    expect(
      document.paths?.["/content/works/{workSlug}/chapters"]?.get?.security,
    ).toBeUndefined();
    expect(
      document.paths?.["/content/works/{workSlug}/chapters/{chapterNumber}"]
        ?.get?.security,
    ).toBeUndefined();
  });

  it("documents exact shared codes for every common P01 failure", () => {
    const document = buildOpenApiDocument();
    const commonCodes = {
      "400": ["VALIDATION_ERROR", "BAD_REQUEST"],
      "429": ["RATE_LIMIT_EXCEEDED"],
      "500": ["INTERNAL_SERVER_ERROR"],
      "503": ["SERVICE_UNAVAILABLE"],
    } as const;

    for (const [path, method] of contentOperations) {
      for (const [status, codes] of Object.entries(commonCodes)) {
        expect(
          responseCodeEnum(document.paths, path, method, status),
          method.toUpperCase() + " " + path + " " + status,
        ).toEqual(codes);
      }
      const operation = document.paths?.[path]?.[method];
      if (operation?.responses?.["404"] !== undefined) {
        expect(responseCodeEnum(document.paths, path, method, "404")).toEqual([
          "NOT_FOUND",
        ]);
      }
      if (path.startsWith("/content/admin")) {
        expect(responseCodeEnum(document.paths, path, method, "401")).toEqual([
          "UNAUTHORIZED",
        ]);
        expect(responseCodeEnum(document.paths, path, method, "403")).toEqual([
          "FORBIDDEN",
        ]);
      }
    }
  });
});

describe("P08 HTTP contract", () => {
  it("documents exactly 22 method/path combinations with unique IDs and per-operation security", () => {
    const document = buildOpenApiDocument();
    const actual = Object.entries(document.paths ?? {})
      .filter(
        ([path]) =>
          path.startsWith("/community/") &&
          !path.endsWith("/appearance/{kindSlot}"),
      )
      .flatMap(([path, item]) =>
        (["get", "post", "patch", "put", "delete", "head"] as const).flatMap(
          (method) => {
            const operation = item[method];
            return operation === undefined
              ? []
              : [[path, method, operation.operationId]];
          },
        ),
      );
    expect(actual.sort()).toEqual(
      communityOperations.map((operation) => [...operation]).sort(),
    );
    expect(new Set(actual.map((operation) => operation[2])).size).toBe(22);

    for (const [path, method, id] of communityOperations) {
      const operation = document.paths?.[path]?.[method];
      const guest = id.startsWith("listDiscussion");
      const creates = id.startsWith("createComment") || id === "fileReport";
      expect(operation?.security).toEqual(
        guest
          ? []
          : method === "get"
            ? [{ BearerAuth: [] }]
            : [{ BearerAuth: [], CsrfHeader: [], CsrfCookie: [] }],
      );
      for (const status of ["200", "400", "403", "413", "429", "500", "503"]) {
        expect(operation?.responses?.[status]).toHaveProperty(
          "headers.Cache-Control.schema.const",
          guest ? "no-store" : "private, no-store",
        );
      }
      expect(operation?.responses?.["401"] !== undefined).toBe(!guest);
      expect(operation?.responses?.["201"] !== undefined).toBe(creates);
      if (creates) {
        expect(operation?.responses?.["201"]).toHaveProperty(
          "content.application/json.schema.properties.statusCode.const",
          201,
        );
        expect(operation?.responses?.["200"]).toHaveProperty(
          "content.application/json.schema.properties.statusCode.const",
          200,
        );
      }
      if (method === "get") {
        expect(operation?.requestBody).toBeUndefined();
      } else {
        expect(operation?.requestBody).toHaveProperty("required", true);
        expect(operation?.requestBody).toHaveProperty(
          "content.application/json.schema",
        );
      }
    }
  });

  it("documents body-only search, closure restrictions, and operation-specific conflict codes", () => {
    const paths = buildOpenApiDocument().paths;
    for (const search of ["comments", "reports", "choices"]) {
      const operation = paths?.["/community/admin/" + search + "/search"]?.post;
      expect(operation?.parameters ?? []).toEqual([]);
      const schema = JSON.stringify(operation?.requestBody);
      const strictObjects =
        schema.match(/"additionalProperties":false/gu) ?? [];
      expect(strictObjects).toHaveLength(search === "choices" ? 2 : 1);
      expect(operation?.responses?.["409"]).toBeUndefined();
    }
    const create = paths?.["/community/works/{workSlug}/comments"]?.post;
    const report = paths?.["/community/comments/{commentId}/reports"]?.post;
    const closure = paths?.["/community/me/commands/{commandId}/closure"]?.post;
    expect(create?.responses?.["409"]).toHaveProperty(
      "content.application/json.schema.properties.code.enum",
      [
        "COMMUNITY_COMMAND_MISMATCH",
        "COMMUNITY_COMMAND_CLOSED",
        "COMMUNITY_WRITE_ROLLED_BACK",
      ],
    );
    expect(report?.responses?.["409"]).toHaveProperty(
      "content.application/json.schema.properties.code.enum",
      [
        "COMMUNITY_REPORT_ACTIVE",
        "COMMUNITY_STALE",
        "COMMUNITY_COMMAND_MISMATCH",
        "COMMUNITY_COMMAND_CLOSED",
        "COMMUNITY_WRITE_ROLLED_BACK",
      ],
    );
    expect(closure?.responses?.["409"]).toHaveProperty(
      "content.application/json.schema.properties.code.enum",
      ["COMMUNITY_COMMAND_MISMATCH", "COMMUNITY_WRITE_ROLLED_BACK"],
    );
    expect(closure?.responses?.["404"]).toBeUndefined();
  });
});

it("documents the protected gift methods and CSRF boundary", () => {
  const document = buildOpenApiDocument();
  for (const [path, method] of giftOperations) {
    const operation = document.paths?.[path]?.[method];
    const security =
      method === "get"
        ? [{ BearerAuth: [] }]
        : [{ BearerAuth: [], CsrfCookie: [], CsrfHeader: [] }];
    expect(operation?.security).toEqual(security);
    expect(operation?.responses).toHaveProperty("200");
    expect(operation?.responses).toHaveProperty("403");
    expect(document.paths?.[path]?.head).toBeUndefined();
  }
  const rendition: unknown =
    document.paths?.["/admin/gifts/designs/{giftId}/rendition"]?.get
      ?.responses?.["200"];
  expect(rendition).toHaveProperty(
    ["content", "image/png", "schema", "format"],
    "binary",
  );
  expect(rendition).toHaveProperty(
    ["content", "image/webp", "schema", "format"],
    "binary",
  );
});

it("documents private advertising settings and the credential-free Home decision", () => {
  const { paths } = buildOpenApiDocument();
  const settings = paths?.["/admin/ads"];
  expect(Object.keys(settings ?? {})).toEqual(["get", "patch"]);
  expect(settings?.get?.security).toEqual([{ BearerAuth: [] }]);
  expect(settings?.patch?.security).toEqual([
    { BearerAuth: [], CsrfCookie: [], CsrfHeader: [] },
  ]);
  expect(settings?.patch?.responses).toHaveProperty("409");
  const home = paths?.["/advertising/home"];
  expect(Object.keys(home ?? {})).toEqual(["get", "head"]);
  expect(home?.get?.security).toEqual([]);
  expect(home?.get?.responses?.["200"]).toHaveProperty(
    "headers.Cache-Control.schema.const",
    "no-store",
  );
});

it("documents the exact admin, support and trending methods, request authority and JSON responses", () => {
  const { paths } = buildOpenApiDocument();
  for (const [path, method] of adminBackendOperations) {
    const registered = paths?.[path];
    expect(registered, path).toBeDefined();
    expect(Object.keys(registered ?? {})).toEqual(
      path.includes("trending") ? ["get", "head"] : [method],
    );
    const operation = registered?.[method];
    expect(operation?.responses?.["200"]).toHaveProperty([
      "content",
      "application/json",
      "schema",
    ]);
    expect(operation?.responses?.["400"]).toHaveProperty([
      "content",
      "application/json",
      "schema",
    ]);
    if (method === "get") {
      expect(operation).not.toHaveProperty("requestBody");
      expect(operation?.security).toEqual(
        path.includes("trending") ? [] : [{ BearerAuth: [] }],
      );
    } else {
      expect(operation?.requestBody).toMatchObject({
        required: true,
        content: { "application/json": {} },
      });
      expect(operation?.requestBody).toHaveProperty([
        "content",
        "application/json",
        "schema",
      ]);
      if (!path.endsWith("/notes"))
        expect(operation?.responses).toHaveProperty("409", expect.any(Object));
      if (path.startsWith("/admin")) {
        expect(operation?.security).toEqual([
          { BearerAuth: [], CsrfCookie: [], CsrfHeader: [] },
        ]);
      } else {
        expect(operation?.security).toContainEqual({});
        expect(operation?.security).toContainEqual({ BearerAuth: [] });
      }
    }
  }
});
