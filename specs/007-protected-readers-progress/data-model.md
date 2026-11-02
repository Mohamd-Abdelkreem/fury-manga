# P07 Data Model and Transactions

**Status:** Proposed; no schema or migration was applied. Read with [plan.md](plan.md) and [reader-api.md](contracts/reader-api.md).

## Existing authority

User, Work, Chapter, ChapterPage, MediaAsset, MediaReference and publication history remain authoritative. This feature consumes current account status, catalog eligibility, Chapter readiness and active page/asset associations. Bookmark and WorkRating remain P06 responsibilities; neither is created or modified here.

Two new models are sufficient. Work membership derives from Chapter; do not duplicate a writable workId in progress/open records. All user/Chapter relations use foreign keys with Restrict behavior to preserve history; no account/content deletion feature is introduced.

## ReadingProgress — one current position

| Field             | Proposed shape / invariant                                                                                                                     |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| id                | Server-generated UUID primary key                                                                                                              |
| userId, chapterId | Required UUID foreign keys; unique pair                                                                                                        |
| version           | Nonnegative integer; first accepted save produces 1; each meaningful accepted change increments once                                           |
| locator           | Bounded strict JSON discriminated by illustrated/text, defined below; no content body/history                                                  |
| percentage        | PostgreSQL double precision; finite, 0–100, without display rounding; completion evaluated against 75 before presentation rounding             |
| completedAt       | Nullable server timestamptz; first qualifying accepted progress sets it; later backward reading/content withdrawal never clears it             |
| acceptedOrder     | Positive bigint from a dedicated PostgreSQL sequence; assigned only to a meaningful accepted change; unique; used only internally for ordering |
| updatedAt         | Server timestamptz describing the accepted change; not a concurrency authority                                                                 |
| lastCommandId     | UUID of the latest accepted save command                                                                                                       |
| lastCommandHash   | SHA-256 of that command's immutable validated canonical input, including expected version; not plaintext content                               |

Index `(userId, acceptedOrder DESC)` for bounded personal resume selection through Chapter/Work; retain the unique user/Chapter index. Review the real query plan during implementation rather than invent indexes for every field. Database checks enforce nonnegative version, positive order, finite percentage bounds, required fields and locator JSON kind/basic shape. Shared schemas and service validation additionally enforce current page/block membership and relative bounds; database constraints cannot claim to validate browser visibility.

### Locator and content token

- Illustrated locator: kind, pageId, assetId, relative offset 0–1 within that page. Restore only if the page is active and still bound to that asset; recompute its current order rather than trust a saved index.
- Text locator: kind, canonical document digest (64 hex characters), zero-based block index within current P04 bounds, canonical block digest (64 hex characters), relative offset 0–1. For the unchanged document, verify index/digest; after edits, restore only a unique exact block match. If multiple exact matches make identity ambiguous or none remains, report changed-location fallback. Never guess or store protected text.
- A current content token is a server SHA-256 over the canonical text document or ordered active illustrated page/asset bindings. It is returned only on authorized reads. Save requests must match the current token; editorial title/publication-version changes alone need not invalidate unchanged content.
- Canonicalization is deterministic by the existing strict content representation with explicit key ordering. Server recomputes document/block digests and validates submitted locations; a supplied digest is not proof of authority.
- Resume position is the leading useful location; the trailing visible reading edge determines percentage. Illustrated percentage is derived from reached page order/fraction. Text percentage is a bounded browser measurement of canonical content area; it is approximate and cannot prove human consumption. No reward/access decision depends on it.

Anchor validation and programmatic restoration/fallback positioning never write. With a valid acknowledged position, restoration and its initial display require no save or Work-resume change. With no valid position for current content, the first actual useful foreground display after positioning ends is a new observation under FR-019, including after invalid-anchor fallback. It uses normal coalescing/acknowledgement, without another gesture, dwell timer or control; a fully displayed short Chapter may acknowledge 100%/completion. Hidden, failed, speculative, denied or not-yet-displayed content creates no such observation.

A changed anchor is not a missing progress row. Keep its version N and prior acknowledged state; a new current-content observation submits expectedVersion N with a fresh command ID, current content token and valid current locator. Only a genuinely absent row uses expectedVersion 0. Retain prior position/completion until acknowledgement; this distinction requires no additional persisted state or model.

## ChapterOpen — one deliberate visit fact

