import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import sharp from "sharp";
import { createDatabaseClient, UserRole, UserStatus } from "@fury/database";

import type { StructuredTextDocument } from "@fury/contracts";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { createMediaConfig } from "../../core/config/media.config.js";
import { mediaSha256 } from "../../infrastructure/media/media-digest.js";
import { MediaStorage } from "../../infrastructure/media/media-storage.js";

import { prepareWorkForPublication } from "../../test-support/content-publication-fixture.test-helper.js";
import {
  ChapterManagementService,
  PublicationManagementService,
  WorkManagementService,
} from "../content/index.js";
import {
  ReaderChapterUnavailableException,
  ReaderContentUnavailableException,
} from "./reader.errors.js";
import { findReaderActivePage } from "./reader.queries.js";
import { ReaderContentService } from "./reader-content.service.js";

const databaseUrl = process.env["DATABASE_URL"];
if (databaseUrl === undefined) {
  throw new Error("The Testcontainers DATABASE_URL was not provided.");
}

const database = createDatabaseClient(databaseUrl);
const works = new WorkManagementService(database);
const chapters = new ChapterManagementService(database);
const publications = new PublicationManagementService(database, {
  currentTime: () => new Date(),
  createIdentifier: randomUUID,
});
const mediaFixtureRoot = mkdtempSync(
  join(tmpdir(), "fury-reader-content-media-"),
);
const mediaRoot = join(mediaFixtureRoot, "persistent");
mkdirSync(mediaRoot);
const storage = new MediaStorage(createMediaConfig(mediaRoot));
const content = new ReaderContentService(database, storage);

const resetReaderFixture = async (): Promise<void> => {
  await database.$executeRawUnsafe(
    "TRUNCATE admin_user_notes, user_status_events, support_submissions, community_command_receipts, community_moderation_events, community_comment_reports, community_comment_likes, community_comments, media_reference_events, media_references, upload_attempts, gift_bulk_targets, gift_bulk_operations, starter_gift_receipts, gift_grant_commands, gift_grants, user_appearance_selections, account_appearance_slots, account_avatar_bindings, gift_designs, media_assets, publication_events, chapter_pages, chapters, work_tags, work_categories, categories, bookmarks, work_ratings, reading_progress, chapter_opens, works, refresh_tokens, notifications, users",
  );
};

const createAdmin = async (): Promise<string> => {
  const admin = await database.user.create({
    data: {
      email: `reader-admin-${randomUUID()}@reader.example`,
      passwordHash: "test-only-hash",
      fullName: "Reader Admin",
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
      emailVerifiedAt: new Date(),
    },
  });
  return admin.id;
};

const createReader = async (): Promise<string> => {
  const reader = await database.user.create({
    data: {
      email: `reader-user-${randomUUID()}@reader.example`,
      passwordHash: "test-only-hash",
      fullName: "Reader User",
      role: UserRole.USER,
      status: UserStatus.ACTIVE,
      emailVerifiedAt: new Date(),
    },
  });
  return reader.id;
};

const createPageAsset = async (actorUserId: string): Promise<string> => {
  const asset = await database.mediaAsset.create({
    data: {
      mediaClass: "CHAPTER_PAGE",
      scope: "ADMIN",
      uploadedByUserId: actorUserId,
      relativeKey: `reader-page-${randomUUID()}`,
      contentType: "image/webp",
      byteLength: 2048,
      width: 800,
      height: 1200,
      sha256: "a".repeat(64),
      status: "AVAILABLE",
      availableAt: new Date(),
    },
  });
  return asset.id;
};

const createPublishedWork = async (
  actorUserId: string,
  type: "manga" | "text-story",
): Promise<{ id: string; slug: string }> => {
  const work = await works.createWork(
    {
      title: "Reader Work",
      slug: `reader-${randomUUID()}`,
      type,
      storyStatus: "ongoing",
    },
    actorUserId,
  );
  await prepareWorkForPublication(database, work.id);
  const prepared = await works.getWork(work.id);
  await publications.publishWork(work.id, {
    expectedVersion: prepared.version,
    targetState: "published",
  });
  return { id: work.id, slug: work.slug };
};

