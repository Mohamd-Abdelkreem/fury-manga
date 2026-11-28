import { expect, it } from "vitest";

import { createGiftMediaFixture } from "../../test-support/gift-media.test-helper.js";

it("disables issuance, reactivates a disabled gift and retains grants after a terminal archive", async () => {
  const fixture = await createGiftMediaFixture();
  try {
    const admin = await fixture.createAccount();
    const first = await fixture.createAccount("USER");
    const second = await fixture.createAccount("USER");
    const { design } = await fixture.createDesign(admin);
    const firstGrant = await fixture.grants.issue(admin, {
      giftId: design.id,
      userId: first,
    });
    const disabled = await fixture.gifts.changeLifecycle(admin, design.id, {
      expectedVersion: design.version,
      targetStatus: "disabled",
    });
    expect(disabled).toMatchObject({ status: "disabled", recipientCount: 1 });
    await expect(
      fixture.grants.issue(admin, { giftId: design.id, userId: second }),
    ).rejects.toMatchObject({ code: "GIFT_INELIGIBLE" });
    await expect(
      fixture.gifts.changeLifecycle(admin, design.id, {
        expectedVersion: 0,
        targetStatus: "active",
      }),
    ).rejects.toMatchObject({ code: "VERSION_CONFLICT" });
    const reactivated = await fixture.gifts.changeLifecycle(admin, design.id, {
      expectedVersion: disabled.version,
      targetStatus: "active",
    });
    const secondGrant = await fixture.grants.issue(admin, {
      giftId: design.id,
      userId: second,
    });
    await fixture.grants.revoke(admin, { grantId: secondGrant.id });
    const archived = await fixture.gifts.changeLifecycle(admin, design.id, {
      expectedVersion: reactivated.version,
      targetStatus: "archived",
    });
    expect(archived).toMatchObject({ status: "archived", recipientCount: 1 });
    await expect(
      fixture.gifts.changeLifecycle(admin, design.id, {
        expectedVersion: archived.version,
        targetStatus: "active",
      }),
    ).rejects.toMatchObject({ code: "GIFT_TRANSITION_INVALID" });
    await expect(
      fixture.grants.issue(admin, { giftId: design.id, userId: second }),
    ).rejects.toMatchObject({ code: "GIFT_INELIGIBLE" });
    expect(
      await fixture.database.giftGrant.findUnique({
        where: { id: firstGrant.id },
      }),
    ).toMatchObject({ revokedAt: null });
    expect(
      (
        await fixture.grants.history(admin, {
          page: 1,
          limit: 2,
          giftId: design.id,
        })
      ).items,
    ).toHaveLength(2);
  } finally {
    await fixture.close();
  }
});

it("lists designs with active recipient counts, search/status filters and a deterministic second page", async () => {
  const fixture = await createGiftMediaFixture();
  try {
    const admin = await fixture.createAccount();
    const active = await fixture.createAccount("USER");
    const revoked = await fixture.createAccount("USER");
    const { design: frame } = await fixture.createDesign(admin);
    const { design: decoration } = await fixture.createDesign(
      admin,
      "comment_decoration",
    );
    await fixture.grants.issue(admin, { giftId: frame.id, userId: active });
    const grant = await fixture.grants.issue(admin, {
      giftId: frame.id,
      userId: revoked,
    });
    await fixture.grants.revoke(admin, { grantId: grant.id });
    const filters = { search: "MEASURED", status: "active", limit: 1 } as const;
    const first = await fixture.gifts.list(admin, { ...filters, page: 1 });
    const second = await fixture.gifts.list(admin, { ...filters, page: 2 });
    expect(first.items[0]?.id).not.toBe(second.items[0]?.id);
    expect([...first.items, ...second.items]).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: frame.id,
          recipientCount: 1,
          thumbnail: {
            path: `/admin/gifts/designs/${frame.id}/rendition`,
            version: frame.version,
          },
        }),
        expect.objectContaining({ id: decoration.id, recipientCount: 0 }),
      ]),
    );
    expect(
      (
        await fixture.gifts.list(admin, {
          page: 1,
          limit: 10,
          type: "avatar_frame",
          search: "No such design",
        })
      ).items,
    ).toEqual([]);
  } finally {
    await fixture.close();
  }
});
