import { AppError } from "../../core/errors/app.error.js";

export class GiftVersionConflictException extends AppError {
  constructor() {
    super(
      "Gift design has changed. Reload it before editing.",
      409,
      "VERSION_CONFLICT",
    );
  }
}

export class GiftCommandConflictException extends AppError {
  constructor() {
    super(
      "Gift command differs from the prior request. Use a new command.",
      409,
      "GIFT_COMMAND_CONFLICT",
    );
  }
}

export class GiftCommandPendingException extends AppError {
  constructor() {
    super(
      "No outcome is recorded. Retry the original gift command.",
      409,
      "PENDING_RECOVERY",
    );
  }
}

export class GiftTransitionException extends AppError {
  constructor() {
    super(
      "The gift design cannot make that change in its current state.",
      409,
      "GIFT_TRANSITION_INVALID",
    );
  }
}

export class GiftIneligibleException extends AppError {
  constructor() {
    super(
      "The recipient or gift is no longer eligible. Check its current status.",
      409,
      "GIFT_INELIGIBLE",
    );
  }
}

export class GiftConfirmationException extends AppError {
  constructor() {
    super(
      "Bulk confirmation is invalid. Run a new preview.",
      409,
      "GIFT_CONFIRMATION_INVALID",
    );
  }
}

export class GiftConfirmationClosedException extends AppError {
  constructor() {
    super(
      "Bulk confirmation can no longer start. Run a new preview.",
      409,
      "GIFT_CONFIRMATION_CLOSED",
    );
  }
}
