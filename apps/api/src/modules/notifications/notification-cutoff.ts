import { createHmac, timingSafeEqual } from "node:crypto";

import { notificationCutoffSchema } from "@fury/contracts";

import { NotificationCutoffException } from "./notification.errors.js";

const signCutoff = (secret: string, actorId: string, snapshot: string) =>
  createHmac("sha256", secret)
    .update(`notification-cutoff-v1:${actorId}:${snapshot}`)
    .digest();

export const issueNotificationCutoff = (
  secret: string,
  actorId: string,
  snapshot: string,
) =>
  notificationCutoffSchema.parse(
    `${snapshot}.${signCutoff(secret, actorId, snapshot).toString("hex")}`,
  );

export const readNotificationCutoff = (
  secret: string,
  actorId: string,
  cutoff: string,
): string => {
  const verifiedFormat = notificationCutoffSchema.safeParse(cutoff);
  if (verifiedFormat.success) {
    const [snapshot, signature] = verifiedFormat.data.split(".");
    if (
      snapshot &&
      signature &&
      timingSafeEqual(
        Buffer.from(signature, "hex"),
        signCutoff(secret, actorId, snapshot),
      )
    )
      return snapshot;
  }
  throw new NotificationCutoffException();
};
