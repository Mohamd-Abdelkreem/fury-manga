import { AppError } from "../../core/errors/app.error.js";

export class NotificationCutoffException extends AppError {
  constructor() {
    super(
      "تعذّر التحقق من قائمة الإشعارات. أعد تحميلها ثم حاول مجددًا.",
      400,
      "BAD_REQUEST",
    );
  }
}
