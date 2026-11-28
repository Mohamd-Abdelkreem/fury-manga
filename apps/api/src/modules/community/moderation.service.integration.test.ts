import { randomUUID } from "node:crypto";

import {
  adminCommentListSchema,
  adminReportListSchema,
  moderationHistorySchema,
} from "@fury/contracts";
import { createDatabaseClient, UserRole, UserStatus } from "@fury/database";
import { afterAll, afterEach, expect, it } from "vitest";

import { prepareWorkForPublication } from "../../test-support/content-publication-fixture.test-helper.js";
import {
  ChapterManagementService,
  PublicationManagementService,
} from "../content/index.js";
import { CommunityReadService } from "./community-read.service.js";
import { CommunityService } from "./community.service.js";
import { ModerationService } from "./moderation.service.js";

const databaseUrl = process.env["DATABASE_URL"];
if (databaseUrl === undefined)
  throw new Error("Missing integration database URL.");

const database = createDatabaseClient(databaseUrl);
const secondConnection = createDatabaseClient(databaseUrl);
const moderation = new ModerationService(database);
const otherModerator = new ModerationService(secondConnection);
const community = new CommunityService(database);
const receipts = new CommunityReadService(database);
const publication = new PublicationManagementService(database, {
  createIdentifier: randomUUID,
  currentTime: () => new Date(),
});
const chapters = new ChapterManagementService(database);

afterEach(async () => {
  await database.$executeRaw`
    TRUNCATE admin_user_notes, user_status_events, support_submissions, community_command_receipts, community_moderation_events, community_comment_reports,
      community_comment_likes, community_comments, media_reference_events, media_references,
      upload_attempts, gift_bulk_targets, gift_bulk_operations, starter_gift_receipts, gift_grant_commands, gift_grants,
    user_appearance_selections, account_appearance_slots, account_avatar_bindings, gift_designs, media_assets, publication_events, chapter_pages, chapters, work_tags,
      work_categories, categories, bookmarks, work_ratings, reading_progress, chapter_opens,
      works, refresh_tokens, notifications, users
  `;
});
afterAll(async () => {
  await Promise.all([database.$disconnect(), secondConnection.$disconnect()]);
});

const createActor = async (name: string, role: UserRole = UserRole.USER) =>
  database.user.create({
    data: {
      fullName: name,
      email: randomUUID() + "@example.test",
      passwordHash: "fixture",
      role,
      status: UserStatus.ACTIVE,
      emailVerifiedAt: new Date(),
    },
  });

const requireReportId = (id: string | null): string => {
  if (id === null)
    throw new Error("The report acknowledgement lacks its identity.");
  return id;
};

const createFixture = async (
  body = "Original moderation target",
  title = "Moderation work",
  slug = "moderation-" + randomUUID(),
) => {
  const admin = await createActor("Moderator", UserRole.ADMIN);
  const author = await createActor("Comment author");
  const work = await database.work.create({
    data: {
      title,
      slug,
      type: "TEXT_STORY",
      storyStatus: "ONGOING",
    },
  });
  await prepareWorkForPublication(database, work.id);
  await publication.publishWork(work.id, {
    expectedVersion: 0,
    targetState: "published",
  });
  const target = { kind: "work", workSlug: work.slug } as const;
  const { ack } = await community.createComment(author.id, target, {
    commandId: randomUUID(),
    text: body,
  });
  return { admin, author, work, target, commentId: ack.commentId };
};

type Fixture = Awaited<ReturnType<typeof createFixture>>;

const file = async (
  fixture: Fixture,
  expectedVersion = 1,
  description = "Private note",
) => {
  const reporter = await createActor("Report author");
  const { ack } = await community.fileReport(reporter.id, fixture.commentId, {
    commandId: randomUUID(),
    expectedVersion,
    reason: "spam",
    description,
  });
  return { reporter, reportId: requireReportId(ack.reportId), version: 1 };
};

const readReportStates = async (commentId: string) =>
  database.commentReport.findMany({
    where: { commentId },
    select: { id: true, status: true, outcome: true, version: true },
  });

