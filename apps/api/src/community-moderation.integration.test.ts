import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import type { Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

import pino from "pino";
import request from "supertest";
import { afterAll, afterEach, beforeEach, expect, it } from "vitest";

import {
  communityErrorResponseSchema,
  communityReceiptResponseSchema,
  communityWriteResponseSchemas,
  discussionResponseSchema,
  moderationReadResponseSchemas,
  reportReasonSchema,
  type FileReportInput,
} from "@fury/contracts";
import { createDatabaseClient, UserRole, UserStatus } from "@fury/database";

import { createApp } from "./app.js";
import { createMediaConfig } from "./core/config/media.config.js";
import { communityWriteLimits } from "./core/config/rate-limit.config.js";
import { generateTokenPair } from "./infrastructure/security/jwt-tokens.js";
import { PublicationManagementService } from "./modules/content/index.js";
import { prepareWorkForPublication } from "./test-support/content-publication-fixture.test-helper.js";
import {
  closeTestServers,
  listenOnTestLoopback,
} from "./test-support/http-server.test-helper.js";

const databaseUrl = process.env["DATABASE_URL"];
if (databaseUrl === undefined)
  throw new Error("Missing integration database URL.");

const database = createDatabaseClient(databaseUrl);
const independent = createDatabaseClient(databaseUrl);
const fixtureRoot = mkdtempSync(
  join(tmpdir(), "fury-community-moderation-http-"),
);
const mediaRoot = join(fixtureRoot, "persistent");
mkdirSync(mediaRoot);
const mediaConfig = createMediaConfig(mediaRoot);
const servers: Server[] = [];
const prefix = "/api/v1/community";
const adminPrefix = prefix + "/admin";
const csrf = "moderation-fixture-csrf";
const logs: string[] = [];
let server: Server;

const publications = new PublicationManagementService(database, {
  currentTime: () => new Date(),
  createIdentifier: randomUUID,
});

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
  role: UserRole = UserRole.USER,
  status: UserStatus = UserStatus.ACTIVE,
) => {
  const user = await database.user.create({
    data: {
      fullName:
        role === UserRole.ADMIN ? "Community moderator" : "Community reader",
      email: randomUUID() + "@example.test",
      passwordHash: "test-hash",
      role,
      status,
      emailVerifiedAt:
        status === UserStatus.PENDING_VERIFICATION ? null : new Date(),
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
  return { id: user.id, bearer };
};

type Actor = Awaited<ReturnType<typeof createActor>>;
const authorize = (call: request.Test, actor: Actor) =>
  call
    .set("Authorization", "Bearer " + actor.bearer)
    .set("Cookie", "csrfToken=" + csrf)
    .set("x-csrf-token", csrf);

const createFixture = async (text = "Original private-report target") => {
  const admin = await createActor(UserRole.ADMIN);
  const author = await createActor();
  const work = await database.work.create({
    data: {
      title: "Moderation HTTP target",
      slug: "moderation-http-" + randomUUID(),
      type: "TEXT_STORY",
      storyStatus: "ONGOING",
    },
  });
  await prepareWorkForPublication(database, work.id);
  await publications.publishWork(work.id, {
    expectedVersion: 0,
    targetState: "published",
  });
  const discussion = prefix + "/works/" + work.slug + "/comments";
  const created = await authorize(request(server).post(discussion), author)
    .send({ commandId: randomUUID(), text })
    .expect(201);
  const { commentId } = communityWriteResponseSchemas.createComment.parse(
    created.body,
  ).data;
  return {
    admin,
    author,
    work,
    commentId,
    discussion,
    adminComment: adminPrefix + "/comments/" + commentId,
  };
};

const fileReport = async (
  commentId: string,
  description?: string,
  expectedVersion = 1,
  reason: FileReportInput["reason"] = "spam",
) => {
  const reporter = await createActor();
  const response = await authorize(
    request(server).post(prefix + "/comments/" + commentId + "/reports"),
    reporter,
  )
    .send({
      commandId: randomUUID(),
      expectedVersion,
      reason,
      description,
    })
    .expect(201);
  const { reportId } = communityWriteResponseSchemas.fileReport.parse(
    response.body,
  ).data;
  return { reportId, reporter };
};

const parseError = (response: { readonly body: unknown }) =>
  communityErrorResponseSchema.parse(response.body);

const expectPrivate = (response: request.Response) => {
  expect(response.headers["cache-control"]).toBe("private, no-store");
  const vary: unknown = response.headers["vary"];
  expect(
    typeof vary === "string" ? vary.toLowerCase().split(/,\s*/u) : [],
  ).toEqual(expect.arrayContaining(["authorization", "cookie"]));
};

it("serves all private moderation reads and preserves immutable reported evidence across an edit", async () => {
  const f = await createFixture("The link is broken.");
  const old = await fileReport(f.commentId, "private admin evidence sentinel");
  await authorize(
    request(server).patch(prefix + "/comments/" + f.commentId),
    f.author,
  )
    .send({
      commandId: randomUUID(),
      expectedVersion: 1,
      text: "The link works now.",
    })
    .expect(200);
  const latest = await fileReport(f.commentId, "New report", 2);

  const search = await authorize(
    request(server).post(adminPrefix + "/comments/search"),
    f.admin,
  )
    .send({ workId: f.work.id, reported: true })
    .expect(200);
  const commentsPage = moderationReadResponseSchemas.listAdminComments.parse(
    search.body,
  ).data;
  expect(commentsPage.items[0]?.reportCount).toBe(2);
  expect(commentsPage.pagination.total).toBe(1);
  expect(commentsPage.totals).toMatchObject({ visible: 1, reported: 1 });
  expectPrivate(search);
  const reports = await authorize(
    request(server).post(adminPrefix + "/reports/search"),
    f.admin,
  )
    .send({ commentId: f.commentId, q: "private admin evidence sentinel" })
    .expect(200);
  const reportsPage = moderationReadResponseSchemas.listAdminReports.parse(
    reports.body,
  ).data;
  expect(reportsPage.items.map(({ id }) => id)).toEqual([old.reportId]);
  expect(reportsPage.pagination.total).toBe(1);
  expect(reportsPage.totals).toMatchObject({ open: 2, underReview: 0 });
  const choices = await authorize(
    request(server).post(adminPrefix + "/choices/search"),
    f.admin,
  )
    .send({ kind: "work", q: f.work.title })
    .expect(200);
  expect(
    moderationReadResponseSchemas.listFilterChoices.parse(choices.body).data
      .items[0]?.id,
  ).toBe(f.work.id);
  const detail = await authorize(
    request(server).get(f.adminComment),
    f.admin,
  ).expect(200);
  expect(
    moderationReadResponseSchemas.getAdminComment.parse(detail.body).data
      .comment,
  ).toMatchObject({
    id: f.commentId,
    body: "The link works now.",
    version: 2,
  });
  const privateReport = await authorize(
    request(server).get(adminPrefix + "/reports/" + old.reportId),
    f.admin,
  ).expect(200);
  const oldEvidence = moderationReadResponseSchemas.getAdminReport.parse(
    privateReport.body,
  ).data;
  expect(oldEvidence.report).toMatchObject({
    author: oldEvidence.comment.author,
    work: oldEvidence.comment.work,
    chapter: oldEvidence.comment.chapter,
    snippet: "The link is broken.",
    reportedBody: "The link is broken.",
    reportedCommentVersion: 1,
    description: "private admin evidence sentinel",
  });
  const editedReport = await authorize(
    request(server).get(adminPrefix + "/reports/" + latest.reportId),
    f.admin,
  ).expect(200);
  const newEvidence = moderationReadResponseSchemas.getAdminReport.parse(
    editedReport.body,
  ).data;
  expect(newEvidence.report).toMatchObject({
    reportedBody: newEvidence.comment.body,
    reportedCommentVersion: newEvidence.comment.version,
    snippet: "The link works now.",
  });
  const history = await authorize(
    request(server).get(f.adminComment + "/history?page=2"),
    f.admin,
  ).expect(200);
  expect(
    moderationReadResponseSchemas.listHistory.parse(history.body).data.items,
  ).toEqual([]);
  const guest = await request(server).get(f.discussion).expect(200);
  expect(discussionResponseSchema.parse(guest.body).data.items[0]?.body).toBe(
    "The link works now.",
  );
  expect(guest.text).not.toContain("The link is broken.");
  expect(logs.join("")).not.toContain("private admin evidence sentinel");
});

it("rejects non-ADMIN and ineligible callers, missing CSRF and URL-supplied search filters", async () => {
  const f = await createFixture();
  const filing = await fileReport(f.commentId);
  const route = adminPrefix + "/reports/" + filing.reportId;
  const pending = await createActor(
    UserRole.ADMIN,
    UserStatus.PENDING_VERIFICATION,
  );
  const suspended = await createActor(UserRole.ADMIN, UserStatus.SUSPENDED);
  for (const [actor, status] of [
    [f.author, 403],
    [pending, 401],
    [suspended, 401],
  ] as const) {
    const inaccessible = await authorize(
      request(server).get(route),
      actor,
    ).expect(status);
    expectPrivate(inaccessible);
    expect(inaccessible.text).not.toContain("reportedBody");
    await authorize(request(server).post(route + "/review"), actor)
      .send({ commandId: randomUUID(), expectedVersion: 1 })
      .expect(status);
  }
  await request(server).get(route).expect(401);
  for (const path of ["comments/search", "reports/search", "choices/search"]) {
    const url = adminPrefix + "/" + path;
    const query = await authorize(
      request(server).post(url + "?q=server-prune-sentinel"),
      f.admin,
    )
      .send({ kind: "work" })
      .expect(400);
    expect(
      parseError(query).errors?.some(({ field }) => field === "query"),
    ).toBe(true);
    expectPrivate(query);
    await request(server)
      .post(url)
      .set("Authorization", "Bearer " + f.admin.bearer)
      .send({})
      .expect(403);
  }
  const form = await authorize(
    request(server).post(adminPrefix + "/comments/search"),
    f.admin,
  )
    .type("form")
    .send({ q: "form-body-sentinel" })
    .expect(400);
  expect(parseError(form).errors?.[0]?.field).toBe("body");
  expect(logs.join("")).not.toMatch(
    /server-prune-sentinel|form-body-sentinel/u,
  );
  expect(await database.moderationEvent.count()).toBe(0);
  expect(
    await database.commentReport.count({ where: { status: "open" } }),
  ).toBe(1);
});

it("enforces reviewed-set decisions, individual transitions, and atomic hide over HTTP", async () => {
  const f = await createFixture();
  const secondAdmin = await createActor(UserRole.ADMIN);
  const first = await fileReport(f.commentId);
  const second = await fileReport(f.commentId);
  const unrelated = await authorize(
    request(server).post(f.discussion),
    f.author,
  )
    .send({ commandId: randomUUID(), text: "Unrelated comment" })
    .expect(201);
  const otherId = communityWriteResponseSchemas.createComment.parse(
    unrelated.body,
  ).data.commentId;
  const outsider = await fileReport(otherId);
  const review = await authorize(
    request(server).post(
      adminPrefix + "/reports/" + second.reportId + "/review",
    ),
    secondAdmin,
  )
    .send({ commandId: randomUUID(), expectedVersion: 1 })
    .expect(200);
  expect(
    communityWriteResponseSchemas.startReview.parse(review.body).data.version,
  ).toBe(2);

  const decision = {
    commandId: randomUUID(),
    outcome: "comment_hidden",
    expectedCommentVersion: 1,
    reviewed: [
      { reportId: first.reportId, version: 1 },
      { reportId: second.reportId, version: 1 },
    ],
  };
  const stale = await authorize(
    request(server).post(f.adminComment + "/resolutions"),
    f.admin,
  )
    .send(decision)
    .expect(409);
  expect(parseError(stale).code).toBe("COMMUNITY_STALE");
  const wrongMember = await authorize(
    request(server).post(f.adminComment + "/resolutions"),
    f.admin,
  )
    .send({
      ...decision,
      reviewed: [{ reportId: outsider.reportId, version: 1 }],
    })
    .expect(409);
  expect(parseError(wrongMember).code).toBe("COMMUNITY_STALE");
  expect(
    await database.moderationEvent.count({
      where: { commandId: decision.commandId },
    }),
  ).toBe(0);
  const late = await fileReport(f.commentId);
  const resolution = await authorize(
    request(server).post(f.adminComment + "/resolutions"),
    f.admin,
  )
    .send({
      ...decision,
      reviewed: [
        { reportId: first.reportId, version: 1 },
        { reportId: second.reportId, version: 2 },
      ],
    })
    .expect(200);
  expect(
    communityWriteResponseSchemas.resolveReports.parse(resolution.body).data,
  ).toMatchObject({
    commandId: decision.commandId,
    commentId: f.commentId,
    reportId: null,
    version: null,
  });
  expect(
    await database.moderationEvent.count({
      where: { commandId: decision.commandId },
    }),
  ).toBe(3);
  expect(
    await database.commentReport.count({
      where: { id: late.reportId, status: "open" },
    }),
  ).toBe(1);
  expect(
    await database.commentReport.count({
      where: { id: outsider.reportId, status: "open" },
    }),
  ).toBe(1);
  const dismissed = await authorize(
    request(server).post(
      adminPrefix + "/reports/" + late.reportId + "/dismissal",
    ),
    secondAdmin,
  )
    .send({
      commandId: randomUUID(),
      expectedVersion: 1,
      note: "private dismissal note",
    })
    .expect(200);
  expect(
    communityWriteResponseSchemas.dismissReport.parse(dismissed.body).data
      .version,
  ).toBe(2);

  const restore = await authorize(
    request(server).put(f.adminComment + "/visibility"),
    f.admin,
  )
    .send({
      commandId: randomUUID(),
      expectedVersion: 2,
      visibility: "visible",
    })
    .expect(200);
  expect(
    communityWriteResponseSchemas.setVisibility.parse(restore.body).data
      .version,
  ).toBe(3);
  const history = await authorize(
    request(server).get(f.adminComment + "/history"),
    f.admin,
  ).expect(200);
  expect(
    moderationReadResponseSchemas.listHistory.parse(history.body).data.items,
  ).toHaveLength(6);
  const adminReceipt = await authorize(
    request(server).get(prefix + "/me/commands/" + decision.commandId),
    f.admin,
  ).expect(200);
  expect(
    communityReceiptResponseSchema.parse(adminReceipt.body).data.state,
  ).toBe("committed");
});

it("includes closed and active filings in the same reporter's comment history", async () => {
  const { admin, commentId } = await createFixture();
  const { reportId, reporter } = await fileReport(commentId);
  const reportPath = adminPrefix + "/reports/" + reportId;
  await authorize(request(server).post(reportPath + "/dismissal"), admin)
    .send({ commandId: randomUUID(), expectedVersion: 1 })
    .expect(200);
  const refiled = await authorize(
    request(server).post(prefix + "/comments/" + commentId + "/reports"),
    reporter,
  )
    .send({ commandId: randomUUID(), expectedVersion: 1, reason: "spam" })
    .expect(201);
  const newReport = communityWriteResponseSchemas.fileReport.parse(refiled.body)
    .data.reportId;
  const related = await authorize(
    request(server).post(adminPrefix + "/reports/search"),
    admin,
  )
    .send({ commentId })
    .expect(200);
  const page = moderationReadResponseSchemas.listAdminReports.parse(
    related.body,
  ).data;
  expect(page.pagination.total).toBe(2);
  expect(page.items).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ id: reportId, status: "dismissed" }),
      expect.objectContaining({ id: newReport, status: "open" }),
    ]),
  );
  for (const row of page.items) {
    const detail = await authorize(
      request(server).get(adminPrefix + "/reports/" + row.id),
      admin,
    ).expect(200);
    const context = moderationReadResponseSchemas.getAdminReport.parse(
      detail.body,
    ).data;
    expect(context.report.reporter.id).toBe(reporter.id);
    expect(context.comment.reportCount).toBe(2);
  }
});

