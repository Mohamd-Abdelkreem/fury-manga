import { ADMIN_ACTIVITY_LIMIT, type AdminActivity } from "@fury/contracts";
import type { Prisma } from "@fury/database";

type ActivityRow = Omit<AdminActivity, "timestamp"> & { occurredAt: Date };

export const readRecentAdminActivity = (
  transaction: Prisma.TransactionClient,
) =>
  transaction.$queryRaw<ActivityRow[]>`
    SELECT kind || ':' || id::text AS id, kind AS type, title, occurred_at AS "occurredAt"
    FROM (
      (SELECT 'user_registered' AS kind, id, NULL::text AS title, created_at AS occurred_at
        FROM users ORDER BY created_at DESC, id LIMIT ${ADMIN_ACTIVITY_LIMIT})
      UNION ALL
      (SELECT 'work_created', id, title, created_at FROM works ORDER BY created_at DESC, id LIMIT ${ADMIN_ACTIVITY_LIMIT})
      UNION ALL
      (SELECT CASE WHEN p.chapter_id IS NULL THEN 'work_published' ELSE 'chapter_published' END,
        p.id, COALESCE(c.title, w.title), p.occurred_at
        FROM publication_events p
        LEFT JOIN chapters c ON c.id = p.chapter_id
        LEFT JOIN works w ON w.id = p.work_id
        ORDER BY p.occurred_at DESC, 1 ASC, p.id LIMIT ${ADMIN_ACTIVITY_LIMIT})
      UNION ALL
      (SELECT 'support_received', id, NULL, created_at FROM support_submissions ORDER BY created_at DESC, id LIMIT ${ADMIN_ACTIVITY_LIMIT})
      UNION ALL
      (SELECT 'report_opened', id, NULL, created_at FROM community_comment_reports ORDER BY created_at DESC, id LIMIT ${ADMIN_ACTIVITY_LIMIT})
      UNION ALL
      (SELECT 'moderation_recorded', id, NULL, at FROM community_moderation_events ORDER BY at DESC, id LIMIT ${ADMIN_ACTIVITY_LIMIT})
    ) AS events
    ORDER BY occurred_at DESC, events.kind ASC, events.id ASC
    LIMIT ${ADMIN_ACTIVITY_LIMIT}
  `;
