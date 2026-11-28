import {
  useQuery,
  useQueryClient,
  type Query,
  type QueryClient,
  type UseQueryResult,
} from "@tanstack/react-query";
import { useCallback, useSyncExternalStore } from "react";

import { useSession } from "@/features/auth/hooks/auth.hooks";
import { observePublicServerDenial } from "@/features/public-catalog/hooks/public-catalog.access";

import type {
  LibraryListQuery,
  LibrarySummaryData,
  PersonalWorkState,
  PublicWorkRatingData,
} from "@fury/contracts";

import { libraryApi } from "../api/library.api";
import {
  SafeLibraryError,
  isLibraryDenied,
  libraryCommandOutcome,
  libraryDenialKind,
} from "../model/library.errors";
import { libraryKeys, librarySelection } from "../model/library.keys";
import { libraryCopy } from "../model/library.presentation";
import {
  libraryWorkIdOf,
  projectLibraryEntry,
  projectLibraryTotals,
  type LibraryCommandChange,
  type LibraryCommandState,
  type LibraryEntryView,
  type LibrarySessionScope,
  type LibraryTotalsView,
} from "../model/library.state";
import {
  acceptLibraryRead,
  captureLibraryCommandAuthority,
  claimLibraryCommand,
  currentLibraryIdentity,
  isEligibleLibraryRead,
  issueLibraryRead,
  libraryAccessSnapshot,
  libraryCheckResultMatches,
  libraryCommandSnapshot,
  libraryCommandState,
  type LibraryCheckStatus,
  libraryCommandAuthorityHolds,
  libraryScope,
  libraryServerSessionSnapshot,
  rememberLibraryWork,
  librarySessionSnapshot,
  libraryServerAccessSnapshot,
  libraryServerCommandSnapshot,
  librarySessionScope,
  observeLibraryDenial,
  offerLibraryCommandRecovery,
  publishLibraryCommandState,
  publishLibraryDenial,
  recoverLibraryRelation,
  recoverLibraryScope,
  runLibraryCheck,
  settleLibraryCommand,
  subscribeLibraryAccess,
  subscribeLibraryCommand,
  subscribeLibrarySession,
  type LibraryAccessSnapshot,
  type LibraryCommandSession,
  type LibraryCommandSnapshot,
  type LibraryScope,
} from "./library.access";

export type LibraryListView = Readonly<{
  items: readonly LibraryEntryView[];
  totals: LibraryTotalsView;
  total: number;
  page: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}>;

/**
 * The session the personal reads and the commands belong to.
 *
 * The central auth session is read so the client loads it and keeps it current, and
 * the identity of that same session is observed through the client's own
 * subscription, so a view follows a sign-in, a sign-out, a restored session and a
 * different account as soon as the session changes. The library keeps no second
 * auth store: the identity is the identity of the central auth session.
 */
const useLibrarySession = (): Readonly<{
  enabled: boolean;
  scope: LibrarySessionScope;
}> => {
  const queryClient = useQueryClient();
  // The central auth session is read so the client keeps it loaded, and the session
  // of the client is observed through the lifecycle observer of that session. The
  // library keeps no second auth store.
  useSession();
  const session = useSyncExternalStore(
    (listener) => subscribeLibrarySession(queryClient, listener),
    () => librarySessionSnapshot(queryClient),
    () => libraryServerSessionSnapshot,
  );
  return { enabled: session.authenticated, scope: session.scope };
};

/**
 * The client learns which Work a scope belongs to from the answer of the server, so
 * the scope that reads by the stable identity and the scope that reads by the slug
 * become one group and a denial or a recovery reaches both of them.
 */
const rememberLibraryWorkOf = (
  client: QueryClient,
  scope: LibraryScope,
  value: object,
): void => {
  if (scope.kind !== "work-state") return;
  const workId = libraryWorkIdOf(value);
  if (workId === null) return;
  rememberLibraryWork(client, scope, workId);
};

