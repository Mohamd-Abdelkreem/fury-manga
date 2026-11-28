import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import type { Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

import jwt from "jsonwebtoken";
import pino from "pino";
import request from "supertest";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  errorEnvelopeSchema,
  readerDescriptorSchema,
  readerProgressSchema,
  readerResumeSchema,
  readerSaveDataSchema,
  successEnvelopeSchema,
} from "@fury/contracts";
import { createDatabaseClient, UserRole, UserStatus } from "@fury/database";

import { createApp as createExpressApp } from "../../app.js";
import { authConfig, jwtConfig } from "../../core/config/auth.config.js";
import { csrfConfig } from "../../core/config/csrf.config.js";
import { createMediaConfig } from "../../core/config/media.config.js";
import { createLogger } from "../../infrastructure/logger/logger.js";
import { generateTokenPair } from "../../infrastructure/security/jwt-tokens.js";
import {
  ChapterManagementService,
  PublicationManagementService,
  WorkManagementService,
} from "../content/index.js";
import { prepareWorkForPublication } from "../../test-support/content-publication-fixture.test-helper.js";
import {
  closeTestServers,
  listenOnTestLoopback,
} from "../../test-support/http-server.test-helper.js";

const databaseUrl = process.env["DATABASE_URL"];
if (databaseUrl === undefined) {
  throw new Error("The Testcontainers DATABASE_URL was not provided.");
}

const database = createDatabaseClient(databaseUrl);
const mediaFixtureRoot = mkdtempSync(join(tmpdir(), "fury-reader-media-"));
const mediaRoot = join(mediaFixtureRoot, "persistent");
mkdirSync(mediaRoot);
const mediaConfig = createMediaConfig(mediaRoot);
const ownedServers: Server[] = [];

const works = new WorkManagementService(database);
const chapters = new ChapterManagementService(database);
const publications = new PublicationManagementService(database, {
  currentTime: () => new Date(),
  createIdentifier: randomUUID,
});

const resetReaderFixture = async (): Promise<void> => {
  await database.$executeRawUnsafe(
    "TRUNCATE admin_user_notes, user_status_events, support_submissions, community_command_receipts, community_moderation_events, community_comment_reports, community_comment_likes, community_comments, media_reference_events, media_references, upload_attempts, gift_bulk_targets, gift_bulk_operations, starter_gift_receipts, gift_grant_commands, gift_grants, user_appearance_selections, account_appearance_slots, account_avatar_bindings, gift_designs, media_assets, publication_events, chapter_pages, chapters, work_tags, work_categories, categories, bookmarks, work_ratings, reading_progress, chapter_opens, works, refresh_tokens, notifications, users",
  );
};

const createIdentity = async (
  role: UserRole = UserRole.USER,
  status: UserStatus = UserStatus.ACTIVE,
  options: Readonly<{ verified?: boolean; expired?: boolean }> = {},
): Promise<Readonly<{ id: string; token: string }>> => {
  const suffix = role.toLowerCase() + "-" + randomUUID();
  // An unverified account is a pending account, so the persisted account state
  // stays consistent with the database's own account-state rule.
  const verified = options.verified !== false;
  const user = await database.user.create({
    data: {
      email: suffix + "@reader.example",
      passwordHash: "test-only-hash",
      fullName: suffix + " reader",
      role,
      status: verified ? status : UserStatus.PENDING_VERIFICATION,
      emailVerifiedAt: verified ? new Date() : null,
    },
  });
  if (options.expired === true) {
    // The access token carries the configured lifetime, so an expired one is
    // signed here with the same claims and options and a past expiry.
    const tokenId = randomUUID();
    return {
      id: user.id,
      token: jwt.sign(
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
          expiresIn: -60,
          issuer: authConfig.issuer,
          audience: authConfig.audience,
        },
      ),
    };
  }
  const token = generateTokenPair({
    userId: user.id,
    tokenId: randomUUID(),
    role,
    email: user.email,
    rememberMe: false,
    absoluteExpiresAt: new Date(Date.now() + 60_000),
  }).accessToken;
  return { id: user.id, token };
};