it("applies literal admin filters independently of full totals and retains closed-only reported matches", async () => {
  const fixture = await createFixture("Has literal %_\\ marker");
  const filing = await file(fixture);
  await moderation.dismissReport(fixture.admin.id, filing.reportId, {
    commandId: randomUUID(),
    expectedVersion: 1,
  });
  const later = new Date(Date.now() + 30_000);
  await database.comment.createMany({
    data: Array.from({ length: 9 }, (_, number) => ({
      authorId: fixture.author.id,
      workId: fixture.work.id,
      body: "New row " + String(number),
      createdAt: later,
      updatedAt: later,
    })),
  });
  const page = adminCommentListSchema.parse(
    await moderation.listAdminComments(fixture.admin.id, { page: 2 }),
  );
  expect(page.items).toHaveLength(2);
  expect(page.pagination).toMatchObject({ total: 10, page: 2, limit: 8 });
  expect(page.items.map(({ id }) => id)).toContain(fixture.commentId);
  expect(
    (await moderation.getAdminComment(fixture.admin.id, fixture.commentId))
      .comment.reportCount,
  ).toBe(1);
  const literal = await moderation.listAdminComments(fixture.admin.id, {
    page: 1,
    q: "%_\\",
    reported: true,
  });
  expect(literal.items.map(({ id }) => id)).toEqual([fixture.commentId]);
  expect(literal.totals).toEqual({
    total: 10,
    visible: 10,
    hidden: 0,
    authorDeleted: 0,
    reported: 1,
  });
  expect(
    (
      await moderation.listAdminComments(fixture.admin.id, {
        page: 1,
        workId: randomUUID(),
      })
    ).pagination.total,
  ).toBe(0);
  expect(
    (
      await moderation.listAdminComments(fixture.admin.id, {
        page: 1,
        q: fixture.author.id.slice(0, 8),
        reported: false,
      })
    ).pagination.total,
  ).toBe(9);
});

it("bounds report pages and keeps original evidence separate from current text after withdrawal", async () => {
  const originalBody = "😀".repeat(161) + " before";
  const fixture = await createFixture(originalBody);
  const previous = await file(fixture, 1, "private %_\\ description");
  await community.editComment(fixture.author.id, fixture.commentId, {
    commandId: randomUUID(),
    expectedVersion: 1,
    text: "Edited body",
  });
  const later = await file(fixture, 2);
  const additional = await Promise.all(
    Array.from({ length: 7 }, (_, index) =>
      createActor("Additional report " + String(index)),
    ),
  );
  await database.commentReport.createMany({
    data: additional.map(({ id }) => ({
      commentId: fixture.commentId,
      reporterId: id,
      reason: "other",
      reportedBody: "Edited body",
      reportedCommentVersion: 2,
    })),
  });
  await publication.publishWork(fixture.work.id, {
    expectedVersion: 1,
    targetState: "draft",
  });
  const page = adminReportListSchema.parse(
    await moderation.listAdminReports(fixture.admin.id, {
      page: 2,
      commentId: fixture.commentId,
    }),
  );
  expect(page.items).toHaveLength(1);
  expect(page.pagination.total).toBe(9);
  expect(page.totals).toEqual({
    open: 9,
    underReview: 0,
    resolved: 0,
    dismissed: 0,
  });
  const search = await moderation.listAdminReports(fixture.admin.id, {
    page: 1,
    q: "%_\\",
    status: "open",
  });
  expect(search.items.map(({ id }) => id)).toEqual([previous.reportId]);
  expect(search.items[0]?.snippet).toBe("😀".repeat(160));
  expect(Object.keys(search.items[0] ?? {})).not.toContain("description");
  const before = await moderation.getAdminReport(
    fixture.admin.id,
    previous.reportId,
  );
  const after = await moderation.getAdminReport(
    fixture.admin.id,
    later.reportId,
  );
  expect(before.report).toMatchObject({
    reportedBody: originalBody,
    reportedCommentVersion: 1,
    description: "private %_\\ description",
  });
  expect(before.comment).toMatchObject({
    id: fixture.commentId,
    body: "Edited body",
    version: 2,
  });
  expect(after.report).toMatchObject({
    reportedBody: "Edited body",
    reportedCommentVersion: 2,
  });
  await expect(
    receipts.listDiscussion(fixture.target, 1),
  ).rejects.toMatchObject({ statusCode: 404 });
});

