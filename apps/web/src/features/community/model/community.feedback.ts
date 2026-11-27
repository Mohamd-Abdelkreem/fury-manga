import {
  COMMUNITY_TEXT_MAX_LENGTH,
  communityTextSchema,
  type CommunityOperation,
  type CommunityReceipt,
} from "@fury/contracts";

import { CommunityError, type CommunityRequest } from "./community.errors";

export const discussionLoadFailure = "تعذّر تحميل التعليقات. أعد المحاولة.";
export const staleCommunityAction =
  "تغيّر التعليق أو البلاغ. راجع أحدث نسخة قبل التأكيد.";
export const unavailableCommunityTarget = "لم يعد العنصر متاحًا. حدّث القائمة.";
export const unconfirmedCommunityAction =
  "لم نتأكد من حفظ الإجراء. تحقّق من حالته أو اختر إغلاق المحاولة السابقة.";
export const rolledBackCommunityAction =
  "لم يُحفظ الإجراء بسبب تعارض مؤقت. تحقّق من حالته ثم أعد المحاولة.";
export const rolledBackCommunityClosure =
  "تعذّر حفظ إغلاق المحاولة بسبب تعارض مؤقت. تحقّق من حالة الإجراء قبل إعادة الإغلاق.";
export const closedCommunityAction =
  "أُغلقت المحاولة دون تنفيذ. راجع المدخلات ثم أرسل إجراءً جديدًا إذا أردت.";
export const discussionSessionFailure =
  "تعذّر التحقق من تسجيل الدخول. أعد المحاولة للمشاركة في التعليقات.";
export const communityAccountDenied =
  "تعذّر تنفيذ الإجراء بهذا الحساب. حدّث الصفحة وتحقق من تسجيل الدخول.";

export function communityRateLimitMessage(seconds: number | null): string {
  return seconds === null
    ? "تمهّل قليلًا ثم أعد المحاولة."
    : `تمهّل ${seconds.toLocaleString("ar")} ثانية ثم أعد المحاولة.`;
}
export const invalidReviewedSelection =
  "اختر من بلاغ واحد إلى ١٠٠ بلاغ راجعتها، ثم أكّد القرار.";

type SubmittedFields = Readonly<{
  text?: string;
  description?: string;
  reason?: string;
  note?: string;
  reviewed?: readonly unknown[];
}>;

export type CommunityFeedback = Readonly<{ message: string; field?: string }>;

export const communityActionLabels: Record<CommunityOperation, string> = {
  createComment: "إرسال تعليق",
  editComment: "تعديل التعليق",
  deleteOwnComment: "حذف التعليق",
  setLike: "تغيير الإعجاب",
  fileReport: "إرسال البلاغ",
  setVisibility: "تغيير ظهور التعليق",
  startReview: "نقل إلى قيد المراجعة",
  dismissReport: "رفض البلاغ",
  resolveReports: "معالجة البلاغات",
};

const successes: Record<CommunityOperation, string> = {
  createComment: "نُشر تعليقك.",
  editComment: "حُفظ تعديلك.",
  deleteOwnComment: "حُذف تعليقك.",
  setLike: "حُفظ تغيير الإعجاب على التعليق.",
  fileReport: "أُرسل البلاغ للمراجعة.",
  setVisibility: "حُفظ قرار المراجعة.",
  startReview: "حُفظ قرار المراجعة.",
  dismissReport: "حُفظ قرار المراجعة.",
  resolveReports: "حُفظ قرار المراجعة.",
};

const textFields = {
  text: "نص التعليق",
  description: "وصف البلاغ",
  reason: "سبب الإخفاء",
  note: "ملاحظة المشرف",
} as const;

export function communityReceiptFeedback(receipt: CommunityReceipt): string {
  switch (receipt.state) {
    case "committed":
      return successes[receipt.ack.operation];
    case "closed":
      return closedCommunityAction;
    case "unconfirmed":
      return unconfirmedCommunityAction;
  }
}

export function moderationFilterFeedback(
  error: unknown,
): CommunityFeedback | undefined {
  if (
    !(error instanceof CommunityError) ||
    (error.code !== "LOCAL_VALIDATION" && error.code !== "VALIDATION_ERROR") ||
    (error.operation !== "listAdminComments" &&
      error.operation !== "listAdminReports" &&
      error.operation !== "listFilterChoices")
  )
    return undefined;
  const message = "راجع عامل التصفية ثم أعد عرض النتائج.";
  const field = error.fields[0];
  return field === undefined ? { message } : { message, field };
}

