import {
  communityCommandParamsSchema,
  communityOperationSchema,
  moderationOperationSchema,
  type AuthUserData,
  type CommunityAck,
  type CommunityOperation,
  type CommunityReceipt,
  type PublicDiscussionPage,
  type ResolveReportsInput,
  type ViewerDiscussionPage,
} from "@fury/contracts";
import {
  useMutation,
  useQueryClient,
  type QueryClient,
  type UseQueryResult,
} from "@tanstack/react-query";
import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type SetStateAction,
} from "react";
import { z } from "zod";

import {
  AUTH_SESSION_QUERY_KEY,
  authSessionIsCurrent,
  useSession,
} from "@/features/auth/hooks/auth.hooks";
import {
  getAuthGeneration,
  useAuthGeneration,
} from "@/features/auth/hooks/auth.session-generation";

import { getApiError } from "@/services/api/api-client";

import { communityApi } from "../api/community.api";
import {
  classifyDiscussionSessionFailure,
  CommunityError,
  type CommunityRequest,
} from "../model/community.errors";
import {
  clearModerationFilterIdentities,
  communityKeys,
} from "../model/community.keys";

type Audience = "viewer" | "admin";
type Binding = Readonly<{
  actor: string;
  generation: string;
  role: "USER" | "ADMIN";
  durable: boolean;
}>;

const pendingStorageKey = "fury.community-pending.v1";
const storedId = communityCommandParamsSchema.shape.commandId;
const pendingMetaSchema = z.strictObject({
  actor: storedId,
  generation: z.uuid(),
  commandId: storedId,
  operation: communityOperationSchema,
  view: z
    .string()
    .regex(
      /^(?:work:[a-z0-9-]+|chapter:[a-z0-9-]+:[0-9a-f-]{36}|admin|detail:(?:comment|report):[0-9a-f-]{36})$/,
    )
    .max(300),
  commentId: storedId.optional(),
  reportId: storedId.optional(),
  closureNeedsRead: z.literal(true).optional(),
});
export type PendingMeta = z.output<typeof pendingMetaSchema>;

type Attempt = {
  meta: PendingMeta;
  invoke: ((commandId: string) => Promise<CommunityAck>) | null;
  matches: ((ack: CommunityAck) => boolean) | null;
  action: CommandAction | null;
  checked: boolean;
  closing: boolean;
  rolledBack: boolean;
  resolutionOutcome?: ResolveReportsInput["outcome"];
  visibilityChange?: "may-change" | "preserved";
};

type InterruptedDraftOwner = {
  audience: Audience;
  resource: string;
  url: string;
};

type ClientState = {
  binding: Binding | null;
  initialized: boolean;
  sessionDeniedAt: number | null;
  epoch: number;
  sequence: number;
  revision: number;
  denials: Map<
    string,
    {
      at: number;
      through: number;
      open: boolean;
      reason: "UNAUTHORIZED" | "FORBIDDEN" | undefined;
    }
  >;
  accepted: Map<string, number>;
  attempts: Map<string, Attempt>;
  confirmedReports: Map<string, CommunityAck>;
  viewers: Map<string, number>;
  discussionReads: Set<Set<string>>;
  listeners: Set<() => void>;
  interruptedDrafts: Map<() => void, InterruptedDraftOwner>;
  lastSessionRead: number;
  draftReadFence: Partial<
    Record<Audience, { errorUpdatedAt: number; issued: number }>
  >;
};

const clients = new WeakMap<QueryClient, ClientState>();
const bindingKey = (binding: Binding | null): string =>
  binding === null
    ? "anonymous"
    : `${binding.actor}:${binding.generation}:${binding.role}`;

function storageRows(): PendingMeta[] {
  try {
    const raw: unknown = JSON.parse(
      window.sessionStorage.getItem(pendingStorageKey) ?? "[]",
    );
    const result = z.array(pendingMetaSchema).safeParse(raw);
    return result.success ? result.data : [];
  } catch {
    return [];
  }
}

function persist(state: ClientState): void {
  try {
    if (state.binding?.durable !== true || state.attempts.size === 0) {
      window.sessionStorage.removeItem(pendingStorageKey);
    } else {
      window.sessionStorage.setItem(
        pendingStorageKey,
        JSON.stringify([...state.attempts.values()].map(({ meta }) => meta)),
      );
    }
  } catch {
    // The live tab can still reconcile its in-memory attempts.
  }
}

const isAdminOperation = (operation: CommunityOperation): boolean =>
  moderationOperationSchema.safeParse(operation).success;

const nextSequence = (state: ClientState): number => ++state.sequence;

function publish(state: ClientState): void {
  state.revision += 1;
  state.listeners.forEach((listener) => {
    listener();
  });
}

