import { randomUUID } from "node:crypto";

import {
  createCommentInputSchema,
  resolveReportsInputSchema,
} from "@fury/contracts";
import {
  createDatabaseClient,
  type Prisma,
  UserRole,
  UserStatus,
} from "@fury/database";
import { afterAll, afterEach, describe, expect, it } from "vitest";

import { prepareWorkForPublication } from "../../test-support/content-publication-fixture.test-helper.js";
import { PublicationManagementService } from "../content/index.js";
import { runCommunityCommand } from "./community-command.js";
import { isActiveReportCollision } from "./community.errors.js";
import { CommunityReadService } from "./community-read.service.js";
import { CommunityService } from "./community.service.js";
import type { CommunityCommandEffect } from "./community.types.js";

const databaseUrl = process.env["DATABASE_URL"];
if (databaseUrl === undefined)
  throw new Error("Missing integration database URL.");

const database = createDatabaseClient(databaseUrl);
const independent = createDatabaseClient(databaseUrl);
const commands = new CommunityService(database);
const independentCommands = new CommunityService(independent);
const receipts = new CommunityReadService(database);
const publications = new PublicationManagementService(database, {
  currentTime: () => new Date(),
  createIdentifier: randomUUID,
});

afterEach(async () => {
  await database.$executeRaw`
    TRUNCATE admin_user_notes, user_status_events, support_submissions, community_command_receipts, community_moderation_events,
      community_comment_reports, community_comment_likes, community_comments,
      media_reference_events, media_references, upload_attempts, gift_bulk_targets, gift_bulk_operations, starter_gift_receipts, gift_grant_commands, gift_grants,
    user_appearance_selections, account_appearance_slots, account_avatar_bindings, gift_designs, media_assets,
      publication_events, chapter_pages, chapters, work_tags, work_categories,
      categories, bookmarks, work_ratings, reading_progress, chapter_opens,
      works, refresh_tokens, notifications, users
  `;
});

afterAll(async () => {
  await Promise.all([database.$disconnect(), independent.$disconnect()]);
});

const createActor = async (role: UserRole = UserRole.USER) => {
  const id = randomUUID();
  return database.user.create({
    data: {
      id,
      role,
      email: id + "@example.test",
      fullName: "Community fixture",
      passwordHash: "test",
      status: UserStatus.ACTIVE,
      emailVerifiedAt: new Date(),
    },
    select: { id: true },
  });
};

const createPublishedWork = async () => {
  const slug = "community-" + randomUUID();
  const work = await database.work.create({
    data: {
      slug,
      title: "Community Work",
      type: "MANGA",
      storyStatus: "ONGOING",
    },
    select: { id: true, slug: true },
  });
  await prepareWorkForPublication(database, work.id);
  await publications.publishWork(work.id, {
    targetState: "published",
    expectedVersion: 0,
  });
  return work;
};

const createFixture = async () => {
  const actor = await createActor();
  const work = await createPublishedWork();
  return { actor, work, commandId: randomUUID() };
};

type CommandFixture = Awaited<ReturnType<typeof createFixture>>;

const writeComment = async (
  transaction: Prisma.TransactionClient,
  fixture: CommandFixture,
  body: string,
): Promise<CommunityCommandEffect> => {
  const comment = await transaction.comment.create({
    data: { authorId: fixture.actor.id, workId: fixture.work.id, body },
    select: { id: true, version: true },
  });
  return { commentId: comment.id, reportId: null, version: comment.version };
};

const submitComment = (
  connection: typeof database,
  fixture: CommandFixture,
  text = "Original comment",
  apply: (
    transaction: Prisma.TransactionClient,
    body: string,
  ) => Promise<CommunityCommandEffect> = (transaction, body) =>
    writeComment(transaction, fixture, body),
) => {
  const input = createCommentInputSchema.parse({
    commandId: fixture.commandId,
    text,
  });
  return runCommunityCommand(
    connection,
    fixture.actor.id,
    {
      operation: "createComment",
      target: { kind: "work", workSlug: fixture.work.slug },
      input,
    },
    (transaction) => apply(transaction, input.text),
  );
};

