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
const predecessor = "20261125000000_community_moderation";
const giftCommandsMigration = "20261127030000_gift_commands";
const phaseOneMigration = "20261128010000_bulk_gift_confirmation_closure";
const legacyMigration = "20261127000000_gifts_appearance_media";
const legacyChecksum =
  "629caf881cf69e84f4ac60e832dfff87ded9d904a69ef6b66c94064736b0d2ee";
const source = resolve("prisma/migrations");
const legacyTables = [
  "gift_designs",
  "gift_grants",
  "user_appearance_selections",
];
const baselineTables = [
  "users",
  "refresh_tokens",
  "media_assets",
  "works",
  "chapters",
  "reading_progress",
];

const runPrisma = async (
  databaseUrl: string,
  args: string[],
  config?: string,
) => {
  const pnpm = process.env["npm_execpath"];
  if (pnpm === undefined)
    throw new Error("Missing integration pnpm executable.");
  return execute(
    process.execPath,
    [
      pnpm,
      "exec",
      "prisma",
      "migrate",
      ...args,
      ...(config === undefined ? [] : ["--config", config]),
    ],
    { env: { ...process.env, DATABASE_URL: databaseUrl }, timeout: 180_000 },
  );
};

const migrationNames = async () =>
  (await readdir(source, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory() && entry.name !== legacyMigration)
    .map((entry) => entry.name)
    .sort();

const stageBaseline = async (
  directory: string,
  names: string[],
  through: string,
) => {
  const migrations = join(directory, "migrations");
  await mkdir(migrations);
  for (const name of names.filter((name) => name <= through)) {
    await cp(join(source, name), join(migrations, name), { recursive: true });
  }
  await cp(
    join(source, "migration_lock.toml"),
    join(migrations, "migration_lock.toml"),
  );
  await cp(resolve("prisma/schema.prisma"), join(directory, "schema.prisma"));
  const config = join(directory, "prisma.config.ts");
  await writeFile(
    config,
    `import { defineConfig, env } from "prisma/config";
export default defineConfig({
  schema: "schema.prisma",
  migrations: { path: "migrations" },
  datasource: { url: env("DATABASE_URL") },
});
`,
  );
  return config;
};

const ledger = async (database: Client) =>
  (
    await database.query<
      Record<string, unknown> & { migration_name: string; checksum: string }
    >("SELECT * FROM _prisma_migrations ORDER BY migration_name")
  ).rows;

const snapshotRows = async (
  db: Client,
  tables: readonly string[],
  legacy = false,
) => {
  const result = new Map<string, unknown>();
  for (const table of tables) {
    const legacyAdditions: Record<string, readonly string[]> = {
      gift_designs: [
        "starter_key",
        "tone",
        "create_actor_id",
        "create_command_id",
        "create_fingerprint",
      ],
      gift_grants: ["revocation_reason"],
    };
    const additions = [
      ...(table === "users" ? ["status_version"] : []),
      ...(table === "gift_designs" ? ["accent_color"] : []),
      ...(table === "notifications" ? ["delivery_xid"] : []),
      ...(table === "gift_bulk_operations" ? ["confirmation_id"] : []),
      ...(legacy ? (legacyAdditions[table] ?? []) : []),
    ];
    const row =
      "to_jsonb(record)" + additions.map((column) => ` - '${column}'`).join("");
    const { rows } = await db.query<{ row: unknown }>(
      `SELECT ${row} AS row FROM "${table}" AS record ORDER BY to_jsonb(record)::text`,
    );
    expect(rows.length).toBeGreaterThan(0);
    result.set(table, rows);
  }
  return result;
};

const snapshotCatalog = async (db: Client) => {
  const { rows } = await db.query<{
    kind: string;
    table_name: string;
    definition: string;
  }>(`
    SELECT 'column' AS kind, c.relname AS table_name,
      jsonb_build_array(a.attname, format_type(a.atttypid, a.atttypmod),
        a.attnotnull, pg_get_expr(d.adbin, d.adrelid))::text AS definition
      FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid
      LEFT JOIN pg_attrdef d ON d.adrelid = c.oid AND d.adnum = a.attnum
      WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r'
        AND c.relname <> '_prisma_migrations' AND a.attnum > 0 AND NOT a.attisdropped
    UNION ALL
    SELECT 'constraint', c.relname, con.conname || ': ' || pg_get_constraintdef(con.oid)
      FROM pg_constraint con JOIN pg_class c ON c.oid = con.conrelid
      WHERE c.relnamespace = 'public'::regnamespace AND c.relname <> '_prisma_migrations'
    UNION ALL
    SELECT 'index', tablename, indexdef
      FROM pg_indexes WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'
    UNION ALL
    SELECT 'enum', t.typname, string_agg(e.enumlabel, ',' ORDER BY e.enumsortorder)
      FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
      WHERE t.typnamespace = 'public'::regnamespace GROUP BY t.typname
    ORDER BY 1, 2, 3
  `);
  return rows;
};

const populateBaseline = async (db: Client) => {
  const user = randomUUID();
  const asset = randomUUID();
  const work = randomUUID();
  const chapter = randomUUID();
  await db.query(
    `INSERT INTO users (id,email,password_hash,full_name,status,email_verified_at,updated_at)
    VALUES ($1,'gift-upgrade@example.test','fixture-only','Upgrade Reader','ACTIVE',now(),now())`,
    [user],
  );
  await db.query(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1,$2,now() + interval '1 day')`,
    [user, "c".repeat(64)],
  );
  await db.query(
    `INSERT INTO media_assets (id,media_class,scope,uploaded_by_user_id,relative_key,
    content_type,byte_length,width,height,sha256,status,available_at)
    VALUES ($1,'avatar_frame','admin',$2,'upgrade.bin','image/png',100,600,600,$3,'available',now())`,
    [asset, user, "a".repeat(64)],
  );
  await db.query(
    `INSERT INTO works (id,title,slug,type,story_status,updated_at)
    VALUES ($1,'Retained work','retained-work','novel','ongoing',now())`,
    [work],
  );
  await db.query(
    `INSERT INTO chapters (id,work_id,number,title,content_type,text_content,updated_at)
    VALUES ($1,$2,1,'Retained chapter','text',$3,now())`,
    [
      chapter,
      work,
      {
        version: 1,
        blocks: [{ type: "paragraph", content: [{ text: "Retained text" }] }],
      },
    ],
  );
  const digest = "b".repeat(64);
  await db.query(
    `INSERT INTO reading_progress
    (user_id,chapter_id,version,locator,percentage,updated_at,last_command_id,last_command_hash)
    VALUES ($1,$2,1,$3,25,now(),$4,$5)`,
    [
      user,
      chapter,
      {
        kind: "text",
        documentDigest: digest,
        blockIndex: 0,
        blockDigest: digest,
        offset: 0.25,
      },
      randomUUID(),
      digest,
    ],
  );
  return { user, asset };
};

const restoreLegacySnapshot = async (
  db: Client,
  fixture: { user: string; asset: string },
) => {
  await db.query(
    await readFile(
      resolve("tests/integration/fixtures/legacy-gift-catalog.sql"),
      "utf8",
    ),
  );
  await db.query(
    `INSERT INTO _prisma_migrations (id,checksum,migration_name,finished_at,applied_steps_count)
    VALUES ($1,$2,$3,now(),1)`,
    [randomUUID(), legacyChecksum, legacyMigration],
  );

  const design = randomUUID();
  await db.query(
    `INSERT INTO gift_designs (id,slug,name,description,type,media_asset_id,updated_at)
    VALUES ($1,'retained','Retained design','Retained description','avatar_frame',$2,now())`,
    [design, fixture.asset],
  );
  await db.query(
    `INSERT INTO gift_grants (id,gift_id,user_id,reason,granted_at,revoked_at)
    VALUES ($1,$3,$4,'Former grant',now(),now()), ($2,$3,$4,'Current grant',now(),NULL)`,
    [randomUUID(), randomUUID(), design, fixture.user],
  );
  await db.query(
    `INSERT INTO user_appearance_selections (user_id,avatar_frame_gift_id,version,updated_at)
    VALUES ($1,$2,2,now())`,
    [fixture.user, design],
  );
};

const populateGiftCommands = async (
  db: Client,
  fixture: { user: string; asset: string },
) => {
  const design = randomUUID();
  const grant = randomUUID();
  const operation = randomUUID();
  await db.query(
    `INSERT INTO gift_designs (id, slug, name, description, type, media_asset_id, updated_at, starter_key)
      VALUES ($1, 'retained-starter', 'Retained starter', 'An accepted gift command', 'avatar_frame', $2, now(), 'retained-starter')`,
    [design, fixture.asset],
  );
  await db.query(
    `INSERT INTO gift_grants (id, gift_id, user_id, reason)
      VALUES ($1, $2, $3, 'Preserved grant')`,
    [grant, design, fixture.user],
  );
  await db.query(
    `INSERT INTO user_appearance_selections (user_id, avatar_frame_gift_id, version, updated_at)
      VALUES ($1, $2, 2, now())`,
    [fixture.user, design],
  );
  await db.query(
    `INSERT INTO notifications (id, recipient_user_id, source_type, event_id, destination_id, title, message, gift_name, gift_type, gift_media_asset_id)
      VALUES ($1, $2, 'gift_grant', $3, $3, 'Retained notice', 'A retained gift notification', 'Retained starter', 'avatar_frame', $4)`,
    [randomUUID(), fixture.user, grant, fixture.asset],
  );
  await db.query(
    `INSERT INTO gift_bulk_operations (id, actor_user_id, gift_id, fingerprint, reason, notification_title, notification_body, eligible_count)
      VALUES ($1, $2, $3, repeat('a', 64), 'Retained reason', 'Retained title', 'Retained body', 1)`,
    [operation, fixture.user, design],
  );
  await db.query(
    `INSERT INTO gift_bulk_targets (operation_id, user_id) VALUES ($1, $2)`,
    [operation, fixture.user],
  );
  return operation;
};

const populatePhaseOneAppearance = async (
  db: Client,
  fixture: { user: string; asset: string },
) => {
  const unconfiguredReader = randomUUID();
  const frame = randomUUID();
  const wrongKind = randomUUID();
  await db.query(
    `INSERT INTO users (id,email,password_hash,full_name,status,email_verified_at,updated_at)
     VALUES ($1,'appearance-upgrade@example.test','fixture-only','Unconfigured Reader','ACTIVE',now(),now())`,
    [unconfiguredReader],
  );
  await db.query(
    `INSERT INTO gift_designs (id,slug,name,description,type,media_asset_id,updated_at)
     VALUES ($1,'valid-frame','Valid frame','Retained description','avatar_frame',$3,now()),
            ($2,'wrong-kind-frame','Wrong slot','Retained description','avatar_frame',$3,now())`,
    [frame, wrongKind, fixture.asset],
  );
  await db.query(
    `INSERT INTO gift_grants (id,gift_id,user_id,reason,revoked_at)
     VALUES ($1,$4,$6,'Current frame grant',NULL),
            ($2,$5,$6,'Current wrong-kind grant',NULL),
            ($3,$4,$7,'Reader grant without a selection',NULL),
            ($8,$4,$6,'Previous frame grant',now())`,
    [
      randomUUID(),
      randomUUID(),
      randomUUID(),
      frame,
      wrongKind,
      fixture.user,
      unconfiguredReader,
      randomUUID(),
    ],
  );
  await db.query(
    `INSERT INTO user_appearance_selections (user_id,avatar_frame_gift_id,comment_decoration_gift_id,version,updated_at)
     VALUES ($1,$2,$3,7,now())`,
    [fixture.user, frame, wrongKind],
  );
};

it("converges fresh, historical gift and final populated Phase 1 baselines with unchanged history and rows", async () => {
  const connectionString = process.env["DATABASE_URL"];
  if (connectionString === undefined)
    throw new Error("Missing integration database URL.");
  const cache = resolve("node_modules/.cache");
  await mkdir(cache, { recursive: true });
  const directory = await mkdtemp(join(cache, "gift-upgrade-"));
  const names = await migrationNames();
  const checksums = await Promise.all(
    names.map(async (migration_name) => ({
      migration_name,
      checksum: createHash("sha256")
        .update(await readFile(join(source, migration_name, "migration.sql")))
        .digest("hex"),
    })),
  );
  const tracked = join(directory, "last-tracked");
  const reconciled = join(directory, "gift-commands");
  await mkdir(tracked);
  await mkdir(reconciled);
  const phaseOne = join(directory, "phase-one");
  await mkdir(phaseOne);
  const phaseOneBaseline = await stageBaseline(
    phaseOne,
    names,
    phaseOneMigration,
  );
  const baseline = await stageBaseline(tracked, names, predecessor);
  const giftBaseline = await stageBaseline(
    reconciled,
    names,
    giftCommandsMigration,
  );
  const admin = new Client({ connectionString });
  let freshCatalog: Awaited<ReturnType<typeof snapshotCatalog>> | undefined;
  try {
    await admin.connect();
    for (const path of [
      "fresh",
      "baseline",
      "legacy",
      "gift_commands",
      "phase_one",
    ] as const) {
      const dbName = "gift_upgrade_" + randomUUID().replaceAll("-", "");
      const dbUrl = new URL(connectionString);
      dbUrl.pathname = "/" + dbName;
      await admin.query(`CREATE DATABASE "${dbName}"`);
      const db = new Client({ connectionString: dbUrl.toString() });
      try {
        await db.connect();
        let retainedOperation: string | undefined;
        if (path !== "fresh") {
          await runPrisma(
            dbUrl.toString(),
            ["deploy"],
            path === "phase_one"
              ? phaseOneBaseline
              : path === "gift_commands"
                ? giftBaseline
                : baseline,
          );
          const fixture = await populateBaseline(db);
          if (path === "legacy") await restoreLegacySnapshot(db, fixture);
          if (path === "gift_commands")
            retainedOperation = await populateGiftCommands(db, fixture);
          if (path === "phase_one")
            await populatePhaseOneAppearance(db, fixture);
        }
        const originalLedger = path === "fresh" ? [] : await ledger(db);
        const dataTables =
          path === "legacy" || path === "phase_one"
            ? [...baselineTables, ...legacyTables]
            : path === "gift_commands"
              ? [
                  ...baselineTables,
                  ...legacyTables,
                  "notifications",
                  "gift_bulk_operations",
                  "gift_bulk_targets",
                ]
              : baselineTables;
        const originalRows =
          path === "fresh"
            ? undefined
            : await snapshotRows(db, dataTables, path === "legacy");

        await runPrisma(dbUrl.toString(), ["deploy"]);
        if (retainedOperation !== undefined) {
          const backed = await db.query<{ confirmation_id: string }>(
            "SELECT confirmation_id FROM gift_bulk_operations WHERE id = $1",
            [retainedOperation],
          );
          expect(backed.rows).toEqual([{ confirmation_id: retainedOperation }]);
        }

        const migrations = await ledger(db);
        expect(
          migrations
            .filter((entry) => entry.migration_name !== legacyMigration)
            .map(({ migration_name, checksum }) => ({
              migration_name,
              checksum,
            })),
          path,
        ).toEqual(checksums);
        for (const entry of originalLedger)
          expect(migrations, path).toContainEqual(entry);
        if (originalRows !== undefined)
          expect(
            await snapshotRows(db, dataTables, path === "legacy"),
            path,
          ).toEqual(originalRows);
        if (path !== "fresh") {
          const { rows } = await db.query("SELECT status_version FROM users");
          expect(rows, path).toEqual(
            Array.from({ length: path === "phase_one" ? 2 : 1 }, () => ({
              status_version: 0,
            })),
          );
        }
        const { rows: avatarBindings } = await db.query(
          "SELECT * FROM account_avatar_bindings",
        );
        expect(avatarBindings, path).toEqual([]);
        const { rows: legacyChoices } = await db.query<{
          user_id: string;
          avatar_frame_gift_id: string;
          version: number;
        }>("SELECT * FROM user_appearance_selections");
        const { rows: appearanceSlots } = await db.query(
          "SELECT * FROM account_appearance_slots ORDER BY kind",
        );
        expect(appearanceSlots, path).toEqual(
          legacyChoices.flatMap((legacy) => [
            {
              user_id: legacy.user_id,
              kind: "avatar_frame",
              gift_id: legacy.avatar_frame_gift_id,
              version: legacy.version,
            },
            {
              user_id: legacy.user_id,
              kind: "comment_decoration",
              gift_id: null,
              version: legacy.version,
            },
          ]),
        );
        const { rows: colors } = await db.query(
          "SELECT accent_color FROM gift_designs WHERE accent_color IS NOT NULL",
        );
        expect(colors, path).toEqual([]);
        const catalog = await snapshotCatalog(db);
        if (path === "fresh") freshCatalog = catalog;
        else expect(catalog, path).toEqual(freshCatalog);

        // Prisma 7.9 reports no pending tracked migrations even with the known extra row.
        const status = await runPrisma(dbUrl.toString(), ["status"]);
        expect(status.stdout, path).toMatch(/up to date/iu);

        const secondDeploy = await runPrisma(dbUrl.toString(), ["deploy"]);
        expect(secondDeploy.stdout, path).toMatch(
          /No pending migrations|already in sync/iu,
        );
        expect(await ledger(db), path).toEqual(migrations);
        expect(await snapshotCatalog(db), path).toEqual(catalog);
        if (originalRows !== undefined)
          expect(
            await snapshotRows(db, dataTables, path === "legacy"),
            path,
          ).toEqual(originalRows);
      } finally {
        await db.end();
        await admin.query(`DROP DATABASE "${dbName}"`);
      }
    }
  } finally {
    await admin.end();
    await rm(directory, { recursive: true, force: true });
  }
}, 240_000);
