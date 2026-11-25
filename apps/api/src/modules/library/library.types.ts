import type { ReaderResume } from "@fury/contracts";
import type { LibraryListQuery } from "@fury/contracts";
import type {
  ChapterContentType,
  Prisma,
  StoryStatus,
  UserStatus,
  WorkType,
} from "@fury/database";

/**
 * The selection vocabulary is the wire vocabulary, so it is read from the shared
 * contract instead of being restated here.
 */
export type LibraryContentFamily = LibraryListQuery["contentType"];

export type LibraryStatusFilter = LibraryListQuery["status"];

export type LibrarySort = LibraryListQuery["sort"];

export type LibraryAvailability = "available" | "unavailable" | "unknown";

export type LibrarySelection = Readonly<{
  q?: string | undefined;
  contentType: LibraryContentFamily;
  status: LibraryStatusFilter;
  sort: LibrarySort;
  page: number;
}>;

/**
 * Internal library row. The unavailable variant carries only the stable identity and
 * the saved date, so no hidden Work metadata can reach a wire projection.
 */
export type LibraryWorkRow = Readonly<{
  workId: string;
  savedAt: Date;
  availability: Exclude<LibraryAvailability, "unknown">;
  title: string | null;
  slug: string | null;
  type: WorkType | null;
  storyStatus: StoryStatus | null;
}>;

export type LibraryLatestChapterRow = Readonly<{
  number: number;
  title: string;
  contentType: ChapterContentType;
  publishedAt: Date;
}>;

/**
 * The latest eligible Chapter of each Work, identified by the query owner before the
 * Chapter records themselves are read.
 */
export type LibraryLatestChapterIdRow = Readonly<{
  workId: string;
  id: string;
}>;

export type LibraryAggregate = Readonly<{
  count: number;
  average: number | null;
}>;

export type LibraryOwnedRelations = Readonly<{
  savedAt: Date | null;
  score: number | null;
}>;

export type LibraryWriteRelation = "bookmark" | "workRating";

export type LibraryWriteFailureKind =
  "conflict" | "same-target-replay" | "unavailable-target" | "unexpected";

export type LibraryWriteFailure = Readonly<{
  kind: LibraryWriteFailureKind;
  constraint: string | null;
}>;

export type LibraryDependencies = Readonly<{
  currentTime: () => Date;
}>;

export type LibraryDatabase = Readonly<{
  $transaction: <T>(
    action: (transaction: Prisma.TransactionClient) => Promise<T>,
    options: { isolationLevel: Prisma.TransactionIsolationLevel },
  ) => Promise<T>;
}>;

/**
 * The public identity of a Work, limited to the fields a library projection may
 * expose. It never carries withdrawn or unpublished metadata.
 */
export type LibraryWorkIdentity = Readonly<{
  id: string;
  title: string;
  slug: string;
  type: WorkType;
  storyStatus: StoryStatus;
}>;

export type LibraryOwnerState = Readonly<{
  status: UserStatus;
  emailVerifiedAt: Date | null;
}>;

/**
 * The narrow port the library surfaces use to obtain the canonical resume
 * projection. The shared reader batch owns the derivation, so the list, the Work
 * detail and the dashboard summary cannot disagree.
 */
export type LibraryResumeProvider = Readonly<{
  listWorkResumes: (
    userId: string,
    workIds: readonly string[],
  ) => Promise<ReadonlyMap<string, ReaderResume>>;
}>;
