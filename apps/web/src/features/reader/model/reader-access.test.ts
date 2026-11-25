import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";

import {
  acceptReaderRead,
  acceptReaderResourceRead,
  issueReaderRead,
  observeReaderDenial,
  readerAccessSnapshot,
  readerDenialKind,
  readerSessionScope,
  readerSessionScopeFor,
  recoverReaderScope,
  subscribeReaderAccess,
} from "./reader-access";
import {
  readerDescriptorScope,
  readerProgressScope,
  readerSessionScopeOf,
  readerSessionStartsNewScope,
} from "./reader.keys";

const workSlug = "example-work";
const chapterNumber = 3;

const createClient = (): QueryClient => new QueryClient();

const descriptor = () => readerDescriptorScope(workSlug, chapterNumber);

/**
 * A confirmed denial of the scope, produced by a read that was issued for it.
 */
const deny = (
  client: QueryClient,
  scope = descriptor(),
  kind: "account" | "content" = "account",
  sessionScope = readerSessionScope(client),
): void => {
  const ticket = issueReaderRead(client, scope, sessionScope);
  observeReaderDenial(client, scope, kind, ticket);
};

/**
 * A newer authoritative read of the scope that answers successfully.
 */
const recover = (
  client: QueryClient,
  scope = descriptor(),
  sessionScope = readerSessionScope(client),
): boolean => {
  const ticket = issueReaderRead(client, scope, sessionScope);
  if (!acceptReaderRead(client, scope, ticket)) return false;
  return recoverReaderScope(client, scope, ticket);
};

