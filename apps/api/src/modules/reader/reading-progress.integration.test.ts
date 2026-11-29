import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  createDatabaseClient,
  Prisma,
  UserRole,
  UserStatus,
} from "@fury/database";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { UnauthorizedException } from "../../core/errors/unauthorized.error.js";
import { prepareWorkForPublication } from "../../test-support/content-publication-fixture.test-helper.js";
import {
  ChapterManagementService,
  PublicationManagementService,
  WorkManagementService,
} from "../content/index.js";
import {
  ReaderChapterUnavailableException,
  ReaderCommandConflictException,
  ReaderContentChangedException,
  ReaderProgressConflictException,
} from "./reader.errors.js";
import { createMediaConfig } from "../../core/config/media.config.js";
import { MediaStorage } from "../../infrastructure/media/media-storage.js";
import { ReaderContentService } from "./reader-content.service.js";
import { LibraryReadService } from "../library/library-read.service.js";
import { LibraryService } from "../library/library.service.js";
import { ChapterOpensService } from "./chapter-opens.service.js";
import { ReadingProgressService } from "./reading-progress.service.js";
import type { ReaderSaveCommand } from "./reader.types.js";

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
const mediaFixtureRoot = mkdtempSync(join(tmpdir(), "fury-reader-save-media-"));
const mediaRoot = join(mediaFixtureRoot, "persistent");
mkdirSync(mediaRoot);
const storage = new MediaStorage(createMediaConfig(mediaRoot));
const content = new ReaderContentService(database, storage);
const progress = new ReadingProgressService(database, {
  currentTime: () => new Date("2026-11-05T10:00:00.000Z"),
});

const resetReaderFixture = async (): Promise<void> => {
  await database.$executeRawUnsafe(
    "TRUNCATE admin_user_notes, user_status_events, support_submissions, community_command_receipts, community_moderation_events, community_comment_reports, community_comment_likes, community_comments, media_reference_events, media_references, upload_attempts, gift_bulk_targets, gift_bulk_operations, starter_gift_receipts, gift_grant_commands, gift_grants, user_appearance_selections, account_appearance_slots, account_avatar_bindings, gift_designs, media_assets, publication_events, chapter_pages, chapters, work_tags, work_categories, categories, bookmarks, work_ratings, reading_progress, chapter_opens, works, refresh_tokens, notifications, users",
  );
};

const createIdentity = async (
  role: UserRole = UserRole.USER,
): Promise<Readonly<{ id: string }>> => {
  const suffix = role.toLowerCase() + "-" + randomUUID();
  const user = await database.user.create({
    data: {
      email: suffix + "@reader.example",
      passwordHash: "test-only-hash",
      fullName: suffix + " reader",
      role,
      status: UserStatus.ACTIVE,
      emailVerifiedAt: new Date(),
    },
  });
  return { id: user.id };
};

const createPublishedWork = async (
  actorUserId: string,
  type: "manga" | "text-story" = "manga",
): Promise<{ id: string; slug: string }> => {
  const work = await works.createWork(
    {
      title: "Reader Progress Work",
      slug: `reader-progress-${randomUUID()}`,
      type,
      storyStatus: "ongoing",
    },
    actorUserId,
  );
  await prepareWorkForPublication(database, work.id);
  const prepared = await works.getWork(work.id);
  await publications.publishWork(work.id, {
    expectedVersion: prepared.version,
    targetState: "published",
  });
  return { id: work.id, slug: work.slug };
};

const createPublishedIllustratedChapter = async (
  workId: string,
  actorUserId: string,
  number: number,
): Promise<{ id: string; pageId: string; assetId: string }> => {
  const asset = await database.mediaAsset.create({
    data: {
      mediaClass: "CHAPTER_PAGE",
      scope: "ADMIN",
      uploadedByUserId: actorUserId,
      relativeKey: `reader-progress-page-${randomUUID()}`,
      contentType: "image/webp",
      byteLength: 1024,
      width: 800,
      height: 1200,
      sha256: "a".repeat(64),
      status: "AVAILABLE",
      availableAt: new Date(),
    },
  });
  const chapter = await chapters.createChapter(
    workId,
    {
      number,
      title: `Reader Chapter ${String(number)}`,
      pages: [{ assetId: asset.id }],
    },
    actorUserId,
  );
  await publications.publishChapter(workId, chapter.id, {
    expectedVersion: 0,
    targetState: "published",
  });
  const page = await database.chapterPage.findFirstOrThrow({
    where: { chapterId: chapter.id },
    orderBy: [{ position: "asc" }, { id: "asc" }],
  });
  return { id: chapter.id, pageId: page.id, assetId: asset.id };
};

const createPublishedTextChapter = async (
  workId: string,
  actorUserId: string,
  number: number,
): Promise<{ id: string }> => {
  const chapter = await chapters.createChapter(
    workId,
    {
      number,
      title: `Reader Chapter ${String(number)}`,
      textContent: {
        version: 1,
        blocks: [
          { type: "heading", level: 2, text: "مقدمة" },
          { type: "paragraph", content: [{ text: "محتوى الفقرة الأولى." }] },
        ],
      },
    },
    actorUserId,
  );
  await publications.publishChapter(workId, chapter.id, {
    expectedVersion: 0,
    targetState: "published",
  });
  return { id: chapter.id };
};

