import { z } from "zod";

import { giftTypeSchema } from "../gifts/gift-kind.ts";
import { paginationMetaSchema } from "../http/http.schema.ts";
import {
  adminNoteTextSchema,
  adminPaginationShape,
  adminRecordIdSchema,
  adminRecordVersionSchema,
  adminResponse,
  adminSearchSchema,
  adminTimestampSchema,
  adminTotalSchema,
} from "./admin-shared.schema.ts";

export const ADMIN_USER_DETAIL_LIMIT = 20;
export const adminUserRoleSchema = z.enum(["user", "admin"]);
export const adminUserStatusSchema = z.enum([
  "active",
  "pending_verification",
  "suspended",
]);
export const adminUserParamsSchema = z.strictObject({
  userId: adminRecordIdSchema,
});
export const adminUserQuerySchema = z.strictObject({
  ...adminPaginationShape,
  search: adminSearchSchema.optional(),
  status: adminUserStatusSchema.optional(),
  role: adminUserRoleSchema.optional(),
  gifts: z.enum(["has_gifts", "no_gifts"]).optional(),
});
export const adminUserRowSchema = z.strictObject({
  id: adminRecordIdSchema,
  name: z.string(),
  email: z.email(),
  status: adminUserStatusSchema,
  role: adminUserRoleSchema,
  statusVersion: adminRecordVersionSchema,
  joinedAt: adminTimestampSchema,
  lastActiveAt: adminTimestampSchema.nullable(),
  giftsCount: adminTotalSchema,
});
export const adminUserNoteInputSchema = z.strictObject({
  content: adminNoteTextSchema,
  attemptId: adminRecordIdSchema.optional(),
});
export const adminUserStatusInputSchema = z.discriminatedUnion("status", [
  z.strictObject({
    status: z.literal("suspended"),
    expectedVersion: adminRecordVersionSchema,
    reason: adminNoteTextSchema,
  }),
  z.strictObject({
    status: z.literal("active"),
    expectedVersion: adminRecordVersionSchema,
  }),
]);
const timedEntry = {
  id: adminRecordIdSchema,
  actor: z.strictObject({ id: adminRecordIdSchema, name: z.string() }),
  createdAt: adminTimestampSchema,
};
export const adminUserNoteSchema = z.strictObject({
  ...timedEntry,
  content: adminNoteTextSchema,
});
const accountStatusEventSchema = z.strictObject({
  ...timedEntry,
  status: z.enum(["active", "suspended"]),
  version: adminRecordVersionSchema,
  reason: adminNoteTextSchema.nullable(),
});
const discussionEventSchema = z.strictObject({
  ...timedEntry,
  commentId: adminRecordIdSchema,
  kind: z.string(),
  fromState: z.string(),
  toState: z.string(),
  reason: z.string().nullable(),
  note: z.string().nullable(),
});
const bookmark = z.strictObject({
  workId: adminRecordIdSchema,
  workTitle: z.string(),
  coverImage: z.string().nullable(),
  totalChapters: adminTotalSchema,
  addedAt: adminTimestampSchema,
});
const progress = z.strictObject({
  workId: adminRecordIdSchema,
  workTitle: z.string(),
  chapterId: adminRecordIdSchema,
  lastChapterNumber: z.number().int().positive(),
  lastChapterTitle: z.string(),
  lastReadAt: adminTimestampSchema,
});
const grant = z.strictObject({
  grantId: adminRecordIdSchema,
  giftId: adminRecordIdSchema,
  giftName: z.string(),
  giftType: giftTypeSchema,
  grantedAt: adminTimestampSchema,
  grantedBy: z.string().nullable(),
  reason: z.string().nullable(),
});

export const adminUserListResponseSchema = adminResponse(
  z.strictObject({
    items: z.array(adminUserRowSchema).max(100),
    pagination: paginationMetaSchema,
    counts: z.strictObject({
      active: adminTotalSchema,
      suspended: adminTotalSchema,
      hasGifts: adminTotalSchema,
    }),
  }),
);
export const adminUserDetailResponseSchema = adminResponse(
  adminUserRowSchema.extend({
    bookmarks: z.array(bookmark).max(ADMIN_USER_DETAIL_LIMIT),
    readingProgress: z.array(progress).max(ADMIN_USER_DETAIL_LIMIT),
    ownedGifts: z.array(grant).max(ADMIN_USER_DETAIL_LIMIT),
    moderationNotes: z.array(adminUserNoteSchema).max(ADMIN_USER_DETAIL_LIMIT),
    statusHistory: z
      .array(accountStatusEventSchema)
      .max(ADMIN_USER_DETAIL_LIMIT),
    discussionHistory: z
      .array(discussionEventSchema)
      .max(ADMIN_USER_DETAIL_LIMIT),
    totals: z.strictObject({
      bookmarks: adminTotalSchema,
      readingProgress: adminTotalSchema,
      ownedGifts: adminTotalSchema,
      moderationNotes: adminTotalSchema,
      statusHistory: adminTotalSchema,
      discussionHistory: adminTotalSchema,
    }),
  }),
);
export const adminUserNoteResponseSchema = adminResponse(adminUserNoteSchema);
export const adminUserStatusResponseSchema = adminResponse(
  z.strictObject({
    id: adminRecordIdSchema,
    status: z.enum(["active", "suspended"]),
    statusVersion: adminRecordVersionSchema,
  }),
);

export type AdminUserQuery = z.output<typeof adminUserQuerySchema>;
export type AdminUserNoteInput = z.output<typeof adminUserNoteInputSchema>;
export type AdminUserStatusInput = z.output<typeof adminUserStatusInputSchema>;
