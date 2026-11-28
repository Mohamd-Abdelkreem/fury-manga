import { randomUUID } from "node:crypto";

import {
  accountAvatarSchema,
  setAccountAvatarInputSchema,
} from "@fury/contracts";
import { afterEach, beforeEach, expect, it } from "vitest";

import {
  accountFixtureCredentials,
  signInForAccountTest,
} from "../../test-support/account-session.test-helper.js";
import { createGiftMediaFixture } from "../../test-support/gift-media.test-helper.js";
import { AccountAvatarService } from "./account-avatar.service.js";

let fixture: Awaited<ReturnType<typeof createGiftMediaFixture>>;
let avatars: AccountAvatarService;
beforeEach(async () => {
  fixture = await createGiftMediaFixture();
  avatars = new AccountAvatarService(fixture.database);
});
afterEach(async () => fixture.close());

it("reads a default and binds only the authenticated account's accepted avatar", async () => {
  const credentials = await accountFixtureCredentials();
  const owner = await fixture.createAccount("USER", credentials);
  const other = await fixture.createAccount("USER", credentials);
  const admin = await fixture.createAccount();
  const signedOwner = await signInForAccountTest(fixture.database, owner);
  const signedOther = await signInForAccountTest(fixture.database, other);
  const owned = await fixture.upload(signedOwner, "user_avatar");
  const otherAvatar = await fixture.upload(signedOther, "user_avatar");
  const frame = await fixture.upload(admin, "avatar_frame");
  const nonexistent = randomUUID();
  const attemptId = randomUUID();
  await expect(
    fixture.media.upload({
      actorUserId: signedOther,
      mediaClass: "user_avatar",
      attemptId,
      source: Buffer.from("invalid png"),
      sourceName: "invalid.png",
      declaredType: "image/png",
    }),
  ).rejects.toMatchObject({ code: "MEDIA_INVALID_FILE" });
  const rejected = await fixture.database.uploadAttempt.findUniqueOrThrow({
    where: { actorUserId_id: { actorUserId: signedOther, id: attemptId } },
  });
  expect(rejected.state).toBe("REJECTED");
  if (rejected.assetId === null)
    throw new Error("Expected a rejected avatar asset.");

  expect(accountAvatarSchema.parse(await avatars.read(signedOwner))).toEqual({
    assetId: null,
    version: 0,
  });
  await expect(
    fixture.database.accountAvatarBinding.create({
      data: { userId: owner, assetId: nonexistent },
    }),
  ).rejects.toMatchObject({ code: "P2003" });
  await expect(
    avatars.set(signedOwner, { assetId: owned.id, expectedVersion: 0 }),
  ).resolves.toEqual({ assetId: owned.id, version: 1 });
  await avatars.set(signedOther, {
    assetId: otherAvatar.id,
    expectedVersion: 0,
  });

  for (const assetId of [owned.id, frame.id, rejected.assetId, nonexistent]) {
    await expect(
      avatars.set(signedOther, { assetId, expectedVersion: 1 }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  }
  const readback = new AccountAvatarService(fixture.database);
  const freshOther = await signInForAccountTest(fixture.database, other);
  expect(await readback.read(freshOther)).toEqual({
    assetId: otherAvatar.id,
    version: 1,
  });
  expect(
    await readback.read(await signInForAccountTest(fixture.database, owner)),
  ).toEqual({ assetId: owned.id, version: 1 });
  expect(await fixture.media.read(freshOther, otherAvatar.id)).toEqual(
    await fixture.storage.readPublishedIfPresent(otherAvatar.id),
  );
});

it("commits one replace or clear at the same version and releases the old asset for normal cleanup", async () => {
  const owner = await fixture.createAccount(
    "USER",
    await accountFixtureCredentials(),
  );
  const actor = await signInForAccountTest(fixture.database, owner);
  const current = await fixture.upload(actor, "user_avatar");
  const replacement = await fixture.upload(actor, "user_avatar");
  await avatars.set(actor, { assetId: current.id, expectedVersion: 0 });

  const operations = await Promise.allSettled([
    avatars.set(actor, { assetId: replacement.id, expectedVersion: 1 }),
    avatars.set(
      actor,
      setAccountAvatarInputSchema.parse({ assetId: null, expectedVersion: 1 }),
    ),
  ]);
  const wins = operations.filter(
    (operation) => operation.status === "fulfilled",
  );
  expect(wins).toHaveLength(1);
  const conflict = operations.find(
    (operation) => operation.status === "rejected",
  );
  expect(conflict?.reason).toMatchObject({ code: "VERSION_CONFLICT" });
  const freshActor = await signInForAccountTest(fixture.database, owner);
  const confirmed = accountAvatarSchema.parse(await avatars.read(freshActor));
  expect(confirmed.version).toBe(2);
  expect(wins[0]).toEqual({ status: "fulfilled", value: confirmed });
  expect(
    await fixture.database.accountAvatarBinding.findUnique({
      where: { userId: owner },
    }),
  ).toMatchObject(confirmed);
  if (confirmed.assetId !== null) {
    await expect(
      fixture.media.removeOwnAvatar(actor, confirmed.assetId),
    ).rejects.toMatchObject({ code: "MEDIA_IN_USE" });
    await expect(
      fixture.media.read(freshActor, confirmed.assetId),
    ).resolves.toBeInstanceOf(Buffer);
  }
  await expect(
    fixture.media.removeOwnAvatar(actor, current.id),
  ).resolves.toEqual({ id: current.id, status: "removed" });
  expect(await fixture.storage.readPublishedIfPresent(current.id)).toBeNull();
  expect(await avatars.read(freshActor)).toEqual(confirmed);
});

it("keeps a bound avatar readable through removal and interrupted-cleanup reconciliation", async () => {
  const actor = await fixture.createAccount("USER");
  const avatar = await fixture.upload(actor, "user_avatar");
  const bytes = await fixture.media.read(actor, avatar.id);
  await avatars.set(actor, { assetId: avatar.id, expectedVersion: 0 });
  await expect(
    fixture.media.removeOwnAvatar(actor, avatar.id),
  ).rejects.toMatchObject({
    code: "MEDIA_IN_USE",
  });
  // Reproduce an interrupted removal claimed by the older media lifecycle.
  await fixture.database.mediaAsset.update({
    where: { id: avatar.id },
    data: { status: "REMOVING" },
  });
  await fixture.media.reconcile(1_000);
  expect(await avatars.read(actor)).toEqual({ assetId: avatar.id, version: 1 });
  expect(await fixture.media.read(actor, avatar.id)).toEqual(bytes);
});

it("cannot bind a candidate removed by a competing command or mutate an ineligible account", async () => {
  const actor = await fixture.createAccount(
    "USER",
    await accountFixtureCredentials(),
  );
  const signedActor = await signInForAccountTest(fixture.database, actor);
  const asset = await fixture.upload(actor, "user_avatar");
  const [binding, removal] = await Promise.allSettled([
    avatars.set(signedActor, { assetId: asset.id, expectedVersion: 0 }),
    fixture.media.removeOwnAvatar(signedActor, asset.id),
  ]);
  const confirmed = await avatars.read(
    await signInForAccountTest(fixture.database, actor),
  );
  if (confirmed.assetId === null) {
    expect(confirmed.version).toBe(0);
    expect(binding.status === "rejected" && binding.reason).toMatchObject({
      code: "NOT_FOUND",
    });
    expect(removal).toEqual({
      status: "fulfilled",
      value: { id: asset.id, status: "removed" },
    });
    expect(await fixture.storage.readPublishedIfPresent(asset.id)).toBeNull();
  } else {
    expect(binding).toEqual({
      status: "fulfilled",
      value: { assetId: asset.id, version: 1 },
    });
    expect(removal.status === "rejected" && removal.reason).toMatchObject({
      code: "MEDIA_IN_USE",
    });
    expect(await fixture.media.read(signedActor, asset.id)).toBeInstanceOf(
      Buffer,
    );
  }
  await fixture.database.user.update({
    where: { id: actor },
    data: { status: "SUSPENDED" },
  });
  await expect(
    avatars.set(signedActor, {
      assetId: null,
      expectedVersion: confirmed.version,
    }),
  ).rejects.toMatchObject({ code: "FORBIDDEN" });
  expect(
    await fixture.database.accountAvatarBinding.findUnique({
      where: { userId: actor },
    }),
  ).toEqual(
    confirmed.assetId === null ? null : { userId: actor, ...confirmed },
  );
});