it("finds exact Chapter choices with retained comments and isolates all private reads from unauthorized actors", async () => {
  const fixture = await createFixture();
  const { admin, work, author } = fixture;
  const chapter = await chapters.createChapter(
    work.id,
    {
      number: 22,
      title: "Retained Chapter",
      textContent: {
        version: 1,
        blocks: [
          { type: "paragraph", content: [{ text: "Private Chapter text" }] },
        ],
      },
    },
    admin.id,
  );
  await publication.publishChapter(work.id, chapter.id, {
    expectedVersion: 0,
    targetState: "published",
  });
  const { ack } = await community.createComment(
    author.id,
    {
      kind: "chapter",
      workSlug: work.slug,
      chapterId: chapter.id,
    },
    { commandId: randomUUID(), text: "Chapter discussion" },
  );
  const { reportId } = await file({ ...fixture, commentId: ack.commentId });
  await publication.publishChapter(work.id, chapter.id, {
    expectedVersion: 1,
    targetState: "draft",
  });
  const chapterSearch = await moderation.listAdminComments(admin.id, {
    page: 1,
    workId: work.id,
    chapterId: chapter.id,
    q: "22",
  });
  expect(chapterSearch.items.map(({ id }) => id)).toEqual([ack.commentId]);
  expect(chapterSearch.items[0]?.chapter).toEqual({
    id: chapter.id,
    number: 22,
    title: "Retained Chapter",
  });
  expect(
    (await moderation.listFilterChoices(admin.id, { page: 1, kind: "work" }))
      .items,
  ).toEqual([{ id: work.id, label: `${work.title} — ${work.slug}` }]);
  expect(
    (
      await moderation.listFilterChoices(admin.id, {
        page: 1,
        kind: "chapter",
        workId: work.id,
      })
    ).items,
  ).toEqual([{ id: chapter.id, label: "الفصل 22 — Retained Chapter" }]);
  expect(
    (
      await moderation.listFilterChoices(admin.id, {
        page: 1,
        kind: "chapter",
        workId: randomUUID(),
      })
    ).items,
  ).toEqual([]);
  await expect(
    moderation.getAdminComment(admin.id, randomUUID()),
  ).rejects.toMatchObject({ statusCode: 404 });

  const readers = [randomUUID(), author.id, admin.id];
  await database.user.update({
    where: { id: admin.id },
    data: { role: UserRole.USER },
  });
  for (const [index, actorId] of readers.entries()) {
    const forbiddenReads = [
      moderation.getAdminComment(actorId, ack.commentId),
      moderation.getAdminReport(actorId, reportId),
      moderation.listHistory(actorId, ack.commentId, 1),
      moderation.listAdminComments(actorId, { page: 1 }),
      moderation.listAdminReports(actorId, { page: 1 }),
      moderation.listFilterChoices(actorId, { page: 1, kind: "work" }),
    ];
    const outcomes = await Promise.allSettled(forbiddenReads);
    for (const outcome of outcomes) {
      if (outcome.status !== "rejected")
        throw new Error("A private moderation read succeeded without ADMIN.");
      const error: unknown = outcome.reason;
      expect(error).toMatchObject({ statusCode: index === 0 ? 401 : 403 });
    }
  }
});

it("distinguishes same-titled Works without truncating their canonical slugs", async () => {
  const title = "𐌰".repeat(100);
  const entries = [
    await createFixture("First Work discussion", title, "w".repeat(119) + "a"),
    await createFixture("Second Work discussion", title, "w".repeat(119) + "b"),
  ];
  const [first, second] = entries;
  if (first === undefined || second === undefined)
    throw new Error("Missing Work fixtures.");
  const { items } = await moderation.listFilterChoices(first.admin.id, {
    page: 1,
    kind: "work",
  });
  expect(items.map(({ id }) => id)).toEqual(
    [first.work.id, second.work.id].sort(),
  );
  for (const { work, commentId } of entries) {
    expect(items).toContainEqual({
      id: work.id,
      label: "𐌰".repeat(38) + " — " + work.slug,
    });
    const list = await moderation.listAdminComments(first.admin.id, {
      page: 1,
      workId: work.id,
    });
    expect(list.items.map(({ id }) => id)).toEqual([commentId]);
  }
});

