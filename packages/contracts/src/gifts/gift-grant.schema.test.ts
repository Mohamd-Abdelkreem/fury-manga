import { expect, it } from "vitest";

import {
  bulkGiftGrantPreviewResponseSchema,
  confirmBulkGiftGrantInputSchema,
  giftGrantHistoryQuerySchema,
  giftGrantHistoryResponseSchema,
  issueGiftGrantInputSchema,
  previewBulkGiftGrantInputSchema,
  revokeGiftGrantInputSchema,
} from "./gift-grant.schema.ts";

const giftId = "8cf47b55-af20-4a63-8574-c34b3beec81d";
const userId = "ee82971b-503a-4b2c-bd18-5400d780f3fd";
const grantId = "a043d8e5-6fb5-48b8-9c37-ce179e834d01";
const notificationCopy = {
  reason: "Community contribution",
  notificationTitle: "You received a gift",
  notificationBody: "A gift has arrived in your account.",
};
const individual = { giftId, userId, ...notificationCopy };
const confirmation = { giftId, token: "Y29uZmlybWF0aW9u" };
const timestamp = "2026-11-27T08:00:00Z";
const envelope = {
  success: true,
  statusCode: 200,
  message: "Grant data loaded",
  timestamp,
  requestId: "grant-contract",
  path: "/api/v1/admin/gifts/grants",
};

it("accepts individual and revoke commands and a bounded grant history query", () => {
  expect(issueGiftGrantInputSchema.parse(individual)).toEqual(individual);
  expect(issueGiftGrantInputSchema.parse({ ...individual, grantId })).toEqual({
    ...individual,
    grantId,
  });
  expect(issueGiftGrantInputSchema.parse({ giftId, userId })).toEqual({
    giftId,
    userId,
  });
  expect(
    issueGiftGrantInputSchema.parse({
      giftId,
      userId,
      grantId,
      reconcileOnly: true,
    }),
  ).toEqual({ giftId, userId, grantId, reconcileOnly: true });
  expect(
    issueGiftGrantInputSchema.safeParse({ giftId, userId, reconcileOnly: true })
      .success,
  ).toBe(false);
  expect(revokeGiftGrantInputSchema.parse({ grantId })).toEqual({ grantId });
  expect(
    giftGrantHistoryQuerySchema.parse({
      page: "2",
      limit: "10",
      giftId,
      userId,
      grantId,
    }),
  ).toEqual({ page: 2, limit: 10, giftId, userId, grantId });
});

it("confirms only the selected gift in its preview", () => {
  expect(previewBulkGiftGrantInputSchema.parse({ giftId })).toEqual({ giftId });
  const preview = {
    operationId: grantId,
    confirmation,
    totalUsers: 10,
    excludedCount: 3,
    alreadyOwnedCount: 2,
    eligibleCount: 5,
  };
  const parsed = bulkGiftGrantPreviewResponseSchema.parse({
    ...envelope,
    data: preview,
  });
  const confirm = {
    giftId,
    confirmation: parsed.data.confirmation,
    ...notificationCopy,
  };
  expect(confirmBulkGiftGrantInputSchema.parse(confirm)).toEqual(confirm);
  const mismatch = confirmBulkGiftGrantInputSchema.safeParse({
    ...confirm,
    confirmation: { ...confirmation, giftId: grantId },
  });
  expect(mismatch.error?.issues[0]?.path).toEqual(["confirmation", "giftId"]);
});

it("rejects client authority, expiry, unbounded copy, token and paging", () => {
  for (const field of ["actorUserId", "grantedByUserId", "expiresAt"]) {
    expect(
      issueGiftGrantInputSchema.safeParse({ ...individual, [field]: userId })
        .success,
    ).toBe(false);
  }
  expect(
    revokeGiftGrantInputSchema.safeParse({ grantId, revokedByUserId: userId })
      .success,
  ).toBe(false);
  expect(
    previewBulkGiftGrantInputSchema.safeParse({ giftId, actorUserId: userId })
      .success,
  ).toBe(false);
  expect(
    confirmBulkGiftGrantInputSchema.safeParse({
      giftId,
      confirmation: { ...confirmation, token: "a".repeat(2049) },
    }).success,
  ).toBe(false);
  for (const [field, text] of [
    ["reason", "a".repeat(301)],
    ["notificationTitle", "a".repeat(161)],
    ["notificationBody", "a".repeat(501)],
  ]) {
    expect(
      issueGiftGrantInputSchema.safeParse({
        ...individual,
        [field ?? ""]: text,
      }).success,
    ).toBe(false);
  }
  expect(
    giftGrantHistoryQuerySchema.safeParse({ page: "100001" }).success,
  ).toBe(false);
  expect(
    issueGiftGrantInputSchema.safeParse({ ...individual, grantId: "invalid" })
      .success,
  ).toBe(false);
  expect(giftGrantHistoryQuerySchema.safeParse({ limit: "101" }).success).toBe(
    false,
  );
});

it("parses paged grant history with retained revoked and active periods", () => {
  const historical = {
    id: grantId,
    giftId,
    giftName: "Gift name",
    giftType: "avatar_frame",
    userId,
    userName: "Recipient",
    userEmail: "recipient@example.test",
    grantedByUserId: null,
    grantedByName: null,
    ...notificationCopy,
    grantedAt: timestamp,
    revokedAt: "2026-11-27T09:00:00Z",
    revokedByUserId: userId,
  };
  const active = {
    ...historical,
    id: "5c98e733-f675-4d9a-a507-0cf0bf7c4a01",
    grantedAt: "2026-11-27T10:00:00Z",
    revokedAt: null,
    revokedByUserId: null,
  };
  const data = {
    items: [active, historical],
    pagination: {
      page: 1,
      limit: 25,
      total: 2,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    },
  };
  expect(
    giftGrantHistoryResponseSchema.parse({ ...envelope, data }).data,
  ).toEqual(data);
});
