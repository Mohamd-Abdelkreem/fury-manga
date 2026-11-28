import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import argon2 from "argon2";
import sharp from "sharp";
import {
  createDatabaseClient,
  UserRole,
  type DatabaseClient,
} from "@fury/database";

import { getMediaConfig } from "../core/config/media.config.js";
import { ImageProcessor } from "../infrastructure/media/image-processor.js";
import { MediaStorage } from "../infrastructure/media/media-storage.js";
import { ChapterManagementService } from "../modules/content/chapter-management.service.js";
import type { CreateChapterBodyDto } from "../modules/content/dto/content.dto.js";
import { PublicationManagementService } from "../modules/content/publication-management.service.js";
import { MediaService } from "../modules/media/media.service.js";

const readers = [
  "reader-a",
  "reader-b",
  "reader-c",
  "reader-d",
  "reader-e",
  "reader-f",
  "p08-phase13-author",
  "p08-phase13-reporter",
  "p08-phase14-reader",
  "p08-phase15-author",
];
const administrators = [
  "admin",
  "admin-b",
  "p08-phase13-admin",
  "p08-phase15-moderator-admin",
];

async function seedAdminControls(
  database: DatabaseClient,
  media: MediaService,
  actorUserId: string,
  passwordHash: string,
  root: string,
) {
  const target = await database.user.create({
    data: {
      fullName: "Review recipient on later page",
      email: "review-recipient@p08.example.test",
      role: "USER",
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
      passwordHash,
      createdAt: new Date("2025-01-01T00:00:00.000Z"),
    },
  });
  await database.user.createMany({
    data: Array.from({ length: 106 }, (_, index) => ({
      fullName: `Review reader ${String(index)}`,
      email: `review-reader-${String(index)}@p08.example.test`,
      role: "USER",
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
      passwordHash,
    })),
  });
  const source = await sharp({
    create: {
      width: 192,
      height: 192,
      channels: 4,
      background: { r: 60, g: 120, b: 190, alpha: 0.5 },
    },
  })
    .png()
    .toBuffer();
  const { asset } = await media.upload({
    actorUserId,
    attemptId: randomUUID(),
    mediaClass: "avatar_frame",
    source,
    sourceName: "disposable-frame.png",
    declaredType: "image/png",
  });
  const designs = Array.from({ length: 113 }, (_, index) => ({
    id: randomUUID(),
    name: `Disposable gift ${String(index + 1).padStart(3, "0")}`,
    description: "Original disposable description",
    sortOrder: index,
    version: 4,
    mediaAssetId: asset.id,
    type: "avatar_frame" as const,
    status: "active" as const,
  }));
  await database.giftDesign.createMany({ data: designs });
  const last = designs.at(-1);
  assert.ok(last);
  await database.giftGrant.createMany({
    data: [last, ...designs.slice(0, 24)].map((gift, index) => ({
      giftId: gift.id,
      userId: target.id,
      grantedByUserId: actorUserId,
      reason: "Disposable active grant",
      grantedAt: new Date(1_700_000_000_000 + index * 1000),
    })),
  });
  for (const index of [1, 2, 3, 4]) {
    const page = await sharp({
      create: {
        width: 720,
        height: 1080,
        channels: 3,
        background: { r: index * 30, g: 120, b: 60 },
      },
    })
      .png()
      .toBuffer();
    await writeFile(path.join(root, "..", `page-${String(index)}.png`), page);
  }
  await writeFile(path.join(root, "..", "rejected-page.png"), "invalid image");
}

