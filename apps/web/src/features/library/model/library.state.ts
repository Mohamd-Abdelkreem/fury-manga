import {
  libraryContentFamilyOf,
  personalWorkStateSchema,
  type LibraryEntry,
  type LibraryTotals,
  type LibraryWorkFamily,
  type PersonalWorkState,
  type ReaderResume,
  type StoryStatus,
} from "@fury/contracts";

export type LibraryVariant = "available" | "unavailable" | "unknown";

/**
 * The client view of one saved Work. The unavailable variant keeps only the stable
 * identity and the saved date; it never carries a title, cover, status or Chapter
 * that the server withheld.
 */
export type LibraryEntryView = Readonly<{
  workId: string;
  savedAt: string;
  availability: LibraryVariant;
  title: string | null;
  slug: string | null;
  contentType: LibraryWorkFamily | null;
  storyStatus: StoryStatus | null;
  coverPath: string | null;
  latestChapterNumber: number | null;
  latestChapterTitle: string | null;
  resume: LibraryResumeView;
}>;

/**
 * The client view of the canonical resume of one Work.
 *
 * The view keeps the state, the Chapter and the relative progress of the saved
 * position. It never keeps the locator, the content token or the identity of the
 * saved block, so a card can point at the canonical Chapter without holding the
 * protected content of the position.
 */
export type LibraryResumeView = Readonly<{
  state: "none" | "available" | "unavailable";
  /** The Chapter the reader left off at. */
  chapterNumber: number | null;
  /** The relative progress inside that Chapter. */
  percentage: number | null;
  /** Whether the saved anchor still matches the current content. */
  anchorStatus: "valid" | "changed" | null;
}>;

const emptyResume: LibraryResumeView = {
  state: "none",
  chapterNumber: null,
  percentage: null,
  anchorStatus: null,
};

/**
 * The bounded adaptation of the canonical resume.
 *
 * A Work without a saved position, a Work with one and a Work whose saved position
 * is no longer eligible stay three different answers, and none of them is
 * replaced by the first or the latest Chapter of the Work.
 */
export const projectLibraryResume = (
  resume: ReaderResume | undefined,
): LibraryResumeView => {
  if (resume === undefined || resume.state === "none") return emptyResume;
  if (resume.state === "unavailable")
    return { ...emptyResume, state: "unavailable" };
  return {
    state: "available",
    chapterNumber: resume.destination.chapterNumber,
    percentage: resume.percentage,
    anchorStatus: resume.anchorStatus,
  };
};

export type LibraryTotalsView = Readonly<{
  bookmarkCount: number;
  availableIllustratedCount: number;
  availableTextCount: number;
  unavailableCount: number;
}>;

/**
 * Every command outcome is kept apart, so a rejected request is never presented as
 * a success and a known failure is never a silent no-op.
 */
export type LibraryCommandOutcome =
  | "confirmed"
  | "validation"
  | "unavailable"
  | "conflict"
  | "rateLimited"
  | "denied"
  | "uncertain";

/**
 * The domain a command changed. A bookmark changes the list, the summary and the
 * relation of that Work, and a rating changes the summary, the relation of that Work
 * and the matching public aggregate.
 */
export type LibraryCommandChange = "bookmark" | "rating";

export type LibraryCommandState = Readonly<{
  outcome: LibraryCommandOutcome | null;
  pending: boolean;
  denied: boolean;
  uncertain: boolean;
  message: string | null;
  /**
   * The generation of the command that owns the state. The commands of one Work
   * share their guard, so the generation names the operation that ran last.
   */
  generation: number;
  /**
   * The domain the owning operation changed. The commands of one Work share their
   * guard, so the domain tells which operation owns the outcome and which domains
   * its recovery has to reconcile.
   */
  change: LibraryCommandChange | null;
  /**
   * The current readback of the owning operation is unresolved, so a guarded
   * read-only check is offered. The outcome stays unknown for the caller after that
   * read answers, because a matching state never proves which request caused it.
   */
  recovery: boolean;
}>;

export type LibraryAccessState = Readonly<{
  pending: boolean;
  denied: boolean;
  /** An uncertain command outcome needs an authoritative readback, never a guess. */
  uncertain: boolean;
}>;