/**
 * A personal read is fenced by the session it belongs to. The ticket is issued
 * before the request and the reply is accepted only while it still belongs to the
 * current session scope and is the newest reply for that scope, so a reply that
 * belongs to an earlier session can never overwrite the current state.
 */
const useLibraryRead = <TData extends object>(
  scope: LibraryScope,
  queryKey: readonly unknown[],
  queryFn: (signal: AbortSignal) => Promise<TData>,
  options: Readonly<{ enabled: boolean; staleTime: number }>,
): UseQueryResult<TData> => {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const ticket = issueLibraryRead(queryClient, scope);
      let value: TData;
      try {
        value = await queryFn(signal);
      } catch (error) {
        // The denial belongs to the read that produced it, so it is ordered against
        // the reads of this scope and of this session.
        observeLibraryDenial(queryClient, scope, error, ticket);
        throw error;
      }
      if (!acceptLibraryRead(queryClient, scope, value, ticket)) {
        throw new SafeLibraryError("ACCESS_FENCED", 0);
      }
      // The answer names the Work, so the two representations of that Work form one
      // group before the recovery reaches them.
      rememberLibraryWorkOf(queryClient, scope, value);
      // Only an eligible read recovers a denied scope. An unavailable or unknown Work
      // stays visible and keeps the scope closed.
      recoverLibraryScope(queryClient, scope, value, ticket);
      return value;
    },
    enabled: options.enabled,
    retry: false,
    staleTime: options.staleTime,
  });
};

export { libraryScope };

/**
 * The access state of one library scope. The subscription keeps the consumer in
 * step with a denial that arrives after the read and with the recovery of a newer
 * read of the same scope.
 */
/**
 * The shared guard of one Work. The subscription keeps a hook in step with a
 * command that another hook started and with the settlement of that command.
 */
export const useLibraryCommandGuard = (
  workId: string,
): LibraryCommandSnapshot => {
  const queryClient = useQueryClient();
  return useSyncExternalStore(
    (listener) => subscribeLibraryCommand(queryClient, workId, listener),
    () => libraryCommandSnapshot(queryClient, workId),
    () => libraryServerCommandSnapshot,
  );
};

export const useLibraryAccess = (
  scope: LibraryScope,
): LibraryAccessSnapshot => {
  const queryClient = useQueryClient();
  return useSyncExternalStore(
    (listener) => subscribeLibraryAccess(queryClient, scope, listener),
    () => libraryAccessSnapshot(queryClient, scope),
    () => libraryServerAccessSnapshot,
  );
};

export const useLibraryList = (
  query: LibraryListQuery = librarySelection(),
): UseQueryResult<LibraryListView> => {
  const { enabled, scope: sessionScope } = useLibrarySession();

  return useLibraryRead<LibraryListView>(
    libraryScope("list"),
    libraryKeys.list(sessionScope, query),
    async (signal) => {
      const data = await libraryApi.listBookmarks(query, signal);
      return {
        items: data.items.map(projectLibraryEntry),
        totals: projectLibraryTotals(data.totals),
        total: data.pagination.total,
        page: data.pagination.page,
        totalPages: data.pagination.totalPages,
        hasNextPage: data.pagination.hasNextPage,
        hasPreviousPage: data.pagination.hasPreviousPage,
      } satisfies LibraryListView;
    },
    { enabled, staleTime: 0 },
  );
};

export type LibrarySummaryView = Readonly<{
  bookmarkCount: number;
  ratingCount: number;
  ownedGiftCount?: number | undefined;
  unreadNotificationCount?: number | undefined;
  savedWorks: readonly LibraryEntryView[];
}>;

