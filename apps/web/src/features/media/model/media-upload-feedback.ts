const errorMessages: Record<string, string> = {
  MEDIA_INVALID_FILE: "ملف الصورة غير صالح لهذا النوع.",
  MEDIA_LIMIT_EXCEEDED: "تجاوزت الصورة الحد المسموح.",
  MEDIA_PROCESSING_BUSY: "الخادم مشغول بمعالجة الصور. أعد المحاولة لاحقًا.",
  MEDIA_UNSUPPORTED_TYPE: "صيغة الصورة غير مدعومة.",
  UPLOAD_ATTEMPT_CONFLICT: "تعارضت محاولة الرفع. اختر الملف مرة أخرى.",
  UPLOAD_IN_PROGRESS: "الخادم ما زال يعالج الصورة. تحقق من الرفع لاحقًا.",
  UPLOAD_INCOMPLETE: "لم يكتمل الرفع. اختر الملف مرة أخرى.",
  NOT_FOUND: "لم تصل محاولة الرفع إلى الخادم. أعد رفع الصورة المختارة.",
  FORBIDDEN: "لا تملك صلاحية رفع هذه الصورة.",
  UNAUTHORIZED: "انتهت صلاحية الجلسة. سجّل الدخول مجددًا.",
  RATE_LIMIT_EXCEEDED: "تم تجاوز حد محاولات الرفع. حاول لاحقًا.",
  MEDIA_UNAVAILABLE:
    "تعذر التحقق من الصورة. تحقق من المحاولة أو اختر الملف مجددًا.",
};

export const mediaUploadErrorMessage = (code: string | null): string =>
  errorMessages[code ?? ""] ?? "تعذر إكمال طلب الوسائط. اختر الملف مرة أخرى.";
