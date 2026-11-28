import {
  accountAppearanceResponseSchema,
  accountAvatarResponseSchema,
  accountRenditionQuerySchema,
  appearanceDesignParamsSchema,
  appearanceKindParamsSchema,
  appearanceSelectionBodySchema,
  appearanceSelectionResponseSchema,
  chapterArtworkParamsSchema,
  commentRenditionQuerySchema,
  errorEnvelopeSchema,
  markNotificationReadResponseSchema,
  notificationListQuerySchema,
  notificationListResponseSchema,
  notificationParamsSchema,
  notificationReadAllInputSchema,
  notificationThumbnailQuerySchema,
  ownedAppearanceQuerySchema,
  ownedAppearanceResponseSchema,
  setAccountAvatarInputSchema,
  unreadNotificationResponseSchema,
  workArtworkParamsSchema,
} from "@fury/contracts";
import type { z } from "zod";
import type {
  ZodOpenApiOperationObject,
  ZodOpenApiPathsObject,
} from "zod-openapi";

type AccountOperation = {
  operationId: string;
  summary: string;
  response?: z.ZodType;
  params?: z.ZodObject;
  query?: z.ZodObject;
  body?: z.ZodType;
  access?: "public" | "write";
  errors?: readonly number[];
};

const errorDescriptions: Readonly<Record<number, string>> = {
  400: "Invalid request or cutoff",
  401: "Active authenticated account required",
  403: "Account eligibility or CSRF check failed",
  404: "Resource unavailable",
  409: "Version or eligibility conflict",
  413: "Request body exceeds the configured size limit",
  429: "API rate limit exceeded",
  500: "Unexpected server failure",
  503: "Rendition bytes unavailable",
};

const privateCacheHeader = {
  "Cache-Control": {
    required: true,
    schema: { type: "string" as const, const: "private, no-store" },
  },
};

const operation = ({
  operationId,
  summary,
  response,
  params,
  query,
  body,
  access,
  errors = [],
}: AccountOperation): ZodOpenApiOperationObject => ({
  operationId,
  summary,
  security:
    access === "public"
      ? []
      : access === "write"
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
      headers: privateCacheHeader,
      content: response
        ? { "application/json": { schema: response } }
        : {
            "image/png": { schema: { type: "string", format: "binary" } },
            "image/webp": { schema: { type: "string", format: "binary" } },
          },
    },
    ...Object.fromEntries(
      [
        400,
        ...(access === "public" ? [] : [401, 403]),
        ...(body ? [413] : []),
        429,
        500,
        ...errors,
      ].map((status) => [
        String(status),
        {
          description: errorDescriptions[status],
          content: { "application/json": { schema: errorEnvelopeSchema } },
        },
      ]),
    ),
  },
});

export const accountBackendPaths: ZodOpenApiPathsObject = {
  "/users/me/appearance": {
    get: operation({
      operationId: "readAccountAppearance",
      summary: "Read effective account artwork and selection versions",
      response: accountAppearanceResponseSchema,
    }),
  },
  "/users/me/appearance/inventory": {
    get: operation({
      operationId: "listOwnedAppearanceDesigns",
      summary: "Page the viewer's owned designs",
      query: ownedAppearanceQuerySchema,
      response: ownedAppearanceResponseSchema,
    }),
  },
  "/users/me/avatar": {
    put: operation({
      operationId: "setAccountAvatar",
      summary: "Replace or clear the viewer's avatar",
      access: "write",
      body: setAccountAvatarInputSchema,
      response: accountAvatarResponseSchema,
      errors: [404, 409],
    }),
  },
  "/users/me/appearance/{kind}": {
    put: operation({
      operationId: "setAccountAppearanceSelection",
      summary: "Set or clear one appearance choice",
      access: "write",
      params: appearanceKindParamsSchema,
      body: appearanceSelectionBodySchema,
      response: appearanceSelectionResponseSchema,
      errors: [409],
    }),
  },
  "/users/me/avatar/rendition": {
    get: operation({
      operationId: "readAccountAvatarRendition",
      summary: "Read the current viewer's bound avatar rendition",
      query: accountRenditionQuerySchema,
      errors: [404, 409, 503],
    }),
  },
  "/users/me/appearance/inventory/{designId}/rendition": {
    get: operation({
      operationId: "readOwnedDesignRendition",
      summary: "Read an entitled design rendition",
      params: appearanceDesignParamsSchema,
      query: accountRenditionQuerySchema,
      errors: [404, 409, 503],
    }),
  },
  "/community/works/{workSlug}/comments/{commentId}/appearance/{kindSlot}": {
    get: operation({
      operationId: "readPublicWorkCommentRendition",
      summary: "Read artwork for a visible public Work comment",
      access: "public",
      params: workArtworkParamsSchema,
      query: commentRenditionQuerySchema,
      errors: [404, 503],
    }),
  },
  "/community/me/works/{workSlug}/chapters/{chapterId}/comments/{commentId}/appearance/{kindSlot}":
    {
      get: operation({
        operationId: "readChapterCommentRendition",
        summary: "Read artwork for a visible eligible Chapter comment",
        params: chapterArtworkParamsSchema,
        query: commentRenditionQuerySchema,
        errors: [404, 503],
      }),
    },
  "/users/me/notifications": {
    get: operation({
      operationId: "listAccountNotifications",
      summary: "Page the viewer's notifications and issue a read cutoff",
      query: notificationListQuerySchema,
      response: notificationListResponseSchema,
    }),
  },
  "/users/me/notifications/unread-count": {
    get: operation({
      operationId: "countUnreadNotifications",
      summary: "Count the viewer's unread notices",
      response: unreadNotificationResponseSchema,
    }),
  },
  "/users/me/notifications/{id}/gift-thumbnail": {
    get: operation({
      operationId: "readNotificationGiftThumbnail",
      summary: "Read the gift artwork recorded in the viewer's notification",
      params: notificationParamsSchema,
      query: notificationThumbnailQuerySchema,
      errors: [404, 503],
    }),
  },
  "/users/me/notifications/{id}/read": {
    put: operation({
      operationId: "markNotificationRead",
      summary: "Mark one notice read and return its first read time",
      access: "write",
      params: notificationParamsSchema,
      response: markNotificationReadResponseSchema,
      errors: [404],
    }),
  },
  "/users/me/notifications/read-all": {
    put: operation({
      operationId: "markNotificationsReadThroughCutoff",
      summary: "Mark notices visible at the viewer's cutoff as read",
      access: "write",
      body: notificationReadAllInputSchema,
      response: unreadNotificationResponseSchema,
    }),
  },
};