function fieldFeedback(
  error: CommunityError,
  input: SubmittedFields,
): CommunityFeedback | undefined {
  const field = error.fields[0];
  if (field === "body.reason" && error.operation === "fileReport") {
    return {
      field,
      message: input.reason?.trim()
        ? "اختر سببًا من الأسباب المتاحة."
        : "اختر سبب البلاغ.",
    };
  }
  if (field === "body.reviewed") {
    const count = input.reviewed?.length ?? 0;
    return {
      field,
      message:
        count === 0 || count > 100
          ? invalidReviewedSelection
          : "راجع البلاغات المحددة واختر كل بلاغ مرة واحدة.",
    };
  }
  if (field === "body.outcome")
    return { field, message: "اختر نتيجة من النتائج المتاحة." };
  for (const key of ["text", "description", "reason", "note"] as const) {
    const text = input[key];
    if (field !== `body.${key}` || text === undefined) continue;
    if (key === "text" && text.trim() === "") {
      return {
        field,
        message:
          error.operation === "editComment"
            ? "اكتب نص التعليق قبل الحفظ."
            : "اكتب تعليقًا قبل الإرسال.",
      };
    }
    if (text.trim().length > COMMUNITY_TEXT_MAX_LENGTH) {
      return {
        field,
        message: `اختصر ${textFields[key]} إلى ١٠٠٠ حرف أو أقل.`,
      };
    }
    if (text.trim() !== "" && !communityTextSchema.safeParse(text).success) {
      return {
        field,
        message: "احذف المحارف غير الصالحة من هذا الحقل ثم حاول مجددًا.",
      };
    }
  }
  return undefined;
}

function fallback(operation: CommunityRequest): string {
  switch (operation) {
    case "createComment":
      return "تعذّر نشر التعليق. راجع المدخلات ثم أعد المحاولة.";
    case "editComment":
      return "تعذّر حفظ تعديل التعليق. راجع المدخلات ثم أعد المحاولة.";
    case "deleteOwnComment":
      return "تعذّر حذف التعليق. حدّث القائمة ثم أعد المحاولة.";
    case "setLike":
      return "تعذّر تغيير الإعجاب. حدّث التعليقات ثم أعد المحاولة.";
    case "fileReport":
      return "تعذّر إرسال البلاغ. راجع المدخلات ثم أعد المحاولة.";
    case "listDiscussion":
    case "listViewerDiscussion":
      return discussionLoadFailure;
    case "listAdminReports":
      return "تعذّر تحميل البلاغات. أعد المحاولة.";
    case "listAdminComments":
      return discussionLoadFailure;
    case "listFilterChoices":
      return "تعذّر تحميل خيارات التصفية. أعد المحاولة.";
    default:
      return operation === "getReceipt"
        ? "تعذّر التحقق من حالة الإجراء. أعد المحاولة."
        : "تعذّر تنفيذ الإجراء. حدّث البيانات ثم أعد المحاولة.";
  }
}

export function communityFeedback(
  error: unknown,
  operation: CommunityRequest,
  input: SubmittedFields = {},
): CommunityFeedback {
  if (!(error instanceof CommunityError))
    return { message: fallback(operation) };
  if (error.certainty === "uncertain") {
    return {
      message: "تعذّر تأكيد الإجراء. تحقّق من حالته قبل المحاولة مجددًا.",
    };
  }
  switch (error.code) {
    case "LOCAL_VALIDATION":
    case "VALIDATION_ERROR":
      return (
        moderationFilterFeedback(error) ??
        fieldFeedback(error, input) ?? {
          message: fallback(operation),
        }
      );
    case "COMMUNITY_WRITE_ROLLED_BACK":
      return {
        message:
          error.operation === "closeAttempt"
            ? rolledBackCommunityClosure
            : rolledBackCommunityAction,
      };
    case "COMMUNITY_COMMAND_CLOSED":
      return { message: closedCommunityAction };
    case "COMMUNITY_COMMAND_MISMATCH":
      return { message: unconfirmedCommunityAction };
    case "COMMUNITY_STALE":
      return {
        message: staleCommunityAction,
      };
    case "COMMUNITY_UNAVAILABLE":
      return { message: unavailableCommunityTarget };
    case "COMMUNITY_REPORT_ACTIVE":
      return { message: "لديك بلاغ قيد المراجعة على هذا التعليق." };
    case "UNAUTHORIZED":
      return { message: "سجّل الدخول للمتابعة." };
    case "ACCESS_CHANGED":
    case "FORBIDDEN":
      return { message: communityAccountDenied };
    case "RATE_LIMIT_EXCEEDED":
      return { message: communityRateLimitMessage(error.retryAfterSeconds) };
    case "PAYLOAD_TOO_LARGE":
      return { message: "حجم الطلب كبير. اختصر المدخلات ثم أعد المحاولة." };
    case "OFFLINE":
      return { message: "لا يوجد اتصال. تحقّق منه ثم أعد المحاولة." };
    case "PENDING_COMMAND":
      return { message: unconfirmedCommunityAction };
    default:
      return { message: fallback(operation) };
  }
}
