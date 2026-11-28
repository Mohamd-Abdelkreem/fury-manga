import { randomUUID } from "node:crypto";

import {
  giftGrantResponseSchema,
  markNotificationReadResponseSchema,
  notificationListResponseSchema,
  unreadNotificationResponseSchema,
} from "@fury/contracts";
import { afterEach, beforeEach, expect, it } from "vitest";

import { writeNotificationOnce } from "./modules/notifications/notification-writer.js";
import {
  api,
  startAdminBackend,
} from "./test-support/admin-backend.test-helper.js";
import { prepareTextDiscussion } from "./test-support/content-publication-fixture.test-helper.js";

const path = `${api}/users/me/notifications`;
let fixture: Awaited<ReturnType<typeof startAdminBackend>>;
beforeEach(async () => {
  fixture = await startAdminBackend();
});
afterEach(async () => fixture.close());

it("lists both notice sources, isolates recipients and preserves the first read across concurrent retries", async () => {
  const reader = await fixture.createAccount();
  const other = await fixture.createAccount();
  const admin = await fixture.createAccount({ role: "ADMIN" });
  const session = await fixture.session(reader.email);
  const secondSession = await fixture.session(reader.email);
  const otherSession = await fixture.session(other.email);
  const administrator = await fixture.session(admin.email);
  const { work, chapter } = await prepareTextDiscussion(fixture.database);
  await fixture.database.bookmark.create({
    data: { workId: work.id, userId: reader.id },
  });
  const publicationPath = `${api}/content/admin/works/${work.id}/chapters/${chapter.id}/publication`;
  await administrator
    .write(fixture.http.put(publicationPath))
    .send({ expectedVersion: 0, targetState: "published" })
    .expect(200);

  const asset = await fixture.database.mediaAsset.create({
    data: {
      mediaClass: "AVATAR_FRAME",
      scope: "ADMIN",
      uploadedByUserId: admin.id,
      relativeKey: randomUUID(),
      contentType: "image/png",
      byteLength: 100,
      width: 200,
      height: 200,
      sha256: "a".repeat(64),
      status: "AVAILABLE",
      availableAt: new Date(),
    },
  });
  const design = await fixture.database.giftDesign.create({
    data: {
      name: "Test frame",
      description: "Historic artwork",
      type: "avatar_frame",
      mediaAssetId: asset.id,
    },
  });
  const grantResponse = await administrator
    .write(fixture.http.post(`${api}/admin/gifts/grants`))
    .send({
      giftId: design.id,
      userId: reader.id,
      grantId: randomUUID(),
      notificationTitle: "Gift received",
      notificationBody: "A frame was granted.",
    })
    .expect(200);
  const grant = giftGrantResponseSchema.parse(grantResponse.body).data;

  await fixture.http.get(path).expect(401);
  await session
    .authorize(fixture.http.get(path))
    .query({ userId: other.id })
    .expect(400);
  const empty = await otherSession
    .authorize(fixture.http.get(path))
    .expect(200);
  expect(notificationListResponseSchema.parse(empty.body).data.items).toEqual(
    [],
  );
  const list = await session
    .authorize(fixture.http.get(path))
    .expect(200)
    .expect("Cache-Control", "private, no-store");
  const entries = notificationListResponseSchema.parse(list.body).data;
  expect(entries.unreadCount).toBe(2);
  const giftNotice = entries.items.find((item) => item.source === "gift_grant");
  const chapterNotice = entries.items.find(
    (item) => item.source === "chapter_publication",
  );
  if (!giftNotice || !chapterNotice)
    throw new Error("Expected both notification sources.");
  expect(giftNotice.destination).toBe("/settings?section=avatar-frame");
  expect(giftNotice.gift).toMatchObject({
    available: true,
    label: "Test frame",
    thumbnail: `/users/me/notifications/${giftNotice.id}/gift-thumbnail`,
  });
  expect(chapterNotice.destination).toBe(`/story/${work.slug}/chapter/1`);
  const mark = `${path}/${giftNotice.id}/read`;
  await otherSession.write(fixture.http.put(mark)).expect(404);
  await session.authorize(fixture.http.put(mark)).expect(403);
  const [first, second] = await Promise.all([
    session.write(fixture.http.put(mark)).expect(200),
    secondSession.write(fixture.http.put(mark)).expect(200),
  ]);
  expect(markNotificationReadResponseSchema.parse(first.body).data).toEqual(
    markNotificationReadResponseSchema.parse(second.body).data,
  );

  await administrator
    .write(
      fixture.http.patch(`${api}/admin/gifts/grants/${grant.id}/revocation`),
    )
    .send({})
    .expect(200);
  await administrator
    .write(fixture.http.put(publicationPath))
    .send({ expectedVersion: 1, targetState: "draft" })
    .expect(200);
  const fresh = await fixture.session(reader.email);
  const history = await fresh.authorize(fixture.http.get(path)).expect(200);
  const historyEntries = notificationListResponseSchema.parse(history.body).data
    .items;
  expect(historyEntries.find(({ id }) => id === giftNotice.id)).toMatchObject({
    destination: "/settings?section=avatar-frame",
    gift: {
      label: "Test frame",
      available: false,
      thumbnail: giftNotice.gift.thumbnail,
    },
  });
  expect(
    historyEntries.find(({ id }) => id === chapterNotice.id),
  ).toMatchObject({ destination: null });
  const count = await fresh
    .authorize(fixture.http.get(`${path}/unread-count`))
    .expect(200);
  expect(
    unreadNotificationResponseSchema.parse(count.body).data.unreadCount,
  ).toBe(1);
});

it("mark-all preserves notices inserted after the cutoff and inserts still uncommitted when it was issued", async () => {
  const reader = await fixture.createAccount();
  const other = await fixture.createAccount();
  const session = await fixture.session(reader.email);
  const otherSession = await fixture.session(other.email);
  const insert = (
    transaction: Parameters<typeof writeNotificationOnce>[0],
    message: string,
  ) =>
    writeNotificationOnce(
      transaction,
      reader.id,
      {
        type: "chapter_publication",
        chapterId: randomUUID(),
        eventId: randomUUID(),
      },
      { title: "A chapter notice", message },
    );

  await fixture.database.$transaction((transaction) =>
    insert(transaction, "Already visible"),
  );
  const cutoff = await fixture.database.$transaction(async (transaction) => {
    await insert(transaction, "Uncommitted at cutoff");
    const response = await session
      .authorize(fixture.http.get(path))
      .expect(200);
    const listed = notificationListResponseSchema.parse(response.body).data;
    expect(listed.items.map(({ message }) => message)).toEqual([
      "Already visible",
    ]);
    return listed.cutoff;
  });
  await fixture.database.$transaction((transaction) =>
    insert(transaction, "Started after cutoff"),
  );
  await otherSession
    .write(fixture.http.put(`${path}/read-all`))
    .send({ cutoff })
    .expect(400);
  for (const current of [session, await fixture.session(reader.email)]) {
    const response = await current
      .write(fixture.http.put(`${path}/read-all`))
      .send({ cutoff })
      .expect(200);
    expect(
      unreadNotificationResponseSchema.parse(response.body).data.unreadCount,
    ).toBe(2);
  }
  const rows = await fixture.database.notification.findMany({
    where: { recipientUserId: reader.id, readAt: null },
  });
  expect(rows.map(({ message }) => message).toSorted()).toEqual([
    "Started after cutoff",
    "Uncommitted at cutoff",
  ]);
});
