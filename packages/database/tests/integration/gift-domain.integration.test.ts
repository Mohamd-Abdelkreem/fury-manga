import { randomUUID } from "node:crypto";

import { Pool, type PoolClient } from "pg";
import { afterAll, afterEach, expect, it } from "vitest";

const connectionString = process.env["DATABASE_URL"];
if (connectionString === undefined)
  throw new Error("Testcontainers DATABASE_URL is required.");
const pool = new Pool({ connectionString });
const actorIds: string[] = [];
const designIds: string[] = [];

const createAccount = async (role: "ADMIN" | "USER") => {
  const id = randomUUID();
  actorIds.push(id);
  await pool.query(
    `INSERT INTO users (id,email,password_hash,full_name,role,status,email_verified_at,updated_at)
    VALUES ($1,$2,'test-only','Gift domain',$3,'ACTIVE',now(),now())`,
    [id, `gift-${id}@example.test`, role],
  );
  return id;
};

const createAsset = async (
  actorId: string,
  kind: "avatar_frame" | "comment_decoration",
) => {
  const id = randomUUID();
  await pool.query(
    `INSERT INTO media_assets (id,media_class,scope,uploaded_by_user_id,relative_key,
       content_type,byte_length,width,height,sha256,status,available_at)
    VALUES ($1,$2,'admin',$3,$4,'image/png',100,600,600,$5,'available',now())`,
    [id, kind, actorId, `${id}.bin`, "a".repeat(64)],
  );
  return id;
};

const insertDesign = async (
  connection: Pool | PoolClient,
  kind: "avatar_frame" | "comment_decoration",
  assetId: string,
  starterKey: string,
) => {
  const id = randomUUID();
  designIds.push(id);
  await connection.query(
    `INSERT INTO gift_designs (id,slug,starter_key,name,description,type,media_asset_id,updated_at)
    VALUES ($1,$1::uuid::text,$2,'Gift name','Gift description',$3,$4,now())`,
    [id, starterKey, kind, assetId],
  );
  return id;
};

afterEach(async () => {
  await pool.query("DELETE FROM gift_grants WHERE gift_id = ANY($1::uuid[])", [
    designIds,
  ]);
  await pool.query("DELETE FROM gift_designs WHERE id = ANY($1::uuid[])", [
    designIds.splice(0),
  ]);
  await pool.query(
    "DELETE FROM media_assets WHERE uploaded_by_user_id = ANY($1::uuid[])",
    [actorIds],
  );
  await pool.query("DELETE FROM users WHERE id = ANY($1::uuid[])", [
    actorIds.splice(0),
  ]);
});

afterAll(async () => pool.end());

it("persists both media-backed kinds and rolls back a design transaction on a duplicate starter key", async () => {
  const actorId = await createAccount("ADMIN");
  const frame = await createAsset(actorId, "avatar_frame");
  const decoration = await createAsset(actorId, "comment_decoration");
  const frameId = await insertDesign(pool, "avatar_frame", frame, "test-frame");
  const decorationId = await insertDesign(
    pool,
    "comment_decoration",
    decoration,
    "test-decoration",
  );

  await expect(
    insertDesign(pool, "avatar_frame", randomUUID(), "missing-media"),
  ).rejects.toMatchObject({
    code: "23503",
    constraint: "gift_designs_media_asset_id_fkey",
  });

  const client = await pool.connect();
  let rollbackId: string;
  try {
    await client.query("BEGIN");
    rollbackId = await insertDesign(
      client,
      "avatar_frame",
      frame,
      "rolled-back-frame",
    );
    await expect(
      insertDesign(client, "avatar_frame", frame, "test-frame"),
    ).rejects.toMatchObject({
      code: "23505",
      constraint: "gift_designs_starter_key_key",
    });
  } finally {
    try {
      await client.query("ROLLBACK");
    } finally {
      client.release();
    }
  }
  expect(
    (
      await pool.query("SELECT id FROM gift_designs WHERE id = $1", [
        rollbackId,
      ])
    ).rows,
  ).toEqual([]);

  const { rows } = await pool.query(
    `SELECT id, starter_key, media_asset_id FROM gift_designs
    WHERE id = ANY($1::uuid[]) ORDER BY starter_key`,
    [designIds],
  );
  expect(rows).toEqual([
    {
      id: decorationId,
      starter_key: "test-decoration",
      media_asset_id: decoration,
    },
    { id: frameId, starter_key: "test-frame", media_asset_id: frame },
  ]);
});

it("arbitrates competing active grants and preserves both periods after an intentional revoke and regrant", async () => {
  const adminId = await createAccount("ADMIN");
  const recipientId = await createAccount("USER");
  const assetId = await createAsset(adminId, "avatar_frame");
  const giftId = await insertDesign(
    pool,
    "avatar_frame",
    assetId,
    "historical-frame",
  );
  const issue = (client: Pool | PoolClient, grantId: string) =>
    client.query(
      `INSERT INTO gift_grants (id,gift_id,user_id,granted_by_user_id,reason)
    VALUES ($1,$2,$3,$4,'Integration grant')`,
      [grantId, giftId, recipientId, adminId],
    );
  const first = await pool.connect();
  let second: PoolClient | undefined;
  try {
    second = await pool.connect();
    const firstGrant = randomUUID();
    const secondGrant = randomUUID();
    const attempts = await Promise.allSettled([
      issue(first, firstGrant),
      issue(second, secondGrant),
    ]);
    expect(
      attempts.filter(({ status }) => status === "fulfilled"),
    ).toHaveLength(1);
    expect(attempts.find(({ status }) => status === "rejected")).toMatchObject({
      reason: { code: "23505", constraint: "gift_grants_active_user_gift_key" },
    });

    const readHistory = async () =>
      (
        await pool.query<{
          id: string;
          user_id: string;
          granted_by_user_id: string;
          granted_at: Date;
          revoked_at: Date | null;
          revoked_by_user_id: string | null;
        }>(
          `SELECT id,user_id,granted_by_user_id,granted_at,revoked_at,revoked_by_user_id
      FROM gift_grants WHERE gift_id=$1 ORDER BY granted_at,id`,
          [giftId],
        )
      ).rows;
    const [activeGrant] = await readHistory();
    expect(activeGrant).toBeDefined();
    if (activeGrant === undefined)
      throw new Error("The winning grant was not persisted.");
    expect([firstGrant, secondGrant]).toContain(activeGrant.id);
    expect(activeGrant).toMatchObject({
      user_id: recipientId,
      granted_by_user_id: adminId,
      revoked_at: null,
    });
    await first.query(
      "UPDATE gift_grants SET revoked_at=now(),revoked_by_user_id=$2 WHERE id=$1",
      [activeGrant.id, adminId],
    );
    const regrantId = randomUUID();
    await issue(second, regrantId);

    const [revoked, regranted, ...extra] = await readHistory();
    expect(extra).toEqual([]);
    expect(revoked).toMatchObject({
      id: activeGrant.id,
      granted_at: activeGrant.granted_at,
      revoked_by_user_id: adminId,
    });
    expect(revoked?.revoked_at).toBeInstanceOf(Date);
    expect(regranted).toMatchObject({
      id: regrantId,
      user_id: recipientId,
      granted_by_user_id: adminId,
      revoked_at: null,
      revoked_by_user_id: null,
    });
    expect(regranted?.granted_at).toBeInstanceOf(Date);
  } finally {
    second?.release();
    first.release();
  }
});
