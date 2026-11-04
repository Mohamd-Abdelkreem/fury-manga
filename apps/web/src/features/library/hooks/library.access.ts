import type { AuthUserData } from "@fury/contracts";
import type { QueryClient } from "@tanstack/react-query";

import { AUTH_SESSION_QUERY_KEY } from "@/features/auth/hooks/auth.hooks";

import {
  libraryDenialKind,
  type LibraryDenialKind,
} from "../model/library.errors";
import {
  isEligibleLibraryState,
  libraryOwnsUnavailableRelation,
  librarySessionScopeOf,
  librarySessionStartsNewScope,
  type LibraryCommandChange,
  type LibraryCommandOutcome,
  type LibraryCommandState,
  type LibrarySessionScope,
} from "../model/library.state";

export type LibraryScopeKind =
  "list" | "summary" | "work-state" | "public-rating";

export type LibraryScope = Readonly<{
  kind: LibraryScopeKind;
  identity: string;
}>;

export const libraryScope = (
  kind: LibraryScopeKind,
  identity = "",
): LibraryScope => ({ kind, identity });

const scopeKey = (scope: LibraryScope): string =>
  `${scope.kind}:${scope.identity}`;

/**
 * The session of the client as the consumer sees it. The scope names the personal
 * scope of the current session and the flag tells whether that session holds an
 * account.
 */
export type LibrarySessionSnapshot = Readonly<{
  scope: LibrarySessionScope;
  authenticated: boolean;
}>;

/**
 * The value a server render uses for the session. It holds no account, so a public
 * page never leaks a personal answer into its HTML, and it is the same on every
 * render, so the hydration matches it.
 */
export const libraryServerSessionSnapshot: LibrarySessionSnapshot =
  Object.freeze({
    scope: "anonymous:0",
    authenticated: false,
  });

export type LibraryAccessSnapshot = Readonly<{
  revision: number;
  denied: boolean;
  denialKind: LibraryDenialKind | null;
  /**
   * The removal of the relation of this Work is eligible. A newer authoritative
   * answer of the current session proved that the account still owns the relation of
   * a Work that is not available any more, so the removal may be dispatched even
   * though the scope keeps its relation conflict.
   *
   * It is the eligibility of that one action. It never opens the scope itself, so the
   * creation of a relation, a rating and a restore stay closed.
   */
  removalEligible: boolean;
  sessionScope: LibrarySessionScope;
}>;

/**
 * The value a server render uses for a library scope. It authorizes nothing and
 * carries no personal state, so a public page never leaks a personal answer into its
 * HTML, and it is the same on every render, so the hydration matches it.
 */
export const libraryServerAccessSnapshot: LibraryAccessSnapshot = Object.freeze(
  {
    revision: 0,
    denied: false,
    denialKind: null,
    removalEligible: false,
    sessionScope: "anonymous",
  },
);

type ScopeState = {
  /** The key of the scope, so the scopes of one Work can be found again. */
  key: string;
  /** The identity the scope uses, which is the slug for a scope by the slug. */
  identity: string;
  issued: number;
  accepted: number;
  deniedThrough: number;
  deniedScope: LibrarySessionScope | null;
  denialKind: LibraryDenialKind | null;
  /**
   * The removal of the relation of this Work is eligible, and the session that
   * established it. A newer denial of the scope takes it away again.
   */
  removalEligible: boolean;
  removalScope: LibrarySessionScope | null;
  /** The Work this scope belongs to, once a read has told the client. */
  workId: string | null;
  /** The kind of the scope, so a public resource is never denied by an account. */
  kind: LibraryScopeKind;
  revision: number;
  snapshot: LibraryAccessSnapshot;
  listeners: Set<() => void>;
};

type ClientAccess = {
  scopes: Map<string, ScopeState>;
  /**
   * The order of the reads of the client. Every read of every scope takes the next
   * order, so the dispatch order and the denial order are comparable across the two
   * representations of one Work.
   */
  sequence: number;
  /** The account denial of the client, which every personal scope inherits. */
  accountDenial: Readonly<{
    scope: LibrarySessionScope;
    kind: LibraryDenialKind;
  }> | null;
  /** The scopes that belong to one Work, so a denial and a recovery reach both. */
  workScopes: Map<string, Set<string>>;
};

const clients = new WeakMap<QueryClient, ClientAccess>();

