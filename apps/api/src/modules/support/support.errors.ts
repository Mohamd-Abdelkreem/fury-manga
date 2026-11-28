import { AppError } from "../../core/errors/app.error.js";

export class SupportAttemptException extends AppError {
  constructor() {
    super(
      "The submission attempt cannot be reused for this request.",
      409,
      "SUPPORT_ATTEMPT_CONFLICT",
    );
  }
}
export class SupportVersionException extends AppError {
  constructor() {
    super(
      "The submission changed. Reload it before saving.",
      409,
      "VERSION_CONFLICT",
    );
  }
}
export class SupportStatusException extends AppError {
  constructor() {
    super(
      "This action is unavailable in the submission's current status.",
      409,
      "SUPPORT_STATUS_INVALID",
    );
  }
}