const findComments = (fixture: CommandFixture) =>
  database.comment.findMany({
    where: { workId: fixture.work.id },
    select: { id: true, body: true, version: true },
  });

const deferred = (): Readonly<{
  promise: Promise<void>;
  release: () => void;
}> => {
  let release!: () => void;
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { promise, release };
};

describe("community command receipts with PostgreSQL", () => {
  it("commits one effect and replays the same Ack for concurrent equivalent inputs", async () => {
    const fixture = await createFixture();
    const submissions = await Promise.all([
      submitComment(database, fixture, "  One comment  "),
      submitComment(independent, fixture, "One comment"),
    ]);
    const [first, second] = submissions;
    expect(first.ack).toEqual(second.ack);
    expect(submissions.map(({ replayed }) => replayed).sort()).toEqual([
      false,
      true,
    ]);
    expect(await findComments(fixture)).toEqual([
      { id: first.ack.commentId, body: "One comment", version: 1 },
    ]);
    expect(
      await receipts.getReceipt(fixture.actor.id, fixture.commandId),
    ).toEqual({ state: "committed", ack: first.ack });
  });

  it("rejects the competing changed intent under the same actor and key", async () => {
    const fixture = await createFixture();
    const settled = await Promise.allSettled([
      submitComment(database, fixture, "A"),
      submitComment(independent, fixture, "B"),
    ]);
    expect(settled.filter(({ status }) => status === "fulfilled")).toHaveLength(
      1,
    );
    const rejected = settled.find(
      (outcome): outcome is PromiseRejectedResult =>
        outcome.status === "rejected",
    );
    const reason: unknown = rejected?.reason;
    expect(reason).toMatchObject({
      statusCode: 409,
      code: "COMMUNITY_COMMAND_MISMATCH",
    });
    expect(await findComments(fixture)).toHaveLength(1);
  });

  it("binds a key to its target and returns the historical result after edit and withdrawal", async () => {
    const fixture = await createFixture();
    const original = await submitComment(database, fixture);
    const otherWork = await createPublishedWork();
    await expect(
      submitComment(independent, { ...fixture, work: otherWork }),
    ).rejects.toMatchObject({ code: "COMMUNITY_COMMAND_MISMATCH" });
    expect(
      await database.comment.count({ where: { workId: otherWork.id } }),
    ).toBe(0);
    await database.comment.update({
      where: { id: original.ack.commentId },
      data: { version: 2, body: "Edited body" },
    });
    await publications.publishWork(fixture.work.id, {
      expectedVersion: 1,
      targetState: "draft",
    });

    expect(
      await receipts.getReceipt(fixture.actor.id, fixture.commandId),
    ).toEqual({ state: "committed", ack: original.ack });
    expect(await submitComment(independent, fixture)).toEqual({
      ack: original.ack,
      replayed: true,
    });
    expect(await findComments(fixture)).toEqual([
      { id: original.ack.commentId, body: "Edited body", version: 2 },
    ]);
  });

  it("treats foreign and unused keys as unconfirmed without affecting the actor's result", async () => {
    const fixture = await createFixture();
    const other = await createActor();
    const settled = await submitComment(database, fixture);
    const unused = randomUUID();
    expect(await receipts.getReceipt(other.id, fixture.commandId)).toEqual({
      state: "unconfirmed",
      commandId: fixture.commandId,
    });
    expect(await receipts.getReceipt(other.id, unused)).toEqual({
      state: "unconfirmed",
      commandId: unused,
    });
    expect(
      await receipts.getReceipt(fixture.actor.id, fixture.commandId),
    ).toEqual({ state: "committed", ack: settled.ack });
  });

  it("keeps a closed key terminal across repeats and blocks a late original write", async () => {
    const fixture = await createFixture();
    const closed = {
      state: "closed",
      commandId: fixture.commandId,
      operation: "createComment",
    };
    expect(
      await commands.closeAttempt(
        fixture.actor.id,
        fixture.commandId,
        "createComment",
      ),
    ).toEqual(closed);
    expect(
      await independentCommands.closeAttempt(
        fixture.actor.id,
        fixture.commandId,
        "createComment",
      ),
    ).toEqual(closed);
    expect(
      await receipts.getReceipt(fixture.actor.id, fixture.commandId),
    ).toEqual(closed);
    await expect(
      commands.closeAttempt(fixture.actor.id, fixture.commandId, "fileReport"),
    ).rejects.toMatchObject({ code: "COMMUNITY_COMMAND_MISMATCH" });
    await expect(submitComment(independent, fixture)).rejects.toMatchObject({
      statusCode: 409,
      code: "COMMUNITY_COMMAND_CLOSED",
    });
    expect(await findComments(fixture)).toEqual([]);
    expect(
      await database.communityCommandReceipt.count({
        where: { actorId: fixture.actor.id },
      }),
    ).toBe(1);
  });

  it("waits for an in-flight original commit and returns its receipt when closing", async () => {
    const fixture = await createFixture();
    const effectReady = deferred();
    const letCommit = deferred();
    const original = submitComment(
      database,
      fixture,
      "Contested comment",
      async (transaction, body) => {
        const effect = await writeComment(transaction, fixture, body);
        effectReady.release();
        await letCommit.promise;
        return effect;
      },
    );
    try {
      await Promise.race([
        effectReady.promise,
        original.then(() => {
          throw new Error("The original committed before its contention test.");
        }),
      ]);
      const close = independentCommands.closeAttempt(
        fixture.actor.id,
        fixture.commandId,
        "createComment",
      );
      const outcome = close.then(
        (receipt) => ({ receipt }),
        (error: unknown) => ({ error }),
      );
      try {
        await expect
          .poll(
            async () => {
              const [activity] = await database.$queryRaw<
                { waiting: boolean }[]
              >`
            SELECT EXISTS (SELECT 1 FROM pg_stat_activity
              WHERE datname=current_database() AND wait_event='advisory'
                AND query LIKE '%community-command:%') AS waiting
          `;
              return activity?.waiting;
            },
            { timeout: 4_000 },
          )
          .toBe(true);
      } finally {
        letCommit.release();
        await outcome;
      }
      const accepted = await original;
      expect(await outcome).toEqual({
        receipt: { state: "committed", ack: accepted.ack },
      });
      expect(await findComments(fixture)).toHaveLength(1);
    } finally {
      letCommit.release();
      await original;
    }
  });

  it("rejects administrative receipt lookup and closure after a role change", async () => {
    const administrator = await createActor(UserRole.ADMIN);
    const commandId = randomUUID();
    expect(
      await commands.closeAttempt(
        administrator.id,
        commandId,
        "resolveReports",
      ),
    ).toEqual({ state: "closed", commandId, operation: "resolveReports" });
    await database.user.update({
      where: { id: administrator.id },
      data: { role: UserRole.USER },
    });
    await expect(
      receipts.getReceipt(administrator.id, commandId),
    ).rejects.toMatchObject({ statusCode: 403, code: "FORBIDDEN" });
    await expect(
      commands.closeAttempt(administrator.id, commandId, "createComment"),
    ).rejects.toMatchObject({ statusCode: 403, code: "FORBIDDEN" });
    await expect(
      commands.closeAttempt(administrator.id, randomUUID(), "resolveReports"),
    ).rejects.toMatchObject({ statusCode: 403, code: "FORBIDDEN" });
    expect(
      await database.communityCommandReceipt.count({
        where: { actorId: administrator.id },
      }),
    ).toBe(1);
  });

  it("treats an identical reviewed set as the same intent regardless of member order", async () => {
    const fixture = await createFixture();
    const administrator = await createActor(UserRole.ADMIN);
    const created = await submitComment(database, fixture);
    const commentId = created.ack.commentId;
    const reviewed = [
      { reportId: randomUUID(), version: 1 },
      { reportId: randomUUID(), version: 2 },
    ];
    const runDecision = (reports: typeof reviewed) =>
      runCommunityCommand(
        database,
        administrator.id,
        {
          operation: "resolveReports",
          target: { commentId },
          input: resolveReportsInputSchema.parse({
            commandId: fixture.commandId,
            reviewed: reports,
            outcome: "no_violation",
          }),
        },
        async (transaction) => {
          const comment = await transaction.comment.findUniqueOrThrow({
            where: { id: commentId },
            select: { id: true },
          });
          return { commentId: comment.id, reportId: null, version: null };
        },
      );
    const original = await runDecision(reviewed);
    expect(await runDecision(reviewed.toReversed())).toEqual({
      ack: original.ack,
      replayed: true,
    });
    await expect(
      runDecision(
        reviewed.map((report) => ({ ...report, version: report.version + 1 })),
      ),
    ).rejects.toMatchObject({ code: "COMMUNITY_COMMAND_MISMATCH" });
  });

  it("rolls back failed application effects without consuming the original command key", async () => {
    const fixture = await createFixture();
    await expect(
      submitComment(
        database,
        fixture,
        "Original comment",
        async (transaction, body) => {
          await writeComment(transaction, fixture, body);
          throw new Error("Fixture rejected the action.");
        },
      ),
    ).rejects.toThrow("Fixture rejected the action.");
    expect(await findComments(fixture)).toEqual([]);
    expect(
      await receipts.getReceipt(fixture.actor.id, fixture.commandId),
    ).toEqual({ state: "unconfirmed", commandId: fixture.commandId });
    expect((await submitComment(independent, fixture)).replayed).toBe(false);
    expect(await findComments(fixture)).toHaveLength(1);
  });

  it("rolls back the effect when the database rejects its receipt", async () => {
    const fixture = await createFixture();
    await expect(
      submitComment(
        database,
        fixture,
        "Original comment",
        async (transaction, body) => {
          const effect = await writeComment(transaction, fixture, body);
          return { ...effect, commentId: randomUUID() };
        },
      ),
    ).rejects.toMatchObject({ code: "P2003" });
    expect(await findComments(fixture)).toEqual([]);
    expect(
      await receipts.getReceipt(fixture.actor.id, fixture.commandId),
    ).toEqual({ state: "unconfirmed", commandId: fixture.commandId });
  });

  it.each(["40001", "40P01"])(
    "reports a confirmed %s abort after a create",
    async (sqlState) => {
      const fixture = await createFixture();
      const abort =
        sqlState === "40001"
          ? "DO $$ BEGIN RAISE EXCEPTION 'test serialization failure' USING ERRCODE = '40001'; END $$"
          : "DO $$ BEGIN RAISE EXCEPTION 'test deadlock' USING ERRCODE = '40P01'; END $$";
      await expect(
        submitComment(
          database,
          fixture,
          "Original comment",
          async (transaction, body) => {
            const effect = await writeComment(transaction, fixture, body);
            await transaction.$executeRawUnsafe(abort);
            return effect;
          },
        ),
      ).rejects.toMatchObject({
        statusCode: 409,
        code: "COMMUNITY_WRITE_ROLLED_BACK",
      });
      expect(await findComments(fixture)).toEqual([]);
      expect(
        await receipts.getReceipt(fixture.actor.id, fixture.commandId),
      ).toEqual({ state: "unconfirmed", commandId: fixture.commandId });
      expect((await submitComment(independent, fixture)).replayed).toBe(false);
    },
  );
});

