import { createDatabaseClient, Prisma } from "@fury/database";
import { UserStatus } from "@fury/database";
import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { UnauthorizedException } from "../../core/errors/unauthorized.error.js";
import { ValidationException } from "../../core/errors/validation.error.js";
import { prepareWorkForPublication } from "../../test-support/content-publication-fixture.test-helper.js";
import {
  PublicationManagementService,
  WorkManagementService,
} from "../content/index.js";
import {
  classifyLibraryWriteFailure,
  LibraryWriteConflictException,
  LibraryWorkUnavailableException,
} from "./library.errors.js";
import { LibraryReadService } from "./library-read.service.js";
import { LibraryService } from "./library.service.js";

const databaseUrl = process.env["DATABASE_URL"];
if (databaseUrl === undefined) {
  throw new Error("The Testcontainers DATABASE_URL was not provided.");
}

const database = createDatabaseClient(databaseUrl);
const works = new WorkManagementService(database);
const publications = new PublicationManagementService(database, {
  currentTime: () => new Date(),
  createIdentifier: randomUUID,
});

let clock = new Date("2026-11-02T10:00:00.000Z");
const library = new LibraryService(database, {
  currentTime: () => new Date(clock),
});
const reads = new LibraryReadService(database);

const fixtureUserIds: string[] = [];
const fixtureActorIds: string[] = [];

const createReader = async (): Promise<string> => {
  const id = randomUUID();
  fixtureUserIds.push(id);
  await database.user.create({
    data: {
      id,
      email: `reader-${id}@example.test`,
      fullName: "Library Reader",
      passwordHash: "test-hash",
      role: "USER",
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
    },
  });
  return id;
};

const createEligibleWork = async (
  type: "manga" | "text-story" = "manga",
): Promise<string> => {
  const work = await works.createWork({
    title: "Library Work",
    slug: `library-${randomUUID()}`,
    type,
    storyStatus: "ongoing",
  });
  fixtureActorIds.push(await prepareWorkForPublication(database, work.id));
  await publications.publishWork(work.id, {
    expectedVersion: 0,
    targetState: "published",
  });
  return work.id;
};

const createDraftWork = async (): Promise<string> => {
  const work = await works.createWork({
    title: "Library Draft",
    slug: `library-draft-${randomUUID()}`,
    type: "manga",
    storyStatus: "ongoing",
  });
  fixtureActorIds.push(await prepareWorkForPublication(database, work.id));
  return work.id;
};

const countBookmarks = async (
  userId: string,
  workId: string,
): Promise<number> => database.bookmark.count({ where: { userId, workId } });

const slugOf = async (workId: string): Promise<string> => {
  const work = await database.work.findUniqueOrThrow({ where: { id: workId } });
  return work.slug;
};

const installFailingInsertTrigger = async (
  table: "bookmarks" | "work_ratings",
): Promise<void> => {
  await database.$executeRawUnsafe(`
    CREATE OR REPLACE FUNCTION fail_test_library_insert() RETURNS trigger AS $$
    BEGIN
      RAISE EXCEPTION 'deliberate library write failure';
    END;
    $$ LANGUAGE plpgsql;
  `);
  await database.$executeRawUnsafe(
    `CREATE TRIGGER fail_test_library_insert_trigger AFTER INSERT ON ${table} FOR EACH ROW EXECUTE FUNCTION fail_test_library_insert()`,
  );
};

const removeFailingInsertTrigger = async (
  table: "bookmarks" | "work_ratings",
): Promise<void> => {
  await database.$executeRawUnsafe(
    "DROP TRIGGER fail_test_library_insert_trigger ON " + table,
  );
  await database.$executeRawUnsafe("DROP FUNCTION fail_test_library_insert()");
};

/**
 * Holds the row lock of a Work or an account so that the operations under test
 * queue behind it in a known order. The holder resolves only after the lock is
 * really taken, and the release is explicit, so the coordination never depends on
 * a sleep or on a guess about scheduling.
 */