export const projectLibraryEntry = (entry: LibraryEntry): LibraryEntryView => {
  if (entry.availability === "unavailable") {
    return {
      workId: entry.workId,
      savedAt: entry.savedAt,
      availability: "unavailable",
      title: null,
      slug: null,
      contentType: null,
      storyStatus: null,
      coverPath: null,
      latestChapterNumber: null,
      latestChapterTitle: null,
      resume: projectLibraryResume(entry.resume),
    };
  }
  return {
    workId: entry.workId,
    savedAt: entry.savedAt,
    availability: "available",
    title: entry.work.title,
    slug: entry.work.slug,
    contentType: libraryContentFamilyOf(entry.work.type),
    storyStatus: entry.work.storyStatus,
    coverPath: entry.work.coverPath,
    latestChapterNumber: entry.latestChapter?.number ?? null,
    latestChapterTitle: entry.latestChapter?.title ?? null,
    resume: projectLibraryResume(entry.resume),
  };
};

export const projectLibraryTotals = (
  totals: LibraryTotals,
): LibraryTotalsView => ({
  bookmarkCount: totals.bookmarkCount,
  availableIllustratedCount: totals.availableIllustratedCount,
  availableTextCount: totals.availableTextCount,
  unavailableCount: totals.unavailableCount,
});

export const projectPersonalState = (
  state: PersonalWorkState,
): Readonly<{
  workId: string;
  availability: LibraryVariant;
  savedAt: string | null;
  score: number | null;
}> => ({
  workId: state.workId,
  availability: state.availability,
  savedAt: state.bookmark?.savedAt ?? null,
  score: state.rating?.score ?? null,
});

export const isLibrarySaved = (state: PersonalWorkState): boolean =>
  state.bookmark !== null;

export const isLibraryRated = (state: PersonalWorkState): boolean =>
  state.rating !== null;

/**
 * A read recovers a denied scope only when it reports an eligible Work. An
 * unavailable or unknown Work is a true fact that stays visible, and it never
 * reopens a denied scope.
 */
export const isEligibleLibraryState = (value: object): boolean => {
  const parsed = personalWorkStateSchema.safeParse(value);
  return parsed.success && parsed.data.availability === "available";
};

/**
 * The relation that an authoritative answer proves for a Work that is not available
 * any more. The Work itself cannot be created, rated or restored, but the account may
 * still own the relation, and that relation may still be removed.
 */
export const libraryOwnsUnavailableRelation = (value: object): boolean => {
  const parsed = personalWorkStateSchema.safeParse(value);
  return (
    parsed.success &&
    parsed.data.availability === "unavailable" &&
    parsed.data.bookmark !== null
  );
};

/**
 * The stable identity of the Work an answer belongs to. The server names the Work in
 * every answer, so the client learns the real association between the scope that read
 * by the stable identity and the scope that read by the slug, instead of guessing it
 * from the identity a scope happens to use.
 */
export const libraryWorkIdOf = (value: object): string | null => {
  const parsed = personalWorkStateSchema.safeParse(value);
  return parsed.success ? parsed.data.workId : null;
};

/**
 * The live session scope of a client. Every session lifecycle event — a sign-in, a
 * logout, a restored session or a different account — produces a new scope, so a
 * reply or a denial that belonged to the previous session cannot become part of the
 * current state.
 */
export type LibrarySessionScope = string;

/**
 * The scope of one session. The identity names the account and the generation counts
 * the session changes, so a sign-in of the same account after a logout is a new
 * scope while an ordinary refresh of the same account keeps its scope.
 */
export const librarySessionScopeOf = (
  identity: string | null,
  generation: number,
): LibrarySessionScope => `${identity ?? "anonymous"}:${String(generation)}`;

/**
 * A different session scope starts a new personal scope: the reply and the denial
 * of the previous session do not survive it.
 */
export const librarySessionStartsNewScope = (
  previous: LibrarySessionScope | null,
  current: LibrarySessionScope | null,
): boolean => previous !== current;

export const initialLibraryAccessState: LibraryAccessState = Object.freeze({
  pending: false,
  denied: false,
  uncertain: false,
});

/**
 * A lost or failed response leaves the command outcome unknown. The state stays
 * uncertain until an authoritative readback settles it.
 */
export const libraryAccessState = (
  overrides: Partial<LibraryAccessState> = {},
): LibraryAccessState => ({
  pending: false,
  denied: false,
  uncertain: false,
  ...overrides,
});

export const isLibraryListEmpty = (
  items: readonly LibraryEntryView[],
  totals: LibraryTotalsView,
): boolean => items.length === 0 && totals.bookmarkCount === 0;

export const isLibraryListFilteredEmpty = (
  items: readonly LibraryEntryView[],
  totals: LibraryTotalsView,
): boolean => items.length === 0 && totals.bookmarkCount > 0;
