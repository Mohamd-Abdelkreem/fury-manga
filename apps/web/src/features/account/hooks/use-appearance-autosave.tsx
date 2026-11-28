"use client";

import { useQueryClient } from "@tanstack/react-query";
import type { GiftType } from "@fury/contracts";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { subscribeToAuthGeneration } from "@/features/auth/hooks/auth.session-generation";
import {
  personalScopeIsCurrent,
  personalScopeKey,
  usePersonalScope,
  type PersonalScope,
} from "@/features/auth/hooks/use-personal-scope";
import { ContractRequestError } from "@/services/api/contract-request";

import { appearanceApi } from "../api/appearance.api";
import { SelectionIntents, type Choice } from "../model/selection-intent";
import {
  appearanceKey,
  ownedAppearanceKey,
  useAccountAppearance,
} from "./appearance.hooks";

const fields = {
  avatar_frame: "avatarFrame",
  comment_decoration: "commentDecoration",
} as const;

type AccountAppearance = Awaited<ReturnType<typeof appearanceApi.read>>;

function useSelectionWriter() {
  const client = useQueryClient();
  const work = useRef<{
    owner: string;
    intent: SelectionIntents;
    controller: AbortController;
  } | null>(null);
  const [pending, setPending] = useState<
    Partial<Record<GiftType, { owner: string; choice: Choice }>>
  >({});
  const [errors, setErrors] = useState<
    Partial<Record<GiftType, { owner: string; message: string }>>
  >({});

  useEffect(() => {
    const cleanup = () => {
      work.current?.controller.abort();
      work.current?.intent.clear();
      work.current = null;
    };
    const unsubscribe = subscribeToAuthGeneration(cleanup);
    return () => {
      unsubscribe();
      cleanup();
    };
  }, []);

  const choose = async (
    scope: PersonalScope,
    kind: GiftType,
    designId: string | null,
  ) => {
    if (!personalScopeIsCurrent(client, scope)) return;
    const key = appearanceKey(scope);
    if (!client.getQueryData<AccountAppearance>(key)) return;
    const field = fields[kind];
    const owner = personalScopeKey(scope);
    if (work.current?.owner !== owner) {
      work.current?.controller.abort();
      work.current = {
        owner,
        intent: new SelectionIntents(),
        controller: new AbortController(),
      };
    }
    const operation = work.current;
    const current = () =>
      work.current === operation &&
      !operation.controller.signal.aborted &&
      personalScopeIsCurrent(client, scope);
    setErrors((previous) => ({ ...previous, [kind]: undefined }));
    setPending((previous) => ({
      ...previous,
      [kind]: { owner, choice: { designId } },
    }));
    if (!operation.intent.enqueue(kind, { designId })) return;

    let requested: Choice | null = { designId };
    let retriedConflict = false;
    while (requested !== null && current()) {
      try {
        await client.cancelQueries({ queryKey: key, exact: true });
        if (!current()) return;
        const base = client.getQueryData<AccountAppearance>(key);
        if (!base) throw new Error("Account appearance is not available");
        const expected = base.selections[field];
        if (expected.designId !== requested.designId) {
          const saved = await appearanceApi.setSelection(
            kind,
            {
              designId: requested.designId,
              expectedVersion: expected.version,
            },
            operation.controller.signal,
          );
          if (!current()) return;
          client.setQueryData<AccountAppearance>(
            key,
            (prior) =>
              prior && {
                ...prior,
                selections: {
                  ...prior.selections,
                  [field]: { designId: saved.designId, version: saved.version },
                },
              },
          );
        }
      } catch (error) {
        if (!current()) return;
        let matched = false;
        let recoveredVersion = false;
        try {
          const recovered = await appearanceApi.read(
            operation.controller.signal,
          );
          if (!current()) return;
          const confirmed = recovered.selections[field];
          client.setQueryData<AccountAppearance>(
            key,
            (prior) =>
              prior && {
                ...prior,
                selections: { ...prior.selections, [field]: confirmed },
              },
          );
          matched = confirmed.designId === requested.designId;
          recoveredVersion = true;
        } catch {
          if (!current()) return;
        }
        if (
          !matched &&
          recoveredVersion &&
          !retriedConflict &&
          operation.intent.isLatest(kind) &&
          error instanceof ContractRequestError &&
          error.code === "VERSION_CONFLICT"
        ) {
          retriedConflict = true;
          continue;
        }
        if (!matched) {
          const message =
            error instanceof ContractRequestError &&
            error.code === "GIFT_INELIGIBLE"
              ? "لم يعد هذا التصميم متاحًا. اختر تصميمًا آخر أو المظهر الافتراضي."
              : "تعذّر حفظ الاختيار. اختر التصميم مرة أخرى للمحاولة.";
          setErrors((prior) => ({ ...prior, [kind]: { owner, message } }));
        }
      }
      requested = operation.intent.advance(kind);
      retriedConflict = false;
      if (requested !== null && current())
        setErrors((prior) => ({ ...prior, [kind]: undefined }));
    }
    if (!current()) return;
    setPending((previous) => ({ ...previous, [kind]: undefined }));
    if (operation.intent.idle) {
      work.current = null;
      await Promise.all([
        client.invalidateQueries({ queryKey: key, exact: true }),
        client.invalidateQueries({ queryKey: ownedAppearanceKey(scope) }),
      ]);
    }
  };

  return { choose, pending, errors };
}

const SelectionWriter = createContext<ReturnType<
  typeof useSelectionWriter
> | null>(null);

export function AppearanceAutosaveProvider({
  children,
}: Readonly<{ children: ReactNode }>) {
  const writer = useSelectionWriter();
  return (
    <SelectionWriter.Provider value={writer}>
      {children}
    </SelectionWriter.Provider>
  );
}

export function useAppearanceAutosave() {
  const writer = useContext(SelectionWriter);
  if (!writer) throw new Error("Missing appearance autosave provider");
  const appearance = useAccountAppearance();
  const scope = usePersonalScope();
  const owner = personalScopeKey(scope);
  return {
    appearance,
    choose: (kind: GiftType, designId: string | null) =>
      scope ? writer.choose(scope, kind, designId) : Promise.resolve(),
    selected: (kind: GiftType) => {
      const pending = writer.pending[kind];
      return pending?.owner === owner
        ? pending.choice.designId
        : (appearance.data?.selections[fields[kind]].designId ?? null);
    },
    error: (kind: GiftType) => {
      const failure = writer.errors[kind];
      return failure?.owner === owner ? failure.message : null;
    },
  };
}
