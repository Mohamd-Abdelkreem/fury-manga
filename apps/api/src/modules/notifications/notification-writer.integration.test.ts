import { randomUUID } from "node:crypto";

import { expect, it } from "vitest";

import { createGiftMediaFixture } from "../../test-support/gift-media.test-helper.js";
import { writeNotificationOnce } from "./notification-writer.js";

it("keeps the first grant notice and rolls back other grants and their notice together", async () => {
  const fixture = await createGiftMediaFixture();
  try {
    const actor = await fixture.createAccount();
    const recipient = await fixture.createAccount("USER");
    const other = await fixture.createAccount("USER");
    const { design, asset } = await fixture.createDesign(actor);
    const { id } = await fixture.grants.issue(actor, {
      userId: recipient,
      giftId: design.id,
      notificationTitle: "First notice",
    });
    await fixture.database.$transaction((transaction) =>
      writeNotificationOnce(
        transaction,
        recipient,
        {
          type: "gift_grant",
          eventId: id,
          giftId: design.id,
          giftName: design.name,
          giftType: design.type,
          giftMediaAssetId: asset.id,
        },
        {
          title: "Duplicate",
          message: "Must never overwrite the first notice",
        },
      ),
    );
    await expect(
      fixture.database.$transaction(async (transaction) => {
        await fixture.grants.grantDesign(transaction, actor, {
          userId: other,
          giftId: design.id,
        });
        throw new Error("caller rolled back");
      }),
    ).rejects.toThrow("caller rolled back");
    expect(
      await fixture.database.notification.findMany({
        where: { recipientUserId: { in: [recipient, other] } },
      }),
    ).toEqual([
      expect.objectContaining({
        title: "First notice",
        eventId: id,
        destinationId: design.id,
        giftName: design.name,
        giftMediaAssetId: asset.id,
      }),
    ]);
    expect(
      await fixture.database.giftGrant.count({ where: { userId: other } }),
    ).toBe(0);
  } finally {
    await fixture.close();
  }
});

it("stores chapter notifications by publication identity without gift snapshot fields", async () => {
  const fixture = await createGiftMediaFixture();
  try {
    const recipient = await fixture.createAccount("USER");
    const chapterId = randomUUID();
    const eventId = randomUUID();
    await fixture.database.$transaction((transaction) =>
      writeNotificationOnce(
        transaction,
        recipient,
        { type: "chapter_publication", chapterId, eventId },
        { title: "New chapter", message: "The next chapter is available." },
      ),
    );
    expect(
      await fixture.database.notification.findFirst({
        where: { recipientUserId: recipient },
      }),
    ).toMatchObject({
      eventId,
      destinationId: chapterId,
      sourceType: "chapter_publication",
      giftName: null,
      giftType: null,
      giftMediaAssetId: null,
    });
  } finally {
    await fixture.close();
  }
});
