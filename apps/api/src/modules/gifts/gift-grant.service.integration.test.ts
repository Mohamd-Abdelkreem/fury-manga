import { createDatabaseClient } from "@fury/database";
import { expect, it } from "vitest";

import { createGiftMediaFixture } from "../../test-support/gift-media.test-helper.js";
import { GiftGrantService } from "./gift-grant.service.js";

it("coalesces independent competing connections and leaves no writes for ineligible recipients", async () => {
  const fixture = await createGiftMediaFixture();
  const second = createDatabaseClient(fixture.databaseUrl);
  try {
    const actor = await fixture.createAccount();
    const recipient = await fixture.createAccount("USER");
    const suspended = await fixture.createAccount("USER", {
      status: "SUSPENDED",
    });
    const { design } = await fixture.createDesign(actor);
    const command = {
      userId: recipient,
      giftId: design.id,
      reason: "Contribution",
    };
    const other = new GiftGrantService(second, () => new Date());
    const [first, concurrent] = await Promise.all([
      fixture.grants.issue(actor, command),
      other.issue(actor, command),
    ]);
    expect(first).toEqual(concurrent);
    expect(first).toMatchObject({
      userId: recipient,
      grantedByUserId: actor,
      reason: "Contribution",
      revokedAt: null,
    });
    await expect(
      fixture.grants.issue(actor, { ...command, userId: suspended }),
    ).rejects.toMatchObject({ code: "GIFT_INELIGIBLE" });
    await expect(
      fixture.grants.issue(actor, { ...command, userId: actor }),
    ).rejects.toMatchObject({ code: "GIFT_INELIGIBLE" });
    expect(
      await second.giftGrant.findMany({ where: { giftId: design.id } }),
    ).toEqual([
      expect.objectContaining({
        id: first.id,
        userId: recipient,
        grantedByUserId: actor,
      }),
    ]);
    expect(
      await second.notification.findMany({
        where: { destinationId: design.id },
      }),
    ).toEqual([
      expect.objectContaining({
        eventId: first.id,
        recipientUserId: recipient,
      }),
    ]);
  } finally {
    await second.$disconnect();
    await fixture.close();
  }
});

it("closes one grant period once, retains its notice and creates a distinct intentional regrant", async () => {
  const fixture = await createGiftMediaFixture();
  try {
    const actor = await fixture.createAccount();
    const reader = await fixture.createAccount("USER");
    const { design } = await fixture.createDesign(actor);
    const command = { userId: reader, giftId: design.id };
    const first = await fixture.grants.issue(actor, command);
    const closed = await fixture.grants.revoke(actor, {
      grantId: first.id,
      reason: "First closure",
    });
    const retry = await fixture.grants.revoke(actor, {
      grantId: first.id,
      reason: "Retry cannot overwrite",
    });
    expect(retry).toEqual(closed);
    expect(closed).toMatchObject({
      revokedByUserId: actor,
      revocationReason: "First closure",
      revokedAt: "2026-11-27T12:00:00.000Z",
    });
    const regranted = await fixture.grants.issue(actor, command);
    expect(regranted.id).not.toBe(first.id);
    const notices = await fixture.database.notification.findMany({
      where: { recipientUserId: reader },
    });
    expect(notices.map(({ eventId }) => eventId).sort()).toEqual(
      [first.id, regranted.id].sort(),
    );
    const filters = { giftId: design.id, userId: reader, limit: 1 };
    const page1 = await fixture.grants.history(actor, { ...filters, page: 1 });
    const page2 = await fixture.grants.history(actor, { ...filters, page: 2 });
    expect([page1.items[0]?.id, page2.items[0]?.id]).toEqual(
      [first.id, regranted.id].sort().reverse(),
    );
    expect((await fixture.gifts.get(actor, design.id)).recipientCount).toBe(1);
    await expect(
      fixture.grants.history(reader, { page: 1, limit: 1 }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  } finally {
    await fixture.close();
  }
});
