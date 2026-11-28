import { randomUUID } from "node:crypto";

import { createDatabaseClient } from "@fury/database";
import { expect, it } from "vitest";

import { createGiftMediaFixture } from "../../test-support/gift-media.test-helper.js";
import { BulkGrantService } from "./bulk-grant.service.js";
import { GiftGrantService } from "./gift-grant.service.js";

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((complete, fail) => {
    resolve = complete;
    reject = fail;
  });
  return { promise, resolve, reject };
};

it.each(["confirmation", "closure"] as const)(
  "preserves %s when it reaches the operation lock before waiting on the administrator row",
  async (firstAction) => {
    const fixture = await createGiftMediaFixture();
    const observer = createDatabaseClient(fixture.databaseUrl);
    const release = deferred<undefined>();
    const held = deferred<number>();
    const pending: Promise<unknown>[] = [];
    try {
      const actor = await fixture.createAccount();
      await fixture.createAccount("USER");
      await fixture.createAccount("USER");
      const { design } = await fixture.createDesign(actor);
      const service = new BulkGrantService(fixture.database, fixture.grants, {
        secret: "test-only-bulk-lock",
        createIdentifier: randomUUID,
        batchSize: 1,
      });
      const preview = await service.preview(actor, design.id);
      const holder = observer.$transaction(
        async (tx) => {
          await tx.$queryRaw`SELECT id FROM users WHERE id = ${actor}::uuid FOR UPDATE`;
          const [session] = await tx.$queryRaw<
            [{ pid: number }]
          >`SELECT pg_backend_pid() AS pid`;
          held.resolve(session.pid);
          await release.promise;
        },
        { timeout: 10_000 },
      );
      pending.push(holder);
      void holder.catch(held.reject);
      const blocker = await held.promise;
      const confirm = () =>
        service.confirm(actor, {
          giftId: design.id,
          confirmation: preview.confirmation,
        });
      const first =
        firstAction === "confirmation"
          ? confirm()
          : service.reconcile(actor, preview.operationId);
      pending.push(first);
      void first.catch(() => undefined);
      const waiting = async (mode: "row" | "chain") => {
        const [result] = await observer.$queryRaw<[{ waiting: boolean }]>`
        SELECT EXISTS (
          SELECT 1 FROM pg_stat_activity AS confirm
          WHERE ${blocker}::int = ANY(pg_blocking_pids(confirm.pid))
            AND confirm.query LIKE '%FOR SHARE%'
            AND (${mode} = 'row' OR EXISTS (
              SELECT 1 FROM pg_stat_activity AS receipt
              WHERE confirm.pid = ANY(pg_blocking_pids(receipt.pid))
                AND receipt.query LIKE '%pg_advisory_xact_lock%'
            ))
        ) AS waiting
      `;
        return result.waiting;
      };
      await expect.poll(() => waiting("row")).toBe(true);
      let settled = false;
      const competing =
        firstAction === "confirmation"
          ? service.readProgress(actor, preview.operationId)
          : confirm();
      const second = competing.finally(() => {
        settled = true;
      });
      pending.push(second);
      void second.catch(() => undefined);
      await expect
        .poll(async () => settled || (await waiting("chain")))
        .toBe(true);
      expect(settled).toBe(false);
      release.resolve(undefined);
      if (firstAction === "confirmation") {
        await expect(first).resolves.toMatchObject({
          state: "pending",
          grantedCount: 1,
        });
        await expect(second).resolves.toMatchObject({
          operationId: preview.operationId,
        });
      } else {
        await expect(first).resolves.toEqual({
          operationId: preview.operationId,
          state: "not_started",
        });
        await expect(second).rejects.toMatchObject({
          code: "GIFT_CONFIRMATION_CLOSED",
        });
      }
      const grantCount = firstAction === "confirmation" ? 1 : 0;
      expect(
        await observer.giftGrant.count({ where: { giftId: design.id } }),
      ).toBe(grantCount);
      expect(
        await observer.notification.count({
          where: { destinationId: design.id },
        }),
      ).toBe(grantCount);
    } finally {
      release.resolve(undefined);
      await Promise.allSettled(pending);
      await observer.$disconnect();
      await fixture.close();
    }
  },
);