| Field             | Proposed shape / invariant                                                      |
| ----------------- | ------------------------------------------------------------------------------- |
| id                | Server UUID primary key                                                         |
| userId, chapterId | Required UUID foreign keys                                                      |
| visitId           | Client-generated UUID for an intentional entry, retained through remount/replay |
| occurredAt        | Injected server occurrence time at first acceptance; never a client timestamp   |

Unique `(userId, visitId)` binds a visit to one Chapter. Reuse for a different Chapter conflicts; replay for the same currently eligible Chapter returns the original fact without changing time. Index `(occurredAt, chapterId)` for database-side rolling seven-day aggregates. Work membership derives from Chapter. Store no device fingerprint, IP, user agent, text, page-level history or third-party tracking identifiers in this model.

Only the command creates a row. GET/HEAD, preview, image retry/prefetch, resume and progress/completion create none. Counts use server interval `[now minus seven days, now]`, including the lower boundary and excluding future rows. There is no new public history/ranking endpoint or automatic retention purge. Bound aggregate work in PostgreSQL; do not download all events into application memory.

## Save transaction

1. Authenticate current active/verified actor and parse strict input. Resolve Chapter/Work membership from persistent identity; no userId/workId is accepted as body authority.
2. In a short transaction acquire the feature-namespaced advisory lock for that user/Work, then lock/recheck current account, Work and Chapter eligibility in a consistent order. Reuse the existing catalog policy. No external/file I/O is inside this transaction.
3. Read the unique progress row. If its latest command identity/hash matches an exact replay, return that acknowledgement with no write. Same latest command ID with different immutable input conflicts. A superseded expected version conflicts, without a new save/automatic retry.
4. Require expectedVersion 0 for first creation, or the exact current version for update. Validate content token, locator and reached content. Return unchanged without advancing version/order/timestamps if the accepted state is unchanged.
5. Allocate acceptance order from the database sequence only for a meaningful change; create/update conditionally, increment version once and preserve or first-set completedAt. Commit dependent fields/receipt atomically. Enforce uniqueness even if another writer bypasses the normal path.
6. Return mapped authoritative state. For this user's Work, advisory serialization makes successful acceptance order consistent across Chapters. A rolled-back allocation may leave a sequence gap but no accepted state. Hash-key collisions may only serialize unrelated work, never grant authority.

No blind retry of serialization/deadlock/stale conflicts against newer state. Map them to the documented conflict/refetch flow. If acknowledgement is lost, the client reads current progress and reconciles the unchanged command identity; it cannot manufacture success.

## Derived Work resume and history

Select that user's greatest acceptedOrder among the Work's Chapters, using a bounded indexed query. All three consumers use the same result, never separate pointers or highest Chapter/percentage. Viewing this result and programmatic restoration do not write.

Retain the selected history when Work/Chapter becomes unavailable; return only the permitted unavailable marker, without private content, locator descriptors or a destination. Do not silently select another Chapter. On restored eligibility, verify the anchor against current content. Missing/unverifiable anchors start the same readable Chapter at the beginning with permitted changed-location feedback; lookup and fallback positioning do not update the row. A subsequent eligible first display may produce an explicit save under the distinction above; only an accepted meaningful change moves Work resume. Preserve completion as a historical fact, not proof replacement content was read.

Bookmark removal does not touch either new model. No reset/history-management UI, reading reward, notification or automatic next-Chapter write is added.

## Forward migration, compatibility and recovery

Create one new migration with both tables, required relations/checks/indexes and the acceptance sequence. Do not edit existing authentication/content/media migrations. New tables start empty; never backfill fixture percentages or fabricate visits/completion. Existing model inventory tests must add exactly these two models while preserving all prior identities.

Prove fresh migration, meaningful populated upgrade from the existing schema (and the admitted P06 schema before implementation), repeated deploy and genuine transactional failure/rollback in disposable PostgreSQL. Test same-base concurrent saves, different-Chapter ordering, same-visit concurrent opens, sequence gaps and retained history after withdrawal. Existing auth, publishing and media records must remain unchanged.

Deployment is separately authorized: back up database and referenced media together using [the existing recovery guide](../../docs/operations/media-backup-restore.md), record migration/revision and verify restore. Additive schema lets an older application ignore new tables during application rollback; retain new progress/open data. If database repair is needed, use a reviewed forward correction or restore the verified backup, never an automatic destructive down migration. This PLAN performs none of these operations.
