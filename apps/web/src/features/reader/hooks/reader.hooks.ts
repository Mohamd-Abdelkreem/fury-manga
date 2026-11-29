import {
  useQuery,
  useQueryClient,
  type QueryClient,
  type UseQueryResult,
} from "@tanstack/react-query";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useMemo,
  useSyncExternalStore,
} from "react";

import {
  AUTH_SESSION_QUERY_KEY,
  useSession,
} from "@/features/auth/hooks/auth.hooks";
import { usePublicCatalogChapters } from "@/features/public-catalog/hooks/public-catalog.hooks";
import { resolvePostLoginPath } from "@/features/auth/utils/safe-return-path";

import type {
  AuthUserData,
  ReaderDescriptor,
  ReaderProgress,
  ReaderResume,
} from "@fury/contracts";

import { readerProgressExits } from "./reader-progress-exit";
import { readerApi, SafeReaderError } from "../api/reader.api";
import {
  acceptReaderRead,
  issueReaderRead,
  observeReaderDenial,
  readerAccessSnapshot,
  readerDenialKind,
  readerServerAccessSnapshot,
  readerSessionScopeFor,
  recoverReaderScope,
  subscribeReaderAccess,
  type ReaderAccessSnapshot,
  type ReaderDenialKind,
} from "../model/reader-access";
import {
  readerChapterPath,
  readerDescriptorScope,
  readerKeys,
  readerProgressScope,
  readerResumeScope,
  type ReaderScope,
  type ReaderSessionScope,
} from "../model/reader.keys";

/**
 * The identity the client currently holds. The central auth session owns it, so the
 * reader reads the real session instead of keeping a second auth store.
 */
export const currentReaderIdentity = (client: QueryClient): string | null => {
  const user = client.getQueryData<AuthUserData | null>(
    AUTH_SESSION_QUERY_KEY,
  )?.user;
  return user?.status === "ACTIVE" && user.emailVerifiedAt !== null
    ? user.id
    : null;
};

/**
 * The private scope of the session the client currently holds.
 */
export const readerLiveSessionScope = (
  client: QueryClient,
): ReaderSessionScope =>
  readerSessionScopeFor(client, currentReaderIdentity(client));

/**
 * The session the protected reads belong to.
 *
 * The central auth session is read so the client loads it and keeps it current, and
 * the identity of that same session names the private scope of the reader. A sign-in
 * of another account, a sign-out and a new sign-in each start a new private scope,
 * so the data of a former actor is never served to the current one.
 */
export const useReaderSession = (): Readonly<{
  enabled: boolean;
  scope: ReaderSessionScope;
}> => {
  const queryClient = useQueryClient();
  // The central auth session is read so the client keeps it loaded and current.
  useSession();
  const identity = currentReaderIdentity(queryClient);
  return {
    enabled: identity !== null,
    scope: readerLiveSessionScope(queryClient),
  };
};

/**
 * The reason a refused read carries. A refusal that is not a denial of the access
 * keeps its own meaning, so a recoverable failure never closes a scope.
 */
const readerDenialKindOf = (error: unknown): ReaderDenialKind | null =>
  error instanceof SafeReaderError ? readerDenialKind(error.statusCode) : null;

/**
 * One protected read, fenced by the session it belongs to.
 *
 * The ticket is issued before the request leaves, and the reply is accepted only
 * while it still belongs to the current session and is the newest reply of that
 * scope, so a reply of an earlier session can never overwrite the current state.
 *
 * A confirmed denial stays until a newer matching authoritative read recovers it,
 * and a recoverable failure leaves the known content of that scope in place.
 */
const runProtectedRead = async <TData>(
  client: QueryClient,
  scope: ReaderScope,
  sessionScope: ReaderSessionScope,
  read: () => Promise<TData>,
): Promise<TData> => {
  if (readerLiveSessionScope(client) !== sessionScope)
    throw new SafeReaderError("ACCESS_FENCED", 0);
  const ticket = issueReaderRead(client, scope, sessionScope);
  let value: TData;
  try {
    value = await read();
  } catch (error: unknown) {
    const denial = readerDenialKindOf(error);
    observeReaderDenial(client, scope, denial, ticket);
    if (scope.kind === "progress")
      observeReaderDenial(
        client,
        readerDescriptorScope(scope.workSlug, scope.chapterNumber),
        denial,
        ticket,
      );
    throw error;
  }
  readerLiveSessionScope(client);
  if (!acceptReaderRead(client, scope, ticket)) {
    throw new SafeReaderError("ACCESS_FENCED", 0);
  }
  recoverReaderScope(client, scope, ticket);
  return value;
};

