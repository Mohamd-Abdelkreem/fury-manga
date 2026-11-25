import type { Request, RequestHandler, Response } from "express";

import { ValidationException } from "../core/errors/validation.error.js";

/**
 * The shared parsers measure JSON and form bodies only, so a body sent with any
 * other content type reaches the route unread and is indistinguishable from no body
 * at all. The guard measures the actual bytes and stays bounded: it rejects on the
 * first byte instead of buffering a body the operation forbids.
 */
export const forbidRequestBody: RequestHandler = (
  request: Request,
  _response: Response,
  next: (error?: unknown) => void,
): void => {
  if (request.rawBodyLength !== undefined) {
    // A shared parser measured the body. An empty measured body is no body.
    if (request.rawBodyLength === 0) request.body = undefined;
    next();
    return;
  }
  let settled = false;
  const settle = (error?: unknown): void => {
    if (settled) return;
    settled = true;
    request.removeListener("data", onData);
    request.removeListener("end", onEnd);
    next(error);
  };
  const onData = (): void => {
    request.pause();
    settle(
      new ValidationException([
        {
          field: "body",
          message: "This operation does not accept a request body.",
        },
      ]),
    );
  };
  const onEnd = (): void => {
    request.body = undefined;
    settle();
  };
  request.on("data", onData);
  request.on("end", onEnd);
};
