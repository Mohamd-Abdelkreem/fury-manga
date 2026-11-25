import type { ReaderProgress } from "@fury/contracts";

import type { ReaderProgressState } from "./reader-progress";

export const readerSaveMessage = (
  state: ReaderProgressState,
  completed: boolean,
): string => {
  switch (state.phase) {
    case "coalescing":
      return "موضع القراءة بانتظار الحفظ، ولم يُؤكَّد بعد.";
    case "saving":
      return "جارٍ حفظ موضع القراءة. انتظر تأكيد الحفظ.";
    case "uncertain":
      return state.checked
        ? "لم يظهر تأكيد الحفظ بعد التحقق. يمكنك إعادة محاولة الطلب نفسه."
        : "لم يُؤكَّد حفظ موضع القراءة. تحقّق من الموضع المحفوظ قبل المحاولة مجددًا.";
    case "conflict":
      return "تغيّر موضع القراءة المحفوظ. تحقّق من الموضع الحالي، ثم واصل القراءة لحفظ حركة جديدة.";
    case "failed":
      switch (state.issue?.code) {
        case "RATE_LIMIT_EXCEEDED":
          return `تعذّر الحفظ بسبب كثرة الطلبات. انتظر ${String(state.issue.retryAfterSeconds ?? 60)} ثانية ثم واصل القراءة.`;
        case "UNAUTHORIZED":
          return "تعذّر الحفظ لانتهاء الجلسة. سجّل الدخول مجددًا ثم تحقّق من موضعك المحفوظ.";
        case "FORBIDDEN":
          return "تعذّر قبول طلب الحفظ. حدّث الصفحة ثم واصل القراءة.";
        case "NOT_FOUND":
          return "تعذّر الحفظ لأن الفصل أو صلاحية قراءته لم يعد متاحًا. عُد إلى تفاصيل العمل للتحقق.";
        case "VALIDATION_ERROR":
        case "BAD_REQUEST":
        case "PAYLOAD_TOO_LARGE":
          return "تعذّر قبول موضع القراءة. أعد فتح الفصل لتحميل محتواه الحالي ثم واصل القراءة.";
        default:
          return "تعذّر حفظ موضع القراءة. تحقّق من الموضع المحفوظ قبل المحاولة مجددًا.";
      }
    case "idle":
      if (completed) return "اكتمل الفصل، وحُفظ موضع القراءة في حسابك.";
      return state.outcome === null
        ? "عند بلوغ 75% يُحفظ إكمال القراءة في حسابك بعد تأكيد الحفظ."
        : "حُفظ موضع القراءة في حسابك.";
  }
};

export const readerFallbackPending = (
  entryAnchor: "valid" | "changed" | "none",
  entryProgress: ReaderProgress,
  acknowledged: ReaderProgress,
  acknowledgedAnchor: "valid" | "changed" | "none",
): boolean => {
  if (acknowledged.state === "saved" && acknowledged.anchorStatus === "changed")
    return true;
  if (entryAnchor !== "changed" || entryProgress.state !== "saved")
    return false;
  return !(
    acknowledged.state === "saved" &&
    acknowledged.chapterId === entryProgress.chapterId &&
    acknowledged.version > entryProgress.version &&
    acknowledged.anchorStatus === "valid" &&
    acknowledgedAnchor === "valid"
  );
};