type ProtectedReadRequest<TData> = Readonly<{
  scope: ReaderScope;
  sessionScope: ReaderSessionScope;
  queryKey: readonly unknown[];
  queryFn: (signal: AbortSignal) => Promise<TData>;
  enabled: boolean;
}>;

const useReaderRead = <TData>(
  request: ProtectedReadRequest<TData>,
): UseQueryResult<TData> => {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: request.queryKey,
    queryFn: ({ signal }) =>
      runProtectedRead(queryClient, request.scope, request.sessionScope, () =>
        request.queryFn(signal),
      ),
    enabled: request.enabled,
    retry: false,
    staleTime: 0,
    gcTime: 0,
  });
};

/**
 * The access state of one reader scope. The subscription keeps the consumer in step
 * with a denial that arrives after its read and with the recovery of a newer read
 * of the same scope.
 */
export const useReaderAccess = (scope: ReaderScope): ReaderAccessSnapshot => {
  const queryClient = useQueryClient();
  // The session is observed here as well, so a change of the account moves this
  // consumer to the scope of the new account instead of the scope of the old one.
  const { scope: sessionScope } = useReaderSession();
  return useSyncExternalStore(
    (listener) => subscribeReaderAccess(queryClient, scope, listener),
    () => readerAccessSnapshot(queryClient, scope, sessionScope),
    () => readerServerAccessSnapshot,
  );
};

/**
 * The protected descriptor of one Chapter. It carries the content of that Chapter
 * and the current content token, and it is read only for an authenticated account.
 */
export const useReaderDescriptor = (
  workSlug: string,
  chapterNumber: number,
): UseQueryResult<ReaderDescriptor> => {
  const { enabled, scope: sessionScope } = useReaderSession();
  return useReaderRead<ReaderDescriptor>({
    scope: readerDescriptorScope(workSlug, chapterNumber),
    sessionScope,
    queryKey: readerKeys.descriptor(sessionScope, workSlug, chapterNumber),
    queryFn: (signal) =>
      readerApi.getDescriptor(workSlug, chapterNumber, signal),
    enabled,
  });
};

const readProgressForTarget = async (
  client: QueryClient,
  target: Readonly<{
    session: string;
    workSlug: string;
    chapterNumber: number;
  }>,
  signal?: AbortSignal,
): Promise<ReaderProgress> => {
  const exits = readerProgressExits(
    client,
    target.session,
    target.workSlug,
    target.chapterNumber,
  );
  if (exits.length > 0) await Promise.all(exits);
  const progress = await readerApi.getProgress(
    target.workSlug,
    target.chapterNumber,
    signal,
  );
  const descriptorQuery = client.getQueryCache().find<ReaderDescriptor>({
    queryKey: readerKeys.descriptor(
      target.session,
      target.workSlug,
      target.chapterNumber,
    ),
    exact: true,
  });
  const descriptor =
    descriptorQuery?.state.data ?? (await descriptorQuery?.promise);
  if (
    progress.state === "saved" &&
    descriptor !== undefined &&
    progress.chapterId !== descriptor.chapterId
  )
    throw new SafeReaderError("INVALID_RESPONSE", 0);
  return progress;
};

export const reconcileReaderDescriptor = async (
  client: QueryClient,
  target: Readonly<{
    session: string;
    workSlug: string;
    chapterNumber: number;
  }>,
): Promise<ReaderDescriptor> => {
  const descriptor = await client.fetchQuery({
    queryKey: readerKeys.descriptor(
      target.session,
      target.workSlug,
      target.chapterNumber,
    ),
    queryFn: ({ signal }) =>
      runProtectedRead(
        client,
        readerDescriptorScope(target.workSlug, target.chapterNumber),
        target.session,
        () =>
          readerApi.getDescriptor(
            target.workSlug,
            target.chapterNumber,
            signal,
          ),
      ),
    retry: false,
    staleTime: 0,
  });
  return descriptor;
};

export const reconcileReaderProgress = async (
  client: QueryClient,
  target: Readonly<{
    session: string;
    workSlug: string;
    chapterNumber: number;
  }>,
): Promise<ReaderProgress> => {
  const progress = await runProtectedRead(
    client,
    readerProgressScope(target.workSlug, target.chapterNumber),
    target.session,
    () => readProgressForTarget(client, target),
  );
  return progress;
};

