import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const currentDirectory = dirname(fileURLToPath(import.meta.url));
const packageRoot = join(currentDirectory, "..");
const schema = readFileSync(
  join(packageRoot, "prisma", "schema.prisma"),
  "utf8",
);

describe("Fury Prisma schema", () => {
  it("retains the approved model and enum inventory through Home advertising settings", () => {
    const models = [...schema.matchAll(/^model\s+(\w+)/gmu)].map(
      (match) => match[1],
    );
    const enums = [...schema.matchAll(/^enum\s+(\w+)/gmu)].map(
      (match) => match[1],
    );
    expect(models).toEqual([
      "User",
      "RefreshToken",
      "Work",
      "Category",
      "WorkCategory",
      "WorkTag",
      "Chapter",
      "ChapterPage",
      "PublicationEvent",
      "MediaAsset",
      "UploadAttempt",
      "MediaReference",
      "MediaReferenceEvent",
      "Bookmark",
      "WorkRating",
      "ReadingProgress",
      "ChapterOpen",
      "Comment",
      "CommentLike",
      "CommentReport",
      "ModerationEvent",
      "CommunityCommandReceipt",
      "GiftDesign",
      "GiftGrant",
      "GiftGrantCommand",
      "AccountAvatarBinding",
      "AccountAppearanceSlot",
      "LegacyUserAppearanceSelection",
      "Notification",
      "GiftBulkOperation",
      "GiftBulkTarget",
      "StarterGiftReceipt",
      "AdminUserNote",
      "UserStatusEvent",
      "AdvertisingSettings",
      "SupportSubmission",
    ]);
    expect(enums).toEqual([
      "UserRole",
      "UserStatus",
      "WorkType",
      "StoryStatus",
      "PublicationStatus",
      "ChapterContentType",
      "MediaClass",
      "MediaScope",
      "MediaAssetStatus",
      "UploadAttemptState",
      "MediaReferenceSlot",
      "MediaReferenceAction",
      "CommentVisibility",
      "CommentReportReason",
      "CommentReportStatus",
      "CommentReportOutcome",
      "ModerationEventKind",
      "CommunityOperation",
      "CommunityCommandState",
      "GiftType",
      "GiftStatus",
      "GiftTone",
      "NotificationSourceType",
      "GiftBulkOutcome",
      "SupportKind",
      "SupportStatus",
    ]);
  });

  it("declares additive nullable work metadata and category ordering", () => {
    const work = schema.match(/^model Work \{[\s\S]*?^\}/mu)?.[0] ?? "";
    const category = schema.match(/^model Category \{[\s\S]*?^\}/mu)?.[0] ?? "";
    const tag = schema.match(/^model WorkTag \{[\s\S]*?^\}/mu)?.[0] ?? "";

    expect(work).toMatch(/^\s{2}alternativeTitle\s+String\?/mu);
    expect(work).toMatch(/^\s{2}synopsis\s+String\?/mu);
    expect(work).toMatch(/^\s{2}author\s+String\?/mu);
    expect(work).toMatch(/^\s{2}artist\s+String\?/mu);
    expect(work).toMatch(/^\s{2}featuredHome\s+Boolean\s+@default\(false\)/mu);
    expect(work).toMatch(/^\s{2}featuredOrder\s+Int\?/mu);
    expect(work).toMatch(/^\s{2}tags\s+WorkTag\[\]/mu);
    expect(category).toMatch(/^\s{2}enabled\s+Boolean\s+@default\(true\)/mu);
    expect(category).toMatch(
      /^\s{2}displayPosition\s+Int\s+@default\(dbgenerated\(/mu,
    );
    expect(category).toContain("@@unique([displayPosition]");
    expect(tag).toContain("normalizedTag");
    expect(tag).toContain("@@id([workId, normalizedTag])");
    expect(tag).toContain("@@unique([workId, position]");
  });

  it("keeps account/session ownership and excludes later product domains", () => {
    expect(schema).toContain("model User");
    expect(schema).toContain("model RefreshToken");
    expect(schema).not.toMatch(
      /^model (?:UserAppearanceSelection|Advertisement)\b/mu,
    );
    expect(schema).toMatch(
      /^model LegacyUserAppearanceSelection \{[^}]*@@ignore/mu,
    );
  });

  it("owns exactly the two approved personal library relations", () => {
    const bookmark = schema.match(/^model Bookmark \{[\s\S]*?^\}/mu)?.[0] ?? "";
    const rating = schema.match(/^model WorkRating \{[\s\S]*?^\}/mu)?.[0] ?? "";
    const user = schema.match(/^model User \{[\s\S]*?^\}/mu)?.[0] ?? "";
    const work = schema.match(/^model Work \{[\s\S]*?^\}/mu)?.[0] ?? "";

    expect(bookmark).toContain("userId");
    expect(bookmark).toContain("workId");
    expect(bookmark).toContain("savedAt");
    expect(bookmark).toContain('@@id([userId, workId], map: "bookmarks_pkey")');
    expect(bookmark).toContain(
      '@@index([userId, savedAt(sort: Desc), workId], map: "bookmarks_user_saved_work_idx")',
    );
    expect(bookmark).toContain(
      '@@index([workId, userId], map: "bookmarks_work_user_idx")',
    );
    expect(bookmark).toContain('@@map("bookmarks")');
    expect(bookmark).toContain("onDelete: Restrict");
    expect(bookmark).not.toMatch(/createdAt|updatedAt|score/u);

    expect(rating).toContain("score");
    expect(rating).toContain("createdAt");
    expect(rating).toContain("updatedAt");
    expect(rating).toContain(
      '@@id([userId, workId], map: "work_ratings_pkey")',
    );
    expect(rating).toContain(
      '@@index([workId, userId], map: "work_ratings_work_user_idx")',
    );
    expect(rating).toContain('@@map("work_ratings")');
    expect(rating).toContain("onDelete: Restrict");

    expect(user).toMatch(/^\s{2}bookmarks\s+Bookmark\[\]/mu);
    expect(user).toMatch(/^\s{2}workRatings\s+WorkRating\[\]/mu);
    expect(work).toMatch(/^\s{2}bookmarks\s+Bookmark\[\]/mu);
    expect(work).toMatch(/^\s{2}workRatings\s+WorkRating\[\]/mu);
  });

  it("owns exactly the two approved protected reader relations", () => {
    const progress =
      schema.match(/^model ReadingProgress \{[\s\S]*?^\}/mu)?.[0] ?? "";
    const open = schema.match(/^model ChapterOpen \{[\s\S]*?^\}/mu)?.[0] ?? "";
    const user = schema.match(/^model User \{[\s\S]*?^\}/mu)?.[0] ?? "";
    const chapter = schema.match(/^model Chapter \{[\s\S]*?^\}/mu)?.[0] ?? "";

    expect(progress).toContain("userId");
    expect(progress).toContain("chapterId");
    expect(progress).toMatch(/^\s{2}version\s+Int$/mu);
    expect(progress).toMatch(/^\s{2}locator\s+Json\s+@db\.JsonB$/mu);
    expect(progress).toMatch(
      /^\s{2}percentage\s+Float\s+@db\.DoublePrecision$/mu,
    );
    expect(progress).toMatch(/^\s{2}completedAt\s+DateTime\?/mu);
    expect(progress).toMatch(/^\s{2}acceptedOrder\s+BigInt/mu);
    expect(progress).toContain(
      "nextval('reading_progress_accepted_order_seq'::regclass)",
    );
    expect(progress).toMatch(/^\s{2}lastCommandId\s+String/mu);
    expect(progress).toMatch(/^\s{2}lastCommandHash\s+String/mu);
    expect(progress).toContain(
      '@@unique([userId, chapterId], map: "reading_progress_user_chapter_key")',
    );
    expect(progress).toContain(
      '@@unique([acceptedOrder], map: "reading_progress_accepted_order_key")',
    );
    expect(progress).toContain(
      '@@index([userId, acceptedOrder(sort: Desc)], map: "reading_progress_user_order_idx")',
    );
    expect(progress).toContain('@@map("reading_progress")');
    expect(progress).toContain("onDelete: Restrict");

    expect(open).toContain("userId");
    expect(open).toContain("chapterId");
    expect(open).toMatch(/^\s{2}visitId\s+String/mu);
    expect(open).toMatch(/^\s{2}occurredAt\s+DateTime/mu);
    expect(open).toContain(
      '@@unique([userId, visitId], map: "chapter_opens_user_visit_key")',
    );
    expect(open).toContain(
      '@@index([occurredAt, chapterId], map: "chapter_opens_occurred_chapter_idx")',
    );
    expect(open).toContain('@@map("chapter_opens")');
    expect(open).toContain("onDelete: Restrict");

    expect(user).toMatch(/^\s{2}readingProgress\s+ReadingProgress\[\]/mu);
    expect(user).toMatch(/^\s{2}chapterOpens\s+ChapterOpen\[\]/mu);
    expect(chapter).toMatch(/^\s{2}readingProgress\s+ReadingProgress\[\]/mu);
    expect(chapter).toMatch(/^\s{2}chapterOpens\s+ChapterOpen\[\]/mu);
  });
});