const publishPageAsset = async (
  actorUserId: string,
  bytes: Buffer,
  width: number,
  height: number,
): Promise<string> => {
  const asset = await database.mediaAsset.create({
    data: {
      mediaClass: "CHAPTER_PAGE",
      scope: "ADMIN",
      uploadedByUserId: actorUserId,
      relativeKey: `reader-content-page-${randomUUID()}`,
      contentType: "image/webp",
      byteLength: bytes.length,
      width,
      height,
      sha256: mediaSha256(bytes),
      status: "AVAILABLE",
      availableAt: new Date(),
    },
  });
  await storage.stage(asset.id, bytes);
  await storage.publish(asset.id);
  return asset.id;
};

const readPageIds = async (chapterId: string): Promise<string[]> => {
  const pages = await database.chapterPage.findMany({
    where: { chapterId },
    orderBy: [{ position: "asc" }, { id: "asc" }],
  });
  return pages.map((page) => page.id);
};

const readFirstPageId = async (chapterId: string): Promise<string> => {
  const [pageId] = await readPageIds(chapterId);
  if (pageId === undefined) {
    throw new Error("The Chapter owns no page.");
  }
  return pageId;
};

const createPublishedIllustratedChapter = async (
  workId: string,
  actorUserId: string,
  number: number,
  ...preparedAssetIds: string[]
): Promise<{ id: string }> => {
  const assetIds =
    preparedAssetIds.length > 0
      ? preparedAssetIds
      : [await createPageAsset(actorUserId)];
  const chapter = await chapters.createChapter(
    workId,
    {
      number,
      title: `Reader Chapter ${String(number)}`,
      pages: assetIds.map((assetId) => ({ assetId })),
    },
    actorUserId,
  );
  await publications.publishChapter(workId, chapter.id, {
    expectedVersion: 0,
    targetState: "published",
  });
  return { id: chapter.id };
};

const createPublishedTextChapter = async (
  workId: string,
  actorUserId: string,
  number: number,
  document: StructuredTextDocument = {
    version: 1,
    blocks: [
      { type: "heading", level: 2, text: "مقدمة" },
      { type: "paragraph", content: [{ text: "محتوى الفقرة الأولى." }] },
    ],
  },
): Promise<{ id: string }> => {
  const chapter = await chapters.createChapter(
    workId,
    {
      number,
      title: `Reader Chapter ${String(number)}`,
      textContent: document,
    },
    actorUserId,
  );
  await publications.publishChapter(workId, chapter.id, {
    expectedVersion: 0,
    targetState: "published",
  });
  return { id: chapter.id };
};

