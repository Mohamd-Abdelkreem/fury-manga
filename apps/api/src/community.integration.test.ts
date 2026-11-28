import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { once } from "node:events";
import { createServer, request as sendHttp, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

import argon2 from "argon2";
import pino from "pino";
import request from "supertest";
import { afterAll, afterEach, beforeEach, expect, it } from "vitest";

import {
  authSessionDataSchema,
  closeAttemptResponseSchema,
  communityErrorResponseSchema,
  communityReceiptResponseSchema,
  communityWriteResponseSchemas,
  discussionResponseSchema,
  successEnvelopeSchema,
  viewerDiscussionResponseSchema,
} from "@fury/contracts";
import {
  createDatabaseClient,
  type Prisma,
  UserRole,
  UserStatus,
} from "@fury/database";

import { createApp } from "./app.js";
import { createMediaConfig } from "./core/config/media.config.js";
import { generateTokenPair } from "./infrastructure/security/jwt-tokens.js";
import {
  ChapterManagementService,
  PublicationManagementService,
} from "./modules/content/index.js";
import { prepareWorkForPublication } from "./test-support/content-publication-fixture.test-helper.js";
import {
  closeTestServers,
  portOf,
  startReplyDropProxy,
  listenOnTestLoopback,
} from "./test-support/http-server.test-helper.js";

const databaseUrl = process.env["DATABASE_URL"];
if (databaseUrl === undefined)
  throw new Error("Missing integration database URL.");

const database = createDatabaseClient(databaseUrl);
const independent = createDatabaseClient(databaseUrl);
const fixtureRoot = mkdtempSync(join(tmpdir(), "fury-community-http-"));
const mediaRoot = join(fixtureRoot, "persistent");
mkdirSync(mediaRoot);
const mediaConfig = createMediaConfig(mediaRoot);
const servers: Server[] = [];
const prefix = "/api/v1/community";
const csrf = "integration-community-csrf";
const testPassword = "community-integration-password";
const logs: string[] = [];
let server: Server;

const publications = new PublicationManagementService(database, {
  currentTime: () => new Date(),
  createIdentifier: randomUUID,
});
const chapterManagement = new ChapterManagementService(database);

const reset = () => database.$executeRaw`
  TRUNCATE admin_user_notes, user_status_events, support_submissions, community_command_receipts, community_moderation_events, community_comment_reports, community_comment_likes,
    community_comments, media_reference_events, media_references, upload_attempts, gift_bulk_targets, gift_bulk_operations, starter_gift_receipts, gift_grant_commands, gift_grants,
    user_appearance_selections, account_appearance_slots, account_avatar_bindings, gift_designs, media_assets, publication_events,
    chapter_pages, chapters, work_tags, work_categories, categories, bookmarks, work_ratings, reading_progress,
    chapter_opens, works, refresh_tokens, notifications, users
`;
beforeEach(async () => {
  await reset();
  logs.length = 0;
  server = await listenOnTestLoopback(
    createApp({
      database,
      mediaConfig,
      logger: pino({ level: "info" }, { write: (line) => logs.push(line) }),
    }),
  );
  servers.push(server);
});
afterEach(async () => {
  await closeTestServers(servers);
});
afterAll(async () => {
  await reset();
  await Promise.all([database.$disconnect(), independent.$disconnect()]);
  rmSync(fixtureRoot, { recursive: true, force: true });
});

const createActor = async (
  options: { forLogin?: boolean; role?: UserRole } = {},
) => {
  const user = await database.user.create({
    data: {
      fullName: "Community reader",
      email: randomUUID() + "@example.test",
      passwordHash: options.forLogin
        ? await argon2.hash(testPassword, {
            memoryCost: 19_456,
            timeCost: 2,
            parallelism: 1,
          })
        : "test-hash",
      role: options.role ?? UserRole.USER,
      status: UserStatus.ACTIVE,
      emailVerifiedAt: new Date(),
    },
  });
  const bearer = generateTokenPair({
    role: user.role,
    userId: user.id,
    email: user.email,
    tokenId: randomUUID(),
    absoluteExpiresAt: new Date(Date.now() + 60_000),
    rememberMe: false,
  }).accessToken;
  return { user, bearer };
};

const authorize = (test: request.Test, bearer: string) =>
  test
    .set("Authorization", "Bearer " + bearer)
    .set("Cookie", "csrfToken=" + csrf)
    .set("x-csrf-token", csrf);

const verifyHeaders = (response: request.Response, sessionScoped: boolean) => {
  expect(response.headers["cache-control"]).toBe(
    sessionScoped ? "private, no-store" : "no-store",
  );
  expect(typeof response.headers["x-request-id"]).toBe("string");
  if (sessionScoped) {
    const variation = String(response.headers["vary"])
      .toLowerCase()
      .split(/,\s*/u);
    expect(variation).toContain("authorization");
    expect(variation).toContain("cookie");
  }
};

const createPublishedTarget = async () => {
  const work = await database.work.create({
    data: {
      title: "Community HTTP work",
      slug: "community-http-" + randomUUID(),
      type: "TEXT_STORY",
      storyStatus: "ONGOING",
    },
  });
  const adminId = await prepareWorkForPublication(database, work.id);
  await publications.publishWork(work.id, {
    expectedVersion: 0,
    targetState: "published",
  });
  return {
    work,
    adminId,
    discussionPath: prefix + "/works/" + work.slug + "/comments",
  };
};

const submitComment = (
  discussionPath: string,
  bearer: string,
  commandId: string,
  text: string,
) =>
  authorize(request(server).post(discussionPath), bearer).send({
    commandId,
    text,
  });

const parseError = (response: { readonly body: unknown }) =>
  communityErrorResponseSchema.parse(response.body);

it("uses a real login and current session credentials from create through deletion and receipt readback", async () => {
  const owner = await createActor({ forLogin: true });
  const viewer = await createActor();
  const { work, discussionPath } = await createPublishedTarget();
  const agent = request.agent(server);
  const session = await agent
    .post("/api/v1/auth/login")
    .send({
      email: owner.user.email,
      password: testPassword,
      rememberMe: false,
    })
    .expect(200);
  const credentials = authSessionDataSchema.parse(
    successEnvelopeSchema.parse(session.body).data,
  );
  const headerCookies: unknown = session.headers["set-cookie"];
  if (!Array.isArray(headerCookies))
    throw new Error("Missing session cookies.");
  const csrfCookie: unknown = headerCookies.find(
    (cookie) => typeof cookie === "string" && cookie.startsWith("csrfToken="),
  );
  if (typeof csrfCookie !== "string") throw new Error("Missing CSRF cookie.");
  const csrfToken = csrfCookie.split(";", 1)[0]?.slice("csrfToken=".length);
  if (csrfToken === undefined) throw new Error("Missing CSRF token.");
  const fromSession = (call: request.Test) =>
    call
      .set("Authorization", "Bearer " + credentials.tokens.accessToken)
      .set("x-csrf-token", decodeURIComponent(csrfToken));

  const commandId = randomUUID();
  const first = await fromSession(agent.post(discussionPath))
    .send({ commandId, text: "Initial comment" })
    .expect(201);
  verifyHeaders(first, true);
  const original = communityWriteResponseSchemas.createComment.parse(
    first.body,
  );
  expect(original.path).toBe(prefix + "/works/:workSlug/comments");
  const replay = await fromSession(agent.post(discussionPath))
    .send({ commandId, text: "Initial comment" })
    .expect(200);
  expect(
    communityWriteResponseSchemas.createComment.parse(replay.body).data,
  ).toEqual(original.data);
  const commentId = original.data.commentId;
  const memberPath = prefix + "/comments/" + commentId;

  const publicResponse = await request(server)
    .get(discussionPath)
    .set("Authorization", "Bearer intentionally-invalid-public-header")
    .expect(200);
  verifyHeaders(publicResponse, false);
  const head = await request(server).head(discussionPath).expect(404);
  verifyHeaders(head, true);
  const list = discussionResponseSchema.parse(publicResponse.body).data;
  expect(list.target).toEqual({
    kind: "work",
    workId: work.id,
    workSlug: work.slug,
  });
  expect(list.items[0]).toMatchObject({
    id: commentId,
    body: "Initial comment",
  });
  expect(Object.keys(list.items[0] ?? {})).not.toContain("version");

  const invalid = await authorize(
    request(server).patch(memberPath),
    viewer.bearer,
  )
    .send({ commandId: randomUUID(), expectedVersion: 1, text: "Wrong owner" })
    .expect(404);
  expect(parseError(invalid).code).toBe("COMMUNITY_UNAVAILABLE");
  const edited = await fromSession(agent.patch(memberPath))
    .send({
      commandId: randomUUID(),
      expectedVersion: 1,
      text: "Edited comment",
    })
    .expect(200);
  expect(
    communityWriteResponseSchemas.editComment.parse(edited.body).data.version,
  ).toBe(2);
  const like = await authorize(
    request(server).put(memberPath + "/like"),
    viewer.bearer,
  )
    .send({ commandId: randomUUID(), liked: true, expectedLikeVersion: 0 })
    .expect(200);
  expect(
    communityWriteResponseSchemas.setLike.parse(like.body).data.version,
  ).toBe(1);

  const report = {
    commandId: randomUUID(),
    reason: "spam",
    description: "private narrative",
    expectedVersion: 2,
  };
  const filed = await authorize(
    request(server).post(memberPath + "/reports"),
    viewer.bearer,
  )
    .send(report)
    .expect(201);
  const filedReplay = await authorize(
    request(server).post(memberPath + "/reports"),
    viewer.bearer,
  )
    .send(report)
    .expect(200);
  expect(
    communityWriteResponseSchemas.fileReport.parse(filedReplay.body).data,
  ).toEqual(communityWriteResponseSchemas.fileReport.parse(filed.body).data);
  const personal = await authorize(
    request(server).get(prefix + "/me/works/" + work.slug + "/comments"),
    viewer.bearer,
  ).expect(200);
  expect(
    viewerDiscussionResponseSchema.parse(personal.body).data.items[0],
  ).toMatchObject({
    id: commentId,
    body: "Edited comment",
    version: 2,
    liked: true,
    likeVersion: 1,
    hasActiveReport: true,
  });
  expect(personal.text).not.toContain("private narrative");

  const removed = await fromSession(agent.post(memberPath + "/deletion"))
    .send({ commandId: randomUUID(), expectedVersion: 2 })
    .expect(200);
  expect(
    communityWriteResponseSchemas.deleteOwnComment.parse(removed.body).data
      .version,
  ).toBe(3);
  const own = await fromSession(
    agent.get(prefix + "/me/commands/" + commandId),
  ).expect(200);
  expect(communityReceiptResponseSchema.parse(own.body).data).toEqual({
    state: "committed",
    ack: original.data,
  });
  const foreign = await authorize(
    request(server).get(prefix + "/me/commands/" + commandId),
    viewer.bearer,
  ).expect(200);
  expect(communityReceiptResponseSchema.parse(foreign.body).data).toEqual({
    state: "unconfirmed",
    commandId,
  });
  expect(
    await database.comment.count({
      where: { id: commentId, visibility: "author_deleted" },
    }),
  ).toBe(1);
  expect(await database.chapterOpen.count()).toBe(0);
  expect(await database.readingProgress.count()).toBe(0);
});

it("mounts the Chapter variants with exact parent authority and bodyless bounded GETs", async () => {
  const actor = await createActor();
  const { work, adminId } = await createPublishedTarget();
  const chapter = await chapterManagement.createChapter(
    work.id,
    {
      title: "Protected Chapter",
      number: 1,
      textContent: {
        version: 1,
        blocks: [
          { type: "paragraph", content: [{ text: "Private Chapter text" }] },
        ],
      },
    },
    adminId,
  );
  await publications.publishChapter(work.id, chapter.id, {
    expectedVersion: 0,
    targetState: "published",
  });
  const path = "/works/" + work.slug + "/chapters/" + chapter.id + "/comments";
  expect(
    discussionResponseSchema.parse(
      (
        await request(server)
          .get(prefix + path)
          .expect(200)
      ).body,
    ).data.items,
  ).toEqual([]);
  await submitComment(
    prefix + path,
    actor.bearer,
    randomUUID(),
    "Chapter comment",
  ).expect(201);
  const own = await authorize(
    request(server).get(prefix + "/me" + path),
    actor.bearer,
  ).expect(200);
  expect(
    viewerDiscussionResponseSchema.parse(own.body).data.items[0],
  ).toMatchObject({ body: "Chapter comment", isOwn: true });
  expect(own.text).not.toContain("Private Chapter text");
  const missingParent = await request(server)
    .get(prefix + "/works/wrong-work/chapters/" + chapter.id + "/comments")
    .expect(404);
  expect(parseError(missingParent).code).toBe("COMMUNITY_UNAVAILABLE");
  const body = await request(server)
    .get(prefix + path)
    .send({ q: "not accepted" })
    .expect(400);
  expect(parseError(body).errors?.map(({ field }) => field)).toContain("body");
  await request(server)
    .get(prefix + path + "?page=1&page=2")
    .expect(400);
  await request(server)
    .get(prefix + path + "?page=%invalid")
    .expect(400);
  await request(server)
    .get(prefix + "/me" + path)
    .expect(401);
  expect(await database.chapterOpen.count()).toBe(0);
});

it("validates text fields, unknown keys and authenticated CSRF closure at the HTTP boundary", async () => {
  const actor = await createActor();
  const target = await createPublishedTarget();
  const commandId = randomUUID();
  const path = prefix + "/me/commands/" + commandId;
  const csrfDenied = await request(server)
    .post(path + "/closure")
    .set("Authorization", "Bearer " + actor.bearer)
    .send({ operation: "createComment" })
    .expect(403);
  expect(parseError(csrfDenied).code).toBe("FORBIDDEN");
  verifyHeaders(csrfDenied, true);

  const original = await submitComment(
    target.discussionPath,
    actor.bearer,
    randomUUID(),
    "Good text",
  ).expect(201);
  const { commentId } = communityWriteResponseSchemas.createComment.parse(
    original.body,
  ).data;
  for (const text of [" ", "😀".repeat(500) + "x"]) {
    const invalid = await submitComment(
      target.discussionPath,
      actor.bearer,
      commandId,
      text,
    ).expect(400);
    const invalidEdit = await authorize(
      request(server).patch(prefix + "/comments/" + commentId),
      actor.bearer,
    )
      .send({ commandId, expectedVersion: 1, text })
      .expect(400);
    expect(parseError(invalid).errors?.map(({ field }) => field)).toEqual([
      "body.text",
    ]);
    expect(parseError(invalidEdit).errors?.map(({ field }) => field)).toEqual([
      "body.text",
    ]);
  }
  const invalidBody = await authorize(
    request(server).post(target.discussionPath),
    actor.bearer,
  )
    .send({
      commandId,
      text: "Good",
      "private-field-sentinel": "secret-body-value",
    })
    .expect(400);
  expect(parseError(invalidBody).errors?.map(({ field }) => field)).toEqual([
    "body",
  ]);
  expect(invalidBody.text + logs.join("")).not.toContain(
    "private-field-sentinel",
  );
  expect(logs.join("")).not.toContain("secret-body-value");

  const closed = await authorize(
    request(server).post(path + "/closure"),
    actor.bearer,
  )
    .send({ operation: "createComment" })
    .expect(200);
  expect(closeAttemptResponseSchema.parse(closed.body).data).toEqual({
    state: "closed",
    commandId,
    operation: "createComment",
  });
  const delayed = await submitComment(
    target.discussionPath,
    actor.bearer,
    commandId,
    "After closure",
  ).expect(409);
  expect(parseError(delayed).code).toBe("COMMUNITY_COMMAND_CLOSED");
  expect(await database.comment.count()).toBe(1);
});

type Transaction = Prisma.TransactionClient;
type AuthorityChange = "withdrawal" | "suspension" | "role loss";

const deferred = <Value>() => {
  let resolve!: (value: Value) => void;
  const promise = new Promise<Value>((complete) => {
    resolve = complete;
  });
  return { promise, resolve };
};

const withDatabaseHold = async (
  acquire: (tx: Transaction) => Promise<unknown>,
  run: (holderPid: number, release: () => void) => Promise<void>,
): Promise<void> => {
  const locked = deferred<number>();
  const gate = deferred<undefined>();
  const release = (): void => {
    gate.resolve(undefined);
  };
  const holder = independent.$transaction(
    async (tx) => {
      await acquire(tx);
      const [backend] = await tx.$queryRaw<
        { pid: number }[]
      >`SELECT pg_backend_pid() AS pid`;
      if (backend === undefined)
        throw new Error("Missing PostgreSQL holder PID.");
      locked.resolve(backend.pid);
      await gate.promise;
    },
    { timeout: 20_000 },
  );
  const earlyFailure = holder.then(() => {
    throw new Error("The fixture lock ended before contention.");
  });
  try {
    const pid = await Promise.race([locked.promise, earlyFailure]);
    await run(pid, release);
  } finally {
    release();
    await holder;
  }
};

const waitForBlockedBackend = async (blockerPid: number): Promise<number> => {
  let blockedPid: number | undefined;
  await expect
    .poll(
      async () => {
        const [blocked] = await independent.$queryRaw<{ pid: number }[]>`
      SELECT pid FROM pg_stat_activity
      WHERE datname = current_database() AND ${blockerPid} = ANY(pg_blocking_pids(pid)) LIMIT 1
    `;
        blockedPid = blocked?.pid;
        return blockedPid;
      },
      { timeout: 2_500 },
    )
    .toBeTypeOf("number");
  if (blockedPid === undefined)
    throw new Error("No blocked PostgreSQL backend survived observation.");
  return blockedPid;
};

const settle = <Value>(work: PromiseLike<Value>) =>
  work.then(
    (value) => ({ value }),
    (error: unknown) => ({ error }),
  );

const requireSettled = <Value>(
  outcome: { value: Value } | { error: unknown },
): Value => {
  if ("error" in outcome) throw outcome.error;
  return outcome.value;
};

const withEffectGate = async (
  change: AuthorityChange,
  run: () => Promise<void>,
): Promise<void> => {
  const visibility = change === "role loss";
  await independent.$executeRaw`
    CREATE FUNCTION hold_community_effect_fixture() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      PERFORM pg_advisory_xact_lock(6387118901::bigint);
      RETURN NEW;
    END; $$
  `;
  try {
    if (visibility) {
      await independent.$executeRaw`
        CREATE TRIGGER hold_community_effect_fixture BEFORE UPDATE OF visibility ON community_comments
        FOR EACH ROW EXECUTE FUNCTION hold_community_effect_fixture()
      `;
    } else {
      await independent.$executeRaw`
        CREATE TRIGGER hold_community_effect_fixture BEFORE INSERT ON community_comments
        FOR EACH ROW EXECUTE FUNCTION hold_community_effect_fixture()
      `;
    }
    await run();
  } finally {
    await independent.$executeRaw`DROP TRIGGER IF EXISTS hold_community_effect_fixture ON community_comments`;
    await independent.$executeRaw`DROP FUNCTION hold_community_effect_fixture()`;
  }
};

const createAuthorityRaceFixture = async (change: AuthorityChange) => {
  const actor = await createActor({
    role: change === "role loss" ? UserRole.ADMIN : UserRole.USER,
  });
  const target = await createPublishedTarget();
  const commandId = randomUUID();
  const comment =
    change === "role loss"
      ? communityWriteResponseSchemas.createComment.parse(
          (
            await submitComment(
              target.discussionPath,
              actor.bearer,
              randomUUID(),
              "Moderation race target",
            ).expect(201)
          ).body,
        ).data
      : null;

  const send = () =>
    comment === null
      ? submitComment(
          target.discussionPath,
          actor.bearer,
          commandId,
          "Contested write",
        )
      : authorize(
          request(server).put(
            prefix + "/admin/comments/" + comment.commentId + "/visibility",
          ),
          actor.bearer,
        ).send({ commandId, expectedVersion: 1, visibility: "hidden" });

  const changeAuthority = async (tx: Transaction): Promise<void> => {
    if (change === "withdrawal") {
      await tx.work.update({
        where: { id: target.work.id },
        data: {
          publicationStatus: "DRAFT",
          publishedAt: null,
          currentPublicationEventId: null,
          version: { increment: 1 },
        },
      });
      return;
    }
    await tx.user.update({
      where: { id: actor.user.id },
      data:
        change === "suspension"
          ? { status: UserStatus.SUSPENDED }
          : { role: UserRole.USER },
    });
  };

  return { actor, target, commandId, comment, send, changeAuthority };
};

it.each([
  ["withdrawal", 404, "COMMUNITY_UNAVAILABLE"],
  ["suspension", 401, "UNAUTHORIZED"],
  ["role loss", 403, "FORBIDDEN"],
] as const)(
  "rechecks %s when the authority update commits ahead of the HTTP write",
  async (change, status, code) => {
    const f = await createAuthorityRaceFixture(change);
    await withDatabaseHold(f.changeAuthority, async (holderPid, release) => {
      const response = settle(f.send());
      try {
        await waitForBlockedBackend(holderPid);
      } finally {
        release();
        await response;
      }
      const denied = requireSettled(await response);
      expect(denied.status).toBe(status);
      expect(parseError(denied).code).toBe(code);
      verifyHeaders(denied, true);
    });
    expect(
      await database.communityCommandReceipt.count({
        where: { commandId: f.commandId },
      }),
    ).toBe(0);
    expect(
      await database.comment.count({ where: { workId: f.target.work.id } }),
    ).toBe(f.comment === null ? 0 : 1);
    expect(
      await database.moderationEvent.count({
        where: { commandId: f.commandId },
      }),
    ).toBe(0);
  },
);

it.each(["withdrawal", "suspension", "role loss"] as const)(
  "retains exactly one committed HTTP effect when the write holds authority ahead of %s",
  async (change) => {
    const f = await createAuthorityRaceFixture(change);
    await withEffectGate(change, async () => {
      await withDatabaseHold(
        (tx) =>
          tx.$queryRaw`SELECT pg_advisory_xact_lock(6387118901::bigint) IS NULL AS held`,
        async (holderPid, release) => {
          const original = settle(f.send());
          try {
            const commandPid = await waitForBlockedBackend(holderPid);
            const authority = settle(
              independent.$transaction(f.changeAuthority),
            );
            try {
              await waitForBlockedBackend(commandPid);
            } finally {
              release();
              await authority;
            }
            requireSettled(await authority);
          } finally {
            release();
            await original;
          }
          const committed = requireSettled(await original);
          expect(committed.status).toBe(change === "role loss" ? 200 : 201);
          verifyHeaders(committed, true);
        },
      );
    });
    expect(
      await database.communityCommandReceipt.count({
        where: { commandId: f.commandId, state: "committed" },
      }),
    ).toBe(1);
    expect(
      await database.comment.count({ where: { workId: f.target.work.id } }),
    ).toBe(1);
    if (change === "withdrawal")
      await request(server).get(f.target.discussionPath).expect(404);
    if (change === "suspension")
      await authorize(
        request(server).get(prefix + "/me/commands/" + f.commandId),
        f.actor.bearer,
      ).expect(401);
    if (change === "role loss") {
      await authorize(
        request(server).get(prefix + "/me/commands/" + f.commandId),
        f.actor.bearer,
      ).expect(403);
      await authorize(
        request(server).post(
          prefix + "/me/commands/" + f.commandId + "/closure",
        ),
        f.actor.bearer,
      )
        .send({ operation: "setVisibility" })
        .expect(403);
      expect(
        await database.moderationEvent.count({
          where: { commandId: f.commandId, kind: "hide" },
        }),
      ).toBe(1);
    }
  },
);

it("recovers an original committed HTTP response lost at the socket and binds retries to its actor and input", async () => {
  const actor = await createActor();
  const other = await createActor();
  const target = await createPublishedTarget();
  const proxy = await startReplyDropProxy(server);
  servers.push(proxy);
  const commandId = randomUUID();
  const text = "Indistinguishable body";
  await expect(
    authorize(request(proxy).post(target.discussionPath), actor.bearer).send({
      commandId,
      text,
    }),
  ).rejects.toThrow();
  const identical = await submitComment(
    target.discussionPath,
    other.bearer,
    randomUUID(),
    text,
  ).expect(201);
  const otherAck = communityWriteResponseSchemas.createComment.parse(
    identical.body,
  ).data;
  const path = prefix + "/me/commands/" + commandId;
  const recovered = await authorize(
    request(server).get(path),
    actor.bearer,
  ).expect(200);
  const outcome = communityReceiptResponseSchema.parse(recovered.body).data;
  if (outcome.state !== "committed")
    throw new Error("Missing the original committed outcome.");
  expect(outcome.ack.commentId).not.toBe(otherAck.commentId);
  const closed = await authorize(
    request(server).post(path + "/closure"),
    actor.bearer,
  )
    .send({ operation: "createComment" })
    .expect(200);
  expect(closeAttemptResponseSchema.parse(closed.body).data).toEqual(outcome);
  const replay = await submitComment(
    target.discussionPath,
    actor.bearer,
    commandId,
    text,
  ).expect(200);
  expect(
    communityWriteResponseSchemas.createComment.parse(replay.body).data,
  ).toEqual(outcome.ack);
  const mismatch = await submitComment(
    target.discussionPath,
    actor.bearer,
    commandId,
    "Changed draft",
  ).expect(409);
  expect(parseError(mismatch).code).toBe("COMMUNITY_COMMAND_MISMATCH");
  const foreign = await authorize(
    request(server).get(path),
    other.bearer,
  ).expect(200);
  expect(communityReceiptResponseSchema.parse(foreign.body).data).toEqual({
    state: "unconfirmed",
    commandId,
  });
  expect(
    await database.comment.count({ where: { workId: target.work.id } }),
  ).toBe(2);
});

it("closes an original attempt whose upload ended before dispatch and recovers a lost closure reply", async () => {
  const actor = await createActor();
  const target = await createPublishedTarget();
  const commandId = randomUUID();
  const path = prefix + "/me/commands/" + commandId;
  const observed = once(server, "request");
  const upload = sendHttp({
    hostname: "127.0.0.1",
    port: portOf(server),
    path: target.discussionPath,
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Content-Length": "512",
      Authorization: "Bearer " + actor.bearer,
      Cookie: "csrfToken=" + csrf,
      "x-csrf-token": csrf,
    },
  });
  const disconnected = once(upload, "close");
  upload.on("error", () => {});
  upload.write('{"commandId":"' + commandId + '"');
  try {
    await observed;
  } finally {
    upload.destroy();
    await disconnected.catch(() => undefined);
  }
  const before = await authorize(
    request(server).get(path),
    actor.bearer,
  ).expect(200);
  expect(communityReceiptResponseSchema.parse(before.body).data).toEqual({
    state: "unconfirmed",
    commandId,
  });
  const proxy = await startReplyDropProxy(server);
  servers.push(proxy);
  await expect(
    authorize(request(proxy).post(path + "/closure"), actor.bearer).send({
      operation: "createComment",
    }),
  ).rejects.toThrow();
  const repeat = await authorize(
    request(server).post(path + "/closure"),
    actor.bearer,
  )
    .send({ operation: "createComment" })
    .expect(200);
  expect(closeAttemptResponseSchema.parse(repeat.body).data).toEqual({
    state: "closed",
    commandId,
    operation: "createComment",
  });
  const delayed = await submitComment(
    target.discussionPath,
    actor.bearer,
    commandId,
    "Late original",
  ).expect(409);
  expect(parseError(delayed).code).toBe("COMMUNITY_COMMAND_CLOSED");
  const fresh = await submitComment(
    target.discussionPath,
    actor.bearer,
    randomUUID(),
    "Fresh deliberate draft",
  ).expect(201);
  expect(
    communityWriteResponseSchemas.createComment.parse(fresh.body).data
      .commandId,
  ).not.toBe(commandId);
  expect(await database.comment.count()).toBe(1);
});

