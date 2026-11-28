import { randomUUID } from "node:crypto";

import {
  adminOverviewResponseSchema,
  communityWriteResponseSchemas,
  moderationReadResponseSchemas,
} from "@fury/contracts";
import { expect, it } from "vitest";

import {
  api,
  contactFields,
  startAdminBackend,
} from "./test-support/admin-backend.test-helper.js";
import { prepareWorkForPublication } from "./test-support/content-publication-fixture.test-helper.js";
import {
  ChapterManagementService,
  PublicationManagementService,
} from "./modules/content/index.js";
import { readRecentAdminActivity } from "./modules/admin/admin-overview.queries.js";

it("derives overview totals, activity and actor from stored facts across two authenticated admins", async () => {
  const fixture = await startAdminBackend();
  const { database, http, createAccount, session } = fixture;
  try {
    expect(await database.$transaction(readRecentAdminActivity)).toEqual([]);
    const timestamp = new Date("2026-11-01T00:00:00Z");
    const adminA = await createAccount({
      role: "ADMIN",
      createdAt: timestamp,
      fullName: "Editor One",
    });
    const adminB = await createAccount({
      role: "ADMIN",
      createdAt: timestamp,
      fullName: "Editor Two",
    });
    const reader = await createAccount({ createdAt: timestamp });
    const otherReader = await createAccount({ createdAt: timestamp });
    const [first, second, member, otherMember] = await Promise.all([
      session(adminA.email),
      session(adminB.email),
      session(reader.email),
      session(otherReader.email),
    ]);
    const overview = `${api}/admin/overview`;
    const read = async (actor: typeof first) =>
      adminOverviewResponseSchema.parse(
        (await actor.authorize(http.get(overview)).expect(200)).body,
      ).data;
    const before = await read(first);
    expect(before.metrics).toEqual({
      publishedWorks: 0,
      draftWorks: 0,
      publishedChapters: 0,
      activeUsers: 4,
      openReports: 0,
      unreadMessages: 0,
    });
    expect(before.trending.items).toEqual([]);
    expect(before.activity).toEqual(
      [adminA.id, adminB.id, reader.id, otherReader.id].sort().map((id) => ({
        id: "user_registered:" + id,
        type: "user_registered",
        title: null,
        timestamp: timestamp.toISOString(),
      })),
    );
    expect(before.actor).toEqual({
      id: adminA.id,
      name: adminA.fullName,
      email: adminA.email,
      role: "admin",
    });
    await member.authorize(http.get(overview)).expect(403);
    await http.get(overview).expect(401);
    await first
      .authorize(http.get(overview + "?actor=" + adminB.id))
      .expect(400);
    const work = await database.work.create({
      data: {
        title: "Dashboard counts",
        slug: "dashboard-counts",
        type: "TEXT_STORY",
        storyStatus: "ONGOING",
      },
    });
    const publisher = await prepareWorkForPublication(database, work.id);
    const chapter = await new ChapterManagementService(database).createChapter(
      work.id,
      {
        title: "Publishes later",
        number: 1,
        textContent: {
          version: 1,
          blocks: [
            {
              type: "paragraph",
              content: [{ text: "Dashboard chapter fixture" }],
            },
          ],
        },
      },
      publisher,
    );
    const metricsFromRows = async () => ({
      publishedWorks: await database.work.count({
        where: { publicationStatus: "PUBLISHED" },
      }),
      draftWorks: await database.work.count({
        where: { publicationStatus: "DRAFT" },
      }),
      publishedChapters: await database.chapter.count({
        where: {
          publicationStatus: "PUBLISHED",
          work: { publicationStatus: "PUBLISHED" },
        },
      }),
      activeUsers: await database.user.count({
        where: { status: "ACTIVE", emailVerifiedAt: { not: null } },
      }),
      openReports: await database.commentReport.count({
        where: { OR: [{ status: "open" }, { status: "under_review" }] },
      }),
      unreadMessages: await database.supportSubmission.count({
        where: { status: "unread" },
      }),
    });
    const drafted = await read(first);
    expect(drafted.metrics).toEqual(await metricsFromRows());
    expect(drafted.metrics).toMatchObject({
      draftWorks: 1,
      publishedWorks: 0,
      publishedChapters: 0,
    });
    const publisherService = new PublicationManagementService(database, {
      currentTime: () => timestamp,
      createIdentifier: randomUUID,
    });
    await publisherService.publishWork(work.id, {
      targetState: "published",
      expectedVersion: 0,
    });
    await publisherService.publishChapter(work.id, chapter.id, {
      targetState: "published",
      expectedVersion: 0,
    });
    expect((await read(first)).metrics).toEqual({
      ...drafted.metrics,
      publishedWorks: 1,
      draftWorks: 0,
      publishedChapters: 1,
    });

    const discussion = `${api}/community/works/${work.slug}/comments`;
    const creation = await first
      .write(http.post(discussion))
      .send({ commandId: randomUUID(), text: "An existing comment to report" })
      .expect(201);
    const comment = communityWriteResponseSchemas.createComment.parse(
      creation.body,
    ).data;
    const filing = `${api}/community/comments/${comment.commentId}/reports`;
    const reports = await Promise.all(
      [member, otherMember].map(
        async (reporter) =>
          communityWriteResponseSchemas.fileReport.parse(
            (
              await reporter
                .write(http.post(filing))
                .send({
                  commandId: randomUUID(),
                  expectedVersion: 1,
                  reason: "spam",
                })
                .expect(201)
            ).body,
          ).data,
      ),
    );
    const firstFiling = reports[0];
    if (!firstFiling?.reportId) throw new Error("Missing report identity.");
    const review = `${api}/community/admin/reports/${firstFiling.reportId}`;
    await first
      .write(http.post(review + "/review"))
      .send({ commandId: randomUUID(), expectedVersion: 1 })
      .expect(200);
    const queue = await first
      .write(http.post(`${api}/community/admin/reports/search`))
      .send({})
      .expect(200);
    const queueTotals = moderationReadResponseSchemas.listAdminReports.parse(
      queue.body,
    ).data.totals;
    const attemptId = randomUUID();
    await http
      .post(`${api}/support/contact`)
      .send({ ...contactFields, attemptId })
      .expect(200);
    const inbox = await database.supportSubmission.findUniqueOrThrow({
      where: { attemptId },
    });
    const populated = await read(second);
    expect(populated.metrics).toEqual(await metricsFromRows());
    expect(populated.metrics.openReports).toBe(
      queueTotals.open + queueTotals.underReview,
    );
    expect(populated.metrics).toMatchObject({
      openReports: 2,
      unreadMessages: 1,
    });
    expect(populated.actor).toEqual({
      id: adminB.id,
      name: adminB.fullName,
      email: adminB.email,
      role: "admin",
    });
    expect(JSON.stringify(populated.activity)).not.toMatch(
      /@example\.test|Guest Reader|existing comment|password|token/u,
    );
    expect(populated.activity).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: "work_published", title: work.title }),
        expect.objectContaining({
          type: "chapter_published",
          title: chapter.title,
        }),
        expect.objectContaining({ type: "support_received", title: null }),
        expect.objectContaining({ type: "report_opened", title: null }),
        expect.objectContaining({ type: "moderation_recorded", title: null }),
      ]),
    );

    await first
      .write(http.post(review + "/dismissal"))
      .send({ commandId: randomUUID(), expectedVersion: 2 })
      .expect(200);
    expect((await read(second)).metrics).toEqual({
      ...populated.metrics,
      openReports: 1,
    });
    await first
      .write(http.patch(`${api}/admin/support/${inbox.id}/status`))
      .send({ action: "read", expectedVersion: 0 })
      .expect(200);
    expect((await read(second)).metrics).toEqual({
      ...populated.metrics,
      openReports: 1,
      unreadMessages: 0,
    });
    await first
      .write(http.patch(`${api}/admin/users/${reader.id}/status`))
      .send({
        status: "suspended",
        expectedVersion: 0,
        reason: "Verified status change",
      })
      .expect(200);
    const finale = await read(second);
    expect(finale.metrics).toEqual({
      ...populated.metrics,
      openReports: 1,
      unreadMessages: 0,
      activeUsers: populated.metrics.activeUsers - 1,
    });
    expect(finale.metrics).toEqual(await metricsFromRows());
    expect((await read(first)).metrics).toEqual(finale.metrics);
  } finally {
    await fixture.close();
  }
});
