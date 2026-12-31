import { z } from "zod";
import { createDocument, type oas31 } from "zod-openapi";

import {
  catalogSitemapDataSchema,
  catalogDetailDataSchema,
  catalogWorkDetailSchema,
  catalogHomeDataSchema,
  catalogFeaturedPageDataSchema,
  catalogFeaturedQuerySchema,
  catalogCoverQuerySchema,
  catalogWorkSchema,
  catalogCategorySchema,
  catalogWorkListQuerySchema,
  catalogCategoryListQuerySchema,
  catalogWorkListDataSchema,
  catalogCategoryListDataSchema,
  accountResponseSchemas,
  adminCategoryDataSchema,
  adminCategoryListDataSchema,
  adminCategoryMoveDataSchema,
  adminCategorySchema,
  adminChapterDataSchema,
  adminChapterListDataSchema,
  adminChapterListQuerySchema,
  adminChapterSummarySchema,
  adminChapterSchema,
  adminWorkDataSchema,
  adminWorkListDataSchema,
  adminWorkListQuerySchema,
  adminWorkSchema,
  categoryIdParamsSchema,
  categoryListQuerySchema,
  categoryPositionBodySchema,
  chapterContentTypeSchema,
  contentErrorCodeSchema,
  contentOperationErrorCodeSchema,
  type ContentErrorCode,
  type ContentOperationErrorCode,
  commonHttpErrorCodeSchema,
  createCategoryBodySchema,
  createChapterBodySchema,
  createWorkBodySchema,
  errorEnvelopeSchema,
  bookmarkDataSchema,
  bookmarkRemovalDataSchema,
  libraryListDataSchema,
  libraryListQuerySchema,
  libraryHttpErrorCodeSchema,
  libraryDashboardSummaryDataSchema,
  type LibraryHttpErrorCode,
  personalWorkStateSchema,
  publicWorkRatingDataSchema,
  readerChapterParamsSchema,
  readerDescriptorSchema,
  readerOpenBodySchema,
  readerOpenDataSchema,
  readerPageParamsSchema,
  readerPageQuerySchema,
  readerProgressSchema,
  readerResumeSchema,
  readerSaveBodySchema,
  readerSaveDataSchema,
  readerWorkParamsSchema,
  type ReaderHttpErrorCode,
  workRatingBodySchema,
  workRatingDataSchema,
  mediaAssetListDataSchema,
  mediaAssetParamsSchema,
  mediaAssetSchema,
  mediaAttemptParamsSchema,
  mediaAttemptSchema,
  mediaClassSchema,
  mediaListQuerySchema,
  mediaRemovalSchema,
  mediaReferenceCreateSchema,
  mediaReferenceLookupDataSchema,
  mediaReferenceParamsSchema,
  mediaReferenceQuerySchema,
  mediaReferenceReplaceSchema,
  mediaReferenceRetireSchema,
  mediaReferenceRetirementSchema,
  mediaReferenceSchema,
  paginationQuerySchema,
  publicationCommandBodySchema,
  publicationStatusSchema,
  publicationTransitionDataSchema,
  publicationTransitionSchema,
  publicCategorySchema,
  publicChapterDataSchema,
  publicChapterListDataSchema,
  publicChapterParamsSchema,
  publicChapterSchema,
  publicWorkDataSchema,
  publicWorkListDataSchema,
  publicWorkSchema,
  replaceWorkCategoriesBodySchema,
  storyStatusSchema,
  structuredTextDocumentSchema,
  successEnvelopeSchema,
  updateCategoryBodySchema,
  updateChapterBodySchema,
  updateWorkBodySchema,
  workChapterParamsSchema,
  workIdParamsSchema,
  workSlugParamsSchema,
  workTagSchema,
  workTypeSchema,
} from "@fury/contracts";

import { appConfig } from "../../core/config/app.config.js";
import { csrfConfig } from "../../core/config/csrf.config.js";
import { communityPaths } from "./community.openapi.js";
import { accountBackendPaths } from "./account-backend.openapi.js";
import { giftPaths } from "./gifts.openapi.js";
import { adminBackendPaths } from "./admin-backend.openapi.js";
import {
  changePasswordBodyDtoSchema,
  emailRequestBodyDtoSchema,
  loginBodyDtoSchema,
  registerBodyDtoSchema,
  resetPasswordBodyDtoSchema,
} from "../../modules/auth/dto/index.js";
import { updateProfileBodyDtoSchema } from "../../modules/users/dto/update-profile.dto.js";

const tokenParameter = z
  .string()
  .min(1)
  .meta({
    param: {
      name: "token",
      in: "query",
    },
  });

const jsonBody = (schema: z.ZodType) => ({
  required: true,
  content: { "application/json": { schema } },
});

const mediaMultipartBody = {
  required: true,
  content: {
    "multipart/form-data": {
      schema: z
        .object({
          mediaClass: mediaClassSchema,
          file: z.string().meta({ format: "binary" }),
        })
        .strict(),
    },
  },
};

const mediaAttemptHeader = z.uuid();

const successEnvelope = (data: z.ZodType): z.ZodType =>
  successEnvelopeSchema.safeExtend({ data });

const successResponse = (description: string, data: z.ZodType) => ({
  description,
  content: { "application/json": { schema: successEnvelope(data) } },
});

const errorResponse = (description: string) => ({
  description,
  content: { "application/json": { schema: errorEnvelopeSchema } },
});

const mediaErrorResponse = (
  description: string,
  codes: readonly [string, ...string[]],
) => ({
  description,
  content: {
    "application/json": {
      schema: errorEnvelopeSchema.safeExtend({ code: z.enum(codes) }),
    },
  },
});

const mediaReadErrors = {
  "400": mediaErrorResponse("Invalid media request", [
    "VALIDATION_ERROR",
    "BAD_REQUEST",
  ]),
  "401": mediaErrorResponse("Authentication required", ["UNAUTHORIZED"]),
  "403": mediaErrorResponse("Media scope is forbidden", ["FORBIDDEN"]),
  "429": mediaErrorResponse("Rate limit exceeded", ["RATE_LIMIT_EXCEEDED"]),
  "503": mediaErrorResponse("Media storage unavailable", [
    "MEDIA_UNAVAILABLE",
    "SERVICE_UNAVAILABLE",
  ]),
};

const mediaIdentityErrors = {
  ...mediaReadErrors,
  "404": mediaErrorResponse("Media identity not found", ["NOT_FOUND"]),
};

const mediaUploadErrors = {
  ...mediaReadErrors,
  "503": mediaErrorResponse("Media storage or processing unavailable", [
    "MEDIA_UNAVAILABLE",
    "SERVICE_UNAVAILABLE",
    "MEDIA_PROCESSING_BUSY",
  ]),
  "400": mediaErrorResponse("Invalid media request or image", [
    "VALIDATION_ERROR",
    "BAD_REQUEST",
    "MEDIA_INVALID_FILE",
  ]),
  "409": mediaErrorResponse("Upload attempt conflicts", [
    "UPLOAD_IN_PROGRESS",
    "UPLOAD_ATTEMPT_CONFLICT",
  ]),
  "413": mediaErrorResponse("Media size limit exceeded", [
    "MEDIA_LIMIT_EXCEEDED",
  ]),
  "415": mediaErrorResponse("Unsupported media type", [
    "MEDIA_UNSUPPORTED_TYPE",
  ]),
};

