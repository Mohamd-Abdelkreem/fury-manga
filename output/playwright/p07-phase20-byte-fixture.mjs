// Synthetic, isolated proof data only; never connect to another database.
import { readFile, writeFile } from "node:fs/promises";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { join } from "node:path";
process.env.NODE_ENV = "test";
process.env.DATABASE_URL =
  "postgresql://fury_proof:local-proof-only@127.0.0.1:55439/fury_p07";
await import("../../apps/api/vitest.setup.ts");
const fixture = JSON.parse(
  await readFile(
    new URL("./p07-phase20-fixture.json", import.meta.url),
    "utf8",
  ),
);
process.env.MEDIA_STORAGE_ROOT = fixture.mediaRoot;
const require = createRequire(
  new URL("../../apps/api/package.json", import.meta.url),
);
const sharp = require("sharp");
const { createDatabaseClient } =
  await import("../../packages/database/src/index.ts");
const {
  WorkManagementService,
  ChapterManagementService,
  PublicationManagementService,
} = await import("../../apps/api/src/modules/content/index.ts");
const db = createDatabaseClient(process.env.DATABASE_URL);
try {
  const identity =
    await db.$queryRaw`SELECT current_database() AS name,current_user AS actor`;
  if (identity[0].name !== "fury_p07" || identity[0].actor !== "fury_proof")
    throw new Error("Wrong disposable database");
  const admin = fixture.users[0].id,
    category = await db.category.findUniqueOrThrow({
      where: { slug: "p07-proof" },
    });
  const works = new WorkManagementService(db),
    chapters = new ChapterManagementService(db),
    publication = new PublicationManagementService(db, {
      currentTime: () => new Date(),
      createIdentifier: randomUUID,
    });
  const w = await works.createWork(
    {
      title: "p07-byte-budget",
      slug: "p07-byte-budget",
      type: "manga",
      storyStatus: "ongoing",
      synopsis: "Synthetic independent byte-budget proof.",
      author: "P07 Proof",
      categoryIds: [category.id],
    },
    admin,
  );
  const cover = await db.mediaReference.findFirstOrThrow({
    where: { workId: fixture.manga.id, slot: "WORK_COVER", retiredAt: null },
  });
  await db.mediaReference.create({
    data: { workId: w.id, assetId: cover.assetId, slot: "WORK_COVER" },
  });
  await publication.publishWork(w.id, {
    expectedVersion: w.version,
    targetState: "published",
  });
  const width = 1000,
    height = 1600,
    bytes = await sharp(randomBytes(width * height * 3), {
      raw: { width, height, channels: 3 },
    })
      .webp({ quality: 95 })
      .toBuffer();
  const assets = [];
  for (let i = 0; i < 32; i++) {
    const id = randomUUID();
    await writeFile(join(fixture.mediaRoot, `${id}.bin`), bytes);
    await db.mediaAsset.create({
      data: {
        id,
        mediaClass: "CHAPTER_PAGE",
        scope: "ADMIN",
        uploadedByUserId: admin,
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
    assets.push(id);
  }
  const c = await chapters.createChapter(
    w.id,
    {
      number: 1,
      title: "Byte-budget chapter",
      pages: assets.map((assetId) => ({ assetId })),
    },
    admin,
  );
  await publication.publishChapter(w.id, c.id, {
    expectedVersion: c.version,
    targetState: "published",
  });
  console.log(
    JSON.stringify({
      disposableOnly: true,
      workId: w.id,
      chapterId: c.id,
      pages: 32,
      width,
      height,
      sourceBytes: bytes.length,
      eligible18Bytes: 18 * bytes.length,
      eligible18Pixels: 18 * width * height,
    }),
  );
} finally {
  await db.$disconnect();
}
