import { describe, expect, it } from "vitest";

import {
  adminCommentListSchema,
  adminReportContextSchema,
  adminReportListSchema,
  adminReportDetailSchema,
  adminReportSummarySchema,
  dismissReportInputSchema,
  listAdminCommentsInputSchema,
  listAdminReportsInputSchema,
  listFilterChoicesInputSchema,
  moderationEventSchema,
  moderationFilterChoicesSchema,
  moderationHistorySchema,
  resolveReportsInputSchema,
  setVisibilityInputSchema,
} from "../index.ts";

const commandId = "f0000000-0000-4000-8000-000000000001";
const commentId = "f0000000-0000-4000-8000-000000000002";
const workId = "f0000000-0000-4000-8000-000000000003";
const adminId = "f0000000-0000-4000-8000-000000000004";
const createdAt = "2026-11-25T12:00:00.000Z";

const reportId = (index: number): string =>
  "f0000000-0000-4000-8000-" + index.toString(16).padStart(12, "0");

const reviewedReports = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    reportId: reportId(index),
    version: 1,
  }));

const decision = {
  commandId,
  outcome: "no_violation",
  reviewed: reviewedReports(1),
};

it("requires every moderation page to reconcile with its reported total", () => {
  const metadata = {
    page: 1,
    limit: 8,
    total: 1,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false,
  };
  const missing = { items: [], pagination: metadata };
  expect(
    adminCommentListSchema.safeParse({
      ...missing,
      totals: {
        total: 1,
        visible: 1,
        hidden: 0,
        authorDeleted: 0,
        reported: 0,
      },
    }).success,
  ).toBe(false);
  expect(
    adminReportListSchema.safeParse({
      ...missing,
      totals: { open: 1, underReview: 0, resolved: 0, dismissed: 0 },
    }).success,
  ).toBe(false);
  expect(moderationHistorySchema.safeParse(missing).success).toBe(false);
  expect(moderationFilterChoicesSchema.safeParse(missing).success).toBe(false);
  const choice = { id: workId, label: "Work" };
  expect(
    moderationFilterChoicesSchema.safeParse({
      items: [choice, choice],
      pagination: { ...metadata, total: 2 },
    }).success,
  ).toBe(false);
  expect(
    moderationFilterChoicesSchema.safeParse({
      ...missing,
      pagination: { ...metadata, total: 0, totalPages: 0 },
    }).success,
  ).toBe(true);
});

describe("moderation search inputs", () => {
  it("enforces bounded private JSON filters with strict boolean and integer fields", () => {
    expect(
      listAdminCommentsInputSchema.parse({
        reported: false,
        workId,
        q: " term ",
      }),
    ).toEqual({ page: 1, reported: false, workId, q: "term" });
    expect(
      listAdminCommentsInputSchema.safeParse({ reported: "false" }).success,
    ).toBe(false);
    expect(listAdminReportsInputSchema.safeParse({ page: "2" }).success).toBe(
      false,
    );
    expect(
      listAdminReportsInputSchema.safeParse({
        page: Math.floor(Number.MAX_SAFE_INTEGER / 8) + 2,
      }).success,
    ).toBe(false);
    expect(
      listAdminReportsInputSchema.safeParse({ q: "x".repeat(101) }).success,
    ).toBe(false);
    expect(
      listAdminReportsInputSchema.safeParse({ query: "wrong field" }).success,
    ).toBe(false);
    expect(
      listFilterChoicesInputSchema.safeParse({ kind: "chapter" }).success,
    ).toBe(false);
    expect(
      listFilterChoicesInputSchema.parse({ kind: "chapter", workId }),
    ).toEqual({ kind: "chapter", workId, page: 1 });
  });
});

