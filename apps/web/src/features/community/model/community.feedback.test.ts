import { describe, expect, it } from "vitest";

import { CommunityError } from "./community.errors";
import {
  communityFeedback,
  communityReceiptFeedback,
  invalidReviewedSelection,
} from "./community.feedback";

describe("localized community recovery", () => {
  it.each([
    ["createComment", "text", "", "اكتب تعليقًا قبل الإرسال."],
    ["editComment", "text", " ", "اكتب نص التعليق قبل الحفظ."],
    ["fileReport", "reason", "", "اختر سبب البلاغ."],
    ["fileReport", "reason", "unsupported", "اختر سببًا من الأسباب المتاحة."],
    [
      "fileReport",
      "description",
      "س".repeat(1001),
      "اختصر وصف البلاغ إلى ١٠٠٠ حرف أو أقل.",
    ],
    [
      "setVisibility",
      "reason",
      "س".repeat(1001),
      "اختصر سبب الإخفاء إلى ١٠٠٠ حرف أو أقل.",
    ],
    [
      "resolveReports",
      "note",
      "س".repeat(1001),
      "اختصر ملاحظة المشرف إلى ١٠٠٠ حرف أو أقل.",
    ],
  ] as const)(
    "maps %s input to the named field",
    (operation, field, input, message) => {
      const error = new CommunityError(
        operation,
        "LOCAL_VALIDATION",
        "not-dispatched",
        0,
        [`body.${field}`],
      );
      expect(communityFeedback(error, operation, { [field]: input })).toEqual({
        message,
        field: `body.${field}`,
      });
    },
  );

  it.each(["LOCAL_VALIDATION", "VALIDATION_ERROR"] as const)(
    "maps %s search failures to the corrective filter message",
    (code) => {
      const error = new CommunityError(
        "listAdminComments",
        code,
        code === "LOCAL_VALIDATION" ? "not-dispatched" : "rejected",
        code === "LOCAL_VALIDATION" ? 0 : 400,
        ["body.q"],
      );
      expect(communityFeedback(error, "listAdminComments")).toEqual({
        field: "body.q",
        message: "راجع عامل التصفية ثم أعد عرض النتائج.",
      });
    },
  );

  it("corrects the reviewed count and distinguishes rollback from uncertainty", () => {
    const invalid = new CommunityError(
      "resolveReports",
      "VALIDATION_ERROR",
      "rejected",
      400,
      ["body.reviewed"],
    );
    expect(
      communityFeedback(invalid, "resolveReports", { reviewed: [] }),
    ).toEqual({ field: "body.reviewed", message: invalidReviewedSelection });
    const rolledBack = new CommunityError(
      "fileReport",
      "COMMUNITY_WRITE_ROLLED_BACK",
      "rolled-back",
    );
    const lost = new CommunityError(
      "fileReport",
      "TRANSPORT_FAILURE",
      "uncertain",
    );
    expect(communityFeedback(rolledBack, "fileReport").message).toBe(
      "لم يُحفظ الإجراء بسبب تعارض مؤقت. تحقّق من حالته ثم أعد المحاولة.",
    );
    expect(communityFeedback(lost, "fileReport").message).toBe(
      "تعذّر تأكيد الإجراء. تحقّق من حالته قبل المحاولة مجددًا.",
    );
    expect(
      communityFeedback(
        new CommunityError(
          "closeAttempt",
          "COMMUNITY_WRITE_ROLLED_BACK",
          "rolled-back",
        ),
        "getReceipt",
      ).message,
    ).toBe(
      "تعذّر حفظ إغلاق المحاولة بسبب تعارض مؤقت. تحقّق من حالة الإجراء قبل إعادة الإغلاق.",
    );
  });

  it("keeps unconfirmed and closed distinct and never renders raw diagnostics", () => {
    const commandId = "00000000-0000-4000-8000-000000000001";
    expect(
      communityReceiptFeedback({ state: "unconfirmed", commandId }),
    ).toContain("لم نتأكد");
    expect(
      communityReceiptFeedback({
        state: "closed",
        commandId,
        operation: "createComment",
      }),
    ).toContain("أُغلقت المحاولة");
    expect(
      communityFeedback(new Error("private sentinel"), "listDiscussion")
        .message,
    ).toBe("تعذّر تحميل التعليقات. أعد المحاولة.");
  });

  it("announces a committed like without inventing the current projection", () => {
    const receipt = {
      state: "committed",
      ack: {
        operation: "setLike",
        commandId: "00000000-0000-4000-8000-000000000001",
        commentId: "00000000-0000-4000-8000-000000000002",
        reportId: null,
        version: 1,
      },
    } as const;
    expect(communityReceiptFeedback(receipt)).toBe(
      "حُفظ تغيير الإعجاب على التعليق.",
    );
  });
});
