# P06 personal data model

**Status**: Proposed PLAN design, not a schema migration. Implements [spec](spec.md) FR-001–FR-024 without later-phase tables.

## Persisted records

| Model / proposed table      | Fields                                                                                                      | Invariants and relationships                                                                                                                                           |
| --------------------------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bookmark / `bookmarks`      | `userId` UUID, `workId` UUID, `savedAt` timezone-aware server timestamp                                     | Composite primary key `(userId, workId)`; User and Work FKs with restrictive deletion. One current saved relation, no duplicate dates/history rows.                    |
| WorkRating / `work_ratings` | `userId` UUID, `workId` UUID, `score` integer, `createdAt` and `updatedAt` timezone-aware server timestamps | Composite primary key `(userId, workId)`; User and Work restrictive FKs; database CHECK `score BETWEEN 1 AND 5`, non-null. One current vote independently of Bookmark. |

Prisma uses the existing UUID/timestamptz/mapped-name conventions. User and Work acquire relation fields only; no rating counters, progress, notifications, gifts, soft-delete flag, operation ledger, activity event or new public identity is added. No client may submit ownership or timestamps. Saved dates/changed-rating timestamps use the injected server clock and appropriate database defaults; unchanged duplicates retain existing dates. No speculative timestamp CHECK or soft-delete history is required.

Proposed indexes:

- Bookmark `(userId, savedAt DESC, workId ASC)` for newest-saved personal traversal; `(workId, userId)` for reverse FK lookup. The composite primary key owns uniqueness.
- WorkRating `(workId, userId)` supports aggregate reads/reverse FK lookup; its primary key supports personal state/counts.
- No speculative text-search/index-extension installation. Reuse existing bounded substring filtering and actual content indexes; assess query plans on the representative test set rather than inventing a scale guarantee.

Name the authored database objects explicitly: `bookmarks_pkey`, `work_ratings_pkey`, `bookmarks_user_id_fkey`, `bookmarks_work_id_fkey`, `work_ratings_user_id_fkey`, `work_ratings_work_id_fkey`, `ck_work_ratings_score`, `bookmarks_user_saved_work_idx`, `bookmarks_work_user_idx` and `work_ratings_work_user_idx`. Prisma mappings and authored SQL must agree; error classification cannot treat an unrelated unique/FK failure as an idempotent personal-state replay.

## Lifecycle and independence

| Command/event             | Required committed effect                                                                                                                                                               |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Save an eligible Work     | Insert one Bookmark if absent; if present, preserve its saved date and return it. No rating, progress or notification write.                                                            |
| Remove own bookmark       | Delete that user/Work relation only; absent/unknown/cross-owner state returns the same absent result. Preserve WorkRating and future independent records.                               |
| Undo acknowledged removal | Explicit new eligible save; its new saved date is not a restored historical timestamp.                                                                                                  |
| Set eligible score        | Insert or replace the owner's current integer vote. Same score is a no-op for vote count and existing timestamps; a different committed score updates only that vote.                   |
| Work withdrawn/archived   | Keep personal rows. Public metadata/aggregate eligibility and personal projection follow current visibility. New saves/rating edits are denied; owned bookmark removal remains allowed. |
| Work eligible again       | Existing personal rows apply to the same immutable identity without backfill or duplicate creation.                                                                                     |
| Account suspended         | Block subsequent protected requests/commands. Preserve personal rows and existing vote contribution; no automatic rating moderation.                                                    |

Bookmark and rating operations have no rating-deletion, reader-completion or automatic-save dependency. Restrictive FKs deliberately avoid cascading content/account deletion; those deletion products are outside P06.

## Mutation transaction protocol

`LibraryService` owns one short Read Committed interactive transaction per command:

1. Lock the authenticated User row `FOR SHARE` and recheck current `ACTIVE` plus verified email. Missing/ineligible returns the existing safe unauthorized outcome. Middleware remains necessary but is not the final write precheck.
2. Lock the target Work row `FOR UPDATE`. For save/set-rating require current existing public Work eligibility after acquiring the lock; missing/ineligible gives the same non-disclosing 404. For removal, an unknown Work is simply already absent; do not return its existence.
3. Save uses the exact composite identity and conflict-safe insertion/readback. Remove scopes the delete to authenticated user plus Work ID. Rating uses the exact composite upsert, updating only a changed score. No submitted user ID is accepted.
4. Read back the owning result inside that transaction; a rating response may derive count/mean in one aggregate statement. Commit before confirming success. Lock ordering is User then one Work; do not add a later lock on the category advisory owner or perform network/storage processing inside this transaction.

Existing publication transitions lock the same Work row. If withdrawal wins, the waited-for personal command rechecks and fails without a write. If an eligible personal command wins, withdrawal follows and the relation becomes unavailable on subsequent reads. A concurrent current-user update similarly precedes or follows its protected write. Tests must exercise both orders rather than merely dispatch sequential retries.

