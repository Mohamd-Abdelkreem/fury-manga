import type {
  AdminComment,
  CommunityAck,
  PublicDiscussionPage,
  AdminCommentDetail,
  AdminCommentList,
  AdminReportContext,
  AdminReportList,
  ModerationFilterChoices,
  ModerationHistory,
  DismissReportInput,
  ListAdminCommentsInput,
  ListAdminReportsInput,
  ListFilterChoicesInput,
  ResolveReportsInput,
  SetVisibilityInput,
  StartReviewInput,
} from "@fury/contracts";
import { useState } from "react";
import { useQuery, type QueryClient } from "@tanstack/react-query";

import { refreshAdminOverview } from "@/features/admin/hooks/admin-overview.hooks";
import { moderationApi } from "../api/moderation.api";
import {
  communityKeys,
  discussionIdentity,
  moderationFilterIdentity,
} from "../model/community.keys";
import {
  communityScope,
  createInterruptedDraftState,
  protectedQuery,
  readProtected,
  refreshDiscussions,
  suppressDiscussionComment,
  useCommunityAccess,
  useCommunityCommands,
  type PendingMeta,
  type ProtectedResult,
} from "./community.access";

type ModerationQueue =
  | { kind: "comments"; filter: ListAdminCommentsInput }
  | { kind: "reports"; filter: ListAdminReportsInput }
  | { kind: "choices"; filter: ListFilterChoicesInput };

type ModerationDetail =
  | { kind: "comment"; id: string }
  | { kind: "report"; id: string }
  | { kind: "history"; id: string; page: number };

type IntentInput<T> = T extends { commandId: string }
  ? Omit<T, "commandId">
  : never;

type QueueResult =
  | { kind: "comments"; page: AdminCommentList }
  | { kind: "reports"; page: AdminReportList }
  | { kind: "choices"; page: ModerationFilterChoices };

type DetailResult =
  | { kind: "comment"; detail: AdminCommentDetail }
  | { kind: "report"; detail: AdminReportContext }
  | { kind: "history"; detail: ModerationHistory };

export function refreshModerationAfterParticipation(
  client: QueryClient,
  scope: string,
  ack: CommunityAck,
): void {
  void client.invalidateQueries({
    queryKey: communityKeys.moderationQueueScope(scope),
    predicate: ({ queryKey }) => {
      const kind: unknown = queryKey[4];
      return (
        kind === "comments" ||
        (kind === "reports" && ack.operation === "fileReport") ||
        (kind === "choices" && ack.operation === "createComment")
      );
    },
  });
  const details = client.getQueriesData<ProtectedResult<DetailResult>>({
    queryKey: communityKeys.moderationDetailScope(scope),
  });
  for (const [key, result] of details) {
    if (
      (key[4] === "comment" && key[5] === ack.commentId) ||
      (result?.value.kind === "report" &&
        result.value.detail.report.commentId === ack.commentId)
    ) {
      void client.invalidateQueries({ queryKey: key, exact: true });
    }
  }
}

export function useModerationQueue(selection: ModerationQueue) {
  const access = useCommunityAccess("admin");
  const { filter, kind } = selection;
  const { page, ...filters } = filter;
  const filterId =
    access.scope === null
      ? ""
      : moderationFilterIdentity(access.client, filters);
  const resource = `queue:${kind}:${filterId}`;
  const query = useQuery({
    queryKey: communityKeys.queue(access.scope ?? "", kind, filterId, page),
    queryFn: ({ signal }) => {
      switch (selection.kind) {
        case "comments":
          return readProtected<QueueResult>(
            access,
            resource,
            "listAdminComments",
            async () => ({
              kind: selection.kind,
              page: await moderationApi.listAdminComments(
                selection.filter,
                signal,
              ),
            }),
            signal,
          );
        case "reports":
          return readProtected<QueueResult>(
            access,
            resource,
            "listAdminReports",
            async () => ({
              kind: selection.kind,
              page: await moderationApi.listAdminReports(
                selection.filter,
                signal,
              ),
            }),
            signal,
          );
        case "choices":
          return readProtected<QueueResult>(
            access,
            resource,
            "listFilterChoices",
            async () => ({
              kind: selection.kind,
              page: await moderationApi.listFilterChoices(
                selection.filter,
                signal,
              ),
            }),
            signal,
          );
      }
    },
    enabled: access.scope !== null,
    retry: false,
  });
  return protectedQuery(access, resource, query);
}

