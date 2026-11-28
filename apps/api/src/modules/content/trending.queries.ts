import { TRENDING_WORK_LIMIT, type TrendingWorksData } from "@fury/contracts";

import { READER_VISIT_WINDOW_MS } from "../reader/reader.rules.js";
import type { PublicContentReadClient } from "./content.types.js";
import {
  PUBLIC_READY_CHAPTER_SQL,
  PUBLIC_READY_WORK_SQL,
} from "./content.queries.js";

type RankedWork = Omit<TrendingWorksData["items"][number], "openCount"> & {
  openCount: bigint;
};

export const readTrendingWorks = async (
  transaction: Pick<PublicContentReadClient, "$queryRaw">,
  now: Date,
): Promise<TrendingWorksData> => {
  const start = new Date(now.getTime() - READER_VISIT_WINDOW_MS);
  const ranked = await transaction.$queryRaw<RankedWork[]>`
    SELECT w.id AS "workId", w.title, w.slug, count(*) AS "openCount"
    FROM chapter_opens AS visits
    JOIN chapters c ON c.id = visits.chapter_id
    JOIN works w ON w.id = c.work_id
    WHERE visits.occurred_at >= ${start} AND visits.occurred_at < ${now}
      AND ${PUBLIC_READY_WORK_SQL} AND ${PUBLIC_READY_CHAPTER_SQL}
    GROUP BY w.id, w.title, w.slug
    ORDER BY "openCount" DESC, w.id ASC
    LIMIT ${TRENDING_WORK_LIMIT}
  `;
  return {
    items: ranked.map(({ workId, title, slug, openCount }) => ({
      workId,
      title,
      slug,
      openCount: Number(openCount),
    })),
    windowStart: start.toISOString(),
    windowEnd: now.toISOString(),
  };
};
