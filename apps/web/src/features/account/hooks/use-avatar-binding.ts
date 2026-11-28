"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  personalScopeIsCurrent,
  personalScopeKey,
  usePersonalScope,
} from "@/features/auth/hooks/use-personal-scope";
import { subscribeToAuthGeneration } from "@/features/auth/hooks/auth.session-generation";
import {
  ContractRequestError,
  hasUncertainOutcome,
} from "@/services/api/contract-request";

import { appearanceApi } from "../api/appearance.api";
import { appearanceKey, useAccountAppearance } from "./appearance.hooks";

type BindingFeedback = Readonly<{
  owner: string;
  phase: "saving" | "confirmed" | "error";
  target: string | null;
  message?: string;
}>;

export const useAvatarBinding = () => {
  const client = useQueryClient();
  const scope = usePersonalScope();
  const owner = personalScopeKey(scope);
  const { data } = useAccountAppearance();
  const [feedback, setFeedback] = useState<BindingFeedback | null>(null);
  const active = useRef<AbortController | null>(null);

  useEffect(() => {
    const abort = () => active.current?.abort();
    const unsubscribe = subscribeToAuthGeneration(abort);
    return () => {
      abort();
      active.current = null;
      unsubscribe();
    };
  }, [owner]);

  const save = useCallback(
    async (target: string | null, readBackFirst = false) => {
      if (!scope || active.current || !personalScopeIsCurrent(client, scope))
        return;
      const controller = new AbortController();
      active.current = controller;
      const key = appearanceKey(scope);
      const current = () =>
        !controller.signal.aborted && personalScopeIsCurrent(client, scope);

      setFeedback({ owner, target, phase: "saving" });
      try {
        await client.cancelQueries({ queryKey: key, exact: true });
        if (!current()) return;
        const cached = readBackFirst
          ? undefined
          : client.getQueryData<NonNullable<typeof data>>(key);
        const base = cached ?? (await appearanceApi.read(controller.signal));
        if (!current()) return;
        if (!cached)
          client.setQueryData<NonNullable<typeof data>>(key, (prior) => ({
            ...(prior ?? base),
            avatar: base.avatar,
            avatarRendition: base.avatarRendition,
          }));
        if (base.avatar.assetId !== target) {
          try {
            const confirmed = await appearanceApi.setAvatar(
              {
                assetId: target,
                expectedVersion: base.avatar.version,
              },
              controller.signal,
            );
            if (!current()) return;
            client.setQueryData<NonNullable<typeof data>>(key, (prior) => ({
              ...(prior ?? base),
              avatar: confirmed,
              avatarRendition: null,
            }));
          } catch (error) {
            if (!current()) return;
            if (
              !hasUncertainOutcome(error) &&
              !(
                error instanceof ContractRequestError &&
                error.code === "VERSION_CONFLICT"
              )
            )
              throw error;
            const confirmed = await appearanceApi.read(controller.signal);
            if (!current()) return;
            client.setQueryData<NonNullable<typeof data>>(key, (prior) => ({
              ...(prior ?? confirmed),
              avatar: confirmed.avatar,
              avatarRendition: confirmed.avatarRendition,
            }));
            if (confirmed.avatar.assetId !== target) throw error;
          }
        }
        if (current()) {
          setFeedback({ owner, target, phase: "confirmed" });
          await client.invalidateQueries({ queryKey: key, exact: true });
        }
      } catch {
        if (current())
          setFeedback({
            owner,
            target,
            phase: "error",
            message:
              "تعذّر تأكيد حفظ صورة الحساب. تحقّق من الحالة ثم حاول مجددًا.",
          });
      } finally {
        if (active.current === controller) active.current = null;
      }
    },
    [client, owner, scope],
  );

  return {
    data,
    save,
    resetFeedback: () => {
      setFeedback(null);
    },
    feedback: feedback?.owner === owner ? feedback : null,
    owner,
  };
};