describe("community participation with PostgreSQL", () => {
  const createComment = (fixture: CommandFixture, text: string) =>
    commands.createComment(
      fixture.actor.id,
      { kind: "work", workSlug: fixture.work.slug },
      { commandId: fixture.commandId, text },
    );

  it("enforces comment boundaries and preserves separate intents with equal text", async () => {
    const fixture = await createFixture();
    const boundary = "😀".repeat(500);
    await expect(createComment(fixture, " ")).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
    await expect(createComment(fixture, boundary + "x")).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
    const original = await createComment(fixture, " " + boundary + " ");
    const replay = await createComment(fixture, boundary);
    const separate = await createComment(
      { ...fixture, commandId: randomUUID() },
      boundary,
    );
    expect(replay).toEqual({ ack: original.ack, replayed: true });
    expect(original.ack.commentId).not.toBe(separate.ack.commentId);
    expect(
      (await findComments(fixture)).map(({ body, version }) => ({
        body,
        version,
      })),
    ).toEqual([
      { body: boundary, version: 1 },
      { body: boundary, version: 1 },
    ]);
    expect(
      await receipts.getReceipt(fixture.actor.id, fixture.commandId),
    ).toEqual({ state: "committed", ack: original.ack });
  });

  it("requires the current owner and revision, keeps no-op revisions, and soft deletes once", async () => {
    const fixture = await createFixture();
    const other = await createActor();
    const { ack } = await createComment(fixture, "First body");
    const edit = {
      commandId: randomUUID(),
      expectedVersion: 1,
      text: "Second body",
    };
    await expect(
      commands.editComment(other.id, ack.commentId, edit),
    ).rejects.toMatchObject({ statusCode: 404, code: "COMMUNITY_UNAVAILABLE" });
    const same = await commands.editComment(fixture.actor.id, ack.commentId, {
      ...edit,
      commandId: randomUUID(),
      text: "First body",
    });
    expect(same.ack.version).toBe(1);
    const changed = await commands.editComment(
      fixture.actor.id,
      ack.commentId,
      edit,
    );
    expect(changed.ack.version).toBe(2);
    await expect(
      commands.editComment(fixture.actor.id, ack.commentId, {
        ...edit,
        commandId: randomUUID(),
      }),
    ).rejects.toMatchObject({ code: "COMMUNITY_STALE" });
    const deletion = { commandId: randomUUID(), expectedVersion: 2 };
    const removed = await commands.deleteOwnComment(
      fixture.actor.id,
      ack.commentId,
      deletion,
    );
    expect(removed.ack.version).toBe(3);
    expect(
      await commands.deleteOwnComment(
        fixture.actor.id,
        ack.commentId,
        deletion,
      ),
    ).toEqual({ ack: removed.ack, replayed: true });
    await expect(
      commands.editComment(fixture.actor.id, ack.commentId, {
        commandId: randomUUID(),
        expectedVersion: 3,
        text: "Hidden edit",
      }),
    ).rejects.toMatchObject({ code: "COMMUNITY_UNAVAILABLE" });
    expect(
      await database.comment.findUnique({
        where: { id: ack.commentId },
        select: { body: true, version: true, visibility: true },
      }),
    ).toEqual({
      body: "Second body",
      version: 3,
      visibility: "author_deleted",
    });
  });

  it("preserves hidden comments and refuses writes after withdrawal", async () => {
    const fixture = await createFixture();
    const { ack } = await createComment(fixture, "Retained");
    await database.comment.update({
      where: { id: ack.commentId },
      data: { visibility: "hidden", version: 2 },
    });
    await expect(
      commands.deleteOwnComment(fixture.actor.id, ack.commentId, {
        commandId: randomUUID(),
        expectedVersion: 2,
      }),
    ).rejects.toMatchObject({ code: "COMMUNITY_UNAVAILABLE" });
    await publications.publishWork(fixture.work.id, {
      expectedVersion: 1,
      targetState: "draft",
    });
    await expect(
      createComment({ ...fixture, commandId: randomUUID() }, "New text"),
    ).rejects.toMatchObject({ code: "COMMUNITY_UNAVAILABLE" });
    expect(await findComments(fixture)).toEqual([
      { id: ack.commentId, body: "Retained", version: 2 },
    ]);
  });

  it("serializes concurrent desired likes and retains the unlike revision", async () => {
    const fixture = await createFixture();
    const reader = await createActor();
    const secondReader = await createActor();
    const { ack } = await createComment(fixture, "Like target");
    const like = { liked: true, expectedLikeVersion: 0 };
    const set = (
      service: CommunityService,
      actorId: string,
      choice: typeof like,
    ) =>
      service.setLike(actorId, ack.commentId, {
        commandId: randomUUID(),
        ...choice,
      });
    const outcomes = await Promise.all([
      set(commands, reader.id, like),
      set(independentCommands, reader.id, like),
      set(independentCommands, secondReader.id, like),
    ]);
    expect(outcomes.map(({ ack: result }) => result.version)).toEqual([
      1, 1, 1,
    ]);
    const unliked = await set(commands, reader.id, {
      liked: false,
      expectedLikeVersion: 1,
    });
    expect(unliked.ack.version).toBe(2);
    await expect(
      set(independentCommands, reader.id, {
        liked: true,
        expectedLikeVersion: 1,
      }),
    ).rejects.toMatchObject({ code: "COMMUNITY_STALE" });
    const relations = await database.commentLike.findMany({
      where: { commentId: ack.commentId },
      select: { userId: true, liked: true, version: true },
    });
    expect(relations).toHaveLength(2);
    expect(relations).toContainEqual({
      userId: reader.id,
      liked: false,
      version: 2,
    });
    expect(relations).toContainEqual({
      userId: secondReader.id,
      liked: true,
      version: 1,
    });
  });

  it("keeps independent private report snapshots and permits refiling only after closure", async () => {
    const fixture = await createFixture();
    const reporter = await createActor();
    const another = await createActor();
    const { ack } = await createComment(fixture, "Before the edit");
    const file = (
      service: CommunityService,
      actorId: string,
      version: number,
    ) =>
      service.fileReport(actorId, ack.commentId, {
        commandId: randomUUID(),
        expectedVersion: version,
        reason: "spam",
        description: "Private note",
      });

    await expect(file(commands, fixture.actor.id, 1)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    const firstAttempts = await Promise.allSettled([
      file(commands, reporter.id, 1),
      file(independentCommands, reporter.id, 1),
    ]);
    const rejected = firstAttempts.find(
      (attempt): attempt is PromiseRejectedResult =>
        attempt.status === "rejected",
    );
    const reason: unknown = rejected?.reason;
    expect(reason).toMatchObject({ code: "COMMUNITY_REPORT_ACTIVE" });
    const first = await database.commentReport.findFirstOrThrow({
      where: { reporterId: reporter.id },
    });
    await database.commentReport.update({
      where: { id: first.id },
      data: { status: "under_review", version: 2 },
    });
    await expect(file(commands, reporter.id, 1)).rejects.toMatchObject({
      code: "COMMUNITY_REPORT_ACTIVE",
    });

    await commands.editComment(fixture.actor.id, ack.commentId, {
      commandId: randomUUID(),
      expectedVersion: 1,
      text: "After the edit",
    });
    await expect(
      file(independentCommands, another.id, 1),
    ).rejects.toMatchObject({ code: "COMMUNITY_STALE" });
    const second = await file(independentCommands, another.id, 2);
    expect(Object.keys(second.ack).toSorted()).toEqual([
      "commandId",
      "commentId",
      "operation",
      "reportId",
      "version",
    ]);
    await database.commentReport.update({
      where: { id: first.id },
      data: {
        status: "dismissed",
        outcome: "no_violation",
        closedBy: fixture.actor.id,
        closedAt: new Date(),
        version: 3,
      },
    });
    await file(commands, reporter.id, 2);
    const snapshots = await database.commentReport.findMany({
      where: { commentId: ack.commentId },
      select: { reportedBody: true, reportedCommentVersion: true },
    });
    expect(snapshots).toHaveLength(3);
    expect(snapshots).toContainEqual({
      reportedBody: "Before the edit",
      reportedCommentVersion: 1,
    });
    expect(
      snapshots.filter(({ reportedBody }) => reportedBody === "After the edit"),
    ).toHaveLength(2);
    expect(
      await database.comment.count({
        where: { id: ack.commentId, visibility: "visible", version: 2 },
      }),
    ).toBe(1);
  });
});

it("recognizes only the named active filing collision from the PostgreSQL adapter", async () => {
  const fixture = await createFixture();
  const reporter = await createActor();
  const another = await createActor();
  const { ack } = await submitComment(database, fixture);
  const filing = {
    id: randomUUID(),
    commentId: ack.commentId,
    reporterId: reporter.id,
    reason: "spam" as const,
    reportedBody: "Original comment",
    reportedCommentVersion: 1,
  };
  await database.commentReport.create({ data: filing });
  const duplicate = await database.commentReport
    .create({ data: { ...filing, id: randomUUID() } })
    .catch((error: unknown) => error);
  const wrongConstraint = await database.commentReport
    .create({ data: { ...filing, reporterId: another.id } })
    .catch((error: unknown) => error);
  expect(isActiveReportCollision(duplicate)).toBe(true);
  expect(isActiveReportCollision(wrongConstraint)).toBe(false);
  expect(
    await database.commentReport.count({ where: { commentId: ack.commentId } }),
  ).toBe(1);
});