const saveProgress = async (
  userId: string,
  chapterId: string,
  locator: unknown,
  overrides: Readonly<Record<string, unknown>> = {},
): Promise<void> => {
  await database.readingProgress.create({
    data: {
      userId,
      chapterId,
      version: 4,
      locator: locator as never,
      percentage: 42.5,
      completedAt: new Date("2026-11-02T10:00:00.000Z"),
      lastCommandId: randomUUID(),
      lastCommandHash: "b".repeat(64),
      ...overrides,
    },
  });
};

const saveCommandFor = async (
  actorUserId: string,
  workSlug: string,
  chapter: Readonly<{ id: string; pageId: string; assetId: string }>,
  chapterNumber: number,
  overrides: Readonly<Record<string, unknown>> = {},
): Promise<ReaderSaveCommand> => {
  const descriptor = await content.getChapterDescriptor(
    actorUserId,
    workSlug,
    chapterNumber,
  );
  const contentToken = descriptor.contentToken;
  const command = {
    commandId: randomUUID(),
    expectedVersion: 0,
    contentToken,
    position: {
      kind: "illustrated",
      pageId: chapter.pageId,
      assetId: chapter.assetId,
      offset: 0.25,
    },
    readingEdge: {
      kind: "illustrated",
      pageId: chapter.pageId,
      assetId: chapter.assetId,
      fraction: 0.5,
    },
    approximatePercentage: 42.5,
    ...overrides,
  };
  return command as ReaderSaveCommand;
};

const countReaderState = async (): Promise<
  Readonly<{ progress: number; opens: number }>
> => ({
  progress: await database.readingProgress.count(),
  opens: await database.chapterOpen.count(),
});

