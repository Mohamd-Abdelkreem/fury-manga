import type { QueryClient } from "@tanstack/react-query";

import {
  readerScopeKey,
  readerSessionScopeOf,
  readerSessionStartsNewScope,
  type ReaderScope,
  type ReaderSessionScope,
} from "./reader.keys";

/**
 * The reasons a protected read can be refused for good.
 *
 * An account denial says the caller may not read protected content at all, and a
 * content denial says the Chapter is not available to this account. Every other
 * answer of the server is a recoverable outcome of that one read: a rate limit, an
 * unavailable service, a conflict and a network failure keep the known content and
 * never close a scope.
 */
export type ReaderDenialKind = "account" | "content";

/**
 * The access state of one scope in one session. A confirmed denial stays until a
 * newer matching authoritative read recovers it.
 */
export type ReaderAccessSnapshot = Readonly<{
  pending: boolean;
  denied: boolean;
  denial: ReaderDenialKind | null;
}>;

/**
 * The value a server render uses for a reader scope. It authorizes nothing and
 * carries no private state, so a page never leaks a personal answer into its HTML,
 * and it is the same on every render, so the hydration matches it.
 */
export const readerServerAccessSnapshot: ReaderAccessSnapshot = Object.freeze({
  pending: false,
  denied: false,
  denial: null,
});

/**
 * The ticket of one read. The order compares the reads of one scope with each
 * other, and the session scope fences the reads of a former session.
 */
export type ReaderReadTicket = Readonly<{
  order: number;
  sessionScope: ReaderSessionScope;
}>;

type ReaderScopeState = {
  key: string;
  /** The newest order that was issued for this scope. */
  issued: number;
  /** The newest order that was accepted for this scope. */
  accepted: number;
  /** The reads of this scope that have not settled yet. */
  pending: Map<number, ReaderSessionScope>;
  denial: ReaderDenialKind | null;
  deniedScope: ReaderSessionScope | null;
  /** Reads issued through this denial remain retired after authoritative recovery. */
  deniedThrough: number;
  snapshots: Map<ReaderSessionScope, ReaderAccessSnapshot>;
  listeners: Set<() => void>;
};

type ReaderClientState = {
  sequence: number;
  scopes: Map<string, ReaderScopeState>;
  identity: string | null;
  generation: number;
  sessionScope: ReaderSessionScope;
};

const clientStates = new WeakMap<QueryClient, ReaderClientState>();

const clientState = (client: QueryClient): ReaderClientState => {
  const existing = clientStates.get(client);
  if (existing !== undefined) return existing;
  const created: ReaderClientState = {
    sequence: 0,
    scopes: new Map(),
    identity: null,
    generation: 0,
    sessionScope: readerSessionScopeOf(null, 0),
  };
  clientStates.set(client, created);
  return created;
};

const scopeState = (
  client: QueryClient,
  scope: ReaderScope,
): ReaderScopeState => {
  const state = clientState(client);
  const key = readerScopeKey(scope);
  const existing = state.scopes.get(key);
  if (existing !== undefined) return existing;
  const created: ReaderScopeState = {
    key,
    issued: 0,
    accepted: 0,
    pending: new Map(),
    denial: null,
    deniedScope: null,
    deniedThrough: 0,
    snapshots: new Map(),
    listeners: new Set(),
  };
  state.scopes.set(key, created);
  return created;
};

const invalidateSnapshots = (state: ReaderScopeState): void => {
  state.snapshots.clear();
};

const notify = (state: ReaderScopeState): void => {
  for (const listener of [...state.listeners]) listener();
};

const settle = (state: ReaderScopeState, ticket: ReaderReadTicket): void => {
  state.pending.delete(ticket.order);
};

/**
 * The session scope of the client for the identity the central auth session holds.
 *
 * The identity is the identity of the one central auth session, so the reader keeps
 * no second auth store. The scope advances whenever the identity itself changes, so
 * a sign-out, a sign-in and a different account each start a new private scope and
 * the data of a former actor is never inherited by the new one.
 */
export const readerSessionScopeFor = (
  client: QueryClient,
  identity: string | null,
): ReaderSessionScope => {
  const state = clientState(client);
  if (state.identity !== identity) {
    state.identity = identity;
    state.generation += 1;
    state.sessionScope = readerSessionScopeOf(identity, state.generation);
  }
  return state.sessionScope;
};

/**
 * The scope of the session the client currently holds.
 */
export const readerSessionScope = (client: QueryClient): ReaderSessionScope =>
  clientState(client).sessionScope;

/**
 * The ticket of one read. It is issued before the request leaves, so the reply of
 * that read can be told apart from the reply of a later read of the same scope.
 */
export const issueReaderRead = (
  client: QueryClient,
  scope: ReaderScope,
  sessionScope: ReaderSessionScope,
): ReaderReadTicket => {
  const state = scopeState(client, scope);
  const order = ++clientState(client).sequence;
  state.issued = order;
  state.pending.set(order, sessionScope);
  invalidateSnapshots(state);
  notify(state);
  return { order, sessionScope };
};

