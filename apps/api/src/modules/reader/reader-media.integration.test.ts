import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import type { Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

import jwt from "jsonwebtoken";
import pino from "pino";
import request from "supertest";
import sharp from "sharp";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  errorEnvelopeSchema,
  readerDescriptorSchema,
  successEnvelopeSchema,
} from "@fury/contracts";
import { createDatabaseClient, UserRole, UserStatus } from "@fury/database";

import { createApp as createExpressApp } from "../../app.js";
import { authConfig, jwtConfig } from "../../core/config/auth.config.js";
import { createMediaConfig } from "../../core/config/media.config.js";
import { mediaSha256 } from "../../infrastructure/media/media-digest.js";
import { MediaStorage } from "../../infrastructure/media/media-storage.js";
import {
  ChapterManagementService,
  PublicationManagementService,
  WorkManagementService,
} from "../content/index.js";
import { animatedImageFixture } from "../../test-support/animated-image.test-helper.js";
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
const works = new WorkManagementService(database);
const chapters = new ChapterManagementService(database);
const publications = new PublicationManagementService(database, {
  currentTime: () => new Date(),
  createIdentifier: randomUUID,
});

const mediaFixtureRoot = mkdtempSync(join(tmpdir(), "fury-reader-media-"));
const mediaRoot = join(mediaFixtureRoot, "persistent");
mkdirSync(mediaRoot);
const mediaConfig = createMediaConfig(mediaRoot);
const ownedServers: Server[] = [];

/**
 * A storage that can hold one read at a gate. The barrier lets a test change
 * the persisted state at a deterministic point between the authorization and the
 * recheck, so the delivery race is exercised without a sleep and with real bytes.
 */
class BarrierMediaStorage extends MediaStorage {
  reads = 0;

  private pending:
    Readonly<{ reached: () => void; proceed: Promise<void> }> | undefined;

  override async read(assetId: string): Promise<Buffer> {
    this.reads += 1;
    const pending = this.pending;
    if (pending !== undefined) {
      this.pending = undefined;
      pending.reached();
      await pending.proceed;
    }
    return super.read(assetId);
  }

  blockNextRead(): Readonly<{ reached: Promise<void>; release: () => void }> {
    let signalReached: () => void = () => {};
    let signalProceed: () => void = () => {};
    const reached = new Promise<void>((resolve) => {
      signalReached = resolve;
    });
    const proceed = new Promise<void>((resolve) => {
      signalProceed = resolve;
    });
    this.pending = { reached: signalReached, proceed };
    return { reached, release: signalProceed };
  }
}

const storage = new BarrierMediaStorage(mediaConfig);

const resetReaderFixture = async (): Promise<void> => {
  await database.$executeRawUnsafe(
    "TRUNCATE admin_user_notes, user_status_events, support_submissions, community_command_receipts, community_moderation_events, community_comment_reports, community_comment_likes, community_comments, media_reference_events, media_references, upload_attempts, gift_bulk_targets, gift_bulk_operations, starter_gift_receipts, gift_grant_commands, gift_grants, user_appearance_selections, account_appearance_slots, account_avatar_bindings, gift_designs, media_assets, publication_events, chapter_pages, chapters, work_tags, work_categories, categories, bookmarks, work_ratings, reading_progress, chapter_opens, works, refresh_tokens, notifications, users",
  );
};

