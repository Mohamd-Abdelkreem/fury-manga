import { randomUUID } from "node:crypto";

import {
  adminOverviewResponseSchema,
  trendingWorksResponseSchema,
  readerOpenCreatedResponseSchema,
  readerOpenReplayedResponseSchema,
} from "@fury/contracts";
import { expect, it } from "vitest";

import {
  api,
  startAdminBackend,
} from "../../test-support/admin-backend.test-helper.js";
import { prepareWorkForPublication } from "../../test-support/content-publication-fixture.test-helper.js";
import { ChapterManagementService } from "./chapter-management.service.js";
import { PublicationManagementService } from "./publication-management.service.js";

it("ranks both consumers over the same inclusive start, exclusive end and currently publishable visits", async () => {
  const now = new Date("2026-11-27T12:00:00.000Z");
  const start = new Date("2026-11-20T12:00:00.000Z");
  let clock = now;
  const fixture = await startAdminBackend(() => clock);
  const { database, http, createAccount, session } = fixture;
  try {
    const admin = await session((await createAccount({ role: "ADMIN" })).email);
    const reader = await session((await createAccount()).email);
    const publication = new PublicationManagementService(database, {
      currentTime: () => new Date("2026-11-01"),
      createIdentifier: randomUUID,
    });
    const chapters = new ChapterManagementService(database);
    const target = async (label: string) => {
      const work = await database.work.create({
        data: {
          slug: label,
          title: label,
          type: "TEXT_STORY",
          storyStatus: "ONGOING",
        },
      });
      const publisher = await prepareWorkForPublication(database, work.id);
      await publication.publishWork(work.id, {
        expectedVersion: 0,
        targetState: "published",
      });
      const chapter = await chapters.createChapter(
        work.id,
        {
          title: label,
          number: 1,
          textContent: {
            version: 1,
            blocks: [{ type: "paragraph", content: [{ text: label }] }],
          },
        },
        publisher,
      );
      await publication.publishChapter(work.id, chapter.id, {
        expectedVersion: 0,
        targetState: "published",
      });
      return { work, chapter };
    };
    const higher = await target("higher-count");
    const tieA = await target("tied-a");
    const tieB = await target("tied-b");
    const withdrawnWork = await target("withdrawn-work");
    const withdrawnChapter = await target("withdrawn-chapter");
    const outside = await target("outside-window");
    const open = async (
      fixtureTarget: typeof higher,
      at: Date,
      visitId = randomUUID(),
      status = 201,
    ) => {
      clock = at;
      return reader
        .write(
          http.post(
            `${api}/reader/works/${fixtureTarget.work.slug}/chapters/1/opens`,
          ),
        )
        .send({ visitId })
        .expect(status);
    };
    const visitId = randomUUID();
    const first = await open(higher, start, visitId);
    const second = await open(higher, now, visitId, 200);
    expect(readerOpenReplayedResponseSchema.parse(second.body).data).toEqual(
      readerOpenCreatedResponseSchema.parse(first.body).data,
    );
    expect(await database.chapterOpen.count({ where: { visitId } })).toBe(1);
    await open(higher, new Date(now.getTime() - 1));
    await open(tieA, start);
    await open(tieB, new Date(now.getTime() - 1));
    await open(outside, new Date(start.getTime() - 1));
    await open(outside, now);
    await open(withdrawnWork, start);
    await open(withdrawnChapter, start);
    await publication.publishWork(withdrawnWork.work.id, {
      expectedVersion: 1,
      targetState: "draft",
    });
    await publication.publishChapter(
      withdrawnChapter.work.id,
      withdrawnChapter.chapter.id,
      { expectedVersion: 1, targetState: "draft" },
    );
    clock = now;
    const ranking = `${api}/content/catalog/trending`;
    const publicResult = trendingWorksResponseSchema.parse(
      (await http.get(ranking).expect(200)).body,
    ).data;
    const adminResult = adminOverviewResponseSchema.parse(
      (await admin.authorize(http.get(`${api}/admin/overview`)).expect(200))
        .body,
    ).data;
    expect(adminResult.trending).toEqual(publicResult);
    expect(publicResult).toMatchObject({
      windowStart: start.toISOString(),
      windowEnd: now.toISOString(),
    });
    expect(
      publicResult.items.map(({ workId, openCount }) => [workId, openCount]),
    ).toEqual([
      [higher.work.id, 2],
      ...[tieA.work.id, tieB.work.id].sort().map((id) => [id, 1]),
    ]);
    await http.get(ranking + "?limit=1000").expect(400);
    const head = await http.head(ranking).expect(200);
    expect(head.text).toBeUndefined();
    expect(head.headers["cache-control"]).toBe("no-store");
    expect(
      trendingWorksResponseSchema.parse(
        (
          await http
            .get(ranking)
            .set("Authorization", "Bearer ignored")
            .expect(200)
        ).body,
      ).data,
    ).toEqual(publicResult);
  } finally {
    await fixture.close();
  }
});