const accessFor = (client: QueryClient): ClientAccess => {
  const existing = clients.get(client);
  if (existing !== undefined) return existing;
  const created: ClientAccess = {
    scopes: new Map(),
    sequence: 0,
    accountDenial: null,
    workScopes: new Map(),
  };
  clients.set(client, created);
  return created;
};

/**
 * The account denial a personal scope inherits when it is opened. A public resource
 * never inherits it, and a denial of an earlier session never denies the current
 * one.
 */
const inheritedAccountDenial = (
  client: QueryClient,
  scope: LibraryScope,
): LibraryDenialKind | null => {
  const access = accessFor(client);
  const inherited =
    scope.kind !== "public-rating" ? access.accountDenial : null;
  if (inherited === null) return null;
  return inherited.scope === librarySessionScope(client)
    ? inherited.kind
    : null;
};

const scopeState = (client: QueryClient, scope: LibraryScope): ScopeState => {
  const access = accessFor(client);
  const key = scopeKey(scope);
  const existing = access.scopes.get(key);
  if (existing !== undefined) return existing;
  const sessionScope = librarySessionScope(client);
  // A personal scope inherits the account denial of the client, so a scope that is
  // opened after the denial is denied as well. The first snapshot of that scope says
  // so, because a consumer that mounts later must not see an open scope.
  const inherited = inheritedAccountDenial(client, scope);
  const created: ScopeState = {
    key,
    identity: scope.identity,
    issued: 0,
    accepted: 0,
    deniedThrough: inherited === null ? 0 : access.sequence,
    deniedScope: inherited === null ? null : sessionScope,
    denialKind: inherited,
    removalEligible: false,
    removalScope: null,
    workId: null,
    kind: scope.kind,
    revision: 0,
    snapshot: {
      revision: 0,
      denied: inherited !== null,
      denialKind: inherited,
      removalEligible: false,
      sessionScope,
    },
    listeners: new Set(),
  };
  access.scopes.set(key, created);
  // A scope that names the Work by its stable identity joins the group of that
  // Work as soon as the client knows the Work, even when the scope itself was
  // opened later.
  if (scope.kind === "work-state") {
    const group = access.workScopes.get(scope.identity);
    if (group !== undefined) {
      group.add(key);
      created.workId = scope.identity;
    }
  }
  return created;
};

/**
 * The strength of a denial. The account denial is the strongest one, because it
 * says that the account may not use the personal library at all, and the relation
 * denial is the weakest one, because it only says that the relation changed.
 */
const denialStrength = (kind: LibraryDenialKind): number => {
  if (kind === "account") return 3;
  if (kind === "public-parent") return 2;
  return 1;
};

/**
 * The scopes of one Work. The Work is known by its stable identity, and the scopes
 * that read it are the ones by that identity and the ones by its slug, so a denial
 * and a recovery reach both of them.
 */
const workScopeStates = (client: QueryClient, workId: string): ScopeState[] => {
  const access = accessFor(client);
  const keys = access.workScopes.get(workId);
  if (keys === undefined) return [];
  return [...keys]
    .map((key) => access.scopes.get(key))
    .filter((state): state is ScopeState => state !== undefined);
};

/**
 * The client learns which Work a scope belongs to from the answer of the server, so
 * the two representations of that Work can be denied and recovered together.
 *
 * A scope that names the Work by its stable identity is the other representation of
 * the same Work, so it joins the group as well. The group is therefore built from
 * the real association the server reported and never from the identity a scope
 * happens to use.
 */
export const rememberLibraryWork = (
  client: QueryClient,
  scope: LibraryScope,
  workId: string,
): void => {
  if (scope.kind !== "work-state") return;
  const access = accessFor(client);
  const keys = access.workScopes.get(workId) ?? new Set<string>();
  keys.add(scopeKey(scope));
  for (const other of access.scopes.values()) {
    if (other.kind !== "work-state") continue;
    if (other.identity !== workId) continue;
    keys.add(other.key);
    other.workId = workId;
  }
  access.workScopes.set(workId, keys);
  scopeState(client, scope).workId = workId;
};

const notify = (state: ScopeState, sessionScope: LibrarySessionScope): void => {
  state.revision += 1;
  state.snapshot = {
    revision: state.revision,
    denied: scopeIsDenied(state, sessionScope),
    denialKind: scopeIsDenied(state, sessionScope) ? state.denialKind : null,
    // The removal eligibility belongs to the session that established it, so the
    // scope of another account never inherits it.
    removalEligible:
      state.removalEligible && state.removalScope === sessionScope,
    sessionScope,
  };
  for (const listener of state.listeners) listener();
};