describe("ReadingProgressService with PostgreSQL", () => {
  beforeEach(async () => {
    await resetReaderFixture();
  });

  afterAll(async () => {
    await resetReaderFixture();
    await database.$disconnect();
    rmSync(mediaFixtureRoot, { recursive: true, force: true });
  });

  it.each([
    { operation: "save", target: "chapter" },
    { operation: "open", target: "chapter" },
    { operation: "save", target: "work" },
    { operation: "open", target: "work" },
    { operation: "save", target: "account" },
    { operation: "open", target: "account" },
    { operation: "save", target: "page-content" },
    { operation: "open", target: "page-content" },
    { operation: "save", target: "text-content" },
    { operation: "open", target: "text-content" },
  ] as const)(
    "rechecks $target eligibility after a blocked $operation acquires the target lock",
    async ({ operation, target }) => {
      const admin = await createIdentity(UserRole.ADMIN);
      const reader = await createIdentity();
      const work = await createPublishedWork(
        admin.id,
        target === "text-content" ? "text-story" : "manga",
      );
      const chapter =
        target === "text-content"
          ? await createPublishedTextChapter(work.id, admin.id, 1)
          : await createPublishedIllustratedChapter(work.id, admin.id, 1);
      const descriptor = await content.getChapterDescriptor(
        admin.id,
        work.slug,
        1,
      );
      const position =
        descriptor.content.contentType === "text"
          ? {
              kind: "text" as const,
              documentDigest: descriptor.content.documentDigest,
              blockDigest: descriptor.content.blocks[0]?.digest ?? "",
              blockIndex: 0,
              offset: 0.25,
            }
          : {
              kind: "illustrated" as const,
              pageId: descriptor.content.pages[0]?.pageId ?? "",
              assetId: descriptor.content.pages[0]?.assetId ?? "",
              offset: 0.25,
            };
      const readingEdge =
        position.kind === "text"
          ? {
              kind: position.kind,
              documentDigest: position.documentDigest,
              blockDigest: position.blockDigest,
              blockIndex: position.blockIndex,
              fraction: 0.5,
            }
          : {
              kind: position.kind,
              pageId: position.pageId,
              assetId: position.assetId,
              fraction: 0.5,
            };
      const command: ReaderSaveCommand = {
        commandId: randomUUID(),
        expectedVersion: 0,
        contentToken: descriptor.contentToken,
        position,
        readingEdge,
        approximatePercentage: 50,
      };
      let release: (() => void) | undefined;
      let ready: ((pid: number) => void) | undefined;
      const unlocked = new Promise<void>((resolve) => {
        release = resolve;
      });
      const locked = new Promise<number>((resolve) => {
        ready = resolve;
      });
      const holder = database.$transaction(
        async (tx) => {
          if (target === "chapter")
            await tx.$queryRaw`SELECT id FROM chapters WHERE id = ${chapter.id}::uuid FOR UPDATE`;
          else if (
            target === "work" ||
            target === "page-content" ||
            target === "text-content"
          )
            await tx.$queryRaw`SELECT id FROM works WHERE id = ${work.id}::uuid FOR UPDATE`;
          else
            await tx.$queryRaw`SELECT id FROM users WHERE id = ${reader.id}::uuid FOR UPDATE`;
          const rows = await tx.$queryRaw<
            { pid: number }[]
          >`SELECT pg_backend_pid() AS pid`;
          const pid = rows[0]?.pid;
          if (pid === undefined) throw new Error("Missing lock owner");
          ready?.(pid);
          await unlocked;
          const withdrawn = {
            publicationStatus: "DRAFT" as const,
            publishedAt: null,
            currentPublicationEventId: null,
            version: { increment: 1 },
          };
          if (target === "chapter")
            await tx.chapter.update({
              where: { id: chapter.id },
              data: withdrawn,
            });
          else if (target === "work")
            await tx.work.update({ where: { id: work.id }, data: withdrawn });
          else if (target === "page-content") {
            const page = await tx.chapterPage.findFirstOrThrow({
              where: { chapterId: chapter.id },
            });
            const reference = await tx.mediaReference.findFirstOrThrow({
              where: { chapterPageId: page.id, retiredAt: null },
            });
            await tx.mediaAsset.update({
              where: { id: reference.assetId },
              data: { sha256: "c".repeat(64) },
            });
          } else if (target === "text-content") {
            await tx.chapter.update({
              where: { id: chapter.id },
              data: {
                textContent: {
                  version: 1,
                  blocks: [
                    { type: "paragraph", content: [{ text: "محتوى جديد." }] },
                  ],
                },
                version: { increment: 1 },
              },
            });
          } else
            await tx.user.update({
              where: { id: reader.id },
              data: { status: UserStatus.SUSPENDED },
            });
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
          timeout: 10000,
        },
      );
      const holderPid = await locked;
      const outcome = (
        operation === "save"
          ? progress.saveChapterProgress(reader.id, work.slug, 1, command)
          : new ChapterOpensService(database, {
              currentTime: () => new Date(),
            }).recordChapterOpen(reader.id, work.slug, 1, randomUUID())
      ).then(
        (value) => ({ value, error: null }),
        (error: unknown) => ({ value: null, error }),
      );
      try {
        let blocked = false;
        const deadline = performance.now() + 4000;
        while (!blocked && performance.now() < deadline) {
          const rows = await database.$queryRaw<
            { blocked: boolean }[]
          >`SELECT EXISTS (
          SELECT 1 FROM pg_stat_activity a WHERE ${holderPid} = ANY(pg_blocking_pids(a.pid))
        ) AS blocked`;
          blocked = rows[0]?.blocked === true;
        }
        expect(blocked).toBe(true);
      } finally {
        release?.();
        await holder;
      }
      const settled = await outcome;
      const replacement =
        target === "page-content" || target === "text-content";
      if (replacement && operation === "open") {
        expect(settled.error).toBeNull();
        expect(await countReaderState()).toEqual({ progress: 0, opens: 1 });
      } else {
        expect(settled.error).toBeInstanceOf(
          target === "account"
            ? UnauthorizedException
            : replacement
              ? ReaderContentChangedException
              : ReaderChapterUnavailableException,
        );
        expect(await countReaderState()).toEqual({ progress: 0, opens: 0 });
      }
    },
  );

  it("projects an absent position as the none state without creating a row", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    await createPublishedIllustratedChapter(work.id, admin.id, 1);
    const before = await countReaderState();

    const result = await progress.getChapterProgress(reader.id, work.slug, 1);

    expect(result).toEqual({ state: "none" });
    expect(await countReaderState()).toEqual(before);
  });

  it("projects the caller's own acknowledged position", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const chapter = await createPublishedIllustratedChapter(
      work.id,
      admin.id,
      1,
    );
    const locator = {
      kind: "illustrated",
      pageId: chapter.pageId,
      assetId: chapter.assetId,
      offset: 0.25,
    };
    await saveProgress(reader.id, chapter.id, locator);
    const before = await countReaderState();

    const result = await progress.getChapterProgress(reader.id, work.slug, 1);

    expect(result.state).toBe("saved");
    if (result.state !== "saved") return;
    expect(result.chapterId).toBe(chapter.id);
    expect(result.version).toBe(4);
    expect(result.locator).toEqual(locator);
    expect(result.percentage).toBe(42.5);
    expect(result.completedAt).toBe("2026-11-02T10:00:00.000Z");
    expect(result.anchorStatus).toBe("valid");
    expect(await countReaderState()).toEqual(before);
  });

  it("never returns another account's position", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const other = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const chapter = await createPublishedIllustratedChapter(
      work.id,
      admin.id,
      1,
    );
    await saveProgress(other.id, chapter.id, {
      kind: "illustrated",
      pageId: chapter.pageId,
      assetId: chapter.assetId,
      offset: 0.25,
    });

    const result = await progress.getChapterProgress(reader.id, work.slug, 1);

    expect(result).toEqual({ state: "none" });
  });

  it("keeps a changed anchor saved with its version and acknowledged history", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const chapter = await createPublishedIllustratedChapter(
      work.id,
      admin.id,
      1,
    );
    await saveProgress(reader.id, chapter.id, {
      kind: "illustrated",
      pageId: chapter.pageId,
      assetId: chapter.assetId,
      offset: 0.25,
    });

    const replacementAsset = await database.mediaAsset.create({
      data: {
        mediaClass: "CHAPTER_PAGE",
        scope: "ADMIN",
        uploadedByUserId: admin.id,
        relativeKey: `reader-progress-replacement-${randomUUID()}`,
        contentType: "image/webp",
        byteLength: 2048,
        width: 800,
        height: 1200,
        sha256: "c".repeat(64),
        status: "AVAILABLE",
        availableAt: new Date(),
      },
    });
    await database.$transaction([
      database.mediaReference.updateMany({
        where: {
          assetId: chapter.assetId,
          chapterPageId: chapter.pageId,
          retiredAt: null,
        },
        data: { retiredAt: new Date() },
      }),
      database.mediaReference.create({
        data: {
          assetId: replacementAsset.id,
          chapterPageId: chapter.pageId,
          slot: "CHAPTER_PAGE",
        },
      }),
    ]);

    const result = await progress.getChapterProgress(reader.id, work.slug, 1);

    expect(result.state).toBe("saved");
    if (result.state !== "saved") return;
    expect(result.version).toBe(4);
    expect(result.anchorStatus).toBe("changed");
    expect(result.completedAt).toBe("2026-11-02T10:00:00.000Z");
    expect(result.percentage).toBe(42.5);
  });

  it("resolves a text anchor against the canonical document", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id, "text-story");
    const chapter = await createPublishedTextChapter(work.id, admin.id, 1);
    const blockDigest = "d".repeat(64);
    await saveProgress(reader.id, chapter.id, {
      kind: "text",
      documentDigest: "e".repeat(64),
      blockIndex: 1,
      blockDigest,
      offset: 0,
    });

    const result = await progress.getChapterProgress(reader.id, work.slug, 1);

    expect(result.state).toBe("saved");
    if (result.state !== "saved") return;
    expect(result.anchorStatus).toBe("changed");
    expect(result.version).toBe(4);
  });

  it("denies a Chapter the reader cannot read", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    await createPublishedIllustratedChapter(work.id, admin.id, 1);

    await expect(
      progress.getChapterProgress(reader.id, work.slug, 9),
    ).rejects.toBeInstanceOf(ReaderChapterUnavailableException);
    await expect(
      progress.getChapterProgress(reader.id, "missing-work", 1),
    ).rejects.toBeInstanceOf(ReaderChapterUnavailableException);
  });

  it("derives the resume from the greatest accepted order", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const first = await createPublishedIllustratedChapter(work.id, admin.id, 1);
    const second = await createPublishedIllustratedChapter(
      work.id,
      admin.id,
      2,
    );
    await saveProgress(reader.id, first.id, {
      kind: "illustrated",
      pageId: first.pageId,
      assetId: first.assetId,
      offset: 0.25,
    });
    await saveProgress(reader.id, second.id, {
      kind: "illustrated",
      pageId: second.pageId,
      assetId: second.assetId,
      offset: 0.5,
    });
    const before = await countReaderState();

    const result = await progress.getWorkResume(reader.id, work.slug);

    expect(result.state).toBe("available");
    if (result.state !== "available") return;
    expect(result.destination.chapterId).toBe(second.id);
    expect(result.destination.chapterNumber).toBe(2);
    expect(result.destination.locator).not.toBeNull();
    expect(result.anchorStatus).toBe("valid");
    expect(result.version).toBe(4);
    expect(await countReaderState()).toEqual(before);
  });

  it("falls back to the same readable Chapter's beginning for a changed anchor", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const chapter = await createPublishedIllustratedChapter(
      work.id,
      admin.id,
      1,
    );
    await saveProgress(reader.id, chapter.id, {
      kind: "illustrated",
      pageId: chapter.pageId,
      assetId: chapter.assetId,
      offset: 0.25,
    });

    const replacementAsset = await database.mediaAsset.create({
      data: {
        mediaClass: "CHAPTER_PAGE",
        scope: "ADMIN",
        uploadedByUserId: admin.id,
        relativeKey: `reader-progress-fallback-${randomUUID()}`,
        contentType: "image/webp",
        byteLength: 2048,
        width: 800,
        height: 1200,
        sha256: "c".repeat(64),
        status: "AVAILABLE",
        availableAt: new Date(),
      },
    });
    await database.$transaction([
      database.mediaReference.updateMany({
        where: {
          assetId: chapter.assetId,
          chapterPageId: chapter.pageId,
          retiredAt: null,
        },
        data: { retiredAt: new Date() },
      }),
      database.mediaReference.create({
        data: {
          assetId: replacementAsset.id,
          chapterPageId: chapter.pageId,
          slot: "CHAPTER_PAGE",
        },
      }),
    ]);
    const before = await countReaderState();

    const result = await progress.getWorkResume(reader.id, work.slug);

    expect(result.state).toBe("available");
    if (result.state !== "available") return;
    // The Chapter is still readable, so the fallback is its beginning rather
    // than another Chapter, and the acknowledged history is retained.
    expect(result.destination.chapterId).toBe(chapter.id);
    expect(result.destination.locator).toBeNull();
    expect(result.anchorStatus).toBe("changed");
    expect(result.version).toBe(4);
    expect(result.completedAt).toBe("2026-11-02T10:00:00.000Z");
    expect(await countReaderState()).toEqual(before);
  });

  it("saves the first position and acknowledges it", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const chapter = await createPublishedIllustratedChapter(
      work.id,
      admin.id,
      1,
    );
    const command = await saveCommandFor(admin.id, work.slug, chapter, 1);

    const result = await progress.saveChapterProgress(
      reader.id,
      work.slug,
      1,
      command,
    );

    expect(result.outcome).toBe("saved");
    expect(result.progress.state).toBe("saved");
    expect(result.progress.version).toBe(1);
    expect(result.progress.lastCommandId).toBe(command.commandId);
    const stored = await database.readingProgress.findUniqueOrThrow({
      where: { userId_chapterId: { userId: reader.id, chapterId: chapter.id } },
    });
    expect(stored.version).toBe(1);
    expect(stored.acceptedOrder).toBeGreaterThan(0n);
  });

  it("refuses a stale competitor and keeps the first committed winner", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const chapter = await createPublishedIllustratedChapter(
      work.id,
      admin.id,
      1,
    );
    const first = await saveCommandFor(admin.id, work.slug, chapter, 1);

    await progress.saveChapterProgress(reader.id, work.slug, 1, first);

    const competitor = await saveCommandFor(admin.id, work.slug, chapter, 1, {
      expectedVersion: 0,
      approximatePercentage: 90,
    });
    await expect(
      progress.saveChapterProgress(reader.id, work.slug, 1, competitor),
    ).rejects.toBeInstanceOf(ReaderProgressConflictException);

    const stored = await database.readingProgress.findUniqueOrThrow({
      where: { userId_chapterId: { userId: reader.id, chapterId: chapter.id } },
    });
    expect(stored.version).toBe(1);
    expect(stored.lastCommandId).toBe(first.commandId);
    // The stored percentage is the canonical one derived from the reading edge.
    expect(stored.percentage).toBe(50);
  });

  it.each([0, 1])(
    "gives one winner when two saves race from version %i",
    async (baseVersion) => {
      const admin = await createIdentity(UserRole.ADMIN);
      const reader = await createIdentity();
      const work = await createPublishedWork(admin.id);
      const chapter = await createPublishedIllustratedChapter(
        work.id,
        admin.id,
        1,
      );
      if (baseVersion === 1) {
        const initial = await saveCommandFor(admin.id, work.slug, chapter, 1, {
          position: {
            kind: "illustrated",
            pageId: chapter.pageId,
            assetId: chapter.assetId,
            offset: 0.1,
          },
          readingEdge: {
            kind: "illustrated",
            pageId: chapter.pageId,
            assetId: chapter.assetId,
            fraction: 0.1,
          },
        });
        await progress.saveChapterProgress(reader.id, work.slug, 1, initial);
      }
      const first = await saveCommandFor(admin.id, work.slug, chapter, 1, {
        expectedVersion: baseVersion,
      });
      const second = await saveCommandFor(admin.id, work.slug, chapter, 1, {
        expectedVersion: baseVersion,
      });

      const outcomes = await Promise.allSettled([
        progress.saveChapterProgress(reader.id, work.slug, 1, first),
        progress.saveChapterProgress(reader.id, work.slug, 1, second),
      ]);

      const accepted = outcomes.filter(
        (outcome) => outcome.status === "fulfilled",
      );
      const refused = outcomes.filter(
        (outcome) => outcome.status === "rejected",
      );
      expect(accepted).toHaveLength(1);
      expect(refused).toHaveLength(1);
      const loser = refused[0];
      expect(loser?.status === "rejected" ? loser.reason : null).toBeInstanceOf(
        ReaderProgressConflictException,
      );
      const stored = await database.readingProgress.findUniqueOrThrow({
        where: {
          userId_chapterId: { userId: reader.id, chapterId: chapter.id },
        },
      });
      expect(stored.version).toBe(baseVersion + 1);
    },
  );

  it("keeps the accepted order consistent across the Chapters of one Work", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const first = await createPublishedIllustratedChapter(work.id, admin.id, 1);
    const second = await createPublishedIllustratedChapter(
      work.id,
      admin.id,
      2,
    );
    const firstCommand = await saveCommandFor(admin.id, work.slug, first, 1);
    const secondCommand = await saveCommandFor(admin.id, work.slug, second, 2);
    await Promise.all([
      progress.saveChapterProgress(reader.id, work.slug, 1, firstCommand),
      progress.saveChapterProgress(reader.id, work.slug, 2, secondCommand),
    ]);

    const rows = await database.readingProgress.findMany({
      where: { userId: reader.id },
      orderBy: { acceptedOrder: "asc" },
    });
    expect(rows).toHaveLength(2);
    expect(rows.map((row) => row.chapterId).sort()).toEqual(
      [first.id, second.id].sort(),
    );
    const resume = await progress.getWorkResume(reader.id, work.slug);
    expect(resume.state).toBe("available");
    if (resume.state !== "available") return;
    expect(resume.destination.chapterId).toBe(rows[1]?.chapterId);
    const firstOrder = rows[0]?.acceptedOrder ?? 0n;
    const secondOrder = rows[1]?.acceptedOrder ?? 0n;
    expect(secondOrder).toBeGreaterThan(firstOrder);
  });

  it("updates a changed-anchor row from its authoritative version", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const chapter = await createPublishedIllustratedChapter(
      work.id,
      admin.id,
      1,
    );
    await saveProgress(reader.id, chapter.id, {
      kind: "illustrated",
      pageId: chapter.pageId,
      assetId: chapter.assetId,
      offset: 0.25,
    });
    const stored = await database.readingProgress.findUniqueOrThrow({
      where: { userId_chapterId: { userId: reader.id, chapterId: chapter.id } },
    });

    const command = await saveCommandFor(admin.id, work.slug, chapter, 1, {
      expectedVersion: stored.version,
    });
    const result = await progress.saveChapterProgress(
      reader.id,
      work.slug,
      1,
      command,
    );

    expect(result.outcome).toBe("saved");
    const updated = await database.readingProgress.findUniqueOrThrow({
      where: { userId_chapterId: { userId: reader.id, chapterId: chapter.id } },
    });
    expect(updated.version).toBe(stored.version + 1);
    expect(updated.lastCommandId).toBe(command.commandId);
  });

  it("refuses a reset-to-0 attempt against an existing row", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const chapter = await createPublishedIllustratedChapter(
      work.id,
      admin.id,
      1,
    );
    await progress.saveChapterProgress(
      reader.id,
      work.slug,
      1,
      await saveCommandFor(admin.id, work.slug, chapter, 1),
    );
    const before = await database.readingProgress.findUniqueOrThrow({
      where: { userId_chapterId: { userId: reader.id, chapterId: chapter.id } },
    });

    const reset = await saveCommandFor(admin.id, work.slug, chapter, 1, {
      expectedVersion: 0,
    });
    await expect(
      progress.saveChapterProgress(reader.id, work.slug, 1, reset),
    ).rejects.toBeInstanceOf(ReaderProgressConflictException);

    const after = await database.readingProgress.findUniqueOrThrow({
      where: { userId_chapterId: { userId: reader.id, chapterId: chapter.id } },
    });
    expect(after.version).toBe(before.version);
    expect(after.lastCommandId).toBe(before.lastCommandId);
  });

  it("returns the acknowledgement of an exact retry without a second write", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const chapter = await createPublishedIllustratedChapter(
      work.id,
      admin.id,
      1,
    );
    const command = await saveCommandFor(admin.id, work.slug, chapter, 1);
    await progress.saveChapterProgress(reader.id, work.slug, 1, command);
    const before = await database.readingProgress.findUniqueOrThrow({
      where: { userId_chapterId: { userId: reader.id, chapterId: chapter.id } },
    });

    const replay = await progress.saveChapterProgress(
      reader.id,
      work.slug,
      1,
      command,
    );

    expect(replay.outcome).toBe("replayed");
    const after = await database.readingProgress.findUniqueOrThrow({
      where: { userId_chapterId: { userId: reader.id, chapterId: chapter.id } },
    });
    expect(after.version).toBe(before.version);
    expect(after.acceptedOrder).toBe(before.acceptedOrder);
    expect(after.updatedAt).toEqual(before.updatedAt);
  });

  it("refuses a reused command identity with a different body", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const chapter = await createPublishedIllustratedChapter(
      work.id,
      admin.id,
      1,
    );
    const command = await saveCommandFor(admin.id, work.slug, chapter, 1);
    await progress.saveChapterProgress(reader.id, work.slug, 1, command);

    const altered = await saveCommandFor(admin.id, work.slug, chapter, 1, {
      commandId: command.commandId,
      expectedVersion: 1,
      approximatePercentage: 60,
    });
    await expect(
      progress.saveChapterProgress(reader.id, work.slug, 1, altered),
    ).rejects.toBeInstanceOf(ReaderCommandConflictException);
  });

  it("reports unchanged state without an extra write", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const chapter = await createPublishedIllustratedChapter(
      work.id,
      admin.id,
      1,
    );
    const command = await saveCommandFor(admin.id, work.slug, chapter, 1);
    await progress.saveChapterProgress(reader.id, work.slug, 1, command);
    const before = await database.readingProgress.findUniqueOrThrow({
      where: { userId_chapterId: { userId: reader.id, chapterId: chapter.id } },
    });

    const same = await saveCommandFor(admin.id, work.slug, chapter, 1, {
      expectedVersion: before.version,
    });
    const result = await progress.saveChapterProgress(
      reader.id,
      work.slug,
      1,
      same,
    );

    expect(result.outcome).toBe("unchanged");
    const after = await database.readingProgress.findUniqueOrThrow({
      where: { userId_chapterId: { userId: reader.id, chapterId: chapter.id } },
    });
    expect(after.version).toBe(before.version);
    expect(after.acceptedOrder).toBe(before.acceptedOrder);
  });

  it("refuses a command whose content token is stale", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const chapter = await createPublishedIllustratedChapter(
      work.id,
      admin.id,
      1,
    );
    const command = await saveCommandFor(admin.id, work.slug, chapter, 1, {
      contentToken: "f".repeat(64),
    });

    await expect(
      progress.saveChapterProgress(reader.id, work.slug, 1, command),
    ).rejects.toBeInstanceOf(ReaderContentChangedException);
    expect(await database.readingProgress.count()).toBe(0);
  });

  it("completes at the threshold and retains the completion while rereading", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const chapter = await createPublishedIllustratedChapter(
      work.id,
      admin.id,
      1,
    );

    const completing = await saveCommandFor(admin.id, work.slug, chapter, 1, {
      readingEdge: {
        kind: "illustrated",
        pageId: chapter.pageId,
        assetId: chapter.assetId,
        fraction: 0.75,
      },
      approximatePercentage: 75,
    });
    const completed = await progress.saveChapterProgress(
      reader.id,
      work.slug,
      1,
      completing,
    );
    expect(completed.progress.state).toBe("saved");
    expect(completed.progress.completedAt).not.toBeNull();

    const stored = await database.readingProgress.findUniqueOrThrow({
      where: { userId_chapterId: { userId: reader.id, chapterId: chapter.id } },
    });
    const backward = await saveCommandFor(admin.id, work.slug, chapter, 1, {
      expectedVersion: stored.version,
      position: {
        kind: "illustrated",
        pageId: chapter.pageId,
        assetId: chapter.assetId,
        offset: 1,
        anchorOffset: 0.3,
      },
      readingEdge: {
        kind: "illustrated",
        pageId: chapter.pageId,
        assetId: chapter.assetId,
        fraction: 0.1,
      },
      approximatePercentage: 10,
    });
    const reread = await progress.saveChapterProgress(
      reader.id,
      work.slug,
      1,
      backward,
    );
    expect(reread.progress.state).toBe("saved");
    expect(reread.progress.completedAt).toBe(completed.progress.completedAt);
    expect(reread.progress.percentage).toBe(10);
    expect(reread.progress.locator).toEqual(backward.position);
    const reopened = await progress.getChapterProgress(reader.id, work.slug, 1);
    expect(reopened).toEqual(reread.progress);
    const replay = await progress.saveChapterProgress(
      reader.id,
      work.slug,
      1,
      backward,
    );
    expect(replay).toEqual({ outcome: "replayed", progress: reread.progress });
  });

  it.each([74.999, 75, 75.001, 100])(
    "acknowledges text area percentage %s independently of block shares",
    async (percentage) => {
      const admin = await createIdentity(UserRole.ADMIN);
      const reader = await createIdentity();
      const work = await createPublishedWork(admin.id, "text-story");
      const chapter = await createPublishedTextChapter(work.id, admin.id, 1);
      const descriptor = await content.getChapterDescriptor(
        reader.id,
        work.slug,
        1,
      );
      if (descriptor.content.contentType !== "text")
        throw new Error("Expected text fixture");
      const block = descriptor.content.blocks[0];
      if (block === undefined) throw new Error("Expected canonical block");
      const result = await progress.saveChapterProgress(
        reader.id,
        work.slug,
        1,
        {
          commandId: randomUUID(),
          expectedVersion: 0,
          contentToken: descriptor.contentToken,
          position: {
            kind: "text",
            documentDigest: descriptor.content.documentDigest,
            blockIndex: block.index,
            blockDigest: block.digest,
            offset: 0.1,
          },
          readingEdge: { kind: "text", blockIndex: 0, fraction: 0.5 },
          approximatePercentage: percentage,
        },
      );
      expect(result.progress.percentage).toBe(percentage);
      expect(result.progress.completedAt !== null).toBe(percentage >= 75);
      const stored = await database.readingProgress.findUniqueOrThrow({
        where: {
          userId_chapterId: { userId: reader.id, chapterId: chapter.id },
        },
      });
      expect(stored.percentage).toBe(percentage);
      expect(stored.completedAt !== null).toBe(percentage >= 75);
    },
  );

  it("rolls back the conditional update and receipt when an AFTER UPDATE trigger fails", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const chapter = await createPublishedIllustratedChapter(
      work.id,
      admin.id,
      1,
    );
    await progress.saveChapterProgress(
      reader.id,
      work.slug,
      1,
      await saveCommandFor(admin.id, work.slug, chapter, 1),
    );
    const before = await database.readingProgress.findUniqueOrThrow({
      where: { userId_chapterId: { userId: reader.id, chapterId: chapter.id } },
    });
    await database.$executeRawUnsafe(
      `CREATE FUNCTION reader_test_reject_update() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'test failure after update' USING ERRCODE = '23514'; END $$`,
    );
    try {
      await database.$executeRawUnsafe(
        `CREATE TRIGGER reader_test_reject_update AFTER UPDATE ON reading_progress FOR EACH ROW EXECUTE FUNCTION reader_test_reject_update()`,
      );
      const command = await saveCommandFor(admin.id, work.slug, chapter, 1, {
        expectedVersion: before.version,
        position: {
          kind: "illustrated",
          pageId: chapter.pageId,
          assetId: chapter.assetId,
          offset: 0.5,
        },
        readingEdge: {
          kind: "illustrated",
          pageId: chapter.pageId,
          assetId: chapter.assetId,
          fraction: 0.8,
        },
        approximatePercentage: 80,
      });
      await expect(
        progress.saveChapterProgress(reader.id, work.slug, 1, command),
      ).rejects.toThrow();
      const after = await database.readingProgress.findUniqueOrThrow({
        where: { id: before.id },
      });
      expect(after).toEqual(before);
    } finally {
      await database.$executeRawUnsafe(
        "DROP TRIGGER IF EXISTS reader_test_reject_update ON reading_progress",
      );
      await database.$executeRawUnsafe(
        "DROP FUNCTION reader_test_reject_update()",
      );
    }
  });

  it("rolls the change back when the transaction hits a genuine database failure", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const first = await createPublishedIllustratedChapter(work.id, admin.id, 1);
    const second = await createPublishedIllustratedChapter(
      work.id,
      admin.id,
      2,
    );

    // The stored position holds the acceptance order the sequence hands out
    // next, so the save's own allocation collides with it and its transaction
    // aborts with a genuine uniqueness violation.
    await saveProgress(reader.id, first.id, {
      kind: "illustrated",
      pageId: first.pageId,
      assetId: first.assetId,
      offset: 0.25,
    });
    const storedOrder = await database.readingProgress.findUniqueOrThrow({
      where: { userId_chapterId: { userId: reader.id, chapterId: first.id } },
      select: { acceptedOrder: true },
    });
    await database.$executeRawUnsafe(
      "SELECT setval('reading_progress_accepted_order_seq', " +
        `${storedOrder.acceptedOrder.toString()}, false)`,
    );
    const command = await saveCommandFor(admin.id, work.slug, second, 2);

    await expect(
      progress.saveChapterProgress(reader.id, work.slug, 2, command),
    ).rejects.toThrow();

    // The position the transaction created is gone, and the stored position it
    // collided with is untouched.
    expect(
      await database.readingProgress.findUnique({
        where: {
          userId_chapterId: { userId: reader.id, chapterId: second.id },
        },
      }),
    ).toBeNull();
    const stored = await database.readingProgress.findUniqueOrThrow({
      where: { userId_chapterId: { userId: reader.id, chapterId: first.id } },
    });
    expect(stored.version).toBe(4);
    expect(stored.acceptedOrder).toBe(storedOrder.acceptedOrder);
  });

  it("projects identical resume results for the list, the detail and the dashboard", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const chapter = await createPublishedIllustratedChapter(
      work.id,
      admin.id,
      1,
    );
    const locator = {
      kind: "illustrated" as const,
      pageId: chapter.pageId,
      assetId: chapter.assetId,
      offset: 0.25,
    };
    await saveProgress(reader.id, chapter.id, locator);

    const library = new LibraryReadService(database, progress);
    const libraryWrite = new LibraryService(database, {
      currentTime: () => new Date("2026-11-05T10:00:00.000Z"),
    });
    await libraryWrite.saveBookmark(reader.id, work.id);

    // The shared batch and the single-Work read agree exactly.
    const batch = await progress.listWorkResumes(reader.id, [work.id]);
    const single = await progress.getWorkResume(reader.id, work.slug);
    expect(batch.get(work.id)).toEqual(single);

    // The three P06 consumers carry that same projection.
    const list = await library.listBookmarks(reader.id, {
      contentType: "all",
      status: "all",
      sort: "default",
      page: 1,
    });
    const summary = await library.getSummary(reader.id);
    const detail = await library.getWorkStateBySlug(reader.id, work.slug);

    const listResume = list.items[0]?.resume;
    const summaryResume = summary.savedWorks[0]?.resume;
    expect(listResume).toEqual(single);
    expect(summaryResume).toEqual(single);
    expect(detail.resume).toEqual(single);
  });

  it("projects the none state for an eligible Work without owned progress", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    await createPublishedIllustratedChapter(work.id, admin.id, 1);

    expect(await progress.getWorkResume(reader.id, work.slug)).toEqual({
      state: "none",
    });
  });

  it("reports retained history as unavailable without a destination", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const chapter = await createPublishedIllustratedChapter(
      work.id,
      admin.id,
      1,
    );
    await saveProgress(reader.id, chapter.id, {
      kind: "illustrated",
      pageId: chapter.pageId,
      assetId: chapter.assetId,
      offset: 0.25,
    });

    await publications.publishChapter(work.id, chapter.id, {
      expectedVersion: 1,
      targetState: "draft",
    });

    const result = await progress.getWorkResume(reader.id, work.slug);

    expect(result).toEqual({
      state: "unavailable",
      historyPresent: true,
      completed: true,
    });
    expect(Object.keys(result)).toHaveLength(3);
  });

  it("does not reveal an unknown Work", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    await createPublishedIllustratedChapter(work.id, admin.id, 1);

    await expect(
      progress.getWorkResume(reader.id, "missing-work"),
    ).rejects.toBeInstanceOf(ReaderChapterUnavailableException);
  });
  it.each(["insert", "reorder", "duplicate", "remove"] as const)(
    "preserves history while resolving a real text %s edit",
    async (edit) => {
      const admin = await createIdentity(UserRole.ADMIN);
      const reader = await createIdentity();
      const work = await createPublishedWork(admin.id, "text-story");
      const chapter = await createPublishedTextChapter(work.id, admin.id, 1);
      const initial = await content.getChapterDescriptor(
        reader.id,
        work.slug,
        1,
      );
      if (initial.content.contentType !== "text")
        throw new Error("Expected text fixture");
      const block = initial.content.blocks[1];
      const original = initial.content.document.blocks;
      const heading = original[0];
      const paragraph = original[1];
      if (
        block === undefined ||
        heading === undefined ||
        paragraph === undefined
      )
        throw new Error("Missing text anchor fixture");
      await progress.saveChapterProgress(reader.id, work.slug, 1, {
        commandId: randomUUID(),
        expectedVersion: 0,
        contentToken: initial.contentToken,
        position: {
          kind: "text",
          documentDigest: initial.content.documentDigest,
          blockIndex: 1,
          blockDigest: block.digest,
          offset: 0.4,
        },
        readingEdge: { kind: "text", blockIndex: 1, fraction: 0.8 },
        approximatePercentage: 65,
      });
      const before = await database.readingProgress.findUniqueOrThrow({
        where: {
          userId_chapterId: { userId: reader.id, chapterId: chapter.id },
        },
      });
      const prefix = {
        type: "paragraph" as const,
        content: [{ text: "فقرة جديدة مختلفة." }],
      };
      const edited =
        edit === "insert"
          ? [prefix, heading, paragraph]
          : edit === "reorder"
            ? [paragraph, heading]
            : edit === "duplicate"
              ? [heading, paragraph, paragraph]
              : [prefix, heading];
      await chapters.updateChapter(
        work.id,
        chapter.id,
        { expectedVersion: 1, textContent: { version: 1, blocks: edited } },
        admin.id,
      );
      const descriptor = await content.getChapterDescriptor(
        reader.id,
        work.slug,
        1,
      );
      const projected = await progress.getChapterProgress(
        reader.id,
        work.slug,
        1,
      );
      if (
        descriptor.content.contentType !== "text" ||
        projected.state !== "saved"
      )
        throw new Error("Missing retained text progress");
      expect(projected.anchorStatus).toBe(
        edit === "insert" || edit === "reorder" ? "valid" : "changed",
      );
      expect(projected.locator).toEqual(before.locator);
      const survivingIndices = descriptor.content.blocks
        .filter((entry) => entry.digest === block.digest)
        .map((entry) => entry.index);
      expect(survivingIndices).toEqual(
        edit === "insert"
          ? [2]
          : edit === "reorder"
            ? [0]
            : edit === "duplicate"
              ? [1, 2]
              : [],
      );
      expect(
        await database.readingProgress.findUniqueOrThrow({
          where: { id: before.id },
        }),
      ).toEqual(before);
      expect(await database.chapterOpen.count()).toBe(0);
    },
  );
});
