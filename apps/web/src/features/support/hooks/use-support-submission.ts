"use client";

import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/features/auth/hooks/auth.hooks";
import {
  getAuthGeneration,
  useAuthGeneration,
} from "@/features/auth/hooks/auth.session-generation";
import { refreshAdminOverview } from "@/features/admin/hooks/admin-overview.hooks";
import {
  ContractRequestError,
  hasUncertainOutcome,
} from "@/services/api/contract-request";

export function useSupportSubmission<Fields extends object>(
  send: (input: Fields & { attemptId: string }) => Promise<{ accepted: true }>,
) {
  const client = useQueryClient();
  const session = useSession();
  const generation = useAuthGeneration();
  const intent = useRef<(Fields & { attemptId: string }) | null>(null);
  const sending = useRef(false);
  const [outcome, setOutcome] = useState<{
    state: "accepted" | "uncertain" | "rejected";
    revision: number;
  }>();
  const [owner, setOwner] = useState(generation.revision);
  if (owner !== generation.revision) {
    setOwner(generation.revision);
    setOutcome(undefined);
  }

  const mutation = useMutation({
    mutationFn: async () => {
      const input = intent.current;
      if (input === null)
        throw new ContractRequestError("REQUEST_MISSING", 400);
      return send(input);
    },
    retry: false,
    gcTime: 0,
  });
  const state =
    outcome?.revision === generation.revision ? outcome.state : undefined;

  async function submit(fields: Fields) {
    if (
      sending.current ||
      session.isPending ||
      session.isError ||
      getAuthGeneration().revision !== generation.revision
    )
      return;
    if (state !== "uncertain" || intent.current === null)
      intent.current = { ...fields, attemptId: crypto.randomUUID() };
    sending.current = true;
    try {
      await mutation.mutateAsync();
      if (getAuthGeneration().revision !== generation.revision) return;
      setOutcome({ state: "accepted", revision: generation.revision });
      refreshAdminOverview(client);
    } catch (error) {
      if (getAuthGeneration().revision === generation.revision)
        setOutcome({
          state:
            state === "uncertain" || hasUncertainOutcome(error)
              ? "uncertain"
              : "rejected",
          revision: generation.revision,
        });
    } finally {
      sending.current = false;
      mutation.reset();
    }
  }

  return {
    submit,
    pending: session.isPending || mutation.isPending,
    accepted: state === "accepted",
    uncertain: state === "uncertain",
    failure: session.isError || state === "rejected",
    reset: () => {
      setOutcome(undefined);
    },
  };
}
