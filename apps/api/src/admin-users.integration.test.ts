import { randomUUID } from "node:crypto";

import {
  adminOperationErrorResponseSchema,
  adminUserDetailResponseSchema,
  adminUserListResponseSchema,
  adminUserNoteResponseSchema,
  adminUserStatusResponseSchema,
  discussionResponseSchema,
  libraryListResponseSchema,
} from "@fury/contracts";
import { expect, it } from "vitest";

import {
  api,
  startAdminBackend,
} from "./test-support/admin-backend.test-helper.js";
import { prepareWorkForPublication } from "./test-support/content-publication-fixture.test-helper.js";
import { PublicationManagementService } from "./modules/content/index.js";

const users = `${api}/admin/users`;

it("pages tied registrations and filters real status, role, name and active ownership", async () => {
  const fixture = await startAdminBackend();
  const { database, http, createAccount, session } = fixture;
  try {
    const actor = await createAccount({ role: "ADMIN" });
    const joined = new Date("2026-08-01T00:00:00Z");
    const giftOwner = await createAccount({
      fullName: "Fixture Reader",
      createdAt: joined,
    });
    const empty = await createAccount({
      fullName: "Fixture Reader",
      createdAt: joined,
      status: "SUSPENDED",
    });
    const pending = await createAccount({
      fullName: "Pending Reader",
      emailVerifiedAt: null,
      status: "PENDING_VERIFICATION",
    });
    const asset = await database.mediaAsset.create({
      data: {
        mediaClass: "AVATAR_FRAME",
        scope: "ADMIN",
        uploadedByUserId: actor.id,
        relativeKey: "admin-user-fixture",
        contentType: "image/png",
        byteLength: 100,
        width: 10,
        height: 10,
        sha256: "a".repeat(64),
        status: "AVAILABLE",
        availableAt: joined,
      },
    });
    const design = await database.giftDesign.create({
      data: {
        name: "Fixture Frame",
        description: "Real persisted gift design",
        type: "avatar_frame",
        status: "active",
        mediaAssetId: asset.id,
      },
    });
    await database.giftGrant.create({
      data: {
        giftId: design.id,
        userId: giftOwner.id,
        grantedByUserId: actor.id,
        reason: "Fixture award",
      },
    });
    const admin = await session(actor.email);
    const read = async (query: string) =>
      adminUserListResponseSchema.parse(
        (await admin.authorize(http.get(users + query)).expect(200)).body,
      ).data;
    const first = await read(
      "?role=user&search=fixture%20reader&limit=1&page=1",
    );
    const second = await read(
      "?role=user&search=fixture%20reader&limit=1&page=2",
    );
    expect([first.items[0]?.id, second.items[0]?.id]).toEqual(
      [empty.id, giftOwner.id].sort(),
    );
    expect(first.pagination).toMatchObject({
      total: 2,
      totalPages: 2,
      hasNextPage: true,
    });
    expect(second.pagination).toMatchObject({ total: 2, hasNextPage: false });
    expect(second.counts).toEqual({ active: 2, suspended: 1, hasGifts: 1 });
    expect((await read("?status=active&gifts=has_gifts")).items).toEqual([
      expect.objectContaining({
        id: giftOwner.id,
        giftsCount: 1,
        joinedAt: joined.toISOString(),
        lastActiveAt: null,
      }),
    ]);
    expect((await read("?status=suspended&gifts=no_gifts")).items).toEqual([
      expect.objectContaining({
        id: empty.id,
        giftsCount: 0,
        status: "suspended",
      }),
    ]);
    expect((await read("?status=pending_verification")).items[0]?.id).toBe(
      pending.id,
    );
    await admin.authorize(http.get(users + "?limit=1&limit=2")).expect(400);
    await admin.authorize(http.get(users + "?search=%25")).expect(200);
    await admin.authorize(http.get(users + "/invalid-uuid")).expect(400);
    await admin.authorize(http.get(users + "/" + randomUUID())).expect(404);
    const detail = adminUserDetailResponseSchema.parse(
      (await admin.authorize(http.get(users + "/" + empty.id)).expect(200))
        .body,
    ).data;
    expect(detail.totals).toEqual({
      bookmarks: 0,
      readingProgress: 0,
      ownedGifts: 0,
      moderationNotes: 0,
      statusHistory: 0,
      discussionHistory: 0,
    });
    expect(detail).toMatchObject({
      ownedGifts: [],
      bookmarks: [],
      readingProgress: [],
      discussionHistory: [],
      statusHistory: [],
    });
    expect(fixture.logs.join("")).not.toContain("fixture%20reader");
  } finally {
    await fixture.close();
  }
});