it("distinguishes a confirmed database rollback, an unexpected fault, and an oversized body", async () => {
  const actor = await createActor();
  const target = await createPublishedTarget();
  await independent.$executeRaw`
    CREATE FUNCTION fail_community_http_fixture() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF NEW.body = 'rollback-body-sentinel' THEN
        RAISE EXCEPTION 'rollback-body-sentinel' USING ERRCODE = '40P01';
      END IF;
      IF NEW.body = 'internal-body-sentinel' THEN
        RAISE EXCEPTION 'internal-body-sentinel' USING ERRCODE = '23503';
      END IF;
      RETURN NEW;
    END; $$
  `;
  const commandId = randomUUID();
  try {
    await independent.$executeRaw`
      CREATE TRIGGER fail_community_http_insert_fixture BEFORE INSERT ON community_comments
      FOR EACH ROW EXECUTE FUNCTION fail_community_http_fixture()
    `;
    const rollback = await submitComment(
      target.discussionPath,
      actor.bearer,
      commandId,
      "rollback-body-sentinel",
    ).expect(409);
    expect(parseError(rollback).code).toBe("COMMUNITY_WRITE_ROLLED_BACK");
    verifyHeaders(rollback, true);
    const receipt = await authorize(
      request(server).get(prefix + "/me/commands/" + commandId),
      actor.bearer,
    ).expect(200);
    expect(communityReceiptResponseSchema.parse(receipt.body).data).toEqual({
      state: "unconfirmed",
      commandId,
    });
    const failure = await submitComment(
      target.discussionPath,
      actor.bearer,
      randomUUID(),
      "internal-body-sentinel",
    ).expect(500);
    expect(parseError(failure).code).toBe("INTERNAL_SERVER_ERROR");
    verifyHeaders(failure, true);
    expect(failure.text + rollback.text + logs.join("")).not.toMatch(
      /(?:rollback|internal)-body-sentinel/u,
    );
    expect(await database.comment.count()).toBe(0);
    expect(await database.communityCommandReceipt.count()).toBe(0);
  } finally {
    await independent.$executeRaw`DROP TRIGGER IF EXISTS fail_community_http_insert_fixture ON community_comments`;
    await independent.$executeRaw`DROP FUNCTION fail_community_http_fixture()`;
  }
  await submitComment(
    target.discussionPath,
    actor.bearer,
    commandId,
    "rollback-body-sentinel",
  ).expect(201);
  const oversized = await submitComment(
    target.discussionPath,
    actor.bearer,
    randomUUID(),
    "x".repeat(2_000_000),
  ).expect(413);
  expect(parseError(oversized).code).toBe("PAYLOAD_TOO_LARGE");
  verifyHeaders(oversized, true);
});

