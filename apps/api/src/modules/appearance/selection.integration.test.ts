import { readFile } from "node:fs/promises";

import {
  accountAppearanceSchema,
  ownedAppearanceSchema,
  type GiftType,
} from "@fury/contracts";
import { Prisma } from "@fury/database";
import { afterEach, beforeEach, expect, it } from "vitest";

import {
  accountFixtureCredentials,
  signInForAccountTest,
} from "../../test-support/account-session.test-helper.js";
import { createGiftMediaFixture } from "../../test-support/gift-media.test-helper.js";
import { StarterGiftService } from "../gifts/starter-gift.service.js";
import { AccountAvatarService } from "../users/account-avatar.service.js";
import { AppearanceService } from "./appearance.service.js";
import { resolveAppearanceForUsers } from "./effective-appearance.js";

let fixture: Awaited<ReturnType<typeof createGiftMediaFixture>>;
let appearances: AppearanceService;
beforeEach(async () => {
  fixture = await createGiftMediaFixture();
  appearances = new AppearanceService(fixture.database);
});
afterEach(async () => fixture.close());

const createGrantedDesign = async (
  adminId: string,
  readerId: string,
  kind: GiftType,
) => {
  const { design } = await fixture.createDesign(adminId, kind);
  const grant = await fixture.grants.issue(adminId, {
    giftId: design.id,
    userId: readerId,
  });
  return { design, grant };
};

it("pages starter inventory and shows the authenticated reader's single grant or empty state", async () => {
  const credentials = await accountFixtureCredentials();
  const owner = await fixture.createAccount("ADMIN", {
    ...credentials,
    email: "mohamedabdelkreem770@gmail.com",
  });
  const reader = await fixture.createAccount("USER", credentials);
  const newcomer = await fixture.createAccount("USER", credentials);
  const starter = new StarterGiftService(
    fixture.database,
    fixture.media,
    fixture.gifts,
    fixture.grants,
  );
  await starter.importInventory(owner, (filename) =>
    readFile(
      new URL(
        `../../../../../docs/design/appearance-assets/${filename}`,
        import.meta.url,
      ),
    ),
  );
  await starter.provisionOwner();
  const ownerActor = await signInForAccountTest(fixture.database, owner);
  const inventory = ownedAppearanceSchema.parse(
    await appearances.listOwned(ownerActor, { page: 1, limit: 8 }),
  );
  expect(inventory.pagination.total).toBe(8);
  expect(inventory.items.map(({ kind }) => kind)).toEqual([
    ...Array.from({ length: 4 }, () => "avatar_frame"),
    ...Array.from({ length: 4 }, () => "comment_decoration"),
  ]);
  for (const design of inventory.items) {
    expect(design.availability).toBe("available");
    if (design.availability !== "available")
      throw new Error("Expected an available starter design.");
    const rendition = await fixture.gifts.readRendition(ownerActor, design.id, {
      purpose: "thumbnail",
      density: "1",
      version: String(design.version),
    });
    expect(design.thumbnail).toEqual({
      designId: design.id,
      purpose: "thumbnail",
      width: rendition.width,
      height: rendition.height,
      version: design.version,
    });
  }

  const query = { kind: "avatar_frame", limit: 2 } as const;
  const page2 = ownedAppearanceSchema.parse(
    await appearances.listOwned(ownerActor, { ...query, page: 2 }),
  );
  const chosen = page2.items[0];
  if (chosen === undefined)
    throw new Error("Expected frames on the second page.");
  await appearances.setSelection(ownerActor, {
    kind: chosen.kind,
    designId: chosen.id,
    expectedVersion: 0,
  });
  const freshOwner = await signInForAccountTest(fixture.database, owner);
  const page1 = ownedAppearanceSchema.parse(
    await appearances.listOwned(freshOwner, { ...query, page: 1 }),
  );
  expect(page1.items).toEqual(inventory.items.slice(0, 2));
  expect(page2.items).toEqual(inventory.items.slice(2, 4));
  expect(page1.pagination).toMatchObject({ total: 4, hasNextPage: true });
  expect(page1.selections.avatarFrame).toEqual({
    designId: chosen.id,
    version: 1,
  });

  await fixture.grants.issue(ownerActor, {
    giftId: chosen.id,
    userId: reader,
  });
  const readerActor = await signInForAccountTest(fixture.database, reader);
  const readerPage = ownedAppearanceSchema.parse(
    await appearances.listOwned(readerActor, { page: 1, limit: 8 }),
  );
  expect(readerPage.items).toEqual([chosen]);
  expect(readerPage.selections.avatarFrame).toEqual({
    designId: null,
    version: 0,
  });
  const newcomerActor = await signInForAccountTest(fixture.database, newcomer);
  const empty = ownedAppearanceSchema.parse(
    await appearances.listOwned(newcomerActor, { page: 1, limit: 8 }),
  );
  expect(empty.items).toEqual([]);
  expect(empty.pagination.total).toBe(0);
  expect(empty.selections).toEqual({
    avatarFrame: { designId: null, version: 0 },
    commentDecoration: { designId: null, version: 0 },
  });
});