it("requires a corrected snapshot and resumes a frozen operation after one batch without late registrations or duplicate outcomes", async () => {
  const fixture = await createGiftMediaFixture();
  const nextConnection = createDatabaseClient(fixture.databaseUrl);
  try {
    await fixture.database.$executeRaw`TRUNCATE users CASCADE`;
    const actor = await fixture.createAccount();
    const removed = await fixture.createAccount("USER");
    const existingTargets = [
      await fixture.createAccount("USER"),
      await fixture.createAccount("USER"),
    ];
    const { design } = await fixture.createDesign(actor);
    let now = Date.parse("2026-11-27T12:00:00Z");
    const options = {
      now: () => now,
      secret: "test-only-bulk-execution",
      createIdentifier: randomUUID,
      batchSize: 1,
    };
    const bulk = new BulkGrantService(
      fixture.database,
      fixture.grants,
      options,
    );
    const initialPreview = await bulk.preview(actor, design.id);
    now += 15 * 60_000;
    const expired = await bulk.confirm(actor, {
      giftId: design.id,
      confirmation: initialPreview.confirmation,
    });
    expect(expired.state).toBe("changed");
    expect(
      await nextConnection.giftBulkOperation.count({
        where: { giftId: { not: null } },
      }),
    ).toBe(0);
    if (expired.state !== "changed")
      throw new Error("Expected a new preview after expiry.");
    await fixture.database.user.update({
      where: { id: removed },
      data: { status: "SUSPENDED" },
    });
    const newEligible = await fixture.createAccount("USER");
    const corrected = await bulk.confirm(actor, {
      giftId: design.id,
      confirmation: expired.preview.confirmation,
    });
    expect(corrected.state).toBe("changed");
    if (corrected.state !== "changed")
      throw new Error("Expected a corrected recipient snapshot.");
    const confirmedIds = [...existingTargets, newEligible].sort();
    expect(corrected.preview).toMatchObject({
      eligibleCount: 3,
      sampleUserIds: confirmedIds,
    });
    expect(
      await nextConnection.giftBulkOperation.count({
        where: { giftId: { not: null } },
      }),
    ).toBe(0);

    const command = {
      giftId: design.id,
      confirmation: corrected.preview.confirmation,
      reason: "Confirmed snapshot",
    };
    const firstBatch = await bulk.confirm(actor, command);
    expect(firstBatch).toMatchObject({
      state: "pending",
      eligibleCount: 3,
      grantedCount: 1,
    });
    if (firstBatch.state === "changed")
      throw new Error("Expected a persisted bulk operation.");
    expect(
      await nextConnection.giftBulkTarget.findMany({
        where: { operationId: firstBatch.operationId },
        orderBy: { userId: "asc" },
        select: { userId: true, outcome: true },
      }),
    ).toEqual(
      confirmedIds.map((userId, index) => ({
        userId,
        outcome: index === 0 ? "granted" : "pending",
      })),
    );

    const lateReader = await fixture.createAccount("USER");
    const suspendedUserId = confirmedIds[1];
    if (!suspendedUserId)
      throw new Error("Expected a second confirmed recipient.");
    await fixture.database.user.update({
      where: { id: suspendedUserId },
      data: { status: "SUSPENDED" },
    });
    const resumed = new BulkGrantService(
      nextConnection,
      new GiftGrantService(nextConnection, () => new Date()),
      options,
    );
    await expect(
      resumed.confirm(actor, { ...command, reason: "Conflicting redo" }),
    ).rejects.toMatchObject({ code: "GIFT_COMMAND_CONFLICT" });
    const [one, two] = await Promise.all([
      resumed.confirm(actor, command),
      bulk.confirm(actor, command),
    ]);
    expect([one.state, two.state].sort()).toEqual(["completed", "pending"]);
    const complete = await resumed.confirm(actor, command);
    expect(complete).toMatchObject({
      state: "completed",
      operationId: firstBatch.operationId,
      grantedCount: 2,
      skippedCount: 1,
      alreadyOwnedCount: 0,
    });
    expect(
      await nextConnection.giftBulkOperation.count({
        where: { giftId: { not: null } },
      }),
    ).toBe(1);
    expect(
      await nextConnection.giftBulkTarget.findUnique({
        where: {
          operationId_userId: {
            operationId: firstBatch.operationId,
            userId: lateReader,
          },
        },
      }),
    ).toBeNull();
    expect(
      (
        await nextConnection.giftGrant.findMany({ orderBy: { userId: "asc" } })
      ).map(({ userId }) => userId),
    ).toEqual([confirmedIds[0], confirmedIds[2]]);
    expect(
      await nextConnection.notification.count({
        where: { destinationId: design.id },
      }),
    ).toBe(2);
  } finally {
    await nextConnection.$disconnect();
    await fixture.close();
  }
});

it("rechecks disabled designs and records pending recipients as skipped on resume", async () => {
  const fixture = await createGiftMediaFixture();
  try {
    await fixture.database.$executeRaw`TRUNCATE users CASCADE`;
    const actor = await fixture.createAccount();
    await fixture.createAccount("USER");
    await fixture.createAccount("USER");
    const { design } = await fixture.createDesign(actor);
    const service = new BulkGrantService(fixture.database, fixture.grants, {
      secret: "test-only-disabled",
      createIdentifier: randomUUID,
      batchSize: 1,
    });
    const { confirmation } = await service.preview(actor, design.id);
    const command = { giftId: design.id, confirmation };
    await expect(service.confirm(actor, command)).resolves.toMatchObject({
      state: "pending",
      grantedCount: 1,
    });
    await fixture.gifts.changeLifecycle(actor, design.id, {
      expectedVersion: design.version,
      targetStatus: "disabled",
    });
    await expect(service.confirm(actor, command)).resolves.toMatchObject({
      state: "completed",
      grantedCount: 1,
      skippedCount: 1,
    });
    expect(await fixture.database.notification.count()).toBe(1);
  } finally {
    await fixture.close();
  }
});
