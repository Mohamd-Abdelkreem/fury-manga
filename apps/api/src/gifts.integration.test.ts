import { randomUUID } from "node:crypto";

import {
  bulkGiftGrantPreviewResponseSchema,
  confirmBulkGiftGrantResponseSchema,
  giftDesignListResponseSchema,
  giftDesignResponseSchema,
  giftErrorResponseSchema,
  giftGrantHistoryResponseSchema,
  giftGrantResponseSchema,
  reconcileBulkGiftGrantResponseSchema,
} from "@fury/contracts";
import pino from "pino";
import sharp from "sharp";
import request from "supertest";
import { expect, it } from "vitest";

import { createApp } from "./app.js";
import { createMediaConfig } from "./core/config/media.config.js";
import { generateTokenPair } from "./infrastructure/security/jwt-tokens.js";
import { createGiftMediaFixture } from "./test-support/gift-media.test-helper.js";
import {
  closeTestServers,
  listenOnTestLoopback,
} from "./test-support/http-server.test-helper.js";

const prefix = "/api/v1/admin/gifts";

const credentials = (userId: string, role: "ADMIN" | "USER") =>
  generateTokenPair({
    userId,
    role,
    email: "gift-http@example.test",
    tokenId: randomUUID(),
    rememberMe: false,
    absoluteExpiresAt: new Date(Date.now() + 60_000),
  }).accessToken;

const authenticate = (call: request.Test, token: string) =>
  call.set("Authorization", `Bearer ${token}`);
const write = (call: request.Test, token: string, csrf = "gift-test-csrf") =>
  authenticate(call, token)
    .set("Cookie", "csrfToken=gift-test-csrf")
    .set("x-csrf-token", csrf);

it("recovers the exact individual command after revocation without attributing another admin's grant", async () => {
  const fixture = await createGiftMediaFixture();
  const app = await listenOnTestLoopback(
    createApp({
      database: fixture.database,
      mediaStorage: fixture.storage,
      mediaConfig: createMediaConfig(fixture.root),
      logger: pino({ level: "silent" }),
    }),
  );
  try {
    const firstAdmin = await fixture.createAccount();
    const secondAdmin = await fixture.createAccount();
    const readerA = await fixture.createAccount("USER");
    const readerB = await fixture.createAccount("USER");
    const { design } = await fixture.createDesign(firstAdmin);
    const first = credentials(firstAdmin, "ADMIN");
    const second = credentials(secondAdmin, "ADMIN");
    const http = request(app);
    const route = `${prefix}/grants`;
    const command = {
      giftId: design.id,
      userId: readerA,
      grantId: randomUUID(),
    };
    await write(http.post(route), first).send(command).expect(200);
    await fixture.database.giftGrantCommand.delete({
      where: { id: command.grantId },
    });
    await write(http.post(route), second).send(command).expect(409);
    await write(http.patch(`${route}/${command.grantId}/revocation`), second)
      .send({ reason: "Independent revocation" })
      .expect(200);
    const readBack = await authenticate(http.get(route), second)
      .query(command)
      .expect(200);
    const [revoked] = giftGrantHistoryResponseSchema.parse(readBack.body).data
      .items;
    expect(revoked).toMatchObject({
      id: command.grantId,
      grantedByUserId: firstAdmin,
      revokedByUserId: secondAdmin,
    });
    const retried = await write(http.post(route), first)
      .send(command)
      .expect(200);
    expect(giftGrantResponseSchema.parse(retried.body).data).toEqual(revoked);

    const newCommand = { ...command, userId: readerB, grantId: randomUUID() };
    const granted = await write(http.post(route), second)
      .send(newCommand)
      .expect(200);
    const competing = { ...newCommand, grantId: randomUUID() };
    // The duplicate command reaches Express, but the caller loses its reply.
    const duplicate = await write(http.post(route), first)
      .send(competing)
      .expect(200);
    expect(giftGrantResponseSchema.parse(duplicate.body).data).toEqual(
      giftGrantResponseSchema.parse(granted.body).data,
    );
    const revokedReply = await write(
      http.patch(`${route}/${newCommand.grantId}/revocation`),
      second,
    )
      .send({ reason: "Revoked before duplicate acknowledgement" })
      .expect(200);
    const replay = await write(http.post(route), first)
      .send(competing)
      .expect(200);
    const replayedGrant = giftGrantResponseSchema.parse(replay.body).data;
    expect(replayedGrant).toEqual(
      giftGrantResponseSchema.parse(revokedReply.body).data,
    );
    expect(replayedGrant).toMatchObject({
      id: newCommand.grantId,
      grantedByUserId: secondAdmin,
      revokedByUserId: secondAdmin,
    });
    const receipt = await write(http.post(route), first)
      .send({ ...competing, reconcileOnly: true })
      .expect(200);
    expect(giftGrantResponseSchema.parse(receipt.body).data).toEqual(
      replayedGrant,
    );
    await write(http.post(route), second).send(competing).expect(409);
    await write(http.post(route), first)
      .send({ ...competing, userId: readerA })
      .expect(409);
    const grants = await fixture.database.giftGrant.findMany({
      where: { giftId: design.id },
    });
    expect(grants.map(({ id }) => id).sort()).toEqual(
      [command.grantId, newCommand.grantId].sort(),
    );
    const notices = await fixture.database.notification.findMany({
      where: { destinationId: design.id },
    });
    expect(notices.map(({ eventId }) => eventId).sort()).toEqual(
      [command.grantId, newCommand.grantId].sort(),
    );
    expect(grants.filter(({ userId }) => userId === readerB)).toMatchObject([
      { id: newCommand.grantId },
    ]);
    expect(
      grants.filter(
        ({ userId, revokedAt }) => userId === readerB && revokedAt === null,
      ),
    ).toHaveLength(0);
    const regrant = { ...competing, grantId: randomUUID() };
    const regranted = await write(http.post(route), first)
      .send(regrant)
      .expect(200);
    expect(giftGrantResponseSchema.parse(regranted.body).data).toMatchObject({
      id: regrant.grantId,
      grantedByUserId: firstAdmin,
      revokedAt: null,
    });
    expect(
      await fixture.database.notification.count({
        where: { recipientUserId: readerB, destinationId: design.id },
      }),
    ).toBe(2);
  } finally {
    await closeTestServers([app]);
    await fixture.close();
  }
});

