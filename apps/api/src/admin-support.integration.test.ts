import { randomUUID } from "node:crypto";

import {
  adminOperationErrorResponseSchema,
  supportDetailResponseSchema,
  supportListResponseSchema,
} from "@fury/contracts";
import { expect, it } from "vitest";

import {
  api,
  contactFields,
  issueFields,
  startAdminBackend,
} from "./test-support/admin-backend.test-helper.js";

const inbox = `${api}/admin/support`;

it("filters actual sender, kind, search, dates and status and pages tied IDs against stored rows", async () => {
  const fixture = await startAdminBackend();
  const { database, http, createAccount, session } = fixture;
  try {
    const editor = await createAccount({ role: "ADMIN" });
    const reader = await createAccount();
    const admin = await session(editor.email);
    const readerSession = await session(reader.email);
    const read = async (query = "") =>
      supportListResponseSchema.parse(
        (await admin.authorize(http.get(inbox + query)).expect(200)).body,
      ).data;
    expect(await read()).toMatchObject({
      items: [],
      counts: { unread: 0, open: 0, resolved: 0, archived: 0 },
    });
    const a = randomUUID();
    const b = randomUUID();
    const c = randomUUID();
    await http
      .post(`${api}/support/contact`)
      .send({
        ...contactFields,
        subject: "Unique query marker & ? \n Bcc: example",
        attemptId: a,
      })
      .expect(200);
    await readerSession
      .write(http.post(`${api}/support/issues`))
      .send({ ...issueFields, attemptId: b })
      .expect(200);
    await http
      .post(`${api}/support/issues`)
      .send({
        ...issueFields,
        attemptId: c,
        type: "account",
        email: "issue@example.test",
        url: "https://fury.example.test/login",
      })
      .expect(200);
    const start = new Date("2026-11-01T00:00:00.000Z");
    await database.supportSubmission.updateMany({
      where: { attemptId: { in: [a, b] } },
      data: { createdAt: start },
    });
    await database.supportSubmission.update({
      where: { attemptId: c },
      data: {
        createdAt: new Date("2026-11-02T00:00:00.000Z"),
        status: "resolved",
      },
    });
    const stored = await database.supportSubmission.findMany({
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    });
    const compare = async (
      query: string,
      matches: typeof stored,
      offset = 0,
      limit = 100,
    ) => {
      const page = await read(query);
      expect(page.items.map(({ id }) => id)).toEqual(
        matches.slice(offset, offset + limit).map(({ id }) => id),
      );
      expect(page.pagination.total).toBe(matches.length);
    };
    await compare(
      "?sender=visitor",
      stored.filter(({ userId }) => userId === null),
    );
    await compare(
      "?sender=registered&kind=issue",
      stored.filter(
        ({ userId, kind }) => kind === "issue" && userId === reader.id,
      ),
    );
    await compare(
      "?kind=contact&search=UNIQUE%20QUERY",
      stored.filter(({ attemptId }) => attemptId === a),
    );
    await compare(
      "?issueType=account&status=resolved",
      stored.filter(({ attemptId }) => attemptId === c),
    );
    await compare(
      "?from=2026-11-01&through=2026-11-01&status=unread&limit=1&page=1",
      stored.filter(({ createdAt }) => createdAt.getTime() === start.getTime()),
      0,
      1,
    );
    await compare(
      "?from=2026-11-01&through=2026-11-01&status=unread&limit=1&page=2",
      stored.filter(({ createdAt }) => createdAt.getTime() === start.getTime()),
      1,
      1,
    );
    await compare(
      "?from=2026-11-01&through=2026-11-01&status=unread&limit=1&page=3",
      stored.filter(({ createdAt }) => createdAt.getTime() === start.getTime()),
      2,
      1,
    );
    await compare("?search=%25", []);
    const contact = stored.find(({ attemptId }) => attemptId === a);
    const issue = stored.find(({ attemptId }) => attemptId === b);
    if (!contact || !issue) throw new Error("Missing stored support fixtures.");
    const readDetail = async (id: string) =>
      supportDetailResponseSchema.parse(
        (await admin.authorize(http.get(inbox + "/" + id)).expect(200)).body,
      ).data;
    for (const [index, item] of stored.entries()) {
      expect((await readDetail(item.id)).navigation).toEqual({
        previous:
          stored[index - 1] === undefined
            ? null
            : {
                id: stored[index - 1]?.id,
                subject: stored[index - 1]?.subject,
              },
        next:
          stored[index + 1] === undefined
            ? null
            : {
                id: stored[index + 1]?.id,
                subject: stored[index + 1]?.subject,
              },
      });
    }
    const contactDetail = await readDetail(contact.id);
    expect(contactDetail).toMatchObject({
      name: contactFields.name,
      email: contactFields.email,
      message: contactFields.message,
      internalNote: null,
    });
    expect(contactDetail).not.toHaveProperty("affectedUrl");
    expect(contactDetail.replyMailto).toBe(
      "mailto:guest%2Bfury@example.test?subject=Re%3A%20Unique%20query%20marker%20%26%20%3F%20%20%20Bcc%3A%20example",
    );
    expect(await readDetail(issue.id)).toMatchObject({
      sender: "registered",
      userId: reader.id,
      issueType: issueFields.type,
      affectedUrl: issueFields.url,
      message: issueFields.description,
      replyMailto: null,
    });
    expect((await read()).counts).toEqual({
      unread: 2,
      open: 0,
      resolved: 1,
      archived: 0,
    });
    await admin
      .authorize(http.get(inbox + "?from=2026-11-02&through=2026-11-01"))
      .expect(400);
    await admin.authorize(http.get(inbox + "/" + randomUUID())).expect(404);
    await readerSession.authorize(http.get(inbox)).expect(403);
    await http.get(inbox + "/" + issue.id).expect(401);
    expect(fixture.logs.join("")).not.toContain("UNIQUE%20QUERY");
  } finally {
    await fixture.close();
  }
});

