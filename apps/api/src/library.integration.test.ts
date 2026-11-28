import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import type { Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

import argon2 from "argon2";
import pino from "pino";
import request from "supertest";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  authSessionDataSchema,
  bookmarkDataSchema,
  bookmarkRemovalDataSchema,
  errorEnvelopeSchema,
  libraryListDataSchema,
  librarySummaryDataSchema,
  personalWorkStateSchema,
  publicWorkRatingDataSchema,
  successEnvelopeSchema,
  workRatingDataSchema,
} from "@fury/contracts";
import { createDatabaseClient, UserRole, UserStatus } from "@fury/database";

import { createApp as createExpressApp } from "./app.js";
import { rateLimitConfig } from "./core/config/rate-limit.config.js";
import { prepareWorkForPublication } from "./test-support/content-publication-fixture.test-helper.js";
import { createMediaConfig } from "./core/config/media.config.js";
import { PublicationManagementService } from "./modules/content/publication-management.service.js";
import { WorkManagementService } from "./modules/content/work-management.service.js";
import { generateTokenPair } from "./infrastructure/security/jwt-tokens.js";
import {
  closeTestServers,
  listenOnTestLoopback,
} from "./test-support/http-server.test-helper.js";

const databaseUrl = process.env["DATABASE_URL"];
if (databaseUrl === undefined) {
  throw new Error("The Testcontainers DATABASE_URL was not provided.");
}

const database = createDatabaseClient(databaseUrl);
const mediaFixtureRoot = mkdtempSync(join(tmpdir(), "fury-library-media-"));
const mediaRoot = join(mediaFixtureRoot, "persistent");
mkdirSync(mediaRoot);
const mediaConfig = createMediaConfig(mediaRoot);
const ownedServers: Server[] = [];
const csrfToken = "library-integration-csrf";
const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const;

const createIdentity = async (
  role: UserRole = UserRole.USER,
  status: UserStatus = UserStatus.ACTIVE,
  options: Readonly<{ verified?: boolean; password?: string }> = {},
) => {
  const suffix = role.toLowerCase() + "-" + randomUUID();
  const user = await database.user.create({
    data: {
      email: suffix + "@library.example",
      passwordHash:
        options.password === undefined
          ? "test-only-hash"
          : await argon2.hash(options.password, ARGON2_OPTIONS),
      fullName: suffix + " library user",
      role,
      status,
      emailVerifiedAt: options.verified === false ? null : new Date(),
    },
  });
  const token = generateTokenPair({
    userId: user.id,
    tokenId: randomUUID(),
    role,
    email: user.email,
    rememberMe: false,
    absoluteExpiresAt: new Date(Date.now() + 60_000),
  }).accessToken;
  return { user, token };
};

const authorize = (test: request.Test, token: string): request.Test =>
  test
    .set("Authorization", "Bearer " + token)
    .set("Cookie", "csrfToken=" + csrfToken)
    .set("x-csrf-token", csrfToken);

const setCookies = (response: request.Response): string[] => {
  const value: unknown = response.headers["set-cookie"];
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : typeof value === "string"
      ? [value]
      : [];
};

const parseErrorBody = (response: { readonly body: unknown }) =>
  errorEnvelopeSchema.parse(response.body);

const responseHasNoBody = (response: {
  readonly text?: string | undefined;
}): boolean => response.text === undefined || response.text.length === 0;

const resetLibraryFixture = async (): Promise<void> => {
  await database.$executeRawUnsafe(
    "TRUNCATE admin_user_notes, user_status_events, support_submissions, community_command_receipts, community_moderation_events, community_comment_reports, community_comment_likes, community_comments, media_reference_events, media_references, upload_attempts, gift_bulk_targets, gift_bulk_operations, starter_gift_receipts, gift_grant_commands, gift_grants, user_appearance_selections, account_appearance_slots, account_avatar_bindings, gift_designs, media_assets, publication_events, chapter_pages, chapters, work_tags, work_categories, categories, bookmarks, work_ratings, reading_progress, chapter_opens, works, refresh_tokens, notifications, users",
  );
};

const createEligibleWork = async (): Promise<{ id: string; slug: string }> => {
  const admin = await createIdentity(UserRole.ADMIN);
  const works = new WorkManagementService(database);
  const publications = new PublicationManagementService(database, {
    currentTime: () => new Date(),
    createIdentifier: randomUUID,
  });
  const work = await works.createWork(
    {
      title: "Library HTTP Work",
      slug: `library-http-${randomUUID()}`,
      type: "manga",
      storyStatus: "ongoing",
    },
    admin.user.id,
  );
  await prepareWorkForPublication(database, work.id);
  const prepared = await works.getWork(work.id);
  await publications.publishWork(work.id, {
    expectedVersion: prepared.version,
    targetState: "published",
  });
  return { id: work.id, slug: work.slug };
};

