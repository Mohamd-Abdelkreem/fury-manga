import { createHmac, timingSafeEqual } from "node:crypto";

import { z } from "zod";

const snapshotSchema = z.strictObject({
  hash: z.string().regex(/^[01]{256}$/u),
  eligibleCount: z.number().int().nonnegative(),
  version: z.number().int().nonnegative(),
});

const ticketSchema = z.strictObject({
  operationId: z.uuid(),
  actorId: z.uuid(),
  giftId: z.uuid(),
  snapshot: snapshotSchema,
  expiresAt: z.number().int().positive().optional(),
});

export type BulkSnapshotIdentity = z.infer<typeof snapshotSchema>;
type BulkTicket = z.infer<typeof ticketSchema>;

export const matchesBulkSnapshot = (
  confirmed: BulkSnapshotIdentity,
  current: BulkSnapshotIdentity,
): boolean =>
  confirmed.version === current.version &&
  confirmed.eligibleCount === current.eligibleCount &&
  confirmed.hash === current.hash;

export const signBulkTicket = (secret: string, ticket: BulkTicket): string => {
  const payload = Buffer.from(JSON.stringify(ticket));
  const signature = createHmac("sha256", secret)
    .update("fury:bulk-gift:1:")
    .update(payload)
    .digest();
  return Buffer.concat([signature, payload]).toString("base64url");
};

export const readBulkTicket = (
  secret: string,
  token: string,
): BulkTicket | null => {
  const signed = Buffer.from(token, "base64url");
  const signature = signed.subarray(0, 32);
  const payload = signed.subarray(32);
  const expected = createHmac("sha256", secret)
    .update("fury:bulk-gift:1:")
    .update(payload)
    .digest();
  if (
    signature.length !== expected.length ||
    !timingSafeEqual(signature, expected)
  )
    return null;

  let decoded: unknown;
  try {
    decoded = JSON.parse(payload.toString());
  } catch {
    return null;
  }
  const ticket = ticketSchema.safeParse(decoded);
  return ticket.success ? ticket.data : null;
};
