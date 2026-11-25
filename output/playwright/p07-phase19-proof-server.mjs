// Disposable local proof harness. It refuses every database except this run's container.
import { createRequire } from "node:module";
import { createHash, randomUUID, randomBytes } from "node:crypto";
import { mkdirSync, realpathSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
const mediaRoot = join(realpathSync(tmpdir()), "fury-p07-phase19-media");
mkdirSync(mediaRoot, { recursive: true });
Object.assign(process.env, {
  NODE_ENV: "test",
  DATABASE_URL:
    "postgresql://fury_proof:local-proof-only@127.0.0.1:55439/fury_p07",
  AUTH_JWT_SECRET: "disposable-proof-access-00000000000000000000",
  AUTH_REFRESH_JWT_SECRET: "disposable-proof-refresh-0000000000000000000",
  AUTH_VERIFICATION_JWT_SECRET: "disposable-proof-verify-00000000000000000000",
  AUTH_RESET_JWT_SECRET: "disposable-proof-reset-000000000000000000000",
  AUTH_ARGON2_MEMORY_KIB: "1944",
  AUTH_ARGON2_TIME_COST: "1",
  AUTH_ARGON2_PARALLELISM: "1",
  MEDIA_STORAGE_ROOT: mediaRoot,
  EMAIL_PROVIDER: "console",
  LOG_LEVEL: "silent",
  WEB_APP_URL: "http://localhost:3107",
  CORS_ORIGINS: "http://localhost:3107",
});
const require = createRequire(
  new URL("../../apps/api/package.json", import.meta.url),
);
const sharp = require("sharp");
const argon2 = require("argon2");
const pino = require("pino");
const { createDatabaseClient } =
  await import("../../packages/database/src/index.ts");
const { createApp } = await import("../../apps/api/src/app.ts");
const {
  WorkManagementService,
  ChapterManagementService,
  PublicationManagementService,
} = await import("../../apps/api/src/modules/content/index.ts");
const { animatedImageFixture } =
  await import("../../apps/api/src/test-support/animated-image.test-helper.ts");
const db = createDatabaseClient(process.env.DATABASE_URL);
if (new URL(process.env.DATABASE_URL).port !== "55439")
  throw new Error("Wrong proof database");
await db.$executeRawUnsafe("TRUNCATE users, categories, works CASCADE");
const works = new WorkManagementService(db);
const chapters = new ChapterManagementService(db);
const publication = new PublicationManagementService(db, {
  currentTime: () => new Date(),
  createIdentifier: randomUUID,
});
const passwordHash = await argon2.hash("Disposable-reader-123!");
const users = [];
for (const name of ["admin", "reader-a", "reader-b"])
  users.push(
    await db.user.create({
      data: {
        email: `${name}@p07.example.test`,
        fullName: name,
        passwordHash,
        role: name === "admin" ? "ADMIN" : "USER",
        status: "ACTIVE",
        emailVerifiedAt: new Date(),
      },
    }),
  );
const admin = users[0];
const category = await db.category.create({
  data: { displayName: "P07 Proof", slug: "p07-proof" },
});
const costs = {};
async function asset(bytes, mediaClass, width, height, frames = 1) {
  const id = randomUUID();
  writeFileSync(join(mediaRoot, `${id}.bin`), bytes);
  await db.mediaAsset.create({
    data: {
      id,
      mediaClass,
      scope: "ADMIN",
      uploadedByUserId: admin.id,
      relativeKey: `${id}.bin`,
      contentType: "image/webp",
      byteLength: bytes.length,
      width,
      height,
      sha256: createHash("sha256").update(bytes).digest("hex"),
      status: "AVAILABLE",
      availableAt: new Date(),
    },
  });
  costs[id] = { bytes: bytes.length, width, height, frames };
  return id;
}
const cover = await asset(
  await sharp({
    create: { width: 600, height: 800, channels: 3, background: "#aa3344" },
  })
    .webp()
    .toBuffer(),
  "WORK_COVER",
  600,
  800,
);
const noise = await sharp(randomBytes(800 * 1600 * 3), {
  raw: { width: 800, height: 1600, channels: 3 },
})
  .webp({ quality: 95 })
  .toBuffer();
const costly = await sharp(randomBytes(2000 * 9000 * 3), {
  raw: { width: 2000, height: 9000, channels: 3 },
})
  .webp({ quality: 55 })
  .toBuffer();
const animation = await animatedImageFixture("webp", 800, 1600, 3, 0);
async function work(slug, type) {
  const w = await works.createWork(
    {
      title: slug,
      slug,
      type,
      storyStatus: "ongoing",
      synopsis: "Persisted local acceptance work.",
      author: "P07 Proof",
      categoryIds: [category.id],
    },
    admin.id,
  );
  await db.mediaReference.create({
    data: { assetId: cover, workId: w.id, slot: "WORK_COVER" },
  });
  await publication.publishWork(w.id, {
    expectedVersion: w.version,
    targetState: "published",
  });
  return w;
}
const manga = await work("p07-proof-manga", "manga");
const novel = await work("p07-proof-novel", "novel");
const pageAssets = [];
for (let index = 0; index < 32; index++)
  pageAssets.push(
    await asset(
      index === 1 ? animation : index === 24 ? costly : noise,
      "CHAPTER_PAGE",
      index === 24 ? 2000 : 800,
      index === 24 ? 9000 : 1600,
      index === 1 ? 3 : 1,
    ),
  );
const mangaChapters = [];
for (let index = 0; index < 28; index++) {
  const number = index * 2 + 1;
  const c = await chapters.createChapter(
    manga.id,
    {
      number,
      title: `Chapter ${number}`,
      pages: (index === 0 ? pageAssets : [pageAssets[0]]).map((assetId) => ({
        assetId,
      })),
    },
    admin.id,
  );
  await publication.publishChapter(manga.id, c.id, {
    expectedVersion: c.version,
    targetState: "published",
  });
  mangaChapters.push(c.id);
}
const textChapters = [];
for (let index = 1; index <= 28; index++) {
  const c = await chapters.createChapter(
    novel.id,
    {
      number: index * 2,
      title: `Text ${index * 2}`,
      textContent: {
        version: 1,
        blocks: Array.from({ length: index === 1 ? 60 : 1 }, (_, b) => ({
          type: "paragraph",
          content: [
            {
              text: `فقرة ${b + 1} — ${"نص عربي لاختبار موضع القراءة المحفوظ. ".repeat(index === 1 ? 10 : 1)}`,
            },
          ],
        })),
      },
    },
    admin.id,
  );
  await publication.publishChapter(novel.id, c.id, {
    expectedVersion: c.version,
    targetState: "published",
  });
  textChapters.push(c.id);
}
const fixture = {
  users: users.map(({ id, email }) => ({ id, email })),
  manga: { id: manga.id, slug: manga.slug, chapters: mangaChapters },
  novel: { id: novel.id, slug: novel.slug, chapters: textChapters },
  pageAssets,
  costs,
  mediaRoot,
};
writeFileSync(
  new URL("./p07-phase19-fixture.json", import.meta.url),
  JSON.stringify(fixture, null, 2),
);
const app = createApp({ database: db, logger: pino({ level: "silent" }) });
const server = app.listen(4000, "127.0.0.1", () =>
  console.log("Proof API ready on 4000"),
);
const control = createServer(async (req, res) => {
  try {
    let body = "";
    for await (const chunk of req) body += chunk;
    const command = body === "" ? {} : JSON.parse(body);
    if (req.url === "/state") {
      const state = {
        progress: await db.readingProgress.findMany({
          orderBy: { acceptedOrder: "asc" },
        }),
        opens: await db.chapterOpen.findMany({
          orderBy: { occurredAt: "asc" },
        }),
        bookmarks: await db.bookmark.findMany(),
      };
      res.setHeader("content-type", "application/json");
      res.end(
        JSON.stringify(state, (_key, value) =>
          typeof value === "bigint" ? String(value) : value,
        ),
      );
      return;
    }
    if (req.url === "/suspend")
      await db.user.update({
        where: { id: users[1].id },
        data: { status: command.suspended ? "SUSPENDED" : "ACTIVE" },
      });
    else if (req.url === "/withdraw") {
      const w = await works.getWork(manga.id);
      await publication.publishWork(manga.id, {
        expectedVersion: w.version,
        targetState: command.withdrawn ? "draft" : "published",
      });
    } else if (req.url === "/edit-text") {
      const c = await chapters.getChapter(novel.id, textChapters[0]);
      await chapters.updateChapter(
        novel.id,
        c.id,
        {
          expectedVersion: c.version,
          textContent: {
            version: 1,
            blocks: [
              {
                type: "paragraph",
                content: [{ text: "المحتوى الجديد بعد تغيير المرساة." }],
              },
            ],
          },
        },
        admin.id,
      );
    } else if (req.url === "/progress-clear")
      await db.readingProgress.deleteMany({ where: { userId: users[1].id } });
    else throw new Error("Unknown proof command");
    res.end("{}");
  } catch (error) {
    res.statusCode = 500;
    res.end(JSON.stringify({ error: String(error) }));
  }
});
control.listen(4101, "127.0.0.1");
async function stop() {
  server.close();
  control.close();
  await db.$disconnect();
  process.exit(0);
}
process.on("SIGTERM", () => {
  void stop();
});
process.on("SIGINT", () => {
  void stop();
});
