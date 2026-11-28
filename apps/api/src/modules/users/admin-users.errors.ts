import { AppError } from "../../core/errors/app.error.js";

export class AdminNoteAttemptConflictException extends AppError {
  constructor() {
    super(
      "The note attempt could not be reused.",
      409,
      "ADMIN_NOTE_ATTEMPT_CONFLICT",
    );
  }
}

export class UserStatusVersionException extends AppError {
  constructor() {
    super(
      "Account status has changed. Reload the account and try again.",
      409,
      "VERSION_CONFLICT",
    );
  }
}

export class UserStatusTransitionException extends AppError {
  constructor() {
    super(
      "The account cannot make that status change.",
      409,
      "USER_STATUS_INVALID",
    );
  }
}
