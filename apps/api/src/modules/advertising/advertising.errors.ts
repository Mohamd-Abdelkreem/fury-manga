import { AppError } from "../../core/errors/app.error.js";

export class AdvertisingVersionException extends AppError {
  constructor() {
    super(
      "Advertising settings changed. Reload them before saving.",
      409,
      "VERSION_CONFLICT",
    );
  }
}
