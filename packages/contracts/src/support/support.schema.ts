import { z } from "zod";

import {
  adminNoteTextSchema,
  adminPaginationShape,
  adminRecordIdSchema,
  adminRecordVersionSchema,
  adminResponse,
  adminSearchSchema,
  adminTimestampSchema,
  adminTotalSchema,
} from "../admin/admin-shared.schema.ts";
import {
  nonEmptyBoundedString,
  paginationMetaSchema,
} from "../http/http.schema.ts";

const textField = (min: number, max: number) =>
  z.string().trim().min(min).pipe(nonEmptyBoundedString(max));

const supportEmailSchema = z.string().trim().max(320).pipe(z.email());
const issueTypeSchema = z.enum([
  "broken-image",
  "text-formatting",
  "incorrect-work",
  "community",
  "account",
  "advertisement",
  "other",
]);
const affectedUrlSchema = textField(1, 2048).refine((value) => {
  if (/[\p{Cc}\s\\]/u.test(value)) return false;
  if (value.startsWith("/") && !value.startsWith("//")) return true;
  if (!/^https?:\/\//iu.test(value)) return false;
  const url = URL.parse(value);
  return url !== null && url.username === "" && url.password === "";
}, "Use a site-relative path or an HTTP/HTTPS URL.");
const kind = z.enum(["contact", "issue"]);
const status = z.enum(["unread", "open", "resolved", "archived"]);
const sender = z.enum(["visitor", "registered"]);

export const contactSubmissionInputSchema = z.strictObject({
  attemptId: adminRecordIdSchema,
  name: textField(2, 100),
  email: supportEmailSchema,
  subject: textField(3, 160),
  message: textField(20, 3000),
});
export const issueSubmissionInputSchema = z.strictObject({
  attemptId: adminRecordIdSchema,
  type: issueTypeSchema,
  url: affectedUrlSchema,
  description: textField(30, 3000),
  email: z
    .union([z.string().trim().pipe(z.literal("")), supportEmailSchema])
    .optional(),
});
export const supportSubmissionResponseSchema = adminResponse(
  z.strictObject({ accepted: z.literal(true) }),
);
export const supportParamsSchema = z.strictObject({
  submissionId: adminRecordIdSchema,
});
export const supportListQuerySchema = z
  .strictObject({
    ...adminPaginationShape,
    search: adminSearchSchema.optional(),
    kind: kind.optional(),
    issueType: issueTypeSchema.optional(),
    status: status.optional(),
    sender: sender.optional(),
    from: z.iso.date().optional(),
    through: z.iso.date().optional(),
  })
  .refine(
    ({ from, through }) =>
      from === undefined || through === undefined || from <= through,
    {
      path: ["through"],
      message: "End date must be on or after the start date.",
    },
  );
export const supportStatusInputSchema = z.strictObject({
  action: z.enum([
    "read",
    "mark_unread",
    "reopen",
    "resolve",
    "archive",
    "restore",
  ]),
  expectedVersion: adminRecordVersionSchema,
});
export const supportNoteInputSchema = z.strictObject({
  internalNote: adminNoteTextSchema.nullable(),
  expectedVersion: adminRecordVersionSchema,
});
const supportFields = {
  id: adminRecordIdSchema,
  email: supportEmailSchema.nullable(),
  sender: sender,
  status,
  version: adminRecordVersionSchema,
  createdAt: adminTimestampSchema,
};
const contactFields = {
  kind: z.literal("contact"),
  name: textField(2, 100),
  email: supportEmailSchema,
  subject: textField(3, 160),
};
const issueFields = { kind: z.literal("issue"), issueType: issueTypeSchema };
export const supportSummarySchema = z.discriminatedUnion("kind", [
  z.strictObject({
    ...supportFields,
    ...contactFields,
    message: textField(20, 3000),
  }),
  z.strictObject({
    ...supportFields,
    ...issueFields,
    message: textField(30, 3000),
  }),
]);
const neighbor = z.strictObject({
  id: adminRecordIdSchema,
  subject: z.string().nullable(),
});
const detailFields = {
  navigation: z
    .strictObject({ previous: neighbor.nullable(), next: neighbor.nullable() })
    .optional(),
  userId: adminRecordIdSchema.nullable(),
  internalNote: adminNoteTextSchema.nullable(),
  archivedFrom: status.exclude(["archived"]).nullable(),
  replyMailto: z.string().startsWith("mailto:").nullable(),
  updatedAt: adminTimestampSchema,
};
export const supportDetailSchema = z.discriminatedUnion("kind", [
  supportSummarySchema.options[0].extend(detailFields),
  supportSummarySchema.options[1].extend({
    ...detailFields,
    affectedUrl: affectedUrlSchema,
  }),
]);
export const supportListResponseSchema = adminResponse(
  z.strictObject({
    items: z.array(supportSummarySchema).max(100),
    pagination: paginationMetaSchema,
    counts: z.strictObject({
      unread: adminTotalSchema,
      open: adminTotalSchema,
      resolved: adminTotalSchema,
      archived: adminTotalSchema,
    }),
  }),
);
export const supportDetailResponseSchema = adminResponse(supportDetailSchema);

export type ContactSubmissionInput = z.output<
  typeof contactSubmissionInputSchema
>;
export type IssueSubmissionInput = z.output<typeof issueSubmissionInputSchema>;
export type SupportListQuery = z.output<typeof supportListQuerySchema>;
export type SupportStatusInput = z.output<typeof supportStatusInputSchema>;
export type SupportNoteInput = z.output<typeof supportNoteInputSchema>;