describe("reader access denial rules", () => {
  it("starts with an open scope", () => {
    const client = createClient();
    const scope = descriptor();
    const sessionScope = readerSessionScopeFor(client, "account-a");

    expect(readerAccessSnapshot(client, scope, sessionScope)).toEqual({
      pending: false,
      denied: false,
      denial: null,
    });
  });

  it("closes the scope of a confirmed denial", () => {
    const client = createClient();
    const scope = descriptor();
    const sessionScope = readerSessionScopeFor(client, "account-a");

    deny(client, scope, "account", sessionScope);

    expect(readerAccessSnapshot(client, scope, sessionScope)).toEqual({
      pending: false,
      denied: true,
      denial: "account",
    });
  });

  it("keeps a denial when a later transient failure arrives", () => {
    const client = createClient();
    const scope = descriptor();
    const sessionScope = readerSessionScopeFor(client, "account-a");

    deny(client, scope, "content", sessionScope);
    const ticket = issueReaderRead(client, scope, sessionScope);
    observeReaderDenial(client, scope, null, ticket);

    expect(readerAccessSnapshot(client, scope, sessionScope).denied).toBe(true);
    expect(readerAccessSnapshot(client, scope, sessionScope).denial).toBe(
      "content",
    );
  });

  it("keeps a denial across a cache reset and a remount", () => {
    const client = createClient();
    const scope = descriptor();
    const sessionScope = readerSessionScopeFor(client, "account-a");

    deny(client, scope, "account", sessionScope);
    client.clear();

    expect(readerAccessSnapshot(client, scope, sessionScope).denied).toBe(true);
  });

  it("does not accept an older success after a denial", () => {
    const client = createClient();
    const scope = descriptor();
    const sessionScope = readerSessionScopeFor(client, "account-a");

    const stale = issueReaderRead(client, scope, sessionScope);
    deny(client, scope, "account", sessionScope);

    expect(acceptReaderRead(client, scope, stale)).toBe(false);
    expect(recoverReaderScope(client, scope, stale)).toBe(false);
    expect(readerAccessSnapshot(client, scope, sessionScope).denied).toBe(true);
  });

  it("closes the scope for every read that was already in flight", () => {
    const client = createClient();
    const scope = descriptor();
    const sessionScope = readerSessionScopeFor(client, "account-a");

    const inFlight = issueReaderRead(client, scope, sessionScope);
    const newer = issueReaderRead(client, scope, sessionScope);
    observeReaderDenial(client, scope, "account", inFlight);

    expect(readerAccessSnapshot(client, scope, sessionScope).denied).toBe(true);
    expect(acceptReaderRead(client, scope, newer)).toBe(false);
  });

  it("recovers the scope with a newer matching authoritative read", () => {
    const client = createClient();
    const scope = descriptor();
    const sessionScope = readerSessionScopeFor(client, "account-a");

    deny(client, scope, "account", sessionScope);

    expect(recover(client, scope, sessionScope)).toBe(true);
    expect(readerAccessSnapshot(client, scope, sessionScope)).toEqual({
      pending: false,
      denied: false,
      denial: null,
    });
  });

  it("does not recover the scope with an older read", () => {
    const client = createClient();
    const scope = descriptor();
    const sessionScope = readerSessionScopeFor(client, "account-a");

    const stale = issueReaderRead(client, scope, sessionScope);
    deny(client, scope, "account", sessionScope);

    expect(recoverReaderScope(client, scope, stale)).toBe(false);
    expect(readerAccessSnapshot(client, scope, sessionScope).denied).toBe(true);
  });

  it("keeps a denial of one resource away from another resource", () => {
    const client = createClient();
    const sessionScope = readerSessionScopeFor(client, "account-a");

    deny(client, readerDescriptorScope(workSlug, chapterNumber), "content");
    deny(client, readerDescriptorScope(workSlug, chapterNumber + 1), "content");

    const other = readerAccessSnapshot(
      client,
      readerDescriptorScope(workSlug, chapterNumber + 2),
      sessionScope,
    );
    expect(other.denied).toBe(false);
  });

  it("keeps a denial of one Chapter scope away from the other scope of that Chapter", () => {
    const client = createClient();
    const sessionScope = readerSessionScopeFor(client, "account-a");

    deny(client, readerDescriptorScope(workSlug, chapterNumber), "content");

    const sibling = readerAccessSnapshot(
      client,
      readerProgressScope(workSlug, chapterNumber),
      sessionScope,
    );
    expect(sibling.denied).toBe(false);
  });

  it("keeps a denial of one client away from another client", () => {
    const denied = createClient();
    const other = createClient();
    const sessionScope = readerSessionScopeFor(other, "account-a");

    deny(denied, readerDescriptorScope(workSlug, chapterNumber), "account");

    expect(
      readerAccessSnapshot(
        other,
        readerDescriptorScope(workSlug, chapterNumber),
        sessionScope,
      ).denied,
    ).toBe(false);
  });

  it("does not inherit the denial of a former actor", () => {
    const client = createClient();
    const scope = descriptor();
    const first = readerSessionScopeFor(client, "account-a");

    deny(client, scope, "account", first);
    const second = readerSessionScopeFor(client, "account-b");

    expect(readerAccessSnapshot(client, scope, second).denied).toBe(false);
  });

  it("does not inherit the data of a former actor in the same client", () => {
    const client = createClient();
    const scope = descriptor();
    const first = readerSessionScopeFor(client, "account-a");
    const ticket = issueReaderRead(client, scope, first);

    const second = readerSessionScopeFor(client, "account-b");

    expect(acceptReaderRead(client, scope, ticket)).toBe(false);
    expect(second).not.toBe(first);
  });

  it("starts a new scope for the same account after a new session", () => {
    const client = createClient();
    const first = readerSessionScopeFor(client, "account-a");
    readerSessionScopeFor(client, null);
    const second = readerSessionScopeFor(client, "account-a");

    expect(readerSessionStartsNewScope(first, second)).toBe(true);
    expect(first).not.toBe(second);
  });

  it("keeps the scope of an ordinary refresh of the same account", () => {
    const client = createClient();
    const first = readerSessionScopeFor(client, "account-a");
    const second = readerSessionScopeFor(client, "account-a");

    expect(readerSessionStartsNewScope(first, second)).toBe(false);
  });

  it("names the scope after the account and its generation", () => {
    expect(readerSessionScopeOf("account-a", 3)).toBe("account-a:3");
    expect(readerSessionScopeOf(null, 0)).toBe("anonymous:0");
  });

  it("reports a read that has not settled yet as pending", () => {
    const client = createClient();
    const scope = descriptor();
    const sessionScope = readerSessionScopeFor(client, "account-a");

    issueReaderRead(client, scope, sessionScope);

    expect(readerAccessSnapshot(client, scope, sessionScope).pending).toBe(
      true,
    );
  });

  it("tells a consumer about a denial that arrives after its read", () => {
    const client = createClient();
    const scope = descriptor();
    const sessionScope = readerSessionScopeFor(client, "account-a");
    let notified = 0;
    const unsubscribe = subscribeReaderAccess(client, scope, () => {
      notified += 1;
    });

    deny(client, scope, "account", sessionScope);
    const afterDenial = notified;
    expect(afterDenial).toBeGreaterThan(0);

    unsubscribe();
    deny(client, scope, "content", sessionScope);

    expect(notified).toBe(afterDenial);
  });

  it("classifies the terminal refusals and leaves the rest recoverable", () => {
    expect(readerDenialKind(401)).toBe("account");
    expect(readerDenialKind(403)).toBe("account");
    expect(readerDenialKind(404)).toBe("content");
    expect(readerDenialKind(400)).toBeNull();
    expect(readerDenialKind(409)).toBeNull();
    expect(readerDenialKind(429)).toBeNull();
    expect(readerDenialKind(500)).toBeNull();
    expect(readerDenialKind(503)).toBeNull();
    expect(readerDenialKind(0)).toBeNull();
  });
  it("accepts sibling resources out of order without masking an authoritative denial", () => {
    const client = createClient();
    const scope = descriptor();
    const session = readerSessionScope(client);
    const authoritative = issueReaderRead(client, scope, session);
    const firstImage = issueReaderRead(client, scope, session);
    const secondImage = issueReaderRead(client, scope, session);
    expect(acceptReaderResourceRead(client, scope, secondImage)).toBe(true);
    expect(acceptReaderResourceRead(client, scope, firstImage)).toBe(true);
    observeReaderDenial(client, scope, "content", authoritative);
    expect(readerAccessSnapshot(client, scope, session).denied).toBe(true);
  });

  it("keeps a pre-denial resource retired after descriptor recovery", () => {
    const client = createClient();
    const scope = descriptor();
    const session = readerSessionScope(client);
    const image = issueReaderRead(client, scope, session);
    deny(client, scope, "account", session);
    expect(recover(client, scope, session)).toBe(true);
    expect(acceptReaderResourceRead(client, scope, image)).toBe(false);
    expect(readerAccessSnapshot(client, scope, session)).toMatchObject({
      denied: false,
      pending: false,
    });
  });

  it("settles each pending read once and keeps former-session pending work private", () => {
    const client = createClient();
    const scope = descriptor();
    const session = readerSessionScopeFor(client, "reader-a");
    const first = issueReaderRead(client, scope, session);
    const second = issueReaderRead(client, scope, session);
    observeReaderDenial(client, scope, null, first);
    observeReaderDenial(client, scope, null, first);
    expect(readerAccessSnapshot(client, scope, session).pending).toBe(true);
    const nextSession = readerSessionScopeFor(client, "reader-b");
    expect(readerAccessSnapshot(client, scope, nextSession).pending).toBe(
      false,
    );
    expect(acceptReaderResourceRead(client, scope, second)).toBe(false);
    expect(readerAccessSnapshot(client, scope, session).pending).toBe(false);
  });
});
