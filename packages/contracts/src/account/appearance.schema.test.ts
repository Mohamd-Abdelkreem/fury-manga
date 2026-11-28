import { randomUUID } from "node:crypto";

import { expect, it } from "vitest";

import {
  accountAvatarSchema,
  setAccountAvatarInputSchema,
} from "./account-avatar.schema.ts";
import {
  accountAppearanceSchema,
  appearanceSelectionSchema,
  ownedAppearanceQuerySchema,
  ownedAppearanceSchema,
  setAppearanceSelectionInputSchema,
} from "./appearance.schema.ts";

const emptySelections = {
  avatarFrame: { designId: null, version: 0 },
  commentDecoration: { designId: null, version: 0 },
};
const emptyPagination = {
  page: 1,
  limit: 1,
  total: 0,
  totalPages: 0,
  hasNextPage: false,
  hasPreviousPage: false,
};

it("parses account avatar set, clear and safe readback", () => {
  const assetId = randomUUID();
  expect(
    setAccountAvatarInputSchema.parse({ assetId, expectedVersion: 1 }),
  ).toEqual({ assetId, expectedVersion: 1 });
  expect(
    setAccountAvatarInputSchema.parse({ assetId: null, expectedVersion: 2 }),
  ).toEqual({ assetId: null, expectedVersion: 2 });
  expect(accountAvatarSchema.parse({ assetId, version: 2 })).toEqual({
    assetId,
    version: 2,
  });
  expect(accountAvatarSchema.parse({ assetId: null, version: 3 })).toEqual({
    assetId: null,
    version: 3,
  });
});

it.each([
  { assetId: null, expectedVersion: -1 },
  { assetId: null, expectedVersion: 1.5 },
  { assetId: null, expectedVersion: 2_147_483_648 },
  { assetId: null, expectedVersion: "1" },
  { assetId: "not-an-asset", expectedVersion: 0 },
  { assetId: null, expectedVersion: 0, userId: randomUUID() },
  { assetId: null, expectedVersion: 0, extra: true },
])("rejects a malformed or cross-user avatar command %#", (command) => {
  expect(setAccountAvatarInputSchema.safeParse(command).success).toBe(false);
});

it("parses empty inventory and separate versioned default choices", () => {
  const choices = {
    ...emptySelections,
    commentDecoration: { designId: null, version: 3 },
  };
  const inventory = {
    items: [],
    selections: choices,
    pagination: emptyPagination,
  };
  expect(ownedAppearanceSchema.parse(inventory)).toEqual(inventory);
  const appearance = {
    avatar: { assetId: null, version: 2 },
    selections: choices,
  };
  expect(accountAppearanceSchema.parse(appearance)).toEqual(appearance);
  expect(
    setAppearanceSelectionInputSchema.parse({
      kind: "comment_decoration",
      designId: null,
      expectedVersion: 3,
    }),
  ).toEqual({ kind: "comment_decoration", designId: null, expectedVersion: 3 });
  expect(
    appearanceSelectionSchema.parse({
      kind: "comment_decoration",
      designId: null,
      version: 3,
    }),
  ).toEqual({ kind: "comment_decoration", designId: null, version: 3 });
});

it("parses bounded inventory pages with a selection elsewhere and a private thumbnail reference", () => {
  const id = randomUUID();
  const selectedId = randomUUID();
  const inventory = {
    items: [
      {
        id,
        label: "Sakura",
        kind: "avatar_frame",
        description: "Sakura artwork",
        tone: null,
        accentColor: "#abcdef",
        version: 2,
        availability: "available",
        thumbnail: {
          designId: id,
          purpose: "thumbnail",
          width: 72,
          height: 72,
          version: 2,
        },
      },
    ],
    selections: {
      ...emptySelections,
      avatarFrame: { designId: selectedId, version: 1 },
    },
    pagination: {
      ...emptyPagination,
      total: 2,
      totalPages: 2,
      hasNextPage: true,
    },
  };
  expect(ownedAppearanceSchema.parse(inventory)).toEqual(inventory);
  expect(
    ownedAppearanceQuerySchema.parse({
      kind: "avatar_frame",
      page: "1",
      limit: "1",
    }),
  ).toEqual({ kind: "avatar_frame", page: 1, limit: 1 });
  const [design] = inventory.items;
  expect(
    ownedAppearanceSchema.safeParse({
      ...inventory,
      items: [
        {
          ...design,
          thumbnail: { ...design?.thumbnail, designId: selectedId },
        },
      ],
    }).success,
  ).toBe(false);
});

it.each([
  { kind: "user_avatar", designId: randomUUID(), expectedVersion: 0 },
  { kind: "avatar_frame", designId: "bad-id", expectedVersion: 0 },
  { kind: "avatar_frame", designId: null, expectedVersion: -1 },
  {
    kind: "avatar_frame",
    designId: null,
    expectedVersion: 0,
    actorId: randomUUID(),
  },
])(
  "rejects invalid kind, target, version or actor fields in a selection %#",
  (command) => {
    expect(setAppearanceSelectionInputSchema.safeParse(command).success).toBe(
      false,
    );
  },
);

it("rejects unbounded or cross-user inventory queries", () => {
  expect(
    ownedAppearanceQuerySchema.safeParse({ userId: randomUUID() }).success,
  ).toBe(false);
  expect(ownedAppearanceQuerySchema.safeParse({ kind: "all" }).success).toBe(
    false,
  );
  expect(
    ownedAppearanceQuerySchema.safeParse({ page: "100001", limit: "1" })
      .success,
  ).toBe(false);
  expect(ownedAppearanceQuerySchema.safeParse({ limit: "101" }).success).toBe(
    false,
  );
});
