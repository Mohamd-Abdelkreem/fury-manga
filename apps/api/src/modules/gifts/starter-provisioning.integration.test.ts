import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { promisify } from "node:util";

import { expect, it } from "vitest";
import { z } from "zod";
import { giftTypeSchema } from "@fury/contracts";

import { createGiftMediaFixture } from "../../test-support/gift-media.test-helper.js";
import { starterArtwork, starterCommandId } from "./starter-artwork.js";
import { StarterGiftService } from "./starter-gift.service.js";
import { GiftGrantService } from "./gift-grant.service.js";

const ownerEmail = "mohamedabdelkreem770@gmail.com";
const readArtwork = (filename: string) =>
  readFile(
    new URL(
      `../../../../../docs/design/appearance-assets/${filename}`,
      import.meta.url,
    ),
  );
const starterReport = z.object({
  ownerId: z.uuid(),
  inventory: z
    .array(
      z.object({
        key: z.string(),
        type: giftTypeSchema,
        grantId: z.uuid(),
        revokedAt: z.iso.datetime().nullable(),
        thumbnailBytes: z.number().int().positive(),
      }),
    )
    .length(8),
});

it("imports, provisions and verifies eight starter keys through the operator entry point", async () => {
  const fixture = await createGiftMediaFixture();
  try {
    const owner = await fixture.createAccount("ADMIN", { email: ownerEmail });
    const other = await fixture.createAccount();
    const execute = promisify(execFile);
    const starter = (operation: string, id = owner) =>
      execute(
        process.execPath,
        [
          "--conditions=development",
          "--import",
          "tsx",
          "src/gifts-starter.ts",
          operation,
          id,
        ],
        {
          env: {
            ...process.env,
            DATABASE_URL: fixture.databaseUrl,
            MEDIA_STORAGE_ROOT: fixture.root,
          },
        },
      );
    await starter("import");
    await starter("import");
    await expect(starter("provision", other)).rejects.toMatchObject({
      code: 1,
    });
    expect(await fixture.database.starterGiftReceipt.count()).toBe(0);
    await starter("provision");
    await starter("provision");
    const report = starterReport.parse(
      JSON.parse((await starter("verify")).stdout),
    );
    expect(report.ownerId).toBe(owner);
    expect(
      report.inventory.map(({ key, type }) => `${key}:${type}`).sort(),
    ).toEqual(starterArtwork.map(({ key, type }) => `${key}:${type}`).sort());
    expect(report.inventory.every(({ revokedAt }) => revokedAt === null)).toBe(
      true,
    );
    expect(
      await fixture.database.giftGrant.count({ where: { userId: other } }),
    ).toBe(0);
    const grant = await fixture.database.giftGrant.findFirstOrThrow({
      where: { userId: owner },
    });
    await new GiftGrantService(fixture.database, () => new Date()).revoke(
      other,
      { grantId: grant.id },
    );
    await starter("provision");
    expect(
      await fixture.database.giftGrant.count({ where: { userId: owner } }),
    ).toBe(8);
    const after = starterReport.parse(
      JSON.parse((await starter("verify")).stdout),
    );
    expect(
      after.inventory
        .filter(({ revokedAt }) => revokedAt !== null)
        .map(({ grantId }) => grantId),
    ).toEqual([grant.id]);
  } finally {
    await fixture.close();
  }
});