function readBinding(client: QueryClient): Binding | null {
  const user = client.getQueryData<AuthUserData | null>(
    AUTH_SESSION_QUERY_KEY,
  )?.user;
  const generation = getAuthGeneration();
  if (
    generation.id === "" ||
    !authSessionIsCurrent(client) ||
    user?.status !== "ACTIVE" ||
    user.emailVerifiedAt === null
  ) {
    return null;
  }
  return {
    actor: user.id,
    generation: generation.id,
    role: user.role,
    durable: generation.durable,
  };
}

function updateBinding(
  client: QueryClient,
  state: ClientState,
  sessionDeniedAt = state.sessionDeniedAt,
): void {
  const denialChanged = state.sessionDeniedAt !== sessionDeniedAt;
  state.sessionDeniedAt = sessionDeniedAt;
  const next = sessionDeniedAt === null ? readBinding(client) : null;
  if (state.initialized && bindingKey(next) === bindingKey(state.binding)) {
    if (state.binding?.durable !== next?.durable) {
      state.binding = next;
      persist(state);
    }
    if (denialChanged) publish(state);
    return;
  }
  const initial = !state.initialized;
  state.initialized = true;
  state.binding = next;
  state.epoch += 1;
  state.interruptedDrafts.forEach((_, discard) => {
    discard();
  });
  state.draftReadFence = {};
  // Public target availability is independent of the signed-in actor.
  for (const key of state.denials.keys()) {
    if (!isDiscussionResource(key)) state.denials.delete(key);
  }
  for (const key of state.accepted.keys()) {
    if (!isDiscussionResource(key)) state.accepted.delete(key);
  }
  if (!initial) {
    client.removeQueries({ queryKey: communityKeys.viewerDiscussions });
    client.removeQueries({ queryKey: communityKeys.moderationQueues });
    client.removeQueries({ queryKey: communityKeys.moderationDetails });
  }
  state.attempts.clear();
  state.confirmedReports.clear();
  clearModerationFilterIdentities(client);
  if (initial && next?.durable === true) {
    for (const meta of storageRows()) {
      if (
        meta.actor === next.actor &&
        meta.generation === next.generation &&
        (!isAdminOperation(meta.operation) || next.role === "ADMIN")
      ) {
        state.attempts.set(meta.commandId, {
          meta,
          invoke: null,
          matches: null,
          checked: false,
          action: null,
          closing: meta.closureNeedsRead === true,
          rolledBack: false,
        });
      }
    }
  }
  persist(state);
  publish(state);
}

function stateFor(client: QueryClient): ClientState {
  const existing = clients.get(client);
  if (existing !== undefined) return existing;
  const session = client.getQueryState(AUTH_SESSION_QUERY_KEY);
  const state: ClientState = {
    binding: null,
    initialized: false,
    sessionDeniedAt:
      classifyDiscussionSessionFailure(session?.error)?.code === "FORBIDDEN"
        ? getAuthGeneration().revision
        : null,
    epoch: 0,
    sequence: 0,
    revision: 0,
    denials: new Map(),
    accepted: new Map(),
    attempts: new Map(),
    confirmedReports: new Map(),
    viewers: new Map(),
    discussionReads: new Set(),
    listeners: new Set(),
    interruptedDrafts: new Map(),
    lastSessionRead: 0,
    draftReadFence: {},
  };
  clients.set(client, state);
  client.getQueryCache().subscribe((event) => {
    const key = event.query.queryKey as readonly unknown[];
    if (
      key[0] === AUTH_SESSION_QUERY_KEY[0] &&
      key[1] === AUTH_SESSION_QUERY_KEY[1] &&
      (event.type === "updated" || event.type === "removed")
    ) {
      let deniedAt = state.sessionDeniedAt;
      if (event.type === "updated") {
        if (
          event.action.type === "error" &&
          classifyDiscussionSessionFailure(event.action.error)?.code ===
            "FORBIDDEN"
        ) {
          deniedAt = getAuthGeneration().revision;
        }
        if (event.action.type === "success" && !event.action.manual) {
          state.lastSessionRead = nextSequence(state);
        }
        if (event.action.type === "success" && deniedAt !== null) {
          const generation = getAuthGeneration();
          // Login caches its verified account after rotating the local generation.
          const signedIn =
            generation.revision > deniedAt &&
            !generation.external &&
            event.action.data != null;
          if (!event.action.manual || signedIn) deniedAt = null;
        }
      }
      if (
        deniedAt !== null ||
        state.initialized ||
        readBinding(client) !== null
      )
        updateBinding(client, state, deniedAt);
    }
  });
  return state;
}

function currentScope(
  client: QueryClient,
  state: ClientState,
  audience: Audience,
): string | null {
  if (state.sessionDeniedAt !== null) return null;
  const fresh = readBinding(client);
  if (
    fresh === null ||
    bindingKey(fresh) !== bindingKey(state.binding) ||
    (audience === "admin" && fresh.role !== "ADMIN")
  )
    return null;
  return `${bindingKey(fresh)}:${String(state.epoch)}`;
}

