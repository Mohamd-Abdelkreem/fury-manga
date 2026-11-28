import { AppError } from "../../core/errors/app.error.js";

export class AppearanceVersionConflictException extends AppError {
  constructor() {
    super(
      "تغيّر اختيار المظهر. أعد تحميل الإعدادات قبل المحاولة مجددًا.",
      409,
      "VERSION_CONFLICT",
    );
  }
}

export class AppearanceDesignIneligibleException extends AppError {
  constructor() {
    super(
      "هذا التصميم غير متاح لهذا الاختيار. اختر تصميمًا متاحًا أو المظهر الافتراضي.",
      409,
      "GIFT_INELIGIBLE",
    );
  }
}

export class AppearanceRenditionUnavailableException extends AppError {
  constructor() {
    super("الصورة غير متاحة. حدّث العرض وحاول مجددًا.", 404, "NOT_FOUND");
  }
}