it("distinguishes same-titled Chapters and preserves exact filters with long Unicode labels", async () => {
  const { admin, author, work } = await createFixture();
  const title = "𐌰".repeat(100);
  const ids = [];
  for (const number of [21, 22]) {
    const chapter = await chapters.createChapter(
      work.id,
      {
        number,
        title,
        textContent: {
          version: 1,
          blocks: [{ type: "paragraph", content: [{ text: "Chapter text" }] }],
        },
      },
      admin.id,
    );
    await publication.publishChapter(work.id, chapter.id, {
      expectedVersion: 0,
      targetState: "published",
    });
    const { ack } = await community.createComment(
      author.id,
      { kind: "chapter", workSlug: work.slug, chapterId: chapter.id },
      { commandId: randomUUID(), text: `Discussion ${String(number)}` },
    );
    ids.push({ chapterId: chapter.id, number, commentId: ack.commentId });
  }
  const { items } = await moderation.listFilterChoices(admin.id, {
    page: 1,
    kind: "chapter",
    workId: work.id,
  });
  expect(items).toHaveLength(2);
  for (const { chapterId, number, commentId } of ids) {
    const prefix = `الفصل ${String(number)} — `;
    expect(items).toContainEqual({
      id: chapterId,
      label: prefix + "𐌰".repeat(Math.floor((200 - prefix.length) / 2)),
    });
    const list = await moderation.listAdminComments(admin.id, {
      page: 1,
      workId: work.id,
      chapterId,
    });
    expect(list.items.map(({ id }) => id)).toEqual([commentId]);
  }
});

it("records one event per hide or restore and preserves the current authoritative visibility", async () => {
  const fixture = await createFixture();
  const { admin, commentId } = fixture;
  const first = {
    commandId: randomUUID(),
    expectedVersion: 1,
    visibility: "hidden",
  } as const;
  const hidden = await moderation.setVisibility(admin.id, commentId, first);
  expect(
    (await moderation.getAdminComment(admin.id, commentId)).hiddenReason,
  ).toBe("مخالف لسياسة التعليقات");
  const restored = await moderation.setVisibility(admin.id, commentId, {
    commandId: randomUUID(),
    expectedVersion: 2,
    visibility: "visible",
  });
  expect(restored.ack.version).toBe(3);
  expect(await moderation.setVisibility(admin.id, commentId, first)).toEqual({
    ack: hidden.ack,
    replayed: true,
  });
  const unchanged = await moderation.setVisibility(admin.id, commentId, {
    commandId: randomUUID(),
    expectedVersion: 3,
    visibility: "visible",
  });
  expect(unchanged.ack.version).toBe(3);
  const quick = "مخالف لسياسة المجتمع";
  await moderation.setVisibility(admin.id, commentId, {
    commandId: randomUUID(),
    expectedVersion: 3,
    visibility: "hidden",
    reason: quick,
  });
  expect(
    (await moderation.getAdminComment(admin.id, commentId)).hiddenReason,
  ).toBe(quick);
  const history = moderationHistorySchema.parse(
    await moderation.listHistory(admin.id, commentId, 1),
  );
  expect(history.items).toHaveLength(3);
  expect(history.items).toContainEqual(
    expect.objectContaining({
      kind: "restore",
      from: "hidden",
      to: "visible",
      actor: { id: admin.id, name: admin.fullName },
    }),
  );
  expect((await receipts.listDiscussion(fixture.target, 1)).items).toEqual([]);
});

