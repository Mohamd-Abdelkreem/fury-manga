import { HTTP_STATUS } from "../constants/http-status.constants.js";
import { AppError } from "./app.error.js";

export class PayloadTooLargeException extends AppError {
  constructor(message = "The request payload is too large.") {
    super(message, HTTP_STATUS.PAYLOAD_TOO_LARGE, "PAYLOAD_TOO_LARGE", true);
    this.name = "PayloadTooLargeException";
  }
}
