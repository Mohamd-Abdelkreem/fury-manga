import { createHash } from "node:crypto";

import { createDatabaseClient } from "@fury/database";
import { editGiftDesignInputSchema } from "@fury/contracts";
import sharp from "sharp";
import { afterEach, beforeEach, expect, it } from "vitest";

import { createGiftMediaFixture } from "../../test-support/gift-media.test-helper.js";

let fixture: Awaited<ReturnType<typeof createGiftMediaFixture>>;
beforeEach(async () => {
  fixture = await createGiftMediaFixture();
});
afterEach(async () => fixture.close());

it("binds both uploaded gift classes through the transaction and reads the accepted bytes", async () => {
  const admin = await fixture.createAccount();
  const uploader = await fixture.createAccount();
  for (const [type, size] of [
    ["avatar_frame", 192],
    ["comment_decoration", 96],
  ] as const) {
    const asset = await fixture.upload(uploader, type, size);
    const design = await fixture.bindDesign(admin, asset.id, type);
    expect(design).toMatchObject({
      type,
      mediaAssetId: asset.id,
      status: "active",
      version: 0,
    });
    const row = await fixture.database.mediaAsset.findUniqueOrThrow({
      where: { id: asset.id },
    });
    expect(row).toMatchObject({
      ownerUserId: null,
      uploadedByUserId: uploader,
      status: "AVAILABLE",
    });
    const bytes = await fixture.media.readAdmin(admin, asset.id);
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(row.sha256);
    expect(await sharp(bytes).metadata()).toMatchObject({
      width: size,
      height: size,
      hasAlpha: true,
    });
  }
  await expect(
    fixture.upload(uploader, "avatar_frame", 96),
  ).rejects.toMatchObject({ code: "MEDIA_LIMIT_EXCEEDED" });
});

it("rejects swapped, removed and user-owned assets while the existing design stays readable", async () => {
  const admin = await fixture.createAccount();
  const owner = await fixture.createAccount("USER");
  const frame = await fixture.upload(admin, "avatar_frame");
  const swapped = await fixture.upload(admin, "comment_decoration");
  const removed = await fixture.upload(admin, "avatar_frame");
  const userAvatar = await fixture.upload(owner, "user_avatar");
  await fixture.media.removeAdminAsset(admin, removed.id);
  const design = await fixture.bindDesign(admin, frame.id, "avatar_frame");
  const originalBytes = await fixture.media.readAdmin(admin, frame.id);

  for (const candidate of [swapped, removed, userAvatar]) {
    await expect(
      fixture.bindDesign(admin, candidate.id, "avatar_frame"),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  }

  expect(
    await fixture.database.giftDesign.findMany({
      where: {
        mediaAssetId: { in: [frame.id, swapped.id, removed.id, userAvatar.id] },
      },
    }),
  ).toEqual([design]);
  expect(await fixture.media.readAdmin(admin, frame.id)).toEqual(originalBytes);
  expect(await fixture.storage.readPublishedIfPresent(removed.id)).toBeNull();
  expect(await fixture.media.read(owner, userAvatar.id)).toEqual(
    await fixture.storage.read(userAvatar.id),
  );
});

it("rejects binding by an ordinary reader or an admin whose account was suspended after upload", async () => {
  const admin = await fixture.createAccount();
  const reader = await fixture.createAccount("USER");
  const asset = await fixture.upload(admin, "avatar_frame");
  await expect(
    fixture.bindDesign(reader, asset.id, "avatar_frame"),
  ).rejects.toMatchObject({ code: "FORBIDDEN" });
  await fixture.database.user.update({
    where: { id: admin },
    data: { status: "SUSPENDED" },
  });
  await expect(
    fixture.bindDesign(admin, asset.id, "avatar_frame"),
  ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  expect(
    await fixture.database.giftDesign.count({
      where: { mediaAssetId: asset.id },
    }),
  ).toBe(0);
  expect(await fixture.storage.readPublishedIfPresent(asset.id)).not.toBeNull();
});

it("reloads an edited decoration for an existing recipient whose grant has no expiry", async () => {
  const admin = await fixture.createAccount();
  const recipient = await fixture.createAccount("USER");
  const original = await fixture.upload(admin, "comment_decoration");
  const replacement = await fixture.upload(admin, "comment_decoration");
  const design = await fixture.bindDesign(
    admin,
    original.id,
    "comment_decoration",
  );
  const grant = await fixture.database.giftGrant.create({
    data: {
      giftId: design.id,
      userId: recipient,
      grantedByUserId: admin,
      reason: "Retained gift",
      grantedAt: new Date("2001-01-01T00:00:00Z"),
    },
  });

  const edit = editGiftDesignInputSchema.parse({
    expectedVersion: design.version,
    type: design.type,
    mediaAssetId: replacement.id,
    name: "Edited decoration",
    description: "Edited description",
    tone: "midnight",
  });
  await fixture.database.$transaction(async (transaction) => {
    const mediaAssetId = await fixture.gifts.bindAcceptedMedia(
      transaction,
      admin,
      edit,
    );
    await transaction.giftDesign.update({
      where: { id: design.id, version: edit.expectedVersion },
      data: {
        mediaAssetId,
        name: edit.name,
        description: edit.description,
        tone: edit.tone ?? null,
        version: { increment: 1 },
      },
    });
  });

  const reloaded = createDatabaseClient(fixture.databaseUrl);
  try {
    const grants = await reloaded.giftGrant.findMany({
      where: { userId: recipient, revokedAt: null },
      include: { gift: true },
    });
    const { updatedAt: originalUpdateTime, ...originalGift } = design;
    expect(grants[0]?.gift.updatedAt.getTime()).toBeGreaterThanOrEqual(
      originalUpdateTime.getTime(),
    );
    expect(grants).toMatchObject([
      {
        ...grant,
        gift: {
          ...originalGift,
          name: edit.name,
          description: edit.description,
          tone: "midnight",
          mediaAssetId: replacement.id,
          version: 1,
        },
      },
    ]);
    const bytes = await fixture.media.readAdmin(admin, replacement.id);
    expect(await sharp(bytes).metadata()).toMatchObject({ hasAlpha: true });
  } finally {
    await reloaded.$disconnect();
  }
});