/**
 * The session of one client. The identity is the account the client currently holds
 * and the generation counts the session changes, so an ordinary refresh of the same
 * account keeps the scope while a sign-in, a logout or a different account starts a
 * new one.
 */
type ClientSession = {
  identity: string | null;
  epoch: number;
  snapshot: LibrarySessionSnapshot;
  listeners: Set<() => void>;
};

const sessions = new WeakMap<QueryClient, ClientSession>();

/**
 * A session change moves every scope and every command guard of the client to the
 * new scope, so a mounted view and a view that mounts later observe the same
 * session, and a command or a denial of the previous session cannot hold them.
 *
 * The operation of the former session is retired with the scope. Its outcome and its
 * message are removed, so the new account never sees them, and its generation is
 * advanced, so an obsolete continuation can neither settle the new scope nor
 * publish into it.
 */
const moveClientToScope = (
  client: QueryClient,
  sessionScope: LibrarySessionScope,
): void => {
  const access = clients.get(client);
  if (access !== undefined) {
    for (const state of access.scopes.values()) notify(state, sessionScope);
  }
  const guards = commandGuards.get(client);
  if (guards !== undefined) {
    for (const guard of guards.values()) {
      guard.pending = false;
      guard.uncertain = false;
      guard.uncertainGeneration = 0;
      guard.outcome = null;
      guard.message = null;
      guard.change = null;
      // The check of the former operation is retired. Its completion can no longer
      // clear a newer check, because the newer check owns the slot.
      guard.check = null;
      guard.generation += 1;
      guard.sessionScope = sessionScope;
      notifyCommand(guard, sessionScope);
    }
  }
};

/**
 * The identity the client currently holds. The central auth session owns it, so the
 * library reads the real session instead of keeping a second auth store.
 */
const currentIdentity = (client: QueryClient): string | null => {
  const session = client.getQueryData<AuthUserData | null>(
    AUTH_SESSION_QUERY_KEY,
  );
  return session?.user.id ?? null;
};

/**
 * The scope advances only when the identity itself changes. The comparison keeps an
 * ordinary same-account refresh on its current scope, while a loss, a removal, a
 * replacement and a sign-in of the same account start a new one.
 */
const advanceSessionEpoch = (
  client: QueryClient,
  session: ClientSession,
): void => {
  const identity = currentIdentity(client);
  if (identity === session.identity) return;
  session.identity = identity;
  session.epoch += 1;
  session.snapshot = {
    scope: librarySessionScopeOf(identity, session.epoch),
    authenticated: identity !== null,
  };
  moveClientToScope(client, session.snapshot.scope);
  for (const listener of session.listeners) listener();
};

/**
 * The lifecycle of the client. The observer of the query cache is registered once
 * per client, so the epoch of the session advances on an identity loss, an identity
 * change and the removal of the auth query even while every library hook is
 * unmounted, and it stays on an ordinary refresh of the same account.
 */
const sessionFor = (client: QueryClient): ClientSession => {
  const existing = sessions.get(client);
  if (existing !== undefined) return existing;
  const identity = currentIdentity(client);
  const created: ClientSession = {
    identity,
    epoch: 0,
    snapshot: {
      scope: librarySessionScopeOf(identity, 0),
      authenticated: identity !== null,
    },
    listeners: new Set(),
  };
  sessions.set(client, created);
  client.getQueryCache().subscribe(() => {
    advanceSessionEpoch(client, created);
  });
  return created;
};

/**
 * The current session of the client. The snapshot is replaced only when the epoch
 * advances, so a render that reads it is a pure read and never publishes a change of
 * its own.
 */
export const librarySessionSnapshot = (
  client: QueryClient,
): LibrarySessionSnapshot => sessionFor(client).snapshot;

/**
 * The subscription of the session. The consumer is told about an identity loss, an
 * identity change, the removal of the auth query and a sign-in of the same account,
 * and about nothing else.
 */
export const subscribeLibrarySession = (
  client: QueryClient,
  listener: () => void,
): (() => void) => {
  const session = sessionFor(client);
  session.listeners.add(listener);
  return () => {
    session.listeners.delete(listener);
  };
};

