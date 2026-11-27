import { z } from "zod";

import {
  contentSlugSchema,
  positiveIntegerSchema,
} from "../content/content.schema.ts";
import {
  nonEmptyBoundedString,
  paginationMetaSchema,
  paginationQuerySchema,
  successEnvelopeSchema,
} from "../http/http.schema.ts";
import {
  communityCommandParamsSchema,
  communityIdSchema,
  communityStoredTextSchema,
  communityTimestampSchema,
  communityVersionSchema,
  hasCompleteCommunityPage,
  hasValidCommunityCharacters,
  optionalCommunityTextSchema,
  reportReasonSchema,
} from "./community.schema.ts";

export const MODERATION_PAGE_SIZE = 8;
export const MODERATION_MAX_REVIEWED_REPORTS = 100;
const moderationSnippetLength = 160;
const moderationMaxPage =
  Math.floor(Number.MAX_SAFE_INTEGER / MODERATION_PAGE_SIZE) + 1;

const moderationSearchPageSchema = z
  .number()
  .int()
  .min(1)
  .max(moderationMaxPage);
const moderationSearchTextSchema = z
  .string()
  .trim()
  .max(100)
  .refine(hasValidCommunityCharacters, {
    message: "must not contain unsupported characters",
  })
  .optional();

export const commentVisibilitySchema = z.enum([
  "visible",
  "hidden",
  "author_deleted",
]);
export const commentReportStatusSchema = z.enum([
  "open",
  "under_review",
  "resolved",
  "dismissed",
]);
export const reportOutcomeSchema = z.enum([
  "comment_hidden",
  "no_violation",
  "duplicate",
  "user_reviewed",
]);

const moderationSearchSchema = z.strictObject({
  page: moderationSearchPageSchema.default(1),
  q: moderationSearchTextSchema,
});

export const listAdminCommentsInputSchema = moderationSearchSchema.extend({
  workId: communityIdSchema.optional(),
  chapterId: communityIdSchema.optional(),
  visibility: commentVisibilitySchema.optional(),
  reported: z.boolean().optional(),
});
export const listAdminReportsInputSchema = moderationSearchSchema.extend({
  commentId: communityIdSchema.optional(),
  status: commentReportStatusSchema.optional(),
  reason: reportReasonSchema.optional(),
});
export const listFilterChoicesInputSchema = z.discriminatedUnion("kind", [
  moderationSearchSchema.extend({
    kind: z.literal("work"),
    workId: communityIdSchema.optional(),
  }),
  moderationSearchSchema.extend({
    kind: z.literal("chapter"),
    workId: communityIdSchema,
  }),
]);
export const moderationReportParamsSchema = z.strictObject({
  reportId: communityIdSchema,
});
export const moderationHistoryQuerySchema = z.strictObject({
  page: paginationQuerySchema.shape.page.pipe(moderationSearchPageSchema),
});

const versionedCommandSchema = communityCommandParamsSchema.extend({
  expectedVersion: communityVersionSchema,
});
export const setVisibilityInputSchema = z
  .discriminatedUnion("visibility", [
    versionedCommandSchema.extend({
      visibility: z.literal("hidden"),
      reason: optionalCommunityTextSchema,
    }),
    versionedCommandSchema.extend({ visibility: z.literal("visible") }),
  ])
  .transform((decision) => {
    if (decision.visibility === "visible") return decision;
    const { reason, ...hide } = decision;
    return reason === undefined ? hide : { ...hide, reason };
  });
export const startReviewInputSchema = versionedCommandSchema;
export const dismissReportInputSchema = versionedCommandSchema
  .extend({ note: optionalCommunityTextSchema })
  .transform(({ note, ...dismissal }) =>
    note === undefined ? dismissal : { ...dismissal, note },
  );

const reviewedReportsSchema = z
  .array(
    z.strictObject({
      reportId: communityIdSchema,
      version: communityVersionSchema,
    }),
  )
  .min(1)
  .max(MODERATION_MAX_REVIEWED_REPORTS)
  .refine(
    (members) =>
      new Set(members.map(({ reportId }) => reportId)).size === members.length,
    {
      message: "reviewed report IDs must be distinct",
    },
  );