it("checks stale two-admin writes, private note clearing and exact restore semantics", async () => {
  const fixture = await startAdminBackend();
  const { database, http, createAccount, session } = fixture;
  try {
    const first = await createAccount({ role: "ADMIN" });
    const second = await createAccount({ role: "ADMIN" });
    const [one, two] = await Promise.all([
      session(first.email),
      session(second.email),
    ]);
    const attemptId = randomUUID();
    const input = { ...contactFields, attemptId };
    await http.post(`${api}/support/contact`).send(input).expect(200);
    const item = await database.supportSubmission.findUniqueOrThrow({
      where: { attemptId },
    });
    const detail = inbox + "/" + item.id;
    const note = (
      admin: typeof one,
      internalNote: string | null,
      expectedVersion: number,
    ) =>
      admin
        .write(http.patch(detail + "/note"))
        .send({ internalNote, expectedVersion });
    const action = (name: string, expectedVersion: number) =>
      two
        .write(http.patch(detail + "/status"))
        .send({ action: name, expectedVersion });
    await one
      .authorize(http.patch(detail + "/note"))
      .send({ internalNote: "cancelled", expectedVersion: 0 })
      .expect(403);
    const candidates = await Promise.all([
      note(one, "First private note", 0),
      note(two, "Second private note", 0),
    ]);
    expect(candidates.map(({ status }) => status).sort()).toEqual([200, 409]);
    const winner = supportDetailResponseSchema.parse(
      candidates.find(({ status }) => status === 200)?.body,
    ).data;
    expect(
      adminOperationErrorResponseSchema.parse(
        candidates.find(({ status }) => status === 409)?.body,
      ).code,
    ).toBe("VERSION_CONFLICT");
    expect(
      supportDetailResponseSchema.parse(
        (await two.authorize(http.get(detail)).expect(200)).body,
      ).data,
    ).toEqual({ ...winner, navigation: { previous: null, next: null } });
    expect(
      (await note(one, winner.internalNote, 1).expect(200)).body,
    ).toMatchObject({ data: { version: 1 } });
    const replay = await http
      .post(`${api}/support/contact`)
      .send(input)
      .expect(200);
    expect(replay.body).toMatchObject({ data: { accepted: true } });
    expect(JSON.stringify(replay.body)).not.toMatch(/private note|userId/u);
    await action("restore", 1).expect(409);
    expect((await action("archive", 1).expect(200)).body).toMatchObject({
      data: { status: "archived", version: 2 },
    });
    await action("resolve", 2).expect(409);
    expect((await action("restore", 2).expect(200)).body).toMatchObject({
      data: { status: "unread", version: 3 },
    });
    expect((await action("read", 3).expect(200)).body).toMatchObject({
      data: { status: "open", version: 4 },
    });
    expect((await action("read", 4).expect(200)).body).toMatchObject({
      data: { status: "open", version: 4 },
    });
    await action("resolve", 4).expect(200);
    await action("archive", 5).expect(200);
    expect((await action("restore", 6).expect(200)).body).toMatchObject({
      data: { status: "resolved", version: 7 },
    });
    await note(one, null, 7).expect(200);
    const row = await database.supportSubmission.findUniqueOrThrow({
      where: { attemptId },
    });
    expect(row).toMatchObject({
      status: "resolved",
      version: 8,
      internalNote: null,
      archivedFrom: null,
    });
    expect((await action("reopen", 8).expect(200)).body).toMatchObject({
      data: { status: "open", version: 9 },
    });
    expect((await action("mark_unread", 9).expect(200)).body).toMatchObject({
      data: { status: "unread", version: 10 },
    });
    expect((await action("archive", 10).expect(200)).body).toMatchObject({
      data: { status: "archived", version: 11, archivedFrom: "unread" },
    });
    await action("mark_unread", 11).expect(409);
    await action("reopen", 11).expect(409);
    await action("restore", 11).expect(200);
    const unreadRows = await database.supportSubmission.count({
      where: { status: "unread" },
    });
    expect(
      supportListResponseSchema.parse(
        (await two.authorize(http.get(inbox)).expect(200)).body,
      ).data.counts.unread,
    ).toBe(unreadRows);
    expect(
      (await one.authorize(http.get(`${api}/admin/overview`)).expect(200)).body,
    ).toMatchObject({
      data: { metrics: { unreadMessages: unreadRows } },
    });
    expect(fixture.logs.join("")).not.toMatch(
      /First private note|Second private note/u,
    );
  } finally {
    await fixture.close();
  }
});
