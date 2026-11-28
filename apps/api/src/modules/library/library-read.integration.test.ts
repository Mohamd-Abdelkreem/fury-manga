import { createDatabaseClient } from "@fury/database";
import { libraryListQuerySchema } from "@fury/contracts";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { UnauthorizedException } from "../../core/errors/unauthorized.error.js";
import { prepareWorkForPublication } from "../../test-support/content-publication-fixture.test-helper.js";
import {
  ChapterManagementService,
  PublicationManagementService,
  WorkManagementService,
} from "../content/index.js";
import { GiftGrantService } from "../gifts/gift-grant.service.js";
import { NotificationService } from "../notifications/notification.service.js";
import { LibraryWorkUnavailableException } from "./library.errors.js";
import { LibraryReadService } from "./library-read.service.js";
import { LibraryService } from "./library.service.js";
import type { LibrarySelection } from "./library.types.js";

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
let clock = new Date("2026-11-02T10:00:00.000Z");
const library = new LibraryService(database, {
  currentTime: () => new Date(clock),
});
const reads = new LibraryReadService(database);

const fixtureUserIds: string[] = [];
const fixtureActorIds: string[] = [];
let chapterActorId: string;

beforeAll(async () => {
  chapterActorId = randomUUID();
  fixtureUserIds.push(chapterActorId);
  await database.user.create({
    data: {
      id: chapterActorId,
      email: `library-chapter-${chapterActorId}@example.test`,
      fullName: "Library Chapter Admin",
      passwordHash: "test-hash",
      role: "ADMIN",
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
    },
  });
});

const selectionFor = (query: Record<string, unknown> = {}): LibrarySelection =>
  libraryListQuerySchema.parse(query);

const createPageAsset = async (): Promise<string> => {
  const asset = await database.mediaAsset.create({
    data: {
      mediaClass: "CHAPTER_PAGE",
      scope: "ADMIN",
      uploadedByUserId: chapterActorId,
      relativeKey: `library-${randomUUID()}`,
      contentType: "image/webp",
      byteLength: 100,
      width: 10,
      height: 10,
      sha256: "a".repeat(64),
      status: "AVAILABLE",
      availableAt: new Date(),
    },
  });
  return asset.id;
};

const createReader = async (): Promise<string> => {
  const id = randomUUID();
  fixtureUserIds.push(id);
  await database.user.create({
    data: {
      id,
      email: `reader-${id}@example.test`,
      fullName: "Library Reader",
      passwordHash: "test-hash",
      role: "USER",
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
    },
  });
  return id;
};

const createEligibleWork = async (
  type: "manga" | "text-story" = "manga",
): Promise<{
  id: string;
  slug: string;
}> => {
  const work = await works.createWork({
    title: "Library Read Work",
    slug: `library-read-${randomUUID()}`,
    type,
    storyStatus: "ongoing",
  });
  fixtureActorIds.push(await prepareWorkForPublication(database, work.id));
  await publications.publishWork(work.id, {
    expectedVersion: 0,
    targetState: "published",
  });
  return { id: work.id, slug: work.slug };
};

afterAll(async () => {
  await truncateOwnedFixtures();
  await database.user.deleteMany({
    where: { id: { in: [...fixtureUserIds, ...fixtureActorIds] } },
  });
  await database.$disconnect();
});

const truncateOwnedFixtures = async (): Promise<void> => {
  await database.$executeRawUnsafe(
    "TRUNCATE community_command_receipts, community_moderation_events, community_comment_reports, community_comment_likes, community_comments, media_reference_events, media_references, upload_attempts, gift_bulk_targets, gift_bulk_operations, starter_gift_receipts, gift_grant_commands, gift_grants, user_appearance_selections, account_appearance_slots, account_avatar_bindings, gift_designs, notifications, media_assets, publication_events, chapter_pages, chapters, work_tags, work_categories, categories, bookmarks, work_ratings, reading_progress, chapter_opens, works",
  );
};

