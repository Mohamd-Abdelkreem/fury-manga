"use client";

import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import {
  hashKey,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import type {
  ReaderDescriptor,
  ReaderProgress,
  ReaderSaveBody,
  ReaderSaveData,
} from "@fury/contracts";
import { librarySessionScope } from "@/features/library/hooks/library.access";
import { beginReaderProgressExit } from "./reader-progress-exit";
import { readerSaveFailure } from "../model/reader.errors";
import { readerApi, SafeReaderError } from "../api/reader.api";
import {
  readerKeys,
  readerDescriptorScope,
  readerProgressScope,
} from "../model/reader.keys";
import {
  readerAccessSnapshot,
  readerSessionScopeFor,
  subscribeReaderAccess,
  issueReaderRead,
  observeReaderDenial,
  readerDenialKind,
  acceptReaderResourceRead,
} from "../model/reader-access";
import {
  movementKey,
  sameAcknowledgedPosition,
  readerSaveCommand,
  type ReaderMovement,
  type ReaderDisplayCause,
  type ReaderSavePhase,
  type ReaderProgressState,
} from "../model/reader-progress";
import {
  useReaderSession,
  currentReaderIdentity,
  reconcileReaderProgress,
  reconcileReaderDescriptor,
} from "./reader.hooks";

export type { ReaderMovement } from "../model/reader-progress";
export const SAVE_TRAILING_MS = 750;
export const SAVE_MAX_WAIT_MS = 5_000;
const SAVE_ACK_TIMEOUT_MS = 30_000;
export type {
  ReaderSavePhase,
  ReaderProgressState,
} from "../model/reader-progress";
export type ReaderProgressOptions = Readonly<{
  workSlug: string;
  chapterNumber: number;
  contentToken: string | null;
  acknowledged: ReaderProgress | null;
}>;
type SaveTarget = Readonly<{
  session: string;
  workSlug: string;
  chapterNumber: number;
  token: string | null;
  chapterId: string | null;
}>;

const createSaveOwner = (client: QueryClient, target: SaveTarget) => {
  let snapshot: ReaderProgressState = { phase: "idle", outcome: null };
  let acknowledged: ReaderProgress | null = null;
  let queued: Readonly<{ movement: ReaderMovement; commandId: string }> | null =
    null;
  let receipt: ReaderSaveBody | null = null;
  let pending = false;
  let reconciling = false;
  let reconciliationRequired = false;
  let needsDescriptor = false;
  let requiresDeliberate = false;
  let consumers = 0;
  let admitted = false;
  let pendingController: AbortController | null = null;
  let endExit: (() => void) | null = null;
  let retryAfter = 0;
  let trailing: ReturnType<typeof setTimeout> | undefined;
  let deadline: ReturnType<typeof setTimeout> | undefined;
  const listeners = new Set<() => void>();
  const progressKey = readerKeys.progress(
    target.session,
    target.workSlug,
    target.chapterNumber,
  );
  const descriptorKey = readerKeys.descriptor(
    target.session,
    target.workSlug,
    target.chapterNumber,
  );
  const publish = (
    phase: ReaderSavePhase,
    outcome = snapshot.outcome,
    issue?: ReaderProgressState["issue"],
    checked = false,
  ) => {
    snapshot = {
      phase,
      outcome,
      ...(issue === undefined ? {} : { issue }),
      ...(checked ? { checked: true } : {}),
    };
    for (const listener of listeners) listener();
  };
  const clearTimers = () => {
    clearTimeout(trailing);
    clearTimeout(deadline);
    trailing = undefined;
    deadline = undefined;
  };
  const authorityCurrent = () => {
    const identity = currentReaderIdentity(client);
    const session = readerSessionScopeFor(client, identity);
    const descriptor = client.getQueryData<ReaderDescriptor>(descriptorKey);
    return (
      identity !== null &&
      session === target.session &&
      target.chapterId !== null &&
      ((descriptor?.chapterId === target.chapterId &&
        descriptor.contentToken === target.token &&
        descriptor.workSlug === target.workSlug &&
        descriptor.chapterNumber === target.chapterNumber) ||
        (descriptor === undefined && consumers === 0 && endExit !== null)) &&
      !readerAccessSnapshot(
        client,
        readerDescriptorScope(target.workSlug, target.chapterNumber),
        session,
      ).denied
    );
  };
  const canReadProgress = () => consumers > 0 && authorityCurrent();
  const writeAuthorityCurrent = () =>
    admitted &&
    authorityCurrent() &&
    !readerAccessSnapshot(
      client,
      readerProgressScope(target.workSlug, target.chapterNumber),
      target.session,
    ).denied;
  const active = () => consumers > 0 && writeAuthorityCurrent();
  const canWrite = () =>
    (consumers > 0 || endExit !== null) && writeAuthorityCurrent();
  const finishExit = () => {
    endExit?.();
    endExit = null;
  };
  const admit = (progress: ReaderProgress) => {
    if (progress.state === "saved" && progress.chapterId !== target.chapterId) {
      throw new SafeReaderError("INVALID_RESPONSE", 0);
    }
    admitted = true;
    acknowledged = progress;
    if (consumers > 0 || client.getQueryState(progressKey) !== undefined)
      client.setQueryData(progressKey, progress);
  };
  const invalidateConsumers = () => {
    const libraryScope = librarySessionScope(client);
    void client.invalidateQueries({
      queryKey: readerKeys.resume(target.session, target.workSlug),
    });
    void client.invalidateQueries({
      predicate: (query) =>
        query.queryKey[0] === "library" && query.queryKey[2] === libraryScope,
    });
  };
  const resolveKnownReceipt = () => {
    if (
      pending ||
      receipt === null ||
      !active() ||
      acknowledged?.state !== "saved"
    )
      return;
    if (acknowledged.lastCommandId === receipt.commandId) {
      receipt = null;
      requiresDeliberate = true;
      publish("idle", "replayed");
      invalidateConsumers();
    } else if (acknowledged.version > receipt.expectedVersion) {
      receipt = null;
      queued = null;
      clearTimers();
      requiresDeliberate = true;
      reconciliationRequired = false;
      publish("conflict");
    }
  };
  const reconcile = async () => {
    if (!canReadProgress() || pending || reconciling) return;
    reconciling = true;
    queued = null;
    clearTimers();
    requiresDeliberate = true;
    if (snapshot.phase === "coalescing") publish("idle");
    try {
      if (needsDescriptor) await reconcileReaderDescriptor(client, target);
      const progress = await reconcileReaderProgress(client, target);
      if (!canReadProgress()) return;
      admit(progress);
      reconciliationRequired = false;
      needsDescriptor = false;
      if (
        receipt !== null &&
        progress.state === "saved" &&
        progress.lastCommandId === receipt.commandId
      ) {
        receipt = null;
        requiresDeliberate = true;
        publish("idle", "replayed");
        invalidateConsumers();
      } else if (receipt === null) {
        publish(snapshot.phase);
      } else if (
        progress.state === "saved" &&
        progress.version > receipt.expectedVersion
      ) {
        receipt = null;
        publish("conflict");
      } else {
        publish("uncertain", snapshot.outcome, snapshot.issue, true);
      }
    } catch (error: unknown) {
      if (!(error instanceof SafeReaderError)) throw error;
      // A failed read cannot resolve the possibly accepted command.
    } finally {
      reconciling = false;
    }
  };
  const rejectSave = (error: unknown) => {
    if (!canWrite()) return;
    queued = null;
    clearTimers();
    requiresDeliberate = true;
    const failure = readerSaveFailure(error);
    if (failure.kind === "conflict") {
      receipt = null;
      reconciliationRequired = true;
      needsDescriptor = failure.refreshContent;
      publish("conflict");
    } else if (failure.kind === "rate-limited") {
      retryAfter = Date.now() + failure.retryAfterSeconds * 1000;
      receipt = null;
      publish("failed", snapshot.outcome, {
        code: "RATE_LIMIT_EXCEEDED",
        retryAfterSeconds: failure.retryAfterSeconds,
      });
    } else if (failure.kind === "rejected") {
      receipt = null;
      publish("failed", snapshot.outcome, {
        code: error instanceof SafeReaderError ? error.code : "HTTP_ERROR",
        retryAfterSeconds: null,
      });
    } else {
      publish("uncertain");
    }
  };
  const requireProgressReconciliation = () => {
    receipt = null;
    queued = null;
    clearTimers();
    requiresDeliberate = true;
    reconciliationRequired = true;
    publish("conflict");
  };
  const publishSaveAcknowledgement = async (result: ReaderSaveData) => {
    if (!canWrite()) return;
    if (result.progress.chapterId !== target.chapterId) {
      throw new SafeReaderError("INVALID_RESPONSE", 0);
    }
    if (endExit === null)
      await client.cancelQueries(
        { queryKey: progressKey, exact: true },
        { silent: true },
      );
    if (!canWrite()) return;
    const cached = client.getQueryData<ReaderProgress>(progressKey);
    if (cached?.state === "saved" && cached.version > result.progress.version) {
      requireProgressReconciliation();
      return;
    }
    admit(result.progress);
    receipt = null;
    publish("idle", result.outcome);
    invalidateConsumers();
  };
  const settleSave = () => {
    pendingController = null;
    pending = false;
    resolveKnownReceipt();
    if (!canWrite() && receipt !== null) publish("uncertain");
    if (
      canWrite() &&
      receipt === null &&
      snapshot.phase === "idle" &&
      queued !== null
    ) {
      void dispatch();
      return;
    }
    finishExit();
    if (active() && snapshot.phase === "conflict") void reconcile();
  };
  const send = async (command: ReaderSaveBody) => {
    if (!canWrite() || pending || target.chapterId === null) return;
    pending = true;
    const controller = new AbortController();
    pendingController = controller;
    const fence = () => {
      if (!writeAuthorityCurrent()) controller.abort();
    };
    const unsubscribeCache = client.getQueryCache().subscribe(fence);
    const unsubscribeDescriptor = subscribeReaderAccess(
      client,
      readerDescriptorScope(target.workSlug, target.chapterNumber),
      fence,
    );
    const unsubscribeProgress = subscribeReaderAccess(
      client,
      readerProgressScope(target.workSlug, target.chapterNumber),
      fence,
    );
    const writeScope = readerProgressScope(
      target.workSlug,
      target.chapterNumber,
    );
    const ticket = issueReaderRead(client, writeScope, target.session);
    receipt = command;
    publish("saving");
    try {
      const result = await readerApi.saveProgress(
        target.workSlug,
        target.chapterNumber,
        target.chapterId,
        command,
        AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(SAVE_ACK_TIMEOUT_MS),
        ]),
      );
      const current = canWrite();
      const accepted = acceptReaderResourceRead(client, writeScope, ticket);
      if (!current || !accepted) return;
      await publishSaveAcknowledgement(result);
    } catch (error: unknown) {
      rejectSave(error);
      observeReaderDenial(
        client,
        readerDescriptorScope(target.workSlug, target.chapterNumber),
        error instanceof SafeReaderError && error.statusCode !== 403
          ? readerDenialKind(error.statusCode)
          : null,
        ticket,
      );
      observeReaderDenial(
        client,
        writeScope,
        error instanceof SafeReaderError
          ? readerDenialKind(error.statusCode)
          : null,
        ticket,
      );
    } finally {
      observeReaderDenial(client, writeScope, null, ticket);
      unsubscribeCache();
      unsubscribeDescriptor();
      unsubscribeProgress();
      settleSave();
    }
  };
  const dispatch = async () => {
    if (
      !canWrite() ||
      pending ||
      reconciling ||
      receipt !== null ||
      queued === null ||
      target.token === null ||
      acknowledged === null
    )
      return;
    const newest = queued;
    queued = null;
    clearTimers();
    if (sameAcknowledgedPosition(acknowledged, newest.movement)) {
      finishExit();
      publish("idle");
      return;
    }
    const command = readerSaveCommand({
      movement: newest.movement,
      commandId: newest.commandId,
      contentToken: target.token,
      acknowledged,
    });
    await send(command);
  };
  const flush = () => {
    if (!writeAuthorityCurrent() || (!pending && queued === null)) return;
    if (pending || receipt === null) {
      endExit ??= beginReaderProgressExit(client, target);
      void dispatch();
    }
  };
  const visibility = () => {
    if (document.visibilityState === "hidden") flush();
  };
  return {
    flush,
    getSnapshot: () => snapshot,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    mount: () => {
      consumers += 1;
      window.addEventListener("pagehide", flush);
      document.addEventListener("visibilitychange", visibility);
      const unsubscribe = client.getQueryCache().subscribe((event) => {
        const sameProgress =
          JSON.stringify(event.query.queryKey) === JSON.stringify(progressKey);
        const sameDescriptor =
          JSON.stringify(event.query.queryKey) ===
          JSON.stringify(descriptorKey);
        if (
          (sameProgress || sameDescriptor) &&
          (event.type === "removed" ||
            (event.type === "updated" && event.query.state.data === undefined))
        ) {
          admitted = false;
          queued = null;
          clearTimers();
          pendingController?.abort();
        }
      });
      return () => {
        unsubscribe();
        window.removeEventListener("pagehide", flush);
        document.removeEventListener("visibilitychange", visibility);
        // Keep an authorized write alive after navigation so its acknowledgement
        // can order a final correction. A same-commit remount keeps its debounce.
        queueMicrotask(() => {
          if (consumers === 1) flush();
          consumers -= 1;
          if (consumers !== 0) return;
          if (endExit !== null) return;
          pendingController?.abort();
          queued = null;
          clearTimers();
          if (!pending && receipt === null && snapshot.phase === "coalescing")
            publish("idle");
        });
      };
    },
    acknowledge: (progress: ReaderProgress | null) => {
      if (progress === null || !authorityCurrent()) return;
      if (progress.state === "saved" && progress.chapterId !== target.chapterId)
        return;
      admitted = true;
      if (
        acknowledged?.state === "saved" &&
        (progress.state === "none" || progress.version < acknowledged.version)
      )
        return;
      acknowledged = progress;
      resolveKnownReceipt();
      if (reconciliationRequired && !pending) void reconcile();
    },
    observe: (
      movement: ReaderMovement | null,
      cause: ReaderDisplayCause = "deliberate-movement",
    ) => {
      if (
        !active() ||
        acknowledged === null ||
        (receipt !== null && !pending) ||
        reconciling ||
        reconciliationRequired ||
        Date.now() < retryAfter
      )
        return;
      if (requiresDeliberate && cause !== "deliberate-movement") return;
      if (
        movement === null ||
        (!pending && sameAcknowledgedPosition(acknowledged, movement))
      ) {
        queued = null;
        clearTimers();
        if (!pending && snapshot.phase === "coalescing") publish("idle");
        return;
      }
      if (
        queued !== null &&
        movementKey(queued.movement) === movementKey(movement)
      )
        return;
      requiresDeliberate = false;
      queued = {
        movement,
        commandId: queued?.commandId ?? crypto.randomUUID(),
      };
      if (!pending) publish("coalescing");
      clearTimeout(trailing);
      trailing = setTimeout(() => {
        void dispatch();
      }, SAVE_TRAILING_MS);
      deadline ??= setTimeout(() => {
        void dispatch();
      }, SAVE_MAX_WAIT_MS);
    },
    retry: async () => {
      if (
        active() &&
        receipt !== null &&
        !pending &&
        !reconciling &&
        Date.now() >= retryAfter
      )
        await send(receipt);
    },
    reconcile,
  };
};