it("reconciles an unfulfilled command without issuing it and retains terminal ineligibility", async () => {
  const fixture = await createGiftMediaFixture();
  const app = await listenOnTestLoopback(
    createApp({
      database: fixture.database,
      mediaStorage: fixture.storage,
      mediaConfig: createMediaConfig(fixture.root),
      logger: pino({ level: "silent" }),
    }),
  );
  try {
    const actor = await fixture.createAccount();
    const recipient = await fixture.createAccount("USER");
    const { design } = await fixture.createDesign(actor);
    const admin = credentials(actor, "ADMIN");
    const http = request(app);
    const route = `${prefix}/grants`;
    const command = {
      giftId: design.id,
      userId: recipient,
      grantId: randomUUID(),
    };
    const reconcile = () =>
      write(http.post(route), admin).send({ ...command, reconcileOnly: true });
    expect(
      giftErrorResponseSchema.parse((await reconcile().expect(409)).body).code,
    ).toBe("PENDING_RECOVERY");
    const lifecycle = `${prefix}/designs/${design.id}/lifecycle`;
    const disabled = await write(http.patch(lifecycle), admin)
      .send({ targetStatus: "disabled", expectedVersion: design.version })
      .expect(200);
    expect(
      giftErrorResponseSchema.parse((await reconcile().expect(409)).body).code,
    ).toBe("GIFT_INELIGIBLE");
    await write(http.patch(lifecycle), admin)
      .send({
        targetStatus: "active",
        expectedVersion: giftDesignResponseSchema.parse(disabled.body).data
          .version,
      })
      .expect(200);
    const stale = await write(http.post(route), admin)
      .send(command)
      .expect(409);
    expect(giftErrorResponseSchema.parse(stale.body).code).toBe(
      "GIFT_INELIGIBLE",
    );
    expect(
      await fixture.database.giftGrant.count({ where: { giftId: design.id } }),
    ).toBe(0);
    expect(
      await fixture.database.notification.count({
        where: { destinationId: design.id },
      }),
    ).toBe(0);
    const fresh = { ...command, grantId: randomUUID() };
    const issued = await write(http.post(route), admin).send(fresh).expect(200);
    expect(giftGrantResponseSchema.parse(issued.body).data.id).toBe(
      fresh.grantId,
    );
  } finally {
    await closeTestServers([app]);
    await fixture.close();
  }
});