const resolveReportsCommandSchema = communityCommandParamsSchema.extend({
  reviewed: reviewedReportsSchema,
  note: optionalCommunityTextSchema,
});
export const resolveReportsInputSchema = z
  .discriminatedUnion("outcome", [
    resolveReportsCommandSchema.extend({
      outcome: z.literal("comment_hidden"),
      expectedCommentVersion: communityVersionSchema,
    }),
    resolveReportsCommandSchema.extend({
      outcome: reportOutcomeSchema.exclude(["comment_hidden"]),
    }),
  ])
  .transform(({ note, ...decision }) =>
    note === undefined ? decision : { ...decision, note },
  );

const moderationPersonSchema = z.strictObject({
  id: communityIdSchema,
  name: nonEmptyBoundedString(150),
});
const moderationTargetFields = {
  work: z.strictObject({
    id: communityIdSchema,
    slug: contentSlugSchema,
    title: nonEmptyBoundedString(200),
  }),
  chapter: z
    .strictObject({
      id: communityIdSchema,
      number: positiveIntegerSchema,
      title: nonEmptyBoundedString(200),
    })
    .nullable(),
};
const countSchema = z.number().int().min(0);
export const adminCommentSchema = z.strictObject({
  id: communityIdSchema,
  version: communityVersionSchema,
  visibility: commentVisibilitySchema,
  body: communityStoredTextSchema,
  createdAt: communityTimestampSchema,
  updatedAt: communityTimestampSchema,
  author: moderationPersonSchema,
  ...moderationTargetFields,
  likeCount: countSchema,
  reportCount: countSchema,
});

export const adminReportSummarySchema = z
  .strictObject({
    id: communityIdSchema,
    commentId: communityIdSchema,
    version: communityVersionSchema,
    status: commentReportStatusSchema,
    reason: reportReasonSchema,
    createdAt: communityTimestampSchema,
    reporter: moderationPersonSchema,
    author: moderationPersonSchema,
    ...moderationTargetFields,
    snippet: z
      .string()
      .min(1)
      .refine(hasValidCommunityCharacters)
      .refine((text) => Array.from(text).length <= moderationSnippetLength, {
        message: "must contain at most 160 Unicode scalars",
      }),
  })
  .refine(({ reporter, author }) => reporter.id !== author.id, {
    path: ["reporter", "id"],
    message: "a reporter must differ from the comment author",
  });

const adminReportDetailBaseSchema = adminReportSummarySchema.safeExtend({
  description: communityStoredTextSchema.nullable(),
  reportedBody: communityStoredTextSchema,
  reportedCommentVersion: communityVersionSchema,
});
const closedReportSchema = adminReportDetailBaseSchema.safeExtend({
  resolutionNote: communityStoredTextSchema.nullable(),
  closedBy: moderationPersonSchema,
  closedAt: communityTimestampSchema,
});
export const adminReportDetailSchema = z
  .discriminatedUnion("status", [
    adminReportDetailBaseSchema.safeExtend({
      status: commentReportStatusSchema.extract(["open", "under_review"]),
      outcome: z.null(),
      resolutionNote: z.null(),
      closedBy: z.null(),
      closedAt: z.null(),
    }),
    closedReportSchema.safeExtend({
      status: z.literal("dismissed"),
      outcome: z.literal("no_violation"),
    }),
    closedReportSchema.safeExtend({
      status: z.literal("resolved"),
      outcome: reportOutcomeSchema,
    }),
  ])
  .refine(
    ({ snippet, reportedBody }) =>
      snippet ===
      Array.from(reportedBody).slice(0, moderationSnippetLength).join(""),
    {
      path: ["snippet"],
      message: "the snippet must match the report-time text",
    },
  );

