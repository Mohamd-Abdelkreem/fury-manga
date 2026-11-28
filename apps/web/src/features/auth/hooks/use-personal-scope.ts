"use client";

import { useMemo } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";

import {
  AUTH_SESSION_QUERY_KEY,
  authSessionIsCurrent,
  useSession,
} from "./auth.hooks";
import {
  getAuthGeneration,
  useAuthGeneration,
} from "./auth.session-generation";

import type { AuthUserData } from "@fury/contracts";

export type PersonalScope = Readonly<{ actorId: string; revision: number }>;

export const usePersonalScope = (): PersonalScope | null => {
  const client = useQueryClient();
  const session = useSession();
  const generation = useAuthGeneration();
  const user = session.data?.user;
  const actorId =
    user?.id &&
    user.status === "ACTIVE" &&
    user.emailVerifiedAt &&
    authSessionIsCurrent(client)
      ? user.id
      : null;
  const revision = generation.revision;
  return useMemo(
    () => (actorId === null ? null : { actorId, revision }),
    [actorId, revision],
  );
};

export const personalScopeKey = (scope: PersonalScope | null): string =>
  scope === null ? "anonymous" : `${scope.actorId}:${String(scope.revision)}`;

export const personalScopeIsCurrent = (
  client: QueryClient,
  scope: PersonalScope,
): boolean => {
  const actor = client.getQueryData<AuthUserData | null>(
    AUTH_SESSION_QUERY_KEY,
  )?.user;
  return (
    actor?.id === scope.actorId &&
    actor.status === "ACTIVE" &&
    Boolean(actor.emailVerifiedAt) &&
    authSessionIsCurrent(client) &&
    getAuthGeneration().revision === scope.revision
  );
};
