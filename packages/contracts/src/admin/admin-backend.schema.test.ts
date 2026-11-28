import { randomUUID } from "node:crypto";

import { describe, expect, it } from "vitest";

import {
  adminUserNoteInputSchema,
  adminUserQuerySchema,
  adminUserStatusInputSchema,
  contactSubmissionInputSchema,
  issueSubmissionInputSchema,
  supportListQuerySchema,
  supportNoteInputSchema,
  supportSubmissionResponseSchema,
} from "../index.ts";

const attemptId = randomUUID();

describe("admin command contracts", () => {
  it("requires true suspension reasons and the matching revision and rejects forged authority", () => {
    expect(
      adminUserStatusInputSchema.parse({
        status: "suspended",
        expectedVersion: 1,
        reason: " Confirmed ",
      }),
    ).toEqual({ status: "suspended", expectedVersion: 1, reason: "Confirmed" });
    for (const input of [
      { status: "suspended", expectedVersion: 1, reason: " " },
      { status: "active", expectedVersion: 1, actorId: randomUUID() },
      { status: "active", expectedVersion: -1 },
      { status: "active", expectedVersion: "1" },
      { status: "pending_verification", expectedVersion: 1 },
    ])
      expect(adminUserStatusInputSchema.safeParse(input).success).toBe(false);
    expect(
      adminUserNoteInputSchema.safeParse({ content: "x".repeat(1000) }).success,
    ).toBe(true);
    expect(
      adminUserNoteInputSchema.safeParse({ content: "x".repeat(1001) }).success,
    ).toBe(false);
    expect(adminUserQuerySchema.safeParse({ page: "10001" }).success).toBe(
      false,
    );
    expect(adminUserQuerySchema.safeParse({ role: "owner" }).success).toBe(
      false,
    );
  });

  it("models one clearable private support note and valid inbox filter boundaries", () => {
    expect(
      supportNoteInputSchema.parse({ internalNote: null, expectedVersion: 2 })
        .internalNote,
    ).toBe(null);
    expect(
      supportNoteInputSchema.safeParse({ expectedVersion: 2 }).success,
    ).toBe(false);
    expect(
      supportListQuerySchema.parse({
        from: "2026-11-27",
        through: "2026-11-27",
        sender: "visitor",
        page: "2",
      }),
    ).toMatchObject({ page: 2, sender: "visitor" });
    expect(
      supportListQuerySchema.safeParse({ through: "2026-02-30" }).success,
    ).toBe(false);
  });
});

describe("public support contracts", () => {
  const contact = {
    attemptId,
    name: "Reader",
    email: "guest+reply@example.test",
    subject: "A question",
    message: "This is a valid contact message.",
  };
  const issue = {
    attemptId,
    type: "broken-image",
    url: "/story/page",
    description: "This is a valid description of an issue.",
  };

  it("preserves the form fields and leaves identity server-derived", () => {
    expect(contactSubmissionInputSchema.parse(contact)).toEqual(contact);
    expect(
      contactSubmissionInputSchema.safeParse({ ...contact, name: "" }).success,
    ).toBe(false);
    expect(
      contactSubmissionInputSchema.safeParse({
        ...contact,
        userId: randomUUID(),
      }).success,
    ).toBe(false);
    expect(issueSubmissionInputSchema.parse(issue)).toEqual(issue);
    expect(
      issueSubmissionInputSchema.parse({ ...issue, email: "" }).email,
    ).toBe("");
    expect(
      issueSubmissionInputSchema.safeParse({ ...issue, type: "unknown" })
        .success,
    ).toBe(false);
  });

  it.each([
    "//example.test",
    "/\\example.test",
    "javascript:alert(1)",
    "https://user:pass@example.test",
    "https://example.test/white space",
  ])("rejects an unsafe affected URL %s", (url) => {
    expect(
      issueSubmissionInputSchema.safeParse({ ...issue, url }).success,
    ).toBe(false);
  });

  it("rejects any private field on a public acknowledgement", () => {
    const response = {
      success: true,
      message: "Accepted",
      statusCode: 200,
      requestId: randomUUID(),
      path: "/api/v1/support/contact",
      timestamp: "2026-11-27T12:00:00.000Z",
    };
    expect(
      supportSubmissionResponseSchema.safeParse({
        ...response,
        data: { accepted: true },
      }).success,
    ).toBe(true);
    expect(
      supportSubmissionResponseSchema.safeParse({
        ...response,
        data: { accepted: true, userId: randomUUID(), internalNote: "private" },
      }).success,
    ).toBe(false);
  });
});