Known aborted transaction/deadlock/write-conflict outcomes map to documented 409 `LIBRARY_WRITE_CONFLICT`; unknown infrastructure errors remain safe 500/503 as classified. Do not retry a failed transaction automatically or convert arbitrary uniqueness errors into success. The database primary keys remain the independent race guard for bypass writers. Existing PostgreSQL/Prisma transaction semantics and repository evidence are documented in [research R2](research.md#r2--use-the-existing-publication-serialization-point).

## Read snapshots, aggregation and projections

List, summary and multi-part personal reads use one Repeatable Read transaction: recheck current eligible user in that snapshot, use identical availability/selection predicates for totals/rows, and map only allowlisted fields. Public summary uses the current content Work predicate and one statement for count/average. A snapshot can precede a concurrent withdrawal; later authoritative requests must observe denial/unavailability. No claim is made to revoke bytes already delivered.

The Work/Chapter visibility fragments remain owned by content queries, with existing aliases `w` and `c`. Eligible latest Chapter means the highest Chapter number over the whole currently eligible published set, not the last item in a page. An eligible Work may have no such Chapter, represented as null. No text body, page descriptor, private media ID or protected URL is selected for library output.

Aggregate is `count(current scores)` and `avg(current scores)` over all retained votes for that Work, including subsequently suspended raters. Return integer count and a finite numeric mean in [1,5], null when count is zero. Convert PostgreSQL numeric/count values deliberately and validate safe integer counts; do not store a rounded average or derive one from already rounded values. Display formatting is part of the still-gated presentation, not a new numerical product rule.

### Library entries

- **Available**: `availability: "available"`, stable `workId`, `savedAt`, public-safe `work` containing slug/title/type/storyStatus/coverPath, and `latestChapter` using existing public Chapter summary or null.
- **Unavailable**: exactly `availability: "unavailable"`, stable `workId`, `savedAt`. No title/type/status/slug/link/cover, hidden search key, Chapter facts or historical metadata snapshot.

An internal SQL row may need a Work ID to classify visibility; its unavailable wire variant may not retain any hidden metadata. Filtering/sorting must also avoid inference, not merely hide the selected columns.

- Whole-library totals include every owned Bookmark. Available illustrated/text counts cover only currently available Works; `unavailableCount` is unclassified. Those three counts sum to the whole saved count in the same snapshot.
- Nonempty title search excludes unavailable entries. A specific content-family or canonical story-status filter excludes them; availability/all selection can include them only without hidden-metadata predicates.
- Newest-saved order: `savedAt DESC, workId ASC`, including unavailable entries.
- Title order: available entries first, title `COLLATE "C"` ascending/descending, Work ID ascending; unavailable group uses saved date descending then Work ID ascending.
- Status order: available ongoing, completed, hiatus, cancelled; ties use title `COLLATE "C" ASC`, Work ID ascending; unavailable group last, ordered by saved date/Work ID without current hidden values.
- A fixed snapshot's page membership is deterministic; no historical snapshot across independent page requests is promised while writers change the set.

### Stable private readback

Published-slug state resolves the existing URL to a stable Work UUID for an eligible user without adding a public field to P05. Subsequent UUID state returns only that user's bookmark date/current score. With an owned relation, availability may be available/unavailable. Without either owned relation, return `availability: "unknown"`, null bookmark and null rating for any valid UUID, whether that Work exists or belongs to another user's personal set. This prevents existence enumeration while allowing a removed bookmark or unknown rating command to be reconciled.

This minimal private state is distinct from an unavailable library entry: it may return the caller's own retained score, but no withdrawn Work metadata or other user's state. An opaque Work ID is a lookup handle, never content authorization.

## Forward migration, populated data and recovery

Proposed migration: `packages/database/prisma/migrations/20261102000000_personal_library/migration.sql`, created only during authorized implementation after checking uniqueness against then-current history. It adds empty tables, constraints and indexes; existing users/Works/media/publication records and migration checksums remain unchanged. Do not backfill from personal fixtures or rewrite migrations already present.

Verification uses fresh and pre-P06 populated isolated databases. Snapshot existing row identities/references and representative values before deploying the new migration; confirm preservation, empty personal tables, exact model inventory, direct invalid-write rejection, repeated deploy and recovery from a deliberately failed test transaction/upgrade attempt. Use the existing isolated migration harness conventions; no live `db:migrate:reset`, `db:push` or destructive cleanup is authorized.

Existing isolated teardown that truncates User/Work parents must explicitly include both new children or remove owned personal rows first. New tests clean only their owned fixtures. This is necessary FK compatibility, not a reason to weaken the constraints.

Production rollout remains separately authorized: verify actual migration history, paired database/media backup and owner recovery access; stage the additive migration before enabling new application consumers. An application rollback leaves new tables/data intact and disables new consumers; do not drop personal history. If a migration is partially recorded as failed, inspect actual schema/state and use the existing reviewed forward-recovery process rather than blindly resolving or resetting it. No restore or deployment occurs in PLAN.
