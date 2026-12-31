import {
  adminOperationErrorResponseSchema,
  advertisingSettingsResponseSchema,
  advertisingPreviewResponseSchema,
  homeAdvertisingResponseSchema,
  updateAdvertisingSettingsInputSchema,
  adminOverviewResponseSchema,
  adminUserDetailResponseSchema,
  adminUserListResponseSchema,
  adminUserNoteInputSchema,
  adminUserNoteResponseSchema,
  adminUserParamsSchema,
  adminUserQuerySchema,
  adminUserStatusInputSchema,
  adminUserStatusResponseSchema,
  contactSubmissionInputSchema,
  issueSubmissionInputSchema,
  supportDetailResponseSchema,
  supportListQuerySchema,
  supportListResponseSchema,
  supportNoteInputSchema,
  supportParamsSchema,
  supportStatusInputSchema,
  supportSubmissionResponseSchema,
  trendingWorksResponseSchema,
} from "@fury/contracts";
import type { z } from "zod";
import type {
  ZodOpenApiOperationObject,
  ZodOpenApiPathsObject,
} from "zod-openapi";

type Operation = {
  summary: string;
  response: z.ZodType;
  params?: z.ZodObject;
  query?: z.ZodObject;
  body?: z.ZodType;
  mode?: "admin" | "public" | "submission";
  errors?: readonly number[];
};

const errorDescriptions: Readonly<Record<number, string>> = {
  400: "Invalid input",
  401: "Invalid or unavailable authenticated account",
  403: "Missing administrator authority or CSRF validation failed",
  404: "Selected record unavailable",
  409: "Conflicting command or invalid transition",
  413: "Request body exceeds the configured size limit",
  429: "Request limit exceeded",
  500: "Unexpected server failure",
  503: "Database temporarily unavailable",
};

const describe = ({
  summary,
  response,
  params,
  query,
  body,
  mode = "admin",
  errors = [],
}: Operation): ZodOpenApiOperationObject => {
  const statuses = [
    400,
    ...(mode === "public" ? [403] : [401, 403]),
    413,
    429,
    500,
    503,
    ...errors,
  ];
  const cacheHeaders = {
    "Cache-Control": {
      required: true,
      schema: {
        type: "string" as const,
        const: mode === "public" ? "no-store" : "private, no-store",
      },
    },
  };
  return {
    summary,
    security:
      mode === "public"
        ? []
        : mode === "submission"
          ? [
              {},
              { BearerAuth: [] },
              { RefreshCookie: [], CsrfCookie: [], CsrfHeader: [] },
              {
                BearerAuth: [],
                RefreshCookie: [],
                CsrfCookie: [],
                CsrfHeader: [],
              },
            ]
          : body
            ? [{ BearerAuth: [], CsrfCookie: [], CsrfHeader: [] }]
            : [{ BearerAuth: [] }],
    ...(mode === "submission"
      ? {
          description:
            "A supplied bearer must be valid. If a refresh cookie is sent, matching CSRF cookie and header are required.",
        }
      : {}),
    requestParams: {
      ...(params ? { path: params } : {}),
      ...(query ? { query } : {}),
    },
    ...(body
      ? {
          requestBody: {
            required: true,
            content: { "application/json": { schema: body } },
          },
        }
      : {}),
    responses: {
      "200": {
        description: summary,
        headers: cacheHeaders,
        content: { "application/json": { schema: response } },
      },
      ...Object.fromEntries(
        statuses.map((status) => [
          String(status),
          {
            description: errorDescriptions[status],
            headers:
              status === 429
                ? {
                    ...cacheHeaders,
                    "Retry-After": { schema: { type: "integer", minimum: 1 } },
                  }
                : cacheHeaders,
            content: {
              "application/json": { schema: adminOperationErrorResponseSchema },
            },
          },
        ]),
      ),
    },
  };
};

export const adminBackendPaths: ZodOpenApiPathsObject = {
  "/admin/users": {
    get: describe({
      summary: "List accounts",
      query: adminUserQuerySchema,
      response: adminUserListResponseSchema,
    }),
  },
  "/admin/users/{userId}": {
    get: describe({
      summary: "Read an account and bounded history",
      params: adminUserParamsSchema,
      response: adminUserDetailResponseSchema,
      errors: [404],
    }),
  },
  "/admin/users/{userId}/notes": {
    post: describe({
      summary: "Append a private account note or replay the same attempt",
      params: adminUserParamsSchema,
      body: adminUserNoteInputSchema,
      response: adminUserNoteResponseSchema,
      errors: [404, 409],
    }),
  },
  "/admin/users/{userId}/status": {
    patch: describe({
      summary: "Confirm account suspension or reactivation",
      params: adminUserParamsSchema,
      body: adminUserStatusInputSchema,
      response: adminUserStatusResponseSchema,
      errors: [404, 409],
    }),
  },
  "/support/contact": {
    post: describe({
      summary: "Accept a contact message once per attempt",
      mode: "submission",
      body: contactSubmissionInputSchema,
      response: supportSubmissionResponseSchema,
      errors: [409],
    }),
  },
  "/support/issues": {
    post: describe({
      summary: "Accept an issue report once per attempt",
      mode: "submission",
      body: issueSubmissionInputSchema,
      response: supportSubmissionResponseSchema,
      errors: [409],
    }),
  },
  "/admin/support": {
    get: describe({
      summary: "List support inbox records and global status totals",
      query: supportListQuerySchema,
      response: supportListResponseSchema,
    }),
  },
  "/admin/support/{submissionId}": {
    get: describe({
      summary: "Read a support record",
      params: supportParamsSchema,
      response: supportDetailResponseSchema,
      errors: [404],
    }),
  },
  "/admin/support/{submissionId}/status": {
    patch: describe({
      summary: "Read, resolve, archive or restore a support record",
      params: supportParamsSchema,
      body: supportStatusInputSchema,
      response: supportDetailResponseSchema,
      errors: [404, 409],
    }),
  },
  "/admin/support/{submissionId}/note": {
    patch: describe({
      summary: "Save or clear a private support note",
      params: supportParamsSchema,
      body: supportNoteInputSchema,
      response: supportDetailResponseSchema,
      errors: [404, 409],
    }),
  },
  "/admin/overview": {
    get: describe({
      summary: "Read dashboard metrics, ranking and recent activity",
      response: adminOverviewResponseSchema,
    }),
  },
  "/admin/ads": {
    get: describe({
      summary: "Read saved global and Home advertising settings",
      response: advertisingSettingsResponseSchema,
    }),
    patch: describe({
      summary:
        "Update a supported advertising switch using its reviewed settings version",
      body: updateAdvertisingSettingsInputSchema,
      response: advertisingSettingsResponseSchema,
      errors: [409],
    }),
  },
  "/advertising/preview": {
    get: describe({
      summary: "Read local format eligibility by surface",
      mode: "public",
      response: advertisingPreviewResponseSchema,
    }),
  },
  "/advertising/home": {
    get: describe({
      summary: "Read effective Home advertising eligibility",
      mode: "public",
      response: homeAdvertisingResponseSchema,
    }),
  },
  "/content/catalog/trending": {
    get: describe({
      summary:
        "Read eligible Works ranked by accepted Chapter opens over the past seven days",
      mode: "public",
      response: trendingWorksResponseSchema,
    }),
  },
};