const createPublishedWork = async (
  actorUserId: string,
): Promise<{ id: string; slug: string }> => {
  const work = await works.createWork(
    {
      title: "Reader HTTP Work",
      slug: `reader-http-${randomUUID()}`,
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
): Promise<{ id: string; pageId: string; assetId: string }> => {
  const asset = await database.mediaAsset.create({
    data: {
      mediaClass: "CHAPTER_PAGE",
      scope: "ADMIN",
      uploadedByUserId: actorUserId,
      relativeKey: `reader-http-page-${randomUUID()}`,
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
  const page = await database.chapterPage.findFirstOrThrow({
    where: { chapterId: chapter.id },
    orderBy: [{ position: "asc" }, { id: "asc" }],
  });
  return { id: chapter.id, pageId: page.id, assetId: asset.id };
};

/**
 * The caller's own acknowledged position, so a read has something real to
 * project.
 */
const saveProgress = async (
  userId: string,
  chapterId: string,
  locator: unknown,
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
    },
  });
};

const readRowCounts = async (): Promise<
  Readonly<{
    progress: number;
    opens: number;
    chapters: number;
    assets: number;
  }>
> => {
  const progress = await database.readingProgress.count();
  const opens = await database.chapterOpen.count();
  const chapterCount = await database.chapter.count();
  const assetCount = await database.mediaAsset.count();
  return {
    progress,
    opens,
    chapters: chapterCount,
    assets: assetCount,
  };
};

describe("real HTTP reader boundary", () => {
  let app: Server;

  beforeEach(async () => {
    await resetReaderFixture();
    const server = await listenOnTestLoopback(
      createExpressApp({
        database,
        logger: pino({ level: "silent" }),
        mediaConfig,
      }),
    );
    ownedServers.push(server);
    app = server;
  });

  afterEach(async () => {
    await closeTestServers(ownedServers);
  });

  afterAll(async () => {
    await resetReaderFixture();
    await database.$disconnect();
    rmSync(mediaFixtureRoot, { recursive: true, force: true });
  });

  it.each([
    { method: "put", suffix: "progress", limit: 60 },
    { method: "post", suffix: "opens", limit: 30 },
  ] as const)(
    "enforces the per-account $suffix ceiling without writing rejected commands",
    async ({ method, suffix, limit }) => {
      const admin = await createIdentity(UserRole.ADMIN);
      const reader = await createIdentity();
      const other = await createIdentity();
      const work = await createPublishedWork(admin.id);
      const chapter = await createPublishedChapter(work.id, admin.id, 1);
      const proxyApp = createExpressApp({
        database,
        logger: pino({ level: "silent" }),
        mediaConfig,
      });
      proxyApp.set("trust proxy", "loopback");
      const proxyServer = await listenOnTestLoopback(proxyApp);
      ownedServers.push(proxyServer);
      const chapterPath = `/api/v1/reader/works/${work.slug}/chapters/1`;
      const send = (token: string, source: string, body = {}) =>
        request(proxyServer)
          [method](`${chapterPath}/${suffix}`)
          .set("X-Forwarded-For", source)
          .set("Authorization", "Bearer " + token)
          .set("Cookie", `${csrfConfig.cookieName}=reader-csrf`)
          .set(csrfConfig.headerName, "reader-csrf")
          .send(body);
      const descriptor = await request(proxyServer)
        .get(chapterPath)
        .set("Authorization", "Bearer " + reader.token);
      const { contentToken } = readerDescriptorSchema.parse(
        successEnvelopeSchema.parse(descriptor.body).data,
      );
      const page = {
        kind: "illustrated",
        pageId: chapter.pageId,
        assetId: chapter.assetId,
      };
      const validCommand =
        suffix === "opens"
          ? { visitId: randomUUID() }
          : {
              commandId: randomUUID(),
              expectedVersion: 0,
              contentToken,
              position: { ...page, offset: 0.25 },
              readingEdge: { ...page, fraction: 0.5 },
              approximatePercentage: 50,
            };
      for (let index = 0; index < limit; index++)
        expect(
          (
            await send(
              reader.token,
              index < limit / 2 ? "203.0.113.10" : "203.0.113.11",
            )
          ).status,
        ).toBe(400);
      const limited = await send(reader.token, "203.0.113.11", validCommand);
      expect(limited.status).toBe(429);
      expect(errorEnvelopeSchema.parse(limited.body).code).toBe(
        "RATE_LIMIT_EXCEEDED",
      );
      expect(Number(limited.headers["retry-after"])).toBeGreaterThan(0);
      expect(limited.headers["cache-control"]).toBe("private, no-store");
      expect(await database.readingProgress.count()).toBe(0);
      expect(await database.chapterOpen.count()).toBe(0);
      const otherResponse = await send(
        other.token,
        "203.0.113.11",
        validCommand,
      );
      expect(otherResponse.status, otherResponse.text).toBe(
        suffix === "opens" ? 201 : 200,
      );
    },
  );

  it("delivers the protected descriptor to an ordinary active verified reader", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const chapter = await createPublishedChapter(work.id, admin.id, 1);

    const response = await request(app)
      .get(`/api/v1/reader/works/${work.slug}/chapters/1`)
      .set("Authorization", "Bearer " + reader.token);

    expect(response.status, JSON.stringify(response.body)).toBe(200);
    expect(response.headers["cache-control"]).toBe("private, no-store");
    const envelope = successEnvelopeSchema.parse(response.body);
    const descriptor = readerDescriptorSchema.parse(envelope.data);
    expect(descriptor.workSlug).toBe(work.slug);
    expect(descriptor.chapterId).toBe(chapter.id);
    expect(descriptor.chapterNumber).toBe(1);
    expect(descriptor.content.contentType).toBe("illustrated");
  });

  it("delivers the same descriptor to an administrator reading as an ordinary reader", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const work = await createPublishedWork(admin.id);
    await createPublishedChapter(work.id, admin.id, 1);

    const response = await request(app)
      .get(`/api/v1/reader/works/${work.slug}/chapters/1`)
      .set("Authorization", "Bearer " + admin.token);

    expect(response.status, JSON.stringify(response.body)).toBe(200);
    const descriptor = readerDescriptorSchema.parse(
      successEnvelopeSchema.parse(response.body).data,
    );
    expect(descriptor.workSlug).toBe(work.slug);
  });

  it("denies an absent, expired, unverified or suspended account without disclosing the Chapter", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const work = await createPublishedWork(admin.id);
    await createPublishedChapter(work.id, admin.id, 1);
    const path = `/api/v1/reader/works/${work.slug}/chapters/1`;
    const before = await readRowCounts();

    const denied = [
      await request(app).get(path),
      await request(app)
        .get(path)
        .set(
          "Authorization",
          "Bearer " +
            (
              await createIdentity(UserRole.USER, UserStatus.ACTIVE, {
                expired: true,
              })
            ).token,
        ),
      await request(app)
        .get(path)
        .set(
          "Authorization",
          "Bearer " +
            (
              await createIdentity(UserRole.USER, UserStatus.ACTIVE, {
                verified: false,
              })
            ).token,
        ),
      await request(app)
        .get(path)
        .set(
          "Authorization",
          "Bearer " +
            (await createIdentity(UserRole.USER, UserStatus.SUSPENDED)).token,
        ),
    ];

    for (const response of denied) {
      expect(response.status).toBe(401);
      expect(response.headers["cache-control"]).toBe("private, no-store");
      const envelope = errorEnvelopeSchema.parse(response.body);
      expect(envelope.code).toBe("UNAUTHORIZED");
      const serialized = JSON.stringify(envelope);
      expect(serialized).not.toContain(work.slug);
      expect(serialized).not.toContain("Reader Chapter 1");
    }

    expect(await readRowCounts()).toEqual(before);
  });

  it("denies an unknown Work or Chapter with the same not-found outcome", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    await createPublishedChapter(work.id, admin.id, 1);
    const before = await readRowCounts();

    const unknownWork = await request(app)
      .get("/api/v1/reader/works/missing-work/chapters/1")
      .set("Authorization", "Bearer " + reader.token);
    const unknownChapter = await request(app)
      .get(`/api/v1/reader/works/${work.slug}/chapters/9`)
      .set("Authorization", "Bearer " + reader.token);

    const messages = [unknownWork, unknownChapter].map((response) => {
      expect(response.status).toBe(404);
      expect(response.headers["cache-control"]).toBe("private, no-store");
      const envelope = errorEnvelopeSchema.parse(response.body);
      expect(envelope.code).toBe("NOT_FOUND");
      return envelope.message;
    });
    // The two identities are indistinguishable, so neither discloses which part
    // of the requested Chapter did not resolve.
    expect(messages[0]).toBe(messages[1]);

    expect(await readRowCounts()).toEqual(before);
  });

  it("denies an unpublished Work and an unpublished Chapter with the same not-found outcome", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const chapter = await createPublishedChapter(work.id, admin.id, 1);
    await publications.publishChapter(work.id, chapter.id, {
      expectedVersion: 1,
      targetState: "draft",
    });
    const before = await readRowCounts();

    const response = await request(app)
      .get(`/api/v1/reader/works/${work.slug}/chapters/1`)
      .set("Authorization", "Bearer " + reader.token);

    expect(response.status).toBe(404);
    expect(response.headers["cache-control"]).toBe("private, no-store");
    expect(await readRowCounts()).toEqual(before);
  });

  it("rejects an invalid parsed parameter with the shared validation error shape", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    await createPublishedChapter(work.id, admin.id, 1);

    const response = await request(app)
      .get(`/api/v1/reader/works/${work.slug}/chapters/0`)
      .set("Authorization", "Bearer " + reader.token);

    expect(response.status).toBe(400);
    expect(response.headers["cache-control"]).toBe("private, no-store");
    const envelope = errorEnvelopeSchema.parse(response.body);
    expect(envelope.code).toBe("VALIDATION_ERROR");
    expect(envelope.errors?.[0]?.field).toMatch(/^params\./u);
  });

  it("rejects an extra query field with the shared validation error shape", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    await createPublishedChapter(work.id, admin.id, 1);

    const response = await request(app)
      .get(`/api/v1/reader/works/${work.slug}/chapters/1?unexpected=1`)
      .set("Authorization", "Bearer " + reader.token);

    expect(response.status).toBe(400);
    expect(response.headers["cache-control"]).toBe("private, no-store");
    const envelope = errorEnvelopeSchema.parse(response.body);
    expect(envelope.code).toBe("VALIDATION_ERROR");
    // The shared error names the target and never echoes the unknown key.
    expect(envelope.errors?.[0]?.field).toBe("query");
    expect(envelope.errors?.[0]?.message).toBe("Unknown field.");
  });

  it("rejects a malformed raw query encoding with the bad-request code", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    await createPublishedChapter(work.id, admin.id, 1);

    const response = await request(app)
      .get(`/api/v1/reader/works/${work.slug}/chapters/1?%E0%A4%A`)
      .set("Authorization", "Bearer " + reader.token);

    expect(response.status).toBe(400);
    expect(response.headers["cache-control"]).toBe("private, no-store");
    const envelope = errorEnvelopeSchema.parse(response.body);
    expect(envelope.code).toBe("BAD_REQUEST");
    expect(envelope.errors).toBeUndefined();
  });

  it("reads the caller's own progress and never another account's", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const other = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const chapter = await createPublishedChapter(work.id, admin.id, 1);
    const locator = {
      kind: "illustrated",
      pageId: chapter.pageId,
      assetId: chapter.assetId,
      offset: 0.25,
    };
    await saveProgress(other.id, chapter.id, locator);

    const ownProgress = await request(app)
      .get(`/api/v1/reader/works/${work.slug}/chapters/1/progress`)
      .set("Authorization", "Bearer " + reader.token);

    expect(ownProgress.status).toBe(200);
    expect(ownProgress.headers["cache-control"]).toBe("private, no-store");
    const projected = readerProgressSchema.parse(
      successEnvelopeSchema.parse(ownProgress.body).data,
    );
    expect(projected).toEqual({ state: "none" });

    await saveProgress(reader.id, chapter.id, locator);
    const ownSaved = await request(app)
      .get(`/api/v1/reader/works/${work.slug}/chapters/1/progress`)
      .set("Authorization", "Bearer " + reader.token);
    const saved = readerProgressSchema.parse(
      successEnvelopeSchema.parse(ownSaved.body).data,
    );
    expect(saved.state).toBe("saved");
    if (saved.state !== "saved") return;
    expect(saved.version).toBe(4);
    expect(saved.anchorStatus).toBe("valid");
  });

  it("derives the resume and reports an owned unavailable history", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const chapter = await createPublishedChapter(work.id, admin.id, 1);
    await saveProgress(reader.id, chapter.id, {
      kind: "illustrated",
      pageId: chapter.pageId,
      assetId: chapter.assetId,
      offset: 0.25,
    });
    const before = await readRowCounts();

    const available = await request(app)
      .get(`/api/v1/reader/works/${work.slug}/resume`)
      .set("Authorization", "Bearer " + reader.token);
    expect(available.status).toBe(200);
    expect(available.headers["cache-control"]).toBe("private, no-store");
    const projected = readerResumeSchema.parse(
      successEnvelopeSchema.parse(available.body).data,
    );
    expect(projected.state).toBe("available");
    if (projected.state !== "available") return;
    expect(projected.destination.chapterId).toBe(chapter.id);
    expect(projected.anchorStatus).toBe("valid");

    await publications.publishChapter(work.id, chapter.id, {
      expectedVersion: 1,
      targetState: "draft",
    });
    const unavailable = await request(app)
      .get(`/api/v1/reader/works/${work.slug}/resume`)
      .set("Authorization", "Bearer " + reader.token);
    expect(unavailable.status).toBe(200);
    const unavailableResult = readerResumeSchema.parse(
      successEnvelopeSchema.parse(unavailable.body).data,
    );
    expect(unavailableResult).toEqual({
      state: "unavailable",
      historyPresent: true,
      completed: true,
    });

    // Reading the resume and the progress changed no state at all.
    expect(await readRowCounts()).toEqual(before);
  });

  it("saves the progress through the authenticated write route", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const chapter = await createPublishedChapter(work.id, admin.id, 1);
    const descriptor = await request(app)
      .get(`/api/v1/reader/works/${work.slug}/chapters/1`)
      .set("Authorization", "Bearer " + reader.token);
    const contentToken = (
      successEnvelopeSchema.parse(descriptor.body).data as {
        contentToken: string;
      }
    ).contentToken;

    const response = await request(app)
      .put(`/api/v1/reader/works/${work.slug}/chapters/1/progress`)
      .set("Authorization", "Bearer " + reader.token)
      .set("Cookie", `${csrfConfig.cookieName}=reader-csrf`)
      .set(csrfConfig.headerName, "reader-csrf")
      .send({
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
        approximatePercentage: 50,
      });

    expect(response.status, response.text).toBe(200);
    expect(response.headers["cache-control"]).toBe("private, no-store");
    const saved = readerSaveDataSchema.parse(
      successEnvelopeSchema.parse(response.body).data,
    );
    expect(saved.outcome).toBe("saved");
    expect(saved.progress.state).toBe("saved");
    expect(saved.progress.version).toBe(1);
  });

  it("returns the reader conflict envelope for concurrent same-base HTTP saves", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const chapter = await createPublishedChapter(work.id, admin.id, 1);
    const descriptorResponse = await request(app)
      .get(`/api/v1/reader/works/${work.slug}/chapters/1`)
      .set("Authorization", "Bearer " + reader.token);
    const descriptor = readerDescriptorSchema.parse(
      successEnvelopeSchema.parse(descriptorResponse.body).data,
    );
    const commands = [0.25, 0.75].map((offset) => ({
      commandId: randomUUID(),
      expectedVersion: 0,
      contentToken: descriptor.contentToken,
      position: {
        kind: "illustrated",
        pageId: chapter.pageId,
        assetId: chapter.assetId,
        offset,
      },
      readingEdge: {
        kind: "illustrated",
        pageId: chapter.pageId,
        assetId: chapter.assetId,
        fraction: offset,
      },
      approximatePercentage: offset * 100,
    }));
    const responses = await Promise.all(
      commands.map((command) =>
        request(app)
          .put(`/api/v1/reader/works/${work.slug}/chapters/1/progress`)
          .set("Authorization", "Bearer " + reader.token)
          .set("Cookie", `${csrfConfig.cookieName}=reader-csrf`)
          .set(csrfConfig.headerName, "reader-csrf")
          .send(command),
      ),
    );
    expect(responses.map((response) => response.status).sort()).toEqual([
      200, 409,
    ]);
    const loser = responses.find((response) => response.status === 409);
    expect(errorEnvelopeSchema.parse(loser?.body).code).toBe(
      "READING_PROGRESS_CONFLICT",
    );
    const winnerIndex = responses.findIndex(
      (response) => response.status === 200,
    );
    const winner = commands[winnerIndex];
    const stored = await database.readingProgress.findUniqueOrThrow({
      where: { userId_chapterId: { userId: reader.id, chapterId: chapter.id } },
    });
    expect(stored.version).toBe(1);
    expect(stored.lastCommandId).toBe(winner?.commandId);
    expect(stored.locator).toEqual(winner?.position);
    expect(stored.percentage).toBe(winner?.approximatePercentage);
    expect(await database.chapterOpen.count()).toBe(0);
  });

  it("keeps early oversized reader bodies private with the documented 413 envelope", async () => {
    const response = await request(app)
      .put("/api/v1/reader/works/example/chapters/1/progress")
      .send({ padding: "x".repeat(1_100_000) });
    expect(response.status).toBe(413);
    expect(response.headers["cache-control"]).toBe("private, no-store");
    expect(errorEnvelopeSchema.parse(response.body).code).toBe(
      "PAYLOAD_TOO_LARGE",
    );
    expect(await readRowCounts()).toEqual({
      progress: 0,
      opens: 0,
      chapters: 0,
      assets: 0,
    });
  });

  it("rejects an unsafe save without the CSRF token", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    await createPublishedChapter(work.id, admin.id, 1);

    const response = await request(app)
      .put(`/api/v1/reader/works/${work.slug}/chapters/1/progress`)
      .set("Authorization", "Bearer " + reader.token)
      .send({});

    expect(response.status).toBe(403);
    expect(response.headers["cache-control"]).toBe("private, no-store");
  });

  it("rejects a foreign position and an extra authority field with the shared validation shape", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const chapter = await createPublishedChapter(work.id, admin.id, 1);
    const descriptor = await request(app)
      .get(`/api/v1/reader/works/${work.slug}/chapters/1`)
      .set("Authorization", "Bearer " + reader.token);
    const contentToken = (
      successEnvelopeSchema.parse(descriptor.body).data as {
        contentToken: string;
      }
    ).contentToken;
    const base = {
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
      approximatePercentage: 50,
    };

    const foreign = await request(app)
      .put(`/api/v1/reader/works/${work.slug}/chapters/1/progress`)
      .set("Authorization", "Bearer " + reader.token)
      .set("Cookie", `${csrfConfig.cookieName}=reader-csrf`)
      .set(csrfConfig.headerName, "reader-csrf")
      .send({
        ...base,
        position: {
          kind: "illustrated",
          pageId: randomUUID(),
          assetId: chapter.assetId,
          offset: 0.25,
        },
      });
    expect(foreign.status).toBe(400);
    const foreignEnvelope = errorEnvelopeSchema.parse(foreign.body);
    expect(foreignEnvelope.code).toBe("VALIDATION_ERROR");
    expect(foreignEnvelope.errors?.[0]?.field).toBe("body.position");
    expect(foreign.text).not.toContain(chapter.pageId);

    const extra = await request(app)
      .put(`/api/v1/reader/works/${work.slug}/chapters/1/progress`)
      .set("Authorization", "Bearer " + reader.token)
      .set("Cookie", `${csrfConfig.cookieName}=reader-csrf`)
      .set(csrfConfig.headerName, "reader-csrf")
      .send({ ...base, userId: randomUUID() });
    expect(extra.status).toBe(400);
    const extraEnvelope = errorEnvelopeSchema.parse(extra.body);
    expect(extraEnvelope.code).toBe("VALIDATION_ERROR");
    expect(extraEnvelope.errors?.[0]?.field).toBe("body");
  });

  it("keeps the content-token and version conflicts distinct", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const chapter = await createPublishedChapter(work.id, admin.id, 1);
    const descriptor = await request(app)
      .get(`/api/v1/reader/works/${work.slug}/chapters/1`)
      .set("Authorization", "Bearer " + reader.token);
    const contentToken = (
      successEnvelopeSchema.parse(descriptor.body).data as {
        contentToken: string;
      }
    ).contentToken;
    const base = {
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
      approximatePercentage: 50,
    };

    const staleToken = await request(app)
      .put(`/api/v1/reader/works/${work.slug}/chapters/1/progress`)
      .set("Authorization", "Bearer " + reader.token)
      .set("Cookie", `${csrfConfig.cookieName}=reader-csrf`)
      .set(csrfConfig.headerName, "reader-csrf")
      .send({ ...base, contentToken: "f".repeat(64) });
    expect(staleToken.status).toBe(409);
    expect(errorEnvelopeSchema.parse(staleToken.body).code).toBe(
      "READER_CONTENT_CHANGED",
    );

    const staleVersion = await request(app)
      .put(`/api/v1/reader/works/${work.slug}/chapters/1/progress`)
      .set("Authorization", "Bearer " + reader.token)
      .set("Cookie", `${csrfConfig.cookieName}=reader-csrf`)
      .set(csrfConfig.headerName, "reader-csrf")
      .send({ ...base, expectedVersion: 9 });
    expect(staleVersion.status).toBe(409);
    expect(errorEnvelopeSchema.parse(staleVersion.body).code).toBe(
      "READING_PROGRESS_CONFLICT",
    );
  });

  it("keeps the raw reader path out of the log and no-store on an early error", async () => {
    const messages: string[] = [];
    const observedApp = await listenOnTestLoopback(
      createExpressApp({
        database,
        logger: createLogger({
          level: "info",
          pretty: false,
          destination: {
            write(message: string) {
              messages.push(message);
            },
          },
        }),
        mediaConfig: createMediaConfig(mediaRoot),
      }),
    );
    const reader = await createIdentity();
    const sentinel = "READER-PRIVACY-SENTINEL";

    const response = await request(observedApp)
      .get(`/api/v1/reader/works/${sentinel}/chapters/1`)
      .set("Authorization", "Bearer " + reader.token);

    expect(response.status).toBe(404);
    expect(response.headers["cache-control"]).toBe("private, no-store");
    expect(response.text).not.toContain(sentinel);
    const serialized = messages.join("");
    expect(serialized).not.toContain(sentinel);
    await closeTestServers([observedApp]);
  });

  it("does not reveal an unknown Work through the progress or the resume", async () => {
    const reader = await createIdentity();
    const before = await readRowCounts();

    for (const path of [
      "/api/v1/reader/works/missing-work/chapters/1/progress",
      "/api/v1/reader/works/missing-work/resume",
    ]) {
      const response = await request(app)
        .get(path)
        .set("Authorization", "Bearer " + reader.token);
      expect(response.status).toBe(404);
      expect(response.headers["cache-control"]).toBe("private, no-store");
    }

    expect(await readRowCounts()).toEqual(before);
  });

  it("rejects a request body on the bodyless descriptor read", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    await createPublishedChapter(work.id, admin.id, 1);

    const response = await request(app)
      .get(`/api/v1/reader/works/${work.slug}/chapters/1`)
      .set("Authorization", "Bearer " + reader.token)
      .set("Content-Type", "application/json")
      .send({ unexpected: true });

    expect(response.status).toBe(400);
    expect(response.headers["cache-control"]).toBe("private, no-store");
    const envelope = errorEnvelopeSchema.parse(response.body);
    expect(envelope.code).toBe("VALIDATION_ERROR");
    expect(envelope.errors?.[0]?.field).toBe("body");
  });
});