/**
 * The saved progress of one Chapter. It is the position this account reached, so a
 * different account never sees it.
 */
export const useReaderProgress = (
  workSlug: string,
  chapterNumber: number,
): UseQueryResult<ReaderProgress> => {
  const { enabled, scope: sessionScope } = useReaderSession();
  const client = useQueryClient();
  return useReaderRead<ReaderProgress>({
    scope: readerProgressScope(workSlug, chapterNumber),
    sessionScope,
    queryKey: readerKeys.progress(sessionScope, workSlug, chapterNumber),
    queryFn: (signal) =>
      readProgressForTarget(
        client,
        { session: sessionScope, workSlug, chapterNumber },
        signal,
      ),
    enabled,
  });
};

/**
 * The canonical resume result of one Work.
 *
 * It is the one resume of the Work: the Chapter the reader left off at, the
 * relative progress and whether the saved anchor still matches the content. The
 * reader keeps the three states apart, because a Work without a saved position,
 * a Work with one and a Work whose saved position is no longer eligible are
 * three different answers.
 */
export const useReaderResume = (
  workSlug: string,
): UseQueryResult<ReaderResume> => {
  const { enabled, scope: sessionScope } = useReaderSession();
  const client = useQueryClient();
  return useReaderRead<ReaderResume>({
    scope: readerResumeScope(workSlug),
    sessionScope,
    queryKey: readerKeys.resume(sessionScope, workSlug),
    queryFn: async (signal) => {
      const exits = readerProgressExits(client, sessionScope, workSlug);
      if (exits.length > 0) await Promise.all(exits);
      return readerApi.getResume(workSlug, signal);
    },
    enabled,
  });
};