/**
 * The identity the client holds right now. The central auth session owns it and
 * answers immediately, so a command that is settled after a session change sees the
 * change at once.
 */
export const currentLibraryIdentity = (client: QueryClient): string | null =>
  currentIdentity(client);

/**
 * The live session scope of the client.
 */
export const librarySessionScope = (client: QueryClient): LibrarySessionScope =>
  librarySessionSnapshot(client).scope;

const scopeIsDenied = (
  state: ScopeState,
  sessionScope: LibrarySessionScope,
): boolean => state.deniedScope !== null && state.deniedScope === sessionScope;

export type LibraryReadTicket = Readonly<{
  order: number;
  sessionScope: LibrarySessionScope;
}>;

export const issueLibraryRead = (
  client: QueryClient,
  scope: LibraryScope,
): LibraryReadTicket => {
  const access = accessFor(client);
  const state = scopeState(client, scope);
  // Every read of the client takes the next order, so the order of a read of the
  // scope by the slug and the order of a read of the scope by the stable identity
  // can be compared with each other.
  const order = ++access.sequence;
  state.issued = order;
  return { order, sessionScope: librarySessionScope(client) };
};

/**
 * A reply is accepted only while it belongs to the current session scope and is the
 * newest reply for that scope.
 */
export const acceptLibraryRead = (
  client: QueryClient,
  scope: LibraryScope,
  value: object,
  ticket: LibraryReadTicket,
): boolean => {
  const state = scopeState(client, scope);
  const sessionScope = librarySessionScope(client);
  if (librarySessionStartsNewScope(ticket.sessionScope, sessionScope)) {
    return false;
  }
  // A denial keeps the reads that were issued before it out. Only a newer read of
  // the same scope can recover it, so a cached write, a reset, a remount or an old
  // success never reopens a denied scope.
  if (ticket.order <= state.deniedThrough) return false;
  if (ticket.order < state.accepted) return false;
  state.accepted = ticket.order;
  notify(state, sessionScope);
  return true;
};

/**
 * A denied scope is recovered by a newer matching eligible read of the same scope.
 * The recovery is separate from the acceptance, because an unavailable or unknown
 * Work is a true fact that must stay visible and must not reopen a denied scope.
 *
 * The recovery reaches the other representation of the same Work as well, because
 * both of them describe one Work and the server confirmed that association. The
 * order of the recovery is the order of the read that carries it, so a read of the
 * other representation recovers both of them even when the two scopes have a
 * different number of reads.
 */
/**
 * The scopes of one denial. The scope itself and the other representation of the
 * same Work are one group, so a denial and its recovery reach both of them.
 */
const denialTargets = (
  client: QueryClient,
  state: ScopeState,
): ScopeState[] => {
  const targets: ScopeState[] = [state];
  if (state.workId !== null) {
    for (const related of workScopeStates(client, state.workId)) {
      if (!targets.includes(related)) targets.push(related);
    }
  }
  return targets;
};

export const recoverLibraryScope = (
  client: QueryClient,
  scope: LibraryScope,
  value: object,
  ticket: LibraryReadTicket,
): boolean => {
  if (!isEligibleLibraryRead(scope, value)) return false;
  const state = scopeState(client, scope);
  if (state.deniedScope === null) return false;
  if (state.deniedScope !== ticket.sessionScope) return false;
  if (ticket.order <= state.deniedThrough) return false;
  if (ticket.order < state.accepted) return false;
  let recovered = false;
  for (const target of denialTargets(client, state)) {
    if (target.deniedScope !== ticket.sessionScope) continue;
    if (target.deniedThrough >= ticket.order) continue;
    target.deniedScope = null;
    target.denialKind = null;
    notify(target, librarySessionScope(client));
    recovered = true;
  }
  return recovered;
};

/**
 * The removal of a relation that the account owns.
 *
 * A Work that is not available any more cannot be created, rated or restored, but
 * the relation that the account owns may still be removed. An authoritative answer of
 * the current session that proves that owned relation therefore establishes the
 * removal of that relation, so the removal becomes possible again after a conflict.
 *
 * It is the smallest rule that covers that case. It establishes the eligibility of
 * that one action and never opens the scope itself, so an account denial and a
 * public-parent denial keep their strength, and the creation of a relation, a rating
 * and a restore never become possible through it. An answer of an older order or of
 * another session establishes nothing.
 */