export const useLibrarySummary = (): UseQueryResult<LibrarySummaryView> => {
  const { enabled, scope: sessionScope } = useLibrarySession();
  return useLibraryRead(
    libraryScope("summary"),
    libraryKeys.summary(sessionScope),
    async (signal): Promise<LibrarySummaryView> => {
      const data: LibrarySummaryData = await libraryApi.getSummary(signal);
      return {
        ...data,
        savedWorks: data.savedWorks.map(projectLibraryEntry),
      };
    },
    { enabled, staleTime: 0 },
  );
};

export const useWorkLibraryStateBySlug = (
  workSlug: string,
): UseQueryResult<PersonalWorkState> => {
  const { enabled, scope: sessionScope } = useLibrarySession();
  // The read owns the association between this scope and the Work it reads, so the
  // scope by the slug and the scope by the stable identity are denied and recovered
  // together.
  return useLibraryRead(
    libraryScope("work-state", workSlug),
    libraryKeys.workStateBySlug(sessionScope, workSlug),
    async (signal) => libraryApi.getWorkStateBySlug(workSlug, signal),
    { enabled, staleTime: 0 },
  );
};

export const useWorkLibraryStateById = (
  workId: string,
): UseQueryResult<PersonalWorkState> => {
  const { enabled, scope: sessionScope } = useLibrarySession();
  return useLibraryRead(
    libraryScope("work-state", workId),
    libraryKeys.workStateById(sessionScope, workId),
    async (signal) => libraryApi.getWorkStateById(workId, signal),
    { enabled, staleTime: 0 },
  );
};

/**
 * The public aggregate is an independent read. It needs no session and never
 * authorizes personal state. A Work that is gone is a fact of the public catalog,
 * so the public page learns about it from this read as well.
 */
export const usePublicRatingSummary = (
  workSlug: string,
): UseQueryResult<PublicWorkRatingData> => {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: libraryKeys.publicRatingSummary(workSlug),
    queryFn: async ({ signal }) => {
      try {
        return await libraryApi.getPublicRatingSummary(workSlug, signal);
      } catch (error: unknown) {
        if (error instanceof SafeLibraryError && error.statusCode === 404) {
          await observePublicServerDenial(
            queryClient,
            workSlug,
            `library-rating-${workSlug}-${error.requestId}`,
          );
        }
        throw error;
      }
    },
    retry: false,
    staleTime: 0,
  });
};

type LibraryCommandOptions = Readonly<{
  onConfirmed?: () => void;
  onUncertain?: () => void;
  /** The slug of the Work, so a command invalidates exactly the scopes it changed. */
  workSlug?: string;
}>;

/**
 * A personal command owns its own in-flight guard. A duplicate click cannot issue a
 * second command, and an uncertain outcome is settled by an authoritative readback
 * instead of a replay.
 */
/**
 * The authoritative read of the stable identity of a Work. It is a read of the
 * personal scope, so it never writes and never replays the uncertain command.
 *
 * The read is dispatched again after the command settled, and it is fenced by the
 * same ticket and authority path as every other personal read, so a read that was
 * already in flight before the command can never answer for it.
 *
 * The authority of the operation is checked after the earlier read was retired and
 * before the new one is dispatched, so a read that belongs to a former session is
 * never sent with the ticket of the current one.
 */
