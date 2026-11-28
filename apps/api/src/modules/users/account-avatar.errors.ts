import { AppError } from "../../core/errors/app.error.js";

export class AccountAvatarVersionConflictException extends AppError {
  constructor() {
    super(
      "تغيّرت صورة الحساب. أعد تحميلها قبل المحاولة مجددًا.",
      409,
      "VERSION_CONFLICT",
    );
  }
}

export class AccountAvatarUnavailableException extends AppError {
  constructor() {
    super(
      "الصورة المختارة غير متاحة. اختر صورة مرفوعة ومقبولة لحسابك.",
      404,
      "NOT_FOUND",
    );
  }
}