it("resumes after three designs and reuses an interrupted candidate, then provisions only the named admin once", async () => {
  const fixture = await createGiftMediaFixture();
  try {
    const owner = await fixture.createAccount("ADMIN", { email: ownerEmail });
    const secondAdmin = await fixture.createAccount();
    const reader = await fixture.createAccount("USER");
    const starter = new StarterGiftService(
      fixture.database,
      fixture.media,
      fixture.gifts,
      fixture.grants,
    );
    await expect(starter.provisionOwner()).rejects.toMatchObject({
      code: "GIFT_INELIGIBLE",
    });
    let readCount = 0;
    await expect(
      starter.importInventory(owner, (filename) => {
        if (++readCount === 4)
          throw new Error("simulated interruption after three");
        return readArtwork(filename);
      }),
    ).rejects.toThrow("simulated interruption after three");
    expect(
      await fixture.database.giftDesign.count({
        where: { createActorId: owner },
      }),
    ).toBe(3);
    const next = starterArtwork[3];
    if (!next) throw new Error("Expected the fourth starter design.");
    const pending = await fixture.media.reserveAdminUpload(
      owner,
      starterCommandId(next.key),
      next.type,
    );
    expect(pending.created).toBe(true);

    await starter.importInventory(owner, readArtwork);
    await starter.importInventory(owner, () => {
      throw new Error("all keys must already exist");
    });
    const inventory = await fixture.database.giftDesign.findMany({
      where: { createActorId: owner },
      include: { mediaAsset: true },
      orderBy: { starterKey: "asc" },
    });
    expect(inventory.map(({ starterKey }) => starterKey)).toEqual(
      starterArtwork.map(({ key }) => key).sort(),
    );
    expect(
      inventory.filter(({ type }) => type === "avatar_frame"),
    ).toHaveLength(4);
    expect(
      inventory.filter(({ type }) => type === "comment_decoration"),
    ).toHaveLength(4);
    expect(
      await fixture.database.uploadAttempt.count({
        where: { actorUserId: owner },
      }),
    ).toBe(8);
    expect(
      await fixture.database.mediaAsset.count({
        where: { uploadedByUserId: owner },
      }),
    ).toBe(8);
    expect(
      inventory.find(({ starterKey }) => starterKey === next.key)?.mediaAsset
        .id,
    ).toBe(pending.assetId);
    for (const design of inventory) {
      expect(design.mediaAsset.status).toBe("AVAILABLE");
      expect(
        (await fixture.media.readAdmin(owner, design.mediaAssetId)).length,
      ).toBe(design.mediaAsset.byteLength);
    }

    await expect(starter.provisionOwner()).resolves.toEqual({
      userId: owner,
      designCount: 8,
    });
    await starter.provisionOwner();
    const grants = await fixture.database.giftGrant.findMany({
      where: { userId: { in: [owner, secondAdmin, reader] } },
    });
    expect(grants).toHaveLength(8);
    expect(
      grants.every(
        (grant) =>
          grant.userId === owner &&
          grant.grantedByUserId === owner &&
          grant.revokedAt === null,
      ),
    ).toBe(true);
    expect(
      await fixture.database.notification.count({
        where: { recipientUserId: owner },
      }),
    ).toBe(8);
    const [firstGrant] = grants;
    if (!firstGrant) throw new Error("Expected a starter grant to revoke.");
    const revoked = await fixture.grants.revoke(secondAdmin, {
      grantId: firstGrant.id,
    });
    await starter.provisionOwner();
    expect(
      await fixture.database.giftGrant.count({ where: { userId: owner } }),
    ).toBe(8);
    expect(
      await fixture.database.giftGrant.count({
        where: { userId: owner, revokedAt: null },
      }),
    ).toBe(7);
    expect(
      await fixture.database.giftGrant.findUnique({
        where: { id: revoked.id },
      }),
    ).toMatchObject({ revokedByUserId: secondAdmin });
    expect(
      await fixture.database.starterGiftReceipt.count({
        where: { userId: owner },
      }),
    ).toBe(8);
    await fixture.database.user.update({
      where: { id: owner },
      data: { email: "renamed-owner@example.test" },
    });
    await expect(starter.provisionOwner()).rejects.toMatchObject({
      code: "GIFT_INELIGIBLE",
    });
    await fixture.database.user.update({
      where: { id: secondAdmin },
      data: { email: ownerEmail },
    });
    await expect(starter.provisionOwner()).rejects.toMatchObject({
      code: "GIFT_INELIGIBLE",
    });
    expect(
      await fixture.database.giftGrant.count({
        where: { userId: secondAdmin },
      }),
    ).toBe(0);
  } finally {
    await fixture.close();
  }
});

it("does not create a user or issue a grant for an absent, renamed, suspended, unverified or reader target", async () => {
  const fixture = await createGiftMediaFixture();
  try {
    const sample = await fixture.createAccount("ADMIN", {
      email: "different@example.test",
    });
    const starter = new StarterGiftService(
      fixture.database,
      fixture.media,
      fixture.gifts,
      fixture.grants,
    );
    const userCount = await fixture.database.user.count();
    await expect(starter.provisionOwner()).rejects.toMatchObject({
      code: "GIFT_INELIGIBLE",
    });
    expect(await fixture.database.user.count()).toBe(userCount);
    const target = await fixture.createAccount("ADMIN", { email: ownerEmail });
    for (const update of [
      { email: "renamed@example.test" },
      { email: ownerEmail, status: "SUSPENDED" },
      { status: "PENDING_VERIFICATION", emailVerifiedAt: null },
      { role: "USER", status: "ACTIVE", emailVerifiedAt: new Date() },
    ] as const) {
      await fixture.database.user.update({
        where: { id: target },
        data: update,
      });
      await expect(starter.provisionOwner()).rejects.toMatchObject({
        code: "GIFT_INELIGIBLE",
      });
    }
    expect(
      await fixture.database.giftGrant.count({
        where: { userId: { in: [target, sample] } },
      }),
    ).toBe(0);
    expect(await fixture.database.user.count()).toBe(userCount + 1);
  } finally {
    await fixture.close();
  }
});