export const recoverLibraryRelation = (
  client: QueryClient,
  scope: LibraryScope,
  value: object,
  ticket: LibraryReadTicket,
): boolean => {
  if (!libraryOwnsUnavailableRelation(value)) return false;
  const state = scopeState(client, scope);
  // Only a relation conflict may be replaced by the removal eligibility. A stronger
  // denial keeps its strength.
  if (state.denialKind !== "relation") return false;
  if (state.deniedScope !== ticket.sessionScope) return false;
  if (ticket.order <= state.deniedThrough) return false;
  if (ticket.order < state.accepted) return false;
  let established = false;
  for (const target of denialTargets(client, state)) {
    if (target.deniedScope !== ticket.sessionScope) continue;
    if (target.denialKind !== "relation") continue;
    if (target.deniedThrough >= ticket.order) continue;
    target.removalEligible = true;
    target.removalScope = ticket.sessionScope;
    notify(target, librarySessionScope(client));
    established = true;
  }
  return established;
};

/**
 * A read of a personal scope is eligible when it reports a Work that may still
 * carry a relation. The list and the summary are eligible whenever they answer.
 */
export const isEligibleLibraryRead = (
  scope: LibraryScope,
  value: object,
): boolean => scope.kind !== "work-state" || isEligibleLibraryState(value);

/**
 * A denial belongs to the session that received it. A different session does not
 * inherit it, so a new sign-in reads its own state.
 *
 * The denial belongs to the read that produced it: a reply of an earlier session or
 * of an older read never denies the current scope. The denial itself is published by
 * the same owner that publishes the denial of a command, so a failed read and a
 * rejected command reach the same scopes in the same way.
 */
export const observeLibraryDenial = (
  client: QueryClient,
  scope: LibraryScope,
  error: unknown,
  ticket: LibraryReadTicket,
): boolean => {
  const kind = libraryDenialKind(error);
  if (kind === null) return false;
  const state = scopeState(client, scope);
  const sessionScope = librarySessionScope(client);
  if (ticket.sessionScope !== sessionScope) return false;
  // The denial belongs to the read that was dispatched last. An older failure
  // answers for a read that is no longer the current one.
  if (ticket.order !== state.issued) return false;
  if (ticket.order < state.accepted) return false;
  return applyLibraryDenial(client, [scope], kind);
};

/**
 * The denial of a scope is published to every scope it belongs to.
 *
 * An account denial belongs to every personal scope of the client, because the
 * account may not use the personal library at all. A denial of a Work belongs to
 * the scopes of that Work, by its stable identity and by its slug, and to the
 * account-dependent personal scopes only when it is an account denial. A public
 * resource and another client are never affected.
 *
 * Every current denial advances the barrier of its scope, so a read that was
 * dispatched before it can never reopen the scope, and the stronger authority kind
 * survives a weaker later denial.
 */
const libraryDenialTargets = (
  client: QueryClient,
  scopes: readonly LibraryScope[],
  kind: LibraryDenialKind,
): ScopeState[] => {
  const access = accessFor(client);
  const targets: ScopeState[] = [];
  const add = (state: ScopeState): void => {
    if (!targets.includes(state)) targets.push(state);
  };
  for (const scope of scopes) {
    const state = scopeState(client, scope);
    add(state);
    if (state.workId === null) continue;
    for (const related of workScopeStates(client, state.workId)) add(related);
  }
  if (kind !== "account") return targets;
  for (const state of access.scopes.values()) {
    if (state.kind === "public-rating") continue;
    add(state);
  }
  return targets;
};

/**
 * The denial a scope keeps. A scope that is not denied yet takes the new denial, and
 * a scope that is already denied keeps the stronger authority, so a later weaker
 * denial never opens a scope that a stronger denial closed.
 */
const retainDenialKind = (
  state: ScopeState,
  kind: LibraryDenialKind,
  sessionScope: LibrarySessionScope,
): void => {
  const currentKind = state.denialKind;
  const stronger =
    state.deniedScope !== sessionScope ||
    currentKind === null ||
    denialStrength(kind) > denialStrength(currentKind);
  if (!stronger) return;
  state.deniedScope = sessionScope;
  state.denialKind = kind;
};

/**
 * The one owner of a denial. A failed read and a rejected command publish their
 * denial here, so the barrier, the retained authority and the reached scopes are
 * the same for both of them.
 */