export function useCommunityAccess(audience: Audience) {
  const client = useQueryClient();
  const session = useSession();
  const generation = useAuthGeneration();
  const [state] = useState(() => stateFor(client));
  const revision = useSyncExternalStore(
    (listener) => {
      state.listeners.add(listener);
      return () => {
        state.listeners.delete(listener);
      };
    },
    () => state.revision,
    () => 0,
  );
  useLayoutEffect(() => {
    if (
      state.initialized ||
      state.sessionDeniedAt !== null ||
      readBinding(client) !== null ||
      session.isSuccess
    )
      updateBinding(client, state);
  }, [client, state, generation, session.data, session.isSuccess]);
  return {
    client,
    state,
    // The store mutates in place, so consumers need its published revision.
    scope:
      state.revision === revision
        ? currentScope(client, state, audience)
        : null,
    audience,
    revision,
    session,
    sessionDenied: state.sessionDeniedAt !== null,
  };
}

type Access = ReturnType<typeof useCommunityAccess>;
export type ProtectedResult<T> = { value: T; issued: number };

const realm = (audience: Audience): string => `authority:${audience}`;
const isDiscussionResource = (key: string): boolean =>
  key.startsWith("work:") || key.startsWith("chapter:");
const isDenial = (error: unknown): error is CommunityError =>
  error instanceof CommunityError &&
  (error.code === "UNAUTHORIZED" || error.code === "FORBIDDEN");

function deniedThrough(
  state: ClientState,
  audience: Audience,
  resource: string,
): number {
  return Math.max(
    state.denials.get(realm(audience))?.through ?? 0,
    state.denials.get(resource)?.through ?? 0,
  );
}

function deniedNow(
  state: ClientState,
  audience: Audience,
  resource: string,
): boolean {
  return (
    state.denials.get(realm(audience))?.open === false ||
    state.denials.get(resource)?.open === false
  );
}

export function communityScope(
  access: Access,
  resource: string,
): string | null {
  return access.state.revision === access.revision &&
    !deniedNow(access.state, access.audience, resource)
    ? access.scope
    : null;
}

export function communityAuthorityDenial(access: Access) {
  const denial = access.state.denials.get(realm(access.audience));
  return denial?.open === false ? denial.reason : undefined;
}

function deny(
  state: ClientState,
  key: string,
  issued: number,
  reason?: "UNAUTHORIZED" | "FORBIDDEN",
): boolean {
  if (
    issued <=
    Math.max(state.denials.get(key)?.at ?? 0, state.accepted.get(key) ?? 0)
  )
    return false;
  state.denials.set(key, {
    at: issued,
    through: state.sequence,
    open: false,
    reason,
  });
  state.interruptedDrafts.forEach(({ audience, resource }, discard) => {
    if (resource === key || realm(audience) === key) discard();
  });
  publish(state);
  return true;
}

function admit(state: ClientState, key: string, issued: number): void {
  state.accepted.set(key, Math.max(issued, state.accepted.get(key) ?? 0));
  const previous = state.denials.get(key);
  if (previous?.open === false && issued > previous.through) {
    state.denials.set(key, { ...previous, open: true });
    publish(state);
  }
}

export function discussionAvailability<T>(
  access: Access,
  resource: string,
  data: ProtectedResult<T> | undefined,
) {
  const denial = access.state.denials.get(resource);
  return {
    unavailable: denial?.open === false,
    data:
      data !== undefined &&
      denial?.open !== false &&
      data.issued > (denial?.through ?? 0)
        ? data.value
        : undefined,
  };
}

export async function readPublicDiscussion<T>(
  access: Access,
  resource: string,
  read: () => Promise<T>,
  signal: AbortSignal,
): Promise<ProtectedResult<T>> {
  const { state } = access;
  const issued = nextSequence(state);
  try {
    const value = await read();
    if (signal.aborted || issued <= (state.denials.get(resource)?.through ?? 0))
      throw new CommunityError("listDiscussion", "ACCESS_CHANGED", "rejected");
    admit(state, resource, issued);
    return { value, issued };
  } catch (error: unknown) {
    if (!signal.aborted) denyUnavailableRead(state, resource, issued, error);
    throw error;
  }
}

function protectedResult<T>(
  access: Access,
  resource: string,
  data: ProtectedResult<T> | undefined,
): T | undefined {
  return access.scope !== null &&
    data !== undefined &&
    !deniedNow(access.state, access.audience, resource) &&
    data.issued > deniedThrough(access.state, access.audience, resource)
    ? data.value
    : undefined;
}

export function protectedQuery<T>(
  access: Access,
  resource: string,
  query: UseQueryResult<ProtectedResult<T>>,
  retainOnFailure = false,
) {
  const needsFreshDetail =
    resource.startsWith("chapter:") || resource.startsWith("detail:");
  const issuedAfter = needsFreshDetail
    ? (access.state.draftReadFence[access.audience]?.issued ?? 0)
    : 0;
  return {
    data:
      (query.isError && !retainOnFailure) ||
      (query.data !== undefined && query.data.issued <= issuedAfter)
        ? undefined
        : protectedResult(access, resource, query.data),
    error: query.error,
    isError: query.isError,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    canRefetch: access.scope !== null,
    refetch: async () => {
      if (access.scope !== null) await query.refetch();
    },
  };
}

