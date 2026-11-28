import { randomUUID } from "node:crypto";

import { createDatabaseClient, Prisma } from "@fury/database";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { prepareWorkForPublication } from "../../test-support/content-publication-fixture.test-helper.js";
import { lockDiscussionTargetAuthority } from "../content/content.queries.js";
import {
  ChapterManagementService,
  PublicationManagementService,
  WorkManagementService,
} from "../content/index.js";
import {
  findReaderEligibleChapter,
  findReaderEligibleChapterById,
  findReaderEligibleWork,
  findReaderNeighborChapter,
  findReaderProgress,
  findReaderVisit,
  listReaderChapterPages,
  listReaderProgressByAcceptedOrder,
} from "./reader.queries.js";

const databaseUrl = process.env["DATABASE_URL"];
if (databaseUrl === undefined) {
  throw new Error("The Testcontainers DATABASE_URL was not provided.");
}

const database = createDatabaseClient(databaseUrl);
const works = new WorkManagementService(database);
const chapters = new ChapterManagementService(database);
const publications = new PublicationManagementService(database, {
  currentTime: () => new Date(),
  createIdentifier: randomUUID,
});

const fixtureUserIds: string[] = [];
const fixtureActorIds: string[] = [];
let chapterActorId: string;

beforeAll(async () => {
  chapterActorId = randomUUID();
  fixtureUserIds.push(chapterActorId);
  await database.user.create({
    data: {
      id: chapterActorId,
      email: `reader-chapter-${chapterActorId}@example.test`,
      fullName: "Reader Chapter Admin",
      passwordHash: "test-hash",
      role: "ADMIN",
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
    },
  });
});

afterAll(async () => {
  await truncateOwnedFixtures();
  await database.user.deleteMany({
    where: { id: { in: [...fixtureUserIds, ...fixtureActorIds] } },
  });
});

const truncateOwnedFixtures = async (): Promise<void> => {
  await database.$executeRawUnsafe(
    "TRUNCATE community_command_receipts, community_moderation_events, community_comment_reports, community_comment_likes, community_comments, media_reference_events, media_references, upload_attempts, gift_bulk_targets, gift_bulk_operations, starter_gift_receipts, gift_grant_commands, gift_grants, user_appearance_selections, account_appearance_slots, account_avatar_bindings, gift_designs, notifications, media_assets, publication_events, chapter_pages, chapters, work_tags, work_categories, categories, bookmarks, work_ratings, reading_progress, chapter_opens, works",
  );
};

const createPageAsset = async (): Promise<string> => {
  const asset = await database.mediaAsset.create({
    data: {
      mediaClass: "CHAPTER_PAGE",
      scope: "ADMIN",
      uploadedByUserId: chapterActorId,
      relativeKey: `reader-${randomUUID()}`,
      contentType: "image/webp",
      byteLength: 100,
      width: 10,
      height: 10,
      sha256: "a".repeat(64),
      status: "AVAILABLE",
      availableAt: new Date(),
    },
  });
  return asset.id;
};

const createReader = async (): Promise<string> => {
  const id = randomUUID();
  fixtureUserIds.push(id);
  await database.user.create({
    data: {
      id,
      email: `reader-${id}@example.test`,
      fullName: "Reader",
      passwordHash: "test-hash",
      role: "USER",
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
    },
  });
  return id;
};

const createEligibleWork = async (): Promise<{ id: string; slug: string }> => {
  const work = await works.createWork({
    title: "Reader Work",
    slug: `reader-${randomUUID()}`,
    type: "manga",
    storyStatus: "ongoing",
  });
  fixtureActorIds.push(await prepareWorkForPublication(database, work.id));
  await publications.publishWork(work.id, {
    expectedVersion: 0,
    targetState: "published",
  });
  return { id: work.id, slug: work.slug };
};