it("enforces reason and note limits, records review and dismissal, and denies demoted writes", async () => {
  const fixture = await createFixture();
  const { admin, commentId } = fixture;
  const first = await file(fixture);
  const second = await file(fixture);
  const boundary = "😀".repeat(500);
  await expect(
    moderation.setVisibility(admin.id, commentId, {
      commandId: randomUUID(),
      expectedVersion: 1,
      visibility: "hidden",
      reason: boundary + "x",
    }),
  ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  await moderation.setVisibility(admin.id, commentId, {
    commandId: randomUUID(),
    expectedVersion: 1,
    visibility: "hidden",
    reason: boundary,
  });
  expect(
    (await moderation.getAdminComment(admin.id, commentId)).hiddenReason,
  ).toBe(boundary);
  const review = { commandId: randomUUID(), expectedVersion: 1 };
  const reviewed = await moderation.startReview(
    admin.id,
    first.reportId,
    review,
  );
  expect(reviewed.ack.version).toBe(2);
  await expect(
    moderation.dismissReport(admin.id, first.reportId, {
      commandId: randomUUID(),
      expectedVersion: 2,
      note: boundary + "x",
    }),
  ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  await moderation.dismissReport(admin.id, first.reportId, {
    commandId: randomUUID(),
    expectedVersion: 2,
    note: boundary,
  });
  await moderation.dismissReport(admin.id, second.reportId, {
    commandId: randomUUID(),
    expectedVersion: 1,
  });
  expect(
    (await moderation.getAdminReport(admin.id, first.reportId)).report,
  ).toMatchObject({
    status: "dismissed",
    outcome: "no_violation",
    resolutionNote: boundary,
    version: 3,
  });
  expect(
    await moderation.startReview(admin.id, first.reportId, review),
  ).toEqual({ ack: reviewed.ack, replayed: true });
  expect(
    (await moderation.listHistory(admin.id, commentId, 1)).items,
  ).toHaveLength(4);
  await database.user.update({
    where: { id: admin.id },
    data: { role: UserRole.USER },
  });
  await expect(
    moderation.startReview(admin.id, first.reportId, review),
  ).rejects.toMatchObject({ statusCode: 403 });
});

it("allows moderation history on withdrawn and owner-deleted records without restoring publication", async () => {
  const fixture = await createFixture();
  const { admin, author, commentId, work } = fixture;
  const filing = await file(fixture);
  const sibling = await community.createComment(author.id, fixture.target, {
    commandId: randomUUID(),
    text: "Other comment",
  });
  await moderation.setVisibility(admin.id, sibling.ack.commentId, {
    commandId: randomUUID(),
    expectedVersion: 1,
    visibility: "hidden",
  });
  await community.deleteOwnComment(author.id, commentId, {
    commandId: randomUUID(),
    expectedVersion: 1,
  });
  await expect(
    moderation.setVisibility(admin.id, commentId, {
      commandId: randomUUID(),
      expectedVersion: 2,
      visibility: "visible",
    }),
  ).rejects.toMatchObject({ code: "COMMUNITY_STALE" });
  await publication.publishWork(work.id, {
    expectedVersion: 1,
    targetState: "draft",
  });
  await moderation.setVisibility(admin.id, sibling.ack.commentId, {
    commandId: randomUUID(),
    expectedVersion: 2,
    visibility: "visible",
  });
  await moderation.dismissReport(admin.id, filing.reportId, {
    commandId: randomUUID(),
    expectedVersion: 1,
  });
  expect(
    (await moderation.getAdminReport(admin.id, filing.reportId)).comment
      .visibility,
  ).toBe("author_deleted");
  expect(
    (await moderation.getAdminComment(admin.id, sibling.ack.commentId)).comment
      .visibility,
  ).toBe("visible");
  await expect(
    receipts.listDiscussion(fixture.target, 1),
  ).rejects.toMatchObject({ statusCode: 404 });
});

it("hides once and resolves exactly two reviewed members while preserving a later and a closed filing", async () => {
  const fixture = await createFixture();
  const { admin, commentId } = fixture;
  const first = await file(fixture);
  const reviewed = await file(fixture);
  await moderation.startReview(admin.id, reviewed.reportId, {
    commandId: randomUUID(),
    expectedVersion: 1,
  });
  const prior = await file(fixture);
  await moderation.dismissReport(admin.id, prior.reportId, {
    commandId: randomUUID(),
    expectedVersion: 1,
  });
  const command = {
    commandId: randomUUID(),
    outcome: "comment_hidden",
    reviewed: [
      { reportId: first.reportId, version: 1 },
      { reportId: reviewed.reportId, version: 2 },
    ],
    expectedCommentVersion: 1,
  } as const;
  const request = { ...command, reviewed: [...command.reviewed] };
  const late = await file(fixture);
  const accepted = await moderation.resolveReports(
    admin.id,
    commentId,
    request,
  );
  expect(accepted.ack).toMatchObject({
    commentId,
    reportId: null,
    version: null,
  });
  expect(
    await otherModerator.resolveReports(admin.id, commentId, {
      ...request,
      reviewed: request.reviewed.toReversed(),
    }),
  ).toEqual({ ack: accepted.ack, replayed: true });
  const reports = await readReportStates(commentId);
  expect(reports).toHaveLength(4);
  expect(reports).toContainEqual({
    id: first.reportId,
    status: "resolved",
    outcome: "comment_hidden",
    version: 2,
  });
  expect(reports).toContainEqual({
    id: reviewed.reportId,
    status: "resolved",
    outcome: "comment_hidden",
    version: 3,
  });
  expect(reports).toContainEqual({
    id: late.reportId,
    status: "open",
    outcome: null,
    version: 1,
  });
  expect(reports).toContainEqual({
    id: prior.reportId,
    status: "dismissed",
    outcome: "no_violation",
    version: 2,
  });
  const event = await moderation.getAdminComment(admin.id, commentId);
  expect(event.comment).toMatchObject({ visibility: "hidden", version: 2 });
  expect(event.hiddenReason).toBe("تم الحجب بناءً على تقرير المشرف");
  expect(
    await database.moderationEvent.count({
      where: { commandId: request.commandId },
    }),
  ).toBe(3);
  const another = await moderation.resolveReports(admin.id, commentId, {
    ...request,
    commandId: randomUUID(),
    expectedCommentVersion: 2,
    reviewed: [{ reportId: late.reportId, version: 1 }],
  });
  expect(another.ack).toMatchObject({ reportId: late.reportId, version: 2 });
  expect(
    await database.moderationEvent.count({
      where: { commentId, kind: "hide" },
    }),
  ).toBe(1);
});

it("rejects stale and wrong-comment members atomically while a competing disposition stands", async () => {
  const fixture = await createFixture();
  const { admin, commentId } = fixture;
  const first = await file(fixture);
  const second = await file(fixture);
  const other = await community.createComment(
    fixture.author.id,
    fixture.target,
    { commandId: randomUUID(), text: "Unrelated target" },
  );
  const unrelated = await file({ ...fixture, commentId: other.ack.commentId });
  const hide = {
    commandId: randomUUID(),
    outcome: "comment_hidden",
    expectedCommentVersion: 1,
  } as const;
  await otherModerator.dismissReport(admin.id, second.reportId, {
    commandId: randomUUID(),
    expectedVersion: 1,
  });
  for (const reportId of [second.reportId, unrelated.reportId, randomUUID()]) {
    const reviewed = [
      { reportId: first.reportId, version: 1 },
      { reportId, version: 1 },
    ];
    await expect(
      moderation.resolveReports(admin.id, commentId, { ...hide, reviewed }),
    ).rejects.toMatchObject({ code: "COMMUNITY_STALE" });
  }
  expect(
    (await moderation.getAdminComment(admin.id, commentId)).comment.visibility,
  ).toBe("visible");
  expect(
    await database.moderationEvent.count({
      where: { commandId: hide.commandId },
    }),
  ).toBe(0);
  expect(await receipts.getReceipt(admin.id, hide.commandId)).toEqual({
    state: "unconfirmed",
    commandId: hide.commandId,
  });
  const reports = await readReportStates(commentId);
  expect(reports).toContainEqual({
    id: first.reportId,
    status: "open",
    outcome: null,
    version: 1,
  });
  expect(reports).toContainEqual({
    id: second.reportId,
    status: "dismissed",
    outcome: "no_violation",
    version: 2,
  });
});

it("rolls back the tentative hide, audit, and dispositions when PostgreSQL aborts grouped resolution", async () => {
  const fixture = await createFixture();
  const { admin, commentId } = fixture;
  const first = await file(fixture);
  const second = await file(fixture);
  const command = {
    commandId: randomUUID(),
    outcome: "comment_hidden" as const,
    expectedCommentVersion: 1,
    note: "Private resolution detail",
    reviewed: [
      { reportId: first.reportId, version: 1 },
      { reportId: second.reportId, version: 1 },
    ],
  };
  await database.$executeRaw`
    CREATE FUNCTION abort_community_disposition_fixture() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF NEW.status = 'resolved' AND EXISTS (
        SELECT 1 FROM community_comments WHERE id = NEW.comment_id AND visibility = 'hidden'
      ) THEN
        RAISE EXCEPTION 'fixture abort after tentative hide' USING ERRCODE = '40001';
      END IF;
      RETURN NEW;
    END; $$
  `;
  try {
    await database.$executeRaw`
      CREATE TRIGGER abort_community_disposition_fixture
        BEFORE UPDATE ON community_comment_reports FOR EACH ROW
        EXECUTE FUNCTION abort_community_disposition_fixture()
    `;
    await expect(
      moderation.resolveReports(admin.id, commentId, command),
    ).rejects.toMatchObject({ code: "COMMUNITY_WRITE_ROLLED_BACK" });
    expect(
      (await moderation.getAdminComment(admin.id, commentId)).comment,
    ).toMatchObject({ visibility: "visible", version: 1 });
    expect(
      (await readReportStates(commentId)).map(({ status, version }) => ({
        status,
        version,
      })),
    ).toEqual([
      { status: "open", version: 1 },
      { status: "open", version: 1 },
    ]);
    expect(await database.moderationEvent.count({ where: { commentId } })).toBe(
      0,
    );
    expect(await receipts.getReceipt(admin.id, command.commandId)).toEqual({
      state: "unconfirmed",
      commandId: command.commandId,
    });
  } finally {
    await database.$executeRaw`DROP TRIGGER IF EXISTS abort_community_disposition_fixture ON community_comment_reports`;
    await database.$executeRaw`DROP FUNCTION abort_community_disposition_fixture()`;
  }
  expect(
    (await moderation.resolveReports(admin.id, commentId, command)).replayed,
  ).toBe(false);
  expect(
    (await moderation.getAdminComment(admin.id, commentId)).hiddenReason,
  ).toBe(command.note);
});

it.each(["no_violation", "duplicate", "user_reviewed"] as const)(
  "resolves %s without modifying visibility or account authority",
  async (outcome) => {
    const fixture = await createFixture();
    const filing = await file(fixture);
    const { admin, author, commentId } = fixture;
    const result = await moderation.resolveReports(admin.id, commentId, {
      commandId: randomUUID(),
      reviewed: [{ reportId: filing.reportId, version: 1 }],
      outcome,
    });
    expect(result.ack).toMatchObject({
      commentId,
      reportId: filing.reportId,
      version: 2,
    });
    expect(
      (await moderation.getAdminReport(admin.id, filing.reportId)).report,
    ).toMatchObject({ status: "resolved", outcome });
    expect(
      (await moderation.getAdminComment(admin.id, commentId)).comment,
    ).toMatchObject({ visibility: "visible", version: 1 });
    expect(
      (await database.user.findUniqueOrThrow({ where: { id: author.id } }))
        .status,
    ).toBe(UserStatus.ACTIVE);
    expect(await database.moderationEvent.count({ where: { commentId } })).toBe(
      1,
    );
  },
);

it("commits all 100 reviewed reports at the bound and paginates their audit history", async () => {
  const fixture = await createFixture();
  const reporterData = Array.from({ length: 100 }, () => {
    const id = randomUUID();
    return {
      id,
      fullName: "Reporter",
      passwordHash: "fixture",
      email: id + "@example.test",
      status: UserStatus.ACTIVE,
      emailVerifiedAt: new Date(),
    };
  });
  await database.user.createMany({ data: reporterData });
  const rows = reporterData.map(({ id }) => ({
    id: randomUUID(),
    commentId: fixture.commentId,
    reporterId: id,
    reason: "spam" as const,
    reportedCommentVersion: 1,
    reportedBody: "Original moderation target",
  }));
  await database.commentReport.createMany({ data: rows });
  const reviewed = rows.map(({ id }) => ({ reportId: id, version: 1 }));
  await expect(
    moderation.resolveReports(fixture.admin.id, fixture.commentId, {
      commandId: randomUUID(),
      outcome: "no_violation",
      reviewed: [...reviewed, { reportId: randomUUID(), version: 1 }],
    }),
  ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  const commandId = randomUUID();
  const settled = await moderation.resolveReports(
    fixture.admin.id,
    fixture.commentId,
    {
      commandId,
      outcome: "no_violation",
      reviewed,
    },
  );
  expect(settled.ack).toMatchObject({
    commandId,
    reportId: null,
    version: null,
  });
  const page = await moderation.listHistory(
    fixture.admin.id,
    fixture.commentId,
    13,
  );
  expect(page.pagination).toMatchObject({ total: 100, totalPages: 13 });
  expect(page.items).toHaveLength(4);
  expect(
    await database.commentReport.count({
      where: { commentId: fixture.commentId, status: "resolved", version: 2 },
    }),
  ).toBe(100);
});
