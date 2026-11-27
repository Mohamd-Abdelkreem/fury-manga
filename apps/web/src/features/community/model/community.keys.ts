import type { DiscussionTargetInput } from "@fury/contracts";
import { hashKey, type QueryClient } from "@tanstack/react-query";

export const discussionIdentity = (target: DiscussionTargetInput): string =>
  target.kind === "work"
    ? `work:${target.workSlug}`
    : `chapter:${target.workSlug}:${target.chapterId.toLowerCase()}`;

export const communityKeys = {
  publicDiscussions: ["community", "public"] as const,
  viewerDiscussions: ["community", "viewer"] as const,
  moderationQueues: ["community", "admin", "queue"] as const,
  moderationDetails: ["community", "admin", "detail"] as const,
  discussion(target: DiscussionTargetInput, page: number) {
    return [
      ...this.publicDiscussions,
      discussionIdentity(target),
      page,
    ] as const;
  },
  viewer(session: string, target: DiscussionTargetInput, page: number) {
    return [
      ...this.viewerDiscussions,
      discussionIdentity(target),
      session,
      page,
    ] as const;
  },
  moderationQueueScope(session: string) {
    return [...this.moderationQueues, session] as const;
  },
  moderationDetailScope(session: string) {
    return [...this.moderationDetails, session] as const;
  },
  queue(session: string, kind: string, filter: string, page: number) {
    return [...this.moderationQueueScope(session), kind, filter, page] as const;
  },
  detail(session: string, kind: string, recordId: string, page: number) {
    return [
      ...this.moderationDetailScope(session),
      kind,
      recordId,
      page,
    ] as const;
  },
};

const filterIdentities = new WeakMap<QueryClient, Map<string, string>>();

export function moderationFilterIdentity(
  client: QueryClient,
  filter: object,
): string {
  let identities = filterIdentities.get(client);
  if (identities === undefined) {
    identities = new Map();
    filterIdentities.set(client, identities);
  }
  const key = hashKey([filter]);
  const existing = identities.get(key);
  if (existing !== undefined) return existing;
  const id = crypto.randomUUID();
  identities.set(key, id);
  if (identities.size > 200) {
    const oldest = identities.keys().next();
    if (!oldest.done) identities.delete(oldest.value);
  }
  return id;
}

export const clearModerationFilterIdentities = (client: QueryClient): void => {
  filterIdentities.delete(client);
};
