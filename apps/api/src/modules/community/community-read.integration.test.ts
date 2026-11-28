import { randomUUID } from "node:crypto";

import {
  COMMUNITY_DISCUSSION_PAGE_SIZE,
  publicDiscussionPageSchema,
  viewerDiscussionPageSchema,
} from "@fury/contracts";
import { createDatabaseClient, UserRole, UserStatus } from "@fury/database";
import { afterAll, afterEach, expect, it } from "vitest";

import { createGiftMediaFixture } from "../../test-support/gift-media.test-helper.js";
import { AppearanceService } from "../appearance/appearance.service.js";
import { AccountAvatarService } from "../users/account-avatar.service.js";
import { prepareWorkForPublication } from "../../test-support/content-publication-fixture.test-helper.js";
import {
  ChapterManagementService,
  PublicationManagementService,
} from "../content/index.js";
import { CommunityReadService } from "./community-read.service.js";
import { CommunityService } from "./community.service.js";

const databaseUrl = process.env["DATABASE_URL"];
if (databaseUrl === undefined)
  throw new Error("Missing integration database URL.");

const database = createDatabaseClient(databaseUrl);
const reads = new CommunityReadService(database);
const commands = new CommunityService(database);
const publications = new PublicationManagementService(database, {
  createIdentifier: randomUUID,
  currentTime: () => new Date(),
});
const chapters = new ChapterManagementService(database);
const timestamp = new Date("2026-11-25T09:00:00.000Z");

afterEach(async () => {
  await database.$executeRaw`
    TRUNCATE admin_user_notes, user_status_events, support_submissions, community_command_receipts, community_moderation_events, community_comment_reports,
      community_comment_likes, community_comments, media_reference_events, media_references,
      upload_attempts, gift_bulk_targets, gift_bulk_operations, starter_gift_receipts, gift_grant_commands, gift_grants,
    user_appearance_selections, account_appearance_slots, account_avatar_bindings, gift_designs, media_assets, publication_events, chapter_pages, chapters, work_tags,
      work_categories, categories, bookmarks, work_ratings, reading_progress, chapter_opens,
      works, refresh_tokens, notifications, users
  `;
});
afterAll(async () => database.$disconnect());

const createUser = async (fullName: string, role: UserRole = UserRole.USER) =>
  database.user.create({
    data: {
      email: randomUUID() + "@example.test",
      fullName,
      passwordHash: "fixture",
      role,
      status: UserStatus.ACTIVE,
      emailVerifiedAt: timestamp,
    },
  });

const publishWork = async (type: "MANGA" | "TEXT_STORY") => {
  const work = await database.work.create({
    data: {
      title: "Discussion work",
      slug: "discussion-" + randomUUID(),
      type,
      storyStatus: "ONGOING",
    },
  });
  const adminId = await prepareWorkForPublication(database, work.id);
  await publications.publishWork(work.id, {
    expectedVersion: 0,
    targetState: "published",
  });
  return { ...work, adminId };
};

const publishChapter = async (
  work: Awaited<ReturnType<typeof publishWork>>,
  number: number,
) => {
  const title = "Discussion Chapter " + String(number);
  const illustrated = work.type === "MANGA";
  const asset = illustrated
    ? await database.mediaAsset.create({
        data: {
          mediaClass: "CHAPTER_PAGE",
          scope: "ADMIN",
          uploadedByUserId: work.adminId,
          relativeKey: "private/" + randomUUID(),
          contentType: "image/webp",
          byteLength: 128,
          width: 100,
          height: 200,
          sha256: "a".repeat(64),
          status: "AVAILABLE",
          availableAt: timestamp,
        },
      })
    : null;
  const chapter = await chapters.createChapter(
    work.id,
    asset === null
      ? {
          number,
          title,
          textContent: {
            version: 1,
            blocks: [
              {
                type: "paragraph",
                content: [{ text: "Protected text must not be projected." }],
              },
            ],
          },
        }
      : { number, title, pages: [{ assetId: asset.id }] },
    work.adminId,
  );
  await publications.publishChapter(work.id, chapter.id, {
    expectedVersion: 0,
    targetState: "published",
  });
  return chapter;
};

