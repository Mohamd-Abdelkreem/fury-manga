import { describe, expect, it } from "vitest";
import type { ReaderProgressSaved } from "@fury/contracts";
import { readerFallbackPending } from "./reader.presentation";

const entry: ReaderProgressSaved = {
  state: "saved",
  chapterId: "22222222-2222-4222-8222-222222222222",
  workSlug: "example-work",
  version: 7,
  lastCommandId: "33333333-3333-4333-8333-333333333333",
  locator: {
    kind: "illustrated",
    pageId: "44444444-4444-4444-8444-444444444444",
    assetId: "55555555-5555-4555-8555-555555555555",
    offset: 0.5,
  },
  percentage: 80,
  completedAt: "2026-11-16T10:00:00.000Z",
  updatedAt: "2026-11-16T10:00:00.000Z",
  anchorStatus: "valid",
};

describe("changed-content fallback feedback", () => {
  it("retains qualification for the cached valid row until a newer current-content acknowledgement", () => {
    expect(readerFallbackPending("changed", entry, entry, "changed")).toBe(
      true,
    );
    const newer = { ...entry, version: 8 };
    expect(readerFallbackPending("changed", entry, newer, "valid")).toBe(false);
    expect(readerFallbackPending("changed", entry, newer, "changed")).toBe(
      true,
    );
    expect(
      readerFallbackPending(
        "changed",
        entry,
        { ...newer, chapterId: "other" },
        "valid",
      ),
    ).toBe(true);
    expect(
      readerFallbackPending("changed", entry, { state: "none" }, "none"),
    ).toBe(true);
    expect(
      readerFallbackPending(
        "changed",
        entry,
        { ...newer, anchorStatus: "changed" },
        "valid",
      ),
    ).toBe(true);
  });

  it("preserves ordinary restoration and later authoritative changed-anchor feedback", () => {
    expect(readerFallbackPending("valid", entry, entry, "valid")).toBe(false);
    expect(
      readerFallbackPending(
        "none",
        { state: "none" },
        { state: "none" },
        "none",
      ),
    ).toBe(false);
    expect(
      readerFallbackPending(
        "valid",
        entry,
        { ...entry, anchorStatus: "changed" },
        "changed",
      ),
    ).toBe(true);
  });
});
