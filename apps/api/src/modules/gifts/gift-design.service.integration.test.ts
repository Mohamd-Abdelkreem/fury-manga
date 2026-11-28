import { randomUUID } from "node:crypto";

import { createDatabaseClient } from "@fury/database";
import sharp from "sharp";
import { expect, it } from "vitest";

import { AppearanceRenditions } from "../../infrastructure/media/appearance-rendition.js";
import { ImageProcessor } from "../../infrastructure/media/image-processor.js";
import { GiftService } from "./gift.service.js";
import { createGiftMediaFixture } from "../../test-support/gift-media.test-helper.js";

it("recovers the same stored design after a lost create response and rejects a changed command or mismatched asset", async () => {
  const fixture = await createGiftMediaFixture();
  const second = createDatabaseClient(fixture.databaseUrl);
  try {
    const actor = await fixture.createAccount();
    const { input, asset } = await fixture.createDesign(actor);
    const replay = await fixture.gifts.create(actor, input);
    const saved = await second.giftDesign.findMany({
      where: { createActorId: actor },
    });
    expect(saved).toEqual([
      expect.objectContaining({
        id: replay.id,
        version: 0,
        mediaAssetId: asset.id,
      }),
    ]);
    await expect(
      fixture.gifts.create(actor, { ...input, name: "Different command" }),
    ).rejects.toMatchObject({ code: "GIFT_COMMAND_CONFLICT" });
    await expect(
      fixture.gifts.create(actor, {
        ...input,
        commandId: randomUUID(),
        type: "comment_decoration",
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(
      await second.giftDesign.count({ where: { createActorId: actor } }),
    ).toBe(1);
    expect(await fixture.gifts.get(actor, replay.id)).toEqual(replay);
    const reader = await fixture.createAccount("USER");
    await expect(fixture.gifts.get(reader, replay.id)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(fixture.gifts.get(actor, randomUUID())).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  } finally {
    await second.$disconnect();
    await fixture.close();
  }
});

it("commits only one competing edit, preserves the grant and retains the winning artwork after rejected replacements", async () => {
  const fixture = await createGiftMediaFixture();
  const second = createDatabaseClient(fixture.databaseUrl);
  try {
    const actor = await fixture.createAccount();
    const reader = await fixture.createAccount("USER");
    const { design, input, asset } = await fixture.createDesign(actor);
    const { commandId: _commandId, status: _status, ...metadata } = input;
    const grant = await fixture.grants.issue(actor, {
      giftId: design.id,
      userId: reader,
    });
    const replacement = await fixture.upload(actor, "avatar_frame", 240);
    const independentDesigns = new GiftService(
      second,
      fixture.media,
      new AppearanceRenditions(second, fixture.storage, new ImageProcessor()),
    );
    const competing = await Promise.allSettled([
      fixture.gifts.edit(actor, design.id, {
        ...metadata,
        mediaAssetId: replacement.id,
        expectedVersion: 0,
      }),
      independentDesigns.edit(actor, design.id, {
        ...metadata,
        name: "Another name",
        expectedVersion: 0,
      }),
    ]);
    expect(
      competing.filter(({ status }) => status === "fulfilled"),
    ).toHaveLength(1);
    const failure = competing.find((edit) => edit.status === "rejected");
    expect(failure?.reason).toMatchObject({ code: "VERSION_CONFLICT" });
    const saved = await second.giftDesign.findUniqueOrThrow({
      where: { id: design.id },
    });
    expect(saved.version).toBe(1);
    expect(
      await second.giftGrant.findUnique({ where: { id: grant.id } }),
    ).toMatchObject({ giftId: design.id, revokedAt: null });
    const wrongAsset = await fixture.upload(actor, "comment_decoration");
    await expect(
      fixture.gifts.edit(actor, design.id, {
        ...metadata,
        expectedVersion: 1,
        mediaAssetId: wrongAsset.id,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(
      await second.giftDesign.findUnique({ where: { id: design.id } }),
    ).toEqual(saved);
    const image = await fixture.gifts.readRendition(actor, design.id, {
      version: "1",
      purpose: "thumbnail",
      density: "1",
    });
    expect(await sharp(image.bytes).metadata()).toMatchObject({
      width: 72,
      height: 72,
    });
    expect(
      await fixture.database.notification.findFirst({
        where: { eventId: grant.id },
      }),
    ).toMatchObject({ giftMediaAssetId: asset.id, giftName: design.name });
    await expect(
      fixture.media.removeAdminAsset(actor, asset.id),
    ).rejects.toMatchObject({ code: "MEDIA_IN_USE" });
  } finally {
    await second.$disconnect();
    await fixture.close();
  }
});