const moderationEventBaseSchema = z.strictObject({
  id: communityIdSchema,
  actor: moderationPersonSchema,
  at: communityTimestampSchema,
  commentId: communityIdSchema,
});
const commentEventSchema = moderationEventBaseSchema.extend({
  reportId: z.null(),
  outcome: z.null(),
  note: z.null(),
});
const reportEventSchema = moderationEventBaseSchema.extend({
  reportId: communityIdSchema,
  from: commentReportStatusSchema.extract(["open", "under_review"]),
  reason: z.null(),
});
export const moderationEventSchema = z.discriminatedUnion("kind", [
  commentEventSchema.extend({
    kind: z.literal("hide"),
    from: z.literal("visible"),
    to: z.literal("hidden"),
    reason: communityStoredTextSchema,
  }),
  commentEventSchema.extend({
    kind: z.literal("restore"),
    from: z.literal("hidden"),
    to: z.literal("visible"),
    reason: z.null(),
  }),
  reportEventSchema.extend({
    kind: z.literal("review"),
    from: z.literal("open"),
    to: z.literal("under_review"),
    outcome: z.null(),
    note: z.null(),
  }),
  reportEventSchema.extend({
    kind: z.literal("resolve"),
    to: z.literal("resolved"),
    outcome: reportOutcomeSchema,
    note: communityStoredTextSchema.nullable(),
  }),
  reportEventSchema.extend({
    kind: z.literal("dismiss"),
    to: z.literal("dismissed"),
    outcome: z.literal("no_violation"),
    note: communityStoredTextSchema.nullable(),
  }),
]);

const moderationPageSchema = <TSchema extends z.ZodType<{ id: string }>>(
  rows: TSchema,
) =>
  z
    .strictObject({
      items: z.array(rows).max(MODERATION_PAGE_SIZE),
      pagination: paginationMetaSchema.safeExtend({
        limit: z.literal(MODERATION_PAGE_SIZE),
      }),
    })
    .refine(hasCompleteCommunityPage, {
      path: ["items"],
      message: "page must contain the expected number of distinct records",
    });

const commentCountKey = {
  visible: "visible",
  hidden: "hidden",
  author_deleted: "authorDeleted",
} as const;

const reportCountKey = {
  open: "open",
  under_review: "underReview",
  resolved: "resolved",
  dismissed: "dismissed",
} as const;

export const adminCommentListSchema = moderationPageSchema(adminCommentSchema)
  .safeExtend({
    totals: z.strictObject({
      total: countSchema,
      visible: countSchema,
      hidden: countSchema,
      authorDeleted: countSchema,
      reported: countSchema,
    }),
  })
  .refine(
    ({ items, pagination, totals }) =>
      totals.total === totals.visible + totals.hidden + totals.authorDeleted &&
      totals.reported <= totals.total &&
      pagination.total <= totals.total &&
      commentVisibilitySchema.options.every(
        (visibility) =>
          items.filter((item) => item.visibility === visibility).length <=
          totals[commentCountKey[visibility]],
      ) &&
      items.filter(({ reportCount }) => reportCount > 0).length <=
        totals.reported &&
      items.filter(({ reportCount }) => reportCount === 0).length <=
        totals.total - totals.reported,
    {
      path: ["totals"],
      message: "counts must agree with the total number of comments",
    },
  );

export const adminReportListSchema = moderationPageSchema(
  adminReportSummarySchema,
)
  .safeExtend({
    totals: z.strictObject({
      open: countSchema,
      underReview: countSchema,
      resolved: countSchema,
      dismissed: countSchema,
    }),
  })
  .refine(
    ({ items, pagination, totals }) =>
      pagination.total <=
        totals.open + totals.underReview + totals.resolved + totals.dismissed &&
      commentReportStatusSchema.options.every(
        (status) =>
          items.filter((item) => item.status === status).length <=
          totals[reportCountKey[status]],
      ),
    { path: ["totals"], message: "counts must accommodate the reported page" },
  )
  .refine(
    ({ items }) => {
      const activePairs = new Set<string>();
      for (const { commentId, reporter, status } of items) {
        if (status !== "open" && status !== "under_review") continue;
        const pair = `${commentId}:${reporter.id}`;
        if (activePairs.has(pair)) return false;
        activePairs.add(pair);
      }
      return true;
    },
    {
      path: ["items"],
      message: "each reporter may have one active filing per comment",
    },
  );