export async function readProtected<T>(
  access: Access,
  resource: string,
  operation: CommunityRequest,
  read: () => Promise<T>,
  signal: AbortSignal,
): Promise<ProtectedResult<T>> {
  const { state, audience, client, scope } = access;
  const owns = () =>
    !signal.aborted &&
    scope !== null &&
    currentScope(client, state, audience) === scope;
  const accessChanged = () =>
    new CommunityError(operation, "ACCESS_CHANGED", "not-dispatched");
  if (!owns()) throw accessChanged();
  const issued = nextSequence(state);
  try {
    const value = await read();
    if (!owns() || issued <= deniedThrough(state, audience, resource))
      throw accessChanged();
    admit(state, realm(audience), issued);
    admit(state, resource, issued);
    return { value, issued };
  } catch (error: unknown) {
    if (!owns()) throw accessChanged();
    if (isDenial(error)) denyCommandAuthority(state, audience, issued, error);
    denyUnavailableRead(state, resource, issued, error);
    throw error;
  }
}

function denyUnavailableRead(
  state: ClientState,
  resource: string,
  issued: number,
  error: unknown,
): void {
  if (
    error instanceof CommunityError &&
    error.code === "COMMUNITY_UNAVAILABLE" &&
    deny(state, resource, issued)
  ) {
    releaseInputs(state, (pending) => pending.meta.view === resource);
  }
}

function releaseInputs(
  state: ClientState,
  matches: (attempt: Attempt) => boolean,
): void {
  for (const attempt of state.attempts.values()) {
    if (matches(attempt)) {
      attempt.invoke = null;
      attempt.matches = null;
      delete attempt.resolutionOutcome;
    }
  }
}

function denyCommandAuthority(
  state: ClientState,
  audience: Audience,
  issued: number,
  error: CommunityError,
): void {
  if (error.code === "UNAUTHORIZED") {
    const viewerDenied = deny(state, realm("viewer"), issued, "UNAUTHORIZED");
    const adminDenied = deny(state, realm("admin"), issued, "UNAUTHORIZED");
    releaseInputs(state, ({ meta }) =>
      isAdminOperation(meta.operation) ? adminDenied : viewerDenied,
    );
  } else if (deny(state, realm(audience), issued, "FORBIDDEN")) {
    releaseInputs(
      state,
      ({ meta }) => (audience === "admin") === isAdminOperation(meta.operation),
    );
  }
}

function commandResource(
  audience: Audience,
  target: { commentId?: string | undefined; reportId?: string | undefined },
  view: string,
): string {
  if (audience === "viewer") return view;
  if (target.reportId !== undefined) return `detail:report:${target.reportId}`;
  return target.commentId === undefined
    ? view
    : `detail:comment:${target.commentId}`;
}

type CommandIntent = {
  operation: CommunityOperation;
  commentId?: string;
  reportId?: string;
  invoke: (commandId: string) => Promise<CommunityAck>;
  matches?: (ack: CommunityAck) => boolean;
  visibilityChange?: Attempt["visibilityChange"];
  resolutionOutcome?: ResolveReportsInput["outcome"];
};
type CommandAction = "send" | "retry" | "read" | "close";
type CommandOutcome = CommunityReceipt;

const sameSlot = (
  meta: PendingMeta,
  intent: CommandIntent,
  view: string,
): boolean =>
  meta.operation === intent.operation &&
  meta.commentId === intent.commentId &&
  meta.reportId === intent.reportId &&
  (isAdminOperation(intent.operation) || meta.view === view);

function ownsAttempt(
  meta: PendingMeta,
  audience: Audience,
  view: string,
): boolean {
  if ((audience === "admin") !== isAdminOperation(meta.operation)) return false;
  return (
    meta.view === view ||
    (audience === "admin" &&
      (view === "admin" || commandResource(audience, meta, meta.view) === view))
  );
}

function receiptMatches(attempt: Attempt, result: CommunityReceipt): boolean {
  const meta = attempt.meta;
  if (result.state === "committed") {
    const { ack } = result;
    return (
      ack.commandId === meta.commandId &&
      ack.operation === meta.operation &&
      (meta.commentId === undefined || ack.commentId === meta.commentId) &&
      (meta.reportId === undefined || ack.reportId === meta.reportId) &&
      (attempt.matches?.(ack) ?? true)
    );
  }
  return (
    result.commandId === meta.commandId &&
    (result.state === "unconfirmed" || result.operation === meta.operation)
  );
}

