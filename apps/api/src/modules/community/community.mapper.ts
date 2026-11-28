import {
  adminReportContextSchema,
  moderationEventSchema,
  type AdminComment,
  type AdminReportContext,
  type AdminReportSummary,
  type ModerationEventView,
  type PublicComment,
  type ViewerComment,
} from "@fury/contracts";

import {
  describeCommentArtwork,
  type AppearanceArtwork,
} from "../appearance/appearance-artwork.js";
import type { DiscussionTarget } from "./community.types.js";
import { buildPaginationMeta } from "../../core/pagination/index.js";
import type {
  readPublicDiscussionPage,
  readViewerDiscussionPage,
} from "./community.queries.js";

import type {
  readModerationComment,
  readModerationFilterChoices,
  readModerationReport,
  readModerationHistory,
  searchModerationReports,
} from "./moderation.queries.js";

export const mapPublicDiscussionComment = (
  comment: Awaited<ReturnType<typeof readPublicDiscussionPage>>[number],
  target: DiscussionTarget,
  artwork: AppearanceArtwork | undefined,
): PublicComment => ({
  id: comment.id,
  body: comment.body,
  authorName: comment.author.fullName,
  createdAt: comment.createdAt.toISOString(),
  likeCount: comment._count.likes,
  avatar: describeCommentArtwork(
    target,
    comment.id,
    "user_avatar",
    artwork?.user_avatar,
  ),
  frame: describeCommentArtwork(
    target,
    comment.id,
    "avatar_frame",
    artwork?.avatar_frame,
  ),
  decoration: describeCommentArtwork(
    target,
    comment.id,
    "comment_decoration",
    artwork?.comment_decoration,
  ),
});

export const mapViewerDiscussionComment = (
  comment: Awaited<ReturnType<typeof readViewerDiscussionPage>>[number],
  actorId: string,
  target: DiscussionTarget,
  artwork: AppearanceArtwork | undefined,
): ViewerComment => ({
  ...mapPublicDiscussionComment(comment, target, artwork),
  version: comment.version,
  isOwn: comment.authorId === actorId,
  liked: comment.likes[0]?.liked ?? false,
  likeVersion: comment.likes[0]?.version ?? 0,
  hasActiveReport: comment.reports.length > 0,
});

const mapModerationPerson = (person: { id: string; fullName: string }) => ({
  id: person.id,
  name: person.fullName,
});

type ModerationCommentRow = NonNullable<
  Awaited<ReturnType<typeof readModerationComment>>
>;
type ModerationReportRow = NonNullable<
  Awaited<ReturnType<typeof readModerationReport>>
>;

const mapModerationTarget = (
  target: Pick<ModerationCommentRow, "work" | "chapter">,
) => {
  const work = target.work ?? target.chapter?.work;
  if (work === undefined)
    throw new Error("Community comment has no Work target.");
  const chapter =
    target.chapter === null
      ? null
      : {
          id: target.chapter.id,
          title: target.chapter.title,
          number: target.chapter.number,
        };
  return { work: { id: work.id, slug: work.slug, title: work.title }, chapter };
};

export const mapModerationComment = (
  comment: ModerationCommentRow,
): AdminComment => ({
  ...mapModerationTarget(comment),
  id: comment.id,
  version: comment.version,
  visibility: comment.visibility,
  body: comment.body,
  createdAt: comment.createdAt.toISOString(),
  updatedAt: comment.updatedAt.toISOString(),
  author: mapModerationPerson(comment.author),
  likeCount: comment._count.likes,
  reportCount: comment._count.reports,
});

export const mapModerationReportSummary = (
  report: Awaited<
    ReturnType<typeof searchModerationReports>
  >["reports"][number],
): AdminReportSummary => ({
  ...mapModerationTarget(report.comment),
  id: report.id,
  commentId: report.commentId,
  version: report.version,
  status: report.status,
  reason: report.reason,
  createdAt: report.createdAt.toISOString(),
  reporter: mapModerationPerson(report.reporter),
  author: mapModerationPerson(report.comment.author),
  snippet: Array.from(report.reportedBody).slice(0, 160).join(""),
});

export const mapModerationReportContext = (
  report: ModerationReportRow,
): AdminReportContext =>
  adminReportContextSchema.parse({
    comment: mapModerationComment(report.comment),
    report: {
      ...mapModerationReportSummary(report),
      description: report.description,
      reportedBody: report.reportedBody,
      reportedCommentVersion: report.reportedCommentVersion,
      outcome: report.outcome,
      resolutionNote: report.resolutionNote,
      closedBy:
        report.closer === null ? null : mapModerationPerson(report.closer),
      closedAt: report.closedAt?.toISOString() ?? null,
    },
  });

export const mapModerationEvent = (
  event: Awaited<ReturnType<typeof readModerationHistory>>["events"][number],
): ModerationEventView =>
  moderationEventSchema.parse({
    id: event.id,
    kind: event.kind,
    actor: mapModerationPerson(event.actor),
    at: event.at.toISOString(),
    commentId: event.commentId,
    reportId: event.reportId,
    from: event.fromState,
    to: event.toState,
    reason: event.reason,
    outcome: event.outcome,
    note: event.note,
  });

export const mapCommunityPagination = <Limit extends number>(
  page: number,
  limit: Limit,
  total: number,
) => ({ ...buildPaginationMeta({ page, limit, total }), limit });

export function mapModerationFilterChoice({
  id,
  title,
  slug,
  number,
}: Awaited<ReturnType<typeof readModerationFilterChoices>>["items"][number]) {
  const prefix = number === null ? "" : `الفصل ${String(number)} — `;
  const suffix = slug === null ? "" : ` — ${slug}`;
  const visibleTitle = title
    .slice(0, 200 - prefix.length - suffix.length)
    .replace(/[\uD800-\uDBFF]$/u, "")
    .trimEnd();
  return { id, label: prefix + visibleTitle + suffix };
}
