import type { QueryClient } from "@tanstack/react-query";

type ProgressExit = {
  session: string;
  workSlug: string;
  chapterNumber: number;
  settled: Promise<undefined>;
};

const pendingExits = new WeakMap<QueryClient, Set<ProgressExit>>();

export const beginReaderProgressExit = (
  client: QueryClient,
  target: Omit<ProgressExit, "settled">,
): (() => void) => {
  const exits = pendingExits.get(client) ?? new Set<ProgressExit>();
  pendingExits.set(client, exits);
  const { promise, resolve } = Promise.withResolvers<undefined>();
  const { session, workSlug, chapterNumber } = target;
  const exit: ProgressExit = {
    session,
    workSlug,
    chapterNumber,
    settled: promise,
  };
  exits.add(exit);
  return () => {
    exits.delete(exit);
    resolve(undefined);
  };
};

export const readerProgressExits = (
  client: QueryClient,
  session: string,
  workSlug: string,
  chapterNumber?: number,
): Promise<undefined>[] =>
  [...(pendingExits.get(client) ?? [])]
    .filter(
      (exit) =>
        exit.session === session &&
        exit.workSlug === workSlug &&
        (chapterNumber === undefined || exit.chapterNumber === chapterNumber),
    )
    .map((exit) => exit.settled);