describe("moderation command inputs", () => {
  it.each([
    [0, false],
    [1, true],
    [100, true],
    [101, false],
  ])(
    "allows a deliberate bounded group of %i reports=%s",
    (count, accepted) => {
      expect(
        resolveReportsInputSchema.safeParse({
          ...decision,
          reviewed: reviewedReports(count),
        }).success,
      ).toBe(accepted);
    },
  );

  it("rejects duplicate UUIDs across case, invalid versions and a missing reviewed comment revision", () => {
    const [first] = reviewedReports(1);
    if (first === undefined) throw new Error("Missing reviewed test fixture.");
    expect(
      resolveReportsInputSchema.safeParse({
        ...decision,
        reviewed: [
          first,
          { ...first, reportId: first.reportId.toUpperCase(), version: 2 },
        ],
      }).success,
    ).toBe(false);
    expect(
      resolveReportsInputSchema.safeParse({
        ...decision,
        reviewed: [{ ...first, version: 0 }],
      }).success,
    ).toBe(false);
    expect(
      resolveReportsInputSchema.safeParse({
        ...decision,
        outcome: "comment_hidden",
      }).success,
    ).toBe(false);
    expect(
      resolveReportsInputSchema.safeParse({
        ...decision,
        expectedCommentVersion: 1,
      }).success,
    ).toBe(false);
    expect(
      resolveReportsInputSchema.safeParse({
        ...decision,
        outcome: "comment_hidden",
        expectedCommentVersion: 1,
      }).success,
    ).toBe(true);
  });

  it("uses the same trim, omission and UTF-16 boundaries for each private moderation text input", () => {
    const versionedCommand = { commandId, expectedVersion: 1 };
    const hide = { ...versionedCommand, visibility: "hidden" };
    const privateText = "😀".repeat(500);
    const cases = [
      { schema: setVisibilityInputSchema, command: hide, field: "reason" },
      {
        schema: dismissReportInputSchema,
        command: versionedCommand,
        field: "note",
      },
      { schema: resolveReportsInputSchema, command: decision, field: "note" },
    ];
    for (const { schema, command, field } of cases) {
      expect(schema.parse({ ...command, [field]: " " })).toEqual(command);
      expect(
        schema.parse({ ...command, [field]: " " + privateText + " " }),
      ).toEqual({ ...command, [field]: privateText });
      expect(
        schema.safeParse({ ...command, [field]: privateText + "x" }).success,
      ).toBe(false);
    }
    expect(
      setVisibilityInputSchema.safeParse({
        ...versionedCommand,
        visibility: "visible",
        reason: "forged",
      }).success,
    ).toBe(false);
  });
});