it.each(["MANGA", "TEXT_STORY"] as const)(
  "isolates %s Work and Chapter discussions across publication changes",
  async (type) => {
    const writer = await createUser("Discussion writer");
    const work = await publishWork(type);
    const chapter = await publishChapter(work, 1);
    const sibling = await publishChapter(work, 2);
    const parent = { kind: "work", workSlug: work.slug } as const;
    const child = {
      kind: "chapter",
      workSlug: work.slug,
      chapterId: chapter.id,
    } as const;
    const otherChild = { ...child, chapterId: sibling.id };
    const differentWork = await publishWork(type);
    const missing = { ...child, workSlug: differentWork.slug };
    const create = (target: typeof parent | typeof child, text: string) =>
      commands.createComment(writer.id, target, {
        commandId: randomUUID(),
        text,
      });

    await create(parent, "Work discussion");
    await create(child, "Chapter discussion");
    expect((await reads.listDiscussion(otherChild, 1)).pagination.total).toBe(
      0,
    );
    await expect(reads.listDiscussion(missing, 1)).rejects.toMatchObject({
      statusCode: 404,
      code: "COMMUNITY_UNAVAILABLE",
    });
    const workDiscussion = publicDiscussionPageSchema.parse(
      await reads.listDiscussion(parent, 1),
    );
    const chapterDiscussion = publicDiscussionPageSchema.parse(
      await reads.listDiscussion(child, 1),
    );
    expect(workDiscussion.items.map(({ body }) => body)).toEqual([
      "Work discussion",
    ]);
    expect(chapterDiscussion.items).toHaveLength(1);
    expect(chapterDiscussion.items[0]).toMatchObject({
      body: "Chapter discussion",
      authorName: "Discussion writer",
      likeCount: 0,
      decoration: null,
    });
    expect(Object.keys(chapterDiscussion.target).toSorted()).toEqual([
      "chapterId",
      "kind",
      "workId",
      "workSlug",
    ]);
    await publications.publishChapter(work.id, chapter.id, {
      expectedVersion: 1,
      targetState: "draft",
    });
    await expect(reads.listDiscussion(child, 1)).rejects.toMatchObject({
      code: "COMMUNITY_UNAVAILABLE",
    });
    expect((await reads.listDiscussion(otherChild, 1)).items).toEqual([]);
    expect((await reads.listDiscussion(parent, 1)).pagination.total).toBe(1);
    expect(await database.chapterOpen.count()).toBe(0);
    expect(await database.readingProgress.count()).toBe(0);
  },
);

it("keeps page boundaries and counts stable under equal timestamps and hides guest-only exclusions", async () => {
  const author = await createUser("Page author");
  const work = await publishWork("MANGA");
  const target = { kind: "work", workSlug: work.slug } as const;
  const comments = Array.from({ length: 27 }, (_, index) => ({
    id: randomUUID(),
    authorId: author.id,
    workId: work.id,
    body: "Comment " + String(index),
    createdAt: timestamp,
    updatedAt: timestamp,
  }));
  await database.comment.createMany({
    data: [
      ...comments,
      {
        ...comments[0],
        id: randomUUID(),
        authorId: author.id,
        workId: work.id,
        body: "Hidden body",
        visibility: "hidden",
      },
    ],
  });
  const first = await reads.listDiscussion(target, 1);
  const second = await reads.listDiscussion(target, 2);
  const outside = await reads.listDiscussion(target, 3);
  expect(first.items).toHaveLength(25);
  expect(second.items).toHaveLength(2);
  expect([...first.items, ...second.items].map(({ id }) => id)).toEqual(
    comments
      .map(({ id }) => id)
      .sort()
      .reverse(),
  );
  expect(first.pagination).toMatchObject({
    page: 1,
    total: 27,
    limit: 25,
    hasNextPage: true,
  });
  expect(outside.items).toEqual([]);
  expect(outside.pagination.total).toBe(27);
});

it("projects only the signed-in viewer's like, revision and active report", async () => {
  const author = await createUser("Author");
  const viewer = await createUser("Viewer");
  const unrelated = await createUser("Another reader");
  const work = await publishWork("TEXT_STORY");
  const target = { kind: "work", workSlug: work.slug } as const;
  const { ack } = await commands.createComment(author.id, target, {
    commandId: randomUUID(),
    text: "Plain <b>text</b>",
  });
  await commands.setLike(viewer.id, ack.commentId, {
    commandId: randomUUID(),
    liked: true,
    expectedLikeVersion: 0,
  });
  await commands.fileReport(viewer.id, ack.commentId, {
    commandId: randomUUID(),
    expectedVersion: 1,
    reason: "spam",
    description: "Private evidence",
  });
  const guest = await reads.listDiscussion(target, 1);
  expect(publicDiscussionPageSchema.parse(guest)).toEqual(guest);
  expect(Object.keys(guest.items[0] ?? {}).toSorted()).toEqual([
    "authorName",
    "avatar",
    "body",
    "createdAt",
    "decoration",
    "frame",
    "id",
    "likeCount",
  ]);
  expect(
    viewerDiscussionPageSchema.parse(
      await reads.listViewerDiscussion(viewer.id, target, 1),
    ).items[0],
  ).toMatchObject({
    liked: true,
    likeVersion: 1,
    hasActiveReport: true,
    isOwn: false,
    likeCount: 1,
    version: 1,
  });
  expect(
    (await reads.listViewerDiscussion(unrelated.id, target, 1)).items[0],
  ).toMatchObject({
    liked: false,
    likeVersion: 0,
    hasActiveReport: false,
    isOwn: false,
    likeCount: 1,
  });
  expect(
    viewerDiscussionPageSchema.parse(
      await reads.listViewerDiscussion(author.id, target, 1),
    ).items[0],
  ).toMatchObject({ isOwn: true, hasActiveReport: false });
  await commands.setLike(viewer.id, ack.commentId, {
    commandId: randomUUID(),
    liked: false,
    expectedLikeVersion: 1,
  });
  expect(
    viewerDiscussionPageSchema.parse(
      await reads.listViewerDiscussion(viewer.id, target, 1),
    ).items[0],
  ).toMatchObject({
    liked: false,
    likeVersion: 2,
    likeCount: 0,
    hasActiveReport: true,
  });
  expect(JSON.stringify(guest)).not.toContain("Private evidence");
  await database.user.update({
    where: { id: viewer.id },
    data: { status: UserStatus.SUSPENDED },
  });
  await expect(
    reads.listViewerDiscussion(viewer.id, target, 1),
  ).rejects.toMatchObject({ statusCode: 401 });
});

