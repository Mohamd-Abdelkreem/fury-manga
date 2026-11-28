import { expect, it } from "vitest";

import {
  createGiftDesignInputSchema,
  editGiftDesignInputSchema,
  giftDesignLifecycleInputSchema,
  giftDesignListQuerySchema,
  giftDesignParamsSchema,
  giftDesignResponseSchema,
  giftErrorResponseSchema,
} from "./gift-design.schema.ts";

const giftId = "8cf47b55-af20-4a63-8574-c34b3beec81d";
const fields = {
  name: "Test art",
  description: "A design description.",
  mediaAssetId: "0f55cc56-158e-4c04-9623-f250ae9c8527",
};
const decoration = { ...fields, type: "comment_decoration", tone: "gold" };
const frame = { ...fields, type: "avatar_frame", status: "active" };

it("parses both image-backed kinds, allowing decoration tone and versioned metadata updates", () => {
  expect(createGiftDesignInputSchema.parse(frame)).toEqual(frame);
  const createDecoration = { ...decoration, status: "disabled" };
  expect(createGiftDesignInputSchema.parse(createDecoration)).toEqual(
    createDecoration,
  );
  const edit = {
    ...decoration,
    expectedVersion: 4,
    name: "  Updated design  ",
  };
  expect(editGiftDesignInputSchema.parse(edit)).toEqual({
    ...edit,
    name: "Updated design",
  });
  const lifecycle = { targetStatus: "archived", expectedVersion: 5 };
  expect(giftDesignLifecycleInputSchema.parse(lifecycle)).toEqual(lifecycle);
  expect(
    giftDesignParamsSchema.parse({ giftId: giftId.toUpperCase() }),
  ).toEqual({ giftId });
  expect(
    giftDesignListQuerySchema.parse({
      page: "2",
      limit: "15",
      type: "avatar_frame",
    }),
  ).toEqual({ page: 2, limit: 15, type: "avatar_frame" });
});

it.each([
  [
    "uses colors in place of artwork",
    { ...frame, mediaAssetId: undefined, accentColor: "#ff0000" },
  ],
  ["uses a type outside the gift classes", { ...frame, type: "user_avatar" }],
  ["contains an unknown lifecycle state", { ...frame, status: "deleted" }],
  ["starts in the archived state", { ...frame, status: "archived" }],
  ["sets a server-owned starter key", { ...frame, starterKey: "privileged" }],
  ["sets an actor ID", { ...frame, actorUserId: giftId }],
  ["assigns a tone to a frame", { ...frame, tone: "gold" }],
  [
    "exceeds the editor's description limit",
    { ...frame, description: "a".repeat(301) },
  ],
])("rejects a create payload that %s", (_, input) => {
  expect(createGiftDesignInputSchema.safeParse(input).success).toBe(false);
});

it("rejects invalid versions and unbounded page windows", () => {
  for (const expectedVersion of [-1, 1.5, "1", 2_147_483_648]) {
    expect(
      editGiftDesignInputSchema.safeParse({ ...decoration, expectedVersion })
        .success,
    ).toBe(false);
  }
  expect(
    giftDesignLifecycleInputSchema.safeParse({
      expectedVersion: 0,
      targetStatus: "published",
    }).success,
  ).toBe(false);
  expect(giftDesignListQuerySchema.safeParse({ page: "100001" }).success).toBe(
    false,
  );
  expect(giftDesignListQuerySchema.safeParse({ limit: "101" }).success).toBe(
    false,
  );
  expect(
    giftDesignListQuerySchema.safeParse({ search: "name\u0000" }).success,
  ).toBe(false);
});

it("parses design readback and the established safe error envelope", () => {
  const timestamp = "2026-11-27T08:00:00Z";
  const design = {
    ...decoration,
    id: giftId,
    status: "active",
    version: 2,
    recipientCount: 1,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  const envelope = {
    success: true,
    statusCode: 200,
    message: "Design loaded",
    timestamp,
    requestId: "gift-contract",
    path: "/api/v1/admin/gifts/designs",
    data: design,
  };
  expect(giftDesignResponseSchema.parse(envelope).data).toEqual(design);
  expect(
    giftDesignResponseSchema.safeParse({
      ...envelope,
      data: { ...design, relativeKey: "private.bin" },
    }).success,
  ).toBe(false);
  const stale = {
    success: false,
    statusCode: 409,
    code: "VERSION_CONFLICT",
    message: "Stale design",
    timestamp,
    requestId: "gift-contract",
    path: "/api/v1/admin/gifts/designs",
  };
  expect(giftErrorResponseSchema.parse(stale)).toEqual(stale);
});