const applyLibraryDenial = (
  client: QueryClient,
  scopes: readonly LibraryScope[],
  kind: LibraryDenialKind,
): boolean => {
  const access = accessFor(client);
  const sessionScope = librarySessionScope(client);
  if (kind === "account") {
    access.accountDenial = { scope: sessionScope, kind };
  }
  const targets = libraryDenialTargets(client, scopes, kind);
  // The barrier of a denial is the order of the newest read of the client, so every
  // read that was dispatched before the denial stays out of the current state.
  const barrier = access.sequence;
  for (const state of targets) {
    // The barrier advances on every current denial, so a read that was dispatched
    // before it cannot reopen the scope.
    state.deniedThrough = Math.max(state.deniedThrough, barrier);
    retainDenialKind(state, kind, sessionScope);
    // A new denial takes the removal eligibility away again, because the proof that
    // established it belongs to the relation before that denial.
    state.removalEligible = false;
    state.removalScope = null;
    notify(state, sessionScope);
  }
  return targets.length > 0;
};

/**
 * The denial of a command is published to every scope it belongs to. The command
 * knows the Work by its stable identity and by its slug, so both of them are
 * denied together.
 */
export const publishLibraryDenial = (
  client: QueryClient,
  scopes: readonly LibraryScope[],
  error: unknown,
): boolean => {
  const kind = libraryDenialKind(error);
  if (kind === null) return false;
  return applyLibraryDenial(client, scopes, kind);
};

export const isLibraryScopeDenied = (
  client: QueryClient,
  scope: LibraryScope,
): boolean =>
  scopeIsDenied(scopeState(client, scope), librarySessionScope(client));

export const subscribeLibraryAccess = (
  client: QueryClient,
  scope: LibraryScope,
  listener: () => void,
): (() => void) => {
  const state = scopeState(client, scope);
  state.listeners.add(listener);
  return () => {
    state.listeners.delete(listener);
  };
};

export const libraryAccessSnapshot = (
  client: QueryClient,
  scope: LibraryScope,
): LibraryAccessSnapshot => scopeState(client, scope).snapshot;

/**
 * The session a command belongs to. The scope names the personal scope of the
 * command and the identity names the account that dispatched it.
 */
export type LibraryCommandSession = Readonly<{
  scope: LibrarySessionScope;
  identity: string | null;
  /** The generation of the command that owns the session. */
  generation: number;
}>;

export type LibraryCommandSnapshot = Readonly<{
  revision: number;
  pending: boolean;
  uncertain: boolean;
  sessionScope: LibrarySessionScope;
  /** The generation of the command that owns the guard, so a retry can settle it. */
  generation: number;
  /** The outcome of the command that owns the guard, with its own message. */
  outcome: LibraryCommandOutcome | null;
  message: string | null;
  /**
   * The domain the owning operation changed. The commands of one Work share their
   * guard, so the domain tells which operation owns the outcome and which domains
   * its recovery has to reconcile.
   */
  change: LibraryCommandChange | null;
}>;

/**
 * The value a server render uses for a command guard. A server render starts no
 * command, so the guard is idle and authorizes nothing.
 */
export const libraryServerCommandSnapshot: LibraryCommandSnapshot =
  Object.freeze({
    revision: 0,
    pending: false,
    uncertain: false,
    sessionScope: "anonymous",
    generation: 0,
    outcome: null,
    message: null,
    change: null,
  });

/**
 * The state of a command as the view sees it. It is derived from the guard of the
 * client, so it survives a remount and it never carries the state of another
 * session or of another Work.
 */
export const libraryCommandState = (
  snapshot: LibraryCommandSnapshot,
): LibraryCommandState => ({
  outcome: snapshot.outcome,
  pending: snapshot.pending,
  denied: snapshot.outcome === "denied",
  // The outcome stays unknown until an authoritative answer establishes the current
  // state. The guard of the client is released by that answer, but the caller is
  // never told that its own request caused the state.
  uncertain: snapshot.outcome === "uncertain",
  message: snapshot.message,
  generation: snapshot.generation,
  change: snapshot.change,
  // The recovery is offered while the current readback of that operation is
  // unresolved. Once it answers, the state is known and there is nothing left to
  // read, so the action retires even though the outcome stays unknown.
  recovery: snapshot.uncertain,
});