const holdRowLock = async (
  table: "works" | "users",
  id: string,
): Promise<Readonly<{ release: () => void; finished: Promise<void> }>> => {
  let signalReady: () => void = () => {};
  let signalRelease: () => void = () => {};
  const ready = new Promise<void>((resolve) => {
    signalReady = resolve;
  });
  const released = new Promise<void>((resolve) => {
    signalRelease = resolve;
  });
  const finished = database.$transaction(
    async (transaction) => {
      await transaction.$queryRaw`
        SELECT "id" FROM ${Prisma.raw(table)} WHERE "id" = ${id}::uuid FOR UPDATE
      `;
      signalReady();
      await released;
    },
    { timeout: 60_000 },
  );
  await ready;
  return { release: signalRelease, finished };
};

/**
 * Counts the transactions that are queued behind a held lock. The count is read from
 * the real activity of PostgreSQL, so it proves the queue instead of assuming one.
 * A row-lock waiter reports either a tuple or a transaction wait, so the count
 * covers both.
 */
const suspendAccount = async (userId: string): Promise<void> => {
  await database.$transaction(async (transaction) => {
    await transaction.$queryRaw`
      UPDATE "users"
      SET "status" = 'SUSPENDED', "updated_at" = now()
      WHERE "id" = ${userId}::uuid
    `;
  });
};

const countQueuedWaiters = async (): Promise<number> => {
  const rows = await database.$queryRaw<{ waiting: number }[]>`
    SELECT count(*)::int AS "waiting"
    FROM pg_stat_activity
    WHERE "datname" = current_database()
      AND "wait_event_type" = 'Lock'
      AND "pid" <> pg_backend_pid()
  `;
  return rows[0]?.waiting ?? 0;
};

/**
 * Waits until the expected number of transactions are queued behind the held lock.
 * The baseline keeps an unrelated waiter from being counted as one of ours.
 */
