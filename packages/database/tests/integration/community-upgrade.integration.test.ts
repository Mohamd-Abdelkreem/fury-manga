import { execFile } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import {
  cp,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";

import { Client } from "pg";
import { expect, it } from "vitest";

const execute = promisify(execFile);
const predecessor = "20261115000000_reader_locator_checks";
const communityMigration = "20261125000000_community_moderation";
const sourcePrisma = resolve(process.cwd(), "prisma");
const migrationSql = join(
  sourcePrisma,
  "migrations",
  communityMigration,
  "migration.sql",
);
const communityTables = [
  "community_command_receipts",
  "community_comment_likes",
  "community_comment_reports",
  "community_comments",
  "community_moderation_events",
] as const;

const runPrisma = async (
  args: string[],
  configPath: string,
  databaseUrl: string,
) => {
  const pnpm = process.env["npm_execpath"];
  if (pnpm === undefined)
    throw new Error("Missing integration pnpm executable.");
  const { stdout } = await execute(
    process.execPath,
    [pnpm, "exec", "prisma", ...args, "--config", configPath],
    { env: { ...process.env, DATABASE_URL: databaseUrl }, timeout: 180_000 },
  );
  return stdout;
};

const stagePredecessorFiles = async (temporaryRoot: string) => {
  const migrations = join(temporaryRoot, "migrations");
  const originalMigrations = join(sourcePrisma, "migrations");
  await mkdir(migrations);
  const names = (await readdir(originalMigrations, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory() && entry.name <= predecessor)
    .map((entry) => entry.name)
    .sort();
  expect(names.at(-1)).toBe(predecessor);
  for (const name of names) {
    await cp(join(originalMigrations, name), join(migrations, name), {
      recursive: true,
    });
  }
  await cp(
    join(originalMigrations, "migration_lock.toml"),
    join(migrations, "migration_lock.toml"),
  );
  await cp(
    join(sourcePrisma, "schema.prisma"),
    join(temporaryRoot, "schema.prisma"),
  );
  const configPath = join(temporaryRoot, "prisma.config.ts");
  await writeFile(
    configPath,
    `import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "schema.prisma",
  migrations: { path: "migrations" },
  datasource: { url: env("DATABASE_URL") },
});
`,
  );
  return configPath;
};

const seedCatalog = async (client: Client, userId: string) => {
  const workId = randomUUID();
  const chapterId = randomUUID();
  const categoryId = randomUUID();
  const assetId = randomUUID();
  await client.query(
    `INSERT INTO users (id,email,password_hash,full_name,status,email_verified_at,updated_at)
    VALUES ($1,'upgrade@example.test','hash','Upgrade Reader','ACTIVE',now(),now())`,
    [userId],
  );
  await client.query(
    `INSERT INTO categories (id,display_name,slug,updated_at)
    VALUES ($1,'Upgrade Category','upgrade-category',now())`,
    [categoryId],
  );
  await client.query(
    `INSERT INTO works (id,title,slug,type,story_status,synopsis,author,updated_at)
    VALUES ($1,'Upgrade Novel','upgrade-novel','novel','ongoing',
      'Catalogue synopsis preserved at upgrade.','Author',now())`,
    [workId],
  );
  await client.query(
    "INSERT INTO work_categories (work_id,category_id) VALUES ($1,$2)",
    [workId, categoryId],
  );
  await client.query(
    `INSERT INTO media_assets (id,media_class,scope,uploaded_by_user_id,relative_key,
    content_type,byte_length,width,height,sha256,status,available_at)
    VALUES ($1,'work_cover','admin',$2,'upgrade/cover.webp','image/webp',100,10,10,$3,'available',now())`,
    [assetId, userId, "c".repeat(64)],
  );
  await client.query(
    `INSERT INTO media_references (id,asset_id,work_id,slot,updated_at)
    VALUES ($1,$2,$3,'work_cover',now())`,
    [randomUUID(), assetId, workId],
  );
  const textContent = {
    version: 1,
    blocks: [
      { type: "paragraph", content: [{ text: "Upgrade chapter text" }] },
    ],
  };
  await client.query(
    `INSERT INTO chapters (id,work_id,number,title,content_type,text_content,updated_at)
    VALUES ($1,$2,1,'Upgrade Chapter','text',$3::jsonb,now())`,
    [chapterId, workId, JSON.stringify(textContent)],
  );

  const workPublication = randomUUID();
  const chapterPublication = randomUUID();
  const timestamp = "2026-11-20T00:00:00Z";
  await client.query(
    "INSERT INTO publication_events (id,work_id,occurred_at) VALUES ($1,$2,$3)",
    [workPublication, workId, timestamp],
  );
  await client.query(
    `UPDATE works SET publication_status='published',published_at=$3,
    current_publication_event_id=$2 WHERE id=$1`,
    [workId, workPublication, timestamp],
  );
  await client.query(
    "INSERT INTO publication_events (id,chapter_id,occurred_at) VALUES ($1,$2,$3)",
    [chapterPublication, chapterId, timestamp],
  );
  await client.query(
    `UPDATE chapters SET publication_status='published',published_at=$3,
    current_publication_event_id=$2 WHERE id=$1`,
    [chapterId, chapterPublication, timestamp],
  );
  return { workId, chapterId };
};

const seedReader = async (
  client: Client,
  identity: { userId: string; workId: string; chapterId: string },
) => {
  const { userId, workId, chapterId } = identity;
  await client.query("INSERT INTO bookmarks (user_id,work_id) VALUES ($1,$2)", [
    userId,
    workId,
  ]);
  await client.query(
    "INSERT INTO work_ratings (user_id,work_id,score,updated_at) VALUES ($1,$2,4,now())",
    [userId, workId],
  );
  await client.query(
    "INSERT INTO chapter_opens (user_id,chapter_id,visit_id) VALUES ($1,$2,$3)",
    [userId, chapterId, randomUUID()],
  );
  const digest = "a".repeat(64);
  const locator = {
    kind: "text",
    documentDigest: digest,
    blockIndex: 0,
    blockDigest: digest,
    offset: 0.25,
  };
  await client.query(
    `INSERT INTO reading_progress (user_id,chapter_id,version,locator,percentage,updated_at,last_command_id,last_command_hash)
    VALUES ($1,$2,1,$3::jsonb,25,now(),$4,$5)`,
    [userId, chapterId, JSON.stringify(locator), randomUUID(), digest],
  );
};

const snapshotPredecessor = async (client: Client) => {
  const tables = [
    "users",
    "categories",
    "works",
    "work_categories",
    "chapters",
    "publication_events",
    "media_assets",
    "media_references",
    "bookmarks",
    "work_ratings",
    "reading_progress",
    "chapter_opens",
  ];
  const snapshot = new Map<string, unknown>();
  for (const table of tables) {
    const { rows } = await client.query<{ document: unknown }>(
      `SELECT to_jsonb(row_value) AS document FROM "${table}" AS row_value ORDER BY to_jsonb(row_value)::text`,
    );
    expect(rows.length).toBe(table === "publication_events" ? 2 : 1);
    snapshot.set(table, rows);
  }
  return snapshot;
};

const appliedMigrations = async (client: Client) =>
  (
    await client.query<{ migration_name: string; checksum: string }>(
      "SELECT migration_name, checksum FROM _prisma_migrations WHERE finished_at IS NOT NULL ORDER BY migration_name",
    )
  ).rows;

const listCommunityTables = async (client: Client) =>
  (
    await client.query<{ tablename: string }>(
      "SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename = ANY($1) ORDER BY tablename",
      [[...communityTables]],
    )
  ).rows.map(({ tablename }) => tablename);

it("retains populated predecessor rows through a failed P08 deployment, recovery and additive upgrade", async () => {
  const containerUrl = process.env["DATABASE_URL"];
  if (containerUrl === undefined)
    throw new Error("Missing integration database URL.");
  const cacheRoot = resolve(process.cwd(), "node_modules", ".cache");
  await mkdir(cacheRoot, { recursive: true });
  const temporaryRoot = await mkdtemp(join(cacheRoot, "community-upgrade-"));
  const databaseName = "community_upgrade_" + randomUUID().replaceAll("-", "");
  const admin = new Client({ connectionString: containerUrl });
  const stagedUrl = new URL(containerUrl);
  stagedUrl.pathname = "/" + databaseName;
  const connectionString = stagedUrl.toString();
  const staged = new Client({ connectionString });
  let databaseCreated = false;

  try {
    await admin.connect();
    await admin.query(`CREATE DATABASE "${databaseName}"`);
    databaseCreated = true;
    const config = await stagePredecessorFiles(temporaryRoot);
    await runPrisma(["migrate", "deploy"], config, connectionString);
    await staged.connect();
    const userId = randomUUID();
    const target = await seedCatalog(staged, userId);
    await seedReader(staged, { userId, ...target });
    const originalRows = await snapshotPredecessor(staged);
    const originalLedger = await appliedMigrations(staged);
    expect(originalLedger.at(-1)?.migration_name).toBe(predecessor);
    expect(await listCommunityTables(staged)).toEqual([]);

    const sql = await readFile(migrationSql, "utf8");
    const stagedMigrationDir = join(
      temporaryRoot,
      "migrations",
      communityMigration,
    );
    await mkdir(stagedMigrationDir);
    const stagedSql = join(stagedMigrationDir, "migration.sql");
    // Fail after the first new table, leaving actual P08 DDL to roll back.
    const failingSql = sql.replace(
      '-- CreateTable\nCREATE TABLE "community_comment_likes"',
      `DO $$ BEGIN RAISE EXCEPTION 'deliberate P08 migration failure'; END $$;
-- CreateTable
CREATE TABLE "community_comment_likes"`,
    );
    expect(failingSql).not.toBe(sql);
    await writeFile(stagedSql, failingSql);
    await expect(
      runPrisma(["migrate", "deploy"], config, connectionString),
    ).rejects.toThrow(/deliberate P08 migration failure/u);
    expect(await listCommunityTables(staged)).toEqual([]);
    expect(await snapshotPredecessor(staged)).toEqual(originalRows);
    expect(await appliedMigrations(staged)).toEqual(originalLedger);

    await runPrisma(
      ["migrate", "resolve", "--rolled-back", communityMigration],
      config,
      connectionString,
    );
    await writeFile(stagedSql, sql);
    await runPrisma(["migrate", "deploy"], config, connectionString);
    expect(await listCommunityTables(staged)).toEqual([...communityTables]);
    for (const table of communityTables) {
      expect(
        (await staged.query(`SELECT count(*)::int AS count FROM "${table}"`))
          .rows,
      ).toEqual([{ count: 0 }]);
    }
    expect(await snapshotPredecessor(staged)).toEqual(originalRows);
    expect(await appliedMigrations(staged)).toEqual([
      ...originalLedger,
      {
        migration_name: communityMigration,
        checksum: createHash("sha256").update(sql).digest("hex"),
      },
    ]);
    const attempts = await staged.query(
      `SELECT count(*) FILTER (WHERE rolled_back_at IS NOT NULL)::int AS rolled_back,
      count(*) FILTER (WHERE finished_at IS NOT NULL)::int AS finished
      FROM _prisma_migrations WHERE migration_name=$1`,
      [communityMigration],
    );
    expect(attempts.rows).toEqual([{ rolled_back: 1, finished: 1 }]);

    const commentId = randomUUID();
    await staged.query(
      `INSERT INTO community_comments (id,author_id,chapter_id,body,updated_at)
      VALUES ($1,$2,$3,'Retained target',now())`,
      [commentId, userId, target.chapterId],
    );
    expect(
      (
        await staged.query(
          "UPDATE work_ratings SET score=5 WHERE user_id=$1 RETURNING score",
          [userId],
        )
      ).rows,
    ).toEqual([{ score: 5 }]);
    expect(
      (
        await staged.query("SELECT body FROM community_comments WHERE id=$1", [
          commentId,
        ])
      ).rows,
    ).toEqual([{ body: "Retained target" }]);
    expect(
      await runPrisma(["migrate", "deploy"], config, connectionString),
    ).toMatch(/No pending migrations|already in sync/iu);
  } finally {
    try {
      await staged.end();
      if (databaseCreated) await admin.query(`DROP DATABASE "${databaseName}"`);
    } finally {
      await admin.end();
      await rm(temporaryRoot, { recursive: true, force: true });
    }
  }
}, 240_000);