const readAuthoritativeLibraryState = async (
  queryClient: QueryClient,
  workId: string,
  session: LibraryCommandSession,
): Promise<LibraryCheckStatus> => {
  const scope = libraryScope("work-state", workId);
  const queryKey = libraryKeys.workStateById(session.scope, workId);
  // The read is dispatched again, so an answer that was already in flight before the
  // command is not reused for it.
  await queryClient.cancelQueries({ queryKey });
  // The session may have changed while the earlier read was retired, so the ticket and
  // the dispatched request belong to the captured scope only while the operation
  // still owns it.
  if (!libraryCommandAuthorityHolds(queryClient, workId, session))
    return "failed";
  const ticket = issueLibraryRead(queryClient, scope);
  try {
    const value = await queryClient.fetchQuery({
      queryKey,
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        libraryApi.getWorkStateById(workId, signal),
      staleTime: 0,
    });
    if (!acceptLibraryRead(queryClient, scope, value, ticket)) return "failed";
    if (!isEligibleLibraryRead(scope, value)) {
      // The state is known, but the Work is not eligible. The truth of the relation
      // is established, so the uncertainty of the command is settled, and the scope
      // keeps its denial: no relation is granted from this answer.
      //
      // The removal of a relation that the account owns stays possible, so the
      // removal eligibility of that scope is established when the answer proves that
      // owned relation of a Work that is not available any more.
      rememberLibraryWorkOf(queryClient, scope, value);
      recoverLibraryRelation(queryClient, scope, value, ticket);
      return "known";
    }
    // The answer names the Work, so the scope by the slug joins the group of this
    // scope before the recovery reaches it.
    rememberLibraryWorkOf(queryClient, scope, value);
    recoverLibraryScope(queryClient, scope, value, ticket);
    return "read";
  } catch (error: unknown) {
    observeLibraryDenial(queryClient, scope, error, ticket);
    return isLibraryDenied(error) ? "denied" : "failed";
  }
};

/**
 * The reconciliation of one operation: the Work it changed, the domain it changed
 * and the authority it was dispatched with.
 */
type CommandReconciliation = Readonly<{
  workId: string;
  workSlug: string | undefined;
  change: LibraryCommandChange;
  session: LibraryCommandSession;
}>;

/**
 * The status of one affected domain after the refresh. It states what the refresh
 * actually did, so no caller infers a recovery from the promise of an invalidation.
 *
 * `completed` means that every affected domain answered with a current read.
 * `failed` means that one of them answered with a failure. `denied` means that one
 * of them answered with a denial of the account. `still-needed` means that one of
 * them did not dispatch a read at all, because it is paused or because it is still
 * in flight.
 */
type CommandReconciliationStatus =
  "completed" | "failed" | "denied" | "still-needed";

const reconciliationRank: Readonly<
  Record<CommandReconciliationStatus, number>
> = {
  completed: 0,
  "still-needed": 1,
  failed: 2,
  denied: 3,
};

/**
 * The worse of two statuses. A domain that failed is worse than a domain that is
 * still needed, and a denial of the account is worse than a failure.
 */
const worstReconciliationStatus = (
  current: CommandReconciliationStatus,
  candidate: CommandReconciliationStatus,
): CommandReconciliationStatus =>
  reconciliationRank[candidate] > reconciliationRank[current]
    ? candidate
    : current;

/**
 * The status of one query of an affected domain after the refresh.
 *
 * An inactive query is not observed by any view. It is invalidated, so it reads
 * again when a view mounts it, and it never holds the recovery of the operation.
 *
 * An active query is observed, so its currency is the currency of that view. A
 * failed, a paused and a pending read is not a current read, so the domain of that
 * query is still needed.
 */
const reconciliationStatusOfQuery = (
  query: Query,
): CommandReconciliationStatus => {
  if (!query.isActive()) return "completed";
  const state = query.state;
  if (state.status === "error") {
    return libraryDenialKind(state.error) === null ? "failed" : "denied";
  }
  if (state.fetchStatus !== "idle") return "still-needed";
  if (state.isInvalidated) return "still-needed";
  if (state.status !== "success") return "still-needed";
  return "completed";
};

/**
 * The status of one affected domain after the refresh.
 *
 * A domain is a prefix of the keys of its queries and not one of them: the real
 * key of the personal list carries the selection of the view, and the key of the
 * summary and of the relation of a Work carry their own identity. The queries of
 * the domain are therefore enumerated with the cache of the client, so the status
 * is read from the real instances and not from a key that exists in no cache.
 *
 * A domain without any query of its own has nothing to wait for, so it is
 * completed.
 */