export function useModerationDetail(selection: ModerationDetail | null) {
  const access = useCommunityAccess("admin");
  const id = selection?.id.toLowerCase() ?? "";
  const kind = selection?.kind ?? "";
  const resource = `detail:${kind}:${id}`;
  const query = useQuery({
    queryKey: communityKeys.detail(
      access.scope ?? "",
      kind,
      id,
      selection?.kind === "history" ? selection.page : 1,
    ),
    queryFn: ({ signal }) => {
      switch (selection?.kind) {
        case "comment":
          return readProtected<DetailResult>(
            access,
            resource,
            "getAdminComment",
            async () => ({
              kind: selection.kind,
              detail: await moderationApi.getAdminComment(id, signal),
            }),
            signal,
          );
        case "report":
          return readProtected<DetailResult>(
            access,
            resource,
            "getAdminReport",
            async () => ({
              kind: selection.kind,
              detail: await moderationApi.getAdminReport(id, signal),
            }),
            signal,
          );
        case "history":
          return readProtected<DetailResult>(
            access,
            resource,
            "listHistory",
            async () => ({
              kind: selection.kind,
              detail: await moderationApi.listHistory(
                id,
                selection.page,
                signal,
              ),
            }),
            signal,
          );
        default:
          throw new Error("A moderation detail selection is required");
      }
    },
    enabled: access.scope !== null && selection !== null,
    retry: false,
  });
  return protectedQuery(access, resource, query, selection?.kind !== "history");
}

function refreshModeration(
  client: QueryClient,
  meta: PendingMeta,
  ack?: CommunityAck,
  visibilityChange?: "may-change" | "preserved",
): void {
  const details = client.getQueriesData<ProtectedResult<DetailResult>>({
    queryKey: communityKeys.moderationDetails,
  });
  const queues = client.getQueriesData<ProtectedResult<QueueResult>>({
    queryKey: communityKeys.moderationQueues,
  });
  const reportId = ack?.reportId ?? meta.reportId;
  const reportContext = details.find(
    ([, entry]) =>
      entry?.value.kind === "report" &&
      entry.value.detail.report.id === reportId,
  )?.[1]?.value;
  const commentId =
    ack?.commentId ??
    meta.commentId ??
    (reportContext?.kind === "report"
      ? reportContext.detail.report.commentId
      : undefined);
  const targets = new Set<string>();
  const recordTarget = ({
    work,
    chapter,
  }: Pick<AdminComment, "work" | "chapter">) => {
    targets.add(
      discussionIdentity(
        chapter === null
          ? { kind: "work", workSlug: work.slug }
          : { kind: "chapter", workSlug: work.slug, chapterId: chapter.id },
      ),
    );
  };
  for (const [, entry] of queues) {
    if (entry?.value.kind === "comments") {
      entry.value.page.items
        .filter(({ id }) => id === commentId)
        .forEach(recordTarget);
    } else if (entry?.value.kind === "reports") {
      entry.value.page.items
        .filter((row) => row.commentId === commentId || row.id === reportId)
        .forEach(recordTarget);
    }
  }
  refreshAdminOverview(client);
  const affectedDetails = new Set<string>();
  for (const [key, entry] of details) {
    const kind: unknown = key[4];
    const id: unknown = key[5];
    if (typeof id !== "string" || typeof kind !== "string") continue;
    if (
      kind === "comment" &&
      id === commentId &&
      entry?.value.kind === "comment"
    ) {
      recordTarget(entry.value.detail.comment);
    }
    if (
      entry?.value.kind === "report" &&
      (id === reportId || entry.value.detail.report.commentId === commentId)
    ) {
      recordTarget(entry.value.detail.comment);
      affectedDetails.add(`report:${id}`);
    }
    if (id === commentId && (kind === "comment" || kind === "history")) {
      affectedDetails.add(`${kind}:${id}`);
    }
  }
  if (reportId !== undefined) affectedDetails.add(`report:${reportId}`);
  void client.invalidateQueries({
    queryKey: communityKeys.moderationQueues,
    predicate: ({ queryKey }) => {
      const key: readonly unknown[] = queryKey;
      return key[4] !== "choices";
    },
  });
  void client.invalidateQueries({
    queryKey: communityKeys.moderationDetails,
    predicate: ({ queryKey }) => {
      const key: readonly unknown[] = queryKey;
      const kind = key[4];
      const id = key[5];
      return (
        typeof kind === "string" &&
        typeof id === "string" &&
        affectedDetails.has(`${kind}:${id}`)
      );
    },
  });
  for (const prefix of [
    communityKeys.publicDiscussions,
    communityKeys.viewerDiscussions,
  ]) {
    for (const [, page] of client.getQueriesData<
      ProtectedResult<PublicDiscussionPage>
    >({
      queryKey: prefix,
    })) {
      if (page?.value.items.some(({ id }) => id === commentId))
        targets.add(discussionIdentity(page.value.target));
    }
  }
  if (
    ack?.operation === "setVisibility" ||
    (ack?.operation === "resolveReports" && visibilityChange !== "preserved")
  ) {
    suppressDiscussionComment(client, targets, ack.commentId);
  }
  targets.forEach((target) => {
    refreshDiscussions(client, target);
  });
}