it("returns the documented 503 for a request whose dedicated database connection is unavailable", async () => {
  const portReservation = createServer();
  portReservation.listen(0, "127.0.0.1");
  await once(portReservation, "listening");
  const url = new URL(databaseUrl);
  url.hostname = "127.0.0.1";
  url.port = String(portOf(portReservation));
  await closeTestServers([portReservation]);
  const unavailable = createDatabaseClient(url.toString());
  try {
    const app = await listenOnTestLoopback(
      createApp({
        database: unavailable,
        mediaConfig,
        logger: pino({ level: "silent" }),
      }),
    );
    try {
      const failure = await request(app)
        .get(prefix + "/works/unavailable/comments")
        .expect(503);
      expect(parseError(failure).code).toBe("SERVICE_UNAVAILABLE");
      verifyHeaders(failure, false);
    } finally {
      await closeTestServers([app]);
    }
  } finally {
    await unavailable.$disconnect();
  }
});

it("reconciles closure behind an in-flight command whose socket was lost before commit", async () => {
  const actor = await createActor();
  const target = await createPublishedTarget();
  const commandId = randomUUID();
  const path = prefix + "/me/commands/" + commandId;
  const body = JSON.stringify({
    commandId,
    text: "Committed despite lost connection",
  });
  await withEffectGate("withdrawal", async () => {
    await withDatabaseHold(
      (tx) =>
        tx.$queryRaw`SELECT pg_advisory_xact_lock(6387118901::bigint) IS NULL AS held`,
      async (holderPid, release) => {
        const original = sendHttp({
          hostname: "127.0.0.1",
          port: portOf(server),
          path: target.discussionPath,
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Content-Length": String(Buffer.byteLength(body)),
            Authorization: "Bearer " + actor.bearer,
            Cookie: "csrfToken=" + csrf,
            "x-csrf-token": csrf,
          },
        });
        const disconnected = new Promise<void>((resolve) => {
          original.once("close", resolve);
        });
        original.on("error", () => {});
        original.end(body);
        try {
          const commandPid = await waitForBlockedBackend(holderPid);
          original.destroy();
          await disconnected;
          const closure = settle(
            authorize(
              request(server).post(path + "/closure"),
              actor.bearer,
            ).send({ operation: "createComment" }),
          );
          try {
            await waitForBlockedBackend(commandPid);
          } finally {
            release();
            await closure;
          }
          const response = requireSettled(await closure);
          expect(response.status).toBe(200);
          expect(
            closeAttemptResponseSchema.parse(response.body).data.state,
          ).toBe("committed");
        } finally {
          original.destroy();
          release();
          await disconnected;
        }
      },
    );
  });
  expect(
    await database.comment.count({ where: { workId: target.work.id } }),
  ).toBe(1);
  expect(
    await database.communityCommandReceipt.count({
      where: { commandId, state: "committed" },
    }),
  ).toBe(1);
});