describe("private moderation projections", () => {
  const actor = { id: adminId, name: "Moderator" };
  const filing = {
    id: reportId(15),
    commentId,
    version: 1,
    reason: "spam",
    createdAt,
    reporter: { id: reportId(12), name: "Reporter" },
    author: { id: reportId(13), name: "Author" },
    work: { id: workId, slug: "a-work", title: "A Work" },
    chapter: null,
    snippet: "Report-time text",
    description: "Private explanation",
    reportedBody: "Report-time text",
    reportedCommentVersion: 1,
  };

  const single = {
    page: 1,
    limit: 8,
    total: 1,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false,
  };

  it("accepts matching evidence and an earlier revision, and rejects contradictory detail", () => {
    const snippet = "😀".repeat(159) + "\n";
    const reportedBody = snippet + "Report text beyond the snippet";
    const chapter = { id: reportId(20), number: 2, title: "Chapter Two" };
    const report = {
      ...filing,
      chapter,
      snippet,
      reportedBody,
      status: "open",
      outcome: null,
      resolutionNote: null,
      closedBy: null,
      closedAt: null,
    };
    const comment = {
      id: commentId,
      version: 1,
      visibility: "visible",
      body: reportedBody,
      createdAt,
      updatedAt: createdAt,
      author: filing.author,
      work: filing.work,
      chapter,
      likeCount: 0,
      reportCount: 1,
    };
    expect(
      adminReportContextSchema.parse({ comment, report }).report.snippet,
    ).toBe(snippet);
    expect(
      adminReportContextSchema.parse({
        comment: { ...comment, version: 2, body: "Edited comment" },
        report,
      }).report.reportedBody,
    ).toBe(reportedBody);
    for (const conflictingReport of [
      { ...report, author: actor },
      { ...report, reporter: { ...actor, id: filing.author.id.toUpperCase() } },
      { ...report, work: { ...report.work, id: reportId(19) } },
      { ...report, chapter: { ...chapter, id: reportId(21) } },
      { ...report, chapter: null },
      { ...report, reportedBody: "Different", snippet: "Different" },
      { ...report, snippet: snippet.trimEnd() },
    ]) {
      expect(
        adminReportContextSchema.safeParse({
          comment,
          report: conflictingReport,
        }).success,
      ).toBe(false);
    }
    expect(
      adminReportContextSchema.safeParse({
        comment: { ...comment, reportCount: 0 },
        report,
      }).success,
    ).toBe(false);
  });

  it("checks active reporter and comment pairs within a report page", () => {
    const {
      description: _description,
      reportedBody: _body,
      reportedCommentVersion: _version,
      ...summary
    } = filing;
    const open = { ...summary, status: "open" };
    const underReview = {
      ...summary,
      id: reportId(16),
      reporter: { ...summary.reporter, id: summary.reporter.id.toUpperCase() },
      status: "under_review",
    };
    const page = (items: [typeof open, typeof underReview]) => ({
      items,
      pagination: { ...single, total: 2 },
      totals: { open: 1, underReview: 1, resolved: 1, dismissed: 0 },
    });
    expect(
      adminReportListSchema.safeParse(page([open, underReview])).success,
    ).toBe(false);
    expect(
      adminReportListSchema.safeParse(
        page([open, { ...underReview, status: "resolved" }]),
      ).success,
    ).toBe(true);
    expect(
      adminReportListSchema.safeParse(
        page([open, { ...underReview, commentId: reportId(19) }]),
      ).success,
    ).toBe(true);
    expect(
      adminReportListSchema.safeParse(
        page([
          open,
          {
            ...underReview,
            reporter: { ...underReview.reporter, id: reportId(17) },
          },
        ]),
      ).success,
    ).toBe(true);
    expect(
      adminReportSummarySchema.safeParse({
        ...open,
        reporter: { ...open.reporter, id: open.author.id.toUpperCase() },
      }).success,
    ).toBe(false);
  });

  it("requires the report status totals to account for the returned filings and filtered total", () => {
    const {
      description: _description,
      reportedBody: _body,
      reportedCommentVersion: _version,
      ...summary
    } = filing;
    const page = {
      items: [{ ...summary, status: "open" }],
      pagination: single,
      totals: { open: 1, underReview: 0, resolved: 1, dismissed: 0 },
    };
    expect(adminReportListSchema.safeParse(page).success).toBe(true);
    expect(
      adminReportListSchema.safeParse({
        ...page,
        totals: { ...page.totals, open: 0 },
      }).success,
    ).toBe(false);
    expect(
      adminReportListSchema.safeParse({
        ...page,
        items: [],
        pagination: { ...single, page: 2, total: 3, hasPreviousPage: true },
      }).success,
    ).toBe(false);
  });

  it("requires global comment totals to account for each returned visibility and reporting state", () => {
    const page = {
      items: [
        {
          id: commentId,
          version: 1,
          visibility: "hidden",
          body: "Hidden comment",
          createdAt,
          updatedAt: createdAt,
          author: filing.author,
          work: filing.work,
          chapter: null,
          likeCount: 0,
          reportCount: 1,
        },
      ],
      pagination: single,
      totals: {
        total: 2,
        visible: 1,
        hidden: 1,
        authorDeleted: 0,
        reported: 1,
      },
    };
    expect(adminCommentListSchema.safeParse(page).success).toBe(true);
    for (const totals of [
      { ...page.totals, visible: 2, hidden: 0 },
      { ...page.totals, reported: 0 },
      { total: 0, visible: 0, hidden: 0, authorDeleted: 0, reported: 0 },
    ]) {
      expect(
        adminCommentListSchema.safeParse({ ...page, totals }).success,
      ).toBe(false);
    }
  });

  it("requires terminal disposition fields only when the report is closed", () => {
    const open = {
      ...filing,
      status: "open",
      outcome: null,
      resolutionNote: null,
      closedBy: null,
      closedAt: null,
    };
    const dismissed = {
      ...open,
      status: "dismissed",
      outcome: "no_violation",
      closedBy: actor,
      closedAt: createdAt,
    };
    expect(adminReportDetailSchema.parse(open)).toEqual(open);
    expect(adminReportDetailSchema.parse(dismissed)).toEqual(dismissed);
    expect(
      adminReportDetailSchema.safeParse({ ...open, closedBy: actor }).success,
    ).toBe(false);
    expect(
      adminReportDetailSchema.safeParse({ ...dismissed, outcome: "duplicate" })
        .success,
    ).toBe(false);
    expect(
      adminReportDetailSchema.safeParse({ ...dismissed, closedAt: null })
        .success,
    ).toBe(false);
  });

  it("bounds the private snippet in Unicode scalars and keeps line breaks", () => {
    const {
      description: _description,
      reportedBody: _body,
      reportedCommentVersion: _version,
      ...summary
    } = filing;
    const snippet = "😀".repeat(159) + "\n";
    expect(
      adminReportSummarySchema.safeParse({
        ...summary,
        status: "open",
        snippet,
      }).success,
    ).toBe(true);
    expect(
      adminReportSummarySchema.safeParse({
        ...summary,
        status: "open",
        snippet: snippet + "😀",
      }).success,
    ).toBe(false);
  });

  it("keeps a visibility event separate from a report disposition", () => {
    const hide = {
      id: reportId(18),
      kind: "hide",
      actor,
      at: createdAt,
      commentId,
      reportId: null,
      from: "visible",
      to: "hidden",
      reason: "Private moderation reason",
      outcome: null,
      note: null,
    };
    expect(moderationEventSchema.parse(hide)).toEqual(hide);
    expect(
      moderationEventSchema.safeParse({ ...hide, reportId: filing.id }).success,
    ).toBe(false);
    expect(
      moderationEventSchema.safeParse({ ...hide, from: "author_deleted" })
        .success,
    ).toBe(false);
  });
});