const mediaReferenceErrors = {
  ...mediaIdentityErrors,
  "409": mediaErrorResponse("Media reference conflicts", [
    "MEDIA_TARGET_CONFLICT",
    "VERSION_CONFLICT",
  ]),
};

const contentErrorResponse = (
  codes: readonly [ContentOperationErrorCode, ...ContentOperationErrorCode[]],
) => ({
  description: codes.join(", "),
  content: {
    "application/json": {
      schema: errorEnvelopeSchema.safeExtend({ code: z.enum(codes) }),
    },
  },
});

const commonErrors = {
  "400": errorResponse("Invalid request"),
  "401": errorResponse("Authentication failed"),
  "403": errorResponse("Request forbidden"),
  "429": errorResponse("Rate limit exceeded"),
  "500": errorResponse("Unexpected server error"),
};

const contentCommonErrors = {
  "400": contentErrorResponse(["VALIDATION_ERROR", "BAD_REQUEST"]),
  "429": contentErrorResponse(["RATE_LIMIT_EXCEEDED"]),
  "500": contentErrorResponse(["INTERNAL_SERVER_ERROR"]),
  "503": contentErrorResponse(["SERVICE_UNAVAILABLE"]),
};

const adminContentErrors = {
  ...contentCommonErrors,
  "401": contentErrorResponse(["UNAUTHORIZED"]),
  "403": contentErrorResponse(["FORBIDDEN"]),
};

const publicNoStoreHeader = {
  "Cache-Control": {
    description: "Public content is never stored.",
    schema: { type: "string" as const, const: "no-store" },
  },
};

const contentNotFound = contentErrorResponse(["NOT_FOUND"]);
const publicSuccessResponse = (description: string, data: z.ZodType) => ({
  ...successResponse(description, data),
  headers: publicNoStoreHeader,
});
const publicContentErrors = {
  "403": {
    ...contentErrorResponse(["FORBIDDEN"]),
    headers: publicNoStoreHeader,
  },
  "400": { ...contentCommonErrors["400"], headers: publicNoStoreHeader },
  "429": { ...contentCommonErrors["429"], headers: publicNoStoreHeader },
  "500": { ...contentCommonErrors["500"], headers: publicNoStoreHeader },
  "503": { ...contentCommonErrors["503"], headers: publicNoStoreHeader },
};
const publicContentNotFound = {
  ...contentNotFound,
  headers: publicNoStoreHeader,
};

const publicWorkImageResponses = {
  "200": {
    description: "Approved saved image bytes",
    headers: {
      ...publicNoStoreHeader,
      "Content-Length": { schema: { type: "string" } },
      "Content-Disposition": {
        schema: { type: "string", const: "inline" },
      },
      "X-Content-Type-Options": {
        schema: { type: "string", const: "nosniff" },
      },
    },
    content: {
      "image/jpeg": { schema: z.string().meta({ format: "binary" }) },
      "image/png": { schema: z.string().meta({ format: "binary" }) },
      "image/webp": { schema: z.string().meta({ format: "binary" }) },
    },
  },
  ...publicContentErrors,
  "404": publicContentNotFound,
  "503": {
    ...mediaErrorResponse("Stored media or service unavailable", [
      "MEDIA_UNAVAILABLE",
      "SERVICE_UNAVAILABLE",
    ]),
    headers: publicNoStoreHeader,
  },
} as const;

const contentConflict = (
  codes: readonly [ContentErrorCode, ...ContentErrorCode[]],
) => contentErrorResponse(codes);

const adminReadSecurity = [{ BearerAuth: [] }];
const adminWriteSecurity = [{ BearerAuth: [], CsrfHeader: [] }];

/**
 * The library family keeps every response out of a shared cache. A private response
 * additionally varies on the caller's credentials, while the credential-free public
 * aggregate depends on no request header at all.
 */
const libraryNoStoreHeader = {
  "Cache-Control": {
    description: "A library response is never stored.",
    schema: { type: "string" as const, const: "no-store" },
  },
};

const privateLibraryHeaders = {
  ...libraryNoStoreHeader,
  Vary: {
    description:
      "The response depends on the caller's credentials. The shared CORS variation is preserved.",
    schema: { type: "string" as const },
  },
};

const privateLibraryResponse = (
  description: string,
  data: z.ZodType,
): {
  description: string;
  content: { "application/json": { schema: z.ZodType } };
  headers: typeof privateLibraryHeaders;
} => ({
  description,
  content: { "application/json": { schema: successEnvelope(data) } },
  headers: privateLibraryHeaders,
});

const publicLibraryResponse = (
  description: string,
  data: z.ZodType,
): {
  description: string;
  content: { "application/json": { schema: z.ZodType } };
  headers: typeof libraryNoStoreHeader;
} => ({
  description,
  content: { "application/json": { schema: successEnvelope(data) } },
  headers: libraryNoStoreHeader,
});

/**
 * The library family owns the stable failure codes its operations can answer with. A
 * personal write can lose a race in a way no public content operation can, so the
 * conflict carries its own code beside the shared HTTP vocabulary.
 */
const libraryErrorResponse = (
  description: string,
  codes: readonly [LibraryHttpErrorCode, ...LibraryHttpErrorCode[]],
) => ({
  description,
  content: {
    "application/json": {
      schema: errorEnvelopeSchema.safeExtend({ code: z.enum(codes) }),
    },
  },
});

const libraryBadRequest = libraryErrorResponse("Invalid library request", [
  "VALIDATION_ERROR",
  "BAD_REQUEST",
]);
const libraryUnauthorized = libraryErrorResponse("Authentication required", [
  "UNAUTHORIZED",
]);
const libraryForbidden = libraryErrorResponse("Request forbidden", [
  "FORBIDDEN",
]);
const libraryNotFound = libraryErrorResponse(
  "The requested Work is not available",
  ["NOT_FOUND"],
);
const libraryConflict = libraryErrorResponse("Personal library state changed", [
  "LIBRARY_WRITE_CONFLICT",
]);
const libraryPayloadTooLarge = libraryErrorResponse(
  "The request body is too large",
  ["PAYLOAD_TOO_LARGE"],
);
const libraryRateLimited = libraryErrorResponse("Rate limit exceeded", [
  "RATE_LIMIT_EXCEEDED",
]);
const libraryServerError = libraryErrorResponse("Unexpected server error", [
  "INTERNAL_SERVER_ERROR",
]);
const libraryServiceUnavailable = libraryErrorResponse(
  "The personal library is temporarily unavailable",
  ["SERVICE_UNAVAILABLE"],
);

/**
 * The reader family serves only the caller's own protected reading state. Every
 * reader response is private and never stored, and it varies on the caller's
 * credentials because the content and the state depend on them.
 */
const readerNoStoreHeader = {
  "Cache-Control": {
    description: "A reader response is private and never stored.",
    schema: { type: "string" as const, const: "private, no-store" },
  },
};

const privateReaderHeaders = {
  ...readerNoStoreHeader,
  Vary: {
    description:
      "The response depends on the caller's credentials. The shared CORS variation is preserved.",
    schema: { type: "string" as const },
  },
};

const privateReaderResponse = (
  description: string,
  data: z.ZodType,
): {
  description: string;
  content: { "application/json": { schema: z.ZodType } };
  headers: typeof privateReaderHeaders;
} => ({
  description,
  content: { "application/json": { schema: successEnvelope(data) } },
  headers: privateReaderHeaders,
});

/**
 * The reader family owns the stable failure codes its operations can answer with.
 * The shared HTTP vocabulary keeps its real source values, and the reader's own
 * codes separate a semantic input failure from an authority, content or version
 * conflict.
 */