describe("ReaderContentService with PostgreSQL", () => {
  beforeEach(async () => {
    await resetReaderFixture();
  });

  afterAll(async () => {
    await resetReaderFixture();
    await database.$disconnect();
    rmSync(mediaFixtureRoot, { recursive: true, force: true });
  });

  it("describes an eligible illustrated Chapter with its ordered page facts", async () => {
    const adminId = await createAdmin();
    const readerId = await createReader();
    const work = await createPublishedWork(adminId, "manga");
    const chapter = await createPublishedIllustratedChapter(
      work.id,
      adminId,
      1,
    );

    const descriptor = await content.getChapterDescriptor(
      readerId,
      work.slug,
      1,
    );

    expect(descriptor.workSlug).toBe(work.slug);
    expect(descriptor.chapterId).toBe(chapter.id);
    expect(descriptor.chapterNumber).toBe(1);
    expect(descriptor.chapterTitle).toBe("Reader Chapter 1");
    expect(descriptor.workType).toBe("manga");
    expect(descriptor.contentToken).toMatch(/^[0-9a-f]{64}$/u);
    expect(descriptor.previousChapter).toBeNull();
    expect(descriptor.nextChapter).toBeNull();

    expect(descriptor.content.contentType).toBe("illustrated");
    if (descriptor.content.contentType !== "illustrated") return;
    expect(descriptor.content.pages).toHaveLength(1);
    const page = descriptor.content.pages[0];
    expect(page?.width).toBe(800);
    expect(page?.height).toBe(1200);
    expect(page?.byteLength).toBe(2048);
    expect(page?.pageId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u,
    );
  });

  it("projects every approved P04 text type from persisted content", async () => {
    const adminId = await createAdmin();
    const readerId = await createReader();
    const work = await createPublishedWork(adminId, "text-story");
    const approvedDocument: StructuredTextDocument = {
      version: 1,
      blocks: [
        { type: "heading", level: 2, text: "عنوان二级" },
        { type: "heading", level: 3, text: "عنوان三级" },
        {
          type: "paragraph",
          content: [
            { text: "نص عادي " },
            { text: "مهم", bold: true },
            { text: " ومائل", italic: true },
            { text: " ورابط", href: "/api/v1/content/works/example-work" },
          ],
        },
        { type: "list", ordered: true, items: ["عنصر أول", "عنصر ثانٍ"] },
        { type: "list", ordered: false, items: ["عنصر ثالث"] },
      ],
    };
    const chapter = await createPublishedTextChapter(
      work.id,
      adminId,
      1,
      approvedDocument,
    );

    const descriptor = await content.getChapterDescriptor(
      readerId,
      work.slug,
      1,
    );

    expect(descriptor.chapterId).toBe(chapter.id);
    expect(descriptor.content.contentType).toBe("text");
    if (descriptor.content.contentType !== "text") return;

    // Every approved block and inline type survives the projection unchanged.
    expect(descriptor.content.document).toEqual(approvedDocument);
    expect(descriptor.content.blocks).toHaveLength(
      approvedDocument.blocks.length,
    );
    expect(descriptor.content.blocks.map((block) => block.index)).toEqual([
      0, 1, 2, 3, 4,
    ]);
    expect(
      descriptor.content.blocks.every((block) =>
        /^[0-9a-f]{64}$/u.test(block.digest),
      ),
    ).toBe(true);

    // No quote, embedded image or raw markup format is present.
    const serialized = JSON.stringify(descriptor.content.document);
    expect(serialized).not.toContain('"type":"quote"');
    expect(serialized).not.toContain('"type":"image"');
    expect(serialized).not.toContain('"src"');

    // The content token and the document digest identify the same content.
    expect(descriptor.contentToken).toBe(descriptor.content.documentDigest);
  });

  it("serves no content for a persisted document with an unsupported format", async () => {
    const adminId = await createAdmin();
    const readerId = await createReader();
    const work = await createPublishedWork(adminId, "text-story");
    const chapter = await createPublishedTextChapter(work.id, adminId, 1);

    // The authoring path refuses an unsupported format, so the persisted
    // document is replaced directly to prove the reader never serves one.
    await database.chapter.update({
      where: { id: chapter.id },
      data: {
        textContent: {
          version: 1,
          blocks: [{ type: "quote", text: "اقتباس غير مدعوم" }],
        },
      },
    });

    await expect(
      content.getChapterDescriptor(readerId, work.slug, 1),
    ).rejects.toBeInstanceOf(ReaderChapterUnavailableException);
  });

  it("describes an eligible text Chapter with the canonical document and its digests", async () => {
    const adminId = await createAdmin();
    const readerId = await createReader();
    const work = await createPublishedWork(adminId, "text-story");
    const chapter = await createPublishedTextChapter(work.id, adminId, 1);

    const descriptor = await content.getChapterDescriptor(
      readerId,
      work.slug,
      1,
    );

    expect(descriptor.chapterId).toBe(chapter.id);
    expect(descriptor.content.contentType).toBe("text");
    if (descriptor.content.contentType !== "text") return;
    expect(descriptor.content.document).toEqual({
      version: 1,
      blocks: [
        { type: "heading", level: 2, text: "مقدمة" },
        { type: "paragraph", content: [{ text: "محتوى الفقرة الأولى." }] },
      ],
    });
    expect(descriptor.content.documentDigest).toMatch(/^[0-9a-f]{64}$/u);
    expect(descriptor.content.blocks).toHaveLength(2);
    expect(descriptor.content.blocks[0]?.index).toBe(0);
    expect(descriptor.content.blocks[0]?.digest).toMatch(/^[0-9a-f]{64}$/u);
  });

  it("gives the eligible neighbours in canonical order and skips a numbering gap", async () => {
    const adminId = await createAdmin();
    const readerId = await createReader();
    const work = await createPublishedWork(adminId, "manga");
    await createPublishedIllustratedChapter(work.id, adminId, 1);
    const third = await createPublishedIllustratedChapter(work.id, adminId, 3);
    await publications.publishChapter(work.id, third.id, {
      expectedVersion: 1,
      targetState: "draft",
    });
    await createPublishedIllustratedChapter(work.id, adminId, 4);

    const descriptor = await content.getChapterDescriptor(
      readerId,
      work.slug,
      1,
    );

    expect(descriptor.nextChapter).toEqual({
      chapterNumber: 4,
      title: "Reader Chapter 4",
    });
    expect(descriptor.previousChapter).toBeNull();
  });

  it("carries no storage path, asset key or unrelated draft in the descriptor", async () => {
    const adminId = await createAdmin();
    const readerId = await createReader();
    const work = await createPublishedWork(adminId, "manga");
    await createPublishedIllustratedChapter(work.id, adminId, 1);
    const draft = await createPublishedIllustratedChapter(work.id, adminId, 2);
    await publications.publishChapter(work.id, draft.id, {
      expectedVersion: 1,
      targetState: "draft",
    });

    const descriptor = await content.getChapterDescriptor(
      readerId,
      work.slug,
      1,
    );
    const serialized = JSON.stringify(descriptor);

    expect(serialized).not.toContain("relativeKey");
    expect(serialized).not.toContain("reader-page-");
    expect(serialized).not.toContain("Reader Chapter 2");
    expect(serialized).not.toContain("storagePath");
    expect(serialized).not.toContain("acceptedOrder");
  });

  it("delivers the stored bytes and the real geometry of an active page", async () => {
    const adminId = await createAdmin();
    const readerId = await createReader();
    const work = await createPublishedWork(adminId, "manga");
    const source = await sharp({
      create: { width: 600, height: 900, channels: 3, background: "blue" },
    })
      .webp()
      .toBuffer();
    const assetId = await publishPageAsset(adminId, source, 600, 900);
    const chapter = await createPublishedIllustratedChapter(
      work.id,
      adminId,
      1,
      assetId,
    );
    const pageId = await readFirstPageId(chapter.id);

    const delivered = await content.getPageContent(
      readerId,
      work.slug,
      1,
      pageId,
      assetId,
    );

    expect(delivered.bytes.equals(source)).toBe(true);
    expect(delivered.byteLength).toBe(source.length);
    expect(delivered.contentType).toBe("image/webp");
    expect(delivered.assetId).toBe(assetId);

    const geometry = await sharp(delivered.bytes).metadata();
    expect(geometry.width).toBe(600);
    expect(geometry.height).toBe(900);
  });

  it("denies a retired page of an otherwise eligible Chapter", async () => {
    const adminId = await createAdmin();
    const readerId = await createReader();
    const work = await createPublishedWork(adminId, "manga");
    const source = await sharp({
      create: { width: 600, height: 900, channels: 3, background: "blue" },
    })
      .webp()
      .toBuffer();
    const firstAssetId = await publishPageAsset(adminId, source, 600, 900);
    const secondAssetId = await publishPageAsset(adminId, source, 600, 900);
    const chapter = await createPublishedIllustratedChapter(
      work.id,
      adminId,
      1,
      firstAssetId,
      secondAssetId,
    );
    const [firstPageId, secondPageId] = await readPageIds(chapter.id);
    if (firstPageId === undefined || secondPageId === undefined) {
      throw new Error("Both page identities are required.");
    }

    await database.chapterPage.update({
      where: { id: secondPageId },
      data: { retiredAt: new Date() },
    });

    await expect(
      content.getPageContent(
        readerId,
        work.slug,
        1,
        secondPageId,
        secondAssetId,
      ),
    ).rejects.toBeInstanceOf(ReaderChapterUnavailableException);

    const delivered = await content.getPageContent(
      readerId,
      work.slug,
      1,
      firstPageId,
      firstAssetId,
    );
    expect(delivered.assetId).toBe(firstAssetId);
  });

  it("denies a page that belongs to another Chapter", async () => {
    const adminId = await createAdmin();
    const readerId = await createReader();
    const work = await createPublishedWork(adminId, "manga");
    const source = await sharp({
      create: { width: 600, height: 900, channels: 3, background: "blue" },
    })
      .webp()
      .toBuffer();
    const firstAssetId = await publishPageAsset(adminId, source, 600, 900);
    const secondAssetId = await publishPageAsset(adminId, source, 600, 900);
    const firstChapter = await createPublishedIllustratedChapter(
      work.id,
      adminId,
      1,
      firstAssetId,
    );
    const secondChapter = await createPublishedIllustratedChapter(
      work.id,
      adminId,
      2,
      secondAssetId,
    );
    const foreignPageId = (await readPageIds(secondChapter.id))[0];
    if (foreignPageId === undefined)
      throw new Error("The foreign page identity is required.");

    await expect(
      content.getPageContent(
        readerId,
        work.slug,
        1,
        foreignPageId,
        secondAssetId,
      ),
    ).rejects.toBeInstanceOf(ReaderChapterUnavailableException);
    expect(firstChapter.id).not.toBe(secondChapter.id);
  });

  it("delivers the current binding after a reference was replaced", async () => {
    const adminId = await createAdmin();
    const readerId = await createReader();
    const work = await createPublishedWork(adminId, "manga");
    const source = await sharp({
      create: { width: 600, height: 900, channels: 3, background: "blue" },
    })
      .webp()
      .toBuffer();
    const originalAssetId = await publishPageAsset(adminId, source, 600, 900);
    const chapter = await createPublishedIllustratedChapter(
      work.id,
      adminId,
      1,
      originalAssetId,
    );
    const pageId = (await readPageIds(chapter.id))[0];
    if (pageId === undefined) throw new Error("The page identity is required.");

    const replacementSource = await sharp({
      create: { width: 600, height: 900, channels: 3, background: "red" },
    })
      .webp()
      .toBuffer();
    const replacementAssetId = await publishPageAsset(
      adminId,
      replacementSource,
      600,
      900,
    );
    await database.$transaction([
      database.mediaReference.updateMany({
        where: {
          assetId: originalAssetId,
          chapterPageId: pageId,
          retiredAt: null,
        },
        data: { retiredAt: new Date() },
      }),
      database.mediaReference.create({
        data: {
          assetId: replacementAssetId,
          chapterPageId: pageId,
          slot: "CHAPTER_PAGE",
        },
      }),
    ]);

    const delivered = await content.getPageContent(
      readerId,
      work.slug,
      1,
      pageId,
      replacementAssetId,
    );
    expect(delivered.assetId).toBe(replacementAssetId);
    expect(delivered.bytes.equals(replacementSource)).toBe(true);
    expect(delivered.bytes.equals(source)).toBe(false);
  });

  it("does not resolve a page whose referenced asset was withdrawn", async () => {
    const adminId = await createAdmin();
    const work = await createPublishedWork(adminId, "manga");
    const source = await sharp({
      create: { width: 600, height: 900, channels: 3, background: "blue" },
    })
      .webp()
      .toBuffer();
    const assetId = await publishPageAsset(adminId, source, 600, 900);
    const chapter = await database.chapter.create({
      data: {
        workId: work.id,
        number: 1,
        title: "Reader Chapter 1",
        contentType: "ILLUSTRATED",
      },
    });
    const page = await database.$transaction(async (transaction) => {
      const created = await transaction.chapterPage.create({
        data: { chapterId: chapter.id, position: 1 },
      });
      await transaction.mediaReference.create({
        data: {
          assetId,
          chapterPageId: created.id,
          slot: "CHAPTER_PAGE",
        },
      });
      return created;
    });

    const before = await findReaderActivePage(database, chapter.id, page.id);
    expect(before?.asset.id).toBe(assetId);

    await database.mediaAsset.update({
      where: { id: assetId },
      data: { status: "UNAVAILABLE" },
    });

    const after = await findReaderActivePage(database, chapter.id, page.id);
    expect(after).toBeNull();
  });

  it("reports unavailable content for a missing and for a corrupt stored file", async () => {
    const adminId = await createAdmin();
    const readerId = await createReader();
    const work = await createPublishedWork(adminId, "manga");
    const source = await sharp({
      create: { width: 600, height: 900, channels: 3, background: "blue" },
    })
      .webp()
      .toBuffer();
    const assetId = await publishPageAsset(adminId, source, 600, 900);
    const chapter = await createPublishedIllustratedChapter(
      work.id,
      adminId,
      1,
      assetId,
    );
    const pageId = await readFirstPageId(chapter.id);

    await storage.remove(assetId);
    await expect(
      content.getPageContent(readerId, work.slug, 1, pageId, assetId),
    ).rejects.toBeInstanceOf(ReaderContentUnavailableException);

    const corrupt = await sharp({
      create: { width: 600, height: 900, channels: 3, background: "green" },
    })
      .webp()
      .toBuffer();
    await storage.stage(assetId, corrupt);
    await storage.publish(assetId);
    writeFileSync(join(mediaRoot, `${assetId}.bin`), corrupt);

    await expect(
      content.getPageContent(readerId, work.slug, 1, pageId, assetId),
    ).rejects.toBeInstanceOf(ReaderContentUnavailableException);
  });

  it("denies an unknown Work, an unknown Chapter and an unpublished Chapter alike", async () => {
    const adminId = await createAdmin();
    const readerId = await createReader();
    const work = await createPublishedWork(adminId, "manga");
    const unpublished = await createPublishedIllustratedChapter(
      work.id,
      adminId,
      1,
    );
    await publications.publishChapter(work.id, unpublished.id, {
      expectedVersion: 1,
      targetState: "draft",
    });

    await expect(
      content.getChapterDescriptor(readerId, "missing-work", 1),
    ).rejects.toBeInstanceOf(ReaderChapterUnavailableException);
    await expect(
      content.getChapterDescriptor(readerId, work.slug, 9),
    ).rejects.toBeInstanceOf(ReaderChapterUnavailableException);
    await expect(
      content.getChapterDescriptor(readerId, work.slug, 1),
    ).rejects.toBeInstanceOf(ReaderChapterUnavailableException);
  });

  it("denies an account that is not currently active and verified", async () => {
    const adminId = await createAdmin();
    const work = await createPublishedWork(adminId, "manga");
    await createPublishedIllustratedChapter(work.id, adminId, 1);

    const unverified = await database.user.create({
      data: {
        email: `reader-unverified-${randomUUID()}@reader.example`,
        passwordHash: "test-only-hash",
        fullName: "Reader Unverified",
        role: UserRole.USER,
        status: UserStatus.PENDING_VERIFICATION,
        emailVerifiedAt: null,
      },
    });
    const suspended = await database.user.create({
      data: {
        email: `reader-suspended-${randomUUID()}@reader.example`,
        passwordHash: "test-only-hash",
        fullName: "Reader Suspended",
        role: UserRole.USER,
        status: UserStatus.SUSPENDED,
        emailVerifiedAt: new Date(),
      },
    });

    await expect(
      content.getChapterDescriptor(unverified.id, work.slug, 1),
    ).rejects.toThrow(/account is unavailable/iu);
    await expect(
      content.getChapterDescriptor(suspended.id, work.slug, 1),
    ).rejects.toThrow(/account is unavailable/iu);
  });
});
