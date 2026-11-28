import { z } from "zod";

import { expectedVersionSchema } from "../content/content.schema.ts";
import {
  commonHttpErrorCodeSchema,
  errorEnvelopeSchema,
  nonEmptyBoundedString,
  paginationQuerySchema,
  successEnvelopeSchema,
} from "../http/http.schema.ts";

export const adminRecordIdSchema = z
  .uuid()
  .overwrite((value) => value.toLowerCase());
export const adminRecordVersionSchema =
  expectedVersionSchema.max(2_147_483_647);
export const adminTimestampSchema = z.iso.datetime({ offset: true });
export const adminTotalSchema = z.number().int().nonnegative();
export const adminSearchSchema = z
  .string()
  .trim()
  .pipe(z.union([z.literal(""), nonEmptyBoundedString(120)]));
export const adminPaginationShape = {
  ...paginationQuerySchema.shape,
  page: paginationQuerySchema.shape.page.pipe(z.number().max(10_000)),
};
export const adminNoteTextSchema = z
  .string()
  .trim()
  .pipe(nonEmptyBoundedString(1000));
export const adminEmptyQuerySchema = z.strictObject({});
export const adminResponse = <Data extends z.ZodType>(data: Data) =>
  successEnvelopeSchema.safeExtend({ statusCode: z.literal(200), data });

export const adminOperationErrorResponseSchema = errorEnvelopeSchema.extend({
  code: z.union([
    commonHttpErrorCodeSchema,
    z.enum([
      "VERSION_CONFLICT",
      "ADMIN_NOTE_ATTEMPT_CONFLICT",
      "USER_STATUS_INVALID",
      "SUPPORT_STATUS_INVALID",
      "SUPPORT_ATTEMPT_CONFLICT",
    ]),
  ]),
});
