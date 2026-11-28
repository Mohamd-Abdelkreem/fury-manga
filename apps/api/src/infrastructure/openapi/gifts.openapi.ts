import {
  bulkGiftGrantPreviewResponseSchema,
  bulkGiftGrantProgressResponseSchema,
  bulkGiftOperationParamsSchema,
  resumeBulkGiftGrantInputSchema,
  reconcileBulkGiftGrantInputSchema,
  reconcileBulkGiftGrantResponseSchema,
  confirmBulkGiftGrantInputSchema,
  confirmBulkGiftGrantResponseSchema,
  createGiftDesignCommandSchema,
  editGiftDesignInputSchema,
  giftDesignLifecycleInputSchema,
  giftDesignListQuerySchema,
  giftDesignListResponseSchema,
  giftDesignParamsSchema,
  giftDesignResponseSchema,
  giftErrorResponseSchema,
  giftGrantHistoryQuerySchema,
  giftGrantHistoryResponseSchema,
  giftGrantParamsSchema,
  giftGrantResponseSchema,
  giftRenditionQuerySchema,
  issueGiftGrantInputSchema,
  previewBulkGiftGrantInputSchema,
  revokeGiftGrantBodySchema,
} from "@fury/contracts";
import type { z } from "zod";
import type {
  ZodOpenApiOperationObject,
  ZodOpenApiPathsObject,
} from "zod-openapi";

type GiftOperation = {
  summary: string;
  response?: z.ZodType;
  params?: z.ZodObject;
  query?: z.ZodObject;
  body?: z.ZodType;
  errors?: readonly number[];
};

const errorDescriptions: Readonly<Record<number, string>> = {
  400: "Invalid request or CSRF token missing",
  401: "Current authenticated account required",
  403: "Administrator access or valid CSRF token required",
  404: "Gift record or compatible media not found",
  409: "Version, eligibility or command conflict",
  413: "Request body exceeds the configured size limit",
  429: "API rate limit exceeded",
  500: "Unexpected server failure",
  503: "Media processing or storage unavailable",
};

const describe = ({
  summary,
  response,
  params,
  query,
  body,
  errors = [],
}: GiftOperation): ZodOpenApiOperationObject => ({
  summary,
  security: body
    ? [{ BearerAuth: [], CsrfCookie: [], CsrfHeader: [] }]
    : [{ BearerAuth: [] }],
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
      headers: {
        "Cache-Control": {
          required: true,
          schema: { type: "string", const: "private, no-store" },
        },
      },
      content: response
        ? { "application/json": { schema: response } }
        : {
            "image/png": { schema: { type: "string", format: "binary" } },
            "image/webp": { schema: { type: "string", format: "binary" } },
          },
    },
    ...Object.fromEntries(
      [400, 401, 403, ...(body ? [413] : []), 429, 500, ...errors].map(
        (status) => [
          String(status),
          {
            description: errorDescriptions[status],
            content: {
              "application/json": { schema: giftErrorResponseSchema },
            },
          },
        ],
      ),
    ),
  },
});

export const giftPaths: ZodOpenApiPathsObject = {
  "/admin/gifts/designs": {
    get: describe({
      summary: "List gift designs",
      query: giftDesignListQuerySchema,
      response: giftDesignListResponseSchema,
    }),
    post: describe({
      summary: "Create or recover a gift design command",
      body: createGiftDesignCommandSchema,
      response: giftDesignResponseSchema,
      errors: [404, 409, 503],
    }),
  },
  "/admin/gifts/designs/{giftId}": {
    get: describe({
      summary: "Read a gift design",
      params: giftDesignParamsSchema,
      response: giftDesignResponseSchema,
      errors: [404],
    }),
    patch: describe({
      summary: "Update a gift design",
      params: giftDesignParamsSchema,
      body: editGiftDesignInputSchema,
      response: giftDesignResponseSchema,
      errors: [404, 409, 503],
    }),
  },
  "/admin/gifts/designs/{giftId}/lifecycle": {
    patch: describe({
      summary: "Change gift lifecycle",
      params: giftDesignParamsSchema,
      body: giftDesignLifecycleInputSchema,
      response: giftDesignResponseSchema,
      errors: [404, 409],
    }),
  },
  "/admin/gifts/designs/{giftId}/rendition": {
    get: describe({
      summary: "Read a versioned private gift rendition",
      params: giftDesignParamsSchema,
      query: giftRenditionQuerySchema,
      errors: [404, 409, 503],
    }),
  },
  "/admin/gifts/grants": {
    get: describe({
      summary: "List gift grant history",
      query: giftGrantHistoryQuerySchema,
      response: giftGrantHistoryResponseSchema,
    }),
    post: describe({
      summary: "Confirm or reconcile an individual gift grant command",
      body: issueGiftGrantInputSchema,
      response: giftGrantResponseSchema,
      errors: [409],
    }),
  },
  "/admin/gifts/grants/{grantId}/revocation": {
    patch: describe({
      summary: "Confirm revocation of one grant period",
      params: giftGrantParamsSchema,
      body: revokeGiftGrantBodySchema,
      response: giftGrantResponseSchema,
      errors: [404],
    }),
  },
  "/admin/gifts/grants/bulk/preview": {
    post: describe({
      summary: "Preview bulk recipients",
      body: previewBulkGiftGrantInputSchema,
      response: bulkGiftGrantPreviewResponseSchema,
      errors: [409],
    }),
  },
  "/admin/gifts/grants/bulk/{operationId}": {
    get: describe({
      summary: "Read the originating administrator's bulk operation",
      params: bulkGiftOperationParamsSchema,
      response: bulkGiftGrantProgressResponseSchema,
      errors: [404],
    }),
  },
  "/admin/gifts/grants/bulk/{operationId}/resume": {
    post: describe({
      summary: "Resume the next batch of an already confirmed operation",
      params: bulkGiftOperationParamsSchema,
      body: resumeBulkGiftGrantInputSchema,
      response: bulkGiftGrantProgressResponseSchema,
      errors: [404, 409],
    }),
  },
  "/admin/gifts/grants/bulk/{operationId}/closure": {
    post: describe({
      summary:
        "Recover the administrator's bulk operation or prevent it from starting",
      params: bulkGiftOperationParamsSchema,
      body: reconcileBulkGiftGrantInputSchema,
      response: reconcileBulkGiftGrantResponseSchema,
      errors: [404],
    }),
  },
  "/admin/gifts/grants/bulk/confirm": {
    post: describe({
      summary: "Confirm a recipient snapshot or resume its next batch",
      body: confirmBulkGiftGrantInputSchema,
      response: confirmBulkGiftGrantResponseSchema,
      errors: [409],
    }),
  },
};
