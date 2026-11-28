import { randomUUID } from "node:crypto";

import { expect, it } from "vitest";

import { createGiftMediaFixture } from "../../test-support/gift-media.test-helper.js";
import { BulkGrantService } from "./bulk-grant.service.js";

it("previews only active verified non-admin non-owners and leaves the account and grant records untouched", async () => {
  const fixture = await createGiftMediaFixture();
  try {
    await fixture.database.$executeRaw`TRUNCATE users CASCADE`;
    const actor = await fixture.createAccount();
    const otherAdmin = await fixture.createAccount();
    const eligible = await fixture.createAccount("USER");
    const owner = await fixture.createAccount("USER");
    await fixture.createAccount("USER", { status: "SUSPENDED" });
    await fixture.createAccount("USER", {
      status: "PENDING_VERIFICATION",
      emailVerifiedAt: null,
    });
    const { design } = await fixture.createDesign(actor);
    await fixture.grants.issue(actor, { userId: owner, giftId: design.id });
    const bulk = new BulkGrantService(fixture.database, fixture.grants, {
      secret: "test-only-eligibility",
      createIdentifier: randomUUID,
      batchSize: 1,
    });
    const preview = await bulk.preview(actor, design.id);
    expect(preview).toMatchObject({
      totalUsers: 6,
      excludedCount: 4,
      alreadyOwnedCount: 1,
      eligibleCount: 1,
      sampleUserIds: [eligible],
    });
    await expect(
      bulk.confirm(otherAdmin, {
        giftId: design.id,
        confirmation: preview.confirmation,
      }),
    ).rejects.toMatchObject({ code: "GIFT_CONFIRMATION_INVALID" });
    expect(await fixture.database.giftGrant.count()).toBe(1);
    expect(await fixture.database.notification.count()).toBe(1);
    expect(await fixture.database.giftBulkOperation.count()).toBe(0);
    expect(await fixture.database.giftBulkTarget.count()).toBe(0);
  } finally {
    await fixture.close();
  }
});