it("serializes replay and duplicate filing attempts through independent HTTP requests", async () => {
  const author = await createActor();
  const reporter = await createActor();
  const target = await createPublishedTarget();
  const created = await submitComment(
    target.discussionPath,
    author.bearer,
    randomUUID(),
    "Report target",
  ).expect(201);
  const { commentId } = communityWriteResponseSchemas.createComment.parse(
    created.body,
  ).data;
  const path = prefix + "/comments/" + commentId + "/reports";
  const commandId = randomUUID();
  const input = { commandId, expectedVersion: 1, reason: "spam" };
  const submit = (key: string) =>
    authorize(request(server).post(path), reporter.bearer).send({
      ...input,
      commandId: key,
    });
  const [first, second] = await Promise.all([
    submit(commandId),
    submit(commandId),
  ]);
  expect([first.status, second.status].sort()).toEqual([200, 201]);
  expect(
    communityWriteResponseSchemas.fileReport.parse(first.body).data,
  ).toEqual(communityWriteResponseSchemas.fileReport.parse(second.body).data);
  const duplicate = await submit(randomUUID()).expect(409);
  expect(parseError(duplicate).code).toBe("COMMUNITY_REPORT_ACTIVE");
  expect(
    await database.commentReport.count({
      where: { commentId, reporterId: reporter.user.id },
    }),
  ).toBe(1);
  expect(
    await database.communityCommandReceipt.count({
      where: { actorId: reporter.user.id },
    }),
  ).toBe(1);
});