const waitForQueuedWaiters = async (
  baseline: number,
  expected: number,
): Promise<void> => {
  for (let attempt = 0; attempt < 600; attempt += 1) {
    if ((await countQueuedWaiters()) >= expected) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error(
    `Expected ${String(expected - baseline)} queued lock waiters, but they did not arrive.`,
  );
};

const truncateOwnedFixtures = async (): Promise<void> => {
  await database.$executeRawUnsafe(
    "TRUNCATE community_command_receipts, community_moderation_events, community_comment_reports, community_comment_likes, community_comments, media_reference_events, media_references, upload_attempts, gift_bulk_targets, gift_bulk_operations, starter_gift_receipts, gift_grant_commands, gift_grants, user_appearance_selections, account_appearance_slots, account_avatar_bindings, gift_designs, notifications, media_assets, publication_events, chapter_pages, chapters, work_tags, work_categories, categories, bookmarks, work_ratings, reading_progress, chapter_opens, works",
  );
};

afterAll(async () => {
  await truncateOwnedFixtures();
  await database.user.deleteMany({
    where: { id: { in: [...fixtureUserIds, ...fixtureActorIds] } },
  });
  await database.$disconnect();
});

describe("LibraryService bookmarks with PostgreSQL", () => {
  beforeEach(async () => {
    clock = new Date("2026-11-02T10:00:00.000Z");
    await truncateOwnedFixtures();
  });

  it("saves one bookmark and preserves its original date on a duplicate save", async () => {
    const readerId = await createReader();
    const workId = await createEligibleWork();

    const first = await library.saveBookmark(readerId, workId);
    expect(first).toEqual({
      workId,
      bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
    });
    await expect(countBookmarks(readerId, workId)).resolves.toBe(1);

    clock = new Date("2026-11-03T10:00:00.000Z");
    const duplicate = await library.saveBookmark(readerId, workId);
    expect(duplicate).toEqual({
      workId,
      bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
    });
    await expect(countBookmarks(readerId, workId)).resolves.toBe(1);
  });

  it("removes the bookmark and reports the same absent outcome when it is already gone", async () => {
    const readerId = await createReader();
    const workId = await createEligibleWork();
    await library.saveBookmark(readerId, workId);

    const removed = await library.removeBookmark(readerId, workId);
    expect(removed).toEqual({ workId, bookmark: null });
    await expect(countBookmarks(readerId, workId)).resolves.toBe(0);

    const repeated = await library.removeBookmark(readerId, workId);
    expect(repeated).toEqual({ workId, bookmark: null });
    await expect(countBookmarks(readerId, workId)).resolves.toBe(0);
  });

  it("gives a re-saved bookmark a new date after a confirmed removal", async () => {
    const readerId = await createReader();
    const workId = await createEligibleWork();
    await library.saveBookmark(readerId, workId);
    await library.removeBookmark(readerId, workId);

    clock = new Date("2026-11-05T10:00:00.000Z");
    const resaved = await library.saveBookmark(readerId, workId);
    expect(resaved).toEqual({
      workId,
      bookmark: { savedAt: "2026-11-05T10:00:00.000Z" },
    });
    await expect(countBookmarks(readerId, workId)).resolves.toBe(1);
  });

  it("removes only the caller's own bookmark and leaves another account's relation", async () => {
    const ownerId = await createReader();
    const otherId = await createReader();
    const workId = await createEligibleWork();
    await library.saveBookmark(ownerId, workId);
    await library.saveBookmark(otherId, workId);

    await library.removeBookmark(ownerId, workId);
    await expect(countBookmarks(ownerId, workId)).resolves.toBe(0);
    await expect(countBookmarks(otherId, workId)).resolves.toBe(1);
  });

  it("reports the same absent outcome for an unknown Work removal", async () => {
    const readerId = await createReader();
    const unknownWorkId = randomUUID();

    await expect(
      library.removeBookmark(readerId, unknownWorkId),
    ).resolves.toEqual({ workId: unknownWorkId, bookmark: null });
  });

  it("refuses to save a Work that is not publicly eligible", async () => {
    const readerId = await createReader();
    const draftWorkId = await createDraftWork();

    await expect(
      library.saveBookmark(readerId, draftWorkId),
    ).rejects.toBeInstanceOf(LibraryWorkUnavailableException);
    await expect(
      library.saveBookmark(readerId, randomUUID()),
    ).rejects.toBeInstanceOf(LibraryWorkUnavailableException);
    await expect(countBookmarks(readerId, draftWorkId)).resolves.toBe(0);
  });

  it("refuses a write from an account that is no longer active", async () => {
    const readerId = await createReader();
    const workId = await createEligibleWork();
    await database.user.update({
      where: { id: readerId },
      data: { status: UserStatus.SUSPENDED },
    });

    await expect(library.saveBookmark(readerId, workId)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(countBookmarks(readerId, workId)).resolves.toBe(0);
  });

  it("keeps a bookmark for a text Work independent of its Chapter state", async () => {
    const readerId = await createReader();
    const workId = await createEligibleWork("text-story");

    const saved = await library.saveBookmark(readerId, workId);
    expect(saved.bookmark.savedAt).toBe("2026-11-02T10:00:00.000Z");
    await expect(countBookmarks(readerId, workId)).resolves.toBe(1);
    await expect(library.removeBookmark(readerId, workId)).resolves.toEqual({
      workId,
      bookmark: null,
    });
  });

  it("classifies a real duplicate bookmark write against the relation's own primary key", async () => {
    const readerId = await createReader();
    const workId = await createEligibleWork();
    await database.bookmark.create({ data: { userId: readerId, workId } });

    let captured: unknown = null;
    try {
      await database.bookmark.create({ data: { userId: readerId, workId } });
    } catch (error: unknown) {
      captured = error;
    }

    expect(classifyLibraryWriteFailure(captured, "bookmark")).toEqual({
      kind: "same-target-replay",
      constraint: "bookmarks_pkey",
    });
    expect(classifyLibraryWriteFailure(captured, "workRating")).toEqual({
      kind: "unexpected",
      constraint: "bookmarks_pkey",
    });
  });
});

describe("LibraryService ratings with PostgreSQL", () => {
  beforeEach(async () => {
    clock = new Date("2026-11-02T10:00:00.000Z");
    await truncateOwnedFixtures();
  });

  it("accepts the editable score bounds and rejects every other score", async () => {
    const readerId = await createReader();
    const workId = await createEligibleWork();

    const lowest = await library.setRating(readerId, workId, 1);
    expect(lowest).toEqual({
      workId,
      rating: { score: 1 },
      aggregate: { count: 1, average: 1 },
    });

    const highest = await library.setRating(readerId, workId, 5);
    expect(highest).toEqual({
      workId,
      rating: { score: 5 },
      aggregate: { count: 1, average: 5 },
    });

    for (const score of [0, 6, -1, 2.5]) {
      await expect(
        library.setRating(readerId, workId, score),
      ).rejects.toBeInstanceOf(ValidationException);
    }
    await expect(
      database.workRating.count({ where: { userId: readerId, workId } }),
    ).resolves.toBe(1);
  });

  it("keeps one retained current vote and never creates an implicit Bookmark", async () => {
    const readerId = await createReader();
    const workId = await createEligibleWork();

    await library.setRating(readerId, workId, 4);
    await expect(
      database.bookmark.count({ where: { userId: readerId, workId } }),
    ).resolves.toBe(0);

    const replay = await library.setRating(readerId, workId, 4);
    expect(replay).toEqual({
      workId,
      rating: { score: 4 },
      aggregate: { count: 1, average: 4 },
    });
    await expect(
      database.workRating.count({ where: { userId: readerId, workId } }),
    ).resolves.toBe(1);

    const replaced = await library.setRating(readerId, workId, 2);
    expect(replaced).toEqual({
      workId,
      rating: { score: 2 },
      aggregate: { count: 1, average: 2 },
    });
    await expect(
      database.workRating.count({ where: { userId: readerId, workId } }),
    ).resolves.toBe(1);
  });

  it("keeps the original timestamps of a same-score replay", async () => {
    const readerId = await createReader();
    const workId = await createEligibleWork();
    await library.setRating(readerId, workId, 3);
    const original = await database.workRating.findUniqueOrThrow({
      where: { userId_workId: { userId: readerId, workId } },
    });

    clock = new Date("2026-11-09T10:00:00.000Z");
    await library.setRating(readerId, workId, 3);
    const replayed = await database.workRating.findUniqueOrThrow({
      where: { userId_workId: { userId: readerId, workId } },
    });

    expect(replayed.createdAt).toEqual(original.createdAt);
    expect(replayed.updatedAt).toEqual(original.updatedAt);
  });

  it("replaces the single vote when the score changes", async () => {
    const readerId = await createReader();
    const workId = await createEligibleWork();
    await library.setRating(readerId, workId, 5);
    const original = await database.workRating.findUniqueOrThrow({
      where: { userId_workId: { userId: readerId, workId } },
    });

    await library.setRating(readerId, workId, 1);
    const replaced = await database.workRating.findUniqueOrThrow({
      where: { userId_workId: { userId: readerId, workId } },
    });

    expect(replaced.score).toBe(1);
    expect(replaced.createdAt).toEqual(original.createdAt);
    await expect(
      database.workRating.count({ where: { userId: readerId, workId } }),
    ).resolves.toBe(1);
  });

  it("refuses a rating for a Work that is not publicly eligible", async () => {
    const readerId = await createReader();
    const draftWorkId = await createDraftWork();

    await expect(
      library.setRating(readerId, draftWorkId, 3),
    ).rejects.toBeInstanceOf(LibraryWorkUnavailableException);
    await expect(
      library.setRating(readerId, randomUUID(), 3),
    ).rejects.toBeInstanceOf(LibraryWorkUnavailableException);
  });
});

describe("LibraryService withdrawal ordering with PostgreSQL", () => {
  beforeEach(async () => {
    clock = new Date("2026-11-02T10:00:00.000Z");
    await truncateOwnedFixtures();
  });

  it("denies a new save when the withdrawal wins", async () => {
    const readerId = await createReader();
    const workId = await createEligibleWork();

    await publications.publishWork(workId, {
      expectedVersion: 1,
      targetState: "draft",
    });

    await expect(library.saveBookmark(readerId, workId)).rejects.toBeInstanceOf(
      LibraryWorkUnavailableException,
    );
    await expect(library.setRating(readerId, workId, 4)).rejects.toBeInstanceOf(
      LibraryWorkUnavailableException,
    );
    await expect(countBookmarks(readerId, workId)).resolves.toBe(0);
    await expect(
      database.workRating.count({ where: { userId: readerId, workId } }),
    ).resolves.toBe(0);
  });

  it("retains an existing relation when the personal write wins", async () => {
    const readerId = await createReader();
    const workId = await createEligibleWork();
    await library.saveBookmark(readerId, workId);
    await library.setRating(readerId, workId, 4);

    await publications.publishWork(workId, {
      expectedVersion: 1,
      targetState: "draft",
    });

    await expect(countBookmarks(readerId, workId)).resolves.toBe(1);
    await expect(
      database.workRating.count({ where: { userId: readerId, workId } }),
    ).resolves.toBe(1);

    const state = await reads.getWorkStateById(readerId, workId);
    expect(state).toEqual({
      workId,
      availability: "unavailable",
      bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
      rating: { score: 4 },
    });
  });

  it("proves that a withdrawal ordered first denies the competing save", async () => {
    const readerId = await createReader();
    const workId = await createEligibleWork();
    const baseline = await countQueuedWaiters();

    const holder = await holdRowLock("works", workId);
    const withdrawal = publications.publishWork(workId, {
      expectedVersion: 1,
      targetState: "draft",
    });
    await waitForQueuedWaiters(baseline, baseline + 1);
    const save = library.saveBookmark(readerId, workId);
    await waitForQueuedWaiters(baseline, baseline + 2);
    holder.release();
    await holder.finished;

    const results = await Promise.allSettled([withdrawal, save]);
    const [withdrawalResult, saveResult] = results;
    expect(withdrawalResult.status).toBe("fulfilled");
    expect(saveResult.status).toBe("rejected");
    expect(
      saveResult.status === "rejected" ? saveResult.reason : null,
    ).toBeInstanceOf(LibraryWorkUnavailableException);
    await expect(countBookmarks(readerId, workId)).resolves.toBe(0);
  });

  it("proves that a save ordered first is retained when the withdrawal follows", async () => {
    const readerId = await createReader();
    const workId = await createEligibleWork();
    const baseline = await countQueuedWaiters();

    const holder = await holdRowLock("works", workId);
    const save = library.saveBookmark(readerId, workId);
    await waitForQueuedWaiters(baseline, baseline + 1);
    const withdrawal = publications.publishWork(workId, {
      expectedVersion: 1,
      targetState: "draft",
    });
    await waitForQueuedWaiters(baseline, baseline + 2);
    holder.release();
    await holder.finished;

    const results = await Promise.allSettled([save, withdrawal]);
    const [firstResult, secondResult] = results;
    expect(firstResult.status).toBe("fulfilled");
    expect(secondResult.status).toBe("fulfilled");
    await expect(countBookmarks(readerId, workId)).resolves.toBe(1);

    const work = await database.work.findUniqueOrThrow({
      where: { id: workId },
    });
    expect(work.publicationStatus).toBe("DRAFT");
    const state = await reads.getWorkStateById(readerId, workId);
    expect(state).toEqual({
      workId,
      availability: "unavailable",
      bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
      rating: null,
    });
  });

  it("proves that a withdrawal ordered first denies the competing rating", async () => {
    const readerId = await createReader();
    const workId = await createEligibleWork();
    const baseline = await countQueuedWaiters();

    const holder = await holdRowLock("works", workId);
    const withdrawal = publications.publishWork(workId, {
      expectedVersion: 1,
      targetState: "draft",
    });
    await waitForQueuedWaiters(baseline, baseline + 1);
    const rating = library.setRating(readerId, workId, 5);
    await waitForQueuedWaiters(baseline, baseline + 2);
    holder.release();
    await holder.finished;

    const results = await Promise.allSettled([withdrawal, rating]);
    const [withdrawalResult, ratingResult] = results;
    expect(withdrawalResult.status).toBe("fulfilled");
    expect(ratingResult.status).toBe("rejected");
    expect(
      ratingResult.status === "rejected" ? ratingResult.reason : null,
    ).toBeInstanceOf(LibraryWorkUnavailableException);
    await expect(
      database.workRating.count({ where: { userId: readerId, workId } }),
    ).resolves.toBe(0);
  });

  it("proves that a rating ordered first is retained when the withdrawal follows", async () => {
    const readerId = await createReader();
    const workId = await createEligibleWork();
    const baseline = await countQueuedWaiters();

    const holder = await holdRowLock("works", workId);
    const rating = library.setRating(readerId, workId, 5);
    await waitForQueuedWaiters(baseline, baseline + 1);
    const withdrawal = publications.publishWork(workId, {
      expectedVersion: 1,
      targetState: "draft",
    });
    await waitForQueuedWaiters(baseline, baseline + 2);
    holder.release();
    await holder.finished;

    const results = await Promise.allSettled([rating, withdrawal]);
    const [firstResult, secondResult] = results;
    expect(firstResult.status).toBe("fulfilled");
    expect(secondResult.status).toBe("fulfilled");
    await expect(
      database.workRating.count({ where: { userId: readerId, workId } }),
    ).resolves.toBe(1);

    const work = await database.work.findUniqueOrThrow({
      where: { id: workId },
    });
    expect(work.publicationStatus).toBe("DRAFT");
    const state = await reads.getWorkStateById(readerId, workId);
    expect(state).toEqual({
      workId,
      availability: "unavailable",
      bookmark: null,
      rating: { score: 5 },
    });
  });

  it("proves that a suspension ordered first denies the competing save", async () => {
    const readerId = await createReader();
    const workId = await createEligibleWork();
    const baseline = await countQueuedWaiters();

    const holder = await holdRowLock("users", readerId);
    const suspension = suspendAccount(readerId);
    await waitForQueuedWaiters(baseline, baseline + 1);
    const save = library.saveBookmark(readerId, workId);
    await waitForQueuedWaiters(baseline, baseline + 2);
    holder.release();
    await holder.finished;

    const results = await Promise.allSettled([suspension, save]);
    const [suspensionResult, saveResult] = results;
    expect(suspensionResult.status).toBe("fulfilled");
    expect(saveResult.status).toBe("rejected");
    expect(
      saveResult.status === "rejected" ? saveResult.reason : null,
    ).toBeInstanceOf(UnauthorizedException);
    await expect(countBookmarks(readerId, workId)).resolves.toBe(0);
  });

  it("proves that a save ordered first is retained when the suspension follows", async () => {
    const readerId = await createReader();
    const workId = await createEligibleWork();
    const baseline = await countQueuedWaiters();

    const holder = await holdRowLock("users", readerId);
    const save = library.saveBookmark(readerId, workId);
    await waitForQueuedWaiters(baseline, baseline + 1);
    const suspension = suspendAccount(readerId);
    await waitForQueuedWaiters(baseline, baseline + 2);
    holder.release();
    await holder.finished;

    const results = await Promise.allSettled([save, suspension]);
    const [firstResult, secondResult] = results;
    expect(firstResult.status).toBe("fulfilled");
    expect(secondResult.status).toBe("fulfilled");
    await expect(countBookmarks(readerId, workId)).resolves.toBe(1);

    const owner = await database.user.findUniqueOrThrow({
      where: { id: readerId },
    });
    expect(owner.status).toBe(UserStatus.SUSPENDED);
  });

  it("proves that a save ordered first is reversed by the removal that follows", async () => {
    const readerId = await createReader();
    const workId = await createEligibleWork();
    const baseline = await countQueuedWaiters();

    const holder = await holdRowLock("works", workId);
    const save = library.saveBookmark(readerId, workId);
    await waitForQueuedWaiters(baseline, baseline + 1);
    const removal = library.removeBookmark(readerId, workId);
    await waitForQueuedWaiters(baseline, baseline + 2);
    holder.release();
    await holder.finished;

    const results = await Promise.allSettled([save, removal]);
    const [firstResult, secondResult] = results;
    expect(firstResult.status).toBe("fulfilled");
    expect(secondResult.status).toBe("fulfilled");
    await expect(countBookmarks(readerId, workId)).resolves.toBe(0);
  });

  it("proves that a removal ordered first is reversed by the save that follows", async () => {
    const readerId = await createReader();
    const workId = await createEligibleWork();
    await library.saveBookmark(readerId, workId);
    const baseline = await countQueuedWaiters();

    const holder = await holdRowLock("works", workId);
    const removal = library.removeBookmark(readerId, workId);
    await waitForQueuedWaiters(baseline, baseline + 1);
    const save = library.saveBookmark(readerId, workId);
    await waitForQueuedWaiters(baseline, baseline + 2);
    holder.release();
    await holder.finished;

    const results = await Promise.allSettled([removal, save]);
    const [firstResult, secondResult] = results;
    expect(firstResult.status).toBe("fulfilled");
    expect(secondResult.status).toBe("fulfilled");
    await expect(countBookmarks(readerId, workId)).resolves.toBe(1);
  });

  it("still lets the owner remove a retained relation after the withdrawal", async () => {
    const readerId = await createReader();
    const workId = await createEligibleWork();
    await library.saveBookmark(readerId, workId);
    await publications.publishWork(workId, {
      expectedVersion: 1,
      targetState: "draft",
    });

    await expect(library.removeBookmark(readerId, workId)).resolves.toEqual({
      workId,
      bookmark: null,
    });
    await expect(countBookmarks(readerId, workId)).resolves.toBe(0);
  });

  it("rolls back a save when the database fails after the write", async () => {
    const readerId = await createReader();
    const workId = await createEligibleWork();
    await installFailingInsertTrigger("bookmarks");

    try {
      await expect(
        library.saveBookmark(readerId, workId),
      ).rejects.toBeDefined();
    } finally {
      await removeFailingInsertTrigger("bookmarks");
    }

    await expect(countBookmarks(readerId, workId)).resolves.toBe(0);
  });

  it("rolls back a rating when the database fails after the write", async () => {
    const readerId = await createReader();
    const workId = await createEligibleWork();
    await installFailingInsertTrigger("work_ratings");

    try {
      await expect(
        library.setRating(readerId, workId, 4),
      ).rejects.toBeDefined();
    } finally {
      await removeFailingInsertTrigger("work_ratings");
    }

    await expect(
      database.workRating.count({ where: { userId: readerId, workId } }),
    ).resolves.toBe(0);
  });

  it("resolves a concurrent account suspension and write into one consistent order", async () => {
    const readerId = await createReader();
    const workId = await createEligibleWork();

    const results = await Promise.allSettled([
      database.user.update({
        where: { id: readerId },
        data: { status: UserStatus.SUSPENDED },
      }),
      library.saveBookmark(readerId, workId),
    ]);

    const save = results.at(1);
    const bookmarks = await countBookmarks(readerId, workId);
    if (save?.status === "fulfilled") {
      expect(bookmarks).toBe(1);
    } else {
      expect(save?.reason).toBeInstanceOf(UnauthorizedException);
      expect(bookmarks).toBe(0);
    }
  });
});

describe("LibraryService competing writes with PostgreSQL", () => {
  it("leaves exactly one bookmark when the same account saves concurrently", async () => {
    const readerId = await createReader();
    const workId = await createEligibleWork();

    const results = await Promise.allSettled([
      library.saveBookmark(readerId, workId),
      library.saveBookmark(readerId, workId),
    ]);
    const fulfilled = results.filter((result) => result.status === "fulfilled");
    expect(fulfilled.length).toBeGreaterThanOrEqual(1);

    const rows = await database.bookmark.findMany({
      where: { userId: readerId, workId },
    });
    expect(rows).toHaveLength(1);
  });

  it("keeps one current vote when the same account votes concurrently with different scores", async () => {
    const readerId = await createReader();
    const workId = await createEligibleWork();

    const results = await Promise.allSettled([
      library.setRating(readerId, workId, 1),
      library.setRating(readerId, workId, 5),
    ]);
    const rejected = results.filter((result) => result.status === "rejected");
    for (const failure of rejected) {
      expect(failure.reason).toBeInstanceOf(LibraryWriteConflictException);
    }

    const rows = await database.workRating.findMany({
      where: { userId: readerId, workId },
    });
    expect(rows).toHaveLength(1);
    const committedScore = rows.reduce((total, row) => total + row.score, 0);
    expect([1, 5]).toContain(committedScore);

    const aggregate = await reads.getPublicRatingSummary(await slugOf(workId));
    expect(aggregate.aggregate.count).toBe(1);
    expect(aggregate.aggregate.average).toBe(committedScore);
  });

  it("keeps one current vote when the same account repeats the same score concurrently", async () => {
    const readerId = await createReader();
    const workId = await createEligibleWork();

    await Promise.allSettled([
      library.setRating(readerId, workId, 4),
      library.setRating(readerId, workId, 4),
    ]);

    const rows = await database.workRating.findMany({
      where: { userId: readerId, workId },
    });
    expect(rows).toHaveLength(1);
    const committedScore = rows.reduce((total, row) => total + row.score, 0);
    expect(committedScore).toBe(4);

    const aggregate = await reads.getPublicRatingSummary(await slugOf(workId));
    expect(aggregate.aggregate).toEqual({ count: 1, average: 4 });
  });

  it("keeps both accounts' votes and an aggregate that matches the committed rows", async () => {
    const firstReaderId = await createReader();
    const secondReaderId = await createReader();
    const workId = await createEligibleWork();

    const results = await Promise.allSettled([
      library.setRating(firstReaderId, workId, 1),
      library.setRating(secondReaderId, workId, 5),
    ]);
    const rejected = results.filter((result) => result.status === "rejected");
    for (const failure of rejected) {
      expect(failure.reason).toBeInstanceOf(LibraryWriteConflictException);
    }

    const rows = await database.workRating.findMany({
      where: { workId },
      orderBy: { userId: "asc" },
    });
    expect(rows).toHaveLength(2);
    const committedTotal = rows.reduce((total, row) => total + row.score, 0);

    const aggregate = await reads.getPublicRatingSummary(await slugOf(workId));
    expect(aggregate.aggregate.count).toBe(rows.length);
    expect(aggregate.aggregate.average).toBe(committedTotal / rows.length);
  });

  it("keeps each account's own committed vote when both accounts update concurrently", async () => {
    const firstReaderId = await createReader();
    const secondReaderId = await createReader();
    const workId = await createEligibleWork();
    await library.setRating(firstReaderId, workId, 3);
    await library.setRating(secondReaderId, workId, 3);

    const results = await Promise.allSettled([
      library.setRating(firstReaderId, workId, 5),
      library.setRating(secondReaderId, workId, 1),
    ]);
    const rejected = results.filter((result) => result.status === "rejected");
    for (const failure of rejected) {
      expect(failure.reason).toBeInstanceOf(LibraryWriteConflictException);
    }

    const rows = await database.workRating.findMany({
      where: { workId },
      orderBy: { userId: "asc" },
    });
    expect(rows).toHaveLength(2);
    const committedScores = rows.map((row) => row.score);
    expect(committedScores.every((score) => score === 1 || score === 5)).toBe(
      true,
    );
    const committedTotal = committedScores.reduce(
      (total, score) => total + score,
      0,
    );

    const aggregate = await reads.getPublicRatingSummary(await slugOf(workId));
    expect(aggregate.aggregate.count).toBe(2);
    expect(aggregate.aggregate.average).toBe(committedTotal / 2);
  });
});
