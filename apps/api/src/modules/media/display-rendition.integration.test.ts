import { readdir, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";

import sharp from "sharp";
import { createDatabaseClient } from "@fury/database";
import { expect, it } from "vitest";

import {
  appearanceRenditionKey,
  AppearanceRenditions,
} from "../../infrastructure/media/appearance-rendition.js";
import { ImageProcessor } from "../../infrastructure/media/image-processor.js";
import { createGiftMediaFixture } from "../../test-support/gift-media.test-helper.js";
import { GiftService } from "../gifts/gift.service.js";

it("publishes one derived file for simultaneous authorized reads and recovers an interrupted write", async () => {
  const fixture = await createGiftMediaFixture();
  const second = createDatabaseClient(fixture.databaseUrl);
  try {
    const admin = await fixture.createAccount();
    const { design, asset, input } = await fixture.createDesign(admin);
    const anotherProcess = new GiftService(
      second,
      fixture.media,
      new AppearanceRenditions(second, fixture.storage, new ImageProcessor()),
    );
    const request = {
      version: String(design.version),
      purpose: "display",
      density: "1",
    } as const;
    const derivativeNames = async () =>
      (await readdir(fixture.root)).filter((name) =>
        name.startsWith("appearance-"),
      );
    const prepared = await derivativeNames();
    expect(prepared).toHaveLength(2);
    const { sha256 } = await fixture.database.mediaAsset.findUniqueOrThrow({
      where: { id: asset.id },
    });
    if (sha256 === null) throw new Error("Accepted media must have a digest.");
    const key = appearanceRenditionKey(sha256, "display", 104);
    const stagingPath = join(fixture.root, ".staging", `appearance-${key}.bin`);
    await writeFile(stagingPath, "incomplete");
    const [first, concurrent] = await Promise.all([
      fixture.gifts.readRendition(admin, design.id, request),
      anotherProcess.readRendition(admin, design.id, request),
    ]);
    expect(concurrent).toEqual(first);
    expect(await sharp(first.bytes).metadata()).toMatchObject({
      width: 104,
      height: 104,
    });
    const derived = (await derivativeNames()).filter(
      (name) => !prepared.includes(name),
    );
    expect(derived).toEqual([`appearance-${key}.bin`]);
    expect(await readdir(join(fixture.root, ".staging"))).toEqual([]);
    await unlink(join(fixture.root, `appearance-${key}.bin`));
    expect(
      await fixture.gifts.readRendition(admin, design.id, request),
    ).toEqual(first);
    const master = await fixture.storage.read(asset.id);
    await fixture.storage.remove(asset.id);
    await expect(
      fixture.gifts.readRendition(admin, design.id, {
        ...request,
        density: "2",
      }),
    ).rejects.toMatchObject({
      code: "MEDIA_UNAVAILABLE",
    });
    await fixture.storage.stage(asset.id, master);
    await fixture.storage.publish(asset.id);
    expect(await sharp(master).metadata()).toMatchObject({
      width: 192,
      height: 192,
    });

    const replacement = await fixture.upload(admin, "avatar_frame", 240);
    const { commandId: _commandId, status: _status, ...metadata } = input;
    const updated = await fixture.gifts.edit(admin, design.id, {
      ...metadata,
      mediaAssetId: replacement.id,
      expectedVersion: design.version,
    });
    await expect(
      fixture.gifts.readRendition(admin, design.id, request),
    ).rejects.toMatchObject({ code: "VERSION_CONFLICT" });
    await fixture.gifts.readRendition(admin, design.id, {
      ...request,
      version: String(updated.version),
    });
    expect(await derivativeNames()).toHaveLength(6);
    await fixture.database.user.update({
      where: { id: admin },
      data: { status: "SUSPENDED" },
    });
    await expect(
      fixture.gifts.readRendition(admin, design.id, {
        ...request,
        version: String(updated.version),
      }),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  } finally {
    await second.$disconnect();
    await fixture.close();
  }
});
