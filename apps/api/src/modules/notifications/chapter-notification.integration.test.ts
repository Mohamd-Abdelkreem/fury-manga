import { afterEach, beforeEach, expect, it } from "vitest";

import { startAdminBackend } from "../../test-support/admin-backend.test-helper.js";
import { prepareTextDiscussion } from "../../test-support/content-publication-fixture.test-helper.js";
import { writeChapterPublicationNotifications } from "./notification-writer.js";

let fixture: Awaited<ReturnType<typeof startAdminBackend>>;
beforeEach(async () => {
  fixture = await startAdminBackend();
});
afterEach(async () => fixture.close());

it("captures eligible bookmarks in the publication transaction and does not redeliver on retry", async () => {
  const { work, chapter, publications } = await prepareTextDiscussion(
    fixture.database,
  );
  const readers = await Promise.all([
    fixture.createAccount(),
    fixture.createAccount(),
  ]);
  const later = await fixture.createAccount();
  const pending = await fixture.createAccount({
    status: "PENDING_VERIFICATION",
    emailVerifiedAt: null,
  });
  await fixture.database.bookmark.createMany({
    data: [...readers, pending].map(({ id }) => ({
      userId: id,
      workId: work.id,
    })),
  });
  const command = { expectedVersion: 0, targetState: "published" } as const;
  const first = await publications.publishChapter(work.id, chapter.id, command);
  expect(first.transitioned).toBe(true);
  await fixture.database.bookmark.deleteMany({ where: { workId: work.id } });
  await fixture.database.bookmark.create({
    data: { workId: work.id, userId: later.id },
  });
  await expect(
    publications.publishChapter(work.id, chapter.id, command),
  ).resolves.toMatchObject({
    transitioned: false,
    publicationEventId: first.publicationEventId,
  });
  const notices = await fixture.database.notification.findMany({
    where: { destinationId: chapter.id },
  });
  expect(
    notices.map(({ recipientUserId }) => recipientUserId).toSorted(),
  ).toEqual(readers.map(({ id }) => id).toSorted());
  expect(
    notices.map(({ eventId, sourceType }) => ({ eventId, sourceType })),
  ).toEqual(
    readers.map(() => ({
      eventId: first.publicationEventId,
      sourceType: "chapter_publication",
    })),
  );
  expect(
    await fixture.database.publicationEvent.count({
      where: { chapterId: chapter.id },
    }),
  ).toBe(1);
});

it("rolls back publication when delivery fails and deduplicates the set-based writer on recovery", async () => {
  const { work, chapter, publications } = await prepareTextDiscussion(
    fixture.database,
  );
  const reader = await fixture.createAccount();
  await fixture.database.bookmark.create({
    data: { workId: work.id, userId: reader.id },
  });
  const publish = () =>
    publications.publishChapter(work.id, chapter.id, {
      expectedVersion: 0,
      targetState: "published",
    });
  await fixture.database.$executeRaw`
    ALTER TABLE notifications ADD CONSTRAINT phase_two_fixture_block_chapter_notice
    CHECK (source_type <> 'chapter_publication') NOT VALID
  `;
  try {
    await expect(publish()).rejects.toThrow(
      "phase_two_fixture_block_chapter_notice",
    );
    const saved = await fixture.database.chapter.findUniqueOrThrow({
      where: { id: chapter.id },
    });
    expect(saved).toMatchObject({
      publicationStatus: "DRAFT",
      version: 0,
      currentPublicationEventId: null,
    });
    expect(
      await fixture.database.publicationEvent.count({
        where: { chapterId: chapter.id },
      }),
    ).toBe(0);
    expect(
      await fixture.database.notification.count({
        where: { destinationId: chapter.id },
      }),
    ).toBe(0);
  } finally {
    await fixture.database.$executeRaw`
      ALTER TABLE notifications DROP CONSTRAINT phase_two_fixture_block_chapter_notice
    `;
  }
  const first = await publish();
  if (first.publicationEventId === null)
    throw new Error("Expected a committed publication event.");
  const existing = {
    workId: work.id,
    chapterId: chapter.id,
    eventId: first.publicationEventId,
  };
  await fixture.database.$transaction((transaction) =>
    writeChapterPublicationNotifications(transaction, existing),
  );
  expect(
    await fixture.database.publicationEvent.count({
      where: { chapterId: chapter.id },
    }),
  ).toBe(1);
  expect(
    await fixture.database.notification.count({
      where: { destinationId: chapter.id },
    }),
  ).toBe(1);
});
