import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import {
  cp,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { join, resolve, sep } from "node:path";
import { promisify } from "node:util";

import { Client, Pool } from "pg";
import { describe, expect, it } from "vitest";

const execFileAsync = promisify(execFile);
const protectedReadersMigration = "20261104000000_protected_readers_progress";

const databaseUrl = (): string => {
  const value = process.env["DATABASE_URL"];
  if (value === undefined || value.length === 0) {
    throw new Error("The Testcontainers DATABASE_URL was not provided.");
  }
  return value;
};

const prismaExec = async (
  args: string[],
  connectionString: string,
  configPath: string,
): Promise<string> => {
  const pnpmScript = process.env["npm_execpath"];
  if (pnpmScript === undefined) throw new Error("npm_execpath is required.");
  const execution = await execFileAsync(
    process.execPath,
    [pnpmScript, "exec", "prisma", ...args, "--config", configPath],
    {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: connectionString },
      timeout: 180_000,
      windowsHide: true,
    },
  );
  return execution.stdout + execution.stderr;
};

const deployFrom = async (
  connectionString: string,
  configPath: string,
): Promise<string> =>
  prismaExec(["migrate", "deploy"], connectionString, configPath);

const resolveRolledBackFrom = async (
  connectionString: string,
  configPath: string,
  migration: string,
): Promise<string> =>
  prismaExec(
    ["migrate", "resolve", "--rolled-back", migration],
    connectionString,
    configPath,
  );

type StagedDatabase = Readonly<{
  adminPool: Pool;
  stagedClient: Client;
  stagedUrl: string;
  temporaryRoot: string;
  temporaryMigrations: string;
  configPath: string;
}>;

/**
 * Stages a database immediately before the selected migration so the
 * protected reader migration can be applied onto populated existing data.
 */
const stageDatabaseBeforeMigration = async (
  label: string,
  beforeMigration: string,
): Promise<StagedDatabase> => {
  const sourcePrisma = resolve(process.cwd(), "prisma");
  const cacheRoot = resolve(process.cwd(), "node_modules", ".cache");
  await mkdir(cacheRoot, { recursive: true });
  const temporaryRoot = await mkdtemp(join(cacheRoot, `${label}-`));
  const temporaryMigrations = join(temporaryRoot, "migrations");
  const databaseName = `${label}_${String(process.pid)}_${String(Date.now())}`;
  const adminPool = new Pool({ connectionString: databaseUrl() });
  const stagedUrl = new URL(databaseUrl());
  stagedUrl.pathname = "/" + databaseName;
  let stagedClient: Client | undefined;

  if (!temporaryRoot.startsWith(cacheRoot + sep)) {
    throw new Error("Temporary migration path escaped the package cache.");
  }

  try {
    await adminPool.query(`CREATE DATABASE "${databaseName}"`);
    await mkdir(temporaryMigrations, { recursive: true });
    const availableMigrations = (
      await readdir(join(sourcePrisma, "migrations"), { withFileTypes: true })
    )
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .filter((name) => name < beforeMigration);
    for (const migration of availableMigrations) {
      await cp(
        join(sourcePrisma, "migrations", migration),
        join(temporaryMigrations, migration),
        { recursive: true },
      );
    }
    await writeFile(
      join(temporaryRoot, "prisma.config.ts"),
      `import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "schema.prisma",
  migrations: { path: "migrations" },
  datasource: { url: env("DATABASE_URL") },
});
`,
    );
    await writeFile(
      join(temporaryRoot, "schema.prisma"),
      await readFile(join(sourcePrisma, "schema.prisma"), "utf8"),
    );

    await deployFrom(
      stagedUrl.toString(),
      join(temporaryRoot, "prisma.config.ts"),
    );
    stagedClient = new Client({ connectionString: stagedUrl.toString() });
    await stagedClient.connect();
    return {
      adminPool,
      stagedClient,
      stagedUrl: stagedUrl.toString(),
      temporaryRoot,
      temporaryMigrations,
      configPath: join(temporaryRoot, "prisma.config.ts"),
    };
  } catch (error) {
    await stagedClient?.end();
    await adminPool.query(`DROP DATABASE IF EXISTS "${databaseName}"`);
    await adminPool.end();
    await rm(temporaryRoot, { recursive: true, force: true });
    throw error;
  }
};

const dropStagedDatabase = async (
  staged: StagedDatabase,
  databaseName: string,
): Promise<void> => {
  await staged.stagedClient.end();
  await staged.adminPool.query(`DROP DATABASE IF EXISTS "${databaseName}"`);
  await staged.adminPool.end();
  await rm(staged.temporaryRoot, { recursive: true, force: true });
};

