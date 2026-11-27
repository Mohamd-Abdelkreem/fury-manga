import { randomUUID } from "node:crypto";

import { Client } from "pg";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";

const databaseUrl = process.env["DATABASE_URL"];
if (databaseUrl === undefined)
  throw new Error("Missing integration database URL.");

const client = new Client({ connectionString: databaseUrl });

beforeAll(async () => client.connect());
beforeEach(async () => {
  await client.query("BEGIN");
});
afterEach(async () => {
  await client.query("ROLLBACK");
});
afterAll(async () => client.end());

const createParents = async () => {
  const authorId = randomUUID();
  const reporterId = randomUUID();
  const workId = randomUUID();
  const chapterId = randomUUID();
  await client.query(
    `INSERT INTO users (id,email,full_name,password_hash,updated_at)
     VALUES ($1::uuid,$1::uuid::text || '@example.test','Author','hash',now()),
            ($2::uuid,$2::uuid::text || '@example.test','Reporter','hash',now())`,
    [authorId, reporterId],
  );
  await client.query(
    `INSERT INTO works (id,title,slug,type,story_status,updated_at)
     VALUES ($1,'Community Work','community-work','manga','ongoing',now())`,
    [workId],
  );
  await client.query(
    `INSERT INTO chapters (id,work_id,number,title,content_type,updated_at)
     VALUES ($1,$2,1,'Chapter','illustrated',now())`,
    [chapterId, workId],
  );
  return { authorId, reporterId, workId, chapterId };
};

const insertComment = async (comment: {
  authorId: string;
  workId: string | null;
  chapterId: string | null;
  body: string;
}) => {
  const id = randomUUID();
  await client.query(
    `INSERT INTO community_comments (id,author_id,work_id,chapter_id,body,updated_at)
     VALUES ($1,$2,$3,$4,$5,now())`,
    [id, comment.authorId, comment.workId, comment.chapterId, comment.body],
  );
  return id;
};

const createDiscussion = async () => {
  const parents = await createParents();
  const commentId = await insertComment({
    ...parents,
    chapterId: null,
    body: "Discussion",
  });
  return { ...parents, commentId };
};

const insertReport = async (commentId: string, reporterId: string) => {
  const id = randomUUID();
  await client.query(
    `INSERT INTO community_comment_reports
       (id,comment_id,reporter_id,reason,reported_body,reported_comment_version,updated_at)
     VALUES ($1,$2,$3,'spam','Captured body',1,now())`,
    [id, commentId, reporterId],
  );
  return id;
};

