import { useEffect, useSyncExternalStore } from "react";

export const AUTH_GENERATION_STORAGE_KEY = "fury.auth-generation.v1";

type Generation = Readonly<{
  id: string;
  durable: boolean;
  external: boolean;
  revision: number;
}>;

const initial: Generation = {
  id: "",
  durable: false,
  external: false,
  revision: 0,
};
let current = initial;
let supersededStoredId: string | null = null;
const listeners = new Set<() => void>();

const isGeneration = (value: string | null): value is string =>
  value !== null && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(value);

function createGeneration(revision: number, external: boolean): Generation {
  const id = crypto.randomUUID();
  const before = storedGeneration();
  try {
    window.localStorage.setItem(AUTH_GENERATION_STORAGE_KEY, id);
    supersededStoredId = null;
    return { id, durable: true, external, revision };
  } catch {
    supersededStoredId = before ?? supersededStoredId ?? current.id;
    return { id, durable: false, external, revision };
  }
}

function storedGeneration(): string | null | undefined {
  try {
    const value = window.localStorage.getItem(AUTH_GENERATION_STORAGE_KEY);
    return isGeneration(value) ? value : null;
  } catch {
    return undefined;
  }
}

export function getAuthGeneration(): Generation {
  if (typeof window === "undefined") return initial;
  const stored = storedGeneration();
  if (stored === undefined) {
    if (current.durable) current = { ...current, durable: false };
  } else if (stored === current.id) {
    if (!current.durable) current = { ...current, durable: true };
  } else if (stored !== null && stored !== supersededStoredId) {
    const changed = current.id !== "";
    supersededStoredId = null;
    current = {
      id: stored,
      durable: true,
      external: changed || current.external,
      revision: current.revision + (changed ? 1 : 0),
    };
  } else if (current.durable) {
    current = {
      id: "",
      durable: false,
      external: true,
      revision: current.revision + 1,
    };
  }
  return current;
}

function publishGeneration(): void {
  listeners.forEach((listener) => {
    listener();
  });
}

export function rotateAuthGeneration(): void {
  if (typeof window === "undefined") return;
  current = createGeneration(getAuthGeneration().revision + 1, false);
  publishGeneration();
}

function observeStorage(event: StorageEvent): void {
  if (event.key === null || event.key === AUTH_GENERATION_STORAGE_KEY) {
    const generation = getAuthGeneration();
    if (generation.external && generation.id === "") {
      current = createGeneration(generation.revision, true);
    }
    publishGeneration();
  }
}

export function subscribeToAuthGeneration(listener: () => void): () => void {
  if (listeners.size === 0) window.addEventListener("storage", observeStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0)
      window.removeEventListener("storage", observeStorage);
  };
}

export function useAuthGeneration(): Generation {
  const generation = useSyncExternalStore(
    subscribeToAuthGeneration,
    getAuthGeneration,
    () => initial,
  );
  useEffect(() => {
    const snapshot = getAuthGeneration();
    if (snapshot.id === "") {
      current = createGeneration(snapshot.revision, snapshot.external);
      publishGeneration();
    }
  }, []);
  return generation;
}