const seedPopulatedPreP07Content = async (
  stagedClient: Client,
): Promise<Readonly<{ userId: string; workId: string; chapterId: string }>> => {
  const userId = randomUUID();
  const workId = randomUUID();
  const chapterId = randomUUID();
  const assetId = randomUUID();
  const referenceId = randomUUID();
  const publicationEventId = randomUUID();
  const categoryId = randomUUID();

  await stagedClient.query(
    `INSERT INTO users (id, email, password_hash, full_name, status, email_verified_at, updated_at)
     VALUES ($1, $2, 'hash', 'Pre P07 Reader', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
    [userId, `pre-p07-${userId}@example.test`],
  );
  await stagedClient.query(
    `INSERT INTO works (id, title, slug, type, story_status, synopsis, author, updated_at)
     VALUES ($1, 'Pre P07 Work', $2, 'manga', 'ongoing',
       'A complete synopsis that satisfies the published readiness guard.',
       'Pre P07 Author', CURRENT_TIMESTAMP)`,
    [workId, `pre-p07-${workId}`],
  );
  await stagedClient.query(
    `INSERT INTO categories (id, display_name, slug, enabled, updated_at)
     VALUES ($1, 'Pre P07 Category', $2, TRUE, CURRENT_TIMESTAMP)`,
    [categoryId, `pre-p07-${categoryId}`],
  );
  await stagedClient.query(
    "INSERT INTO work_categories (work_id, category_id) VALUES ($1, $2)",
    [workId, categoryId],
  );
  await stagedClient.query(
    `INSERT INTO media_assets (id, media_class, scope, uploaded_by_user_id, relative_key,
        content_type, byte_length, width, height, sha256, status, available_at)
     VALUES ($1, 'work_cover', 'admin', $2, $3, 'image/webp', 100, 10, 10, $4,
       'available', CURRENT_TIMESTAMP)`,
    [assetId, userId, `pre-p07-${assetId}`, "c".repeat(64)],
  );
  await stagedClient.query(
    `INSERT INTO media_references (id, asset_id, work_id, slot, updated_at)
     VALUES ($1, $2, $3, 'work_cover', CURRENT_TIMESTAMP)`,
    [referenceId, assetId, workId],
  );
  await stagedClient.query(
    `INSERT INTO chapters (id, work_id, number, title, content_type, updated_at)
     VALUES ($1, $2, 1, 'Pre P07 Chapter', 'illustrated', CURRENT_TIMESTAMP)`,
    [chapterId, workId],
  );
  await stagedClient.query(
    "INSERT INTO publication_events (id, work_id, occurred_at) VALUES ($1, $2, '2026-10-01T00:00:00Z')",
    [publicationEventId, workId],
  );
  await stagedClient.query(
    `UPDATE works SET publication_status = 'published', published_at = '2026-10-01T00:00:00Z',
       current_publication_event_id = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
    [workId, publicationEventId],
  );

  return { userId, workId, chapterId };
};

const snapshotExistingState = async (
  stagedClient: Client,
): Promise<
  Readonly<{
    user: unknown;
    work: unknown;
    chapter: unknown;
    asset: unknown;
    reference: unknown;
    publicationEvent: unknown;
    category: unknown;
    workCategory: unknown;
    checksums: { migration_name: string; checksum: string }[];
  }>
> => {
  const user = await stagedClient.query(
    "SELECT id, email, full_name, status FROM users ORDER BY id",
  );
  const work = await stagedClient.query(
    `SELECT id, title, slug, type, story_status, publication_status, published_at,
       current_publication_event_id FROM works ORDER BY id`,
  );
  const chapter = await stagedClient.query(
    "SELECT id, work_id, number, title, content_type FROM chapters ORDER BY id",
  );
  const asset = await stagedClient.query(
    `SELECT id, media_class, scope, relative_key, byte_length, sha256, status
       FROM media_assets ORDER BY id`,
  );
  const reference = await stagedClient.query(
    "SELECT id, asset_id, work_id, slot, retired_at FROM media_references ORDER BY id",
  );
  const publicationEvent = await stagedClient.query(
    "SELECT id, work_id, occurred_at FROM publication_events ORDER BY id",
  );
  const category = await stagedClient.query(
    "SELECT id, display_name, slug, enabled FROM categories ORDER BY id",
  );
  const workCategory = await stagedClient.query(
    "SELECT work_id, category_id FROM work_categories ORDER BY category_id",
  );
  const checksums = await stagedClient.query<{
    migration_name: string;
    checksum: string;
  }>(
    `SELECT migration_name, checksum FROM _prisma_migrations
      WHERE finished_at IS NOT NULL ORDER BY migration_name`,
  );
  return {
    user: user.rows,
    work: work.rows,
    chapter: chapter.rows,
    asset: asset.rows,
    reference: reference.rows,
    publicationEvent: publicationEvent.rows,
    category: category.rows,
    workCategory: workCategory.rows,
    checksums: checksums.rows,
  };
};