describe("LibraryReadService personal state with PostgreSQL", () => {
  beforeEach(async () => {
    clock = new Date("2026-11-02T10:00:00.000Z");
    await truncateOwnedFixtures();
  });

  it("resolves a published slug to the stable Work UUID with the caller's own relations", async () => {
    const readerId = await createReader();
    const work = await createEligibleWork();
    await library.saveBookmark(readerId, work.id);
    await database.workRating.create({
      data: { userId: readerId, workId: work.id, score: 4 },
    });

    const state = await reads.getWorkStateBySlug(readerId, work.slug);
    expect(state).toEqual({
      workId: work.id,
      availability: "available",
      bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
      rating: { score: 4 },
    });
  });

  it("resolves a published slug without any owned relation", async () => {
    const readerId = await createReader();
    const work = await createEligibleWork();

    const state = await reads.getWorkStateBySlug(readerId, work.slug);
    expect(state).toEqual({
      workId: work.id,
      availability: "available",
      bookmark: null,
      rating: null,
    });
  });

  it("reports the same unknown state for an unknown, known and cross-owner Work ID", async () => {
    const readerId = await createReader();
    const otherReaderId = await createReader();
    const work = await createEligibleWork();
    await library.saveBookmark(otherReaderId, work.id);

    const unknownWork = await reads.getWorkStateById(readerId, randomUUID());
    const knownWork = await reads.getWorkStateById(readerId, work.id);
    const crossOwnerWork = await reads.getWorkStateById(readerId, work.id);

    const expected = {
      availability: "unknown",
      bookmark: null,
      rating: null,
    };
    expect(unknownWork.availability).toBe("unknown");
    expect(unknownWork.bookmark).toBeNull();
    expect(unknownWork.rating).toBeNull();
    expect(unknownWork.workId).toEqual(expect.any(String));
    expect(knownWork).toEqual({ ...expected, workId: work.id });
    expect(crossOwnerWork).toEqual({ ...expected, workId: work.id });
    expect(Object.keys(unknownWork).toSorted()).toEqual([
      "availability",
      "bookmark",
      "rating",
      "workId",
    ]);
  });

  it("keeps an owned relation available while the Work is public and unavailable after withdrawal", async () => {
    const readerId = await createReader();
    const work = await createEligibleWork();
    await library.saveBookmark(readerId, work.id);

    const available = await reads.getWorkStateById(readerId, work.id);
    expect(available).toEqual({
      workId: work.id,
      availability: "available",
      bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
      rating: null,
    });

    await publications.publishWork(work.id, {
      expectedVersion: 1,
      targetState: "draft",
    });

    const unavailable = await reads.getWorkStateById(readerId, work.id);
    expect(unavailable).toEqual({
      workId: work.id,
      availability: "unavailable",
      bookmark: { savedAt: "2026-11-02T10:00:00.000Z" },
      rating: null,
    });
    expect(Object.keys(unavailable).toSorted()).toEqual([
      "availability",
      "bookmark",
      "rating",
      "workId",
    ]);
  });

  it("refuses a slug state for a Work that is not publicly eligible", async () => {
    const readerId = await createReader();
    const work = await works.createWork({
      title: "Library Draft Read",
      slug: `library-draft-read-${randomUUID()}`,
      type: "manga",
      storyStatus: "ongoing",
    });
    fixtureActorIds.push(await prepareWorkForPublication(database, work.id));

    await expect(
      reads.getWorkStateBySlug(readerId, work.slug),
    ).rejects.toBeInstanceOf(LibraryWorkUnavailableException);
    await expect(
      reads.getWorkStateBySlug(readerId, `missing-${randomUUID()}`),
    ).rejects.toBeInstanceOf(LibraryWorkUnavailableException);
  });

  it("refuses a personal state read from an account that is no longer active", async () => {
    const readerId = await createReader();
    const work = await createEligibleWork();
    await database.user.update({
      where: { id: readerId },
      data: { status: "SUSPENDED" },
    });

    await expect(
      reads.getWorkStateById(readerId, work.id),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});

describe("LibraryReadService public rating aggregate with PostgreSQL", () => {
  beforeEach(async () => {
    clock = new Date("2026-11-02T10:00:00.000Z");
    await truncateOwnedFixtures();
  });

  it("reports a null mean for a Work with no votes", async () => {
    const work = await createEligibleWork();

    const summary = await reads.getPublicRatingSummary(work.slug);
    expect(summary).toEqual({
      workSlug: work.slug,
      aggregate: { count: 0, average: null },
    });
  });

  it("reports the count and mean of the retained votes from one snapshot", async () => {
    const firstReaderId = await createReader();
    const secondReaderId = await createReader();
    const work = await createEligibleWork();
    await database.workRating.create({
      data: { userId: firstReaderId, workId: work.id, score: 1 },
    });
    await database.workRating.create({
      data: { userId: secondReaderId, workId: work.id, score: 5 },
    });

    const summary = await reads.getPublicRatingSummary(work.slug);
    expect(summary).toEqual({
      workSlug: work.slug,
      aggregate: { count: 2, average: 3 },
    });
  });

  it("keeps a vote owned by a suspended account in the aggregate", async () => {
    const readerId = await createReader();
    const work = await createEligibleWork();
    await database.workRating.create({
      data: { userId: readerId, workId: work.id, score: 4 },
    });
    await database.user.update({
      where: { id: readerId },
      data: { status: "SUSPENDED" },
    });

    const summary = await reads.getPublicRatingSummary(work.slug);
    expect(summary).toEqual({
      workSlug: work.slug,
      aggregate: { count: 1, average: 4 },
    });
  });

  it("reports the same not-found outcome for an unknown or withdrawn Work", async () => {
    const work = await createEligibleWork();
    await database.workRating.create({
      data: {
        userId: await createReader(),
        workId: work.id,
        score: 4,
      },
    });
    await publications.publishWork(work.id, {
      expectedVersion: 1,
      targetState: "draft",
    });

    await expect(
      reads.getPublicRatingSummary(work.slug),
    ).rejects.toBeInstanceOf(LibraryWorkUnavailableException);
    await expect(
      reads.getPublicRatingSummary(`missing-${randomUUID()}`),
    ).rejects.toBeInstanceOf(LibraryWorkUnavailableException);
  });

  it("never exposes a Work identifier, a personal rating or a rater identity", async () => {
    const readerId = await createReader();
    const work = await createEligibleWork();
    await database.workRating.create({
      data: { userId: readerId, workId: work.id, score: 5 },
    });

    const summary = await reads.getPublicRatingSummary(work.slug);
    expect(Object.keys(summary).toSorted()).toEqual(["aggregate", "workSlug"]);
    expect(Object.keys(summary.aggregate).toSorted()).toEqual([
      "average",
      "count",
    ]);
    expect(JSON.stringify(summary)).not.toContain(work.id);
    expect(JSON.stringify(summary)).not.toContain(readerId);
  });
});

const createEligibleWorkWithTitle = async (
  title: string,
): Promise<{
  id: string;
  slug: string;
}> => {
  const work = await works.createWork({
    title,
    slug: `library-titled-${randomUUID()}`,
    type: "manga",
    storyStatus: "ongoing",
  });
  fixtureActorIds.push(await prepareWorkForPublication(database, work.id));
  await publications.publishWork(work.id, {
    expectedVersion: 0,
    targetState: "published",
  });
  return { id: work.id, slug: work.slug };
};

describe("LibraryReadService library list with PostgreSQL", () => {
  beforeEach(async () => {
    clock = new Date("2026-11-02T10:00:00.000Z");
    await truncateOwnedFixtures();
  });

  it("lists a fixed page of saved Works with saved dates and the latest eligible Chapter", async () => {
    const readerId = await createReader();
    const work = await createEligibleWork();
    const assetId = await createPageAsset();
    const firstChapter = await chapters.createChapter(
      work.id,
      { number: 1, title: "Library Chapter One", pages: [{ assetId }] },
      chapterActorId,
    );
    const secondChapter = await chapters.createChapter(
      work.id,
      {
        number: 2,
        title: "Library Chapter Two",
        pages: [{ assetId: await createPageAsset() }],
      },
      chapterActorId,
    );
    await publications.publishChapter(work.id, firstChapter.id, {
      expectedVersion: 0,
      targetState: "published",
    });
    await publications.publishChapter(work.id, secondChapter.id, {
      expectedVersion: 0,
      targetState: "published",
    });
    await library.saveBookmark(readerId, work.id);

    const list = await reads.listBookmarks(readerId, selectionFor());
    expect(list.pagination).toEqual({
      page: 1,
      limit: 25,
      total: 1,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    });
    expect(list.items).toHaveLength(1);
    expect(list.items[0]).toMatchObject({
      availability: "available",
      workId: work.id,
      savedAt: "2026-11-02T10:00:00.000Z",
      work: {
        slug: work.slug,
        title: "Library Read Work",
        type: "manga",
        storyStatus: "ongoing",
        coverPath: `/api/v1/content/works/${work.slug}/cover`,
      },
      latestChapter: {
        number: 2,
        title: "Library Chapter Two",
        contentType: "illustrated",
      },
    });
  });

  it("reports the whole personal totals rather than the filtered count", async () => {
    const readerId = await createReader();
    const illustrated = await createEligibleWork("manga");
    const text = await createEligibleWork("text-story");
    await library.saveBookmark(readerId, illustrated.id);
    await library.saveBookmark(readerId, text.id);

    const list = await reads.listBookmarks(
      readerId,
      selectionFor({ contentType: "illustrated" }),
    );
    expect(list.pagination.total).toBe(1);
    expect(list.totals).toEqual({
      bookmarkCount: 2,
      availableIllustratedCount: 1,
      availableTextCount: 1,
      unavailableCount: 0,
    });
  });

  it("counts an unavailable saved Work in the totals but not in an available filter", async () => {
    const readerId = await createReader();
    const available = await createEligibleWork("manga");
    const withdrawn = await createEligibleWork("manga");
    await library.saveBookmark(readerId, available.id);
    await library.saveBookmark(readerId, withdrawn.id);
    await publications.publishWork(withdrawn.id, {
      expectedVersion: 1,
      targetState: "draft",
    });

    const list = await reads.listBookmarks(readerId, selectionFor());
    expect(list.pagination.total).toBe(2);
    expect(list.totals).toEqual({
      bookmarkCount: 2,
      availableIllustratedCount: 1,
      availableTextCount: 0,
      unavailableCount: 1,
    });

    const filtered = await reads.listBookmarks(
      readerId,
      selectionFor({ status: "unavailable" }),
    );
    expect(filtered.pagination.total).toBe(1);
    expect(filtered.items).toHaveLength(1);
    expect(filtered.items[0]).toMatchObject({
      availability: "unavailable",
      workId: withdrawn.id,
    });
    expect(Object.keys(filtered.items[0] ?? {}).toSorted()).toEqual([
      "availability",
      "savedAt",
      "workId",
    ]);
  });

  it("excludes unavailable entries from a title search and a family filter", async () => {
    const readerId = await createReader();
    const available = await createEligibleWork("manga");
    const withdrawn = await createEligibleWork("manga");
    await library.saveBookmark(readerId, available.id);
    await library.saveBookmark(readerId, withdrawn.id);
    await publications.publishWork(withdrawn.id, {
      expectedVersion: 1,
      targetState: "draft",
    });

    const searched = await reads.listBookmarks(
      readerId,
      selectionFor({ q: "Library Read Work" }),
    );
    expect(searched.pagination.total).toBe(1);
    expect(searched.items.map(({ workId }) => workId)).toEqual([available.id]);

    const textFamily = await reads.listBookmarks(
      readerId,
      selectionFor({ contentType: "text" }),
    );
    expect(textFamily.pagination.total).toBe(0);
    expect(textFamily.items).toEqual([]);
  });

  it("returns truthful empty metadata for an empty library and for an out-of-range page", async () => {
    const readerId = await createReader();

    const empty = await reads.listBookmarks(readerId, selectionFor());
    expect(empty.items).toEqual([]);
    expect(empty.pagination).toEqual({
      page: 1,
      limit: 25,
      total: 0,
      totalPages: 0,
      hasNextPage: false,
      hasPreviousPage: false,
    });
    expect(empty.totals).toEqual({
      bookmarkCount: 0,
      availableIllustratedCount: 0,
      availableTextCount: 0,
      unavailableCount: 0,
    });

    const work = await createEligibleWork();
    await library.saveBookmark(readerId, work.id);
    const outOfRange = await reads.listBookmarks(
      readerId,
      selectionFor({ page: 9 }),
    );
    expect(outOfRange.items).toEqual([]);
    expect(outOfRange.pagination).toEqual({
      page: 9,
      limit: 25,
      total: 1,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: true,
    });
  });

  it("groups the unavailable entries last for a title selection and orders them by saved date", async () => {
    const readerId = await createReader();
    const available = await createEligibleWork("manga");
    const withdrawn = await createEligibleWork("manga");
    await library.saveBookmark(readerId, available.id);
    clock = new Date("2026-11-05T10:00:00.000Z");
    await library.saveBookmark(readerId, withdrawn.id);
    await publications.publishWork(withdrawn.id, {
      expectedVersion: 1,
      targetState: "draft",
    });

    const list = await reads.listBookmarks(
      readerId,
      selectionFor({ sort: "title-asc" }),
    );
    expect(list.items.map(({ workId }) => workId)).toEqual([
      available.id,
      withdrawn.id,
    ]);
    expect(list.items[1]).toMatchObject({
      availability: "unavailable",
      savedAt: "2026-11-05T10:00:00.000Z",
    });
  });

  it("orders the default selection by the newest saved date across mixed availability", async () => {
    const readerId = await createReader();
    const available = await createEligibleWork("manga");
    const withdrawn = await createEligibleWork("manga");
    await library.saveBookmark(readerId, available.id);
    clock = new Date("2026-11-05T10:00:00.000Z");
    await library.saveBookmark(readerId, withdrawn.id);
    await publications.publishWork(withdrawn.id, {
      expectedVersion: 1,
      targetState: "draft",
    });

    const list = await reads.listBookmarks(
      readerId,
      selectionFor({ sort: "default" }),
    );

    // The default selection is the newest saved date, so the newer unavailable entry
    // comes first even though a title selection groups the unavailable entries last.
    expect(list.items.map(({ workId }) => workId)).toEqual([
      withdrawn.id,
      available.id,
    ]);
    expect(list.items[0]).toMatchObject({
      availability: "unavailable",
      savedAt: "2026-11-05T10:00:00.000Z",
    });
    expect(list.items[1]).toMatchObject({ availability: "available" });
  });

  it("breaks equal titles and equal saved dates with the Work ID", async () => {
    const readerId = await createReader();
    const first = await createEligibleWorkWithTitle("Tied Title");
    const second = await createEligibleWorkWithTitle("Tied Title");
    await library.saveBookmark(readerId, first.id);
    await library.saveBookmark(readerId, second.id);

    const list = await reads.listBookmarks(
      readerId,
      selectionFor({ sort: "title-asc" }),
    );
    const expected = [first.id, second.id].toSorted();
    expect(list.items.map(({ workId }) => workId)).toEqual(expected);
    expect(list.items[0]).toMatchObject({
      savedAt: "2026-11-02T10:00:00.000Z",
    });
  });

  it("treats percent, underscore and backslash in a title search as literal data", async () => {
    const readerId = await createReader();
    const percent = await createEligibleWorkWithTitle("100% Complete");
    const underscore = await createEligibleWorkWithTitle("Under_score");
    const backslash = await createEligibleWorkWithTitle("Back\\slash");
    const plain = await createEligibleWorkWithTitle("Plain Title");
    for (const work of [percent, underscore, backslash, plain]) {
      await library.saveBookmark(readerId, work.id);
    }

    const percentSearch = await reads.listBookmarks(
      readerId,
      selectionFor({ q: "%" }),
    );
    expect(percentSearch.items.map(({ workId }) => workId)).toEqual([
      percent.id,
    ]);

    const underscoreSearch = await reads.listBookmarks(
      readerId,
      selectionFor({ q: "_" }),
    );
    expect(underscoreSearch.items.map(({ workId }) => workId)).toEqual([
      underscore.id,
    ]);

    const backslashSearch = await reads.listBookmarks(
      readerId,
      selectionFor({ q: "Back\\slash" }),
    );
    expect(backslashSearch.items.map(({ workId }) => workId)).toEqual([
      backslash.id,
    ]);

    const literalSearch = await reads.listBookmarks(
      readerId,
      selectionFor({ q: "100%" }),
    );
    expect(literalSearch.items.map(({ workId }) => workId)).toEqual([
      percent.id,
    ]);
  });

  it("reports a null latest Chapter for an eligible Work without one", async () => {
    const readerId = await createReader();
    const work = await createEligibleWork();
    await library.saveBookmark(readerId, work.id);

    const list = await reads.listBookmarks(readerId, selectionFor());
    expect(list.items[0]).toHaveProperty("latestChapter", null);
  });

  it("keeps the page split and the whole-set totals consistent", async () => {
    const readerId = await createReader();
    const saved: { id: string }[] = [];
    for (let index = 0; index < 26; index += 1) {
      const work = await createEligibleWork();
      saved.push(work);
    }
    for (const work of saved) {
      await library.saveBookmark(readerId, work.id);
    }

    const firstPage = await reads.listBookmarks(readerId, selectionFor());
    expect(firstPage.items).toHaveLength(25);
    expect(firstPage.pagination).toMatchObject({
      page: 1,
      limit: 25,
      total: 26,
      totalPages: 2,
      hasNextPage: true,
      hasPreviousPage: false,
    });

    const secondPage = await reads.listBookmarks(
      readerId,
      selectionFor({ page: 2 }),
    );
    expect(secondPage.items).toHaveLength(1);
    expect(secondPage.pagination).toMatchObject({
      page: 2,
      total: 26,
      totalPages: 2,
      hasNextPage: false,
      hasPreviousPage: true,
    });

    const visited = [...firstPage.items, ...secondPage.items].map(
      ({ workId }) => workId,
    );
    expect(new Set(visited).size).toBe(26);
    expect(firstPage.totals.bookmarkCount).toBe(26);
    expect(secondPage.totals.bookmarkCount).toBe(26);
  });

  it("never lets unavailable metadata influence a filter, a sort or a count", async () => {
    const readerId = await createReader();
    const available = await createEligibleWork("manga");
    const withdrawn = await createEligibleWorkWithTitle("Zzz Hidden Title");
    await library.saveBookmark(readerId, available.id);
    await library.saveBookmark(readerId, withdrawn.id);
    await publications.publishWork(withdrawn.id, {
      expectedVersion: 1,
      targetState: "draft",
    });

    const titleSearch = await reads.listBookmarks(
      readerId,
      selectionFor({ q: "Zzz Hidden Title" }),
    );
    expect(titleSearch.items).toEqual([]);
    expect(titleSearch.pagination.total).toBe(0);
    expect(titleSearch.totals.bookmarkCount).toBe(2);

    const textFamily = await reads.listBookmarks(
      readerId,
      selectionFor({ contentType: "text" }),
    );
    expect(textFamily.pagination.total).toBe(0);

    const sorted = await reads.listBookmarks(
      readerId,
      selectionFor({ sort: "title-desc" }),
    );
    expect(sorted.items.map(({ workId }) => workId)).toEqual([
      available.id,
      withdrawn.id,
    ]);
    expect(sorted.items[1]).toMatchObject({
      availability: "unavailable",
    });
  });

  it("keeps a relation and restores it without duplicating it", async () => {
    const readerId = await createReader();
    const work = await createEligibleWork();
    await library.saveBookmark(readerId, work.id);

    await publications.publishWork(work.id, {
      expectedVersion: 1,
      targetState: "archived",
    });
    const archived = await reads.getWorkStateById(readerId, work.id);
    expect(archived.availability).toBe("unavailable");

    await publications.publishWork(work.id, {
      expectedVersion: 2,
      targetState: "draft",
    });
    await publications.publishWork(work.id, {
      expectedVersion: 3,
      targetState: "published",
    });
    const restored = await reads.getWorkStateById(readerId, work.id);
    expect(restored.availability).toBe("available");
    await expect(
      database.bookmark.count({ where: { userId: readerId, workId: work.id } }),
    ).resolves.toBe(1);
  });

  it("separates the minimal unavailable library entry from the own retained score readback", async () => {
    const readerId = await createReader();
    const work = await createEligibleWork();
    await library.saveBookmark(readerId, work.id);
    await database.workRating.create({
      data: { userId: readerId, workId: work.id, score: 5 },
    });
    await publications.publishWork(work.id, {
      expectedVersion: 1,
      targetState: "draft",
    });

    const list = await reads.listBookmarks(readerId, selectionFor());
    const entry = list.items[0];
    expect(Object.keys(entry ?? {}).toSorted()).toEqual([
      "availability",
      "savedAt",
      "workId",
    ]);
    expect(JSON.stringify(entry)).not.toContain(work.slug);
    expect(JSON.stringify(entry)).not.toContain("Library Read Work");
    expect(entry).not.toHaveProperty("rating");

    const state = await reads.getWorkStateById(readerId, work.id);
    expect(state.rating).toEqual({ score: 5 });
    expect(Object.keys(state).toSorted()).toEqual([
      "availability",
      "bookmark",
      "rating",
      "workId",
    ]);
    expect(JSON.stringify(state)).not.toContain(work.slug);
    expect(JSON.stringify(state)).not.toContain("Library Read Work");
  });

  it("keeps the unknown state identical for an unknown and a cross-owner Work ID", async () => {
    const readerId = await createReader();
    const otherReaderId = await createReader();
    const work = await createEligibleWork();
    await library.saveBookmark(otherReaderId, work.id);

    const unknown = await reads.getWorkStateById(readerId, randomUUID());
    const crossOwner = await reads.getWorkStateById(readerId, work.id);
    expect(unknown.availability).toBe("unknown");
    expect(crossOwner.availability).toBe("unknown");
    expect(unknown.bookmark).toBeNull();
    expect(unknown.rating).toBeNull();
    expect(crossOwner.bookmark).toBeNull();
    expect(crossOwner.rating).toBeNull();
  });
});

describe("LibraryReadService dashboard summary with PostgreSQL", () => {
  beforeEach(async () => {
    clock = new Date("2026-11-02T10:00:00.000Z");
    await truncateOwnedFixtures();
  });

  it("reports independent saved and rated counts and a bounded preview", async () => {
    const readerId = await createReader();
    const works = [];
    for (let index = 0; index < 4; index += 1) {
      const work = await createEligibleWork();
      works.push(work);
      clock = new Date(2026, 10, 2 + index, 10, 0, 0);
      await library.saveBookmark(readerId, work.id);
    }
    await database.workRating.create({
      data: { userId: readerId, workId: works[0]?.id ?? "", score: 4 },
    });

    const summary = await reads.getSummary(readerId);
    expect(summary.bookmarkCount).toBe(4);
    expect(summary.ratingCount).toBe(1);
    expect(summary.savedWorks).toHaveLength(3);
    expect(summary.savedWorks.map(({ workId }) => workId)).toEqual(
      works
        .slice(1)
        .map(({ id }) => id)
        .reverse(),
    );
  });

  it("keeps the counts of two accounts independent", async () => {
    const readerId = await createReader();
    const otherReaderId = await createReader();
    const work = await createEligibleWork();
    await library.saveBookmark(readerId, work.id);
    await library.saveBookmark(otherReaderId, work.id);
    await database.workRating.create({
      data: { userId: otherReaderId, workId: work.id, score: 5 },
    });

    const summary = await reads.getSummary(readerId);
    expect(summary.bookmarkCount).toBe(1);
    expect(summary.ratingCount).toBe(0);
    expect(summary.savedWorks).toHaveLength(1);

    const otherSummary = await reads.getSummary(otherReaderId);
    expect(otherSummary.bookmarkCount).toBe(1);
    expect(otherSummary.ratingCount).toBe(1);
  });

  it("reports zero for each authoritative dashboard count on an empty account", async () => {
    const readerId = await createReader();

    const summary = await reads.getSummary(readerId);
    expect(summary).toEqual({
      bookmarkCount: 0,
      ratingCount: 0,
      ownedGiftCount: 0,
      unreadNotificationCount: 0,
      savedWorks: [],
    });
  });

  it("tracks grant, revoke and mark-read independently of saved and rated works", async () => {
    const readerId = await createReader();
    const otherReaderId = await createReader();
    const work = await createEligibleWork();
    await library.saveBookmark(readerId, work.id);
    await database.workRating.create({
      data: { userId: readerId, workId: work.id, score: 4 },
    });
    const asset = await database.mediaAsset.create({
      data: {
        mediaClass: "AVATAR_FRAME",
        scope: "ADMIN",
        uploadedByUserId: chapterActorId,
        relativeKey: randomUUID(),
        contentType: "image/png",
        byteLength: 100,
        width: 192,
        height: 192,
        sha256: "a".repeat(64),
        status: "AVAILABLE",
        availableAt: new Date(),
      },
    });
    const design = await database.giftDesign.create({
      data: {
        name: "Frame",
        description: "Owned appearance",
        type: "avatar_frame",
        mediaAssetId: asset.id,
      },
    });
    const grants = new GiftGrantService(database, () => new Date());
    const notifications = new NotificationService(
      database,
      "disposable-summary-key",
    );
    expect(await reads.getSummary(readerId)).toMatchObject({
      bookmarkCount: 1,
      ratingCount: 1,
      ownedGiftCount: 0,
      unreadNotificationCount: 0,
    });
    const grant = await grants.issue(chapterActorId, {
      giftId: design.id,
      userId: readerId,
    });
    expect(await reads.getSummary(readerId)).toMatchObject({
      bookmarkCount: 1,
      ratingCount: 1,
      ownedGiftCount: 1,
      unreadNotificationCount: 1,
    });
    expect(await reads.getSummary(otherReaderId)).toMatchObject({
      bookmarkCount: 0,
      ratingCount: 0,
      ownedGiftCount: 0,
      unreadNotificationCount: 0,
      savedWorks: [],
    });
    await grants.revoke(chapterActorId, { grantId: grant.id });
    expect(await reads.getSummary(readerId)).toMatchObject({
      bookmarkCount: 1,
      ratingCount: 1,
      ownedGiftCount: 0,
      unreadNotificationCount: 1,
    });
    const notice = await database.notification.findFirstOrThrow({
      where: { eventId: grant.id },
    });
    await notifications.markOne(readerId, notice.id);
    await library.removeBookmark(readerId, work.id);
    expect(await reads.getSummary(readerId)).toEqual({
      bookmarkCount: 0,
      ratingCount: 1,
      ownedGiftCount: 0,
      unreadNotificationCount: 0,
      savedWorks: [],
    });
  });

  it("includes a minimal unavailable entry in the preview without its withdrawn metadata", async () => {
    const readerId = await createReader();
    const available = await createEligibleWork();
    const withdrawn = await createEligibleWork();
    await library.saveBookmark(readerId, available.id);
    await library.saveBookmark(readerId, withdrawn.id);
    await publications.publishWork(withdrawn.id, {
      expectedVersion: 1,
      targetState: "draft",
    });

    const summary = await reads.getSummary(readerId);
    expect(summary.savedWorks).toHaveLength(2);
    const unavailable = summary.savedWorks.find(
      ({ availability }) => availability === "unavailable",
    );
    expect(unavailable).toBeDefined();
    expect(Object.keys(unavailable ?? {}).toSorted()).toEqual([
      "availability",
      "savedAt",
      "workId",
    ]);
    expect(JSON.stringify(summary)).not.toContain(withdrawn.slug);
  });
});
