import type {
  ReaderLocator,
  ReaderOpenData,
  ReaderReadingEdge,
  ReaderSaveBody,
} from "@fury/contracts";
import type { Prisma } from "@fury/database";

/**
 * The anchor status of a stored position against the current content. A changed
 * anchor keeps its authoritative version and stays a saved position rather than
 * falling back to no position.
 */
export type ReaderAnchorStatus = "valid" | "changed";

/**
 * The stored leading useful location of one Chapter. It is the shared contract's
 * locator, so a stored position and a wire position can never drift apart.
 */
export type ReaderLocatorRecord = ReaderLocator;

/**
 * The stored trailing reached location of one Chapter.
 */
export type ReaderReadingEdgeRecord = ReaderReadingEdge;

/**
 * The immutable validated save command. It carries no actor, no timestamp and no
 * completion flag, because the server owns all three.
 */
export type ReaderSaveCommand = ReaderSaveBody;

/**
 * The reader's dependencies. The current time is injected so the server time of
 * an accepted change and of an accepted visit is decided by the server alone.
 */
export type ReaderDependencies = Readonly<{
  currentTime: () => Date;
}>;

/**
 * The database dependency of the reader. Reads use consistent snapshots; writes
 * select current authority after their locks under the requested isolation level.
 */
export type ReaderDatabase = Readonly<{
  $transaction: <T>(
    action: (transaction: Prisma.TransactionClient) => Promise<T>,
    options: { isolationLevel: Prisma.TransactionIsolationLevel },
  ) => Promise<T>;
}>;

/**
 * The delivered representation of one private page. The bytes are the stored
 * file itself, so a stored animation keeps its stored animation and the reader
 * never re-encodes the media.
 */
export type ReaderPageContent = Readonly<{
  pageId: string;
  assetId: string;
  contentType: string;
  byteLength: number;
  bytes: Buffer;
}>;

/**
 * The acknowledgement of one deliberate visit. The outcome distinguishes the first
 * accepted visit from a replay of the same visit identity.
 */
export type ReaderOpenResult = Readonly<{
  outcome: "created" | "replayed";
  visit: ReaderOpenData;
}>;
