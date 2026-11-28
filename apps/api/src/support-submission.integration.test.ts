import { randomUUID } from "node:crypto";

import {
  adminOperationErrorResponseSchema,
  supportSubmissionResponseSchema,
} from "@fury/contracts";
import request from "supertest";
import { expect, it } from "vitest";

import {
  api,
  contactFields,
  issueFields,
  startAdminBackend,
} from "./test-support/admin-backend.test-helper.js";
import {
  closeTestServers,
  startReplyDropProxy,
} from "./test-support/http-server.test-helper.js";

const contact = `${api}/support/contact`;
const issues = `${api}/support/issues`;

it("recovers a dropped public acknowledgment and privately associates a signed-in issue", async () => {
  const fixture = await startAdminBackend();
  const proxy = await startReplyDropProxy(fixture.server);
  const { database, http, createAccount, session } = fixture;
  try {
    const reader = await createAccount();
    const signedIn = await session(reader.email);
    const contactInput = { ...contactFields, attemptId: randomUUID() };
    const issueInput = { ...issueFields, attemptId: randomUUID() };
    await expect(
      request(proxy).post(contact).send(contactInput),
    ).rejects.toThrow();
    const retry = await http.post(contact).send(contactInput).expect(200);
    expect(supportSubmissionResponseSchema.parse(retry.body).data).toEqual({
      accepted: true,
    });

    const journal = [1, 2].map(() =>
      signedIn.write(http.post(issues)).send(issueInput).expect(200),
    );
    for (const response of await Promise.all(journal)) {
      expect(supportSubmissionResponseSchema.parse(response.body).data).toEqual(
        { accepted: true },
      );
      expect(response.headers["cache-control"]).toBe("private, no-store");
      expect(JSON.stringify(response.body)).not.toContain(reader.id);
    }
    const changed = await http
      .post(contact)
      .send({
        ...contactInput,
        message:
          "This is a different support request with the same identifier.",
      })
      .expect(409);
    expect(adminOperationErrorResponseSchema.parse(changed.body).code).toBe(
      "SUPPORT_ATTEMPT_CONFLICT",
    );
    await http.post(issues).send(issueInput).expect(409);
    await http
      .post(issues)
      .set("Authorization", "Bearer invalid")
      .send(issueInput)
      .expect(401);
    await http.get(`${api}/admin/support`).expect(401);
    expect(
      await database.supportSubmission.findMany({
        orderBy: { kind: "asc" },
        select: {
          kind: true,
          userId: true,
          email: true,
          status: true,
          internalNote: true,
        },
      }),
    ).toEqual([
      {
        kind: "contact",
        userId: null,
        email: contactFields.email,
        status: "unread",
        internalNote: null,
      },
      {
        kind: "issue",
        userId: reader.id,
        email: null,
        status: "unread",
        internalNote: null,
      },
    ]);
  } finally {
    await closeTestServers([proxy]);
    await fixture.close();
  }
});

it("rejects spoofed associations, invalid fields and CSRF before persistence and limits both forms together", async () => {
  const fixture = await startAdminBackend();
  const { database, http } = fixture;
  try {
    await http
      .post(contact)
      .send({ ...contactFields, attemptId: randomUUID(), userId: randomUUID() })
      .expect(400);
    await http
      .post(contact)
      .send({
        ...contactFields,
        attemptId: randomUUID(),
        email: "ordinary@example.test?bcc=evil@example.test",
      })
      .expect(400);
    await http
      .post(issues)
      .send({
        ...issueFields,
        attemptId: randomUUID(),
        url: "javascript:alert(1)",
      })
      .expect(400);
    await http
      .post(issues)
      .send({
        ...issueFields,
        attemptId: randomUUID(),
        url: "/\\evil.example.test",
      })
      .expect(400);
    await http
      .post(issues)
      .send({
        ...issueFields,
        attemptId: randomUUID(),
        description: "x".repeat(3001),
      })
      .expect(400);
    await http
      .post(contact)
      .set("Cookie", "refreshToken=present")
      .send({ ...contactFields, attemptId: randomUUID() })
      .expect(403);
    expect(await database.supportSubmission.count()).toBe(0);
    for (const path of [contact, issues, contact, issues]) {
      const input = path === contact ? contactFields : issueFields;
      await http
        .post(path)
        .send({ ...input, attemptId: randomUUID() })
        .expect(200);
    }
    const capped = await http
      .post(issues)
      .send({ ...issueFields, attemptId: randomUUID() })
      .expect(429);
    expect(capped.headers["retry-after"]).toMatch(/^\d+$/u);
    expect(adminOperationErrorResponseSchema.parse(capped.body).code).toBe(
      "RATE_LIMIT_EXCEEDED",
    );
    expect(await database.supportSubmission.count()).toBe(4);
    expect(fixture.logs.join("")).not.toContain(contactFields.email);
  } finally {
    await fixture.close();
  }
});