const reconciliationStatusOfDomain = (
  queryClient: QueryClient,
  domain: readonly unknown[],
): CommandReconciliationStatus => {
  let status: CommandReconciliationStatus = "completed";
  for (const query of queryClient
    .getQueryCache()
    .findAll({ queryKey: domain })) {
    status = worstReconciliationStatus(
      status,
      reconciliationStatusOfQuery(query),
    );
  }
  return status;
};

/**
 * The refresh of the scopes that one command changed. It stays inside the domains of
 * that Work, so an unrelated scope keeps its state.
 *
 * It is the one owner of that refresh. The acknowledgement of a write, the
 * reconciliation after a conflict and the reconciliation after an owned readback all
 * use it, so they all run under the same authority rule.
 *
 * A read that was already in flight before the command must not answer for it. The
 * installed query core reuses a running first request of a query that has no data
 * yet, so an invalidation alone can be answered by the request that was sent before
 * the command. The affected reads are therefore cancelled silently first, which
 * keeps their state, and the current read is dispatched after that boundary.
 *
 * The authority of the operation is held through the whole refresh and checked
 * between its awaits, so a session change while the affected reads are retired can
 * never invalidate the scopes of the current account.
 */
const refreshCommandScopes = async (
  queryClient: QueryClient,
  reconciliation: CommandReconciliation,
): Promise<CommandReconciliationStatus> => {
  const { workId, workSlug, change, session } = reconciliation;
  // The private domains carry the relation of the account. Their currency decides
  // whether the recovery of the operation may be released.
  const privateDomains: (readonly unknown[])[] = [
    libraryKeys.summary(session.scope),
    libraryKeys.workStateById(session.scope, workId),
  ];
  if (workSlug !== undefined) {
    privateDomains.push(libraryKeys.workStateBySlug(session.scope, workSlug));
  }
  if (change === "bookmark") {
    privateDomains.push(libraryKeys.listDomain(session.scope));
  }
  // The public aggregate is an independent read of the public catalog. It is
  // refreshed with the operation, so the public view shows the current mean, and it
  // never decides whether the private relation of the account is current.
  const publicDomains: (readonly unknown[])[] =
    change === "bookmark" || workSlug === undefined
      ? []
      : [libraryKeys.publicRatingSummary(workSlug)];
  const domains = [...privateDomains, ...publicDomains];
  await Promise.all(
    domains.map((domain) =>
      queryClient.cancelQueries({ queryKey: domain }, { silent: true }),
    ),
  );
  // The session may have changed while the affected reads were retired, so the
  // refresh is only continued while the operation still owns the scope.
  if (!libraryCommandAuthorityHolds(queryClient, workId, session)) {
    return "still-needed";
  }
  await Promise.all(
    domains.map((domain) =>
      queryClient.invalidateQueries({ queryKey: domain }),
    ),
  );
  let status: CommandReconciliationStatus = "completed";
  for (const domain of privateDomains) {
    status = worstReconciliationStatus(
      status,
      reconciliationStatusOfDomain(queryClient, domain),
    );
  }
  return status;
};

/**
 * The recovery of an operation releases its gate only when the authoritative read
 * answered with the current state of the relation and every observed view of the
 * affected domains answered with a current read.
 *
 * The first recovery of a conflict and every explicit retry use this one predicate,
 * so a gate is never released by one path and held by the other.
 */
const libraryRecoveryCompleted = (
  read: LibraryCheckStatus,
  reconciled: CommandReconciliationStatus,
): boolean =>
  (read === "read" || read === "known") && reconciled === "completed";

/**
 * A personal command owns a guard that is shared per client and Work, so a save, a
 * removal and a rating of the same Work cannot run at the same time even when they
 * come from different hooks, and the guard survives the remount of the view that
 * started them. The guard is held until the command has actually settled and, after
 * an uncertain outcome, until an authoritative read has settled the state.
 */
