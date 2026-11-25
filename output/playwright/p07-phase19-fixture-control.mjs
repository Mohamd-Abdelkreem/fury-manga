// Setup/inspection for this disposable proof database only. Never use against real data.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

process.env.NODE_ENV = "test";
process.env.DATABASE_URL =
  "postgresql://fury_proof:local-proof-only@127.0.0.1:55439/fury_p07";
await import("../../apps/api/vitest.setup.ts");
const fixture = JSON.parse(
  await readFile(
    new URL("./p07-phase19-fixture.json", import.meta.url),
    "utf8",
  ),
);
process.env.MEDIA_STORAGE_ROOT = fixture.mediaRoot;
const { createDatabaseClient } =
  await import("../../packages/database/src/index.ts");
const { ChapterManagementService } =
  await import("../../apps/api/src/modules/content/index.ts");
const db = createDatabaseClient(process.env.DATABASE_URL);
try {
  const identity =
    await db.$queryRaw`SELECT current_database() AS name, current_user AS actor`;
  assert.equal(identity[0].name, "fury_p07");
  assert.equal(identity[0].actor, "fury_proof");
  const command = process.argv[2];
  if (command === "reset-progress") {
    const email = process.argv[3];
    assert.ok(
      ["reader-a@p07.example.test", "reader-b@p07.example.test"].includes(
        email,
      ),
    );
    const actor = fixture.users.find((user) => user.email === email);
    assert.ok(actor);
    const result = await db.readingProgress.deleteMany({
      where: { userId: actor.id },
    });
    console.log(
      JSON.stringify({
        disposableOnly: true,
        actor: email,
        clearedProgressRows: result.count,
      }),
    );
  } else if (command === "restore-text") {
    const service = new ChapterManagementService(db);
    const chapter = await service.getChapter(
      fixture.novel.id,
      fixture.novel.chapters[0],
    );
    await service.updateChapter(
      fixture.novel.id,
      chapter.id,
      {
        expectedVersion: chapter.version,
        textContent: {
          version: 1,
          blocks: Array.from({ length: 60 }, (_, index) => ({
            type: "paragraph",
            content: [
              {
                text: `فقرة ${index + 1} — ${"نص عربي لاختبار موضع القراءة المحفوظ. ".repeat(10)}`,
              },
            ],
          })),
        },
      },
      fixture.users[0].id,
    );
    console.log(
      JSON.stringify({ disposableOnly: true, restoredCanonicalTextBlocks: 60 }),
    );
  } else {
    throw new Error(
      "Expected reset-progress <fixture reader email> or restore-text",
    );
  }
} finally {
  await db.$disconnect();
}
