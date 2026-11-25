/**
 * The scope of one session. A session scope is a browser-local marker, never a
 * credential, and it fences replies that belong to an older session.
 *
 * Every private key carries the session scope of its own session, so the data of
 * one account is never served to another account and the data of an ended session
 * is never served to a new one.
 */
export type ReaderSessionScope = string;

/**
 * The scope of a reader read. It names the Chapter the read belongs to, so a
 * denial or a recovery reaches exactly the scope it belongs to.
 */
export type ReaderScope =
  | Readonly<{
      kind: "descriptor";
      workSlug: string;
      chapterNumber: number;
    }>
  | Readonly<{
      kind: "resume";
      workSlug: string;
    }>
  | Readonly<{
      kind: "progress";
      workSlug: string;
      chapterNumber: number;
    }>;

export const READER_QUERY_ROOT = "reader";

/**
 * The scope of the protected descriptor of one Chapter.
 */
export const readerDescriptorScope = (
  workSlug: string,
  chapterNumber: number,
): ReaderScope => ({ kind: "descriptor", workSlug, chapterNumber });

/**
 * The scope of the resume result of one Work.
 */
export const readerResumeScope = (workSlug: string): ReaderScope => ({
  kind: "resume",
  workSlug,
});

/**
 * The scope of the saved progress of one Chapter.
 */
export const readerProgressScope = (
  workSlug: string,
  chapterNumber: number,
): ReaderScope => ({ kind: "progress", workSlug, chapterNumber });

/**
 * The stable key of a scope. It carries no credential and no private content, so it
 * can live in a cache key and in a log line.
 */
export const readerScopeKey = (scope: ReaderScope): string =>
  scope.kind === "resume"
    ? `resume:${scope.workSlug}`
    : `${scope.kind}:${scope.workSlug}:${String(scope.chapterNumber)}`;

export const readerKeys = {
  all: (): readonly unknown[] => [READER_QUERY_ROOT],
  descriptor: (
    sessionScope: ReaderSessionScope,
    workSlug: string,
    chapterNumber: number,
  ): readonly unknown[] => [
    READER_QUERY_ROOT,
    "descriptor",
    sessionScope,
    workSlug,
    chapterNumber,
  ],
  progress: (
    sessionScope: ReaderSessionScope,
    workSlug: string,
    chapterNumber: number,
  ): readonly unknown[] => [
    READER_QUERY_ROOT,
    "progress",
    sessionScope,
    workSlug,
    chapterNumber,
  ],
  resume: (
    sessionScope: ReaderSessionScope,
    workSlug: string,
  ): readonly unknown[] => [
    READER_QUERY_ROOT,
    "resume",
    sessionScope,
    workSlug,
  ],
};

/**
 * The scope of one session. The identity names the account and the generation
 * counts the session changes, so a sign-in of the same account after a logout is
 * a new scope while an ordinary refresh of the same account keeps its scope.
 */
export const readerSessionScopeOf = (
  identity: string | null,
  generation: number,
): ReaderSessionScope => `${identity ?? "anonymous"}:${String(generation)}`;

/**
 * A different session scope starts a new private scope: the reply and the denial
 * of the previous session do not survive it.
 */
export const readerSessionStartsNewScope = (
  previous: ReaderSessionScope | null,
  current: ReaderSessionScope | null,
): boolean => previous !== current;

/**
 * The local path of one Chapter of a Work. It is the destination a reader returns
 * to after a sign-in, so it names the Work and the Chapter and nothing else.
 */
export const readerChapterPath = (workSlug: string, chapterNumber: number) =>
  `/story/${workSlug}/chapter/${String(chapterNumber).padStart(2, "0")}` as const;
