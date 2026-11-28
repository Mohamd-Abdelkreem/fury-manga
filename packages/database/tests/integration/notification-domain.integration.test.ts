import { randomUUID } from "node:crypto";

import { Pool } from "pg";
import { afterAll, expect, it } from "vitest";

const connectionString = process.env["DATABASE_URL"];
if (connectionString === undefined)
  throw new Error("Testcontainers DATABASE_URL is required.");
const pool = new Pool({ connectionString });

afterAll(async () => pool.end());

it("deduplicates by recipient, source and event while preserving a bounded recent and unread ordering", async () => {
  const recipient = randomUUID();
  const secondRecipient = randomUUID();
  const event = randomUUID();
  const laterEvent = randomUUID();
  const destination = randomUUID();

  try {
    for (const id of [recipient, secondRecipient]) {
      await pool.query(
        `INSERT INTO users (id,email,password_hash,full_name,updated_at)
        VALUES ($1,$2,'test-only','Notice recipient',now())`,
        [id, `notice-${id}@example.test`],
      );
    }
    const insert = async (
      user: string,
      source: "gift_grant" | "chapter_publication",
      eventId: string,
      createdAt: string,
    ) => {
      const id = randomUUID();
      await pool.query(
        `INSERT INTO notifications (id,recipient_user_id,source_type,event_id,destination_id,title,message,created_at)
        VALUES ($1,$2,$3,$4,$5,'Notice title','Notice message',$6)`,
        [id, user, source, eventId, destination, createdAt],
      );
      return id;
    };
    const oldTime = "2026-11-01T08:00:00Z";
    const recentTime = "2026-11-02T08:00:00Z";
    const first = await insert(recipient, "gift_grant", event, oldTime);
    const later = await insert(recipient, "gift_grant", laterEvent, recentTime);
    const sameEventDifferentSource = await insert(
      recipient,
      "chapter_publication",
      event,
      oldTime,
    );
    const independent = await insert(
      secondRecipient,
      "gift_grant",
      event,
      oldTime,
    );
    await expect(
      insert(recipient, "gift_grant", event, recentTime),
    ).rejects.toMatchObject({
      code: "23505",
      constraint: "notifications_recipient_source_event_key",
    });

    const indexes = await pool.query<{ indexname: string; indexdef: string }>(`
      SELECT indexname, indexdef FROM pg_indexes WHERE schemaname = 'public' AND
        indexname IN ('notifications_recipient_recent_idx', 'notifications_recipient_unread_idx')
      ORDER BY indexname
    `);
    expect(indexes.rows).toHaveLength(2);
    expect(indexes.rows[0]?.indexdef).toContain(
      "(recipient_user_id, created_at DESC, id DESC)",
    );
    expect(indexes.rows[1]?.indexdef).toContain(
      "(recipient_user_id, created_at DESC, id DESC) WHERE (read_at IS NULL)",
    );

    const recent = await pool.query(
      `SELECT id,created_at,read_at FROM notifications WHERE recipient_user_id=$1
       ORDER BY created_at DESC,id DESC LIMIT 1`,
      [recipient],
    );
    expect(recent.rows).toEqual([
      { id: later, created_at: new Date(recentTime), read_at: null },
    ]);

    await expect(
      pool.query("UPDATE notifications SET read_at=$2 WHERE id=$1", [
        later,
        oldTime,
      ]),
    ).rejects.toMatchObject({
      code: "23514",
      constraint: "ck_notifications_read_order",
    });
    const readAt = new Date("2026-11-03T08:00:00Z");
    await pool.query("UPDATE notifications SET read_at=$2 WHERE id=$1", [
      later,
      readAt,
    ]);
    expect(
      (
        await pool.query(
          "SELECT created_at,read_at FROM notifications WHERE id=$1",
          [later],
        )
      ).rows,
    ).toEqual([{ created_at: new Date(recentTime), read_at: readAt }]);
    const unread = await pool.query<{ id: string }>(
      `SELECT id FROM notifications WHERE recipient_user_id=$1 AND read_at IS NULL
       ORDER BY created_at DESC,id DESC LIMIT 3`,
      [recipient],
    );
    expect(unread.rows.map(({ id }) => id)).toEqual(
      [first, sameEventDifferentSource].sort().reverse(),
    );
    expect(
      (
        await pool.query(
          "SELECT id,read_at FROM notifications WHERE recipient_user_id=$1",
          [secondRecipient],
        )
      ).rows,
    ).toEqual([{ id: independent, read_at: null }]);
  } finally {
    await pool.query("DELETE FROM users WHERE id = ANY($1::uuid[])", [
      [recipient, secondRecipient],
    ]);
  }
});