const useLibraryCommand = <TArgs extends readonly unknown[], T>(
  workId: string,
  change: LibraryCommandChange,
  command: (sessionScope: LibrarySessionScope, ...args: TArgs) => Promise<T>,
  options: LibraryCommandOptions = {},
): Readonly<{
  run: (...args: TArgs) => Promise<void>;
  retry: () => Promise<void>;
  state: LibraryCommandState;
}> => {
  const queryClient = useQueryClient();
  // The command observes the session too, so the guard of a Work follows the account
  // that owns it even when no personal read of that account is mounted.
  useLibrarySession();
  const guard = useLibraryCommandGuard(workId);
  // The state of the command belongs to the guard of the client, so it survives a
  // remount and it never carries the state of another session or of another Work.
  const state = libraryCommandState(guard);

  const run = useCallback(
    async (...args: TArgs) => {
      // The authority is captured before the first await, so a command that outlives
      // its session or its Work can be recognised as obsolete.
      const authority = captureLibraryCommandAuthority(queryClient);
      const generation = claimLibraryCommand(
        queryClient,
        workId,
        authority.scope,
        change,
      );
      // Another command of the same Work is still running, or the previous outcome
      // is still unknown. The action is not dispatched and nothing is replayed.
      if (generation === null) return;
      const session: LibraryCommandSession = { ...authority, generation };
      publishLibraryCommandState(queryClient, workId, session, {
        outcome: null,
        message: null,
      });
      try {
        await command(authority.scope, ...args);
        // The acknowledgement of the write is a fact of the transport. The ownership
        // is checked immediately after it and before any cache effect and before any
        // callback, so an obsolete command never refreshes the cache of the current
        // scope and never calls back into it.
        if (!libraryCommandAuthorityHolds(queryClient, workId, session)) return;
        // The acknowledgement is published at once. A later failure of the refresh
        // does not turn it into something else.
        publishLibraryCommandState(queryClient, workId, session, {
          outcome: "confirmed",
          message: null,
        });
        // The reconciliation of the domains the command changed is owned here and
        // runs while the guard is held, so no contrary write is dispatched before the
        // affected scopes are current again.
        await refreshCommandScopes(queryClient, {
          workId,
          workSlug: options.workSlug,
          change,
          session,
        });
        if (!libraryCommandAuthorityHolds(queryClient, workId, session)) return;
        const settled = settleLibraryCommand(
          queryClient,
          workId,
          generation,
          session,
          "confirmed",
        );
        if (!settled) return;
        options.onConfirmed?.();
      } catch (error: unknown) {
        const outcome = libraryCommandOutcome(error);
        const uncertain = outcome === "uncertain";
        if (!uncertain) {
          // The ownership of the command is checked before the denial is published.
          // A late answer of a former session must not deny the personal scopes of
          // the account that holds the session now.
          if (!libraryCommandAuthorityHolds(queryClient, workId, session))
            return;
          // The answer of the command is an access outcome of the Work it changed,
          // so a denied account, an unavailable Work and a changed relation are
          // visible to the view that owns that Work.
          publishLibraryDenial(
            queryClient,
            [
              libraryScope("work-state", workId),
              ...(options.workSlug === undefined
                ? []
                : [libraryScope("work-state", options.workSlug)]),
            ],
            error,
          );
          // Every known failure keeps its own outcome and its own safe message, so
          // it is never presented as a success and never a silent no-op.
          publishLibraryCommandState(queryClient, workId, session, {
            outcome,
            message: libraryCopy.commandOutcome[outcome].message,
          });
          if (outcome === "conflict") {
            // A known conflict is reconciled by the owned readback of the stable
            // identity, so the recovery never depends on the promise of an
            // invalidation. The read either answers with the current state of the
            // relation or it does not answer at all.
            const check = await runLibraryCheck(
              queryClient,
              workId,
              session,
              async () => {
                const readback = await readAuthoritativeLibraryState(
                  queryClient,
                  workId,
                  session,
                );
                return {
                  status: readback,
                  scope: session.scope,
                  generation: session.generation,
                };
              },
            );
            if (!libraryCheckResultMatches(check, session)) return;
            // The relation is only current when the read answered. A read that did
            // not answer leaves the recovery open, so the affected domains are not
            // reconciled at all.
            const reconciled =
              check.status === "read" || check.status === "known"
                ? await refreshCommandScopes(queryClient, {
                    workId,
                    workSlug: options.workSlug,
                    change,
                    session,
                  })
                : "still-needed";
            if (!libraryCommandAuthorityHolds(queryClient, workId, session))
              return;
            if (!libraryRecoveryCompleted(check.status, reconciled)) {
              // The current state of the relation is still unknown, or one of the
              // observed views is not current yet. The scope stays closed, the guard
              // is released so the view never waits for an answer that never comes,
              // and the caller can read the state again explicitly. The known
              // conflict stays a conflict.
              settleLibraryCommand(
                queryClient,
                workId,
                generation,
                session,
                outcome,
              );
              offerLibraryCommandRecovery(queryClient, workId, session);
              return;
            }
          }
          settleLibraryCommand(
            queryClient,
            workId,
            generation,
            session,
            outcome,
          );
          return;
        }
        // The outcome is unknown. The guard stays held while an authoritative read
        // settles the state. The write is never replayed, and the read establishes
        // the current state without claiming that this request caused it.
        const settled = settleLibraryCommand(
          queryClient,
          workId,
          generation,
          session,
          "uncertain",
        );
        if (!settled) return;
        publishLibraryCommandState(queryClient, workId, session, {
          outcome: "uncertain",
          message: libraryCopy.commandOutcome.uncertain.message,
        });
        const check = await runLibraryCheck(
          queryClient,
          workId,
          session,
          async () => {
            const readback = await readAuthoritativeLibraryState(
              queryClient,
              workId,
              session,
            );
            return {
              status: readback,
              scope: session.scope,
              generation,
            };
          },
        );
        // The answer of a check belongs to the operation that asked for it. An answer
        // of another operation or of an earlier session settles nothing here.
        if (!libraryCheckResultMatches(check, session)) return;
        if (check.status !== "read" && check.status !== "known") {
          // A failed or a denied readback leaves the outcome unknown. The guard stays
          // held so that a contrary action waits for the current state, and the
          // caller can retry the read explicitly.
          publishLibraryCommandState(queryClient, workId, session, {
            outcome: "uncertain",
            message: libraryCopy.commandOutcome.uncertain.message,
          });
          return;
        }
        // The authoritative read establishes the current state, but it does not prove
        // that this request caused it, so the outcome stays unknown for the caller.
        if (!libraryCommandAuthorityHolds(queryClient, workId, session)) return;
        await refreshCommandScopes(queryClient, {
          workId,
          workSlug: options.workSlug,
          change,
          session,
        });
        if (!libraryCommandAuthorityHolds(queryClient, workId, session)) return;
        settleLibraryCommand(
          queryClient,
          workId,
          generation,
          session,
          "confirmed",
        );
        publishLibraryCommandState(queryClient, workId, session, {
          outcome: "uncertain",
          message: libraryCopy.commandOutcome.uncertain.message,
        });
        options.onUncertain?.();
      }
    },
    [change, command, options, queryClient, workId],
  );

  /**
   * The guarded retry of a failed readback. It only reads, so no write is ever
   * replayed, and it releases the uncertainty only when its own authoritative answer
   * matches the Work of the command. The guard is shared per client and Work, so the
   * retry works after the view that started the command was replaced.
   *
   * The retry reconciles the domains of the operation that owns the outcome, not
   * the domains of the hook that offers the action. The commands of one Work share
   * their guard, so the domain of the guard is the one that identifies the owner.
   */
  const retry = useCallback(async () => {
    const current = libraryCommandSnapshot(queryClient, workId);
    if (!current.uncertain) return;
    // The authority of the retry is captured before the read, so it cannot settle
    // another command that started in the meantime.
    const session: LibraryCommandSession = {
      scope: librarySessionScope(queryClient),
      identity: currentLibraryIdentity(queryClient),
      generation: current.generation,
    };
    // The owner of the outcome decides which domains the recovery reconciles.
    const ownerChange = current.change ?? change;
    const check = await runLibraryCheck(
      queryClient,
      workId,
      session,
      async () => {
        const readback = await readAuthoritativeLibraryState(
          queryClient,
          workId,
          session,
        );
        return {
          status: readback,
          scope: session.scope,
          generation: session.generation,
        };
      },
    );
    // The answer of a check belongs to the operation that asked for it. An answer of
    // another operation or of an earlier session settles nothing here.
    if (!libraryCheckResultMatches(check, session)) return;
    // The relation is only current when the read answered. A read that did not
    // answer leaves the recovery open, so the affected domains are not reconciled
    // at all.
    const reconciled =
      check.status === "read" || check.status === "known"
        ? await refreshCommandScopes(queryClient, {
            workId,
            workSlug: options.workSlug,
            change: ownerChange,
            session,
          })
        : "still-needed";
    if (!libraryCommandAuthorityHolds(queryClient, workId, session)) return;
    if (!libraryRecoveryCompleted(check.status, reconciled)) {
      // The current state of the relation is still unknown, or one of the observed
      // views is not current yet. The result of the write is kept as it is: a known
      // conflict stays a conflict, and only the authorship of a lost write stays
      // unknown. The guard stays released and the recovery stays offered, so the
      // caller can read the state again explicitly.
      publishLibraryCommandState(queryClient, workId, session, {
        outcome: current.outcome,
        message: current.message,
      });
      offerLibraryCommandRecovery(queryClient, workId, session);
      return;
    }
    settleLibraryCommand(
      queryClient,
      workId,
      session.generation,
      session,
      "confirmed",
    );
    // The outcome of the operation is published as it is. A known conflict stays a
    // conflict, and only the authorship of an unknown outcome stays unknown.
    publishLibraryCommandState(queryClient, workId, session, {
      outcome: current.outcome,
      message: current.message,
    });
  }, [change, options.workSlug, queryClient, workId]);

  return { run, retry, state };
};