export function useCommunityCommands(
  audience: Audience,
  view: string,
  invalidate: (
    client: QueryClient,
    meta: PendingMeta,
    ack?: CommunityAck,
    visibilityChange?: Attempt["visibilityChange"],
    adminScope?: string | null,
  ) => void,
) {
  const access = useCommunityAccess(audience);
  const { state, client, scope } = access;
  const owner = useMemo(
    () => ({ key: `${scope ?? ""}:${view}` }),
    [scope, view],
  );
  const mounted = useRef<typeof owner | null>(null);
  useLayoutEffect(() => {
    mounted.current = owner;
    state.viewers.set(owner.key, (state.viewers.get(owner.key) ?? 0) + 1);
    return () => {
      mounted.current = null;
      const count = (state.viewers.get(owner.key) ?? 1) - 1;
      if (count > 0) {
        state.viewers.set(owner.key, count);
      } else {
        state.viewers.delete(owner.key);
        releaseInputs(
          state,
          (attempt) =>
            attempt.meta.view === view &&
            (audience === "admin") === isAdminOperation(attempt.meta.operation),
        );
      }
    };
  }, [audience, owner, state, view]);
  const owns = () =>
    scope !== null && currentScope(client, state, audience) === scope;
  const assertAccess = (
    operation: CommunityRequest,
    action: CommandAction,
    resource = view,
  ) => {
    const isDomainWrite = action === "send" || action === "retry";
    if (
      !owns() ||
      deniedNow(state, audience, realm(audience)) ||
      (isDomainWrite &&
        (deniedNow(state, audience, view) ||
          deniedNow(state, audience, resource))) ||
      mounted.current !== owner
    ) {
      throw new CommunityError(operation, "ACCESS_CHANGED", "not-dispatched");
    }
    if (!navigator.onLine)
      throw new CommunityError(operation, "OFFLINE", "not-dispatched");
  };
  const settle = (attempt: Attempt) => {
    if (state.attempts.get(attempt.meta.commandId) !== attempt) return;
    state.attempts.delete(attempt.meta.commandId);
    persist(state);
    publish(state);
  };

  const mutation = useMutation({
    retry: false,
    networkMode: "always",
    gcTime: 0,
    mutationFn: async (key: string): Promise<CommandOutcome> => {
      const attempt = state.attempts.get(key);
      const action = attempt?.action;
      if (attempt === undefined || action === undefined || action === null)
        throw new CommunityError(
          "getReceipt",
          "ACCESS_CHANGED",
          "not-dispatched",
        );
      const operation = attempt.meta.operation;
      const resource = commandResource(audience, attempt.meta, view);
      const issued = nextSequence(state);
      try {
        assertAccess(operation, action, resource);
        let receipt: CommunityReceipt;
        if (action === "read") {
          receipt = await communityApi.getReceipt(key);
        } else if (action === "close") {
          attempt.closing = true;
          receipt = await communityApi.closeAttempt(key, { operation });
        } else {
          const invoke = attempt.invoke;
          if (invoke === null)
            throw new CommunityError(
              operation,
              "ACCESS_CHANGED",
              "not-dispatched",
            );
          attempt.checked = false;
          receipt = { state: "committed", ack: await invoke(key) };
        }
        const denied =
          action === "read" || action === "close"
            ? deniedThrough(state, audience, realm(audience))
            : Math.max(
                deniedThrough(state, audience, view),
                deniedThrough(state, audience, resource),
              );
        if (!owns() || issued <= denied) {
          throw new CommunityError(operation, "ACCESS_CHANGED", "uncertain");
        }
        if (!receiptMatches(attempt, receipt))
          throw new CommunityError(operation, "INVALID_RESPONSE", "uncertain");
        const recoveredReport =
          action === "read" &&
          audience === "viewer" &&
          receipt.state === "committed" &&
          receipt.ack.operation === "fileReport";
        if (receipt.state === "unconfirmed") {
          attempt.checked = true;
          if (attempt.meta.closureNeedsRead === true) {
            delete attempt.meta.closureNeedsRead;
            persist(state);
          }
        } else {
          if (
            audience === "viewer" &&
            receipt.state === "committed" &&
            receipt.ack.operation === "fileReport"
          ) {
            state.confirmedReports.clear();
            state.confirmedReports.set(attempt.meta.view, receipt.ack);
          }
          // An exact report receipt remains authoritative when the same Work
          // remounts again while its read is in flight.
          if (mounted.current === owner || recoveredReport) {
            settle(attempt);
          }
          invalidate(
            client,
            attempt.meta,
            receipt.state === "committed" ? receipt.ack : undefined,
            attempt.visibilityChange,
            deniedNow(state, "admin", realm("admin"))
              ? null
              : currentScope(client, state, "admin"),
          );
        }
        if (mounted.current !== owner && !recoveredReport) {
          throw new CommunityError(operation, "ACCESS_CHANGED", "uncertain");
        }
        return receipt;
      } catch (error: unknown) {
        if (!owns())
          throw new CommunityError(operation, "ACCESS_CHANGED", "uncertain");
        if (
          isDenial(error) &&
          (error.code === "UNAUTHORIZED" || audience === "admin")
        ) {
          denyCommandAuthority(state, audience, issued, error);
        }
        if (error instanceof CommunityError) {
          const earlierWriteMayCommit =
            action === "retry" && !attempt.rolledBack;
          if (action === "close" && error.certainty === "rolled-back") {
            attempt.meta.closureNeedsRead = true;
            persist(state);
          }
          if (action === "send" || action === "retry") {
            if (error.certainty === "rolled-back" && !earlierWriteMayCommit)
              attempt.rolledBack = true;
            if (error.certainty === "uncertain") attempt.rolledBack = false;
            if (
              audience === "viewer" &&
              error.code === "COMMUNITY_UNAVAILABLE"
            ) {
              if (attempt.meta.commentId === undefined) {
                denyUnavailableRead(state, resource, issued, error);
                for (const prefix of [
                  communityKeys.publicDiscussions,
                  communityKeys.viewerDiscussions,
                ]) {
                  void client.cancelQueries({
                    queryKey: [...prefix, resource],
                  });
                }
              } else {
                suppressDiscussionComment(
                  client,
                  new Set([resource]),
                  attempt.meta.commentId,
                );
              }
            }
          }
          if (
            error.code === "COMMUNITY_COMMAND_MISMATCH" ||
            (earlierWriteMayCommit && error.code === "COMMUNITY_STALE")
          ) {
            attempt.invoke = null;
          }
          if (
            (action === "send" && error.certainty === "not-dispatched") ||
            ((action === "send" || action === "retry") &&
              error.certainty === "rejected" &&
              error.code !== "COMMUNITY_COMMAND_MISMATCH" &&
              (!earlierWriteMayCommit ||
                error.code === "COMMUNITY_COMMAND_CLOSED"))
          ) {
            settle(attempt);
          }
          if (
            error.code === "COMMUNITY_COMMAND_CLOSED" ||
            error.code === "COMMUNITY_STALE" ||
            error.code === "COMMUNITY_REPORT_ACTIVE" ||
            error.code === "COMMUNITY_UNAVAILABLE"
          ) {
            invalidate(client, attempt.meta);
          }
          if (earlierWriteMayCommit && error.certainty === "rolled-back")
            throw new CommunityError(
              operation,
              error.code,
              "uncertain",
              error.status,
            );
        }
        throw error;
      } finally {
        attempt.action = null;
        publish(state);
      }
    },
  });

  async function start(intent: CommandIntent): Promise<CommandOutcome> {
    assertAccess(
      intent.operation,
      "send",
      commandResource(audience, intent, view),
    );
    const binding = state.binding;
    if (binding === null)
      throw new CommunityError(
        intent.operation,
        "ACCESS_CHANGED",
        "not-dispatched",
      );
    if (
      [...state.attempts.values()].some(({ meta }) =>
        sameSlot(meta, intent, view),
      )
    ) {
      throw new CommunityError(
        intent.operation,
        "PENDING_COMMAND",
        "not-dispatched",
      );
    }
    const key = crypto.randomUUID();
    const parsedMeta = pendingMetaSchema.safeParse({
      actor: binding.actor,
      generation: binding.generation,
      commandId: key,
      operation: intent.operation,
      view,
      ...(intent.commentId === undefined
        ? {}
        : { commentId: intent.commentId }),
      ...(intent.reportId === undefined ? {} : { reportId: intent.reportId }),
    });
    if (!parsedMeta.success)
      throw new CommunityError(
        intent.operation,
        "LOCAL_VALIDATION",
        "not-dispatched",
      );
    state.attempts.set(key, {
      meta: parsedMeta.data,
      invoke: intent.invoke,
      matches: intent.matches ?? null,
      checked: false,
      action: "send",
      closing: false,
      rolledBack: false,
      ...(intent.visibilityChange === undefined
        ? {}
        : { visibilityChange: intent.visibilityChange }),
      ...(intent.resolutionOutcome === undefined
        ? {}
        : { resolutionOutcome: intent.resolutionOutcome }),
    });
    persist(state);
    publish(state);
    return mutation.mutateAsync(key);
  }

  async function recover(
    key: string,
    action: Exclude<CommandAction, "send">,
  ): Promise<CommandOutcome> {
    const attempt = state.attempts.get(key);
    if (attempt === undefined || !ownsAttempt(attempt.meta, audience, view)) {
      throw new CommunityError(
        "getReceipt",
        "ACCESS_CHANGED",
        "not-dispatched",
      );
    }
    assertAccess(
      attempt.meta.operation,
      action,
      commandResource(audience, attempt.meta, view),
    );
    if (
      attempt.action !== null ||
      (action === "close" && attempt.meta.closureNeedsRead === true) ||
      (action === "retry" &&
        (!attempt.checked || attempt.invoke === null || attempt.closing))
    ) {
      throw new CommunityError(
        attempt.meta.operation,
        "PENDING_COMMAND",
        "not-dispatched",
      );
    }
    attempt.action = action;
    publish(state);
    return mutation.mutateAsync(key);
  }

  return {
    scope: communityScope(access, view),
    confirmedReport:
      audience === "viewer" && communityScope(access, view) !== null
        ? state.confirmedReports.get(view)
        : undefined,
    start,
    readReceipt: (key: string) => recover(key, "read"),
    closeAttempt: (key: string) => recover(key, "close"),
    retry: (key: string) => recover(key, "retry"),
    pending:
      communityScope(access, realm(audience)) === null
        ? []
        : [...state.attempts.values()]
            .filter(({ meta }) => ownsAttempt(meta, audience, view))
            .map(
              ({
                meta,
                action,
                checked,
                invoke,
                closing,
                rolledBack,
                resolutionOutcome,
              }) => ({
                commandId: meta.commandId,
                operation: meta.operation,
                commentId: meta.commentId,
                reportId: meta.reportId,
                resolutionOutcome:
                  meta.view === view ? resolutionOutcome : undefined,
                busy: action !== null,
                sending: action === "send",
                retrying: action === "retry",
                rolledBack,
                closureNeedsRead: meta.closureNeedsRead === true,
                canRetry:
                  action === null && checked && invoke !== null && !closing,
              }),
            ),
  };
}