it("connects administrative design, rendition, grant, revoke, history and bulk endpoints with strict responses", async () => {
  const fixture = await createGiftMediaFixture();
  const app = await listenOnTestLoopback(
    createApp({
      database: fixture.database,
      mediaStorage: fixture.storage,
      mediaConfig: createMediaConfig(fixture.root),
      logger: pino({ level: "silent" }),
    }),
  );
  try {
    await fixture.database.$executeRaw`TRUNCATE users CASCADE`;
    const actor = await fixture.createAccount();
    const otherAdminToken = credentials(await fixture.createAccount(), "ADMIN");
    const reader = await fixture.createAccount("USER");
    const bulkReader = await fixture.createAccount("USER");
    const adminToken = credentials(actor, "ADMIN");
    const readerToken = credentials(reader, "USER");
    const asset = await fixture.upload(actor, "avatar_frame");
    const designCommand = {
      commandId: randomUUID(),
      name: "HTTP frame",
      description: "Transparent HTTP artwork",
      type: "avatar_frame",
      mediaAssetId: asset.id,
      status: "active",
      accentColor: "#c084fc",
    };
    const http = request(app);
    const unauthenticated = await http.get(`${prefix}/designs`);
    expect(unauthenticated.status).toBe(401);
    expect(unauthenticated.headers["cache-control"]).toBe("private, no-store");
    expect(
      (await authenticate(http.head(`${prefix}/designs`), adminToken)).status,
    ).toBe(404);
    expect(
      (await authenticate(http.get(`${prefix}/designs`), readerToken)).status,
    ).toBe(403);
    expect(
      (
        await write(http.post(`${prefix}/designs`), adminToken, "wrong").send(
          designCommand,
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await write(http.post(`${prefix}/designs`), readerToken).send(
          designCommand,
        )
      ).status,
    ).toBe(403);
    expect(await fixture.database.giftDesign.count()).toBe(0);
    const invalid = await write(
      http.post(`${prefix}/designs`),
      adminToken,
    ).send({ ...designCommand, actorId: reader });
    expect(giftErrorResponseSchema.parse(invalid.body).code).toBe(
      "VALIDATION_ERROR",
    );
    await write(http.post(`${prefix}/designs`), adminToken)
      .send({ ...designCommand, status: "archived" })
      .expect(400);
    const created = await write(
      http.post(`${prefix}/designs`),
      adminToken,
    ).send(designCommand);
    expect(created.status).toBe(200);
    const design = giftDesignResponseSchema.parse(created.body).data;
    expect(design.accentColor).toBe("#c084fc");
    const reissued = await write(
      http.post(`${prefix}/designs`),
      adminToken,
    ).send(designCommand);
    expect(giftDesignResponseSchema.parse(reissued.body).data.id).toBe(
      design.id,
    );
    const detail = await authenticate(
      http.get(`${prefix}/designs/${design.id}`),
      adminToken,
    );
    expect(giftDesignResponseSchema.parse(detail.body).data).toEqual(design);
    const imagePath = `/api/v1${design.thumbnail?.path ?? ""}?version=${String(design.version)}`;
    const image = await authenticate(http.get(imagePath), adminToken)
      .buffer(true)
      .parse((incoming, callback) => {
        const parts: Buffer[] = [];
        incoming.on("data", (chunk: Buffer) => parts.push(chunk));
        incoming.on("end", () => {
          callback(null, Buffer.concat(parts));
        });
      });
    expect(image.status).toBe(200);
    expect(image.headers["cache-control"]).toBe("private, no-store");
    expect(await sharp(image.body as Buffer).metadata()).toMatchObject({
      width: 72,
      height: 72,
    });
    expect((await authenticate(http.get(imagePath), readerToken)).status).toBe(
      403,
    );

    const issue = { giftId: design.id, userId: reader };
    expect((await http.post(`${prefix}/grants`).send(issue)).status).toBe(401);
    expect(
      (await write(http.post(`${prefix}/grants`), readerToken).send(issue))
        .status,
    ).toBe(403);
    expect(
      (
        await write(http.post(`${prefix}/grants`), adminToken, "wrong").send(
          issue,
        )
      ).status,
    ).toBe(403);
    expect(await fixture.database.giftGrant.count()).toBe(0);
    const granted = await write(http.post(`${prefix}/grants`), adminToken).send(
      issue,
    );
    const grant = giftGrantResponseSchema.parse(granted.body).data;
    expect(grant).toMatchObject({
      userId: reader,
      grantedByUserId: actor,
      revokedAt: null,
    });
    const list = await authenticate(
      http.get(`${prefix}/designs?limit=1`),
      adminToken,
    );
    const catalog = giftDesignListResponseSchema.parse(list.body).data;
    expect(catalog.items[0]?.recipientCount).toBe(1);
    expect(catalog.counts.activeGrants).toBe(1);
    const byDescription = await authenticate(
      http.get(`${prefix}/designs`).query({ search: design.description }),
      adminToken,
    );
    expect(
      giftDesignListResponseSchema.parse(byDescription.body).data.items,
    ).toEqual([expect.objectContaining({ id: design.id })]);
    expect(
      (await authenticate(http.get(`${prefix}/grants`), readerToken)).status,
    ).toBe(403);
    expect((await http.get(`${prefix}/grants`)).status).toBe(401);
    const revoke = `${prefix}/grants/${grant.id}/revocation`;
    expect((await write(http.patch(revoke), readerToken).send({})).status).toBe(
      403,
    );
    expect(
      (await write(http.patch(revoke), adminToken, "wrong").send({})).status,
    ).toBe(403);
    expect(
      await fixture.database.giftGrant.findUnique({ where: { id: grant.id } }),
    ).toMatchObject({ revokedAt: null });
    const closed = await write(http.patch(revoke), adminToken).send({
      reason: "HTTP revocation",
    });
    expect(giftGrantResponseSchema.parse(closed.body).data).toMatchObject({
      id: grant.id,
      revokedByUserId: actor,
    });
    const history = await authenticate(
      http.get(`${prefix}/grants?giftId=${design.id}&userId=${reader}`),
      adminToken,
    );
    expect(
      giftGrantHistoryResponseSchema.parse(history.body).data.items,
    ).toEqual([giftGrantResponseSchema.parse(closed.body).data]);

    const {
      commandId: _commandId,
      status: _status,
      ...metadata
    } = designCommand;
    const edit = await write(
      http.patch(`${prefix}/designs/${design.id}`),
      adminToken,
    ).send({
      ...metadata,
      name: "Updated HTTP frame",
      expectedVersion: design.version,
    });
    expect(giftDesignResponseSchema.parse(edit.body).data.version).toBe(1);
    await write(http.patch(`${prefix}/designs/${design.id}`), otherAdminToken)
      .send({
        ...metadata,
        description: "Stale edit",
        expectedVersion: design.version,
      })
      .expect(409);
    const current = await authenticate(
      http.get(`${prefix}/designs/${design.id}`),
      otherAdminToken,
    ).expect(200);
    expect(giftDesignResponseSchema.parse(current.body).data).toMatchObject({
      name: "Updated HTTP frame",
      description: design.description,
    });
    const preview = await write(
      http.post(`${prefix}/grants/bulk/preview`),
      adminToken,
    ).send({ giftId: design.id });
    const { confirmation, operationId } =
      bulkGiftGrantPreviewResponseSchema.parse(preview.body).data;
    expect(await fixture.database.giftBulkOperation.count()).toBe(0);
    const receipt = `${prefix}/grants/bulk/${operationId}`;
    await authenticate(http.get(receipt), adminToken).expect(404);
    // Another admin can only close the key in their own namespace.
    await write(http.post(receipt + "/closure"), otherAdminToken)
      .send({})
      .expect(200);
    await write(http.post(receipt + "/resume"), adminToken)
      .send({})
      .expect(404);
    const confirm = await write(
      http.post(`${prefix}/grants/bulk/confirm`),
      adminToken,
    ).send({ giftId: design.id, confirmation });
    expect(
      confirmBulkGiftGrantResponseSchema.parse(confirm.body).data,
    ).toMatchObject({ state: "completed", grantedCount: 2 });
    await authenticate(http.get(receipt), readerToken).expect(403);
    const progress = await authenticate(http.get(receipt), adminToken).expect(
      200,
    );
    expect(progress.body).toMatchObject({
      data: { operationId, state: "completed", grantedCount: 2 },
    });
    await write(http.post(receipt + "/closure"), otherAdminToken)
      .send({})
      .expect(404);
    const recovered = await write(http.post(receipt + "/closure"), adminToken)
      .send({})
      .expect(200);
    expect(
      reconcileBulkGiftGrantResponseSchema.parse(recovered.body).data,
    ).toMatchObject({ operationId, state: "completed", grantedCount: 2 });
    await write(http.post(receipt + "/resume"), adminToken, "wrong")
      .send({})
      .expect(403);
    const resumed = await write(http.post(receipt + "/resume"), adminToken)
      .send({})
      .expect(200);
    expect(resumed.body).toMatchObject({
      data: { operationId, state: "completed", grantedCount: 2 },
    });
    for (const status of ["active", "revoked"]) {
      const filtered = await authenticate(
        http
          .get(`${prefix}/grants`)
          .query({ giftId: design.id, userId: reader, status, limit: 1 }),
        otherAdminToken,
      ).expect(200);
      const { items, pagination } = giftGrantHistoryResponseSchema.parse(
        filtered.body,
      ).data;
      expect(pagination.total).toBe(1);
      expect(items[0]?.revokedAt === null).toBe(status === "active");
    }
    const lifecycle = await write(
      http.patch(`${prefix}/designs/${design.id}/lifecycle`),
      adminToken,
    ).send({ expectedVersion: 1, targetStatus: "archived" });
    expect(giftDesignResponseSchema.parse(lifecycle.body).data).toMatchObject({
      version: 2,
      status: "archived",
      recipientCount: 2,
    });
    expect(
      await fixture.database.giftGrant.count({
        where: { userId: bulkReader, revokedAt: null },
      }),
    ).toBe(1);
    expect(
      await fixture.database.notification.count({
        where: { destinationId: design.id },
      }),
    ).toBe(3);
  } finally {
    await closeTestServers([app]);
    await fixture.close();
  }
});

it("closes a missing bulk confirmation over HTTP and rejects the delayed original without grants or notices", async () => {
  const fixture = await createGiftMediaFixture();
  const app = await listenOnTestLoopback(
    createApp({
      database: fixture.database,
      mediaStorage: fixture.storage,
      mediaConfig: createMediaConfig(fixture.root),
      logger: pino({ level: "silent" }),
    }),
  );
  try {
    const actor = await fixture.createAccount();
    const reader = await fixture.createAccount("USER");
    const { design } = await fixture.createDesign(actor);
    const admin = credentials(actor, "ADMIN");
    const http = request(app);
    const bulk = `${prefix}/grants/bulk`;
    const preview = await write(http.post(`${bulk}/preview`), admin)
      .send({ giftId: design.id })
      .expect(200);
    const { operationId, confirmation } =
      bulkGiftGrantPreviewResponseSchema.parse(preview.body).data;
    const path = `${bulk}/${operationId}`;
    await authenticate(http.get(path), admin).expect(404);
    await write(http.post(`${path}/closure`), admin, "wrong")
      .send({})
      .expect(403);
    await write(http.post(`${path}/closure`), credentials(reader, "USER"))
      .send({})
      .expect(403);
    await write(http.post(`${path}/closure`), admin)
      .send({ actorUserId: reader })
      .expect(400);
    const original = {
      giftId: design.id,
      confirmation,
      notificationTitle: "Original notice",
    };
    for (let attempt = 0; attempt < 2; attempt++) {
      const result = await write(http.post(`${path}/closure`), admin)
        .send({})
        .expect(200);
      expect(
        reconcileBulkGiftGrantResponseSchema.parse(result.body).data,
      ).toEqual({ operationId, state: "not_started" });
    }
    const late = await write(http.post(`${bulk}/confirm`), admin)
      .send(original)
      .expect(409);
    expect(giftErrorResponseSchema.parse(late.body).code).toBe(
      "GIFT_CONFIRMATION_CLOSED",
    );
    expect(
      await fixture.database.giftBulkOperation.findMany({
        where: { confirmationId: operationId },
      }),
    ).toMatchObject([
      {
        actorUserId: actor,
        giftId: null,
        eligibleCount: 0,
        notificationTitle: null,
      },
    ]);
    expect(
      await fixture.database.giftBulkTarget.count({
        where: { operation: { confirmationId: operationId } },
      }),
    ).toBe(0);
    expect(
      await fixture.database.giftGrant.count({ where: { giftId: design.id } }),
    ).toBe(0);
    expect(
      await fixture.database.notification.count({
        where: { destinationId: design.id },
      }),
    ).toBe(0);
  } finally {
    await closeTestServers([app]);
    await fixture.close();
  }
});
