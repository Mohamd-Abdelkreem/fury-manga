import { describe, expect, it } from "vitest";

import {
  SafeLibraryError,
  isLibraryConflict,
  isLibraryDenied,
  isLibraryErrorCode,
  libraryCommandOutcome,
  libraryDenialKind,
} from "./library.errors";

describe("library error vocabulary", () => {
  it("accepts the shared codes the library family can answer with", () => {
    expect(isLibraryErrorCode("PAYLOAD_TOO_LARGE")).toBe(true);
    expect(isLibraryErrorCode("LIBRARY_WRITE_CONFLICT")).toBe(true);
    expect(isLibraryErrorCode("NOT_A_LIBRARY_CODE")).toBe(false);
  });

  it("keeps a payload the server refused out of the unknown answers", () => {
    const failure = new SafeLibraryError("PAYLOAD_TOO_LARGE", 413);
    expect(libraryCommandOutcome(failure)).toBe("validation");
    expect(libraryCommandOutcome(failure)).not.toBe("uncertain");
  });

  it("gives every server answer its own outcome", () => {
    expect(
      libraryCommandOutcome(new SafeLibraryError("UNAUTHORIZED", 401)),
    ).toBe("denied");
    expect(libraryCommandOutcome(new SafeLibraryError("FORBIDDEN", 403))).toBe(
      "denied",
    );
    expect(libraryCommandOutcome(new SafeLibraryError("NOT_FOUND", 404))).toBe(
      "unavailable",
    );
    expect(
      libraryCommandOutcome(
        new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409),
      ),
    ).toBe("conflict");
    expect(
      libraryCommandOutcome(new SafeLibraryError("RATE_LIMIT_EXCEEDED", 429)),
    ).toBe("rateLimited");
    expect(
      libraryCommandOutcome(new SafeLibraryError("VALIDATION_ERROR", 400)),
    ).toBe("validation");
    expect(
      libraryCommandOutcome(new SafeLibraryError("INTERNAL_SERVER_ERROR", 500)),
    ).toBe("uncertain");
    expect(libraryCommandOutcome(new Error("transport"))).toBe("uncertain");
  });

  it("keeps the three denials apart from each other", () => {
    expect(libraryDenialKind(new SafeLibraryError("UNAUTHORIZED", 401))).toBe(
      "account",
    );
    expect(libraryDenialKind(new SafeLibraryError("FORBIDDEN", 403))).toBe(
      null,
    );
    expect(libraryDenialKind(new SafeLibraryError("NOT_FOUND", 404))).toBe(
      "public-parent",
    );
    expect(
      libraryDenialKind(new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409)),
    ).toBe("relation");
    expect(
      libraryDenialKind(new SafeLibraryError("PAYLOAD_TOO_LARGE", 413)),
    ).toBe(null);
    expect(
      isLibraryDenied(new SafeLibraryError("PAYLOAD_TOO_LARGE", 413)),
    ).toBe(false);
  });

  it("recognises a conflict without a blanket match", () => {
    expect(
      isLibraryConflict(new SafeLibraryError("LIBRARY_WRITE_CONFLICT", 409)),
    ).toBe(true);
    expect(isLibraryConflict(new SafeLibraryError("NOT_FOUND", 404))).toBe(
      false,
    );
  });
});
