// Extra commands against this run's disposable test database only.
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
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
const {
  WorkManagementService,
  PublicationManagementService,
  ChapterManagementService,
} = await import("../../apps/api/src/modules/content/index.ts");
const db = createDatabaseClient(process.env.DATABASE_URL);
const identity =
  await db.$queryRaw`SELECT current_database() AS name,current_user AS actor`;
if (identity[0].name !== "fury_p07" || identity[0].actor !== "fury_proof")
  throw new Error("Wrong disposable database");
const chapters = new ChapterManagementService(db);
const works = new WorkManagementService(db),
  publication = new PublicationManagementService(db, {
    currentTime: () => new Date(),
    createIdentifier: () => crypto.randomUUID(),
  });
createServer(async (req, res) => {
  try {
    let input = "";
    for await (const chunk of req) input += chunk;
    const body = JSON.parse(input || "{}");
    if (req.url === "/fixture") {
      res.setHeader("content-type", "application/json");
      res.end(
        JSON.stringify({
          users: fixture.users,
          manga: fixture.manga,
          novel: fixture.novel,
          pageAssets: fixture.pageAssets,
        }),
      );
      return;
    }
    if (req.url === "/replace-page") {
      const c = await chapters.getChapter(
        fixture.manga.id,
        fixture.manga.chapters[((body.chapterNumber ?? 3) - 1) / 2],
      );
      await chapters.updateChapter(
        fixture.manga.id,
        c.id,
        {
          expectedVersion: c.version,
          pages: c.pages.map((page, index) => ({
            id: page.id,
            assetId:
              index === 0
                ? fixture.pageAssets[body.assetIndex ?? 2]
                : page.assetId,
          })),
        },
        fixture.users[0].id,
      );
      res.setHeader("content-type", "application/json");
      res.end(
        JSON.stringify({
          disposableOnly: true,
          replaced: true,
          retainedPageId: c.pages[0].id,
          previousAssetId: c.pages[0].assetId,
          assetId: fixture.pageAssets[body.assetIndex ?? 2],
        }),
      );
      return;
    }
    if (req.url !== "/withdraw" || !["manga", "novel"].includes(body.type))
      throw new Error("Invalid proof command");
    const id = fixture[body.type].id,
      w = await works.getWork(id);
    await publication.publishWork(id, {
      expectedVersion: w.version,
      targetState: body.withdrawn ? "draft" : "published",
    });
    res.setHeader("content-type", "application/json");
    res.end(
      JSON.stringify({
        disposableOnly: true,
        type: body.type,
        withdrawn: body.withdrawn,
      }),
    );
  } catch (error) {
    res.statusCode = 500;
    res.end(JSON.stringify({ error: String(error) }));
  }
}).listen(4102, "127.0.0.1");
