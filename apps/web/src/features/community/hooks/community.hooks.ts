import type {
  CreateCommentInput,
  DeleteOwnCommentInput,
  DiscussionTargetInput,
  EditCommentInput,
  FileReportInput,
  SetLikeInput,
} from "@fury/contracts";
import { useQuery } from "@tanstack/react-query";

import { communityApi } from "../api/community.api";
import { communityKeys, discussionIdentity } from "../model/community.keys";
import {
  communityAuthorityDenial,
  discussionAvailability,
  protectedQuery,
  readDiscussionPage,
  readProtected,
  readPublicDiscussion,
  refreshDiscussions,
  useCommunityAccess,
  useCommunityCommands,
  suppressDiscussionComment,
} from "./community.access";
import { refreshAdminOverview } from "@/features/admin/hooks/admin-overview.hooks";
import { refreshModerationAfterParticipation } from "./moderation.hooks";

type IntentInput<T> = T extends { commandId: string }
  ? Omit<T, "commandId">
  : never;

export function useDiscussion(target: DiscussionTargetInput, page = 1) {
  const access = useCommunityAccess("viewer");
  const identity = discussionIdentity(target);
  const publicQuery = useQuery({
    queryKey: communityKeys.discussion(target, page),
    queryFn: ({ signal }) =>
      readPublicDiscussion(
        access,
        identity,
        () =>
          readDiscussionPage(access, "listDiscussion", () =>
            communityApi.listDiscussion(target, page, signal),
          ),
        signal,
      ),
    retry: false,
  });
  const viewerQuery = useQuery({
    queryKey: communityKeys.viewer(access.scope ?? "", target, page),
    queryFn: ({ signal }) =>
      readProtected(
        access,
        identity,
        "listViewerDiscussion",
        () =>
          readDiscussionPage(access, "listViewerDiscussion", () =>
            communityApi.listViewerDiscussion(target, page, signal),
          ),
        signal,
      ),
    enabled: access.scope !== null,
    retry: false,
  });
  const availability = discussionAvailability(
    access,
    identity,
    publicQuery.data,
  );
  return {
    unavailable: availability.unavailable,
    authorityDenial: communityAuthorityDenial(access),
    public: {
      ...publicQuery,
      data: publicQuery.isError ? undefined : availability.data,
    },
    viewer: protectedQuery(access, identity, viewerQuery, true),
  };
}

export function useDiscussionActions(target: DiscussionTargetInput) {
  const identity = discussionIdentity(target);
  const commands = useCommunityCommands(
    "viewer",
    identity,
    (client, meta, ack, _visibilityChange, adminScope) => {
      if (ack?.operation === "deleteOwnComment") {
        suppressDiscussionComment(client, new Set([meta.view]), ack.commentId);
      }
      refreshDiscussions(client, meta.view);
      if (ack?.operation === "fileReport") refreshAdminOverview(client);
      if (ack !== undefined && adminScope != null) {
        refreshModerationAfterParticipation(client, adminScope, ack);
      }
    },
  );
  const { start } = commands;

  return {
    scope: commands.scope,
    confirmedReport: commands.confirmedReport,
    pending: commands.pending,
    readReceipt: commands.readReceipt,
    closeAttempt: commands.closeAttempt,
    retry: commands.retry,
    createComment(input: IntentInput<CreateCommentInput>) {
      const frozenInput = { ...input };
      const frozenTarget = { ...target };
      return start({
        operation: "createComment",
        invoke: (commandId) =>
          communityApi.createComment(frozenTarget, {
            ...frozenInput,
            commandId,
          }),
      });
    },
    editComment(commentId: string, input: IntentInput<EditCommentInput>) {
      const frozenInput = { ...input };
      const id = commentId.toLowerCase();
      return start({
        operation: "editComment",
        commentId: id,
        invoke: (commandId) =>
          communityApi.editComment(id, { ...frozenInput, commandId }),
      });
    },
    deleteOwnComment(
      commentId: string,
      input: IntentInput<DeleteOwnCommentInput>,
    ) {
      const frozenInput = { ...input };
      const id = commentId.toLowerCase();
      return start({
        operation: "deleteOwnComment",
        commentId: id,
        invoke: (commandId) =>
          communityApi.deleteOwnComment(id, { ...frozenInput, commandId }),
      });
    },
    setLike(commentId: string, input: IntentInput<SetLikeInput>) {
      const frozenInput = { ...input };
      const id = commentId.toLowerCase();
      return start({
        operation: "setLike",
        commentId: id,
        invoke: (commandId) =>
          communityApi.setLike(id, { ...frozenInput, commandId }),
      });
    },
    fileReport(commentId: string, input: IntentInput<FileReportInput>) {
      const frozenInput = { ...input };
      const id = commentId.toLowerCase();
      return start({
        operation: "fileReport",
        commentId: id,
        invoke: (commandId) =>
          communityApi.fileReport(id, { ...frozenInput, commandId }),
      });
    },
  };
}