export const adminCommentDetailSchema = z
  .strictObject({
    comment: adminCommentSchema,
    hiddenReason: communityStoredTextSchema.nullable(),
  })
  .refine(
    ({ comment, hiddenReason }) =>
      (comment.visibility === "hidden") === (hiddenReason !== null),
    {
      path: ["hiddenReason"],
      message: "only hidden comments carry a hide reason",
    },
  );
export const adminReportContextSchema = z
  .strictObject({
    report: adminReportDetailSchema,
    comment: adminCommentSchema,
  })
  .refine(
    ({ report, comment }) =>
      report.commentId === comment.id &&
      report.author.id === comment.author.id &&
      report.author.name === comment.author.name &&
      report.work.id === comment.work.id &&
      report.work.slug === comment.work.slug &&
      report.work.title === comment.work.title &&
      report.chapter?.id === comment.chapter?.id &&
      report.chapter?.number === comment.chapter?.number &&
      report.chapter?.title === comment.chapter?.title &&
      report.reportedCommentVersion <= comment.version &&
      (report.reportedCommentVersion < comment.version ||
        report.reportedBody === comment.body),
    {
      path: ["report"],
      message:
        "report evidence must agree with the current comment identity and revision",
    },
  )
  .refine(({ comment }) => comment.reportCount > 0, {
    path: ["comment", "reportCount"],
    message: "the comment's count must include this report",
  });
export const moderationHistorySchema = moderationPageSchema(
  moderationEventSchema,
);
export const moderationFilterChoicesSchema = moderationPageSchema(
  z.strictObject({
    id: communityIdSchema,
    label: nonEmptyBoundedString(200),
  }),
);

const moderationReadEnvelopeSchema = successEnvelopeSchema.safeExtend({
  statusCode: z.literal(200),
});
export const moderationReadResponseSchemas = {
  listAdminComments: moderationReadEnvelopeSchema.safeExtend({
    data: adminCommentListSchema,
  }),
  listAdminReports: moderationReadEnvelopeSchema.safeExtend({
    data: adminReportListSchema,
  }),
  getAdminComment: moderationReadEnvelopeSchema.safeExtend({
    data: adminCommentDetailSchema,
  }),
  getAdminReport: moderationReadEnvelopeSchema.safeExtend({
    data: adminReportContextSchema,
  }),
  listHistory: moderationReadEnvelopeSchema.safeExtend({
    data: moderationHistorySchema,
  }),
  listFilterChoices: moderationReadEnvelopeSchema.safeExtend({
    data: moderationFilterChoicesSchema,
  }),
};

export type ListAdminCommentsInput = z.infer<
  typeof listAdminCommentsInputSchema
>;
export type ListAdminReportsInput = z.infer<typeof listAdminReportsInputSchema>;
export type ListFilterChoicesInput = z.infer<
  typeof listFilterChoicesInputSchema
>;
export type SetVisibilityInput = z.infer<typeof setVisibilityInputSchema>;
export type StartReviewInput = z.infer<typeof startReviewInputSchema>;
export type DismissReportInput = z.infer<typeof dismissReportInputSchema>;
export type ResolveReportsInput = z.infer<typeof resolveReportsInputSchema>;
export type AdminComment = z.infer<typeof adminCommentSchema>;
export type AdminReportSummary = z.infer<typeof adminReportSummarySchema>;
export type AdminReportDetail = z.infer<typeof adminReportDetailSchema>;
export type ModerationEventView = z.infer<typeof moderationEventSchema>;
export type AdminCommentList = z.infer<typeof adminCommentListSchema>;
export type AdminReportList = z.infer<typeof adminReportListSchema>;
export type AdminCommentDetail = z.infer<typeof adminCommentDetailSchema>;
export type AdminReportContext = z.infer<typeof adminReportContextSchema>;
export type ModerationHistory = z.infer<typeof moderationHistorySchema>;
export type ModerationFilterChoices = z.infer<
  typeof moderationFilterChoicesSchema
>;