export function useModerationActions(context?: {
  kind: "comment" | "report";
  id: string;
}) {
  const view =
    context === undefined
      ? "admin"
      : `detail:${context.kind}:${context.id.toLowerCase()}`;
  const commands = useCommunityCommands("admin", view, refreshModeration);
  const { start } = commands;

  return {
    scope: commands.scope,
    pending: commands.pending,
    readReceipt: commands.readReceipt,
    closeAttempt: commands.closeAttempt,
    retry: commands.retry,
    setVisibility(commentId: string, input: IntentInput<SetVisibilityInput>) {
      const frozen = { ...input };
      const id = commentId.toLowerCase();
      return start({
        operation: "setVisibility",
        commentId: id,
        invoke: (commandId) =>
          moderationApi.setVisibility(id, { ...frozen, commandId }),
      });
    },
    startReview(reportId: string, input: IntentInput<StartReviewInput>) {
      const frozen = { ...input };
      const id = reportId.toLowerCase();
      return start({
        operation: "startReview",
        reportId: id,
        invoke: (commandId) =>
          moderationApi.startReview(id, { ...frozen, commandId }),
      });
    },
    dismissReport(reportId: string, input: IntentInput<DismissReportInput>) {
      const frozen = { ...input };
      const id = reportId.toLowerCase();
      return start({
        operation: "dismissReport",
        reportId: id,
        invoke: (commandId) =>
          moderationApi.dismissReport(id, { ...frozen, commandId }),
      });
    },
    resolveReports(commentId: string, input: IntentInput<ResolveReportsInput>) {
      const reviewed = input.reviewed.map((member) => ({ ...member }));
      const frozen = { ...input, reviewed };
      const id = commentId.toLowerCase();
      return start({
        operation: "resolveReports",
        commentId: id,
        resolutionOutcome: frozen.outcome,
        visibilityChange:
          frozen.outcome === "comment_hidden" ? "may-change" : "preserved",
        invoke: (commandId) =>
          moderationApi.resolveReports(id, { ...frozen, commandId }),
        matches: (ack) =>
          ack.reportId ===
          (reviewed.length === 1 ? reviewed[0]?.reportId.toLowerCase() : null),
      });
    },
  };
}

const useInterruptedModerationText = createInterruptedDraftState<string>();

export function useModerationDraft(
  context: { kind: "comment" | "report"; id: string },
  form: string,
) {
  const access = useCommunityAccess("admin");
  const resource = `detail:${context.kind}:${context.id.toLowerCase()}`;
  const scope = communityScope(access, resource);
  const [value, setValue] = useInterruptedModerationText(
    "admin",
    scope === null ? null : `${resource}:${form}`,
    () => "",
    resource,
  );
  const [owner, setOwner] = useState(scope);
  if (owner !== scope) {
    setOwner(scope);
    setValue("");
  }
  return {
    value: scope !== null && owner === scope ? value : "",
    setValue: (text: string) => {
      if (scope !== null) setValue(text);
    },
  };
}