function interruptedSession(client: QueryClient): number | null {
  const session = client.getQueryState(AUTH_SESSION_QUERY_KEY);
  if (session?.status !== "error") return null;
  const { statusCode } = getApiError(session.error);
  return statusCode === 0 ||
    statusCode === 429 ||
    (statusCode >= 500 && statusCode < 600)
    ? session.errorUpdatedAt
    : null;
}

function fenceInterruptedReads(
  client: QueryClient,
  state: ClientState,
  audience: Audience,
  errorUpdatedAt: number,
): void {
  if (state.draftReadFence[audience]?.errorUpdatedAt === errorUpdatedAt) return;
  state.draftReadFence[audience] = {
    errorUpdatedAt,
    issued: nextSequence(state),
  };
  void client.invalidateQueries({
    queryKey:
      audience === "admin"
        ? communityKeys.moderationDetails
        : communityKeys.viewerDiscussions,
    predicate: ({ queryKey }) =>
      audience === "admin" ||
      (typeof queryKey[2] === "string" && queryKey[2].startsWith("chapter:")),
    refetchType: "none",
  });
  if (audience === "admin") {
    void client.invalidateQueries({
      queryKey: communityKeys.moderationQueues,
      refetchType: "none",
    });
  }
}

export function discardInterruptedDrafts(
  client: QueryClient,
  resource: string,
): void {
  clients.get(client)?.interruptedDrafts.forEach((owner, discard) => {
    if (owner.resource === resource) discard();
  });
}

