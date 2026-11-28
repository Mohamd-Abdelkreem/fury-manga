import { PublicationStatus, UserRole, UserStatus } from "@fury/database";

import type { AdminUserRecord, UserHistory } from "./admin-users.queries.js";

const adminUserStatus = {
  [UserStatus.ACTIVE]: "active",
  [UserStatus.SUSPENDED]: "suspended",
  [UserStatus.PENDING_VERIFICATION]: "pending_verification",
} as const;

export const mapAdminUser = (
  row: AdminUserRecord,
  lastActivity: Date | null,
) => ({
  id: row.id,
  name: row.fullName,
  email: row.email,
  status: adminUserStatus[row.status],
  role: row.role === UserRole.ADMIN ? ("admin" as const) : ("user" as const),
  statusVersion: row.statusVersion,
  joinedAt: row.createdAt.toISOString(),
  lastActiveAt: lastActivity?.toISOString() ?? null,
  giftsCount: row._count.receivedGiftGrants,
});

const person = (actor: { id: string; fullName: string }) => ({
  id: actor.id,
  name: actor.fullName,
});

export const mapAdminNote = (
  note: UserHistory["receivedAdminNotes"][number],
) => ({
  id: note.id,
  content: note.content,
  actor: person(note.actor),
  createdAt: note.createdAt.toISOString(),
});

export const mapAdminUserHistory = (history: UserHistory) => ({
  bookmarks: history.bookmarks.map(({ work, savedAt }) => ({
    workId: work.id,
    workTitle: work.title,
    coverImage:
      work.publicationStatus === PublicationStatus.PUBLISHED
        ? `/api/v1/content/works/${encodeURIComponent(work.slug)}/cover`
        : null,
    totalChapters: work._count.chapters,
    addedAt: savedAt.toISOString(),
  })),
  readingProgress: history.readingProgress.map(({ chapter, updatedAt }) => ({
    workId: chapter.work.id,
    workTitle: chapter.work.title,
    chapterId: chapter.id,
    lastChapterNumber: chapter.number,
    lastChapterTitle: chapter.title,
    lastReadAt: updatedAt.toISOString(),
  })),
  ownedGifts: history.receivedGiftGrants.map(
    ({ id, giftId, gift, grantedAt, grantedBy, reason }) => ({
      grantId: id,
      giftId,
      giftName: gift.name,
      giftType: gift.type,
      grantedAt: grantedAt.toISOString(),
      grantedBy: grantedBy?.fullName ?? null,
      reason,
    }),
  ),
  moderationNotes: history.receivedAdminNotes.map(mapAdminNote),
  statusHistory: history.receivedStatusEvents.map((event) => ({
    id: event.id,
    status: adminUserStatus[event.status],
    reason: event.reason,
    version: event.version,
    actor: person(event.actor),
    createdAt: event.createdAt.toISOString(),
  })),
  discussionHistory: history.events.map((event) => ({
    id: event.id,
    commentId: event.commentId,
    kind: event.kind,
    fromState: event.fromState,
    toState: event.toState,
    reason: event.reason,
    note: event.note,
    actor: person(event.actor),
    createdAt: event.at.toISOString(),
  })),
  totals: {
    bookmarks: history._count.bookmarks,
    readingProgress: history._count.readingProgress,
    ownedGifts: history._count.receivedGiftGrants,
    moderationNotes: history._count.receivedAdminNotes,
    statusHistory: history._count.receivedStatusEvents,
    discussionHistory: history.discussionTotal,
  },
});