it("shares the admin write limit across reader commands and moderation while searches stay readable", async () => {
  const f = await createFixture();
  const firstReporter = await fileReport(f.commentId, "Quota fixture report");
  const searches = [
    { url: adminPrefix + "/comments/search", body: { q: "Original" } },
    {
      url: adminPrefix + "/reports/search",
      body: { q: "Quota fixture report" },
    },
    {
      url: adminPrefix + "/choices/search",
      body: { kind: "work", q: "Moderation HTTP target" },
    },
  ];
  for (const search of searches) {
    for (let count = 0; count < 11; count += 1) {
      await authorize(request(server).post(search.url), f.admin)
        .send(search.body)
        .expect(200);
    }
  }
  expect(
    await database.communityCommandReceipt.count({
      where: { actorId: f.admin.id },
    }),
  ).toBe(0);

  for (let count = 0; count < communityWriteLimits.admin / 2; count += 1) {
    await authorize(
      request(server).put(prefix + "/comments/" + f.commentId + "/like"),
      f.admin,
    )
      .send({
        commandId: randomUUID(),
        liked: true,
        expectedLikeVersion: count === 0 ? 0 : 1,
      })
      .expect(200);
    await authorize(
      request(server).put(f.adminComment + "/visibility"),
      f.admin,
    )
      .send({
        commandId: randomUUID(),
        visibility: "visible",
        expectedVersion: 1,
      })
      .expect(200);
  }
  const deniedKey = randomUUID();
  const rejected = await authorize(
    request(server).post(prefix + "/me/commands/" + deniedKey + "/closure"),
    f.admin,
  )
    .set("Origin", "http://localhost:3000")
    .send({ operation: "createComment" })
    .expect(429);
  expect(parseError(rejected).code).toBe("RATE_LIMIT_EXCEEDED");
  expectPrivate(rejected);
  expect(Number(rejected.headers["retry-after"])).toBeGreaterThan(0);
  expect(rejected.headers["access-control-allow-origin"]).toBe(
    "http://localhost:3000",
  );
  expect(rejected.headers["access-control-expose-headers"]).toBe("Retry-After");
  const deniedAdmin = await authorize(
    request(server).post(
      adminPrefix + "/reports/" + firstReporter.reportId + "/review",
    ),
    f.admin,
  )
    .send({ commandId: randomUUID(), expectedVersion: 1 })
    .expect(429);
  expect(parseError(deniedAdmin).code).toBe("RATE_LIMIT_EXCEEDED");
  const openForRead = await authorize(
    request(server).post(adminPrefix + "/reports/search"),
    f.admin,
  )
    .send({})
    .expect(200);
  expect(
    moderationReadResponseSchemas.listAdminReports.parse(openForRead.body).data
      .items[0]?.status,
  ).toBe("open");
  const otherActor = await authorize(
    request(server).put(prefix + "/comments/" + f.commentId + "/like"),
    firstReporter.reporter,
  )
    .send({ commandId: randomUUID(), liked: true, expectedLikeVersion: 0 })
    .expect(200);
  expect(
    communityWriteResponseSchemas.setLike.parse(otherActor.body).data.version,
  ).toBe(1);
  expect(
    await database.communityCommandReceipt.count({
      where: { actorId: f.admin.id },
    }),
  ).toBe(communityWriteLimits.admin);
  expect(
    await database.communityCommandReceipt.count({
      where: { commandId: deniedKey },
    }),
  ).toBe(0);
  expect(await database.moderationEvent.count()).toBe(0);
  expect(logs.join("")).not.toContain("Quota fixture report");
});

it("persists every report reason and projects it through the authorized Work report queue", async () => {
  const fixture = await createFixture();
  const expected = new Map<string, FileReportInput["reason"]>();
  for (const reason of reportReasonSchema.options) {
    const { reportId } = await fileReport(
      fixture.commentId,
      undefined,
      1,
      reason,
    );
    expected.set(reportId, reason);
  }

  const response = await authorize(
    request(server).post(adminPrefix + "/reports/search"),
    fixture.admin,
  )
    .send({ commentId: fixture.commentId })
    .expect(200);
  const reports = moderationReadResponseSchemas.listAdminReports.parse(
    response.body,
  ).data;
  expect(reports.totals.open).toBe(expected.size);
  expect(reports.items.map(({ work }) => work.id)).toEqual(
    reportReasonSchema.options.map(() => fixture.work.id),
  );
  expect(new Map(reports.items.map(({ id, reason }) => [id, reason]))).toEqual(
    expected,
  );
  expect(
    await database.commentReport.count({
      where: { commentId: fixture.commentId },
    }),
  ).toBe(expected.size);
});