type CommandGuard = {
  pending: boolean;
  uncertain: boolean;
  generation: number;
  sessionScope: LibrarySessionScope | null;
  /** The generation of the command whose outcome is unknown. */
  uncertainGeneration: number;
  /** The outcome of the command that owns the guard, with its own message. */
  outcome: LibraryCommandOutcome | null;
  message: string | null;
  /**
   * The domain the owning operation changed. It is the minimum metadata that
   * identifies the operation, so a recovery reconciles the domains of that
   * operation and not the domains of whichever command renders first.
   */
  change: LibraryCommandChange | null;
  /** The check that is running, so a concurrent check of it joins instead of racing it. */
  check: PendingCheck | null;
  revision: number;
  snapshot: LibraryCommandSnapshot;
  listeners: Set<() => void>;
};

const commandGuards = new WeakMap<QueryClient, Map<string, CommandGuard>>();

const guardFor = (client: QueryClient, workId: string): CommandGuard => {
  let guards = commandGuards.get(client);
  if (guards === undefined) {
    guards = new Map();
    commandGuards.set(client, guards);
  }
  const existing = guards.get(workId);
  if (existing !== undefined) return existing;
  const created: CommandGuard = {
    pending: false,
    uncertain: false,
    generation: 0,
    sessionScope: null,
    uncertainGeneration: 0,
    outcome: null,
    message: null,
    change: null,
    check: null,
    revision: 0,
    snapshot: {
      revision: 0,
      pending: false,
      uncertain: false,
      sessionScope: "anonymous",
      generation: 0,
      outcome: null,
      message: null,
      change: null,
    },
    listeners: new Set(),
  };
  guards.set(workId, created);
  return created;
};

const notifyCommand = (
  guard: CommandGuard,
  sessionScope: LibrarySessionScope,
): void => {
  guard.revision += 1;
  guard.snapshot = {
    revision: guard.revision,
    pending: guard.pending,
    uncertain: guard.uncertain,
    sessionScope,
    generation: guard.generation,
    outcome: guard.outcome,
    message: guard.message,
    change: guard.change,
  };
  for (const listener of guard.listeners) listener();
};

/**
 * The command guard of one Work. It is shared per client, so a save, a removal and
 * a rating of the same Work cannot run at the same time even when they come from
 * different hooks, and it survives the remount of the view that started them.
 *
 * The guard also keeps the domain the operation changed, so a recovery of an
 * unknown outcome reconciles the domains of that operation.
 */
export const claimLibraryCommand = (
  client: QueryClient,
  workId: string,
  sessionScope: LibrarySessionScope,
  change: LibraryCommandChange,
): number | null => {
  const guard = guardFor(client, workId);
  if (guard.sessionScope !== null && guard.sessionScope !== sessionScope) {
    // A new session starts a new personal scope, so the guard of the previous
    // session does not block the new one.
    guard.pending = false;
    guard.uncertain = false;
  }
  if (guard.pending) return null;
  if (guard.uncertain) return null;
  guard.sessionScope = sessionScope;
  guard.pending = true;
  guard.generation += 1;
  guard.outcome = null;
  guard.message = null;
  guard.change = change;
  notifyCommand(guard, sessionScope);
  return guard.generation;
};

/**
 * The guard is released only when the command has actually settled. A completion of
 * an older generation or of an older session is ignored, so a stale action can
 * never reopen a guard that a newer command holds.
 */
export const settleLibraryCommand = (
  client: QueryClient,
  workId: string,
  generation: number,
  session: LibraryCommandSession,
  outcome: LibraryCommandOutcome,
): boolean => {
  const guard = guardFor(client, workId);
  // The settlement belongs to the live command, or to the command whose outcome is
  // unknown. It never releases a newer or a different command.
  const ownsCommand = generation === guard.generation;
  const ownsUncertain =
    guard.uncertain && generation === guard.uncertainGeneration;
  if (!ownsCommand && !ownsUncertain) return false;
  if (guard.sessionScope !== session.scope) return false;
  // The command belongs to the account that dispatched it. The central auth session
  // answers right now, so a session change is seen before the next render.
  if (currentIdentity(client) !== session.identity) return false;
  guard.pending = false;
  guard.uncertain = outcome === "uncertain";
  guard.uncertainGeneration = outcome === "uncertain" ? generation : 0;
  notifyCommand(guard, session.scope);
  return true;
};

/**
 * The authority of a command: the scope it belongs to and the account that
 * dispatched it. It is captured before the first await, so a command that outlives
 * its session or its Work can be recognised as obsolete.
 */