/**
 * A reply is accepted only while it belongs to the current session scope and is the
 * newest reply for that scope.
 *
 * A denial keeps the reads that were issued before it out, so an older success, a
 * cached write, a reset, a remount and an old completion never reopen a denied
 * scope.
 */
export const acceptReaderRead = (
  client: QueryClient,
  scope: ReaderScope,
  ticket: ReaderReadTicket,
): boolean => {
  const state = scopeState(client, scope);
  settle(state, ticket);
  const accepted =
    !readerSessionStartsNewScope(
      ticket.sessionScope,
      readerSessionScope(client),
    ) &&
    ticket.order > state.deniedThrough &&
    ticket.order >= state.accepted;
  if (accepted) state.accepted = ticket.order;
  invalidateSnapshots(state);
  notify(state);
  return accepted;
};

/** Resource success settles its own read without advancing descriptor authority. */
export const acceptReaderResourceRead = (
  client: QueryClient,
  scope: ReaderScope,
  ticket: ReaderReadTicket,
): boolean => {
  const state = scopeState(client, scope);
  settle(state, ticket);
  const accepted =
    !readerSessionStartsNewScope(
      ticket.sessionScope,
      readerSessionScope(client),
    ) &&
    ticket.order > state.deniedThrough &&
    !(state.deniedScope === ticket.sessionScope && state.denial !== null);
  invalidateSnapshots(state);
  notify(state);
  return accepted;
};

/**
 * Records a refusal of a scope. The refusal survives a remount, a cache reset and
 * a later transient failure, so an older success cannot silently reopen a denied
 * scope.
 *
 * A refusal that is not a denial of the access of the account keeps its own
 * meaning and never closes the scope, so a recoverable failure leaves the known
 * content of that scope in place.
 */
export const observeReaderDenial = (
  client: QueryClient,
  scope: ReaderScope,
  kind: ReaderDenialKind | null,
  ticket: ReaderReadTicket,
): void => {
  const state = scopeState(client, scope);
  settle(state, ticket);
  if (
    kind !== null &&
    !readerSessionStartsNewScope(
      ticket.sessionScope,
      readerSessionScope(client),
    ) &&
    ticket.order >= state.accepted
  ) {
    state.denial = kind;
    state.deniedScope = ticket.sessionScope;
    state.deniedThrough = state.issued;
  }
  invalidateSnapshots(state);
  notify(state);
};

/**
 * Recovers a denied scope with an authoritative read. Only a read that is newer
 * than the recorded denial and that belongs to the same session can recover it, so
 * an older matching answer never reopens a scope that a newer refusal closed.
 */
export const recoverReaderScope = (
  client: QueryClient,
  scope: ReaderScope,
  ticket: ReaderReadTicket,
): boolean => {
  const state = scopeState(client, scope);
  if (state.deniedScope === null) return false;
  if (state.deniedScope !== ticket.sessionScope) return false;
  if (ticket.order <= state.deniedThrough) return false;
  state.denial = null;
  state.deniedScope = null;
  invalidateSnapshots(state);
  notify(state);
  return true;
};

/**
 * The access state of a scope in one session. A scope without a denial of that
 * session is neither pending nor denied for it, so the denial of a former session
 * is never inherited.
 */
export const readerAccessSnapshot = (
  client: QueryClient,
  scope: ReaderScope,
  sessionScope: ReaderSessionScope,
): ReaderAccessSnapshot => {
  const state = scopeState(client, scope);
  const cached = state.snapshots.get(sessionScope);
  if (cached !== undefined) return cached;
  const denied = state.deniedScope === sessionScope && state.denial !== null;
  const snapshot: ReaderAccessSnapshot = Object.freeze({
    pending: [...state.pending.values()].some(
      (pendingSession) => pendingSession === sessionScope,
    ),
    denied,
    denial: denied ? state.denial : null,
  });
  state.snapshots.set(sessionScope, snapshot);
  return snapshot;
};

/**
 * Subscribes to the access state of a scope, so a consumer follows a refusal that
 * arrives after its read and the recovery of a newer read of that scope.
 */
export const subscribeReaderAccess = (
  client: QueryClient,
  scope: ReaderScope,
  listener: () => void,
): (() => void) => {
  const state = scopeState(client, scope);
  state.listeners.add(listener);
  return () => {
    state.listeners.delete(listener);
  };
};

/**
 * The reason a refused read carries. The status is read instead of the code
 * because an intermediary may rename the code without changing what the answer
 * means.
 *
 * A rate limit, an unavailable service, a conflict, a rejected request and a
 * network failure are not denials of the access, so they keep the scope open.
 */
export const readerDenialKind = (
  statusCode: number,
): ReaderDenialKind | null => {
  if (statusCode === 401) return "account";
  if (statusCode === 403) return "account";
  if (statusCode === 404) return "content";
  return null;
};

/**
 * The reason a refused read of the content of a Chapter closes the access to that
 * Chapter.
 *
 * A refusal of the account closes it, because the account may no longer read the
 * Chapter at all. A missing page and an unavailable service are failures of that
 * one read: they stay retryable and never close the Chapter.
 */
export const readerAccountDenial = (
  statusCode: number,
): ReaderDenialKind | null => {
  if (statusCode === 401) return "account";
  if (statusCode === 403) return "account";
  return null;
};
