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
const personalLibraryMigration = "20261102000000_personal_library";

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
 * Stages a database that is exactly at the pre-P06 migration state so the personal
 * library migration can be applied onto populated existing data.
 */
const stagePreP06Database = async (label: string): Promise<StagedDatabase> => {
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
      .filter(
        (name) => name < "20261125000000" && name !== personalLibraryMigration,
      );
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

const seedPopulatedPreP06Content = async (
  stagedClient: Client,
): Promise<
  Readonly<{
    userId: string;
    categoryId: string;
    workId: string;
    chapterId: string;
    assetId: string;
    referenceId: string;
    publicationEventId: string;
  }>
> => {
  const userId = randomUUID();
  const categoryId = randomUUID();
  const workId = randomUUID();
  const chapterId = randomUUID();
  const assetId = randomUUID();
  const referenceId = randomUUID();
  const publicationEventId = randomUUID();

  await stagedClient.query(
    `INSERT INTO users (id, email, password_hash, full_name, status, email_verified_at, updated_at)
     VALUES ($1, $2, 'hash', 'Pre P06 Reader', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
    [userId, `pre-p06-${userId}@example.test`],
  );
  await stagedClient.query(
    `INSERT INTO categories (id, display_name, slug, updated_at)
     VALUES ($1, 'Pre P06 Category', $2, CURRENT_TIMESTAMP)`,
    [categoryId, `pre-p06-${categoryId}`],
  );
  await stagedClient.query(
    `INSERT INTO works (id, title, slug, type, story_status, synopsis, author, updated_at)
     VALUES ($1, 'Pre P06 Work', $2, 'manga', 'ongoing',
       'A complete synopsis that satisfies the published readiness guard.',
       'Pre P06 Author', CURRENT_TIMESTAMP)`,
    [workId, `pre-p06-${workId}`],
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
    [assetId, userId, `pre-p06-${assetId}`, "c".repeat(64)],
  );
  await stagedClient.query(
    `INSERT INTO media_references (id, asset_id, work_id, slot, updated_at)
     VALUES ($1, $2, $3, 'work_cover', CURRENT_TIMESTAMP)`,
    [referenceId, assetId, workId],
  );
  await stagedClient.query(
    `INSERT INTO chapters (id, work_id, number, title, content_type, updated_at)
     VALUES ($1, $2, 1, 'Pre P06 Chapter', 'illustrated', CURRENT_TIMESTAMP)`,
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

  return {
    userId,
    categoryId,
    workId,
    chapterId,
    assetId,
    referenceId,
    publicationEventId,
  };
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
    checksums: checksums.rows,
  };
};

const readPersonalTableCounts = async (
  stagedClient: Client,
): Promise<Readonly<{ bookmarks: number; workRatings: number }>> => {
  const bookmarks = await stagedClient.query<{ count: number }>(
    "SELECT count(*)::int AS count FROM bookmarks",
  );
  const workRatings = await stagedClient.query<{ count: number }>(
    "SELECT count(*)::int AS count FROM work_ratings",
  );
  return {
    bookmarks: bookmarks.rows[0]?.count ?? -1,
    workRatings: workRatings.rows[0]?.count ?? -1,
  };
};

describe("P06 personal library migration", () => {
  it("upgrades a populated pre-P06 database while preserving existing data and migration checksums", async () => {
    const label = "p06-upgrade";
    const staged = await stagePreP06Database(label);
    try {
      const seeded = await seedPopulatedPreP06Content(staged.stagedClient);
      const before = await snapshotExistingState(staged.stagedClient);
      expect(before.work).toHaveLength(1);

      await cp(
        join(
          resolve(process.cwd(), "prisma", "migrations"),
          personalLibraryMigration,
        ),
        join(staged.temporaryMigrations, personalLibraryMigration),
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

      const appliedNames = after.checksums.map(
        ({ migration_name }) => migration_name,
      );
      const preservedChecksums = after.checksums.filter(
        ({ migration_name }) => migration_name !== personalLibraryMigration,
      );
      expect(appliedNames).toContain(personalLibraryMigration);
      expect(preservedChecksums).toEqual(before.checksums);

      const counts = await readPersonalTableCounts(staged.stagedClient);
      expect(counts.bookmarks).toBe(0);
      expect(counts.workRatings).toBe(0);

      const preservedWork = await staged.stagedClient.query<{
        title: string;
        publication_status: string;
      }>("SELECT title, publication_status FROM works WHERE id = $1", [
        seeded.workId,
      ]);
      expect(preservedWork.rows).toEqual([
        { title: "Pre P06 Work", publication_status: "published" },
      ]);
    } finally {
      await dropStagedDatabase(
        staged,
        new URL(staged.stagedUrl).pathname.slice(1),
      );
    }
  }, 240_000);

  it("applies the personal library migration only once on a repeated deployment", async () => {
    const label = "p06-redeploy";
    const staged = await stagePreP06Database(label);
    try {
      await seedPopulatedPreP06Content(staged.stagedClient);
      await cp(
        join(
          resolve(process.cwd(), "prisma", "migrations"),
          personalLibraryMigration,
        ),
        join(staged.temporaryMigrations, personalLibraryMigration),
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
      expect(afterSecondDeploy.work).toEqual(afterFirstDeploy.work);
      expect(afterSecondDeploy.reference).toEqual(afterFirstDeploy.reference);
      expect(afterSecondDeploy.checksums).toEqual(afterFirstDeploy.checksums);

      const counts = await readPersonalTableCounts(staged.stagedClient);
      expect(counts.bookmarks).toBe(0);
      expect(counts.workRatings).toBe(0);
    } finally {
      await dropStagedDatabase(
        staged,
        new URL(staged.stagedUrl).pathname.slice(1),
      );
    }
  }, 240_000);

  it("recovers from a failed personal library upgrade without touching existing data", async () => {
    const label = "p06-recovery";
    const staged = await stagePreP06Database(label);
    try {
      await seedPopulatedPreP06Content(staged.stagedClient);
      const before = await snapshotExistingState(staged.stagedClient);

      const sourceSql = await readFile(
        join(
          resolve(process.cwd(), "prisma", "migrations"),
          personalLibraryMigration,
          "migration.sql",
        ),
        "utf8",
      );
      expect(sourceSql).toContain("COMMIT;");
      const failingSql = sourceSql.replace(
        "COMMIT;",
        "DO $$ BEGIN RAISE EXCEPTION 'deliberate P06 upgrade failure'; END $$;\nCOMMIT;",
      );
      const failingDirectory = join(
        staged.temporaryMigrations,
        personalLibraryMigration,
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
            WHERE table_schema = 'public' AND table_name IN ('bookmarks', 'work_ratings')`,
      );
      expect(failedTables.rows).toEqual([]);

      const afterFailure = await snapshotExistingState(staged.stagedClient);
      expect(afterFailure.user).toEqual(before.user);
      expect(afterFailure.work).toEqual(before.work);
      expect(afterFailure.reference).toEqual(before.reference);
      expect(afterFailure.asset).toEqual(before.asset);

      const failedRecord = await staged.stagedClient.query<{
        migration_name: string;
        rolled_back_at: Date | null;
        finished_at: Date | null;
      }>(
        `SELECT migration_name, rolled_back_at, finished_at FROM _prisma_migrations
            WHERE migration_name = $1`,
        [personalLibraryMigration],
      );
      expect(failedRecord.rows).toHaveLength(1);
      expect(failedRecord.rows[0]?.finished_at).toBeNull();

      await resolveRolledBackFrom(
        staged.stagedUrl,
        staged.configPath,
        personalLibraryMigration,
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

      const counts = await readPersonalTableCounts(staged.stagedClient);
      expect(counts.bookmarks).toBe(0);
      expect(counts.workRatings).toBe(0);
    } finally {
      await dropStagedDatabase(
        staged,
        new URL(staged.stagedUrl).pathname.slice(1),
      );
    }
  }, 240_000);
});
