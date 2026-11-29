import { randomUUID } from "node:crypto";
import {
  adminOverviewResponseSchema,
  catalogHomeDataSchema,
  successEnvelopeSchema,
  TRENDING_WORK_LIMIT,
  CATALOG_HOME_RELEASE_LIMIT,
} from "@fury/contracts";
import { expect, it } from "vitest";

import {
  api,
  startAdminBackend,
} from "../../test-support/admin-backend.test-helper.js";
import { prepareWorkForPublication } from "../../test-support/content-publication-fixture.test-helper.js";
import { ChapterManagementService } from "./chapter-management.service.js";
import { PublicationManagementService } from "./publication-management.service.js";

it("serves only the currently eligible, bounded admin ranking on anonymous Home without recording opens", async () => {
  const now = new Date("2026-11-27T12:00:00Z");
  const inWindow = new Date("2026-11-26T12:00:00Z");
  let clock = now;
  const fixture = await startAdminBackend(() => clock);
  const { database, http } = fixture;
  try {
    const admin = await fixture.session(
      (await fixture.createAccount({ role: "ADMIN" })).email,
    );
    const reader = await fixture.createAccount();
    const publisher = new PublicationManagementService(database, {
      currentTime: () => new Date("2026-11-01"),
      createIdentifier: randomUUID,
    });
    const chapters = new ChapterManagementService(database);
    const makeTarget = async (slug: string) => {
      const work = await database.work.create({
        data: { slug, title: slug, type: "NOVEL", storyStatus: "ONGOING" },
      });
      const actorId = await prepareWorkForPublication(database, work.id);
      await publisher.publishWork(work.id, {
        expectedVersion: 0,
        targetState: "published",
      });
      const chapter = await chapters.createChapter(
        work.id,
        {
          number: 1,
          title: "Published chapter",
          textContent: {
            version: 1,
            blocks: [{ type: "heading", level: 2, text: "Ready" }],
          },
        },
        actorId,
      );
      await publisher.publishChapter(work.id, chapter.id, {
        expectedVersion: 0,
        targetState: "published",
      });
      return { work, chapter };
    };
    const ranked = [];
    for (let index = 0; index <= TRENDING_WORK_LIMIT; index++)
      ranked.push(await makeTarget(`ranked-${String(index)}`));
    const withdrawn = await makeTarget("withdrawn");
    const withdrawnChapter = await makeTarget("withdrawn-chapter");
    const noVisits = await makeTarget("no-visits");
    const highest = ranked[0];
    if (highest === undefined)
      throw new Error("Ranking fixture must have a leader.");

    await database.chapterOpen.createMany({
      data: [
        ...ranked.map(({ chapter }) => ({
          chapterId: chapter.id,
          occurredAt: inWindow,
        })),
        { chapterId: highest.chapter.id, occurredAt: inWindow },
        { chapterId: withdrawn.chapter.id, occurredAt: inWindow },
        { chapterId: withdrawnChapter.chapter.id, occurredAt: inWindow },
        { chapterId: noVisits.chapter.id, occurredAt: now },
      ].map((open) => ({ ...open, userId: reader.id, visitId: randomUUID() })),
    });
    await publisher.publishWork(withdrawn.work.id, {
      expectedVersion: 1,
      targetState: "draft",
    });
    await publisher.publishChapter(
      withdrawnChapter.work.id,
      withdrawnChapter.chapter.id,
      {
        expectedVersion: 1,
        targetState: "draft",
      },
    );
    const previousOpens = await database.chapterOpen.count();
    const home = async () => {
      const response = await http
        .get(`${api}/content/catalog/home`)
        .expect(200);
      expect(response.headers["cache-control"]).toBe("no-store");
      return catalogHomeDataSchema.parse(
        successEnvelopeSchema.parse(response.body).data,
      );
    };
    const publicResult = await home();
    const overview = adminOverviewResponseSchema.parse(
      (await admin.authorize(http.get(`${api}/admin/overview`)).expect(200))
        .body,
    ).data;
    const expectedOrder = [
      highest.work.slug,
      ...ranked
        .slice(1)
        .map(({ work }) => work)
        .sort((a, b) => a.id.localeCompare(b.id))
        .slice(0, TRENDING_WORK_LIMIT - 1)
        .map(({ slug }) => slug),
    ];
    expect(publicResult.trending.map(({ slug }) => slug)).toEqual(
      expectedOrder,
    );
    expect(overview.trending.items.map(({ slug }) => slug)).toEqual(
      expectedOrder,
    );
    expect(publicResult.trending[0]).toEqual({
      slug: highest.work.slug,
      title: highest.work.title,
      alternativeTitle: null,
      type: "novel",
      storyStatus: "ongoing",
      publishedAt: "2026-11-01T00:00:00.000Z",
      categories: await database.category.findMany({
        where: { works: { some: { workId: highest.work.id } }, enabled: true },
        orderBy: [{ displayPosition: "asc" }, { id: "asc" }],
        select: { slug: true, displayName: true },
      }),
      coverPath: `/api/v1/content/works/${highest.work.slug}/cover`,
    });
    clock = new Date("2026-12-08T12:00:00Z");
    const emptyRanking = await home();
    expect(emptyRanking.trending).toEqual([]);
    expect(emptyRanking.latestReleases).toEqual(publicResult.latestReleases);
    expect(emptyRanking.latestReleases).toHaveLength(
      CATALOG_HOME_RELEASE_LIMIT,
    );
    expect(emptyRanking.latestReleases.map(({ work }) => work.slug)).toContain(
      noVisits.work.slug,
    );
    expect(await database.chapterOpen.count()).toBe(previousOpens);
  } finally {
    await fixture.close();
  }
});
