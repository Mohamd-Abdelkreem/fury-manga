import { EventEmitter, once } from "node:events";

import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { createGiftMediaFixture } from "../../test-support/gift-media.test-helper.js";

let fixture: Awaited<ReturnType<typeof createGiftMediaFixture>>;
beforeEach(async () => {
  fixture = await createGiftMediaFixture();
});
afterEach(async () => fixture.close());

it("retains active and archived design bytes through removal and reconciliation and removes unbound bytes", async () => {
  const admin = await fixture.createAccount();
  const recipient = await fixture.createAccount("USER");
  const activeAsset = await fixture.upload(admin, "avatar_frame");
  const historicalAsset = await fixture.upload(admin, "comment_decoration");
  const orphan = await fixture.upload(admin, "avatar_frame");
  const active = await fixture.bindDesign(
    admin,
    activeAsset.id,
    "avatar_frame",
  );
  const archived = await fixture.bindDesign(
    admin,
    historicalAsset.id,
    "comment_decoration",
    "archived",
  );
  const history = await fixture.database.giftGrant.create({
    data: {
      giftId: archived.id,
      userId: recipient,
      grantedByUserId: admin,
      reason: "Historical decoration",
      grantedAt: new Date("2025-01-01T00:00:00Z"),
      revokedAt: new Date("2025-02-01T00:00:00Z"),
      revokedByUserId: admin,
    },
  });
  const activeBytes = await fixture.media.readAdmin(admin, activeAsset.id);
  const archivedBytes = await fixture.media.readAdmin(
    admin,
    historicalAsset.id,
  );
  for (const asset of [activeAsset, historicalAsset]) {
    await expect(
      fixture.media.removeAdminAsset(admin, asset.id),
    ).rejects.toMatchObject({ code: "MEDIA_IN_USE" });
    expect(
      await fixture.database.mediaAsset.findUniqueOrThrow({
        where: { id: asset.id },
      }),
    ).toMatchObject({ status: "AVAILABLE", removedAt: null });
  }

  await fixture.storage.stage(historicalAsset.id, archivedBytes);
  await fixture.storage.remove(historicalAsset.id);
  // Model an interrupted cleanup from before gift references were checked.
  await fixture.database.mediaAsset.updateMany({
    where: { id: { in: [activeAsset.id, historicalAsset.id, orphan.id] } },
    data: { status: "REMOVING" },
  });
  await fixture.media.reconcile(1_000);

  expect(await fixture.media.readAdmin(admin, activeAsset.id)).toEqual(
    activeBytes,
  );
  expect(await fixture.media.readAdmin(admin, historicalAsset.id)).toEqual(
    archivedBytes,
  );
  expect(
    await fixture.database.giftDesign.findUniqueOrThrow({
      where: { id: active.id },
    }),
  ).toEqual(active);
  expect(
    await fixture.database.giftDesign.findUniqueOrThrow({
      where: { id: archived.id },
    }),
  ).toEqual(archived);
  expect(
    await fixture.database.giftGrant.findUniqueOrThrow({
      where: { id: history.id },
    }),
  ).toEqual(history);
  const removed = await fixture.database.mediaAsset.findUniqueOrThrow({
    where: { id: orphan.id },
  });
  expect(removed.status).toBe("REMOVED");
  expect(removed.removedAt).toBeInstanceOf(Date);
  expect(await fixture.storage.readPublishedIfPresent(orphan.id)).toBeNull();

  const disposable = await fixture.upload(admin, "comment_decoration");
  await expect(
    fixture.media.removeAdminAsset(admin, disposable.id),
  ).resolves.toEqual({ id: disposable.id, status: "removed" });
  expect(
    await fixture.storage.readPublishedIfPresent(disposable.id),
  ).toBeNull();
});

it("rechecks design references when a concurrent removal waited for the binding lock", async () => {
  const admin = await fixture.createAccount();
  const asset = await fixture.upload(admin, "avatar_frame");
  const bytes = await fixture.media.readAdmin(admin, asset.id);
  const gate = new EventEmitter();
  const bound = once(gate, "bound");
  const release = once(gate, "release");
  const binding = fixture.database.$transaction(async (transaction) => {
    const mediaAssetId = await fixture.gifts.bindAcceptedMedia(
      transaction,
      admin,
      {
        mediaAssetId: asset.id,
        type: "avatar_frame",
      },
    );
    const design = await transaction.giftDesign.create({
      data: {
        name: "Concurrent binding",
        description: "Save before competing cleanup",
        mediaAssetId,
        type: "avatar_frame",
      },
    });
    gate.emit("bound");
    await release;
    return design;
  });

  const removal = Promise.allSettled([
    Promise.race([bound, binding]).then(() =>
      fixture.media.removeAdminAsset(admin, asset.id),
    ),
  ]);
  try {
    await vi.waitFor(async () => {
      const [activity] = await fixture.database.$queryRaw<
        { waiting: boolean }[]
      >`
        SELECT EXISTS (
          SELECT 1 FROM pg_stat_activity WHERE datname = current_database()
            AND wait_event_type = 'Lock' AND query LIKE '%FROM media_assets WHERE id%FOR UPDATE%'
        ) AS waiting
      `;
      expect(activity?.waiting).toBe(true);
    });
  } finally {
    gate.emit("release");
    // Drain both operations before releasing the fixture, even when the lock check fails.
    await Promise.allSettled([binding, removal]);
  }

  const design = await binding;
  const [outcome] = await removal;
  expect(outcome).toMatchObject({
    status: "rejected",
    reason: { code: "MEDIA_IN_USE" },
  });
  expect(
    await fixture.database.giftDesign.findUniqueOrThrow({
      where: { id: design.id },
    }),
  ).toEqual(design);
  expect(await fixture.media.readAdmin(admin, asset.id)).toEqual(bytes);
});