const readReaderTableCounts = async (
  stagedClient: Client,
): Promise<Readonly<{ readingProgress: number; chapterOpens: number }>> => {
  const progress = await stagedClient.query<{ count: number }>(
    "SELECT count(*)::int AS count FROM reading_progress",
  );
  const opens = await stagedClient.query<{ count: number }>(
    "SELECT count(*)::int AS count FROM chapter_opens",
  );
  return {
    readingProgress: progress.rows[0]?.count ?? -1,
    chapterOpens: opens.rows[0]?.count ?? -1,
  };
};

const pool = new Pool({ connectionString: databaseUrl() });
const fixtureUserIds: string[] = [];

/**
 * The protected reader tables are children of users and chapters, so every parent
 * truncation must name both new children in the same statement.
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
     VALUES ($1, $2, 'hash', 'Protected Reader', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
    [userId, `reader-${userId}@example.test`],
  );
  return userId;
};

const insertWork = async (): Promise<string> => {
  const result = await pool.query<{ id: string }>(
    `INSERT INTO works (title, slug, type, story_status, updated_at)
     VALUES ('Reader Work', $1, 'manga', 'ongoing', CURRENT_TIMESTAMP) RETURNING id`,
    [`reader-${randomUUID()}`],
  );
  const workId = result.rows[0]?.id;
  if (workId === undefined) throw new Error("Inserted Work ID is required.");
  return workId;
};

const insertChapter = async (
  workId: string,
  number: number,
): Promise<string> => {
  const result = await pool.query<{ id: string }>(
    `INSERT INTO chapters (work_id, number, title, content_type, updated_at)
     VALUES ($1, $2, $3, 'illustrated', CURRENT_TIMESTAMP) RETURNING id`,
    [workId, number, `Reader Chapter ${String(number)}`],
  );
  const chapterId = result.rows[0]?.id;
  if (chapterId === undefined) {
    throw new Error("Inserted Chapter ID is required.");
  }
  return chapterId;
};

const illustratedLocator = (pageId: string, assetId: string): string =>
  JSON.stringify({
    kind: "illustrated",
    pageId,
    assetId,
    offset: 0.25,
  });

const textLocator = (digest: string, blockDigest: string): string =>
  JSON.stringify({
    kind: "text",
    documentDigest: digest,
    blockIndex: 4,
    blockDigest,
    offset: 0,
  });

const insertProgress = async (
  userId: string,
  chapterId: string,
  overrides: Readonly<Record<string, unknown>> = {},
): Promise<void> => {
  const values: Record<string, unknown> = {
    user_id: userId,
    chapter_id: chapterId,
    version: 1,
    locator: illustratedLocator(randomUUID(), randomUUID()),
    percentage: 42.5,
    completed_at: null,
    updated_at: new Date("2026-11-02T10:00:00.000Z"),
    last_command_id: randomUUID(),
    last_command_hash: "a".repeat(64),
    ...overrides,
  };
  await pool.query(
    `INSERT INTO reading_progress
       (user_id, chapter_id, version, locator, percentage, completed_at, updated_at,
        last_command_id, last_command_hash, accepted_order)
     VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7, $8, $9,
       COALESCE($10::BIGINT, nextval('reading_progress_accepted_order_seq'::regclass)))`,
    [
      values["user_id"],
      values["chapter_id"],
      values["version"],
      values["locator"],
      values["percentage"],
      values["completed_at"],
      values["updated_at"],
      values["last_command_id"],
      values["last_command_hash"],
      values["accepted_order"] ?? null,
    ],
  );
};

const insertOpen = async (
  userId: string,
  chapterId: string,
  visitId: string,
): Promise<void> => {
  await pool.query(
    `INSERT INTO chapter_opens (user_id, chapter_id, visit_id, occurred_at)
     VALUES ($1, $2, $3, '2026-11-02T10:00:00Z')`,
    [userId, chapterId, visitId],
  );
};

describe("P07 protected reader PostgreSQL invariants", () => {
  it("owns the exact named protected reader constraints and indexes", async () => {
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
          AND t.relname IN ('reading_progress', 'chapter_opens')
          AND c.contype <> 'n'
        ORDER BY c.conname`,
    );
    const names = constraints.rows.map(
      ({ conname, contype, table_name }) =>
        `${table_name}:${conname}:${contype}`,
    );
    expect(names).toContain(
      "reading_progress:reading_progress_user_chapter_key:u",
    );
    expect(names).toContain(
      "reading_progress:reading_progress_accepted_order_key:u",
    );
    expect(names).toContain("chapter_opens:chapter_opens_user_visit_key:u");
    expect(names).toContain(
      "reading_progress:ck_reading_progress_percentage:c",
    );
    expect(names).toContain(
      "reading_progress:ck_reading_progress_locator_kind:c",
    );
    expect(names).toContain(
      "reading_progress:ck_reading_progress_locator_shape:c",
    );
    expect(names).toContain(
      "reading_progress:ck_reading_progress_locator_total:c",
    );

    const indexes = await pool.query<{ indexname: string }>(
      `SELECT indexname FROM pg_indexes
        WHERE schemaname = 'public'
          AND indexname IN (
            'reading_progress_user_order_idx',
            'chapter_opens_occurred_chapter_idx'
          )
        ORDER BY indexname`,
    );
    expect(indexes.rows.map(({ indexname }) => indexname)).toEqual([
      "chapter_opens_occurred_chapter_idx",
      "reading_progress_user_order_idx",
    ]);
  });

  it("starts with no fabricated progress or visit row", async () => {
    await truncateOwnedFixtures();
    const counts = await readReaderTableCounts(pool);
    expect(counts.readingProgress).toBe(0);
    expect(counts.chapterOpens).toBe(0);
  });

  it("keeps one current position per user and chapter", async () => {
    await truncateOwnedFixtures();
    const userId = await insertUser();
    const workId = await insertWork();
    const chapterId = await insertChapter(workId, 1);

    await insertProgress(userId, chapterId);
    await expect(insertProgress(userId, chapterId)).rejects.toThrow(
      /reading_progress_user_chapter_key/u,
    );

    const rows = await pool.query<{ count: number }>(
      "SELECT count(*)::int AS count FROM reading_progress WHERE user_id = $1",
      [userId],
    );
    expect(rows.rows[0]?.count).toBe(1);
  });

  it("allocates increasing positive acceptance order from the dedicated sequence", async () => {
    await truncateOwnedFixtures();
    const userId = await insertUser();
    const workId = await insertWork();
    const firstChapterId = await insertChapter(workId, 1);
    const secondChapterId = await insertChapter(workId, 2);

    await insertProgress(userId, firstChapterId);
    await insertProgress(userId, secondChapterId);

    const rows = await pool.query<{ accepted_order: string }>(
      `SELECT accepted_order::text AS accepted_order FROM reading_progress
        WHERE user_id = $1 ORDER BY accepted_order`,
      [userId],
    );
    const orders = rows.rows.map(({ accepted_order }) =>
      Number(accepted_order),
    );
    expect(orders).toHaveLength(2);
    expect(orders[0]).toBeGreaterThan(0);
    expect(orders[1]).toBeGreaterThan(orders[0] ?? 0);
  });

  it("rejects a duplicated acceptance order even when the sequence is bypassed", async () => {
    await truncateOwnedFixtures();
    const userId = await insertUser();
    const workId = await insertWork();
    const chapterId = await insertChapter(workId, 1);
    const otherChapterId = await insertChapter(workId, 2);
    await insertProgress(userId, chapterId);

    const existing = await pool.query<{ accepted_order: string }>(
      "SELECT accepted_order::text AS accepted_order FROM reading_progress LIMIT 1",
    );
    const acceptedOrder = existing.rows[0]?.accepted_order;
    if (acceptedOrder === undefined) {
      throw new Error("The inserted acceptance order is required.");
    }

    await expect(
      insertProgress(userId, otherChapterId, {
        accepted_order: acceptedOrder,
      }),
    ).rejects.toThrow(/reading_progress_accepted_order_key/u);
  });

  it("rejects a negative version and a non-positive acceptance order", async () => {
    await truncateOwnedFixtures();
    const userId = await insertUser();
    const workId = await insertWork();
    const chapterId = await insertChapter(workId, 1);

    await expect(
      insertProgress(userId, chapterId, { version: -1 }),
    ).rejects.toThrow(/ck_reading_progress_version/u);
    await expect(
      insertProgress(userId, chapterId, { accepted_order: 0 }),
    ).rejects.toThrow(/ck_reading_progress_accepted_order/u);
  });

  it("rejects an out-of-range and a non-finite percentage", async () => {
    await truncateOwnedFixtures();
    const userId = await insertUser();
    const workId = await insertWork();
    const chapterId = await insertChapter(workId, 1);

    await expect(
      insertProgress(userId, chapterId, { percentage: -0.1 }),
    ).rejects.toThrow(/ck_reading_progress_percentage/u);
    await expect(
      insertProgress(userId, chapterId, { percentage: 100.1 }),
    ).rejects.toThrow(/ck_reading_progress_percentage/u);
    await expect(
      insertProgress(userId, chapterId, { percentage: "NaN" }),
    ).rejects.toThrow(/ck_reading_progress_percentage/u);
    await expect(
      insertProgress(userId, chapterId, { percentage: "Infinity" }),
    ).rejects.toThrow(/ck_reading_progress_percentage/u);
  });

  it("retains legacy locators and bounds the optional viewport anchor", async () => {
    await truncateOwnedFixtures();
    const userId = await insertUser();
    const workId = await insertWork();
    const legacyChapter = await insertChapter(workId, 1);
    const anchoredChapter = await insertChapter(workId, 2);
    const locator = {
      kind: "illustrated",
      pageId: randomUUID(),
      assetId: randomUUID(),
      offset: 1,
    };

    await insertProgress(userId, legacyChapter);
    for (const anchorOffset of [null, "0.3", -0.01, 1.01]) {
      await expect(
        insertProgress(userId, anchoredChapter, {
          locator: JSON.stringify({ ...locator, anchorOffset }),
        }),
      ).rejects.toThrow(/ck_reading_progress_viewport_anchor/u);
    }
    await insertProgress(userId, anchoredChapter, {
      locator: JSON.stringify({ ...locator, anchorOffset: 0.3 }),
    });
  });

  it("rejects a locator with an unknown kind or an invalid shape", async () => {
    await truncateOwnedFixtures();
    const userId = await insertUser();
    const workId = await insertWork();
    const chapterId = await insertChapter(workId, 1);

    await expect(
      insertProgress(userId, chapterId, {
        locator: JSON.stringify({ kind: "audio", pageId: randomUUID() }),
      }),
    ).rejects.toThrow(/ck_reading_progress_locator_kind/u);
    await expect(
      insertProgress(userId, chapterId, {
        locator: JSON.stringify({ kind: "illustrated", pageId: randomUUID() }),
      }),
    ).rejects.toThrow(/ck_reading_progress_locator_shape/u);
    await expect(
      insertProgress(userId, chapterId, {
        locator: JSON.stringify({
          kind: "illustrated",
          pageId: randomUUID(),
          assetId: randomUUID(),
          offset: 1.5,
        }),
      }),
    ).rejects.toThrow(/ck_reading_progress_locator_shape/u);
    await expect(
      insertProgress(userId, chapterId, {
        locator: textLocator("a".repeat(64), "not-a-digest"),
      }),
    ).rejects.toThrow(/ck_reading_progress_locator_shape/u);
    await expect(
      insertProgress(userId, chapterId, {
        locator: JSON.stringify({
          kind: "text",
          documentDigest: "a".repeat(64),
          blockIndex: 1.5,
          blockDigest: "b".repeat(64),
          offset: 0,
        }),
      }),
    ).rejects.toThrow(/ck_reading_progress_locator_shape/u);
  });

  it.each([
    { kind: "illustrated", assetId: randomUUID(), offset: 0 },
    { kind: "illustrated", pageId: randomUUID(), offset: 0 },
    { kind: "illustrated", pageId: null, assetId: randomUUID(), offset: 0 },
    { kind: "text", blockIndex: 0, blockDigest: "a".repeat(64), offset: 0 },
    { kind: "text", documentDigest: "a".repeat(64), blockIndex: 0, offset: 0 },
    {
      kind: "text",
      documentDigest: null,
      blockIndex: 0,
      blockDigest: "a".repeat(64),
      offset: 0,
    },
  ])("rejects incomplete required locator fields: %j", async (locator) => {
    await truncateOwnedFixtures();
    const userId = await insertUser();
    const workId = await insertWork();
    const chapterId = await insertChapter(workId, 1);
    await expect(
      insertProgress(userId, chapterId, {
        locator: JSON.stringify(locator),
      }),
    ).rejects.toThrow(/ck_reading_progress_locator_(total|shape)/u);
    const rows = await pool.query(
      "SELECT count(*)::int AS count FROM reading_progress",
    );
    expect(rows.rows).toEqual([{ count: 0 }]);
  });

  it("rejects a command hash that is not a SHA-256 hexadecimal digest", async () => {
    await truncateOwnedFixtures();
    const userId = await insertUser();
    const workId = await insertWork();
    const chapterId = await insertChapter(workId, 1);

    await expect(
      insertProgress(userId, chapterId, { last_command_hash: "not-a-digest" }),
    ).rejects.toThrow(/ck_reading_progress_command_hash/u);
  });

  it("binds one visit identity to one chapter and one account", async () => {
    await truncateOwnedFixtures();
    const userId = await insertUser();
    const otherUserId = await insertUser();
    const workId = await insertWork();
    const chapterId = await insertChapter(workId, 1);
    const otherChapterId = await insertChapter(workId, 2);
    const visitId = randomUUID();

    await insertOpen(userId, chapterId, visitId);
    await expect(insertOpen(userId, otherChapterId, visitId)).rejects.toThrow(
      /chapter_opens_user_visit_key/u,
    );
    await expect(insertOpen(userId, chapterId, visitId)).rejects.toThrow(
      /chapter_opens_user_visit_key/u,
    );

    await insertOpen(otherUserId, otherChapterId, visitId);
    const rows = await pool.query<{ count: number }>(
      "SELECT count(*)::int AS count FROM chapter_opens WHERE visit_id = $1",
      [visitId],
    );
    expect(rows.rows[0]?.count).toBe(2);
  });

  it("restricts removing an account or a chapter that still owns reading history", async () => {
    await truncateOwnedFixtures();
    const userId = await insertUser();
    const workId = await insertWork();
    const chapterId = await insertChapter(workId, 1);
    await insertProgress(userId, chapterId);
    await insertOpen(userId, chapterId, randomUUID());

    await expect(
      pool.query("DELETE FROM users WHERE id = $1", [userId]),
    ).rejects.toThrow(
      /reading_progress_user_id_fkey|chapter_opens_user_id_fkey/u,
    );
    await expect(
      pool.query("DELETE FROM chapters WHERE id = $1", [chapterId]),
    ).rejects.toThrow(
      /reading_progress_chapter_id_fkey|chapter_opens_chapter_id_fkey/u,
    );

    const rows = await pool.query<{ count: number }>(
      "SELECT count(*)::int AS count FROM reading_progress WHERE user_id = $1",
      [userId],
    );
    expect(rows.rows[0]?.count).toBe(1);
  });
});

describe("reader locator forward repair", () => {
  it.each(["valid", "incomplete"] as const)(
    "preserves %s existing history and validates without fabricating anchors",
    async (variant) => {
      const repair = "20261115000000_reader_locator_checks";
      const staged = await stageDatabaseBeforeMigration(
        "reader-repair",
        repair,
      );
      try {
        const seeded = await seedPopulatedPreP07Content(staged.stagedClient);
        const locator =
          variant === "valid"
            ? {
                kind: "illustrated",
                pageId: randomUUID(),
                assetId: randomUUID(),
                offset: 0.25,
              }
            : { kind: "illustrated", assetId: randomUUID(), offset: 0.25 };
        await staged.stagedClient.query(
          `INSERT INTO reading_progress
        (user_id, chapter_id, version, locator, percentage, updated_at, last_command_id, last_command_hash)
        VALUES ($1, $2, 1, $3::jsonb, 42.5, CURRENT_TIMESTAMP, $4, $5)`,
          [
            seeded.userId,
            seeded.chapterId,
            JSON.stringify(locator),
            randomUUID(),
            "a".repeat(64),
          ],
        );
        await staged.stagedClient.query(
          `INSERT INTO chapter_opens (user_id, chapter_id, visit_id) VALUES ($1,$2,$3)`,
          [seeded.userId, seeded.chapterId, randomUUID()],
        );
        const before = await staged.stagedClient.query(
          "SELECT * FROM reading_progress",
        );
        const opensBefore = await staged.stagedClient.query(
          "SELECT * FROM chapter_opens",
        );
        const legacyBefore = await snapshotExistingState(staged.stagedClient);
        await cp(
          resolve(process.cwd(), "prisma", "migrations", repair),
          join(staged.temporaryMigrations, repair),
          { recursive: true },
        );
        if (variant === "incomplete") {
          await expect(
            deployFrom(staged.stagedUrl, staged.configPath),
          ).rejects.toThrow();
          const constraint = await staged.stagedClient.query(
            "SELECT 1 FROM pg_constraint WHERE conname='ck_reading_progress_locator_total'",
          );
          expect(constraint.rows).toEqual([]);
        } else {
          await deployFrom(staged.stagedUrl, staged.configPath);
          await deployFrom(staged.stagedUrl, staged.configPath);
          const constraint = await staged.stagedClient.query(
            "SELECT convalidated FROM pg_constraint WHERE conname='ck_reading_progress_locator_total'",
          );
          expect(constraint.rows).toEqual([{ convalidated: true }]);
        }
        expect(
          (await staged.stagedClient.query("SELECT * FROM reading_progress"))
            .rows,
        ).toEqual(before.rows);
        expect(
          (await staged.stagedClient.query("SELECT * FROM chapter_opens")).rows,
        ).toEqual(opensBefore.rows);
        const legacyAfter = await snapshotExistingState(staged.stagedClient);
        expect({
          ...legacyAfter,
          checksums: legacyAfter.checksums.filter(
            (row) => row.migration_name !== repair,
          ),
        }).toEqual(legacyBefore);
      } finally {
        await dropStagedDatabase(
          staged,
          new URL(staged.stagedUrl).pathname.slice(1),
        );
      }
    },
    240_000,
  );
});

describe("P07 protected reader migration", () => {
  it("upgrades a populated pre-P07 database while preserving existing data and migration checksums", async () => {
    const label = "p07-upgrade";
    const staged = await stageDatabaseBeforeMigration(
      label,
      protectedReadersMigration,
    );
    try {
      const seeded = await seedPopulatedPreP07Content(staged.stagedClient);
      const before = await snapshotExistingState(staged.stagedClient);
      expect(before.work).toHaveLength(1);

      await cp(
        join(
          resolve(process.cwd(), "prisma", "migrations"),
          protectedReadersMigration,
        ),
        join(staged.temporaryMigrations, protectedReadersMigration),
        { recursive: true },
      );
      await deployFrom(staged.stagedUrl, staged.configPath);

      const after = await snapshotExistingState(staged.stagedClient);
      expect(after.user).toEqual(before.user);
      expect(after.work).toEqual(before.work);
      expect(after.chapter).toEqual(before.chapter);
      expect(after.asset).toEqual(before.asset);
      expect(after.reference).toEqual(before.reference);
      expect(after.publicationEvent).toEqual(before.publicationEvent);
      expect(after.category).toEqual(before.category);
      expect(after.workCategory).toEqual(before.workCategory);

      const appliedNames = after.checksums.map(
        ({ migration_name }) => migration_name,
      );
      const preservedChecksums = after.checksums.filter(
        ({ migration_name }) => migration_name !== protectedReadersMigration,
      );
      expect(appliedNames).toContain(protectedReadersMigration);
      expect(preservedChecksums).toEqual(before.checksums);

      const counts = await readReaderTableCounts(staged.stagedClient);
      expect(counts.readingProgress).toBe(0);
      expect(counts.chapterOpens).toBe(0);

      const preservedWork = await staged.stagedClient.query<{
        title: string;
        publication_status: string;
      }>("SELECT title, publication_status FROM works WHERE id = $1", [
        seeded.workId,
      ]);
      expect(preservedWork.rows).toEqual([
        { title: "Pre P07 Work", publication_status: "published" },
      ]);
    } finally {
      await dropStagedDatabase(
        staged,
        new URL(staged.stagedUrl).pathname.slice(1),
      );
    }
  }, 240_000);

  it("applies the protected reader migration only once on a repeated deployment", async () => {
    const label = "p07-redeploy";
    const staged = await stageDatabaseBeforeMigration(
      label,
      protectedReadersMigration,
    );
    try {
      await seedPopulatedPreP07Content(staged.stagedClient);
      await cp(
        join(
          resolve(process.cwd(), "prisma", "migrations"),
          protectedReadersMigration,
        ),
        join(staged.temporaryMigrations, protectedReadersMigration),
        { recursive: true },
      );
      await deployFrom(staged.stagedUrl, staged.configPath);
      const afterFirstDeploy = await snapshotExistingState(staged.stagedClient);

      const redeployOutput = await deployFrom(
        staged.stagedUrl,
        staged.configPath,
      );
      expect(redeployOutput).toMatch(/No pending migrations|already in sync/iu);

      const afterSecondDeploy = await snapshotExistingState(
        staged.stagedClient,
      );
      expect(afterSecondDeploy.user).toEqual(afterFirstDeploy.user);
      expect(afterSecondDeploy.work).toEqual(afterFirstDeploy.work);
      expect(afterSecondDeploy.chapter).toEqual(afterFirstDeploy.chapter);
      expect(afterSecondDeploy.reference).toEqual(afterFirstDeploy.reference);
      expect(afterSecondDeploy.checksums).toEqual(afterFirstDeploy.checksums);

      const counts = await readReaderTableCounts(staged.stagedClient);
      expect(counts.readingProgress).toBe(0);
      expect(counts.chapterOpens).toBe(0);
    } finally {
      await dropStagedDatabase(
        staged,
        new URL(staged.stagedUrl).pathname.slice(1),
      );
    }
  }, 240_000);

  it("recovers from a failed protected reader upgrade without touching existing data", async () => {
    const label = "p07-recovery";
    const staged = await stageDatabaseBeforeMigration(
      label,
      protectedReadersMigration,
    );
    try {
      await seedPopulatedPreP07Content(staged.stagedClient);
      const before = await snapshotExistingState(staged.stagedClient);

      const sourceSql = await readFile(
        join(
          resolve(process.cwd(), "prisma", "migrations"),
          protectedReadersMigration,
          "migration.sql",
        ),
        "utf8",
      );
      expect(sourceSql).toContain("COMMIT;");
      const failingSql = sourceSql.replace(
        "COMMIT;",
        "DO $$ BEGIN RAISE EXCEPTION 'deliberate P07 upgrade failure'; END $$;\nCOMMIT;",
      );
      const failingDirectory = join(
        staged.temporaryMigrations,
        protectedReadersMigration,
      );
      await mkdir(failingDirectory, { recursive: true });
      await writeFile(join(failingDirectory, "migration.sql"), failingSql);

      await expect(
        deployFrom(staged.stagedUrl, staged.configPath),
      ).rejects.toThrow();

      const failedTables = await staged.stagedClient.query<{
        table_name: string;
      }>(
        `SELECT table_name FROM information_schema.tables
            WHERE table_schema = 'public'
              AND table_name IN ('reading_progress', 'chapter_opens')`,
      );
      expect(failedTables.rows).toEqual([]);

      const afterFailure = await snapshotExistingState(staged.stagedClient);
      expect(afterFailure.user).toEqual(before.user);
      expect(afterFailure.work).toEqual(before.work);
      expect(afterFailure.chapter).toEqual(before.chapter);
      expect(afterFailure.reference).toEqual(before.reference);
      expect(afterFailure.asset).toEqual(before.asset);
      expect(afterFailure.publicationEvent).toEqual(before.publicationEvent);
      expect(afterFailure.category).toEqual(before.category);
      expect(afterFailure.workCategory).toEqual(before.workCategory);

      const failedRecord = await staged.stagedClient.query<{
        migration_name: string;
        rolled_back_at: Date | null;
        finished_at: Date | null;
      }>(
        `SELECT migration_name, rolled_back_at, finished_at FROM _prisma_migrations
            WHERE migration_name = $1`,
        [protectedReadersMigration],
      );
      expect(failedRecord.rows).toHaveLength(1);
      expect(failedRecord.rows[0]?.finished_at).toBeNull();

      await resolveRolledBackFrom(
        staged.stagedUrl,
        staged.configPath,
        protectedReadersMigration,
      );
      await writeFile(join(failingDirectory, "migration.sql"), sourceSql);
      await deployFrom(staged.stagedUrl, staged.configPath);

      const recovered = await snapshotExistingState(staged.stagedClient);
      expect(recovered.user).toEqual(before.user);
      expect(recovered.work).toEqual(before.work);
      expect(recovered.chapter).toEqual(before.chapter);
      expect(recovered.reference).toEqual(before.reference);
      expect(recovered.asset).toEqual(before.asset);
      expect(recovered.publicationEvent).toEqual(before.publicationEvent);
      expect(recovered.category).toEqual(before.category);
      expect(recovered.workCategory).toEqual(before.workCategory);

      const counts = await readReaderTableCounts(staged.stagedClient);
      expect(counts.readingProgress).toBe(0);
      expect(counts.chapterOpens).toBe(0);
    } finally {
      await dropStagedDatabase(
        staged,
        new URL(staged.stagedUrl).pathname.slice(1),
      );
    }
  }, 240_000);
});
