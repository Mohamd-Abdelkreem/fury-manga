import { createHash, randomUUID } from "node:crypto";

import { expect, it } from "vitest";

import {
  matchesBulkSnapshot,
  readBulkTicket,
  signBulkTicket,
} from "./bulk-confirmation.js";

const identify = (ids: string[], version = 4) => ({
  eligibleCount: ids.length,
  hash: createHash("sha256").update(ids.toSorted().join(":")).digest("hex"),
  version,
});

it("compares set identities regardless of order and detects removed, added, swapped and versioned snapshots", () => {
  const original = identify(["first", "second"]);
  expect(matchesBulkSnapshot(original, identify(["second", "first"]))).toBe(
    true,
  );
  expect(matchesBulkSnapshot(original, identify(["first"]))).toBe(false);
  expect(
    matchesBulkSnapshot(original, identify(["first", "second", "third"])),
  ).toBe(false);
  expect(matchesBulkSnapshot(original, identify(["first", "third"]))).toBe(
    false,
  );
  expect(matchesBulkSnapshot(original, identify(["second", "first"], 5))).toBe(
    false,
  );
});

it("authenticates the actor, design and snapshot in one bounded ticket", () => {
  const ticket = {
    actorId: randomUUID(),
    giftId: randomUUID(),
    operationId: randomUUID(),
    expiresAt: Date.parse("2026-11-27T12:30:00Z"),
    snapshot: { hash: "0".repeat(256), eligibleCount: 2, version: 4 },
  };
  const secret = "test-only-bulk-key";
  const encoded = signBulkTicket(secret, ticket);
  expect(readBulkTicket(secret, encoded)).toEqual(ticket);
  expect(readBulkTicket("wrong-key", encoded)).toBeNull();
  const tampered = Buffer.from(encoded, "base64url");
  tampered[0] = (tampered[0] ?? 0) ^ 1;
  expect(readBulkTicket(secret, tampered.toString("base64url"))).toBeNull();
  expect(readBulkTicket(secret, "broken")).toBeNull();
});