describe("real HTTP library boundary", () => {
  let app: Server;

  beforeEach(async () => {
    await resetLibraryFixture();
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
    await resetLibraryFixture();
    await database.$disconnect();
    rmSync(mediaFixtureRoot, { recursive: true, force: true });
  });

  it("saves, lists, reads and removes a personal bookmark over real HTTP", async () => {
    const reader = await createIdentity();
    const work = await createEligibleWork();

    const saved = await authorize(
      request(app).put(`/api/v1/library/bookmarks/${work.id}`),
      reader.token,
    );
    expect(saved.status, JSON.stringify(saved.body)).toBe(200);
    const savedEnvelope = successEnvelopeSchema.parse(saved.body);
    const savedData = bookmarkDataSchema.parse(savedEnvelope.data);
    expect(savedData.workId).toBe(work.id);
    expect(typeof savedData.bookmark.savedAt).toBe("string");

    const duplicate = await authorize(
      request(app).put(`/api/v1/library/bookmarks/${work.id}`),
      reader.token,
    );
    expect(duplicate.status).toBe(200);
    const duplicateData = bookmarkDataSchema.parse(
      successEnvelopeSchema.parse(duplicate.body).data,
    );
    expect(duplicateData.workId).toBe(savedData.workId);
    expect(duplicateData.bookmark.savedAt).toBe(savedData.bookmark.savedAt);

    const listed = await authorize(
      request(app).get("/api/v1/library/bookmarks"),
      reader.token,
    );
    expect(listed.status).toBe(200);
    const listData = libraryListDataSchema.parse(
      successEnvelopeSchema.parse(listed.body).data,
    );
    expect(listData.items).toHaveLength(1);
    expect(listData.items[0]).toMatchObject({
      availability: "available",
      workId: work.id,
    });
    expect(listData.totals.bookmarkCount).toBe(1);

    const state = await authorize(
      request(app).get(`/api/v1/library/works/${work.id}/state`),
      reader.token,
    );
    expect(state.status).toBe(200);
    expect(successEnvelopeSchema.parse(state.body).data).toMatchObject({
      workId: work.id,
      availability: "available",
    });

    const removed = await authorize(
      request(app).delete(`/api/v1/library/bookmarks/${work.id}`),
      reader.token,
    );
    expect(removed.status).toBe(200);
    expect(
      bookmarkRemovalDataSchema.parse(
        successEnvelopeSchema.parse(removed.body).data,
      ),
    ).toEqual({ workId: work.id, bookmark: null });

    const repeated = await authorize(
      request(app).delete(`/api/v1/library/bookmarks/${work.id}`),
      reader.token,
    );
    expect(repeated.status).toBe(200);
    expect(
      bookmarkRemovalDataSchema.parse(
        successEnvelopeSchema.parse(repeated.body).data,
      ),
    ).toEqual({ workId: work.id, bookmark: null });
  });

  it("keeps another account's bookmark untouched", async () => {
    const owner = await createIdentity();
    const other = await createIdentity();
    const work = await createEligibleWork();
    await authorize(
      request(app).put(`/api/v1/library/bookmarks/${work.id}`),
      owner.token,
    );

    await authorize(
      request(app).delete(`/api/v1/library/bookmarks/${work.id}`),
      other.token,
    );

    await expect(
      database.bookmark.count({
        where: { userId: owner.user.id, workId: work.id },
      }),
    ).resolves.toBe(1);
  });

  it("denies an unauthenticated personal read and write", async () => {
    const work = await createEligibleWork();

    const anonymous = await request(app).get("/api/v1/library/bookmarks");
    expect(anonymous.status).toBe(401);

    const anonymousSave = await request(app).put(
      `/api/v1/library/bookmarks/${work.id}`,
    );
    expect(anonymousSave.status).toBe(401);
  });

  it("denies a write from an account that is not active", async () => {
    const suspended = await createIdentity(UserRole.USER, UserStatus.SUSPENDED);
    const work = await createEligibleWork();

    const response = await authorize(
      request(app).put(`/api/v1/library/bookmarks/${work.id}`),
      suspended.token,
    );
    expect(response.status).toBe(401);
    await expect(
      database.bookmark.count({ where: { workId: work.id } }),
    ).resolves.toBe(0);
  });

  it("rejects a body on a bodyless operation and accepts no body at all", async () => {
    const reader = await createIdentity();
    const work = await createEligibleWork();

    const explicitObject = await authorize(
      request(app).put(`/api/v1/library/bookmarks/${work.id}`),
      reader.token,
    ).send({});
    expect(explicitObject.status).toBe(400);
    expect(parseErrorBody(explicitObject).code).toBe("VALIDATION_ERROR");

    const explicitField = await authorize(
      request(app).put(`/api/v1/library/bookmarks/${work.id}`),
      reader.token,
    ).send({ score: 4 });
    expect(explicitField.status).toBe(400);

    await expect(
      database.bookmark.count({ where: { workId: work.id } }),
    ).resolves.toBe(0);

    const withoutBody = await authorize(
      request(app).put(`/api/v1/library/bookmarks/${work.id}`),
      reader.token,
    );
    expect(withoutBody.status, JSON.stringify(withoutBody.body)).toBe(200);
  });

  it("rejects an unknown query field and an unsupported identifier", async () => {
    const reader = await createIdentity();

    const unknownQuery = await authorize(
      request(app).get("/api/v1/library/bookmarks").query({ limit: 10 }),
      reader.token,
    );
    expect(unknownQuery.status).toBe(400);
    expect(parseErrorBody(unknownQuery).code).toBe("VALIDATION_ERROR");

    const duplicateQuery = await authorize(
      request(app).get("/api/v1/library/bookmarks?page=1&page=2"),
      reader.token,
    );
    expect(duplicateQuery.status).toBe(400);
    expect(parseErrorBody(duplicateQuery).code).toBe("VALIDATION_ERROR");

    const duplicateNoQuery = await authorize(
      request(app).get("/api/v1/library/summary?page=1&page=2"),
      reader.token,
    );
    expect(duplicateNoQuery.status).toBe(400);

    const malformedQuery = await authorize(
      request(app).get("/api/v1/library/bookmarks?q=%E0%A4%A"),
      reader.token,
    );
    expect(malformedQuery.status).toBe(400);

    const unknownWork = await authorize(
      request(app).get("/api/v1/library/works/not-a-uuid/state"),
      reader.token,
    );
    expect(unknownWork.status).toBe(400);

    const unknownSlug = await authorize(
      request(app).get("/api/v1/library/works/by-slug/Missing%20Work/state"),
      reader.token,
    );
    expect(unknownSlug.status).toBe(400);
  });

  it("reports the same not-found outcome for an unknown bookmark target", async () => {
    const reader = await createIdentity();
    const work = await createEligibleWork();

    const unknownTarget = await authorize(
      request(app).put(
        "/api/v1/library/bookmarks/11111111-1111-4111-8111-111111111111",
      ),
      reader.token,
    );
    expect(unknownTarget.status).toBe(404);
    expect(parseErrorBody(unknownTarget).code).toBe("NOT_FOUND");
    await expect(
      database.bookmark.count({ where: { workId: work.id } }),
    ).resolves.toBe(0);
  });

  it("requires the CSRF token on a personal write", async () => {
    const reader = await createIdentity();
    const work = await createEligibleWork();

    const withoutCsrf = await request(app)
      .put(`/api/v1/library/bookmarks/${work.id}`)
      .set("Authorization", "Bearer " + reader.token);
    expect(withoutCsrf.status).toBe(403);
    await expect(
      database.bookmark.count({ where: { workId: work.id } }),
    ).resolves.toBe(0);
  });

  it("reports the personal summary with the authoritative appearance and notification counts", async () => {
    const reader = await createIdentity();
    const work = await createEligibleWork();
    await authorize(
      request(app).put(`/api/v1/library/bookmarks/${work.id}`),
      reader.token,
    );

    const response = await authorize(
      request(app).get("/api/v1/library/summary"),
      reader.token,
    );
    expect(response.status).toBe(200);
    const summary = librarySummaryDataSchema.parse(
      successEnvelopeSchema.parse(response.body).data,
    );
    expect(summary.bookmarkCount).toBe(1);
    expect(summary.ratingCount).toBe(0);
    expect(summary.savedWorks).toHaveLength(1);
    expect(summary.ownedGiftCount).toBe(0);
    expect(summary.unreadNotificationCount).toBe(0);
    expect(Object.keys(summary).toSorted()).toEqual([
      "bookmarkCount",
      "ownedGiftCount",
      "ratingCount",
      "savedWorks",
      "unreadNotificationCount",
    ]);
  });

  it("resolves a published slug to the stable Work identity", async () => {
    const reader = await createIdentity();
    const work = await createEligibleWork();
    await authorize(
      request(app).put(`/api/v1/library/bookmarks/${work.id}`),
      reader.token,
    );

    const response = await authorize(
      request(app).get(`/api/v1/library/works/by-slug/${work.slug}/state`),
      reader.token,
    );
    expect(response.status).toBe(200);
    const state = personalWorkStateSchema.parse(
      successEnvelopeSchema.parse(response.body).data,
    );
    expect(state.workId).toBe(work.id);
    expect(state.availability).toBe("available");
    expect(typeof state.bookmark?.savedAt).toBe("string");
  });

  it("writes one rating and returns the owner's vote with its aggregate", async () => {
    const reader = await createIdentity();
    const work = await createEligibleWork();

    const rated = await authorize(
      request(app).put(`/api/v1/library/ratings/${work.id}`),
      reader.token,
    ).send({ score: 4 });
    expect(rated.status, JSON.stringify(rated.body)).toBe(200);
    const rating = workRatingDataSchema.parse(
      successEnvelopeSchema.parse(rated.body).data,
    );
    expect(rating.workId).toBe(work.id);
    expect(rating.rating).toEqual({ score: 4 });
    expect(rating.aggregate).toEqual({ count: 1, average: 4 });

    const replaced = await authorize(
      request(app).put(`/api/v1/library/ratings/${work.id}`),
      reader.token,
    ).send({ score: 2 });
    expect(replaced.status).toBe(200);
    const replacedRating = workRatingDataSchema.parse(
      successEnvelopeSchema.parse(replaced.body).data,
    );
    expect(replacedRating.rating).toEqual({ score: 2 });
    expect(replacedRating.aggregate).toEqual({ count: 1, average: 2 });
    await expect(
      database.workRating.count({
        where: { userId: reader.user.id, workId: work.id },
      }),
    ).resolves.toBe(1);
  });

  it("rejects a score that is not an editable integer and an unsupported body field", async () => {
    const reader = await createIdentity();
    const work = await createEligibleWork();

    for (const score of [0, 6, -1, 2.5, "3", null]) {
      const response = await authorize(
        request(app).put(`/api/v1/library/ratings/${work.id}`),
        reader.token,
      ).send({ score });
      expect(response.status).toBe(400);
      expect(parseErrorBody(response).code).toBe("VALIDATION_ERROR");
    }

    const unsupported = await authorize(
      request(app).put(`/api/v1/library/ratings/${work.id}`),
      reader.token,
    ).send({ score: 4, userId: reader.user.id });
    expect(unsupported.status).toBe(400);

    await expect(
      database.workRating.count({ where: { workId: work.id } }),
    ).resolves.toBe(0);
  });

  it("serves the public rating summary without a session and ignores an ambient one", async () => {
    const reader = await createIdentity();
    const work = await createEligibleWork();
    await authorize(
      request(app).put(`/api/v1/library/ratings/${work.id}`),
      reader.token,
    ).send({ score: 5 });

    const anonymous = await request(app).get(
      `/api/v1/library/works/${work.slug}/rating-summary`,
    );
    expect(anonymous.status, JSON.stringify(anonymous.body)).toBe(200);
    const anonymousSummary = publicWorkRatingDataSchema.parse(
      successEnvelopeSchema.parse(anonymous.body).data,
    );
    expect(anonymousSummary).toEqual({
      workSlug: work.slug,
      aggregate: { count: 1, average: 5 },
    });

    const withSession = await authorize(
      request(app).get(`/api/v1/library/works/${work.slug}/rating-summary`),
      reader.token,
    );
    expect(withSession.status).toBe(200);
    const sessionSummary = publicWorkRatingDataSchema.parse(
      successEnvelopeSchema.parse(withSession.body).data,
    );
    expect(sessionSummary).toEqual(anonymousSummary);
    expect(JSON.stringify(sessionSummary)).not.toContain(reader.user.id);
  });

  it("reports an absent rating without inventing a zero score", async () => {
    const work = await createEligibleWork();

    const response = await request(app).get(
      `/api/v1/library/works/${work.slug}/rating-summary`,
    );
    expect(response.status).toBe(200);
    const summary = publicWorkRatingDataSchema.parse(
      successEnvelopeSchema.parse(response.body).data,
    );
    expect(summary.aggregate).toEqual({ count: 0, average: null });
  });

  it("reports the same not-found outcome for an unknown or withdrawn Work", async () => {
    const work = await createEligibleWork();
    await database.work.update({
      where: { id: work.id },
      data: {
        publicationStatus: "DRAFT",
        publishedAt: null,
        currentPublicationEventId: null,
      },
    });

    const withdrawn = await request(app).get(
      `/api/v1/library/works/${work.slug}/rating-summary`,
    );
    expect(withdrawn.status).toBe(404);
    expect(parseErrorBody(withdrawn).code).toBe("NOT_FOUND");

    const unknown = await request(app).get(
      `/api/v1/library/works/missing-${randomUUID()}/rating-summary`,
    );
    expect(unknown.status).toBe(404);
    expect(parseErrorBody(unknown).code).toBe("NOT_FOUND");
  });

  it("keeps every library response out of caches with a pre-parser no-store", async () => {
    const reader = await createIdentity();
    const work = await createEligibleWork();

    const listed = await authorize(
      request(app).get("/api/v1/library/bookmarks"),
      reader.token,
    );
    expect(listed.status).toBe(200);
    expect(listed.headers["cache-control"]).toBe("no-store");

    const summary = await authorize(
      request(app).get("/api/v1/library/summary"),
      reader.token,
    );
    expect(summary.headers["cache-control"]).toBe("no-store");

    const publicSummary = await request(app).get(
      `/api/v1/library/works/${work.slug}/rating-summary`,
    );
    expect(publicSummary.status).toBe(200);
    expect(publicSummary.headers["cache-control"]).toBe("no-store");
  });

  it("reports a CSRF failure without disclosing the raw request", async () => {
    const reader = await createIdentity();
    const work = await createEligibleWork();

    const failure = await request(app)
      .put(`/api/v1/library/bookmarks/${work.id}`)
      .set("Authorization", "Bearer " + reader.token);
    expect(failure.status).toBe(403);
    expect(failure.headers["cache-control"]).toBe("no-store");
    const envelope = parseErrorBody(failure);
    expect(envelope.code).toBe("FORBIDDEN");
    expect(envelope.path).toBe("/api/v1/library/bookmarks/:workId");
    expect(JSON.stringify(envelope)).not.toContain(work.id);
    await expect(
      database.bookmark.count({ where: { workId: work.id } }),
    ).resolves.toBe(0);
  });

  it("keeps the library consistent with the content domain after a withdrawal", async () => {
    const reader = await createIdentity();
    const work = await createEligibleWork();
    await authorize(
      request(app).put(`/api/v1/library/bookmarks/${work.id}`),
      reader.token,
    );
    await authorize(
      request(app).put(`/api/v1/library/ratings/${work.id}`),
      reader.token,
    ).send({ score: 4 });

    const publications = new PublicationManagementService(database, {
      currentTime: () => new Date(),
      createIdentifier: randomUUID,
    });
    const manager = new WorkManagementService(database);
    const prepared = await manager.getWork(work.id);
    await publications.publishWork(work.id, {
      expectedVersion: prepared.version,
      targetState: "draft",
    });

    const listed = await authorize(
      request(app).get("/api/v1/library/bookmarks"),
      reader.token,
    );
    expect(listed.status).toBe(200);
    const listData = libraryListDataSchema.parse(
      successEnvelopeSchema.parse(listed.body).data,
    );
    expect(listData.items).toHaveLength(1);
    expect(Object.keys(listData.items[0] ?? {}).toSorted()).toEqual([
      "availability",
      "savedAt",
      "workId",
    ]);
    expect(listData.totals).toEqual({
      bookmarkCount: 1,
      availableIllustratedCount: 0,
      availableTextCount: 0,
      unavailableCount: 1,
    });

    const state = await authorize(
      request(app).get(`/api/v1/library/works/${work.id}/state`),
      reader.token,
    );
    const personalState = personalWorkStateSchema.parse(
      successEnvelopeSchema.parse(state.body).data,
    );
    expect(personalState.availability).toBe("unavailable");
    expect(personalState.rating).toEqual({ score: 4 });

    const publicSummary = await request(app).get(
      `/api/v1/library/works/${work.slug}/rating-summary`,
    );
    expect(publicSummary.status).toBe(404);
    expect(parseErrorBody(publicSummary).code).toBe("NOT_FOUND");
  });

  it("resolves concurrent personal writes over HTTP to one stored relation", async () => {
    const reader = await createIdentity();
    const work = await createEligibleWork();

    const results = await Promise.all([
      authorize(
        request(app).put(`/api/v1/library/bookmarks/${work.id}`),
        reader.token,
      ),
      authorize(
        request(app).put(`/api/v1/library/bookmarks/${work.id}`),
        reader.token,
      ),
    ]);
    for (const response of results) expect(response.status).toBe(200);

    await expect(
      database.bookmark.count({
        where: { userId: reader.user.id, workId: work.id },
      }),
    ).resolves.toBe(1);

    const concurrentRatings = await Promise.all([
      authorize(
        request(app).put(`/api/v1/library/ratings/${work.id}`),
        reader.token,
      ).send({ score: 1 }),
      authorize(
        request(app).put(`/api/v1/library/ratings/${work.id}`),
        reader.token,
      ).send({ score: 5 }),
    ]);
    for (const response of concurrentRatings) expect(response.status).toBe(200);
    await expect(
      database.workRating.count({
        where: { userId: reader.user.id, workId: work.id },
      }),
    ).resolves.toBe(1);
  });

  it("keeps the unknown identity and the unavailable entry non-disclosing over HTTP", async () => {
    const reader = await createIdentity();
    const other = await createIdentity();
    const work = await createEligibleWork();
    await authorize(
      request(app).put(`/api/v1/library/bookmarks/${work.id}`),
      other.token,
    );

    const unknown = await authorize(
      request(app).get(
        "/api/v1/library/works/11111111-1111-4111-8111-111111111111/state",
      ),
      reader.token,
    );
    const crossOwner = await authorize(
      request(app).get(`/api/v1/library/works/${work.id}/state`),
      reader.token,
    );
    expect(unknown.status).toBe(200);
    expect(crossOwner.status).toBe(200);
    const unknownState = personalWorkStateSchema.parse(
      successEnvelopeSchema.parse(unknown.body).data,
    );
    const crossOwnerState = personalWorkStateSchema.parse(
      successEnvelopeSchema.parse(crossOwner.body).data,
    );
    expect(unknownState.availability).toBe("unknown");
    expect(crossOwnerState.availability).toBe("unknown");
    expect(unknownState.bookmark).toBeNull();
    expect(crossOwnerState.bookmark).toBeNull();
    expect(unknownState.rating).toBeNull();
    expect(crossOwnerState.rating).toBeNull();
  });

  it("serves a real signed-in session and reads the library with a new session", async () => {
    const password = "Library-Http-Password-1";
    const reader = await createIdentity(UserRole.USER, UserStatus.ACTIVE, {
      password,
    });
    const work = await createEligibleWork();

    const login = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: reader.user.email, password, rememberMe: false });
    expect(login.status, JSON.stringify(login.body)).toBe(200);
    const sessionCookies = setCookies(login);
    const refreshCookie = sessionCookies.find((cookie) =>
      cookie.startsWith("refreshToken="),
    );
    const csrfCookie = sessionCookies.find((cookie) =>
      cookie.startsWith("csrfToken="),
    );
    expect(refreshCookie).toBeDefined();
    expect(csrfCookie).toBeDefined();
    const csrfValue = (csrfCookie as string).split(";")[0]?.split("=")[1] ?? "";

    const refreshed = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", [refreshCookie, csrfCookie].join("; "))
      .set("x-csrf-token", csrfValue);
    expect(refreshed.status, JSON.stringify(refreshed.body)).toBe(200);
    const session = authSessionDataSchema.parse(
      successEnvelopeSchema.parse(refreshed.body).data,
    );

    const saved = await request(app)
      .put(`/api/v1/library/bookmarks/${work.id}`)
      .set("Authorization", "Bearer " + session.tokens.accessToken)
      .set("Cookie", [refreshCookie, csrfCookie].join("; "))
      .set("x-csrf-token", csrfValue);
    expect(saved.status, JSON.stringify(saved.body)).toBe(200);

    const listed = await request(app)
      .get("/api/v1/library/bookmarks")
      .set("Authorization", "Bearer " + session.tokens.accessToken);
    expect(listed.status).toBe(200);
    expect(
      libraryListDataSchema.parse(successEnvelopeSchema.parse(listed.body).data)
        .totals.bookmarkCount,
    ).toBe(1);
  });

  it("denies an unverified, a suspended and a visitor on every personal route", async () => {
    const work = await createEligibleWork();
    const unverified = await createIdentity(
      UserRole.USER,
      UserStatus.PENDING_VERIFICATION,
      { verified: false },
    );
    const suspended = await createIdentity(UserRole.USER, UserStatus.SUSPENDED);

    for (const identity of [unverified, suspended]) {
      const read = await authorize(
        request(app).get("/api/v1/library/bookmarks"),
        identity.token,
      );
      expect(read.status).toBe(401);
      expect(parseErrorBody(read).code).toBe("UNAUTHORIZED");

      const write = await authorize(
        request(app).put(`/api/v1/library/bookmarks/${work.id}`),
        identity.token,
      );
      expect(write.status).toBe(401);
    }

    const visitor = await request(app).get("/api/v1/library/summary");
    expect(visitor.status).toBe(401);

    const publicSummary = await request(app).get(
      `/api/v1/library/works/${work.slug}/rating-summary`,
    );
    expect(publicSummary.status).toBe(200);
    await expect(
      database.bookmark.count({ where: { workId: work.id } }),
    ).resolves.toBe(0);
  });

  it("denies the public detail and the image of a withdrawn Work", async () => {
    const admin = await createIdentity(UserRole.ADMIN);
    const work = await createEligibleWork();

    const withdrawn = await authorize(
      request(app)
        .put(`/api/v1/content/admin/works/${work.id}/publication`)
        .send({ expectedVersion: 1, targetState: "draft" }),
      admin.token,
    );
    expect(withdrawn.status, JSON.stringify(withdrawn.body)).toBe(200);

    const detail = await request(app).get(
      `/api/v1/content/catalog/works/${work.slug}`,
    );
    expect(detail.status).toBe(404);
    expect(parseErrorBody(detail).code).toBe("NOT_FOUND");

    const cover = await request(app).get(
      `/api/v1/content/works/${work.slug}/cover`,
    );
    expect(cover.status).toBe(404);

    const aggregate = await request(app).get(
      `/api/v1/library/works/${work.slug}/rating-summary`,
    );
    expect(aggregate.status).toBe(404);
  });

  it("rolls a personal write back when the database fails after the write", async () => {
    const reader = await createIdentity();
    const work = await createEligibleWork();

    await database.$executeRawUnsafe(`
      CREATE OR REPLACE FUNCTION fail_test_library_insert() RETURNS trigger AS $$
      BEGIN
        RAISE EXCEPTION 'deliberate library write failure';
      END;
      $$ LANGUAGE plpgsql;
    `);
    await database.$executeRawUnsafe(
      "CREATE TRIGGER fail_test_library_insert_trigger AFTER INSERT ON bookmarks FOR EACH ROW EXECUTE FUNCTION fail_test_library_insert()",
    );

    try {
      const response = await authorize(
        request(app).put(`/api/v1/library/bookmarks/${work.id}`),
        reader.token,
      );
      expect(response.status).toBeGreaterThanOrEqual(500);
      await expect(
        database.bookmark.count({ where: { workId: work.id } }),
      ).resolves.toBe(0);
    } finally {
      await database.$executeRawUnsafe(
        "DROP TRIGGER fail_test_library_insert_trigger ON bookmarks",
      );
      await database.$executeRawUnsafe(
        "DROP FUNCTION fail_test_library_insert()",
      );
    }
  });

  it("answers the malformed, parser and rate limit boundaries", async () => {
    const reader = await createIdentity();

    const malformedJson = await authorize(
      request(app)
        .put(`/api/v1/library/ratings/11111111-1111-4111-8111-111111111111`)
        .set("Content-Type", "application/json")
        .send("{not json"),
      reader.token,
    );
    expect(malformedJson.status).toBe(400);

    const oversized = await authorize(
      request(app)
        .put(`/api/v1/library/ratings/11111111-1111-4111-8111-111111111111`)
        .set("Content-Type", "application/json")
        .send(JSON.stringify({ score: 4, padding: "x".repeat(2_000_000) })),
      reader.token,
    );
    expect(oversized.status).toBe(413);

    let limited: request.Response | undefined;
    for (
      let attempt = 0;
      attempt <= rateLimitConfig.maxRequests;
      attempt += 1
    ) {
      const response = await request(app).get("/api/v1/library/summary");
      if (response.status === 429) {
        limited = response;
        break;
      }
    }
    expect(limited, "the API rate limit was never reached").toBeDefined();
    expect(parseErrorBody(limited as request.Response).code).toBe(
      "RATE_LIMIT_EXCEEDED",
    );
  });

  it("keeps the library search and Work identity out of the request log", async () => {
    const reader = await createIdentity();
    const work = await createEligibleWork();
    const logLines: string[] = [];
    const logApp = await listenOnTestLoopback(
      createExpressApp({
        database,
        logger: pino(
          { level: "info" },
          { write: (line: string) => logLines.push(line) },
        ),
        mediaConfig,
      }),
    );
    ownedServers.push(logApp);

    const response = await authorize(
      request(logApp).get(
        `/api/v1/library/bookmarks?q=LIBRARY-LOG-SENTINEL&page=1`,
      ),
      reader.token,
    );
    expect(response.status).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");

    const state = await authorize(
      request(logApp).get(`/api/v1/library/works/${work.id}/state`),
      reader.token,
    );
    expect(state.status).toBe(200);

    const log = logLines.join("\n");
    expect(log).not.toContain("LIBRARY-LOG-SENTINEL");
    expect(log).not.toContain(work.id);
    expect(log).toContain("/api/v1/library/bookmarks");
  });

  it("keeps the browser bodyless request compatible", async () => {
    const reader = await createIdentity();
    const work = await createEligibleWork();

    // The browser sends no body content type and no body at all.
    const saved = await authorize(
      request(app).put(`/api/v1/library/bookmarks/${work.id}`),
      reader.token,
    );
    expect(saved.status, JSON.stringify(saved.body)).toBe(200);
    expect(saved.headers["cache-control"]).toBe("no-store");
    expect(saved.headers["vary"]).toContain("Authorization");

    const removed = await authorize(
      request(app).delete(`/api/v1/library/bookmarks/${work.id}`),
      reader.token,
    );
    expect(removed.status).toBe(200);
    expect(removed.headers["vary"]).toContain("Cookie");
  });

  it("rejects an unsupported query field on every personal write", async () => {
    const reader = await createIdentity();
    const work = await createEligibleWork();

    const saveWithQuery = await authorize(
      request(app)
        .put(`/api/v1/library/bookmarks/${work.id}`)
        .query({ limit: 10 }),
      reader.token,
    );
    expect(saveWithQuery.status).toBe(400);
    expect(parseErrorBody(saveWithQuery).code).toBe("VALIDATION_ERROR");

    const removeWithQuery = await authorize(
      request(app)
        .delete(`/api/v1/library/bookmarks/${work.id}`)
        .query({ limit: 10 }),
      reader.token,
    );
    expect(removeWithQuery.status).toBe(400);
    expect(parseErrorBody(removeWithQuery).code).toBe("VALIDATION_ERROR");

    const ratingWithQuery = await authorize(
      request(app)
        .put(`/api/v1/library/ratings/${work.id}`)
        .query({ limit: 10 })
        .send({ score: 4 }),
      reader.token,
    );
    expect(ratingWithQuery.status).toBe(400);
    expect(parseErrorBody(ratingWithQuery).code).toBe("VALIDATION_ERROR");

    await expect(
      database.bookmark.count({ where: { workId: work.id } }),
    ).resolves.toBe(0);
    await expect(
      database.workRating.count({ where: { workId: work.id } }),
    ).resolves.toBe(0);
  });

  it("rejects a body on every personal read", async () => {
    const reader = await createIdentity();
    const work = await createEligibleWork();

    const listWithBody = await authorize(
      request(app)
        .get("/api/v1/library/bookmarks")
        .set("Content-Type", "application/json")
        .send({ q: "body" }),
      reader.token,
    );
    expect(listWithBody.status).toBe(400);
    expect(parseErrorBody(listWithBody).code).toBe("VALIDATION_ERROR");

    const summaryWithBody = await authorize(
      request(app)
        .get("/api/v1/library/summary")
        .set("Content-Type", "application/json")
        .send({}),
      reader.token,
    );
    expect(summaryWithBody.status).toBe(400);

    const slugStateWithBody = await authorize(
      request(app)
        .get(`/api/v1/library/works/by-slug/${work.slug}/state`)
        .set("Content-Type", "application/json")
        .send({}),
      reader.token,
    );
    expect(slugStateWithBody.status).toBe(400);

    const idStateWithBody = await authorize(
      request(app)
        .get(`/api/v1/library/works/${work.id}/state`)
        .set("Content-Type", "application/json")
        .send({}),
      reader.token,
    );
    expect(idStateWithBody.status).toBe(400);

    const publicSummaryWithBody = await request(app)
      .get(`/api/v1/library/works/${work.slug}/rating-summary`)
      .set("Content-Type", "application/json")
      .send({});
    expect(publicSummaryWithBody.status).toBe(400);
  });

  it("rejects a body that the shared parsers never read", async () => {
    const reader = await createIdentity();
    const work = await createEligibleWork();

    const rawText = await authorize(
      request(app)
        .put(`/api/v1/library/bookmarks/${work.id}`)
        .set("Content-Type", "text/plain")
        .send("unexpected"),
      reader.token,
    );
    expect(rawText.status).toBe(400);
    expect(parseErrorBody(rawText).code).toBe("VALIDATION_ERROR");

    const binary = await authorize(
      request(app)
        .delete(`/api/v1/library/bookmarks/${work.id}`)
        .set("Content-Type", "application/octet-stream")
        .send(Buffer.from([0, 1, 2, 3])),
      reader.token,
    );
    expect(binary.status).toBe(400);
    expect(parseErrorBody(binary).code).toBe("VALIDATION_ERROR");

    const emptyDeclared = await authorize(
      request(app)
        .put(`/api/v1/library/bookmarks/${work.id}`)
        .set("Content-Type", "text/plain")
        .set("Content-Length", "0"),
      reader.token,
    );
    expect(emptyDeclared.status).toBe(200);

    await expect(
      database.bookmark.count({ where: { workId: work.id } }),
    ).resolves.toBe(1);
  });

  it("rejects an oversized body on every library operation with the shared payload code", async () => {
    const reader = await createIdentity();
    const work = await createEligibleWork();
    const oversized = JSON.stringify({ padding: "x".repeat(2_000_000) });

    const privateOperations: readonly (readonly [string, request.Test])[] = [
      ["GET /library/bookmarks", request(app).get("/api/v1/library/bookmarks")],
      ["GET /library/summary", request(app).get("/api/v1/library/summary")],
      [
        "GET /library/works/by-slug/{workSlug}/state",
        request(app).get(`/api/v1/library/works/by-slug/${work.slug}/state`),
      ],
      [
        "GET /library/works/{workId}/state",
        request(app).get(`/api/v1/library/works/${work.id}/state`),
      ],
      [
        "PUT /library/bookmarks/{workId}",
        request(app).put(`/api/v1/library/bookmarks/${work.id}`),
      ],
      [
        "DELETE /library/bookmarks/{workId}",
        request(app).delete(`/api/v1/library/bookmarks/${work.id}`),
      ],
      [
        "PUT /library/ratings/{workId}",
        request(app).put(`/api/v1/library/ratings/${work.id}`),
      ],
    ];

    for (const [label, test] of privateOperations) {
      const response = await authorize(
        test.set("Content-Type", "application/json").send(oversized),
        reader.token,
      );
      expect(response.status, label).toBe(413);
      expect(parseErrorBody(response).code, label).toBe("PAYLOAD_TOO_LARGE");
      expect(response.headers["cache-control"], label).toBe("no-store");
      expect(response.headers["vary"], label).toContain("Authorization");
      expect(response.headers["vary"], label).toContain("Cookie");
    }

    const publicResponse = await request(app)
      .get(`/api/v1/library/works/${work.slug}/rating-summary`)
      .set("Content-Type", "application/json")
      .send(oversized);
    expect(publicResponse.status).toBe(413);
    expect(parseErrorBody(publicResponse).code).toBe("PAYLOAD_TOO_LARGE");
    expect(publicResponse.headers["cache-control"]).toBe("no-store");
    expect(publicResponse.headers["vary"] ?? "").not.toContain("Authorization");
  });

  it("rejects a cross-origin library request before the operation runs", async () => {
    const reader = await createIdentity();
    const work = await createEligibleWork();
    const rejectedOrigin = "https://rejected-origin.example";

    const privateOperations: readonly (readonly [string, request.Test])[] = [
      ["GET /library/bookmarks", request(app).get("/api/v1/library/bookmarks")],
      ["GET /library/summary", request(app).get("/api/v1/library/summary")],
      [
        "GET /library/works/by-slug/{workSlug}/state",
        request(app).get(`/api/v1/library/works/by-slug/${work.slug}/state`),
      ],
      [
        "GET /library/works/{workId}/state",
        request(app).get(`/api/v1/library/works/${work.id}/state`),
      ],
      [
        "PUT /library/bookmarks/{workId}",
        request(app).put(`/api/v1/library/bookmarks/${work.id}`),
      ],
      [
        "DELETE /library/bookmarks/{workId}",
        request(app).delete(`/api/v1/library/bookmarks/${work.id}`),
      ],
      [
        "PUT /library/ratings/{workId}",
        request(app).put(`/api/v1/library/ratings/${work.id}`),
      ],
    ];

    for (const [label, test] of privateOperations) {
      const response = await authorize(
        test.set("Origin", rejectedOrigin),
        reader.token,
      );
      expect(response.status, label).toBe(403);
      expect(parseErrorBody(response).code, label).toBe("FORBIDDEN");
      expect(response.headers["cache-control"], label).toBe("no-store");
      expect(response.headers["vary"], label).toContain("Authorization");
    }

    const publicResponse = await request(app)
      .get(`/api/v1/library/works/${work.slug}/rating-summary`)
      .set("Origin", rejectedOrigin);
    expect(publicResponse.status).toBe(403);
    expect(parseErrorBody(publicResponse).code).toBe("FORBIDDEN");
    expect(publicResponse.headers["cache-control"]).toBe("no-store");
    expect(publicResponse.headers["vary"] ?? "").not.toContain("Authorization");
  });

  it("answers a removal that loses the write race with the shared conflict code", async () => {
    const reader = await createIdentity();
    const work = await createEligibleWork();
    const saved = await authorize(
      request(app).put(`/api/v1/library/bookmarks/${work.id}`),
      reader.token,
    );
    expect(saved.status).toBe(200);

    // A real PostgreSQL deadlock code raised by the removal's own statement, so the
    // shared conflict classifier sees the same failure a genuine race produces.
    await database.$executeRawUnsafe(`
      CREATE OR REPLACE FUNCTION fail_test_library_removal() RETURNS trigger AS $$
      BEGIN
        RAISE EXCEPTION 'deliberate library removal race' USING ERRCODE = '40P01';
      END;
      $$ LANGUAGE plpgsql;
    `);
    await database.$executeRawUnsafe(
      "CREATE TRIGGER fail_test_library_removal_trigger BEFORE DELETE ON bookmarks FOR EACH ROW EXECUTE FUNCTION fail_test_library_removal()",
    );

    try {
      const removal = await authorize(
        request(app).delete(`/api/v1/library/bookmarks/${work.id}`),
        reader.token,
      );
      expect(removal.status).toBe(409);
      expect(parseErrorBody(removal).code).toBe("LIBRARY_WRITE_CONFLICT");
      expect(removal.headers["cache-control"]).toBe("no-store");
      await expect(
        database.bookmark.count({ where: { workId: work.id } }),
      ).resolves.toBe(1);
    } finally {
      await database.$executeRawUnsafe(
        "DROP TRIGGER fail_test_library_removal_trigger ON bookmarks",
      );
      await database.$executeRawUnsafe(
        "DROP FUNCTION fail_test_library_removal()",
      );
    }
  });

  it("answers every library operation with an unavailable service while the database is unreachable", async () => {
    const reader = await createIdentity();
    const work = await createEligibleWork();
    const unreachableDatabase = createDatabaseClient(
      "postgresql://fury_test:fury_test@127.0.0.1:55999/fury_test?connect_timeout=2",
    );
    const unreachableApp = await listenOnTestLoopback(
      createExpressApp({
        database: unreachableDatabase,
        logger: pino({ level: "silent" }),
        mediaConfig,
      }),
    );
    ownedServers.push(unreachableApp);

    const privateOperations: readonly (readonly [string, request.Test])[] = [
      [
        "GET /library/bookmarks",
        request(unreachableApp).get("/api/v1/library/bookmarks"),
      ],
      [
        "GET /library/summary",
        request(unreachableApp).get("/api/v1/library/summary"),
      ],
      [
        "GET /library/works/by-slug/{workSlug}/state",
        request(unreachableApp).get(
          `/api/v1/library/works/by-slug/${work.slug}/state`,
        ),
      ],
      [
        "GET /library/works/{workId}/state",
        request(unreachableApp).get(`/api/v1/library/works/${work.id}/state`),
      ],
      [
        "PUT /library/bookmarks/{workId}",
        request(unreachableApp).put(`/api/v1/library/bookmarks/${work.id}`),
      ],
      [
        "DELETE /library/bookmarks/{workId}",
        request(unreachableApp).delete(`/api/v1/library/bookmarks/${work.id}`),
      ],
      [
        "PUT /library/ratings/{workId}",
        request(unreachableApp).put(`/api/v1/library/ratings/${work.id}`),
      ],
    ];

    for (const [label, test] of privateOperations) {
      const response = await authorize(test, reader.token);
      expect(response.status, label).toBe(503);
      expect(parseErrorBody(response).code, label).toBe("SERVICE_UNAVAILABLE");
      expect(response.headers["cache-control"], label).toBe("no-store");
      expect(response.headers["vary"], label).toContain("Authorization");
    }

    const publicResponse = await request(unreachableApp).get(
      `/api/v1/library/works/${work.slug}/rating-summary`,
    );
    expect(publicResponse.status).toBe(503);
    expect(parseErrorBody(publicResponse).code).toBe("SERVICE_UNAVAILABLE");
    expect(publicResponse.headers["cache-control"]).toBe("no-store");
    expect(publicResponse.headers["vary"] ?? "").not.toContain("Authorization");

    await unreachableDatabase.$disconnect();
  });

  it("varies the personal responses on the caller's credentials", async () => {
    const reader = await createIdentity();
    const work = await createEligibleWork();

    const listed = await authorize(
      request(app).get("/api/v1/library/bookmarks"),
      reader.token,
    );
    expect(listed.status).toBe(200);
    const vary = listed.headers["vary"];
    expect(vary).toContain("Authorization");
    expect(vary).toContain("Cookie");
    expect(vary).toContain("Origin");

    const anonymous = await request(app).get("/api/v1/library/bookmarks");
    expect(anonymous.status).toBe(401);
    expect(anonymous.headers["vary"]).toContain("Authorization");
    expect(anonymous.headers["vary"]).toContain("Cookie");

    const publicSummary = await request(app).get(
      `/api/v1/library/works/${work.slug}/rating-summary`,
    );
    expect(publicSummary.status).toBe(200);
    expect(publicSummary.headers["vary"]).not.toContain("Authorization");
  });

  it("serves the five library HEAD operations with the GET authority and headers", async () => {
    const reader = await createIdentity();
    const work = await createEligibleWork();

    const heads: readonly (readonly [string, number])[] = [
      ["/api/v1/library/bookmarks", 200],
      ["/api/v1/library/summary", 200],
      [`/api/v1/library/works/by-slug/${work.slug}/state`, 200],
      [`/api/v1/library/works/${work.id}/state`, 200],
      [`/api/v1/library/works/${work.slug}/rating-summary`, 200],
    ];
    for (const [path, status] of heads) {
      const response = await authorize(request(app).head(path), reader.token);
      expect(response.status, path).toBe(status);
      expect(response.headers["cache-control"], path).toBe("no-store");
      expect(responseHasNoBody(response), path).toBe(true);
    }

    const anonymousHead = await request(app).head("/api/v1/library/bookmarks");
    expect(anonymousHead.status).toBe(401);
    expect(anonymousHead.headers["cache-control"]).toBe("no-store");
    expect(anonymousHead.headers["vary"]).toContain("Authorization");
  });
});