describe("community persistence", () => {
  it("starts empty and accepts separate Work and Chapter records with canonical text", async () => {
    const initial = await client.query(`SELECT
      (SELECT count(*)::int FROM community_comments) AS comments,
      (SELECT count(*)::int FROM community_comment_likes) AS likes,
      (SELECT count(*)::int FROM community_comment_reports) AS reports,
      (SELECT count(*)::int FROM community_moderation_events) AS events,
      (SELECT count(*)::int FROM community_command_receipts) AS receipts`);
    expect(initial.rows).toEqual([
      { comments: 0, likes: 0, reports: 0, events: 0, receipts: 0 },
    ]);

    const parents = await createParents();
    const workBody = "😀".repeat(500);
    const chapterBody = "نَصّ\nعربي";
    const workComment = await insertComment({
      ...parents,
      chapterId: null,
      body: workBody,
    });
    const chapterComment = await insertComment({
      ...parents,
      workId: null,
      body: chapterBody,
    });
    const work = await client.query(
      "SELECT work_id, chapter_id, body, version FROM community_comments WHERE id=$1",
      [workComment],
    );
    const chapter = await client.query(
      "SELECT work_id, chapter_id, body, version FROM community_comments WHERE id=$1",
      [chapterComment],
    );
    expect(work.rows).toEqual([
      { work_id: parents.workId, chapter_id: null, body: workBody, version: 1 },
    ]);
    expect(chapter.rows).toEqual([
      {
        work_id: null,
        chapter_id: parents.chapterId,
        body: chapterBody,
        version: 1,
      },
    ]);
  });

  it.each([
    ["both", "23514", "ck_community_comment_target"],
    ["neither", "23514", "ck_community_comment_target"],
    ["missing Chapter", "23503", "community_comments_chapter_id_fkey"],
  ])("rejects an invalid target with %s", async (target, code, constraint) => {
    const parents = await createParents();
    const workId = target === "both" ? parents.workId : null;
    const chapterId =
      target === "neither"
        ? null
        : target === "both"
          ? parents.chapterId
          : randomUUID();
    await expect(
      insertComment({ ...parents, workId, chapterId, body: "Comment" }),
    ).rejects.toMatchObject({ code, constraint });
  });

  it.each([
    ["1,001 UTF-16 units", "😀".repeat(500) + "x"],
    ["3,003 UTF-8 bytes", "漢".repeat(1001)],
    ["ECMAScript BOM whitespace", "\uFEFFbody"],
    ["blank text", "\u00a0"],
    ["trailing line break", "body\n"],
  ])("rejects body text with %s", async (_case, body) => {
    const parents = await createParents();
    await expect(
      insertComment({ ...parents, chapterId: null, body }),
    ).rejects.toMatchObject({
      code: "23514",
      constraint: "ck_community_comment_body",
    });
  });

  it("keeps the original target immutable", async () => {
    const { commentId, chapterId } = await createDiscussion();
    await expect(
      client.query(
        "UPDATE community_comments SET work_id=NULL, chapter_id=$1 WHERE id=$2",
        [chapterId, commentId],
      ),
    ).rejects.toMatchObject({
      code: "23514",
      constraint: "ck_community_comment_identity",
    });
  });

  it("treats under-review and open filings as the same active pair", async () => {
    const { commentId, reporterId } = await createDiscussion();
    const reportId = await insertReport(commentId, reporterId);
    await client.query(
      "UPDATE community_comment_reports SET status='under_review' WHERE id=$1",
      [reportId],
    );
    await expect(insertReport(commentId, reporterId)).rejects.toMatchObject({
      code: "23505",
      constraint: "community_reports_active_pair_key",
    });
  });

  it("permits a fresh filing after terminal closure while keeping the first snapshot", async () => {
    const { commentId, reporterId, authorId } = await createDiscussion();
    const reportId = await insertReport(commentId, reporterId);
    await client.query(
      `UPDATE community_comment_reports SET status='dismissed',
      outcome='no_violation', closed_by=$2, closed_at=now(), version=2 WHERE id=$1`,
      [reportId, authorId],
    );
    await insertReport(commentId, reporterId);
    const reports = await client.query(
      "SELECT status, reported_body FROM community_comment_reports WHERE comment_id=$1 ORDER BY status",
      [commentId],
    );
    expect(reports.rows).toEqual([
      { status: "open", reported_body: "Captured body" },
      { status: "dismissed", reported_body: "Captured body" },
    ]);
  });

  it.each([
    [
      "a terminal row without an outcome",
      "UPDATE community_comment_reports SET status='resolved', closed_by=reporter_id, closed_at=now() WHERE id=$1",
      "ck_community_report_state",
    ],
    [
      "an active row with a resolution note",
      "UPDATE community_comment_reports SET resolution_note='note' WHERE id=$1",
      "ck_community_report_state",
    ],
    [
      "modified original evidence",
      "UPDATE community_comment_reports SET reported_body='new body' WHERE id=$1",
      "ck_community_report_evidence",
    ],
  ])("rejects %s", async (_case, statement, constraint) => {
    const { commentId, reporterId } = await createDiscussion();
    const reportId = await insertReport(commentId, reporterId);
    await expect(client.query(statement, [reportId])).rejects.toMatchObject({
      code: "23514",
      constraint,
    });
  });

  it.each([
    ["snapshot", "😀".repeat(500) + "x", null, null],
    ["description", "Captured body", "😀".repeat(500) + "x", null],
    ["resolution note", "Captured body", null, "😀".repeat(500) + "x"],
  ])(
    "applies the text limit to the report %s",
    async (_field, snapshot, description, note) => {
      const { commentId, reporterId, authorId } = await createDiscussion();
      await expect(
        client.query(
          `INSERT INTO community_comment_reports
      (id,comment_id,reporter_id,reason,reported_body,reported_comment_version,description,status,
       outcome,resolution_note,closed_by,closed_at,updated_at)
      VALUES ($1,$2,$3,'spam',$4,1,$5,'resolved','no_violation',$6,$7,now(),now())`,
          [
            randomUUID(),
            commentId,
            reporterId,
            snapshot,
            description,
            note,
            authorId,
          ],
        ),
      ).rejects.toMatchObject({
        code: "23514",
        constraint: "ck_community_report_text",
      });
    },
  );

  it("applies the text limit to the private hide reason", async () => {
    const { authorId, commentId } = await createDiscussion();
    await expect(
      client.query(
        `INSERT INTO community_moderation_events
      (id,actor_id,comment_id,command_id,kind,from_state,to_state,version,reason)
      VALUES ($1,$2,$3,$4,'hide','visible','hidden',2,$5)`,
        [
          randomUUID(),
          authorId,
          commentId,
          randomUUID(),
          "😀".repeat(500) + "x",
        ],
      ),
    ).rejects.toMatchObject({
      code: "23514",
      constraint: "ck_community_event_text",
    });
  });

  it("rejects a duplicate event revision for a comment", async () => {
    const { authorId, commentId } = await createDiscussion();
    const insert = `INSERT INTO community_moderation_events
      (id,actor_id,comment_id,command_id,kind,from_state,to_state,version,reason)
      VALUES ($1,$2,$3,$4,'hide','visible','hidden',2,'Moderation reason')`;
    await client.query(insert, [
      randomUUID(),
      authorId,
      commentId,
      randomUUID(),
    ]);
    await expect(
      client.query(insert, [randomUUID(), authorId, commentId, randomUUID()]),
    ).rejects.toMatchObject({
      code: "23505",
      constraint: "community_events_comment_version_key",
    });
  });

  it("rejects an event whose report belongs to another comment", async () => {
    const { authorId, reporterId, commentId, workId } =
      await createDiscussion();
    const reportId = await insertReport(commentId, reporterId);
    const otherComment = await insertComment({
      authorId,
      workId,
      chapterId: null,
      body: "Other",
    });
    await expect(
      client.query(
        `INSERT INTO community_moderation_events
      (id,actor_id,comment_id,report_id,command_id,kind,from_state,to_state,version)
      VALUES ($1,$2,$3,$4,$5,'review','open','under_review',2)`,
        [randomUUID(), authorId, otherComment, reportId, randomUUID()],
      ),
    ).rejects.toMatchObject({
      code: "23503",
      constraint: "community_moderation_events_report_id_comment_id_fkey",
    });
  });

  it.each([
    ["closed", "createComment", "0".repeat(64), 1],
    ["committed", "createComment", null, 1],
    ["committed", "createComment", "0".repeat(64), null],
    ["committed", "fileReport", "0".repeat(64), 1],
  ])(
    "rejects a malformed %s %s receipt",
    async (state, operation, digest, version) => {
      const { authorId, commentId } = await createDiscussion();
      await expect(
        client.query(
          `INSERT INTO community_command_receipts
      (actor_id,command_id,operation,state,digest,comment_id,version) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [
            authorId,
            randomUUID(),
            operation,
            state,
            digest,
            commentId,
            version,
          ],
        ),
      ).rejects.toMatchObject({
        code: "23514",
        constraint: "ck_community_receipt_state",
      });
    },
  );
});