type SaveOwner = ReturnType<typeof createSaveOwner>;
const saveOwners = new WeakMap<QueryClient, Map<string, SaveOwner>>();
const saveOwner = (client: QueryClient, target: SaveTarget): SaveOwner => {
  const owners = saveOwners.get(client) ?? new Map<string, SaveOwner>();
  saveOwners.set(client, owners);
  const key = JSON.stringify(target);
  let owner = owners.get(key);
  if (owner === undefined) {
    owner = createSaveOwner(client, target);
    owners.set(key, owner);
  }
  return owner;
};

export const useReaderProgress = (options: ReaderProgressOptions) => {
  const client = useQueryClient();
  const { scope: session } = useReaderSession();
  const descriptorHash = hashKey(
    readerKeys.descriptor(session, options.workSlug, options.chapterNumber),
  );
  const subscribeDescriptor = useCallback(
    (listener: () => void) =>
      client.getQueryCache().subscribe((event) => {
        // Observer lifecycle notifications can be synchronous during another
        // component's render. Only descriptor data can change this snapshot.
        if (
          event.query.queryHash === descriptorHash &&
          (event.type === "updated" ||
            event.type === "added" ||
            event.type === "removed")
        )
          listener();
      }),
    [client, descriptorHash],
  );
  const chapterSnapshot = () => {
    const descriptor = client.getQueryData<ReaderDescriptor>(
      readerKeys.descriptor(session, options.workSlug, options.chapterNumber),
    );
    return descriptor?.workSlug === options.workSlug &&
      descriptor.chapterNumber === options.chapterNumber &&
      descriptor.contentToken === options.contentToken
      ? descriptor.chapterId
      : null;
  };
  const chapterId = useSyncExternalStore(
    subscribeDescriptor,
    chapterSnapshot,
    chapterSnapshot,
  );
  const owner = useMemo(
    () =>
      saveOwner(client, {
        session,
        workSlug: options.workSlug,
        chapterNumber: options.chapterNumber,
        token: options.contentToken,
        chapterId,
      }),
    [
      client,
      session,
      options.workSlug,
      options.chapterNumber,
      options.contentToken,
      chapterId,
    ],
  );
  useEffect(() => owner.mount(), [owner]);
  useEffect(() => {
    owner.acknowledge(options.acknowledged);
  }, [owner, options.acknowledged]);
  const state = useSyncExternalStore(
    owner.subscribe,
    owner.getSnapshot,
    owner.getSnapshot,
  );
  return {
    state,
    observe: owner.observe,
    flush: owner.flush,
    retry: owner.retry,
    reconcile: owner.reconcile,
  };
};
