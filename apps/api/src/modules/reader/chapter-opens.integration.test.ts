import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import type { Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

import jwt from "jsonwebtoken";
import pino from "pino";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import {
  errorEnvelopeSchema,
  readerOpenDataSchema,
  successEnvelopeSchema,
} from "@fury/contracts";
import { createDatabaseClient, UserRole, UserStatus } from "@fury/database";

import { createApp as createExpressApp } from "../../app.js";
import { authConfig, jwtConfig } from "../../core/config/auth.config.js";
import { csrfConfig } from "../../core/config/csrf.config.js";
import { createMediaConfig } from "../../core/config/media.config.js";
import { MediaStorage } from "../../infrastructure/media/media-storage.js";
import { prepareWorkForPublication } from "../../test-support/content-publication-fixture.test-helper.js";
import {
  closeTestServers,
  listenOnTestLoopback,
} from "../../test-support/http-server.test-helper.js";
import {
  ChapterManagementService,
  PublicationManagementService,
  WorkManagementService,
} from "../content/index.js";
import { ChapterOpensService } from "./chapter-opens.service.js";
import { ReaderContentService } from "./reader-content.service.js";
import { ReadingProgressService } from "./reading-progress.service.js";
import {
  ReaderChapterUnavailableException,
  ReaderVisitConflictException,
  isReaderVisitUniqueViolation,
} from "./reader.errors.js";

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

const mediaFixtureRoot = mkdtempSync(
  join(tmpdir(), "fury-reader-opens-media-"),
);
const mediaRoot = join(mediaFixtureRoot, "persistent");
mkdirSync(mediaRoot);
const storage = new MediaStorage(createMediaConfig(mediaRoot));
const ownedServers: Server[] = [];

const now = new Date("2026-11-05T12:00:00.000Z");
const opens = new ChapterOpensService(database, {
  currentTime: () => now,
});

const resetReaderFixture = async (): Promise<void> => {
  await database.$executeRawUnsafe(
    "TRUNCATE admin_user_notes, user_status_events, support_submissions, community_command_receipts, community_moderation_events, community_comment_reports, community_comment_likes, community_comments, media_reference_events, media_references, upload_attempts, gift_bulk_targets, gift_bulk_operations, starter_gift_receipts, gift_grant_commands, gift_grants, user_appearance_selections, account_appearance_slots, account_avatar_bindings, gift_designs, media_assets, publication_events, chapter_pages, chapters, work_tags, work_categories, categories, bookmarks, work_ratings, reading_progress, chapter_opens, works, refresh_tokens, notifications, users",
  );
};

const createIdentity = async (
  role: UserRole = UserRole.USER,
): Promise<Readonly<{ id: string; token: string }>> => {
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
  const tokenId = randomUUID();
  const token = jwt.sign(
    {
      sub: user.id,
      jti: tokenId,
      userId: user.id,
      tokenId,
      role,
      email: user.email,
      type: "ACCESS",
    },
    jwtConfig.accessSecret,
    {
      algorithm: "HS256",
      expiresIn: 3600,
      issuer: authConfig.issuer,
      audience: authConfig.audience,
    },
  );
  return { id: user.id, token };
};

const createPublishedWork = async (
  actorUserId: string,
): Promise<{ id: string; slug: string }> => {
  const work = await works.createWork(
    {
      title: "Reader Open Work",
      slug: `reader-open-${randomUUID()}`,
      type: "manga",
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

const createPublishedChapter = async (
  workId: string,
  actorUserId: string,
  number: number,
): Promise<{ id: string }> => {
  const asset = await database.mediaAsset.create({
    data: {
      mediaClass: "CHAPTER_PAGE",
      scope: "ADMIN",
      uploadedByUserId: actorUserId,
      relativeKey: `reader-open-page-${randomUUID()}`,
      contentType: "image/webp",
      byteLength: 2048,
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
  return { id: chapter.id };
};

describe("ChapterOpensService with PostgreSQL", () => {
  beforeEach(async () => {
    await resetReaderFixture();
  });

  afterAll(async () => {
    await resetReaderFixture();
  });

  it("classifies only the actual actor/visit uniqueness collision as replayable", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const chapter = await createPublishedChapter(work.id, admin.id, 1);
    const created = await database.chapterOpen.create({
      data: { userId: reader.id, chapterId: chapter.id, visitId: randomUUID() },
    });
    const collision = await database.chapterOpen
      .create({
        data: {
          userId: reader.id,
          chapterId: chapter.id,
          visitId: created.visitId,
        },
      })
      .catch((error: unknown) => error);
    expect(isReaderVisitUniqueViolation(collision)).toBe(true);
    const unrelated = await database.chapterOpen
      .create({
        data: {
          id: created.id,
          userId: reader.id,
          chapterId: chapter.id,
          visitId: randomUUID(),
        },
      })
      .catch((error: unknown) => error);
    expect(isReaderVisitUniqueViolation(unrelated)).toBe(false);
    expect(await database.chapterOpen.count()).toBe(1);
  });

  it("records one accepted visit with the server occurrence time", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const chapter = await createPublishedChapter(work.id, admin.id, 1);
    const visitId = randomUUID();

    const result = await opens.recordChapterOpen(
      reader.id,
      work.slug,
      1,
      visitId,
    );

    expect(result.outcome).toBe("created");
    expect(result.visit).toEqual({
      visitId,
      occurredAt: now.toISOString(),
    });
    const stored = await database.chapterOpen.findUniqueOrThrow({
      where: { userId_visitId: { userId: reader.id, visitId } },
    });
    expect(stored.chapterId).toBe(chapter.id);
    expect(stored.occurredAt.toISOString()).toBe(now.toISOString());
  });

  it("returns the original occurrence for a replayed visit", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    await createPublishedChapter(work.id, admin.id, 1);
    const visitId = randomUUID();

    const first = await opens.recordChapterOpen(
      reader.id,
      work.slug,
      1,
      visitId,
    );
    const replay = await opens.recordChapterOpen(
      reader.id,
      work.slug,
      1,
      visitId,
    );

    expect(first.outcome).toBe("created");
    expect(replay.outcome).toBe("replayed");
    expect(replay.visit.occurredAt).toBe(first.visit.occurredAt);
    expect(await database.chapterOpen.count()).toBe(1);
  });

  it("creates one event under a concurrent dispatch of the same visit", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    await createPublishedChapter(work.id, admin.id, 1);
    const visitId = randomUUID();

    const outcomes = await Promise.allSettled([
      opens.recordChapterOpen(reader.id, work.slug, 1, visitId),
      opens.recordChapterOpen(reader.id, work.slug, 1, visitId),
    ]);

    expect(
      outcomes.filter((outcome) => outcome.status === "fulfilled"),
    ).toHaveLength(2);
    expect(await database.chapterOpen.count()).toBe(1);
  });

  it("refuses a visit identity reused for another Chapter", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    await createPublishedChapter(work.id, admin.id, 1);
    await createPublishedChapter(work.id, admin.id, 2);
    const visitId = randomUUID();
    await opens.recordChapterOpen(reader.id, work.slug, 1, visitId);

    await expect(
      opens.recordChapterOpen(reader.id, work.slug, 2, visitId),
    ).rejects.toBeInstanceOf(ReaderVisitConflictException);
    expect(await database.chapterOpen.count()).toBe(1);
  });

  it("records nothing for a denied entry", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    await createPublishedChapter(work.id, admin.id, 1);

    await expect(
      opens.recordChapterOpen(reader.id, work.slug, 9, randomUUID()),
    ).rejects.toBeInstanceOf(ReaderChapterUnavailableException);
    await expect(
      opens.recordChapterOpen(reader.id, "missing-work", 1, randomUUID()),
    ).rejects.toBeInstanceOf(ReaderChapterUnavailableException);
    expect(await database.chapterOpen.count()).toBe(0);
  });

  it("counts the rolling seven-day window and excludes future occurrences", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const chapter = await createPublishedChapter(work.id, admin.id, 1);

    const inside = new Date(now.getTime() - 60_000);
    const boundary = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1_000);
    const outside = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1_000 - 1_000);
    const future = new Date(now.getTime() + 60_000);
    for (const occurredAt of [inside, boundary, outside, future]) {
      await database.chapterOpen.create({
        data: {
          userId: reader.id,
          chapterId: chapter.id,
          visitId: randomUUID(),
          occurredAt,
        },
      });
    }

    expect(await opens.countRecentVisits(reader.id)).toBe(2);
  });

  it("creates no event from the content, media, resume or progress reads", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const chapter = await createPublishedChapter(work.id, admin.id, 1);
    const page = await database.chapterPage.findFirstOrThrow({
      where: { chapterId: chapter.id },
    });
    const reference = await database.mediaReference.findFirstOrThrow({
      where: { chapterPageId: page.id },
    });
    await database.readingProgress.create({
      data: {
        userId: reader.id,
        chapterId: chapter.id,
        version: 1,
        locator: {
          kind: "illustrated",
          pageId: page.id,
          assetId: reference.assetId,
          offset: 0.25,
        },
        percentage: 25,
        lastCommandId: randomUUID(),
        lastCommandHash: "b".repeat(64),
      },
    });
    const content = new ReaderContentService(database, storage);
    const progress = new ReadingProgressService(database, {
      currentTime: () => now,
    });

    await content.getChapterDescriptor(reader.id, work.slug, 1);
    await progress.getChapterProgress(reader.id, work.slug, 1);
    await progress.getWorkResume(reader.id, work.slug);

    expect(await database.chapterOpen.count()).toBe(0);
  });

  it("keeps the visit count private to the actor", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const other = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const chapter = await createPublishedChapter(work.id, admin.id, 1);
    await database.chapterOpen.create({
      data: {
        userId: other.id,
        chapterId: chapter.id,
        visitId: randomUUID(),
        occurredAt: now,
      },
    });

    expect(await opens.countRecentVisits(reader.id)).toBe(0);
    expect(await opens.countRecentVisits(other.id)).toBe(1);
  });
});