/**
 * The invalidation of one command stays inside the domains it changed: the personal
 * list and summary for a bookmark, the relation of the Work itself, and the public
 * aggregate only for a rating. The unrelated Work scopes are never refetched.
 *
 * The wrappers carry the transport only. The refresh of the affected domains belongs
 * to the command lifetime, so it runs after the ownership of the command is checked
 * and never before it.
 */
export const useSaveBookmark = (
  workId: string,
  options: LibraryCommandOptions = {},
): Readonly<{
  run: () => Promise<void>;
  retry: () => Promise<void>;
  state: LibraryCommandState;
}> => {
  const command = useCallback(async () => {
    await libraryApi.saveBookmark(workId);
  }, [workId]);
  return useLibraryCommand(workId, "bookmark", command, options);
};

export const useRemoveBookmark = (
  workId: string,
  options: LibraryCommandOptions = {},
): Readonly<{
  run: () => Promise<void>;
  retry: () => Promise<void>;
  state: LibraryCommandState;
}> => {
  const command = useCallback(async () => {
    await libraryApi.removeBookmark(workId);
  }, [workId]);
  return useLibraryCommand(workId, "bookmark", command, options);
};

export const useSetRating = (
  workId: string,
  options: LibraryCommandOptions = {},
): Readonly<{
  run: (score: number) => Promise<void>;
  retry: () => Promise<void>;
  state: LibraryCommandState;
}> => {
  const command = useCallback(
    async (_sessionScope: LibrarySessionScope, score: number) => {
      await libraryApi.setRating(workId, score);
    },
    [workId],
  );
  return useLibraryCommand(workId, "rating", command, options);
};