const readerErrorResponse = (
  description: string,
  codes: readonly [ReaderHttpErrorCode, ...ReaderHttpErrorCode[]],
) => ({
  description,
  content: {
    "application/json": {
      schema: errorEnvelopeSchema.safeExtend({ code: z.enum(codes) }),
    },
  },
});

const readerBadRequest = readerErrorResponse("Invalid reader request", [
  "VALIDATION_ERROR",
  "BAD_REQUEST",
]);
const readerUnauthorized = readerErrorResponse("Authentication required", [
  "UNAUTHORIZED",
]);
const readerForbidden = readerErrorResponse("Request forbidden", ["FORBIDDEN"]);
const readerNotFound = readerErrorResponse(
  "The requested Chapter is not available",
  ["NOT_FOUND"],
);
const readerConflict = readerErrorResponse("Reader state changed", [
  "READING_PROGRESS_CONFLICT",
  "READER_CONTENT_CHANGED",
  "READER_COMMAND_CONFLICT",
  "READER_VISIT_CONFLICT",
]);
const readerRateLimited = readerErrorResponse("Rate limit exceeded", [
  "RATE_LIMIT_EXCEEDED",
]);
const readerServerError = readerErrorResponse("Unexpected server error", [
  "INTERNAL_SERVER_ERROR",
]);
const readerUnavailable = readerErrorResponse(
  "The reader content is temporarily unavailable",
  ["READER_CONTENT_UNAVAILABLE", "SERVICE_UNAVAILABLE"],
);

/**
 * A protected reader operation. Every reader operation reaches the same shared
 * boundaries: a rejected unsafe request, the rate limit, an unavailable database
 * and an unexpected failure.
 */
const readerPrivateErrors = {
  "400": { ...readerBadRequest, headers: privateReaderHeaders },
  "401": { ...readerUnauthorized, headers: privateReaderHeaders },
  "403": { ...readerForbidden, headers: privateReaderHeaders },
  "413": {
    ...readerErrorResponse("Reader request body too large", [
      "PAYLOAD_TOO_LARGE",
    ]),
    headers: privateReaderHeaders,
  },
  "429": { ...readerRateLimited, headers: privateReaderHeaders },
  "500": { ...readerServerError, headers: privateReaderHeaders },
  "503": { ...readerUnavailable, headers: privateReaderHeaders },
};

/** A protected reader operation that also resolves one published Chapter. */
const readerEligibleErrors = {
  ...readerPrivateErrors,
  "404": { ...readerNotFound, headers: privateReaderHeaders },
};

/** A protected reader write that can lose a race against another writer. */
const readerConflictingErrors = {
  ...readerEligibleErrors,
  "409": { ...readerConflict, headers: privateReaderHeaders },
};

/**
 * A personal operation on the caller's own library. Every personal operation reaches
 * the same shared boundaries: a rejected cross-origin request, a malformed or
 * oversized body, the rate limit, an unavailable database and an unexpected failure.
 */
const libraryPrivateErrors = {
  "400": { ...libraryBadRequest, headers: privateLibraryHeaders },
  "401": { ...libraryUnauthorized, headers: privateLibraryHeaders },
  "403": { ...libraryForbidden, headers: privateLibraryHeaders },
  "413": { ...libraryPayloadTooLarge, headers: privateLibraryHeaders },
  "429": { ...libraryRateLimited, headers: privateLibraryHeaders },
  "500": { ...libraryServerError, headers: privateLibraryHeaders },
  "503": { ...libraryServiceUnavailable, headers: privateLibraryHeaders },
};

/** A personal operation that also resolves one published Work. */
const libraryEligibleErrors = {
  ...libraryPrivateErrors,
  "404": { ...libraryNotFound, headers: privateLibraryHeaders },
};

/** A personal write that can lose a race against another writer. */
const libraryConflictingWriteErrors = {
  ...libraryEligibleErrors,
  "409": { ...libraryConflict, headers: privateLibraryHeaders },
};

/**
 * A personal removal. It resolves no Work, so it never answers 404, but it loses the
 * same race as every other personal write.
 */
const libraryRemovalErrors = {
  ...libraryPrivateErrors,
  "409": { ...libraryConflict, headers: privateLibraryHeaders },
};

/** The credential-free public aggregate. */
const libraryPublicErrors = {
  "400": { ...libraryBadRequest, headers: libraryNoStoreHeader },
  "403": { ...libraryForbidden, headers: libraryNoStoreHeader },
  "404": { ...libraryNotFound, headers: libraryNoStoreHeader },
  "413": { ...libraryPayloadTooLarge, headers: libraryNoStoreHeader },
  "429": { ...libraryRateLimited, headers: libraryNoStoreHeader },
  "500": { ...libraryServerError, headers: libraryNoStoreHeader },
  "503": { ...libraryServiceUnavailable, headers: libraryNoStoreHeader },
};

const emptyObjectSchema = z.object({}).strict();
const messageSchema = z.object({ message: z.string() }).strict();
const validResetTokenSchema = z.object({ valid: z.literal(true) }).strict();
const healthSchema = z
  .object({
    status: z.enum(["ok", "degraded"]),
    database: z.enum(["ok", "error", "not_checked"]),
    uptime: z.string(),
    timestamp: z.iso.datetime({ offset: true }),
  })
  .strict();