async function seed() {
  const url = new URL(process.env["DATABASE_URL"] ?? "");
  const mediaConfig = getMediaConfig();
  assert.equal(url.host, "127.0.0.1:55819");
  assert.equal(url.pathname, "/fury_phase_one_browser");
  assert.match(mediaConfig.root, /\/fury-phase-one-browser\.[^/]+\/media$/u);
  const database = createDatabaseClient(url.href);
  try {
    assert.equal(await database.user.count(), 0);
    assert.equal(await database.work.count(), 0);
    const passwordHash = await argon2.hash("Disposable-reader-123!");
    for (const [role, names] of [
      [UserRole.ADMIN, administrators],
      [UserRole.USER, readers],
    ] as const) {
      await database.user.createMany({
        data: names.map((name) => ({
          fullName: name,
          email: `${name}@p08.example.test`,
          role,
          status: "ACTIVE",
          emailVerifiedAt: new Date(),
          passwordHash,
        })),
      });
    }
    const { id: actorUserId } = await database.user.findUniqueOrThrow({
      where: { email: "admin@p08.example.test" },
      select: { id: true },
    });
    const category = await database.category.create({
      data: { slug: "disposable-catalog", displayName: "Disposable catalog" },
    });
    const filterCategory = await database.category.create({
      data: { slug: "disposable-filters", displayName: "Disposable filters" },
    });
    const media = new MediaService(
      database,
      new MediaStorage(mediaConfig),
      new ImageProcessor(),
    );
    if (process.argv[2] === "admin")
      await seedAdminControls(
        database,
        media,
        actorUserId,
        passwordHash,
        mediaConfig.root,
      );
    const publications = new PublicationManagementService(database, {
      currentTime: () => new Date(),
      createIdentifier: randomUUID,
    });
    const chapters = new ChapterManagementService(database);
    const works = [
      {
        slug: "p08-proof-manga",
        type: "MANGA",
        numbers: [1, 3],
        title: "p08-proof-manga",
      },
      {
        slug: "p08-proof-novel",
        type: "NOVEL",
        numbers: [2, 4],
        title: "p08-proof-novel",
      },
      ...Array.from({ length: 9 }, (_, index) => ({
        slug: `p08-filter-${String(index)}`,
        type: "NOVEL" as const,
        numbers: [1],
        title: "A same-titled Work",
      })),
    ] as const;
    let image = 0;
    async function upload(mediaClass: "chapter_page" | "work_cover") {
      const source = await sharp({
        create: {
          width: 720,
          height: 1080,
          channels: 3,
          background: { r: ++image, g: 54, b: 92 },
        },
      })
        .png()
        .toBuffer();
      const { asset } = await media.upload({
        actorUserId,
        mediaClass,
        attemptId: randomUUID(),
        source,
        declaredType: "image/png",
        sourceName: `${mediaClass}.png`,
      });
      return { assetId: asset.id };
    }
    for (const [index, entry] of works.entries()) {
      const work = await database.work.create({
        data: {
          id: `0f000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
          slug: entry.slug,
          title: entry.title,
          type: entry.type,
          storyStatus: "ONGOING",
          author: "Disposable author",
          synopsis: "A published Work for the disposable browser regressions.",
          categories: {
            create: {
              categoryId: entry.slug.startsWith("p08-filter-")
                ? filterCategory.id
                : category.id,
            },
          },
        },
      });
      await media.bindReference(actorUserId, {
        ...(await upload("work_cover")),
        targetKind: "work_cover",
        targetId: work.id,
      });
      const ready = await database.work.findUniqueOrThrow({
        where: { id: work.id },
        select: { version: true },
      });
      await publications.publishWork(work.id, {
        expectedVersion: ready.version,
        targetState: "published",
      });
      for (const number of entry.numbers) {
        const representation: Pick<
          CreateChapterBodyDto,
          "pages" | "textContent"
        > =
          entry.type === "MANGA"
            ? {
                pages: [
                  await upload("chapter_page"),
                  await upload("chapter_page"),
                ],
              }
            : {
                textContent: {
                  version: 1,
                  blocks: [
                    {
                      type: "heading",
                      level: 2,
                      text: "Disposable chapter text",
                    },
                  ],
                },
              };
        const chapter = await chapters.createChapter(
          work.id,
          { number, title: "عنوان فصل متطابق", ...representation },
          actorUserId,
        );
        await publications.publishChapter(work.id, chapter.id, {
          expectedVersion: chapter.version,
          targetState: "published",
        });
      }
    }
    console.log(
      "Seeded disposable verified accounts, Works, Chapters and readable media.",
    );
  } finally {
    await database.$disconnect();
  }
}

await seed();