export function discardInterruptedChapterDraft(client: QueryClient): void {
  // A denied descriptor cannot supply the Chapter UUID. Its mounted route
  // identifies the one Chapter draft interrupted at this URL.
  clients.get(client)?.interruptedDrafts.forEach((owner, discard) => {
    if (
      owner.resource.startsWith("chapter:") &&
      owner.url === window.location.href
    )
      discard();
  });
}

const historyListeners = new Set<() => void>();
let stopWatchingHistory: (() => void) | undefined;

function watchDraftNavigation(onChange: () => void): () => void {
  const navigation: unknown = Reflect.get(window, "navigation");
  if (navigation instanceof EventTarget) {
    navigation.addEventListener("currententrychange", onChange);
    return () => {
      navigation.removeEventListener("currententrychange", onChange);
    };
  }
  if (stopWatchingHistory === undefined) {
    // Observe Next's existing history methods while interrupted drafts exist.
    // A push/replace does not dispatch popstate.
    const history = window.history;
    const watch = (method: "pushState" | "replaceState") => {
      const property = Object.getOwnPropertyDescriptor(history, method);
      const navigate = history[method].bind(history);
      const wrapped: History["pushState"] = (...args) => {
        navigate(...args);
        historyListeners.forEach((listener) => {
          listener();
        });
      };
      history[method] = wrapped;
      return () => {
        if (history[method] !== wrapped) return;
        if (property === undefined) Reflect.deleteProperty(history, method);
        else Object.defineProperty(history, method, property);
      };
    };
    const restorePush = watch("pushState");
    const restoreReplace = watch("replaceState");
    stopWatchingHistory = () => {
      restorePush();
      restoreReplace();
    };
  }
  historyListeners.add(onChange);
  return () => {
    historyListeners.delete(onChange);
    if (historyListeners.size === 0) {
      stopWatchingHistory?.();
      stopWatchingHistory = undefined;
    }
  };
}

