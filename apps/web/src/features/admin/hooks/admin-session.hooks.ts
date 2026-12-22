"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  authSessionIsCurrent,
  useSession,
} from "@/features/auth/hooks/auth.hooks";
import {
  getAuthGeneration,
  useAuthGeneration,
} from "@/features/auth/hooks/auth.session-generation";
import {
  ContractRequestError,
  hasUncertainOutcome,
} from "@/services/api/contract-request";

export function useAdminSession() {
  const client = useQueryClient();
  const session = useSession();
  const generation = useAuthGeneration();
  const user = session.data?.user;
  const actor =
    authSessionIsCurrent(client) &&
    !session.isError &&
    user?.role === "ADMIN" &&
    user.status === "ACTIVE" &&
    user.emailVerifiedAt !== null
      ? user
      : null;
  return {
    actor,
    scope: actor === null ? null : `${actor.id}:${generation.id}`,
    revision: generation.revision,
  };
}

export function useAdminCacheBoundary() {
  const { scope } = useAdminSession();
  const client = useQueryClient();
  useEffect(() => {
    if (scope === null) return;
    return () => {
      client.removeQueries({ queryKey: ["admin-live", scope] });
    };
  }, [client, scope]);
  return scope;
}

export function useAdminSearchIdentity(search: string | undefined) {
  const id = useId();
  const [previous, setPrevious] = useState({ search, sequence: 0 });
  if (previous.search !== search)
    setPrevious({ search, sequence: previous.sequence + 1 });
  return search === undefined || search.length === 0
    ? null
    : [id, previous.sequence];
}

export function useAdminQuery<Data>(
  key: readonly unknown[],
  read: (signal: AbortSignal) => Promise<Data>,
  enabled = true,
  options: { retry?: false; gcTime?: number } = {},
) {
  const { scope, revision } = useAdminSession();
  return useQuery({
    queryKey: ["admin-live", scope, ...key],
    enabled: scope !== null && enabled,
    retry: (count, error) => count < 2 && hasUncertainOutcome(error),
    ...options,
    queryFn: async ({ signal }) => {
      if (getAuthGeneration().revision !== revision)
        throw new ContractRequestError("ACCESS_FENCED", 403);
      const data = await read(signal);
      if (getAuthGeneration().revision !== revision)
        throw new ContractRequestError("ACCESS_FENCED", 403);
      return data;
    },
  });
}

export function useAdminCommand<Data>() {
  const { scope, revision } = useAdminSession();
  const client = useQueryClient();
  const inFlight = useRef<(() => Promise<void>) | null>(null);
  const mutation = useMutation({
    mutationFn: async () => {
      const action = inFlight.current;
      if (
        action === null ||
        scope === null ||
        getAuthGeneration().revision !== revision
      )
        throw new ContractRequestError("ACCESS_FENCED", 403);
      return action();
    },
    retry: false,
    gcTime: 0,
  });

  async function run(
    action: () => Promise<Data>,
    refresh: readonly string[] = [],
  ) {
    if (inFlight.current !== null)
      throw new ContractRequestError("COMMAND_PENDING", 409);
    const settled: { result?: Data } = {};
    inFlight.current = async () => {
      settled.result = await action();
    };
    try {
      await mutation.mutateAsync();
      if (getAuthGeneration().revision !== revision)
        throw new ContractRequestError("ACCESS_FENCED", 403);
      for (const resource of refresh)
        void client.invalidateQueries({
          queryKey: ["admin-live", scope, resource],
        });
      if (!("result" in settled))
        throw new ContractRequestError("INVALID_RESPONSE", 0);
      return settled.result;
    } catch (error) {
      if (error instanceof ContractRequestError && error.status === 409) {
        await Promise.all(
          refresh.map((resource) =>
            client.invalidateQueries({
              queryKey: ["admin-live", scope, resource],
            }),
          ),
        );
      }
      throw error;
    } finally {
      inFlight.current = null;
      mutation.reset();
    }
  }
  return { run, pending: mutation.isPending };
}
