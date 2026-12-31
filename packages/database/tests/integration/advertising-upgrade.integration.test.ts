import { readFile } from "node:fs/promises";
import { Client } from "pg";
import { expect, it } from "vitest";

it("preserves the existing Home opt-in and revision without enabling other formats", async () => {
  const client = new Client({ connectionString: process.env["DATABASE_URL"] });
  await client.connect();
  try {
    await client.query(
      "CREATE TEMP TABLE advertising_settings (id integer, global_enabled boolean, home_banner_enabled boolean, version integer, updated_at timestamptz)",
    );
    await client.query(
      "INSERT INTO advertising_settings VALUES (1,true,true,5,'2026-12-01T00:00Z')",
    );
    const migration = await readFile(
      "prisma/migrations/20261222000000_advertising_formats/migration.sql",
      "utf8",
    );
    await client.query(migration);
    expect(
      (await client.query("SELECT * FROM pg_temp.advertising_settings")).rows,
    ).toEqual([
      {
        id: 1,
        global_enabled: true,
        home_banner_enabled: true,
        version: 5,
        updated_at: new Date("2026-12-01T00:00Z"),
        banner_enabled: true,
        manga_banner_enabled: false,
        stories_banner_enabled: false,
        push_enabled: false,
        interstitial_enabled: false,
        popunder_enabled: false,
        push_minutes: 10,
        interstitial_minutes: 20,
        popunder_minutes: 30,
        updated_by: null,
      },
    ]);
  } finally {
    await client.end();
  }
});
