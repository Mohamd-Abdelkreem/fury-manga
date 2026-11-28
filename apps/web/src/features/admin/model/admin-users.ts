import type { adminUserDetailResponseSchema } from "@fury/contracts";
import type { z } from "zod";
import { publicImageUrl } from "@/config/public-media";
import { adminDate } from "./admin-overview";

type UserDetail = z.infer<typeof adminUserDetailResponseSchema>["data"];

export const presentAdminUser = (record: UserDetail) => ({
  ...record,
  joinedAt: adminDate(record.joinedAt),
  lastActiveAt: adminDate(record.lastActiveAt),
  bookmarks: record.bookmarks.map((bookmark) => ({
    ...bookmark,
    addedAt: adminDate(bookmark.addedAt),
    coverImage:
      bookmark.coverImage === null ? null : publicImageUrl(bookmark.coverImage),
  })),
  readingProgress: record.readingProgress.map((progress) => ({
    ...progress,
    lastReadAt: adminDate(progress.lastReadAt),
  })),
  ownedGifts: record.ownedGifts.map((grant) => ({
    ...grant,
    grantedAt: adminDate(grant.grantedAt),
    grantedBy: grant.grantedBy ?? "—",
    reason: grant.reason ?? "—",
  })),
  moderationHistoryTotal:
    record.totals.moderationNotes +
    record.totals.statusHistory +
    record.totals.discussionHistory,
  moderationNotes: [
    ...record.moderationNotes.map((note) => ({
      ...note,
      author: note.actor.name,
    })),
    ...record.statusHistory.map((entry) => ({
      ...entry,
      author: entry.actor.name,
      content: entry.reason ?? "استعادة نشاط الحساب",
    })),
    ...record.discussionHistory.map((entry) => ({
      ...entry,
      author: entry.actor.name,
      content: entry.note ?? entry.reason ?? "إجراء إشرافي",
    })),
  ]
    .sort(
      (a, b) =>
        b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id),
    )
    .map((entry) => ({ ...entry, createdAt: adminDate(entry.createdAt) })),
});