const createIdentity = async (
  role: UserRole = UserRole.USER,
  status: UserStatus = UserStatus.ACTIVE,
): Promise<Readonly<{ id: string; token: string }>> => {
  const suffix = role.toLowerCase() + "-" + randomUUID();
  const user = await database.user.create({
    data: {
      email: suffix + "@reader.example",
      passwordHash: "test-only-hash",
      fullName: suffix + " reader",
      role,
      status,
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

const publishPageAsset = async (
  actorUserId: string,
  bytes: Buffer,
  width: number,
  height: number,
): Promise<string> => {
  const asset = await database.mediaAsset.create({
    data: {
      mediaClass: "CHAPTER_PAGE",
      scope: "ADMIN",
      uploadedByUserId: actorUserId,
      relativeKey: `reader-media-${randomUUID()}`,
      contentType: "image/webp",
      byteLength: bytes.length,
      width,
      height,
      sha256: mediaSha256(bytes),
      status: "AVAILABLE",
      availableAt: new Date(),
    },
  });
  await storage.stage(asset.id, bytes);
  await storage.publish(asset.id);
  return asset.id;
};

const createPublishedWork = async (
  actorUserId: string,
): Promise<{ id: string; slug: string }> => {
  const work = await works.createWork(
    {
      title: "Reader Media Work",
      slug: `reader-media-${randomUUID()}`,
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
  ...assetIds: string[]
): Promise<{ id: string; pageId: string; pageIds: string[] }> => {
  const chapter = await chapters.createChapter(
    workId,
    {
      number,
      title: `Reader Chapter ${String(number)}`,
      pages: assetIds.map((assetId) => ({ assetId })),
    },
    actorUserId,
  );
  await publications.publishChapter(workId, chapter.id, {
    expectedVersion: 0,
    targetState: "published",
  });
  const pages = await database.chapterPage.findMany({
    where: { chapterId: chapter.id },
    orderBy: [{ position: "asc" }, { id: "asc" }],
  });
  const pageIds = pages.map((page) => page.id);
  const pageId = pageIds[0];
  if (pageId === undefined) throw new Error("The Chapter owns no page.");
  return { id: chapter.id, pageId, pageIds };
};

/**
 * A HEAD response carries no body, so the error envelope is read only from a
 * response that has one.
 */
const readErrorEnvelope = (response: request.Response): unknown => {
  const text = response.text;
  if (typeof text !== "string" || text.length === 0) {
    throw new Error("The response carries no body to read.");
  }
  return JSON.parse(text);
};

const staticPage = async (): Promise<Buffer> =>
  sharp({
    create: { width: 600, height: 900, channels: 3, background: "blue" },
  })
    .webp()
    .toBuffer();

describe("real HTTP private reader page delivery", () => {
  let app: Server;

  beforeEach(async () => {
    await resetReaderFixture();
    const server = await listenOnTestLoopback(
      createExpressApp({
        database,
        logger: pino({ level: "silent" }),
        mediaConfig,
        mediaStorage: storage,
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

  it("delivers the stored bytes with the authorized representation headers", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const bytes = await staticPage();
    const assetId = await publishPageAsset(admin.id, bytes, 600, 900);
    const chapter = await createPublishedChapter(work.id, admin.id, 1, assetId);

    const response = await request(app)
      .get(
        `/api/v1/reader/works/${work.slug}/chapters/1/pages/${chapter.pageId}/content?assetId=${assetId}`,
      )
      .set("Authorization", "Bearer " + reader.token);

    expect(response.status, response.text).toBe(200);
    expect(response.headers["content-type"]).toBe("image/webp");
    expect(response.headers["content-length"]).toBe(String(bytes.length));
    expect(response.headers["content-disposition"]).toBe("inline");
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
    expect(response.headers["cache-control"]).toBe("private, no-store");
    expect(Buffer.from(response.body).equals(bytes)).toBe(true);
  });

  it("answers HEAD with the same authorized headers and no bytes", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const bytes = await staticPage();
    const assetId = await publishPageAsset(admin.id, bytes, 600, 900);
    const chapter = await createPublishedChapter(work.id, admin.id, 1, assetId);

    const response = await request(app)
      .head(
        `/api/v1/reader/works/${work.slug}/chapters/1/pages/${chapter.pageId}/content?assetId=${assetId}`,
      )
      .set("Authorization", "Bearer " + reader.token);

    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toBe("image/webp");
    expect(response.headers["content-length"]).toBe(String(bytes.length));
    expect(response.headers["content-disposition"]).toBe("inline");
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
    expect(response.headers["cache-control"]).toBe("private, no-store");
    expect(response.text).toBeUndefined();
  });

  it("delivers a stored animation unchanged", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const animation = await animatedImageFixture("webp", 600, 900, 3);
    const assetId = await publishPageAsset(admin.id, animation, 600, 900);
    const chapter = await createPublishedChapter(work.id, admin.id, 1, assetId);

    const response = await request(app)
      .get(
        `/api/v1/reader/works/${work.slug}/chapters/1/pages/${chapter.pageId}/content?assetId=${assetId}`,
      )
      .set("Authorization", "Bearer " + reader.token);

    expect(response.status, response.text).toBe(200);
    expect(Buffer.from(response.body).equals(animation)).toBe(true);
  });

  it("denies an anonymous request for both GET and HEAD", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const work = await createPublishedWork(admin.id);
    const bytes = await staticPage();
    const assetId = await publishPageAsset(admin.id, bytes, 600, 900);
    const chapter = await createPublishedChapter(work.id, admin.id, 1, assetId);
    const path = `/api/v1/reader/works/${work.slug}/chapters/1/pages/${chapter.pageId}/content?assetId=${assetId}`;

    const anonymousGet = await request(app).get(path);
    expect(anonymousGet.status).toBe(401);
    expect(anonymousGet.headers["cache-control"]).toBe("private, no-store");
    expect(
      errorEnvelopeSchema.parse(readErrorEnvelope(anonymousGet)).code,
    ).toBe("UNAUTHORIZED");

    const anonymousHead = await request(app).head(path);
    expect(anonymousHead.status).toBe(401);
    expect(anonymousHead.headers["cache-control"]).toBe("private, no-store");
    expect(anonymousHead.text).toBeUndefined();
  });

  it("denies an unknown Work, Chapter or page for both GET and HEAD", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const bytes = await staticPage();
    const assetId = await publishPageAsset(admin.id, bytes, 600, 900);
    const chapter = await createPublishedChapter(work.id, admin.id, 1, assetId);
    const authorization = "Bearer " + reader.token;

    const paths = [
      `/api/v1/reader/works/missing-work/chapters/1/pages/${chapter.pageId}/content?assetId=${assetId}`,
      `/api/v1/reader/works/${work.slug}/chapters/9/pages/${chapter.pageId}/content?assetId=${assetId}`,
      `/api/v1/reader/works/${work.slug}/chapters/1/pages/${randomUUID()}/content?assetId=${assetId}`,
    ];
    for (const path of paths) {
      for (const response of [
        await request(app).get(path).set("Authorization", authorization),
        await request(app).head(path).set("Authorization", authorization),
      ]) {
        expect(response.status).toBe(404);
        expect(response.headers["cache-control"]).toBe("private, no-store");
        expect(response.headers["content-type"]).not.toContain("image/");
      }
    }
  });

  it("delivers no bytes when the page was withdrawn before the delivery", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const bytes = await staticPage();
    const assetId = await publishPageAsset(admin.id, bytes, 600, 900);
    const otherAssetId = await publishPageAsset(admin.id, bytes, 600, 900);
    const chapter = await createPublishedChapter(
      work.id,
      admin.id,
      1,
      assetId,
      otherAssetId,
    );

    // The requested page is the last active page, so withdrawing it leaves the
    // remaining active pages with consecutive positions.
    const withdrawnPageId = chapter.pageIds[chapter.pageIds.length - 1];
    if (withdrawnPageId === undefined) {
      throw new Error("The withdrawn page identity is required.");
    }
    await database.chapterPage.update({
      where: { id: withdrawnPageId },
      data: { retiredAt: new Date() },
    });

    const response = await request(app)
      .get(
        `/api/v1/reader/works/${work.slug}/chapters/1/pages/${withdrawnPageId}/content?assetId=${otherAssetId}`,
      )
      .set("Authorization", "Bearer " + reader.token);

    expect(response.status).toBe(404);
    expect(response.headers["content-type"]).not.toContain("image/");
    expect(response.headers["cache-control"]).toBe("private, no-store");
  });

  it("delivers the current binding after the referenced asset was replaced", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const original = await staticPage();
    const originalAssetId = await publishPageAsset(
      admin.id,
      original,
      600,
      900,
    );
    const chapter = await createPublishedChapter(
      work.id,
      admin.id,
      1,
      originalAssetId,
    );

    const replacement = await sharp({
      create: { width: 600, height: 900, channels: 3, background: "red" },
    })
      .webp()
      .toBuffer();
    const replacementAssetId = await publishPageAsset(
      admin.id,
      replacement,
      600,
      900,
    );
    await database.$transaction([
      database.mediaReference.updateMany({
        where: {
          assetId: originalAssetId,
          chapterPageId: chapter.pageId,
          retiredAt: null,
        },
        data: { retiredAt: new Date() },
      }),
      database.mediaReference.create({
        data: {
          assetId: replacementAssetId,
          chapterPageId: chapter.pageId,
          slot: "CHAPTER_PAGE",
        },
      }),
    ]);

    const response = await request(app)
      .get(
        `/api/v1/reader/works/${work.slug}/chapters/1/pages/${chapter.pageId}/content?assetId=${replacementAssetId}`,
      )
      .set("Authorization", "Bearer " + reader.token);

    expect(response.status, response.text).toBe(200);
    expect(Buffer.from(response.body).equals(replacement)).toBe(true);
    expect(Buffer.from(response.body).equals(original)).toBe(false);
  });

  it.each(["replace", "retire"] as const)(
    "keeps the selected reused artwork readable when the distant duplicate is %s",
    async (change) => {
      const admin = await createIdentity(UserRole.ADMIN);
      const reader = await createIdentity();
      const work = await createPublishedWork(admin.id);
      const bytes = await staticPage();
      const assetId = await publishPageAsset(admin.id, bytes, 600, 900);
      const chapter = await createPublishedChapter(
        work.id,
        admin.id,
        1,
        assetId,
      );
      let current = await chapters.getChapter(work.id, chapter.id);
      current = await chapters.updateChapter(
        work.id,
        chapter.id,
        {
          expectedVersion: current.version,
          pages: [{ id: chapter.pageId, assetId }, { assetId }],
        },
        admin.id,
      );
      const duplicate = current.pages[1];
      if (duplicate === undefined) throw new Error("Duplicate page missing");
      const descriptorReply = await request(app)
        .get(`/api/v1/reader/works/${work.slug}/chapters/1`)
        .set("Authorization", "Bearer " + reader.token);
      expect(descriptorReply.status).toBe(200);
      const replacement = await publishPageAsset(admin.id, bytes, 600, 900);
      await chapters.updateChapter(
        work.id,
        chapter.id,
        {
          expectedVersion: current.version,
          pages:
            change === "replace"
              ? [
                  { id: chapter.pageId, assetId },
                  { id: duplicate.id, assetId: replacement },
                ]
              : [{ id: chapter.pageId, assetId }],
        },
        admin.id,
      );
      const selected = await request(app)
        .get(
          `/api/v1/reader/works/${work.slug}/chapters/1/pages/${chapter.pageId}/content?assetId=${assetId}`,
        )
        .set("Authorization", "Bearer " + reader.token);
      expect(selected.status).toBe(200);
      expect(Buffer.from(selected.body).equals(bytes)).toBe(true);
      const obsolete = await request(app)
        .get(
          `/api/v1/reader/works/${work.slug}/chapters/1/pages/${duplicate.id}/content?assetId=${assetId}`,
        )
        .set("Authorization", "Bearer " + reader.token);
      expect(obsolete.status).toBe(change === "replace" ? 409 : 404);
      expect(await database.readingProgress.count()).toBe(0);
      expect(await database.chapterOpen.count()).toBe(0);
    },
  );

  it.each(["before", "during"] as const)(
    "rejects an old descriptor binding when P04 retains the page ID (%s storage read)",
    async (timing) => {
      const admin = await createIdentity(UserRole.ADMIN);
      const reader = await createIdentity();
      const work = await createPublishedWork(admin.id);
      const original = await sharp({
        create: { width: 600, height: 900, channels: 3, background: "blue" },
      })
        .webp({ lossless: true })
        .toBuffer();
      const replacement = await sharp({
        create: { width: 900, height: 600, channels: 3, background: "blue" },
      })
        .webp({ lossless: true })
        .toBuffer();
      expect(replacement.length).toBe(original.length);
      expect(replacement.equals(original)).toBe(false);
      const originalAssetId = await publishPageAsset(
        admin.id,
        original,
        600,
        900,
      );
      const replacementAssetId = await publishPageAsset(
        admin.id,
        replacement,
        900,
        600,
      );
      const chapter = await createPublishedChapter(
        work.id,
        admin.id,
        1,
        originalAssetId,
      );
      const path = `/api/v1/reader/works/${work.slug}/chapters/1/pages/${chapter.pageId}/content?assetId=${originalAssetId}`;
      const readsBefore = storage.reads;
      const barrier = timing === "during" ? storage.blockNextRead() : undefined;
      const pending =
        barrier === undefined
          ? undefined
          : request(app)
              .get(path)
              .set("Authorization", "Bearer " + reader.token)
              .then((response) => response);
      if (barrier !== undefined) await barrier.reached;
      try {
        const current = await chapters.getChapter(work.id, chapter.id);
        const updated = await chapters.updateChapter(
          work.id,
          chapter.id,
          {
            expectedVersion: current.version,
            pages: [{ id: chapter.pageId, assetId: replacementAssetId }],
          },
          admin.id,
        );
        expect(updated.pages).toMatchObject([
          { id: chapter.pageId, assetId: replacementAssetId },
        ]);
      } finally {
        barrier?.release();
      }
      const stale =
        pending === undefined
          ? await request(app)
              .get(path)
              .set("Authorization", "Bearer " + reader.token)
          : await pending;
      expect(stale.status, stale.text).toBe(409);
      expect(errorEnvelopeSchema.parse(readErrorEnvelope(stale)).code).toBe(
        "READER_CONTENT_CHANGED",
      );
      expect(stale.headers["cache-control"]).toBe("private, no-store");
      expect(stale.headers["content-type"]).not.toContain("image/");
      expect(stale.text).not.toContain(replacementAssetId);
      expect(storage.reads - readsBefore).toBe(timing === "before" ? 0 : 1);
      const head = await request(app)
        .head(path)
        .set("Authorization", "Bearer " + reader.token);
      expect(head.status).toBe(409);
      expect(head.text).toBeUndefined();
      const matching = await request(app)
        .get(path.replace(originalAssetId, replacementAssetId))
        .set("Authorization", "Bearer " + reader.token);
      expect(matching.status, matching.text).toBe(200);
      expect(Buffer.from(matching.body).equals(replacement)).toBe(true);
      expect(await database.readingProgress.count()).toBe(0);
      expect(await database.chapterOpen.count()).toBe(0);
    },
  );

  it("requires one valid asset precondition without reading storage", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const bytes = await staticPage();
    const assetId = await publishPageAsset(admin.id, bytes, 600, 900);
    const chapter = await createPublishedChapter(work.id, admin.id, 1, assetId);
    const path = `/api/v1/reader/works/${work.slug}/chapters/1/pages/${chapter.pageId}/content`;
    const readsBefore = storage.reads;
    for (const query of [
      "",
      "?assetId=bad",
      `?assetId=${assetId}&assetId=${assetId}`,
      `?assetId=${assetId}&extra=1`,
      "?assetId[x]=bad",
    ]) {
      const response = await request(app)
        .get(path + query)
        .set("Authorization", "Bearer " + reader.token);
      expect(response.status, response.text).toBe(400);
      expect(errorEnvelopeSchema.parse(readErrorEnvelope(response)).code).toBe(
        "VALIDATION_ERROR",
      );
      expect(response.headers["cache-control"]).toBe("private, no-store");
    }
    const malformed = await request(app)
      .get(path + "?assetId=%ZZ")
      .set("Authorization", "Bearer " + reader.token);
    expect(malformed.status).toBe(400);
    expect(errorEnvelopeSchema.parse(readErrorEnvelope(malformed)).code).toBe(
      "BAD_REQUEST",
    );
    expect(storage.reads).toBe(readsBefore);
  });

  it("delivers no bytes when the page is withdrawn during the storage read", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const bytes = await staticPage();
    const assetId = await publishPageAsset(admin.id, bytes, 600, 900);
    const otherAssetId = await publishPageAsset(admin.id, bytes, 600, 900);
    const chapter = await createPublishedChapter(
      work.id,
      admin.id,
      1,
      assetId,
      otherAssetId,
    );

    const withdrawnPageId = chapter.pageIds[chapter.pageIds.length - 1];
    if (withdrawnPageId === undefined) {
      throw new Error("The withdrawn page identity is required.");
    }
    const barrier = storage.blockNextRead();
    // The request is started before the barrier is awaited, because a supertest
    // request only begins when its promise is consumed.
    const pending = request(app)
      .get(
        `/api/v1/reader/works/${work.slug}/chapters/1/pages/${withdrawnPageId}/content?assetId=${otherAssetId}`,
      )
      .set("Authorization", "Bearer " + reader.token)
      .then((response) => response);

    try {
      await barrier.reached;
      await database.chapterPage.update({
        where: { id: withdrawnPageId },
        data: { retiredAt: new Date() },
      });
    } finally {
      barrier.release();
    }
    const response = await pending;
    expect(response.status).toBe(404);
    expect(response.headers["content-type"]).not.toContain("image/");
    expect(response.headers["cache-control"]).toBe("private, no-store");
  });

  it("reports an unavailable content when the stored file is gone", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const bytes = await staticPage();
    const assetId = await publishPageAsset(admin.id, bytes, 600, 900);
    const chapter = await createPublishedChapter(work.id, admin.id, 1, assetId);
    await storage.remove(assetId);

    const path = `/api/v1/reader/works/${work.slug}/chapters/1/pages/${chapter.pageId}/content?assetId=${assetId}`;
    const authorization = "Bearer " + reader.token;

    const unavailable = await request(app)
      .get(path)
      .set("Authorization", authorization);
    expect(unavailable.status).toBe(503);
    expect(unavailable.headers["content-type"]).not.toContain("image/");
    expect(unavailable.headers["cache-control"]).toBe("private, no-store");
    expect(errorEnvelopeSchema.parse(readErrorEnvelope(unavailable)).code).toBe(
      "READER_CONTENT_UNAVAILABLE",
    );

    const unavailableHead = await request(app)
      .head(path)
      .set("Authorization", authorization);
    expect(unavailableHead.status).toBe(503);
    expect(unavailableHead.headers["content-type"]).not.toContain("image/");
    expect(unavailableHead.headers["cache-control"]).toBe("private, no-store");
    expect(unavailableHead.text).toBeUndefined();
  });

  it("agrees the descriptor geometry with the delivered bytes", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const bytes = await staticPage();
    const assetId = await publishPageAsset(admin.id, bytes, 600, 900);
    const chapter = await createPublishedChapter(work.id, admin.id, 1, assetId);

    const descriptorResponse = await request(app)
      .get(`/api/v1/reader/works/${work.slug}/chapters/1`)
      .set("Authorization", "Bearer " + reader.token);
    expect(descriptorResponse.status).toBe(200);
    const descriptor = readerDescriptorSchema.parse(
      successEnvelopeSchema.parse(descriptorResponse.body).data,
    );
    expect(descriptor.content.contentType).toBe("illustrated");
    if (descriptor.content.contentType !== "illustrated") return;
    const described = descriptor.content.pages[0];
    expect(described?.width).toBe(600);
    expect(described?.height).toBe(900);

    const contentResponse = await request(app)
      .get(
        `/api/v1/reader/works/${work.slug}/chapters/1/pages/${chapter.pageId}/content?assetId=${assetId}`,
      )
      .set("Authorization", "Bearer " + reader.token);
    expect(contentResponse.status).toBe(200);
    const geometry = await sharp(Buffer.from(contentResponse.body)).metadata();
    expect(geometry.width).toBe(described?.width);
    expect(geometry.height).toBe(described?.height);
  });

  it("denies a reader direct media access while the administrator preview still works", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const bytes = await staticPage();
    const assetId = await publishPageAsset(admin.id, bytes, 600, 900);
    await createPublishedChapter(work.id, admin.id, 1, assetId);

    const directReader = await request(app)
      .get(`/api/v1/media/assets/${assetId}/content`)
      .set("Authorization", "Bearer " + reader.token);
    expect(directReader.status).toBe(404);
    expect(directReader.headers["content-type"]).not.toContain("image/");

    const directAdmin = await request(app)
      .get(`/api/v1/media/assets/${assetId}/content`)
      .set("Authorization", "Bearer " + admin.token);
    expect(directAdmin.status).toBe(200);
    expect(Buffer.from(directAdmin.body).equals(bytes)).toBe(true);
  });

  it("does not expand the public content permissions through the reader route", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const reader = await createIdentity();
    const work = await createPublishedWork(admin.id);
    const bytes = await staticPage();
    const assetId = await publishPageAsset(admin.id, bytes, 600, 900);
    const chapter = await createPublishedChapter(work.id, admin.id, 1, assetId);

    const anonymous = await request(app).get(
      `/api/v1/reader/works/${work.slug}/chapters/1/pages/${chapter.pageId}/content?assetId=${assetId}`,
    );
    expect(anonymous.status).toBe(401);

    const authenticated = await request(app)
      .get(
        `/api/v1/reader/works/${work.slug}/chapters/1/pages/${chapter.pageId}/content?assetId=${assetId}`,
      )
      .set("Authorization", "Bearer " + reader.token);
    expect(authenticated.status).toBe(200);
  });
});