export const buildOpenApiDocument = () => {
  const document = createDocument({
    openapi: "3.1.0",
    info: {
      title: `${appConfig.name} OpenAPI`,
      version: "1.0.0",
      description:
        "Authentication and content-domain REST API with rotating refresh cookies, CSRF-protected ADMIN commands, and credential-free published metadata.",
    },
    servers: [{ url: appConfig.apiPrefix, description: "Configured API" }],
    components: {
      securitySchemes: {
        CsrfCookie: {
          type: "apiKey",
          in: "cookie",
          name: csrfConfig.cookieName,
        },
        BearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
        RefreshCookie: {
          type: "apiKey",
          in: "cookie",
          name: "refreshToken",
        },
        CsrfHeader: {
          type: "apiKey",
          in: "header",
          name: "x-csrf-token",
        },
      },
      schemas: {
        CatalogSitemapData: catalogSitemapDataSchema,
        CatalogWorkDetail: catalogWorkDetailSchema,
        CatalogDetailData: catalogDetailDataSchema,
        CatalogHomeData: catalogHomeDataSchema,
        CatalogWork: catalogWorkSchema,
        CatalogCategory: catalogCategorySchema,
        CatalogWorkListData: catalogWorkListDataSchema,
        CatalogCategoryListData: catalogCategoryListDataSchema,
        SafeUser: accountResponseSchemas.safeUser,
        AuthUserData: accountResponseSchemas.authUserData,
        AuthSessionData: accountResponseSchemas.authSessionData,
        ErrorEnvelope: errorEnvelopeSchema,
        CommonHttpErrorCode: commonHttpErrorCodeSchema,
        LibraryHttpErrorCode: libraryHttpErrorCodeSchema,
        WorkType: workTypeSchema,
        WorkTag: workTagSchema,
        StoryStatus: storyStatusSchema,
        PublicationStatus: publicationStatusSchema,
        ChapterContentType: chapterContentTypeSchema,
        ContentErrorCode: contentErrorCodeSchema,
        ContentOperationErrorCode: contentOperationErrorCodeSchema,
        CreateWorkBody: createWorkBodySchema,
        UpdateWorkBody: updateWorkBodySchema,
        StructuredTextDocument: structuredTextDocumentSchema,
        PublicCategory: publicCategorySchema,
        PublicWork: publicWorkSchema,
        PublicChapter: publicChapterSchema,
        AdminCategory: adminCategorySchema,
        AdminWork: adminWorkSchema,
        AdminWorkData: adminWorkDataSchema,
        AdminWorkListData: adminWorkListDataSchema,
        AdminChapter: adminChapterSchema,
        AdminChapterSummary: adminChapterSummarySchema,
        PublicationTransition: publicationTransitionSchema,
      },
    },
    paths: {
      ...communityPaths,
      ...giftPaths,
      ...accountBackendPaths,
      ...adminBackendPaths,
      "/auth/register": {
        post: {
          summary: "Register with email and password",
          requestBody: jsonBody(registerBodyDtoSchema),
          responses: {
            "201": successResponse(
              "Account created; verification email queued for delivery",
              accountResponseSchemas.authUserData,
            ),
            "409": errorResponse("Email already registered"),
            ...commonErrors,
          },
        },
      },
      "/auth/verify-email": {
        post: {
          summary: "Verify an email address",
          parameters: [tokenParameter],
          responses: {
            "200": successResponse(
              "Email verified",
              accountResponseSchemas.authUserData,
            ),
            ...commonErrors,
          },
        },
      },
      "/auth/resend-verification": {
        post: {
          summary: "Request another verification link",
          description:
            "Always returns a neutral response to prevent account enumeration.",
          requestBody: jsonBody(emailRequestBodyDtoSchema),
          responses: {
            "200": successResponse("Request processed", messageSchema),
            ...commonErrors,
          },
        },
      },
      "/auth/login": {
        post: {
          summary: "Create an authenticated session",
          requestBody: jsonBody(loginBodyDtoSchema),
          responses: {
            "200": successResponse(
              "Signed in; refresh and CSRF cookies set",
              accountResponseSchemas.authSessionData,
            ),
            ...commonErrors,
          },
        },
      },
      "/auth/refresh": {
        post: {
          summary: "Rotate the refresh token and issue a new access token",
          security: [{ RefreshCookie: [], CsrfHeader: [] }],
          responses: {
            "200": successResponse(
              "Session refreshed",
              accountResponseSchemas.authSessionData,
            ),
            ...commonErrors,
          },
        },
      },
      "/auth/logout": {
        post: {
          summary: "Revoke the current refresh token",
          security: [{ BearerAuth: [], RefreshCookie: [], CsrfHeader: [] }],
          responses: {
            "200": successResponse("Signed out", emptyObjectSchema),
            ...commonErrors,
          },
        },
      },
      "/auth/logout-all": {
        post: {
          summary: "Revoke every refresh token for the current user",
          security: [{ BearerAuth: [], RefreshCookie: [], CsrfHeader: [] }],
          responses: {
            "200": successResponse(
              "Signed out from all devices",
              emptyObjectSchema,
            ),
            ...commonErrors,
          },
        },
      },
      "/auth/forgot-password": {
        post: {
          summary: "Request a password reset",
          description:
            "Always returns a neutral response to prevent account enumeration.",
          requestBody: jsonBody(emailRequestBodyDtoSchema),
          responses: {
            "200": successResponse("Request processed", messageSchema),
            ...commonErrors,
          },
        },
      },
      "/auth/reset-password": {
        post: {
          summary: "Reset a password with a one-time token",
          parameters: [tokenParameter],
          requestBody: jsonBody(resetPasswordBodyDtoSchema),
          responses: {
            "200": successResponse(
              "Password reset and existing sessions revoked",
              accountResponseSchemas.authUserData,
            ),
            ...commonErrors,
          },
        },
      },
      "/auth/validate-reset-token": {
        get: {
          summary: "Validate a password-reset link",
          parameters: [tokenParameter],
          responses: {
            "200": successResponse("Reset link valid", validResetTokenSchema),
            ...commonErrors,
          },
        },
      },
      "/auth/change-password": {
        patch: {
          summary: "Change the authenticated user's password",
          security: [{ BearerAuth: [], CsrfHeader: [] }],
          requestBody: jsonBody(changePasswordBodyDtoSchema),
          responses: {
            "200": successResponse(
              "Password changed and existing sessions revoked",
              accountResponseSchemas.authUserData,
            ),
            ...commonErrors,
          },
        },
      },
      "/users/me": {
        get: {
          summary: "Read the current user",
          security: [{ BearerAuth: [] }],
          responses: {
            "200": successResponse(
              "Current user",
              accountResponseSchemas.authUserData,
            ),
            ...commonErrors,
          },
        },
        patch: {
          summary: "Update the current user's profile",
          security: [{ BearerAuth: [], CsrfHeader: [] }],
          requestBody: jsonBody(updateProfileBodyDtoSchema),
          responses: {
            "200": successResponse(
              "Profile updated",
              accountResponseSchemas.authUserData,
            ),
            ...commonErrors,
          },
        },
      },
      "/content/catalog/home": {
        get: {
          summary: "Read the current public home aggregate",
          description:
            "One snapshot of saved featured order, enabled shortcuts, seven-day ranked Works, latest eligible Chapters grouped by Work, and populated suggestion categories. All responses use no-store.",
          requestParams: { query: emptyObjectSchema },
          responses: {
            "200": publicSuccessResponse("Public home", catalogHomeDataSchema),
            ...publicContentErrors,
          },
        },
      },
      "/content/catalog/home/featured": {
        get: {
          summary:
            "Continue through eligible featured Works in editorial order",
          description:
            "Pass the preceding featured cursor as after. Each page reads current publication eligibility. All responses use no-store.",
          requestParams: { query: catalogFeaturedQuerySchema },
          responses: {
            "200": publicSuccessResponse(
              "Featured Works",
              catalogFeaturedPageDataSchema,
            ),
            ...publicContentErrors,
          },
        },
      },
      "/content/catalog/sitemap-works": {
        get: {
          summary: "Export all currently eligible canonical Work slugs",
          description:
            "Complete distinct slug set from one repeatable-read visibility snapshot using internal batches of 100. No cursor, pagination, query, private identifier or partial success. All responses use no-store.",
          requestParams: { query: emptyObjectSchema },
          responses: {
            "200": publicSuccessResponse(
              "Complete public sitemap Works",
              catalogSitemapDataSchema,
            ),
            ...publicContentErrors,
          },
        },
      },
      "/content/catalog/works/{workSlug}": {
        get: {
          summary: "Read saved public Work detail",
          description:
            "One repeatable-read snapshot of editorial fields, enabled categories, saved tags, bounded Chapter summaries, full-set first/latest and up to six similar Works. No query, body/page/asset identifier or engagement. All responses use no-store.",
          requestParams: {
            path: workSlugParamsSchema,
            query: emptyObjectSchema,
          },
          responses: {
            "200": publicSuccessResponse(
              "Public Work detail",
              catalogDetailDataSchema,
            ),
            ...publicContentErrors,
            "404": publicContentNotFound,
          },
        },
      },
      "/content/works/{workSlug}/background": {
        get: {
          summary: "Read the currently eligible optional Work background",
          description:
            "Anonymous Work-scoped approved bytes. Absent background and hidden/unknown Work yield NOT_FOUND; failed available bytes yield MEDIA_UNAVAILABLE. No query. All responses use no-store.",
          requestParams: {
            path: workSlugParamsSchema,
            query: emptyObjectSchema,
          },
          responses: publicWorkImageResponses,
        },
      },
      "/content/catalog/works": {
        get: {
          summary: "Read the public catalog",
          description:
            "Anonymous bounded catalog. Credentials never widen visibility. Unknown enabled-category selections return filtered-empty. No search values are logged. All responses use Cache-Control: no-store.",
          requestParams: { query: catalogWorkListQuerySchema },
          responses: {
            "200": {
              ...publicSuccessResponse(
                "Public catalog",
                catalogWorkListDataSchema,
              ),
              headers: publicNoStoreHeader,
            },
            ...publicContentErrors,
          },
        },
      },
      "/content/catalog/categories": {
        get: {
          summary: "Read enabled public categories",
          description:
            "Anonymous bounded directory in saved order. All responses use Cache-Control: no-store.",
          requestParams: { query: catalogCategoryListQuerySchema },
          responses: {
            "200": {
              ...publicSuccessResponse(
                "Public categories",
                catalogCategoryListDataSchema,
              ),
              headers: publicNoStoreHeader,
            },
            ...publicContentErrors,
          },
        },
      },
      "/content/works/{workSlug}/cover": {
        get: {
          summary: "Read the currently eligible Work cover",
          description:
            "Anonymous Work-scoped approved bytes. Optional size=card returns a bounded static rendition when available and saves bytes. Animated covers retain approved originals. Hidden and unknown Works share NOT_FOUND. All responses use Cache-Control: no-store.",
          requestParams: {
            path: workSlugParamsSchema,
            query: catalogCoverQuerySchema,
          },
          responses: publicWorkImageResponses,
        },
      },
      "/content/works": {
        get: {
          summary: "List published Works",
          description:
            "Credential-free metadata only; ambient credentials do not widen visibility.",
          requestParams: { query: paginationQuerySchema },
          responses: {
            "200": publicSuccessResponse(
              "Published Work metadata",
              publicWorkListDataSchema,
            ),
            ...publicContentErrors,
          },
        },
      },
      "/content/works/{workSlug}": {
        get: {
          summary: "Read one published Work",
          description:
            "Missing, draft, and archived Works share the same NOT_FOUND outcome.",
          requestParams: {
            path: workSlugParamsSchema,
            query: emptyObjectSchema,
          },
          responses: {
            "200": publicSuccessResponse(
              "Published Work",
              publicWorkDataSchema,
            ),
            "404": publicContentNotFound,
            ...publicContentErrors,
          },
        },
      },
      "/content/works/{workSlug}/chapters": {
        get: {
          summary: "List published Chapters for a published Work",
          description:
            "Only ready published Chapters under an eligible published Work appear. An unavailable saved image hides its Chapter until repair. Chapter bodies and illustrated page metadata are excluded; public metadata includes the title.",
          requestParams: {
            path: workSlugParamsSchema,
            query: paginationQuerySchema,
          },
          responses: {
            "200": publicSuccessResponse(
              "Published Chapter metadata",
              publicChapterListDataSchema,
            ),
            "404": publicContentNotFound,
            ...publicContentErrors,
          },
        },
      },
      "/content/works/{workSlug}/chapters/{chapterNumber}": {
        get: {
          summary: "Read one published Chapter",
          description:
            "The parent Work and Chapter must be eligible and published; unavailable page images hide the Chapter. Public metadata includes the title but excludes body and page metadata.",
          requestParams: {
            path: publicChapterParamsSchema,
            query: emptyObjectSchema,
          },
          responses: {
            "200": publicSuccessResponse(
              "Published Chapter metadata",
              publicChapterDataSchema,
            ),
            "404": publicContentNotFound,
            ...publicContentErrors,
          },
        },
      },
      "/content/admin/categories": {
        get: {
          summary: "List Categories for content management",
          security: adminReadSecurity,
          requestParams: { query: categoryListQuerySchema },
          responses: {
            "200": successResponse(
              "Administrative Category list",
              adminCategoryListDataSchema,
            ),
            ...adminContentErrors,
          },
        },
        post: {
          summary: "Create a Category",
          security: adminWriteSecurity,
          requestBody: jsonBody(createCategoryBodySchema),
          responses: {
            "201": successResponse("Category created", adminCategoryDataSchema),
            "409": contentConflict(["CONTENT_CONFLICT"]),
            ...adminContentErrors,
          },
        },
      },
      "/content/admin/categories/{categoryId}": {
        get: {
          summary: "Read one Category for content management",
          security: adminReadSecurity,
          requestParams: { path: categoryIdParamsSchema },
          responses: {
            "200": successResponse(
              "Administrative Category",
              adminCategoryDataSchema,
            ),
            "404": contentNotFound,
            ...adminContentErrors,
          },
        },
        patch: {
          summary: "Update a Category",
          description:
            "Uses expectedVersion; slug is immutable and conflicts if changed.",
          security: adminWriteSecurity,
          requestParams: { path: categoryIdParamsSchema },
          requestBody: jsonBody(updateCategoryBodySchema),
          responses: {
            "200": successResponse("Category updated", adminCategoryDataSchema),
            "404": contentNotFound,
            "409": contentConflict([
              "CONTENT_IMMUTABLE",
              "CONTENT_STALE_WRITE",
              "CONTENT_CATEGORY_IN_USE",
            ]),
            ...adminContentErrors,
          },
        },
      },
      "/content/admin/categories/{categoryId}/position": {
        put: {
          summary: "Move a Category one adjacent position",
          description:
            "Swaps only the requested adjacent display position using expectedVersion.",
          security: adminWriteSecurity,
          requestParams: { path: categoryIdParamsSchema },
          requestBody: jsonBody(categoryPositionBodySchema),
          responses: {
            "200": successResponse(
              "Category position updated",
              adminCategoryMoveDataSchema,
            ),
            "404": contentNotFound,
            "409": contentConflict(["CONTENT_CONFLICT", "CONTENT_STALE_WRITE"]),
            ...adminContentErrors,
          },
        },
      },
      "/content/admin/works": {
        get: {
          summary: "List Works for content management",
          security: adminReadSecurity,
          requestParams: { query: adminWorkListQuerySchema },
          responses: {
            "200": successResponse(
              "Administrative Work list",
              adminWorkListDataSchema,
            ),
            ...adminContentErrors,
          },
        },
        post: {
          summary: "Create a Work draft or publish it atomically",
          description:
            "Accepts the minimal P01 body and optional editorial fields. An optional UUID permits authorized identity reconciliation after an unknown acknowledgement.",
          security: adminWriteSecurity,
          requestBody: jsonBody(createWorkBodySchema),
          responses: {
            "201": successResponse("Work created", adminWorkDataSchema),
            "404": contentNotFound,
            "409": contentConflict([
              "CONTENT_CONFLICT",
              "CONTENT_NOT_READY",
              "CONTENT_FEATURED_CONFLICT",
            ]),
            ...adminContentErrors,
          },
        },
      },
      "/content/admin/works/{workId}": {
        get: {
          summary: "Read one Work for content management",
          security: adminReadSecurity,
          requestParams: { path: workIdParamsSchema },
          responses: {
            "200": successResponse("Administrative Work", adminWorkDataSchema),
            "404": contentNotFound,
            ...adminContentErrors,
          },
        },
        patch: {
          summary: "Update a Work",
          description:
            "Uses expectedVersion; omitted metadata is unchanged, nullable fields clear explicitly, and slug and canonical Work type are immutable.",
          security: adminWriteSecurity,
          requestParams: { path: workIdParamsSchema },
          requestBody: jsonBody(updateWorkBodySchema),
          responses: {
            "200": successResponse("Work updated", adminWorkDataSchema),
            "404": contentNotFound,
            "409": contentConflict([
              "CONTENT_CONFLICT",
              "CONTENT_IMMUTABLE",
              "CONTENT_STALE_WRITE",
              "CONTENT_NOT_READY",
              "CONTENT_FEATURED_CONFLICT",
            ]),
            ...adminContentErrors,
          },
        },
      },
      "/content/admin/works/{workId}/categories": {
        put: {
          summary: "Replace a Work's authoritative Category set",
          description:
            "An identical set is an unchanged idempotent success; duplicate IDs fail validation.",
          security: adminWriteSecurity,
          requestParams: { path: workIdParamsSchema },
          requestBody: jsonBody(replaceWorkCategoriesBodySchema),
          responses: {
            "200": successResponse(
              "Authoritative Category set",
              adminWorkDataSchema,
            ),
            "404": contentNotFound,
            "409": contentConflict(["CONTENT_STALE_WRITE"]),
            ...adminContentErrors,
          },
        },
      },
      "/content/admin/works/{workId}/chapters": {
        get: {
          summary: "List Chapters for content management",
          description:
            "Returns bounded Work-scoped summaries without text bodies or page associations. Search, state filter, sort, rows and total use one filtered snapshot.",
          security: adminReadSecurity,
          requestParams: {
            path: workIdParamsSchema,
            query: adminChapterListQuerySchema,
          },
          responses: {
            "200": successResponse(
              "Administrative Chapter list",
              adminChapterListDataSchema,
            ),
            "404": contentNotFound,
            ...adminContentErrors,
          },
        },
        post: {
          summary: "Create a Chapter",
          description:
            "Content type is derived from the immutable parent Work type. Illustrated pages are a complete ordered asset-ID set. Text content is a strict version-1 document or null for an incomplete private draft.",
          security: adminWriteSecurity,
          requestParams: { path: workIdParamsSchema },
          requestBody: jsonBody(createChapterBodySchema),
          responses: {
            "201": successResponse("Chapter created", adminChapterDataSchema),
            "404": contentNotFound,
            "409": contentConflict([
              "CONTENT_CONFLICT",
              "CONTENT_TYPE_CONFLICT",
            ]),
            ...adminContentErrors,
          },
        },
      },
      "/content/admin/works/{workId}/chapters/{chapterId}": {
        get: {
          summary: "Read one Chapter for content management",
          security: adminReadSecurity,
          requestParams: { path: workChapterParamsSchema },
          responses: {
            "200": successResponse(
              "Administrative Chapter",
              adminChapterDataSchema,
            ),
            "404": contentNotFound,
            ...adminContentErrors,
          },
        },
        patch: {
          summary: "Update Chapter content or numbering",
          description:
            "Uses expectedVersion. Omitted type-specific content stays unchanged. An empty illustrated page set or null text content clears a private draft; a published Chapter must remain ready.",
          security: adminWriteSecurity,
          requestParams: { path: workChapterParamsSchema },
          requestBody: jsonBody(updateChapterBodySchema),
          responses: {
            "200": successResponse("Chapter updated", adminChapterDataSchema),
            "404": contentNotFound,
            "409": contentConflict([
              "CONTENT_CONFLICT",
              "CONTENT_TYPE_CONFLICT",
              "CONTENT_STALE_WRITE",
              "CONTENT_NOT_READY",
            ]),
            ...adminContentErrors,
          },
        },
      },
      "/content/admin/works/{workId}/publication": {
        put: {
          summary: "Set a Work publication state",
          description:
            "Same-state retries are idempotent; stale or disallowed transitions conflict.",
          security: adminWriteSecurity,
          requestParams: { path: workIdParamsSchema },
          requestBody: jsonBody(publicationCommandBodySchema),
          responses: {
            "200": successResponse(
              "Work publication result",
              publicationTransitionDataSchema,
            ),
            "404": contentNotFound,
            "409": contentConflict([
              "CONTENT_TRANSITION_CONFLICT",
              "CONTENT_STALE_WRITE",
              "CONTENT_NOT_READY",
              "CONTENT_FEATURED_CONFLICT",
            ]),
            ...adminContentErrors,
          },
        },
      },
      "/content/admin/works/{workId}/chapters/{chapterId}/publication": {
        put: {
          summary: "Set a Chapter publication state",
          description:
            "Publishing requires a valid title and number, a complete structured text document or consecutively ordered available Chapter pages. Same-state retries preserve the publication event identity.",
          security: adminWriteSecurity,
          requestParams: { path: workChapterParamsSchema },
          requestBody: jsonBody(publicationCommandBodySchema),
          responses: {
            "200": successResponse(
              "Chapter publication result",
              publicationTransitionDataSchema,
            ),
            "404": contentNotFound,
            "409": contentConflict([
              "CONTENT_TRANSITION_CONFLICT",
              "CONTENT_STALE_WRITE",
              "CONTENT_NOT_READY",
            ]),
            ...adminContentErrors,
          },
        },
      },
      "/media/assets": {
        get: {
          summary: "List private editorial media assets as an administrator",
          security: [{ BearerAuth: [] }],
          requestParams: { query: mediaListQuerySchema },
          responses: {
            "200": successResponse(
              "Available media assets",
              mediaAssetListDataSchema,
            ),
            ...mediaReadErrors,
          },
        },
        post: {
          summary: "Upload an authorized private media asset",
          description:
            "The inclusive per-file limit is 16 MiB for Work covers and backgrounds, 24 MiB for illustrated Chapter pages, 4 MiB for account avatars, and 8 MiB for avatar frames and comment decorations. These limits apply to source and canonical output bytes. Work cover and background dimensions and aspect ratios are recommendations. Work covers, backgrounds and Chapter pages accept JPEG/PNG/WebP and GIF. Animated GIF/WebP is canonically stored as lossless animated WebP with its canvas, composited frames, timing and loop. Avatar/frame/decoration remain static. APNG is unsupported. Animated inputs are bounded to 100 frames, 24M canvas pixels, 32M aggregate decoded pixels and a 10-second native timeout per metadata/encoding stage, excluding native queue wait. Two validation jobs per API process. Excess capacity returns 503 MEDIA_PROCESSING_BUSY. Binary output is JPEG/PNG/WebP.",
          security: [{ BearerAuth: [], CsrfHeader: [] }],
          requestParams: {
            header: z.object({ "Idempotency-Key": mediaAttemptHeader }),
          },
          requestBody: mediaMultipartBody,
          responses: {
            "200": successResponse("Exact accepted replay", mediaAssetSchema),
            "201": successResponse("Media asset uploaded", mediaAssetSchema),
            ...mediaUploadErrors,
          },
        },
      },
      "/media/uploads/{attemptId}": {
        get: {
          summary: "Read the actor's upload attempt",
          security: [{ BearerAuth: [] }],
          requestParams: { path: mediaAttemptParamsSchema },
          responses: {
            "200": successResponse("Upload attempt", mediaAttemptSchema),
            ...mediaIdentityErrors,
          },
        },
      },
      "/media/assets/{assetId}": {
        get: {
          summary: "Read private media metadata",
          security: [{ BearerAuth: [] }],
          requestParams: { path: mediaAssetParamsSchema },
          responses: {
            "200": successResponse("Media asset", mediaAssetSchema),
            ...mediaIdentityErrors,
          },
        },
        delete: {
          summary: "Remove an authorized unreferenced private media asset",
          security: [{ BearerAuth: [], CsrfHeader: [] }],
          requestParams: { path: mediaAssetParamsSchema },
          responses: {
            "200": successResponse("Media asset removed", mediaRemovalSchema),
            ...mediaIdentityErrors,
            "409": mediaErrorResponse("Media asset is in use", [
              "MEDIA_IN_USE",
            ]),
          },
        },
      },
      "/media/assets/{assetId}/content": {
        get: {
          summary: "Read authenticated private image bytes",
          security: [{ BearerAuth: [] }],
          requestParams: { path: mediaAssetParamsSchema },
          responses: {
            "200": {
              description: "Private validated image bytes; no-store",
              content: {
                "image/jpeg": { schema: z.string().meta({ format: "binary" }) },
                "image/png": { schema: z.string().meta({ format: "binary" }) },
                "image/webp": { schema: z.string().meta({ format: "binary" }) },
              },
            },
            ...mediaIdentityErrors,
          },
        },
      },
      "/media/references": {
        get: {
          summary: "Read the active reference for an authorized P01 target",
          security: [{ BearerAuth: [] }],
          requestParams: { query: mediaReferenceQuerySchema },
          responses: {
            "200": successResponse(
              "Active reference or null",
              mediaReferenceLookupDataSchema,
            ),
            ...mediaIdentityErrors,
          },
        },
        post: {
          summary: "Bind an available private asset to a Work target",
          description:
            "Chapter-page writes use the parent Chapter save route; a generic chapter_page bind returns MEDIA_TARGET_CONFLICT after administrator authorization.",
          security: [{ BearerAuth: [], CsrfHeader: [] }],
          requestBody: jsonBody(mediaReferenceCreateSchema),
          responses: {
            "200": successResponse(
              "Equivalent active bind",
              mediaReferenceSchema,
            ),
            "201": successResponse(
              "Media reference created",
              mediaReferenceSchema,
            ),
            ...mediaReferenceErrors,
          },
        },
      },
      "/media/references/{referenceId}": {
        get: {
          summary: "Read an active private media reference",
          security: [{ BearerAuth: [] }],
          requestParams: { path: mediaReferenceParamsSchema },
          responses: {
            "200": successResponse("Media reference", mediaReferenceSchema),
            ...mediaIdentityErrors,
          },
        },
        put: {
          summary:
            "Replace an active Work media reference using compare-and-set",
          description:
            "Active or retired Chapter-page reference IDs return MEDIA_TARGET_CONFLICT to an authorized administrator.",
          security: [{ BearerAuth: [], CsrfHeader: [] }],
          requestParams: { path: mediaReferenceParamsSchema },
          requestBody: jsonBody(mediaReferenceReplaceSchema),
          responses: {
            "200": successResponse(
              "Media reference replaced",
              mediaReferenceSchema,
            ),
            ...mediaReferenceErrors,
          },
        },
        delete: {
          summary:
            "Retire an active Work media reference using compare-and-set",
          description:
            "Active or retired Chapter-page reference IDs return MEDIA_TARGET_CONFLICT to an authorized administrator.",
          security: [{ BearerAuth: [], CsrfHeader: [] }],
          requestParams: { path: mediaReferenceParamsSchema },
          requestBody: jsonBody(mediaReferenceRetireSchema),
          responses: {
            "200": successResponse(
              "Media reference retired",
              mediaReferenceRetirementSchema,
            ),
            ...mediaReferenceErrors,
            "409": mediaErrorResponse(
              "Media reference conflicts or published cover is required",
              [
                "MEDIA_TARGET_CONFLICT",
                "VERSION_CONFLICT",
                "CONTENT_NOT_READY",
              ],
            ),
          },
        },
      },
      "/library/bookmarks": {
        get: {
          summary: "List the caller's saved Works",
          description:
            "Bounded personal library. The whole-library totals cover every saved Work, while the pagination total covers the normalized selection. Unavailable saved Works keep only their stable identity. All responses use Cache-Control: no-store.",
          security: [{ BearerAuth: [] }],
          requestParams: { query: libraryListQuerySchema },
          responses: {
            "200": privateLibraryResponse(
              "Personal bookmarks",
              libraryListDataSchema,
            ),
            ...libraryPrivateErrors,
          },
        },
      },
      "/library/summary": {
        get: {
          summary: "Summarise the caller's personal library",
          description:
            "One snapshot of the caller's own saved count, rated count and a bounded newest-saved preview. A later capability is absent rather than reported as zero.",
          security: [{ BearerAuth: [] }],
          requestParams: { query: emptyObjectSchema },
          responses: {
            "200": privateLibraryResponse(
              "Personal library summary",
              libraryDashboardSummaryDataSchema,
            ),
            ...libraryPrivateErrors,
          },
        },
      },
      "/library/works/by-slug/{workSlug}/state": {
        get: {
          summary: "Read the caller's personal state for a published Work slug",
          description:
            "Resolves a published slug to a stable Work identity and returns the caller's own saved date and current score. An unknown, unpublished or ineligible Work shares the same NOT_FOUND outcome.",
          security: [{ BearerAuth: [] }],
          requestParams: {
            path: workSlugParamsSchema,
            query: emptyObjectSchema,
          },
          responses: {
            "200": privateLibraryResponse(
              "Personal Work state",
              personalWorkStateSchema,
            ),
            ...libraryEligibleErrors,
          },
        },
      },
      "/library/works/{workId}/state": {
        get: {
          summary: "Read the caller's personal state for a Work identity",
          description:
            "Without an owned relation the state is unknown for every Work identity, so the response can never disclose whether a Work exists.",
          security: [{ BearerAuth: [] }],
          requestParams: {
            path: workIdParamsSchema,
            query: emptyObjectSchema,
          },
          responses: {
            "200": privateLibraryResponse(
              "Personal Work state",
              personalWorkStateSchema,
            ),
            ...libraryPrivateErrors,
          },
        },
      },
      "/library/bookmarks/{workId}": {
        put: {
          summary: "Save a Work to the caller's library",
          description:
            "A duplicate save keeps the first saved date, and a confirmed removal followed by a real re-save produces a new saved date. An ineligible Work shares the same NOT_FOUND outcome.",
          security: [{ BearerAuth: [], CsrfHeader: [] }],
          requestParams: { path: workIdParamsSchema },
          responses: {
            "200": privateLibraryResponse("Bookmark saved", bookmarkDataSchema),
            ...libraryConflictingWriteErrors,
          },
        },
        delete: {
          summary: "Remove a Work from the caller's library",
          description:
            "Removal stays available to its owner while the Work is unavailable, and an already absent bookmark has the same outcome. A removal that loses a race against another writer answers a conflict.",
          security: [{ BearerAuth: [], CsrfHeader: [] }],
          requestParams: { path: workIdParamsSchema },
          responses: {
            "200": privateLibraryResponse(
              "Bookmark removed",
              bookmarkRemovalDataSchema,
            ),
            ...libraryRemovalErrors,
          },
        },
      },
      "/library/ratings/{workId}": {
        put: {
          summary: "Submit the caller's rating for a Work",
          description:
            "One editable integer score from one to five per account and Work. A repeated score adds no vote, and a different score replaces the single retained vote.",
          security: [{ BearerAuth: [], CsrfHeader: [] }],
          requestParams: { path: workIdParamsSchema },
          requestBody: jsonBody(workRatingBodySchema),
          responses: {
            "200": privateLibraryResponse("Rating saved", workRatingDataSchema),
            ...libraryConflictingWriteErrors,
          },
        },
      },
      "/library/works/{workSlug}/rating-summary": {
        get: {
          summary: "Read the public rating aggregate for a Work",
          description:
            "Credential-free public aggregate for a currently eligible Work. It exposes no Work identity, no personal rating and no rater.",
          requestParams: {
            path: workSlugParamsSchema,
            query: emptyObjectSchema,
          },
          responses: {
            "200": publicLibraryResponse(
              "Public rating summary",
              publicWorkRatingDataSchema,
            ),
            ...libraryPublicErrors,
          },
        },
      },
      "/reader/works/{workSlug}/chapters/{chapterNumber}": {
        get: {
          summary: "Read the protected descriptor of one published Chapter",
          description:
            "The canonical Chapter identity, the displayed Work and Chapter data, the current content token, the eligible neighbouring Chapters and the Chapter body. Illustrated Chapters carry their ordered active pages; text Chapters carry the canonical structured document with its server digests. No public Chapter-page URL and no private page URL is returned.",
          security: [{ BearerAuth: [] }],
          requestParams: {
            path: readerChapterParamsSchema,
            query: emptyObjectSchema,
          },
          responses: {
            "200": privateReaderResponse(
              "Reader descriptor",
              readerDescriptorSchema,
            ),
            ...readerEligibleErrors,
          },
        },
      },
      "/reader/works/{workSlug}/chapters/{chapterNumber}/pages/{pageId}/content":
        {
          get: {
            summary:
              "Read the protected image bytes of one active Chapter page",
            description:
              "Requires the descriptor assetId query precondition. A changed active binding returns 409 READER_CONTENT_CHANGED without image bytes. Integrity-verified stored bytes of the matching page in the eligible Chapter. The stored animation and the stored bytes are returned unchanged, and the response is inline and never stored.",
            security: [{ BearerAuth: [] }],
            requestParams: {
              path: readerPageParamsSchema,
              query: readerPageQuerySchema,
            },
            responses: {
              "200": {
                description: "Private verified image bytes; private, no-store",
                content: {
                  "image/jpeg": {
                    schema: z.string().meta({ format: "binary" }),
                  },
                  "image/png": {
                    schema: z.string().meta({ format: "binary" }),
                  },
                  "image/webp": {
                    schema: z.string().meta({ format: "binary" }),
                  },
                },
                headers: privateReaderHeaders,
              },
              ...readerEligibleErrors,
              "409": {
                ...readerErrorResponse("Descriptor page binding changed", [
                  "READER_CONTENT_CHANGED",
                ]),
                headers: privateReaderHeaders,
              },
            },
          },
        },
      "/reader/works/{workSlug}/chapters/{chapterNumber}/progress": {
        get: {
          summary: "Read the caller's own acknowledged position in one Chapter",
          description:
            "The caller's own saved position with its version, acknowledged locator, percentage, completion and anchor status, or an explicit none. Reading creates no row. An inaccessible Chapter shares the same NOT_FOUND outcome.",
          security: [{ BearerAuth: [] }],
          requestParams: {
            path: readerChapterParamsSchema,
            query: emptyObjectSchema,
          },
          responses: {
            "200": privateReaderResponse(
              "Reader progress",
              readerProgressSchema,
            ),
            ...readerEligibleErrors,
          },
        },
        put: {
          summary: "Save the caller's acknowledged position in one Chapter",
          description:
            "A compare-and-set against the authoritative version. The first committed change from a base wins, a stale competitor conflicts without writing, an exact retry of the latest accepted command returns its acknowledgement, and unchanged state writes nothing. The stored percentage is derived by the server from the reading edge.",
          security: [{ BearerAuth: [], CsrfHeader: [] }],
          requestParams: {
            path: readerChapterParamsSchema,
            query: emptyObjectSchema,
          },
          requestBody: jsonBody(readerSaveBodySchema),
          responses: {
            "200": privateReaderResponse(
              "Reader progress saved",
              readerSaveDataSchema,
            ),
            ...readerConflictingErrors,
          },
        },
      },
      "/reader/works/{workSlug}/chapters/{chapterNumber}/opens": {
        post: {
          summary: "Record one deliberate visit of an eligible Chapter",
          description:
            "One accepted visit per visit identity, with the server occurrence time of the first acceptance. A repeated dispatch, remount or retry returns the original occurrence, reusing one identity for another Chapter conflicts, and a denied entry records nothing.",
          security: [{ BearerAuth: [], CsrfHeader: [] }],
          requestParams: {
            path: readerChapterParamsSchema,
            query: emptyObjectSchema,
          },
          requestBody: jsonBody(readerOpenBodySchema),
          responses: {
            "200": privateReaderResponse(
              "Reader visit already recorded",
              readerOpenDataSchema,
            ),
            "201": privateReaderResponse(
              "Reader visit recorded",
              readerOpenDataSchema,
            ),
            ...readerConflictingErrors,
          },
        },
      },
      "/reader/works/{workSlug}/resume": {
        get: {
          summary: "Read the caller's derived resume result for one Work",
          description:
            "One derived result from the caller's own most recently accepted position across that Work's Chapters: none, the currently eligible selected Chapter with its destination, or retained history whose Chapter is no longer eligible. It never chooses another Chapter and it never creates a visit or a position.",
          security: [{ BearerAuth: [] }],
          requestParams: {
            path: readerWorkParamsSchema,
            query: emptyObjectSchema,
          },
          responses: {
            "200": privateReaderResponse("Reader resume", readerResumeSchema),
            ...readerEligibleErrors,
          },
        },
      },
      "/health/live": {
        get: {
          summary: "Liveness check",
          responses: { "200": successResponse("Service alive", healthSchema) },
        },
      },
      "/health/ready": {
        get: {
          summary: "Readiness check",
          responses: {
            "200": successResponse("Service ready", healthSchema),
            "503": successResponse(
              "Database or media storage degraded",
              healthSchema,
            ),
          },
        },
      },
      "/openapi.json": {
        get: {
          summary: "OpenAPI 3.1 document",
          responses: { "200": { description: "OpenAPI document" } },
        },
      },
    },
  });

  // Express dispatches HEAD through each public GET handler; its response has headers only.
  for (const [path, item] of Object.entries(document.paths ?? {})) {
    const isPublicContentPath =
      path.startsWith("/content/") && !path.startsWith("/content/admin/");
    const isLibraryPath = path.startsWith("/library/");
    const isReaderPath = path.startsWith("/reader/");
    const isHomeAdvertisingPath = path.startsWith("/advertising/");
    if (
      (!isPublicContentPath &&
        !isLibraryPath &&
        !isReaderPath &&
        !isHomeAdvertisingPath) ||
      item.get === undefined
    )
      continue;
    const headResponses: Record<
      string,
      oas31.ResponseObject | oas31.ReferenceObject
    > = {};
    for (const [status, response] of Object.entries<
      oas31.ResponseObject | oas31.ReferenceObject
    >(item.get.responses ?? {})) {
      if ("$ref" in response) headResponses[status] = response;
      else {
        const { content: _content, ...headersOnly } = response;
        headResponses[status] = headersOnly;
      }
    }
    item.head = {
      ...item.get,
      summary: `${item.get.summary ?? "Public content"} (headers only)`,
      responses: headResponses,
    };
  }
  return document;
};