it("reconciles the original T110 inline report after its response is lost and the same Work is reread", async () => {
  const author = await createActor();
  const reporter = await createActor({ forLogin: true });
  const { work, discussionPath } = await createPublishedTarget();
  const login = await request(server)
    .post("/api/v1/auth/login")
    .send({
      email: reporter.user.email,
      password: testPassword,
      rememberMe: false,
    })
    .expect(200);
  const { tokens } = authSessionDataSchema.parse(
    successEnvelopeSchema.parse(login.body).data,
  );
  const bearer = tokens.accessToken;
  const written = await submitComment(
    discussionPath,
    author.bearer,
    randomUUID(),
    "A visible report target on this Work",
  ).expect(201);
  const { commentId } = communityWriteResponseSchemas.createComment.parse(
    written.body,
  ).data;
  const viewerPath = prefix + "/me/works/" + work.slug + "/comments";
  const viewer = async () =>
    viewerDiscussionResponseSchema
      .parse(
        (await authorize(request(server).get(viewerPath), bearer).expect(200))
          .body,
      )
      .data.items.find(({ id }) => id === commentId);
  expect(await viewer()).toMatchObject({
    id: commentId,
    isOwn: false,
    hasActiveReport: false,
    version: 1,
  });

  const commandId = randomUUID();
  const input = { commandId, expectedVersion: 1, reason: "spam" };
  const proxy = await startReplyDropProxy(server);
  servers.push(proxy);
  await expect(
    authorize(
      request(proxy).post(prefix + "/comments/" + commentId + "/reports"),
      bearer,
    ).send(input),
  ).rejects.toThrow();
  expect(await viewer()).toMatchObject({
    id: commentId,
    isOwn: false,
    hasActiveReport: true,
    version: 1,
  });

  const readReceipt = async (token: string) =>
    communityReceiptResponseSchema.parse(
      (
        await authorize(
          request(server).get(prefix + "/me/commands/" + commandId),
          token,
        ).expect(200)
      ).body,
    ).data;
  const receipt = await readReceipt(bearer);
  const reports = await database.commentReport.findMany({
    where: { commentId, reporterId: reporter.user.id },
  });
  expect(reports).toEqual([
    expect.objectContaining({
      status: "open",
      reportedCommentVersion: 1,
      reason: "spam",
    }),
  ]);
  expect(receipt).toMatchObject({
    state: "committed",
    ack: {
      commandId,
      operation: "fileReport",
      commentId,
      reportId: reports[0]?.id,
      version: 1,
    },
  });
  expect(await readReceipt(bearer)).toEqual(receipt);
  expect(await readReceipt(author.bearer)).toEqual({
    state: "unconfirmed",
    commandId,
  });
  expect(
    await database.communityCommandReceipt.count({
      where: { actorId: reporter.user.id, commandId, state: "committed" },
    }),
  ).toBe(1);
  expect(await database.commentReport.count({ where: { commentId } })).toBe(1);
});