const createPublishedChapter = async (
  workId: string,
  number: number,
  assetId: string,
): Promise<{ id: string }> => {
  const chapter = await chapters.createChapter(
    workId,
    {
      number,
      title: `Reader Chapter ${String(number)}`,
      pages: [{ assetId }],
    },
    chapterActorId,
  );
  await publications.publishChapter(workId, chapter.id, {
    expectedVersion: 0,
    targetState: "published",
  });
  return { id: chapter.id };
};

describe("Reader queries with PostgreSQL", () => {
  beforeEach(async () => {
    await truncateOwnedFixtures();
  });

  it("finds an eligible Work and its eligible Chapter", async () => {
    const work = await createEligibleWork();
    const chapter = await createPublishedChapter(
      work.id,
      1,
      await createPageAsset(),
    );

    const eligibleWork = await findReaderEligibleWork(database, work.slug);
    expect(eligibleWork?.id).toBe(work.id);

    const eligibleChapter = await findReaderEligibleChapter(
      database,
      work.id,
      1,
    );
    expect(eligibleChapter?.id).toBe(chapter.id);
    expect(eligibleChapter?.textContent).toBeNull();
  });

  it("does not find a Work or a Chapter that is not published", async () => {
    const work = await createEligibleWork();
    await createPublishedChapter(work.id, 1, await createPageAsset());
    await publications.publishWork(work.id, {
      expectedVersion: 1,
      targetState: "draft",
    });

    expect(await findReaderEligibleWork(database, work.slug)).toBeNull();
    expect(await findReaderEligibleChapter(database, work.id, 1)).toBeNull();
  });

  it("waits for a contested Chapter withdrawal and rechecks the exact discussion target", async () => {
    const work = await createEligibleWork();
    const chapter = await createPublishedChapter(
      work.id,
      1,
      await createPageAsset(),
    );
    const sibling = await createPublishedChapter(
      work.id,
      2,
      await createPageAsset(),
    );
    const otherWork = await createEligibleWork();
    let signalWithdrawn!: (pid: number) => void;
    let releaseWithdrawal!: () => void;
    const withdrawn = new Promise<number>((resolve) => {
      signalWithdrawn = resolve;
    });
    const released = new Promise<void>((resolve) => {
      releaseWithdrawal = resolve;
    });
    const transactionOptions = {
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      timeout: 10_000,
    };

    const withdrawal = database.$transaction(async (transaction) => {
      await transaction.chapter.update({
        where: { id: chapter.id },
        data: {
          publicationStatus: "DRAFT",
          publishedAt: null,
          currentPublicationEventId: null,
          version: { increment: 1 },
        },
      });
      const [backend] = await transaction.$queryRaw<{ pid: number }[]>`
        SELECT pg_backend_pid() AS pid
      `;
      if (backend === undefined)
        throw new Error("Missing withdrawal backend PID.");
      signalWithdrawn(backend.pid);
      await released;
    }, transactionOptions);

    const withdrawalPid = await Promise.race([
      withdrawn,
      withdrawal.then(() => {
        throw new Error("Withdrawal ended before the target was contested.");
      }),
    ]);
    const discussion = database.$transaction(async (transaction) => {
      await lockDiscussionTargetAuthority(transaction, work.id, {
        id: chapter.id,
      });
      return findReaderEligibleChapterById(transaction, chapter.id);
    }, transactionOptions);
    const discussionOutcome = discussion.then(
      (eligibleChapter) => ({ eligibleChapter }),
      (error: unknown) => ({ error }),
    );

    try {
      await expect(
        database.$transaction(async (transaction) => {
          // The other Work must never acquire a lock on this Chapter UUID.
          await transaction.$executeRaw`SET LOCAL lock_timeout = '1s'`;
          await lockDiscussionTargetAuthority(transaction, otherWork.id, {
            id: chapter.id,
          });
        }, transactionOptions),
      ).resolves.toBeUndefined();
      await expect
        .poll(
          async () => {
            const [activity] = await database.$queryRaw<{ blocked: boolean }[]>`
          SELECT EXISTS (
            SELECT 1 FROM pg_stat_activity
            WHERE ${withdrawalPid} = ANY(pg_blocking_pids(pid))
          ) AS blocked
        `;
            return activity?.blocked;
          },
          { timeout: 4_000 },
        )
        .toBe(true);
    } finally {
      releaseWithdrawal();
      await Promise.all([withdrawal, discussionOutcome]);
    }

    expect(await discussionOutcome).toEqual({ eligibleChapter: null });
    expect(await findReaderEligibleWork(database, work.slug)).toMatchObject({
      id: work.id,
    });
    expect(
      await findReaderEligibleChapterById(database, sibling.id),
    ).toMatchObject({ id: sibling.id });
    expect(await database.chapterOpen.count()).toBe(0);
    expect(await database.readingProgress.count()).toBe(0);
  });

  it("reads the ordered active pages of an eligible Chapter", async () => {
    const work = await createEligibleWork();
    const chapter = await createPublishedChapter(
      work.id,
      1,
      await createPageAsset(),
    );

    const pages = await listReaderChapterPages(database, chapter.id);
    expect(pages).toHaveLength(1);
    expect(pages[0]?.mediaReferences[0]?.asset.width).toBe(10);
    expect(pages[0]?.mediaReferences[0]?.asset.byteLength).toBe(100);
  });

  it("reads the eligible neighbours and skips a Chapter that is not eligible", async () => {
    const work = await createEligibleWork();
    await createPublishedChapter(work.id, 1, await createPageAsset());
    await createPublishedChapter(work.id, 2, await createPageAsset());
    const third = await createPublishedChapter(
      work.id,
      3,
      await createPageAsset(),
    );
    await publications.publishChapter(work.id, third.id, {
      expectedVersion: 1,
      targetState: "draft",
    });

    const next = await findReaderNeighborChapter(database, work.id, 1, "next");
    expect(next).toEqual({ number: 2, title: "Reader Chapter 2" });

    const previous = await findReaderNeighborChapter(
      database,
      work.id,
      2,
      "previous",
    );
    expect(previous).toEqual({ number: 1, title: "Reader Chapter 1" });

    const afterTheGap = await findReaderNeighborChapter(
      database,
      work.id,
      2,
      "next",
    );
    expect(afterTheGap).toBeNull();
  });

  it("reads the reader's own position and visit facts", async () => {
    const work = await createEligibleWork();
    const chapter = await createPublishedChapter(
      work.id,
      1,
      await createPageAsset(),
    );
    const readerId = await createReader();
    const visitId = randomUUID();

    await database.readingProgress.create({
      data: {
        userId: readerId,
        chapterId: chapter.id,
        version: 1,
        locator: {
          kind: "illustrated",
          pageId: randomUUID(),
          assetId: randomUUID(),
          offset: 0.5,
        },
        percentage: 42.5,
        lastCommandId: randomUUID(),
        lastCommandHash: "a".repeat(64),
      },
    });
    await database.chapterOpen.create({
      data: { userId: readerId, chapterId: chapter.id, visitId },
    });

    const progress = await findReaderProgress(database, readerId, chapter.id);
    expect(progress?.version).toBe(1);
    expect(progress?.percentage).toBe(42.5);
    expect(progress?.acceptedOrder).toBeGreaterThan(0n);

    const positions = await listReaderProgressByAcceptedOrder(
      database,
      readerId,
      10,
    );
    expect(positions).toHaveLength(1);
    expect(positions[0]?.chapterId).toBe(chapter.id);

    const visit = await findReaderVisit(database, readerId, visitId);
    expect(visit?.chapterId).toBe(chapter.id);
    expect(visit?.occurredAt).toBeInstanceOf(Date);

    expect(await findReaderVisit(database, readerId, randomUUID())).toBeNull();
  });
});