describe("real HTTP reader open boundary", () => {
  let app: Server;

  beforeEach(async () => {
    await resetReaderFixture();
    const server = await listenOnTestLoopback(
      createExpressApp({
        database,
        logger: pino({ level: "silent" }),
        mediaConfig: createMediaConfig(mediaRoot),
        mediaStorage: storage,
      }),
    );
    ownedServers.push(server);
    app = server;
  });

  afterAll(async () => {
    await closeTestServers(ownedServers);
    await resetReaderFixture();
    await database.$disconnect();
    rmSync(mediaFixtureRoot, { recursive: true, force: true });
  });

  it("answers the first visit with 201 and the replay with 200", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    await createPublishedChapter(work.id, admin.id, 1);
    const visitId = randomUUID();

    const first = await request(app)
      .post(`/api/v1/reader/works/${work.slug}/chapters/1/opens`)
      .set("Authorization", "Bearer " + reader.token)
      .set("Cookie", `${csrfConfig.cookieName}=reader-csrf`)
      .set(csrfConfig.headerName, "reader-csrf")
      .send({ visitId });

    expect(first.status, first.text).toBe(201);
    expect(first.headers["cache-control"]).toBe("private, no-store");
    const acknowledged = readerOpenDataSchema.parse(
      successEnvelopeSchema.parse(first.body).data,
    );
    expect(acknowledged.visitId).toBe(visitId);

    const replay = await request(app)
      .post(`/api/v1/reader/works/${work.slug}/chapters/1/opens`)
      .set("Authorization", "Bearer " + reader.token)
      .set("Cookie", `${csrfConfig.cookieName}=reader-csrf`)
      .set(csrfConfig.headerName, "reader-csrf")
      .send({ visitId });

    expect(replay.status).toBe(200);
    expect(
      readerOpenDataSchema.parse(successEnvelopeSchema.parse(replay.body).data)
        .occurredAt,
    ).toBe(acknowledged.occurredAt);
    expect(await database.chapterOpen.count()).toBe(1);
  });

  it("persists separate A-to-B-to-A entries and deduplicates each entry replay", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const first = await createPublishedChapter(work.id, admin.id, 1);
    const second = await createPublishedChapter(work.id, admin.id, 2);
    const entries = [1, 2, 1].map((chapterNumber) => ({
      chapterNumber,
      visitId: randomUUID(),
    }));
    for (const entry of entries) {
      for (const status of [201, 200]) {
        const response = await request(app)
          .post(
            `/api/v1/reader/works/${work.slug}/chapters/${String(entry.chapterNumber)}/opens`,
          )
          .set("Authorization", "Bearer " + reader.token)
          .set("Cookie", `${csrfConfig.cookieName}=reader-csrf`)
          .set(csrfConfig.headerName, "reader-csrf")
          .send({ visitId: entry.visitId });
        expect(response.status, response.text).toBe(status);
      }
    }
    const rows = await database.chapterOpen.findMany({
      where: { userId: reader.id },
    });
    expect(rows).toHaveLength(3);
    expect(rows.filter((row) => row.chapterId === first.id)).toHaveLength(2);
    expect(rows.filter((row) => row.chapterId === second.id)).toHaveLength(1);
    expect(rows.map((row) => row.visitId).sort()).toEqual(
      entries.map((entry) => entry.visitId).sort(),
    );
    expect(await database.readingProgress.count()).toBe(0);
  });

  it("rejects an invalid visit identity and an extra field without writing an event", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    await createPublishedChapter(work.id, admin.id, 1);

    const invalid = await request(app)
      .post(`/api/v1/reader/works/${work.slug}/chapters/1/opens`)
      .set("Authorization", "Bearer " + reader.token)
      .set("Cookie", `${csrfConfig.cookieName}=reader-csrf`)
      .set(csrfConfig.headerName, "reader-csrf")
      .send({ visitId: "not-a-uuid" });

    expect(invalid.status).toBe(400);
    const invalidEnvelope = errorEnvelopeSchema.parse(invalid.body);
    expect(invalidEnvelope.code).toBe("VALIDATION_ERROR");
    expect(invalidEnvelope.errors?.[0]?.field).toBe("body.visitId");

    const extra = await request(app)
      .post(`/api/v1/reader/works/${work.slug}/chapters/1/opens`)
      .set("Authorization", "Bearer " + reader.token)
      .set("Cookie", `${csrfConfig.cookieName}=reader-csrf`)
      .set(csrfConfig.headerName, "reader-csrf")
      .send({ visitId: randomUUID(), userId: randomUUID() });

    expect(extra.status).toBe(400);
    expect(errorEnvelopeSchema.parse(extra.body).code).toBe("VALIDATION_ERROR");
    expect(await database.chapterOpen.count()).toBe(0);
  });

  it("rejects a malformed raw query encoding with the bad-request code", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    await createPublishedChapter(work.id, admin.id, 1);

    const response = await request(app)
      .post(`/api/v1/reader/works/${work.slug}/chapters/1/opens?%E0%A4%A`)
      .set("Authorization", "Bearer " + reader.token)
      .set("Cookie", `${csrfConfig.cookieName}=reader-csrf`)
      .set(csrfConfig.headerName, "reader-csrf")
      .send({ visitId: randomUUID() });

    expect(response.status).toBe(400);
    expect(errorEnvelopeSchema.parse(response.body).code).toBe("BAD_REQUEST");
    expect(await database.chapterOpen.count()).toBe(0);
  });

  it("denies an anonymous open", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const work = await createPublishedWork(admin.id);
    await createPublishedChapter(work.id, admin.id, 1);

    const response = await request(app)
      .post(`/api/v1/reader/works/${work.slug}/chapters/1/opens`)
      .set("Cookie", `${csrfConfig.cookieName}=reader-csrf`)
      .set(csrfConfig.headerName, "reader-csrf")
      .send({ visitId: randomUUID() });

    expect(response.status).toBe(401);
    expect(response.headers["cache-control"]).toBe("private, no-store");
    expect(await database.chapterOpen.count()).toBe(0);
  });
});
