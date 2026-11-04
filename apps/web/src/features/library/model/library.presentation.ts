import type { LibraryVariant } from "./library.state";

/**
 * Minimal Arabic functional copy for the admitted library states. It describes only
 * what the server confirmed and never implies a capability the feature does not own.
 */
export const libraryCopy = {
  refreshing: {
    message: "جارٍ تحديث محفوظاتك.",
  },
  backgroundFailure: {
    message:
      "لم يكتمل تحديث محفوظاتك. المحفوظات المعروضة هي الأحدث ما تم تأكيده.",
  },
  loading: {
    title: "جارٍ تحميل مكتبتك",
    message: "نرتب الأعمال المحفوظة في قائمة واحدة.",
  },
  error: {
    title: "تعذّر عرض المكتبة",
    message: "لم يكتمل تحميل مكتبتك. يمكنك إعادة المحاولة.",
    retry: "إعادة المحاولة",
  },
  empty: {
    title: "مكتبتك فارغة",
    message: "استكشف الأعمال ثم استخدم زر الحفظ لتعود إليها من هنا.",
    action: "استكشاف المحتوى",
  },
  filteredEmpty: {
    title: "لا توجد أعمال مطابقة",
    message: "غيّر نوع المحتوى أو ابحث بعنوان آخر؛ محفوظاتك لم تُحذف.",
    action: "مسح البحث والفلاتر",
  },
  outOfRange: {
    title: "لا توجد نتائج في هذه الصفحة",
    message: "عد إلى الصفحة الأولى لعرض محفوظاتك.",
    action: "الصفحة الأولى",
  },
  removed: {
    message: "أُزيل العمل من محفوظاتك.",
  },
  unavailableWorkLabel: {
    label: "عمل محفوظ غير متاح",
    hint: "العمل محفوظ لكنه غير متاح للعرض الآن.",
  },
  undo: {
    label: "تراجع",
  },
  pending: {
    message: "جارٍ تنفيذ الطلب.",
  },
  failed: {
    message: "لم يكتمل الطلب. يمكنك إعادة المحاولة.",
  },
  uncertain: {
    message:
      "لم نتأكد من نتيجة الطلب. سنتحقق من الحالة المحفوظة قبل أي إجراء آخر.",
    retry: "التحقق من الحالة",
  },
  denied: {
    message: "لا يمكنك تنفيذ هذا الإجراء على هذه المحفوظات.",
  },
  commandOutcome: {
    validation: {
      message: "لم يُقبل الطلب. راجع القيم ثم أعد المحاولة.",
    },
    unavailable: {
      message: "هذا العمل لم يعد متاحًا. يمكنك إزالة المحفوظة فقط.",
    },
    conflict: {
      message: "تغيّرت حالة المحفوظة. حدّث العرض ثم أعد المحاولة.",
    },
    rateLimited: {
      message: "محاولات كثيرة. انتظر قليلًا ثم أعد المحاولة.",
    },
    denied: {
      message: "لا يمكنك تنفيذ هذا الإجراء على هذه المحفوظات.",
    },
    uncertain: {
      message:
        "لم نتأكد من نتيجة الطلب. سنتحقق من الحالة المحفوظة قبل أي إجراء آخر.",
    },
  },
} as const;

export const libraryVariantCopy: Readonly<
  Record<LibraryVariant, Readonly<{ label: string; hint: string }>>
> = {
  available: {
    label: "محفوظ",
    hint: "العمل محفوظ في مكتبتك.",
  },
  unavailable: {
    label: "غير متاح حاليًا",
    hint: "العمل محفوظ لكنه غير متاح للعرض الآن.",
  },
  unknown: {
    label: "غير معروف",
    hint: "لا توجد محفوظات مؤكدة لهذا العمل.",
  },
};

export const librarySavedDateLabel = (savedAt: string): string =>
  `حُفظ في ${new Date(savedAt).toLocaleDateString("ar")}`;

export const libraryRatingLabel = (score: number): string =>
  `تقييمك: ${String(score)} من 5`;

export const libraryAggregateLabel = (
  count: number,
  average: number | null,
): string =>
  average === null
    ? "لا توجد تقييمات بعد"
    : `${String(count)} تقييم · المتوسط ${average.toFixed(1)}`;
