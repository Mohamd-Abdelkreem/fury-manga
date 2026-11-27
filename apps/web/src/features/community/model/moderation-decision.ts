import {
  MODERATION_MAX_REVIEWED_REPORTS,
  type ResolveReportsInput,
} from "@fury/contracts";

export type ReviewedReport = ResolveReportsInput["reviewed"][number];
export type ReviewedSelection = {
  reports: ReviewedReport[];
  commentVersion: number;
};

type ResolutionIntent<T> = T extends { commandId: string }
  ? Omit<T, "commandId">
  : never;

export function buildReportResolution({
  primary,
  group,
  outcome,
  note,
}: {
  primary: { report: ReviewedReport; commentVersion: number };
  group: { selection: ReviewedSelection | null; overflow: boolean } | null;
  outcome: ResolveReportsInput["outcome"];
  note: string;
}): ResolutionIntent<ResolveReportsInput> | null {
  const reviewed =
    group === null ? [primary.report] : (group.selection?.reports ?? []);
  if (
    group?.overflow ||
    reviewed.length < 1 ||
    reviewed.length > MODERATION_MAX_REVIEWED_REPORTS
  )
    return null;

  return outcome === "comment_hidden"
    ? {
        reviewed,
        note,
        outcome,
        expectedCommentVersion:
          group?.selection?.commentVersion ?? primary.commentVersion,
      }
    : { reviewed, note, outcome };
}
