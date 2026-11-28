import type { GiftBulkOperation } from "@fury/database";

export type StartedBulkOperation = GiftBulkOperation & { giftId: string };

export type BulkGrantDependencies = Readonly<{
  secret: string;
  createIdentifier: () => string;
  batchSize: number;
  now?: () => number;
}>;
