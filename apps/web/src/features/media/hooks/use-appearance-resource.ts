"use client";

import { useCallback, useSyncExternalStore } from "react";

import {
  getAuthGeneration,
  subscribeToAuthGeneration,
  useAuthGeneration,
} from "@/features/auth/hooks/auth.session-generation";
import {
  personalScopeKey,
  usePersonalScope,
} from "@/features/auth/hooks/use-personal-scope";

import { mediaApi, SafeMediaError } from "../api/media.api";

type AppearanceRead = Readonly<{
  path: string;
  authenticated: boolean;
  revision: number;
}>;

type Snapshot = Readonly<{ url: string | null; settled: boolean }>;

type Resource = {
  cancel: () => void;
  listeners: Set<() => void>;
  snapshot: Snapshot;
};

const resources = new Map<string, Resource>();
const busyRetryDelaysMs = [250, 500, 1_000, 2_000] as const;
const busyRetryStaggerMs = 120;
const empty = { url: null, settled: true } as const;
const pending = { url: null, settled: false } as const;
const emptySnapshot = () => empty;

function createResource({ path, authenticated, revision }: AppearanceRead) {
  const controller = new AbortController();
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  const resource: Resource = {
    cancel,
    listeners: new Set(),
    snapshot: pending,
  };
  const unsubscribeGeneration = subscribeToAuthGeneration(() => {
    if (getAuthGeneration().revision !== revision) cancel();
  });

  function publish(snapshot: Snapshot) {
    resource.snapshot = snapshot;
    for (const listener of resource.listeners) listener();
  }

  function cancel() {
    if (controller.signal.aborted) return;
    clearTimeout(retryTimer);
    controller.abort();
    unsubscribeGeneration();
    if (resource.snapshot.url !== null)
      URL.revokeObjectURL(resource.snapshot.url);
    publish(empty);
  }

  const isCurrent = () =>
    !controller.signal.aborted && getAuthGeneration().revision === revision;

  async function read(retryIndex: number) {
    if (!isCurrent()) return;
    let snapshot: Snapshot = empty;
    try {
      const blob = await mediaApi.readAppearance(
        path,
        authenticated,
        controller.signal,
      );
      if (!isCurrent()) return;
      snapshot = { url: URL.createObjectURL(blob), settled: true };
    } catch (error) {
      if (!isCurrent()) return;
      const delay = busyRetryDelaysMs[retryIndex];
      if (
        delay !== undefined &&
        error instanceof SafeMediaError &&
        error.statusCode === 503 &&
        error.code === "MEDIA_PROCESSING_BUSY"
      ) {
        const stagger = Math.floor(Math.random() * busyRetryStaggerMs);
        retryTimer = setTimeout(() => {
          retryTimer = undefined;
          void read(retryIndex + 1);
        }, delay + stagger);
        return;
      }
    }
    publish(snapshot);
  }

  void read(0);
  return resource;
}

function subscribeToResource(
  key: string,
  request: AppearanceRead,
  notify: () => void,
) {
  let resource = resources.get(key);
  if (resource === undefined) {
    resource = createResource(request);
    resources.set(key, resource);
  }
  resource.listeners.add(notify);
  return () => {
    resource.listeners.delete(notify);
    if (resource.listeners.size !== 0) return;
    resource.cancel();
    resources.delete(key);
  };
}

export const useAppearanceResourceState = (
  path: string | null,
  authenticated = true,
) => {
  const scope = usePersonalScope();
  const { revision } = useAuthGeneration();
  const key =
    path === null || (authenticated && scope === null)
      ? null
      : JSON.stringify([
          authenticated ? personalScopeKey(scope) : revision,
          authenticated,
          path,
        ]);
  const subscribe = useCallback(
    (notify: () => void) =>
      key === null || path === null
        ? () => undefined
        : subscribeToResource(key, { path, authenticated, revision }, notify),
    [authenticated, key, path, revision],
  );
  const snapshot = () =>
    key === null ? empty : (resources.get(key)?.snapshot ?? pending);
  return useSyncExternalStore(subscribe, snapshot, emptySnapshot);
};

export const useAppearanceResource = (
  path: string | null,
  authenticated = true,
) => useAppearanceResourceState(path, authenticated).url;