export const captureLibraryCommandAuthority = (
  client: QueryClient,
): Readonly<{ scope: LibrarySessionScope; identity: string | null }> => ({
  scope: librarySessionScope(client),
  identity: currentIdentity(client),
});

/**
 * The authority of a command still holds when it belongs to the live command or to
 * the command whose outcome is unknown, and while the session and the account are
 * the ones it was dispatched with.
 */
export const libraryCommandAuthorityHolds = (
  client: QueryClient,
  workId: string,
  session: LibraryCommandSession,
): boolean => {
  const guard = guardFor(client, workId);
  if (guard.sessionScope !== session.scope) return false;
  if (currentIdentity(client) !== session.identity) return false;
  const ownsCommand = session.generation === guard.generation;
  const ownsUncertain =
    guard.uncertain && session.generation === guard.uncertainGeneration;
  return ownsCommand || ownsUncertain;
};

/**
 * The recovery of an operation is offered while its current state is unknown, so the
 * caller can read it again explicitly.
 *
 * It never holds the guard. The view must not wait for an answer that never comes,
 * so the guard is released and the recovery is offered instead. The scope stays
 * closed until a newer eligible read establishes the current state.
 */
export const offerLibraryCommandRecovery = (
  client: QueryClient,
  workId: string,
  session: LibraryCommandSession,
): boolean => {
  const guard = guardFor(client, workId);
  if (!libraryCommandAuthorityHolds(client, workId, session)) return false;
  guard.uncertain = true;
  guard.uncertainGeneration = session.generation;
  notifyCommand(guard, session.scope);
  return true;
};

/**
 * The state of the command that owns the guard is published only while the command
 * still holds its authority, so an obsolete continuation publishes nothing.
 */
export const publishLibraryCommandState = (
  client: QueryClient,
  workId: string,
  session: LibraryCommandSession,
  state: Readonly<{
    outcome: LibraryCommandOutcome | null;
    message: string | null;
  }>,
): boolean => {
  const guard = guardFor(client, workId);
  if (!libraryCommandAuthorityHolds(client, workId, session)) return false;
  guard.outcome = state.outcome;
  guard.message = state.message;
  notifyCommand(guard, session.scope);
  return true;
};

/**
 * The result of a check of the current state of a Work.
 */
export type LibraryCheckStatus = "read" | "known" | "denied" | "failed";

export type LibraryCheckResult = Readonly<{
  status: LibraryCheckStatus;
  scope: LibrarySessionScope;
  generation: number;
}>;

/**
 * A result of a check belongs to the operation that asked for it. A result of another
 * operation or of an earlier session says nothing about the current one, so it never
 * reconciles a view, publishes an outcome or settles a guard.
 */
export const libraryCheckResultMatches = (
  result: LibraryCheckResult,
  session: LibraryCommandSession,
): boolean =>
  result.scope === session.scope && result.generation === session.generation;

/**
 * The check that is running for one operation. It belongs to the session and to the
 * generation of that operation, so a check of another operation never joins it.
 */
type PendingCheck = Readonly<{
  promise: Promise<LibraryCheckResult>;
  scope: LibrarySessionScope;
  generation: number;
}>;

/**
 * The check of the current state of a Work is owned by the guard of the client, so
 * a concurrent check of the same operation joins the running one instead of racing
 * it, and the check survives a remount. A check of another operation, of another
 * Work or of an earlier session is retired instead of joined.
 */
export const runLibraryCheck = (
  client: QueryClient,
  workId: string,
  session: LibraryCommandSession,
  check: () => Promise<LibraryCheckResult>,
): Promise<LibraryCheckResult> => {
  const guard = guardFor(client, workId);
  const running = guard.check;
  if (
    running !== null &&
    running.scope === session.scope &&
    running.generation === session.generation
  ) {
    return running.promise;
  }
  const started = check().finally(() => {
    if (guard.check?.promise === started) guard.check = null;
  });
  guard.check = {
    promise: started,
    scope: session.scope,
    generation: session.generation,
  };
  return started;
};

export const libraryCommandSnapshot = (
  client: QueryClient,
  workId: string,
): LibraryCommandSnapshot => guardFor(client, workId).snapshot;

export const subscribeLibraryCommand = (
  client: QueryClient,
  workId: string,
  listener: () => void,
): (() => void) => {
  const guard = guardFor(client, workId);
  guard.listeners.add(listener);
  return () => {
    guard.listeners.delete(listener);
  };
};