export const ReaderEntryContext = createContext<string | null>(null);
type EntryState = { key: string; id: string; retired: boolean };
const createEntryOwner = () => {
  let current: EntryState | null = null;
  const listeners = new Set<() => void>();
  return {
    snapshot: (key: string) => (current?.key === key ? current.id : null),
    commit: (key: string) => {
      if (current?.key === key && !current.retired) return;
      current = { key, id: crypto.randomUUID(), retired: false };
      for (const listener of listeners) listener();
    },
    retire: (key: string, path: string) => {
      if (current?.key === key && window.location.pathname !== path)
        current.retired = true;
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
};
const currentEntries = new WeakMap<
  QueryClient,
  ReturnType<typeof createEntryOwner>
>();
const entryOwner = (client: QueryClient) => {
  let owner = currentEntries.get(client);
  if (owner === undefined) {
    owner = createEntryOwner();
    currentEntries.set(client, owner);
  }
  return owner;
};

/** One committed Chapter entry; child retries and content replacements share it. */
export const useReaderEntry = (
  workSlug: string,
  chapterNumber: number,
  inheritedEntry: string | null = null,
): string | null => {
  const client = useQueryClient();
  const { scope } = useReaderSession();
  const owner = useMemo(() => entryOwner(client), [client]);
  const key = `${scope}:${workSlug}:${String(chapterNumber)}`;
  useEffect(() => {
    if (inheritedEntry !== null || workSlug === "" || chapterNumber < 1) return;
    owner.commit(key);
    const entryPath = window.location.pathname;
    return () => {
      queueMicrotask(() => {
        owner.retire(key, entryPath);
      });
    };
  }, [owner, key, workSlug, chapterNumber, inheritedEntry]);
  const localEntry = useSyncExternalStore(
    owner.subscribe,
    () => owner.snapshot(key),
    () => null,
  );
  return inheritedEntry ?? localEntry;
};

export type ReaderVisitState = Readonly<{ pending: boolean; failed: boolean }>;
const createVisitOwner = () => {
  let state: ReaderVisitState = { pending: false, failed: false };
  let dispatched = false;
  const listeners = new Set<() => void>();
  const publish = (next: ReaderVisitState) => {
    state = next;
    for (const listener of listeners) listener();
  };
  return {
    getSnapshot: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    start: () => {
      if (dispatched) return false;
      dispatched = true;
      publish({ pending: true, failed: false });
      return true;
    },
    acknowledge: () => {
      publish({ pending: false, failed: false });
    },
    reject: () => {
      publish({ pending: false, failed: true });
    },
  };
};
type VisitOwner = ReturnType<typeof createVisitOwner>;
const visitOwners = new WeakMap<QueryClient, Map<string, VisitOwner>>();
const visitOwner = (client: QueryClient, key: string): VisitOwner => {
  const owners = visitOwners.get(client) ?? new Map<string, VisitOwner>();
  visitOwners.set(client, owners);
  let owner = owners.get(key);
  if (owner === undefined) {
    owner = createVisitOwner();
    owners.set(key, owner);
  }
  return owner;
};

export const useReaderVisit = (
  options: Readonly<{
    workSlug: string;
    chapterNumber: number;
    displayed: boolean;
  }>,
): ReaderVisitState => {
  const client = useQueryClient();
  const { enabled, scope } = useReaderSession();
  const contextEntry = useContext(ReaderEntryContext);
  const entry = useReaderEntry(
    options.workSlug,
    options.chapterNumber,
    contextEntry,
  );
  const owner = useMemo(
    () => visitOwner(client, `${scope}:${entry ?? "pending"}`),
    [client, scope, entry],
  );
  useEffect(() => {
    const identity = currentReaderIdentity(client);
    if (
      !enabled ||
      !options.displayed ||
      entry === null ||
      document.visibilityState === "hidden"
    )
      return;
    if (readerSessionScopeFor(client, identity) !== scope || identity === null)
      return;
    if (
      readerAccessSnapshot(
        client,
        readerDescriptorScope(options.workSlug, options.chapterNumber),
        scope,
      ).denied
    )
      return;
    if (!owner.start()) return;
    const controller = new AbortController();
    const targetScope = readerDescriptorScope(
      options.workSlug,
      options.chapterNumber,
    );
    const ticket = issueReaderRead(client, targetScope, scope);
    const fence = () => {
      if (
        readerLiveSessionScope(client) !== scope ||
        readerAccessSnapshot(
          client,
          readerDescriptorScope(options.workSlug, options.chapterNumber),
          scope,
        ).denied
      )
        controller.abort();
    };
    const unsubscribe = client.getQueryCache().subscribe(fence);
    const unsubscribeAccess = subscribeReaderAccess(
      client,
      readerDescriptorScope(options.workSlug, options.chapterNumber),
      fence,
    );
    void readerApi
      .recordOpen(
        options.workSlug,
        options.chapterNumber,
        { visitId: entry },
        controller.signal,
      )
      .then(
        () => {
          unsubscribe();
          unsubscribeAccess();
          observeReaderDenial(client, targetScope, null, ticket);
          owner.acknowledge();
        },
        (error: unknown) => {
          unsubscribe();
          unsubscribeAccess();
          observeReaderDenial(
            client,
            targetScope,
            error instanceof SafeReaderError && error.statusCode !== 403
              ? readerDenialKind(error.statusCode)
              : null,
            ticket,
          );
          owner.reject();
        },
      );
  }, [
    client,
    enabled,
    scope,
    entry,
    owner,
    options.workSlug,
    options.chapterNumber,
    options.displayed,
  ]);
  return useSyncExternalStore(
    owner.subscribe,
    owner.getSnapshot,
    owner.getSnapshot,
  );
};

/**
 * The destination a sign-in returns to when it starts in the reader.
 *
 * The reader owns the intent: the local Chapter the reader is on. The auth feature
 * owns the navigation: its one return-path owner decides whether that destination
 * may be returned to, so an external, unsafe or mismatched destination is denied
 * there and never reaches the reader.
 */
export const readerChapterReturnPath = (
  workSlug: string,
  chapterNumber: number,
): string => resolvePostLoginPath(readerChapterPath(workSlug, chapterNumber));

/** One bounded public metadata page; the protected current Chapter is retained. */
export const useReaderChapters = (workSlug: string, chapterNumber: number) => {
  const [selection, setSelection] = useState({ workSlug, page: 1 });
  const page = selection.workSlug === workSlug ? selection.page : 1;
  const query = usePublicCatalogChapters(workSlug, page, workSlug !== "");
  const current = {
    value: String(chapterNumber),
    label: String(chapterNumber).padStart(2, "0"),
  };
  const options = (query.data?.items ?? []).map((chapter) => ({
    value: String(chapter.number),
    label: String(chapter.number).padStart(2, "0"),
  }));
  if (!options.some((option) => option.value === current.value))
    options.unshift(current);
  return {
    options,
    page,
    setPage: (next: number) => {
      setSelection({ workSlug, page: Math.max(1, next) });
    },
    loading: query.isPending,
    error: query.isError,
    hasNext:
      query.data !== undefined && page < query.data.pagination.totalPages,
    retry: query.refetch,
  };
};
