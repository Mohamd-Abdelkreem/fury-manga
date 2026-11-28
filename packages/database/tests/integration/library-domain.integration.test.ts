import { Pool } from "pg";
import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

const databaseUrl = process.env["DATABASE_URL"];
if (databaseUrl === undefined) {
  throw new Error("The Testcontainers DATABASE_URL was not provided.");
}

const pool = new Pool({ connectionString: databaseUrl });
const fixtureUserIds: string[] = [];

/**
 * The personal tables are children of users and works, so every parent truncation
 * must name both new children in the same statement.
 */
const truncateOwnedFixtures = async (): Promise<void> => {
  await pool.query(
    "TRUNCATE community_command_receipts, community_moderation_events, community_comment_reports, community_comment_likes, community_comments, media_reference_events, media_references, upload_attempts, gift_bulk_targets, gift_bulk_operations, starter_gift_receipts, gift_grant_commands, gift_grants, user_appearance_selections, account_appearance_slots, account_avatar_bindings, gift_designs, notifications, media_assets, publication_events, chapter_pages, chapters, work_tags, work_categories, categories, bookmarks, work_ratings, reading_progress, chapter_opens, works",
  );
};

const insertUser = async (): Promise<string> => {
  const userId = randomUUID();
  fixtureUserIds.push(userId);
  await pool.query(
    `INSERT INTO users (id, email, password_hash, full_name, status, email_verified_at, updated_at)
     VALUES ($1, $2, 'hash', 'Library Reader', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
    [userId, `library-${userId}@example.test`],
  );
  return userId;
};

const insertWork = async (): Promise<string> => {
  const result = await pool.query<{ id: string }>(
    `INSERT INTO works (title, slug, type, story_status, updated_at)
     VALUES ('Library Work', $1, 'manga', 'ongoing', CURRENT_TIMESTAMP) RETURNING id`,
    [`library-${randomUUID()}`],
  );
  const workId = result.rows[0]?.id;
  if (workId === undefined) throw new Error("Inserted Work ID is required.");
  return workId;
};

describe("library-domain PostgreSQL invariants", () => {
  beforeEach(async () => {
    await truncateOwnedFixtures();
  });

  afterAll(async () => {
    await truncateOwnedFixtures();
    await pool.query("DELETE FROM users WHERE id = ANY($1::uuid[])", [
      fixtureUserIds,
    ]);
    await pool.end();
  });

  it("owns the exact named personal constraints and indexes", async () => {
    const constraints = await pool.query<{
      conname: string;
      contype: string;
      table_name: string;
    }>(
      `SELECT c.conname, c.contype, t.relname AS table_name
         FROM pg_constraint c
         JOIN pg_class t ON t.oid = c.conrelid
         JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = 'public'
          AND c.conname IN (
            'bookmarks_pkey', 'work_ratings_pkey',
            'bookmarks_user_id_fkey', 'bookmarks_work_id_fkey',
            'work_ratings_user_id_fkey', 'work_ratings_work_id_fkey',
            'ck_work_ratings_score'
          )
        ORDER BY c.conname`,
    );
    expect(constraints.rows).toEqual([
      { conname: "bookmarks_pkey", contype: "p", table_name: "bookmarks" },
      {
        conname: "bookmarks_user_id_fkey",
        contype: "f",
        table_name: "bookmarks",
      },
      {
        conname: "bookmarks_work_id_fkey",
        contype: "f",
        table_name: "bookmarks",
      },
      {
        conname: "ck_work_ratings_score",
        contype: "c",
        table_name: "work_ratings",
      },
      {
        conname: "work_ratings_pkey",
        contype: "p",
        table_name: "work_ratings",
      },
      {
        conname: "work_ratings_user_id_fkey",
        contype: "f",
        table_name: "work_ratings",
      },
      {
        conname: "work_ratings_work_id_fkey",
        contype: "f",
        table_name: "work_ratings",
      },
    ]);

    const indexes = await pool.query<{ indexname: string; indexdef: string }>(
      `SELECT indexname, indexdef FROM pg_indexes
        WHERE schemaname = 'public'
          AND indexname IN (
            'bookmarks_user_saved_work_idx',
            'bookmarks_work_user_idx',
            'work_ratings_work_user_idx'
          )
        ORDER BY indexname`,
    );
    expect(indexes.rows.map(({ indexname }) => indexname)).toEqual([
      "bookmarks_user_saved_work_idx",
      "bookmarks_work_user_idx",
      "work_ratings_work_user_idx",
    ]);
    const newestSaved = indexes.rows.find(
      ({ indexname }) => indexname === "bookmarks_user_saved_work_idx",
    );
    expect(newestSaved?.indexdef).toContain("saved_at DESC");
  });

  it("rejects a duplicate bookmark for the same owner and work only", async () => {
    const userId = await insertUser();
    const otherUserId = await insertUser();
    const workId = await insertWork();
    await pool.query(
      "INSERT INTO bookmarks (user_id, work_id) VALUES ($1, $2)",
      [userId, workId],
    );
    await expect(
      pool.query("INSERT INTO bookmarks (user_id, work_id) VALUES ($1, $2)", [
        userId,
        workId,
      ]),
    ).rejects.toMatchObject({ code: "23505" });
    await expect(
      pool.query("INSERT INTO bookmarks (user_id, work_id) VALUES ($1, $2)", [
        otherUserId,
        workId,
      ]),
    ).resolves.toBeDefined();
  });

  it("rejects a duplicate rating for the same owner and work only", async () => {
    const userId = await insertUser();
    const otherUserId = await insertUser();
    const workId = await insertWork();
    await pool.query(
      "INSERT INTO work_ratings (user_id, work_id, score, updated_at) VALUES ($1, $2, 4, CURRENT_TIMESTAMP)",
      [userId, workId],
    );
    await expect(
      pool.query(
        "INSERT INTO work_ratings (user_id, work_id, score, updated_at) VALUES ($1, $2, 2, CURRENT_TIMESTAMP)",
        [userId, workId],
      ),
    ).rejects.toMatchObject({ code: "23505" });
    await expect(
      pool.query(
        "INSERT INTO work_ratings (user_id, work_id, score, updated_at) VALUES ($1, $2, 2, CURRENT_TIMESTAMP)",
        [otherUserId, workId],
      ),
    ).resolves.toBeDefined();
  });

  it("rejects personal rows that reference an unknown owner or work", async () => {
    const userId = await insertUser();
    const workId = await insertWork();
    await expect(
      pool.query("INSERT INTO bookmarks (user_id, work_id) VALUES ($1, $2)", [
        randomUUID(),
        workId,
      ]),
    ).rejects.toMatchObject({ code: "23503" });
    await expect(
      pool.query("INSERT INTO bookmarks (user_id, work_id) VALUES ($1, $2)", [
        userId,
        randomUUID(),
      ]),
    ).rejects.toMatchObject({ code: "23503" });
    await expect(
      pool.query(
        "INSERT INTO work_ratings (user_id, work_id, score, updated_at) VALUES ($1, $2, 3, CURRENT_TIMESTAMP)",
        [randomUUID(), workId],
      ),
    ).rejects.toMatchObject({ code: "23503" });
    await expect(
      pool.query(
        "INSERT INTO work_ratings (user_id, work_id, score, updated_at) VALUES ($1, $2, 3, CURRENT_TIMESTAMP)",
        [userId, randomUUID()],
      ),
    ).rejects.toMatchObject({ code: "23503" });
  });

  it("accepts only an integer score between one and five", async () => {
    const userId = await insertUser();
    for (const score of [1, 2, 3, 4, 5]) {
      const workId = await insertWork();
      await expect(
        pool.query(
          "INSERT INTO work_ratings (user_id, work_id, score, updated_at) VALUES ($1, $2, $3, CURRENT_TIMESTAMP)",
          [userId, workId, score],
        ),
      ).resolves.toBeDefined();
    }
    const stored = await pool.query<{ score: number }>(
      "SELECT score FROM work_ratings WHERE user_id = $1 ORDER BY score ASC",
      [userId],
    );
    expect(stored.rows.map(({ score }) => score)).toEqual([1, 2, 3, 4, 5]);

    for (const score of [0, 6, -1, 11]) {
      const workId = await insertWork();
      await expect(
        pool.query(
          "INSERT INTO work_ratings (user_id, work_id, score, updated_at) VALUES ($1, $2, $3, CURRENT_TIMESTAMP)",
          [userId, workId, score],
        ),
      ).rejects.toMatchObject({ code: "23514" });
    }
  });

  it("rejects a missing rating score", async () => {
    const userId = await insertUser();
    const workId = await insertWork();
    await expect(
      pool.query(
        "INSERT INTO work_ratings (user_id, work_id, updated_at) VALUES ($1, $2, CURRENT_TIMESTAMP)",
        [userId, workId],
      ),
    ).rejects.toMatchObject({ code: "23502" });
  });

  it("keeps a rating independent from a removed bookmark and its reverse", async () => {
    const userId = await insertUser();
    const workId = await insertWork();
    await pool.query(
      "INSERT INTO bookmarks (user_id, work_id, saved_at) VALUES ($1, $2, '2026-11-02T10:00:00Z')",
      [userId, workId],
    );
    await pool.query(
      "INSERT INTO work_ratings (user_id, work_id, score, updated_at) VALUES ($1, $2, 5, CURRENT_TIMESTAMP)",
      [userId, workId],
    );
    await pool.query(
      "DELETE FROM bookmarks WHERE user_id = $1 AND work_id = $2",
      [userId, workId],
    );
    const retainedRating = await pool.query<{ score: number }>(
      "SELECT score FROM work_ratings WHERE user_id = $1 AND work_id = $2",
      [userId, workId],
    );
    expect(retainedRating.rows).toEqual([{ score: 5 }]);

    await pool.query(
      "INSERT INTO bookmarks (user_id, work_id, saved_at) VALUES ($1, $2, '2026-11-03T10:00:00Z')",
      [userId, workId],
    );
    await pool.query(
      "DELETE FROM work_ratings WHERE user_id = $1 AND work_id = $2",
      [userId, workId],
    );
    const retainedBookmark = await pool.query<{ saved_at: Date }>(
      "SELECT saved_at FROM bookmarks WHERE user_id = $1 AND work_id = $2",
      [userId, workId],
    );
    expect(retainedBookmark.rows).toHaveLength(1);
    expect(retainedBookmark.rows[0]?.saved_at).toBeInstanceOf(Date);
  });

  it("grants a re-saved work a new saved date instead of restoring the old one", async () => {
    const userId = await insertUser();
    const workId = await insertWork();
    await pool.query(
      "INSERT INTO bookmarks (user_id, work_id, saved_at) VALUES ($1, $2, '2026-11-02T10:00:00Z')",
      [userId, workId],
    );
    await pool.query(
      "DELETE FROM bookmarks WHERE user_id = $1 AND work_id = $2",
      [userId, workId],
    );
    await pool.query(
      "INSERT INTO bookmarks (user_id, work_id, saved_at) VALUES ($1, $2, '2026-11-03T10:00:00Z')",
      [userId, workId],
    );
    const rows = await pool.query<{ saved_at: Date }>(
      "SELECT saved_at FROM bookmarks WHERE user_id = $1 AND work_id = $2",
      [userId, workId],
    );
    expect(rows.rows).toHaveLength(1);
    expect(rows.rows[0]?.saved_at.toISOString()).toBe(
      "2026-11-03T10:00:00.000Z",
    );
  });

  it("refuses to delete an owner or work that still owns personal rows", async () => {
    const userId = await insertUser();
    const workId = await insertWork();
    await pool.query(
      "INSERT INTO bookmarks (user_id, work_id) VALUES ($1, $2)",
      [userId, workId],
    );
    // ON DELETE RESTRICT reports SQLSTATE 23001, distinct from the 23503 no-action case.
    await expect(
      pool.query("DELETE FROM users WHERE id = $1", [userId]),
    ).rejects.toMatchObject({ code: "23001" });
    await expect(
      pool.query("DELETE FROM works WHERE id = $1", [workId]),
    ).rejects.toMatchObject({ code: "23001" });

    const preserved = await pool.query<{ count: number }>(
      "SELECT count(*)::int AS count FROM bookmarks WHERE user_id = $1 AND work_id = $2",
      [userId, workId],
    );
    expect(preserved.rows[0]?.count).toBe(1);

    await pool.query(
      "DELETE FROM bookmarks WHERE user_id = $1 AND work_id = $2",
      [userId, workId],
    );
    await expect(
      pool.query("DELETE FROM works WHERE id = $1", [workId]),
    ).resolves.toBeDefined();
  });

  it("starts with empty personal tables and preserves existing content rows", async () => {
    const workId = await insertWork();
    const existing = await pool.query<{ title: string; slug: string }>(
      "SELECT title, slug FROM works WHERE id = $1",
      [workId],
    );
    expect(existing.rows).toHaveLength(1);

    const bookmarks = await pool.query<{ count: number }>(
      "SELECT count(*)::int AS count FROM bookmarks",
    );
    const ratings = await pool.query<{ count: number }>(
      "SELECT count(*)::int AS count FROM work_ratings",
    );
    expect(bookmarks.rows[0]?.count).toBe(0);
    expect(ratings.rows[0]?.count).toBe(0);
  });
});