it("projects repeated authors consistently on full Work and Chapter pages while keeping viewer state private", async () => {
  const fixture = await createGiftMediaFixture();
  const observedQueries: string[] = [];
  const observation = createDatabaseClient(databaseUrl, ({ query }) =>
    observedQueries.push(query),
  );
  const measuredReads = new CommunityReadService(observation);
  try {
    const work = await publishWork("TEXT_STORY");
    const chapter = await publishChapter(work, 1);
    const admin = await createUser("Artwork admin", UserRole.ADMIN);
    const author = await createUser("Decorated author");
    const guestAuthor = await createUser("Default author");
    const { design } = await fixture.createDesign(admin.id, "avatar_frame");
    await fixture.grants.issue(admin.id, {
      giftId: design.id,
      userId: author.id,
    });
    await new AppearanceService(database).setSelection(author.id, {
      kind: "avatar_frame",
      designId: design.id,
      expectedVersion: 0,
    });
    const avatar = await fixture.upload(author.id, "user_avatar");
    await new AccountAvatarService(database).set(author.id, {
      assetId: avatar.id,
      expectedVersion: 0,
    });
    for (const target of [
      { kind: "work", workSlug: work.slug },
      { kind: "chapter", workSlug: work.slug, chapterId: chapter.id },
    ] as const) {
      const targetColumns =
        target.kind === "work"
          ? { workId: work.id }
          : { chapterId: chapter.id };
      const decoratedCount = COMMUNITY_DISCUSSION_PAGE_SIZE - 1;
      await database.comment.create({
        data: { ...targetColumns, authorId: author.id, body: "First comment" },
      });
      observedQueries.length = 0;
      await measuredReads.listDiscussion(target, 1);
      const oneAuthorQueries = observedQueries.filter((query) =>
        /^SELECT\b/u.test(query.trimStart()),
      ).length;
      expect(oneAuthorQueries).toBeGreaterThan(0);
      await database.comment.createMany({
        data: [
          ...Array.from({ length: decoratedCount - 1 }, (_, number) => ({
            ...targetColumns,
            authorId: author.id,
            body: `Comment ${String(number)}`,
          })),
          {
            ...targetColumns,
            authorId: guestAuthor.id,
            body: "Default appearance",
          },
        ],
      });
      observedQueries.length = 0;
      const publicPage = publicDiscussionPageSchema.parse(
        await measuredReads.listDiscussion(target, 1),
      );
      expect(
        observedQueries.filter((query) => /^SELECT\b/u.test(query.trimStart())),
      ).toHaveLength(oneAuthorQueries);
      const viewerPage = viewerDiscussionPageSchema.parse(
        await reads.listViewerDiscussion(author.id, target, 1),
      );
      const decorated = publicPage.items.filter(
        ({ authorName }) => authorName === author.fullName,
      );
      expect(publicPage.pagination.total).toBe(COMMUNITY_DISCUSSION_PAGE_SIZE);
      expect(decorated).toHaveLength(decoratedCount);
      for (const comment of decorated) {
        expect(comment.avatar?.path).toContain(comment.id);
        expect(comment.frame).toMatchObject({
          width: 104,
          height: 104,
          purpose: "display",
        });
        expect(comment).not.toHaveProperty("isOwn");
        expect(
          viewerPage.items.find(({ id }) => id === comment.id),
        ).toMatchObject({
          avatar: comment.avatar,
          frame: comment.frame,
          isOwn: true,
          liked: false,
          hasActiveReport: false,
        });
      }
      expect(
        publicPage.items.find(
          ({ authorName }) => authorName === guestAuthor.fullName,
        ),
      ).toMatchObject({ avatar: null, frame: null, decoration: null });
    }
  } finally {
    await observation.$disconnect();
    await fixture.close();
  }
});