it("round-trips private notes across admins, audits one competing suspension and restores the same reader records", async () => {
  const fixture = await startAdminBackend();
  const { database, http, createAccount, login, session } = fixture;
  try {
    const adminA = await createAccount({
      role: "ADMIN",
      fullName: "First Editor",
    });
    const adminB = await createAccount({
      role: "ADMIN",
      fullName: "Second Editor",
    });
    const reader = await createAccount({ fullName: "Reader" });
    const [one, two, personal] = await Promise.all([
      session(adminA.email),
      session(adminB.email),
      session(reader.email),
    ]);
    const work = await database.work.create({
      data: {
        title: "User history",
        slug: "user-history",
        type: "TEXT_STORY",
        storyStatus: "ONGOING",
      },
    });
    await prepareWorkForPublication(database, work.id);
    const publication = new PublicationManagementService(database, {
      currentTime: () => new Date(),
      createIdentifier: randomUUID,
    });
    await publication.publishWork(work.id, {
      expectedVersion: 0,
      targetState: "published",
    });
    const chapter = await database.chapter.create({
      data: {
        workId: work.id,
        number: 1,
        title: "History chapter",
        contentType: "TEXT",
      },
    });
    const activity = new Date("2026-11-26T10:00:00Z");
    await database.bookmark.create({
      data: { userId: reader.id, workId: work.id, savedAt: activity },
    });
    await database.readingProgress.create({
      data: {
        userId: reader.id,
        chapterId: chapter.id,
        version: 1,
        locator: {
          kind: "text",
          documentDigest: "a".repeat(64),
          blockIndex: 0,
          blockDigest: "a".repeat(64),
          offset: 0.5,
        },
        percentage: 50,
        lastCommandId: randomUUID(),
        lastCommandHash: "a".repeat(64),
        updatedAt: activity,
      },
    });
    const comment = await database.comment.create({
      data: {
        authorId: reader.id,
        workId: work.id,
        body: "An existing reader comment",
        createdAt: activity,
        updatedAt: activity,
      },
    });
    await database.moderationEvent.create({
      data: {
        actorId: adminB.id,
        commentId: comment.id,
        commandId: randomUUID(),
        kind: "hide",
        fromState: "visible",
        toState: "hidden",
        version: 2,
        reason: "Earlier discussion moderation",
      },
    });
    const asset = await database.mediaAsset.create({
      data: {
        mediaClass: "USER_AVATAR",
        scope: "USER",
        ownerUserId: reader.id,
        uploadedByUserId: reader.id,
        relativeKey: "user-avatar-fixture",
        contentType: "image/png",
        byteLength: 100,
        width: 10,
        height: 10,
        sha256: "b".repeat(64),
        status: "AVAILABLE",
        availableAt: activity,
      },
    });
    const frame = await database.mediaAsset.create({
      data: {
        mediaClass: "AVATAR_FRAME",
        scope: "ADMIN",
        uploadedByUserId: adminA.id,
        relativeKey: "another-admin-frame",
        contentType: "image/png",
        byteLength: 100,
        width: 10,
        height: 10,
        sha256: "c".repeat(64),
        status: "AVAILABLE",
        availableAt: activity,
      },
    });
    const gift = await database.giftDesign.create({
      data: {
        name: "Saved award",
        description: "Transparent frame for user history fixture",
        type: "avatar_frame",
        status: "active",
        mediaAssetId: frame.id,
      },
    });
    const grant = await database.giftGrant.create({
      data: {
        giftId: gift.id,
        userId: reader.id,
        grantedByUserId: adminA.id,
        reason: "Fixture award",
      },
    });
    const target = users + "/" + reader.id;
    const noteText = "Private administrative note sentinel";
    const account = `${api}/users/me`;
    await personal.authorize(http.get(target)).expect(403);
    await http.get(target).expect(401);
    await personal
      .write(http.patch(account))
      .send({ status: "SUSPENDED", actorId: adminA.id })
      .expect(400);
    await one
      .authorize(http.post(target + "/notes"))
      .send({ content: noteText })
      .expect(403);
    await one
      .write(http.post(target + "/notes"))
      .send({ content: "x".repeat(1001) })
      .expect(400);
    await one
      .write(http.post(target + "/notes"))
      .send({ content: noteText, actorId: adminB.id })
      .expect(400);
    const noteAttempt = { content: noteText, attemptId: randomUUID() };
    const sendNote = () =>
      one.write(http.post(target + "/notes")).send(noteAttempt);
    const [originalNote, concurrentReplay] = await Promise.all([
      sendNote().expect(200),
      sendNote().expect(200),
    ]);
    const note = adminUserNoteResponseSchema.parse(originalNote.body).data;
    expect(
      adminUserNoteResponseSchema.parse(concurrentReplay.body).data,
    ).toEqual(note);
    expect(
      adminUserNoteResponseSchema.parse((await sendNote().expect(200)).body)
        .data,
    ).toEqual(note);
    for (const request of [
      one
        .write(http.post(target + "/notes"))
        .send({ ...noteAttempt, content: "Different note" }),
      two.write(http.post(target + "/notes")).send(noteAttempt),
      one
        .write(http.post(users + "/" + adminB.id + "/notes"))
        .send(noteAttempt),
    ]) {
      const rejected = await request.expect(409);
      expect(adminOperationErrorResponseSchema.parse(rejected.body).code).toBe(
        "ADMIN_NOTE_ATTEMPT_CONFLICT",
      );
      expect(JSON.stringify(rejected.body)).not.toContain(noteText);
    }
    expect(note).toMatchObject({
      actor: { id: adminA.id, name: adminA.fullName },
      content: noteText,
    });
    const detail = async () =>
      adminUserDetailResponseSchema.parse(
        (await two.authorize(http.get(target)).expect(200)).body,
      ).data;
    const before = await detail();
    expect(before.totals).toEqual({
      bookmarks: 1,
      readingProgress: 1,
      ownedGifts: 1,
      moderationNotes: 1,
      statusHistory: 0,
      discussionHistory: 1,
    });
    expect(before).toMatchObject({
      lastActiveAt: activity.toISOString(),
      moderationNotes: [note],
      ownedGifts: [{ grantId: grant.id }],
      discussionHistory: [{ commentId: comment.id }],
    });
    expect(
      JSON.stringify(
        (await personal.authorize(http.get(account)).expect(200)).body,
      ),
    ).not.toContain(noteText);
    const publicRead = await http
      .get(`${api}/community/works/${work.slug}/comments`)
      .expect(200);
    expect(
      JSON.stringify(discussionResponseSchema.parse(publicRead.body)),
    ).not.toMatch(/Private administrative|example\.test/u);
    const suspend = {
      status: "suspended",
      expectedVersion: before.statusVersion,
      reason: "Confirmed investigation",
    };
    await personal
      .write(http.patch(target + "/status"))
      .send(suspend)
      .expect(403);
    await one
      .write(http.patch(users + "/" + adminB.id + "/status"))
      .send(suspend)
      .expect(403);
    await one
      .write(http.patch(target + "/status"))
      .send({ ...suspend, reason: "" })
      .expect(400);
    const results = await Promise.all(
      [one, two].map((admin) =>
        admin.write(http.patch(target + "/status")).send(suspend),
      ),
    );
    expect(results.map(({ status }) => status).sort()).toEqual([200, 409]);
    const success = results.find(({ status }) => status === 200);
    const stale = results.find(({ status }) => status === 409);
    expect(adminUserStatusResponseSchema.parse(success?.body).data).toEqual({
      id: reader.id,
      status: "suspended",
      statusVersion: 1,
    });
    expect(adminOperationErrorResponseSchema.parse(stale?.body).code).toBe(
      "VERSION_CONFLICT",
    );
    await personal.authorize(http.get(account)).expect(401);
    await personal.authorize(http.get(`${api}/library/bookmarks`)).expect(401);
    await personal.refresh().expect(401);
    await login(reader.email).expect(403);
    expect(
      await database.refreshToken.count({ where: { userId: reader.id } }),
    ).toBe(0);
    const suspended = await detail();
    expect(suspended.statusHistory).toEqual([
      expect.objectContaining({
        reason: suspend.reason,
        actor: {
          id: results[0]?.status === 200 ? adminA.id : adminB.id,
          name: results[0]?.status === 200 ? adminA.fullName : adminB.fullName,
        },
      }),
    ]);
    expect(
      await database.comment.findUnique({ where: { id: comment.id } }),
    ).toEqual(comment);
    expect(
      await database.mediaAsset.findUnique({ where: { id: asset.id } }),
    ).toEqual(asset);
    expect(
      await database.giftGrant.findUnique({ where: { id: grant.id } }),
    ).toEqual(grant);
    const reactivate = { status: "active", expectedVersion: 1 };
    const restored = await Promise.all(
      [one, two].map((admin) =>
        admin
          .write(http.patch(target + "/status"))
          .send(reactivate)
          .expect(200),
      ),
    );
    for (const response of restored) {
      expect(
        adminUserStatusResponseSchema.parse(response.body).data.statusVersion,
      ).toBe(2);
    }
    expect(
      await database.userStatusEvent.findMany({
        where: { userId: reader.id },
        orderBy: { version: "asc" },
        select: { status: true },
      }),
    ).toEqual([{ status: "SUSPENDED" }, { status: "ACTIVE" }]);
    await personal.authorize(http.get(account)).expect(401);
    await personal.refresh().expect(401);
    const newSession = await session(reader.email);
    await newSession.authorize(http.get(account)).expect(200);
    const library = await newSession
      .authorize(http.get(`${api}/library/bookmarks`))
      .expect(200);
    expect(libraryListResponseSchema.parse(library.body).data.items).toEqual([
      expect.objectContaining({ workId: work.id, availability: "available" }),
    ]);
    const after = await detail();
    expect(after).toMatchObject({
      bookmarks: before.bookmarks,
      readingProgress: before.readingProgress,
      ownedGifts: before.ownedGifts,
      moderationNotes: before.moderationNotes,
    });
    expect(fixture.logs.join("")).not.toContain(noteText);
  } finally {
    await fixture.close();
  }
});