export function createInterruptedDraftState<T>() {
  type Snapshot = {
    scope: string;
    value: T;
    url: string;
    after: number;
    discard: () => void;
  };
  const byClient = new WeakMap<QueryClient, Map<string, Snapshot>>();
  return function useInterruptedDraftState(
    audience: Audience,
    key: string | null,
    initial: () => T,
    resource?: string,
  ): [T, (change: SetStateAction<T>) => void, boolean] {
    const client = useQueryClient();
    const state = key === null ? undefined : stateFor(client);
    const scope =
      state === undefined ||
      (resource !== undefined && deniedNow(state, audience, resource)) ||
      deniedNow(state, audience, realm(audience))
        ? null
        : currentScope(client, state, audience);
    const saved = key === null ? undefined : byClient.get(client)?.get(key);
    const canRestore =
      state !== undefined &&
      saved !== undefined &&
      saved.scope === scope &&
      state.lastSessionRead > saved.after &&
      saved.url === window.location.href;
    const [restored] = useState(canRestore);
    const [value, setValue] = useState(() =>
      canRestore ? saved.value : initial(),
    );
    const committed = useRef(value);
    useLayoutEffect(() => {
      committed.current = value;
    }, [value]);
    useLayoutEffect(() => {
      if (restored && key !== null) byClient.get(client)?.get(key)?.discard();
    }, [client, key, restored]);
    useLayoutEffect(() => {
      if (state === undefined || key === null || scope === null) return;
      const url = window.location.href;
      return () => {
        const errorUpdatedAt = interruptedSession(client);
        if (
          errorUpdatedAt === null ||
          currentScope(client, state, audience) !== scope ||
          deniedNow(state, audience, realm(audience)) ||
          (resource !== undefined && deniedNow(state, audience, resource)) ||
          window.location.href !== url
        )
          return;

        let drafts = byClient.get(client);
        if (drafts === undefined) {
          drafts = new Map();
          byClient.set(client, drafts);
        }
        const slots = drafts;
        slots.get(key)?.discard();
        const unwatch = watchDraftNavigation(() => {
          if (window.location.href !== url) discard();
        });
        const discard = () => {
          slots.delete(key);
          state.interruptedDrafts.delete(discard);
          window.removeEventListener("popstate", discard);
          window.removeEventListener("pagehide", discard);
          unwatch();
        };
        fenceInterruptedReads(client, state, audience, errorUpdatedAt);
        slots.set(key, {
          scope,
          value: committed.current,
          url,
          discard,
          after: state.sequence,
        });
        state.interruptedDrafts.set(discard, {
          audience,
          resource: resource ?? key,
          url,
        });
        window.addEventListener("popstate", discard);
        window.addEventListener("pagehide", discard);
      };
    }, [client, state, audience, key, resource, scope]);
    return [value, setValue, restored];
  };
}

export function refreshDiscussions(
  client: QueryClient,
  targetIdentity: string,
): void {
  void client.invalidateQueries({
    queryKey: [...communityKeys.publicDiscussions, targetIdentity],
  });
  void client.invalidateQueries({
    queryKey: [...communityKeys.viewerDiscussions, targetIdentity],
  });
}

type DiscussionPage = PublicDiscussionPage | ViewerDiscussionPage;

function withoutDiscussionComment<
  Row extends PublicDiscussionPage["items"][number],
>(
  page: Omit<PublicDiscussionPage, "items"> & { items: Row[] },
  commentId: string,
) {
  return { ...page, items: page.items.filter(({ id }) => id !== commentId) };
}

export async function readDiscussionPage<T extends DiscussionPage>(
  access: Access,
  operation: "listDiscussion" | "listViewerDiscussion",
  read: () => Promise<T>,
): Promise<T> {
  const excluded = new Set<string>();
  access.state.discussionReads.add(excluded);
  try {
    const page = await read();
    if (excluded.size > 0 && page.items.some(({ id }) => excluded.has(id)))
      throw new CommunityError(operation, "ACCESS_CHANGED", "rejected");
    return page;
  } finally {
    access.state.discussionReads.delete(excluded);
  }
}

export function suppressDiscussionComment(
  client: QueryClient,
  targets: ReadonlySet<string>,
  commentId: string,
): void {
  // A first load can already be in progress without any cached target metadata.
  for (const read of stateFor(client).discussionReads) read.add(commentId);

  for (const prefix of [
    communityKeys.publicDiscussions,
    communityKeys.viewerDiscussions,
  ]) {
    const cached = client.getQueriesData<ProtectedResult<DiscussionPage>>({
      queryKey: prefix,
    });
    const affectedTargets = new Set(targets);
    for (const [key, page] of cached) {
      if (
        typeof key[2] === "string" &&
        page?.value.items.some(({ id }) => id === commentId)
      ) {
        affectedTargets.add(key[2]);
      }
    }
    for (const identity of affectedTargets) {
      const filter = { queryKey: [...prefix, identity] };
      // Cancellation can revert the fetch snapshot, so scrub after cancelling.
      void client.cancelQueries(filter);
      client.setQueriesData<ProtectedResult<DiscussionPage>>(filter, (page) =>
        page?.value.items.some(({ id }) => id === commentId)
          ? {
              ...page,
              value: withoutDiscussionComment(page.value, commentId),
            }
          : page,
      );
    }
  }
}