it("resolves deduplicated users with an avatar, two slots and a revoked frame", async () => {
  const admin = await fixture.createAccount();
  const first = await fixture.createAccount("USER");
  const empty = await fixture.createAccount("USER");
  const revoked = await fixture.createAccount("USER");
  const frame = await createGrantedDesign(admin, first, "avatar_frame");
  const decoration = await createGrantedDesign(
    admin,
    first,
    "comment_decoration",
  );
  const revokedGrant = await fixture.grants.issue(admin, {
    giftId: frame.design.id,
    userId: revoked,
  });
  await fixture.grants.issue(admin, {
    giftId: decoration.design.id,
    userId: revoked,
  });
  const avatar = await fixture.upload(first, "user_avatar");
  await new AccountAvatarService(fixture.database).set(first, {
    assetId: avatar.id,
    expectedVersion: 0,
  });
  for (const actor of [first, revoked]) {
    await appearances.setSelection(actor, {
      kind: "avatar_frame",
      designId: frame.design.id,
      expectedVersion: 0,
    });
    await appearances.setSelection(actor, {
      kind: "comment_decoration",
      designId: decoration.design.id,
      expectedVersion: 0,
    });
  }
  await fixture.grants.revoke(admin, { grantId: revokedGrant.id });

  const resolve = (ids: readonly string[]) =>
    fixture.database.$transaction(
      (transaction) => resolveAppearanceForUsers(transaction, ids),
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  const single = await resolve([first]);
  const bulk = await resolve([first, revoked, empty, first]);
  expect(bulk.get(first)).toEqual(single.get(first));
  expect(bulk.size).toBe(3);
  expect(accountAppearanceSchema.parse(bulk.get(first))).toEqual({
    avatar: { assetId: avatar.id, version: 1 },
    selections: {
      avatarFrame: { designId: frame.design.id, version: 1 },
      commentDecoration: { designId: decoration.design.id, version: 1 },
    },
  });
  expect(bulk.get(empty)).toEqual({
    avatar: { assetId: null, version: 0 },
    selections: {
      avatarFrame: { designId: null, version: 0 },
      commentDecoration: { designId: null, version: 0 },
    },
  });
  expect(bulk.get(revoked)?.selections).toEqual({
    avatarFrame: { designId: null, version: 1 },
    commentDecoration: { designId: decoration.design.id, version: 1 },
  });
  await expect(
    resolve(Array.from({ length: 101 }, () => first)),
  ).rejects.toBeInstanceOf(RangeError);
});

it("serializes competing first frame selections while an independent decoration write commits", async () => {
  const reader = await fixture.createAccount(
    "USER",
    await accountFixtureCredentials(),
  );
  const actor = await signInForAccountTest(fixture.database, reader);
  const admin = await fixture.createAccount();
  const first = await createGrantedDesign(admin, reader, "avatar_frame");
  const second = await createGrantedDesign(admin, reader, "avatar_frame");
  const decoration = await createGrantedDesign(
    admin,
    reader,
    "comment_decoration",
  );
  const firstCommands = [first, second].map(({ design }) => ({
    kind: "avatar_frame" as const,
    designId: design.id,
    expectedVersion: 0,
  }));
  const frameResults = Promise.allSettled(
    firstCommands.map((command) => appearances.setSelection(actor, command)),
  );
  const decorationResult = appearances.setSelection(actor, {
    kind: "comment_decoration",
    designId: decoration.design.id,
    expectedVersion: 0,
  });
  const [operations, savedDecoration] = await Promise.all([
    frameResults,
    decorationResult,
  ]);
  const wins = operations.filter(
    (operation) => operation.status === "fulfilled",
  );
  expect(wins).toHaveLength(1);
  const conflict = operations.find(
    (operation) => operation.status === "rejected",
  );
  expect(conflict?.reason).toMatchObject({ code: "VERSION_CONFLICT" });
  const winner = wins[0]?.value;
  if (winner?.designId == null) throw new Error("Expected one saved frame.");
  expect(winner.version).toBe(1);
  expect(savedDecoration).toEqual({
    designId: decoration.design.id,
    version: 1,
    kind: "comment_decoration",
  });
  expect(
    await appearances.setSelection(actor, {
      expectedVersion: 0,
      kind: "avatar_frame",
      designId: winner.designId,
    }),
  ).toEqual(winner);

  const freshActor = await signInForAccountTest(fixture.database, reader);
  expect(
    (await new AppearanceService(fixture.database).read(freshActor)).selections,
  ).toEqual({
    avatarFrame: { designId: winner.designId, version: 1 },
    commentDecoration: { designId: decoration.design.id, version: 1 },
  });
  expect(
    await fixture.database.accountAppearanceSlot.findMany({
      where: { userId: reader },
      orderBy: { kind: "asc" },
    }),
  ).toEqual([
    {
      userId: reader,
      kind: "avatar_frame",
      giftId: winner.designId,
      version: 1,
    },
    {
      userId: reader,
      kind: "comment_decoration",
      giftId: decoration.design.id,
      version: 1,
    },
  ]);
});

it("rejects unowned, wrong-kind and revoked choices and keeps a deliberate default after regrant", async () => {
  const admin = await fixture.createAccount();
  const reader = await fixture.createAccount("USER");
  const { design: unowned } = await fixture.createDesign(admin);
  const frame = await createGrantedDesign(admin, reader, "avatar_frame");
  const decoration = await createGrantedDesign(
    admin,
    reader,
    "comment_decoration",
  );
  await appearances.setSelection(reader, {
    kind: "avatar_frame",
    designId: frame.design.id,
    expectedVersion: 0,
  });
  await appearances.setSelection(reader, {
    kind: "comment_decoration",
    designId: decoration.design.id,
    expectedVersion: 0,
  });
  const before = await appearances.read(reader);
  for (const designId of [unowned.id, decoration.design.id]) {
    await expect(
      appearances.setSelection(reader, {
        kind: "avatar_frame",
        designId,
        expectedVersion: 1,
      }),
    ).rejects.toMatchObject({ code: "GIFT_INELIGIBLE" });
  }
  expect(await appearances.read(reader)).toEqual(before);
  await fixture.grants.revoke(admin, { grantId: frame.grant.id });
  await expect(
    appearances.setSelection(reader, {
      kind: "avatar_frame",
      designId: frame.design.id,
      expectedVersion: 1,
    }),
  ).rejects.toMatchObject({ code: "GIFT_INELIGIBLE" });
  await expect(
    appearances.setSelection(reader, {
      kind: "avatar_frame",
      designId: null,
      expectedVersion: 0,
    }),
  ).rejects.toMatchObject({ code: "VERSION_CONFLICT" });
  await expect(
    appearances.setSelection(reader, {
      kind: "avatar_frame",
      designId: null,
      expectedVersion: 1,
    }),
  ).resolves.toEqual({ kind: "avatar_frame", designId: null, version: 2 });
  await fixture.grants.issue(admin, {
    giftId: frame.design.id,
    userId: reader,
  });
  expect((await appearances.read(reader)).selections).toEqual({
    avatarFrame: { designId: null, version: 2 },
    commentDecoration: before.selections.commentDecoration,
  });
});

it.each(["revoke", "disable"] as const)(
  "serializes frame selection with admin %s and resolves fallback without losing the decoration",
  async (action) => {
    const reader = await fixture.createAccount(
      "USER",
      await accountFixtureCredentials(),
    );
    const actor = await signInForAccountTest(fixture.database, reader);
    const admin = await fixture.createAccount();
    const frame = await createGrantedDesign(admin, reader, "avatar_frame");
    const decoration = await createGrantedDesign(
      admin,
      reader,
      "comment_decoration",
    );
    await appearances.setSelection(actor, {
      kind: "comment_decoration",
      designId: decoration.design.id,
      expectedVersion: 0,
    });
    const table = action === "revoke" ? "gift_grants" : "gift_designs";
    const countWaiters = async () => {
      const [snapshot] = await fixture.database.$queryRaw<[{ count: number }]>`
        SELECT count(*)::int AS count FROM pg_stat_activity
        WHERE cardinality(pg_blocking_pids(pid)) > 0 AND query LIKE ${`%${table}%`}
      `;
      return snapshot.count;
    };
    const operations: Promise<PromiseSettledResult<unknown>[]>[] = [];
    try {
      await fixture.database.$transaction(async (transaction) => {
        if (action === "revoke") {
          await transaction.$queryRaw`SELECT id FROM gift_grants WHERE id = ${frame.grant.id}::uuid FOR UPDATE`;
        } else {
          await transaction.$queryRaw`SELECT id FROM gift_designs WHERE id = ${frame.design.id}::uuid FOR UPDATE`;
        }
        operations.push(
          Promise.allSettled([
            appearances.setSelection(actor, {
              kind: "avatar_frame",
              designId: frame.design.id,
              expectedVersion: 0,
            }),
          ]),
        );
        await expect.poll(countWaiters).toBe(1);
        operations.push(
          Promise.allSettled([
            action === "revoke"
              ? fixture.grants.revoke(admin, { grantId: frame.grant.id })
              : fixture.gifts.changeLifecycle(admin, frame.design.id, {
                  expectedVersion: frame.design.version,
                  targetStatus: "disabled",
                }),
          ]),
        );
        await expect.poll(countWaiters).toBe(2);
      });
    } finally {
      await Promise.all(operations);
    }
    const [selection, invalidation] = await Promise.all(operations);
    expect(selection).toEqual([
      {
        status: "fulfilled",
        value: { kind: "avatar_frame", designId: frame.design.id, version: 1 },
      },
    ]);
    expect(invalidation?.[0]?.status).toBe("fulfilled");

    const fresh = await signInForAccountTest(fixture.database, reader);
    const expected = {
      avatarFrame: { designId: null, version: 1 },
      commentDecoration: { designId: decoration.design.id, version: 1 },
    };
    expect(
      (await new AppearanceService(fixture.database).read(fresh)).selections,
    ).toEqual(expected);
    const inventory = await appearances.listOwned(fresh, {
      page: 1,
      limit: 10,
    });
    expect(inventory.selections).toEqual(expected);
    const frameEntry = inventory.items.find(({ id }) => id === frame.design.id);
    if (action === "revoke") expect(frameEntry).toBeUndefined();
    else
      expect(frameEntry).toMatchObject({
        availability: "unavailable",
        thumbnail: null,
      });
    expect(
      await fixture.database.accountAppearanceSlot.findUnique({
        where: { userId_kind: { userId: reader, kind: "avatar_frame" } },
      }),
    ).toMatchObject({ giftId: frame.design.id, version: 1 });
  },
);
