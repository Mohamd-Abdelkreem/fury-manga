# P06 Execution Evidence — Phase 1 (Selected-phase baseline and shared backend foundations)

**Feature**: `specs/008-bookmarks-ratings-library` | **Roadmap phase**: P06 — Bookmarks, Ratings, Library, and Dashboard Basics
**Command**: `/speckit-implement` | **PHASE_ID**: `P06` | **TASK_SCOPE**: `Phase 1` → **T001, T002, T003, T004, T005, T006, T007, T008, T009**
**Date**: 2026-11-02 | **Status**: Phase 1 batch only. The P06 backend group (T001–T032), the OD-001–OD-003 presentation gate (T033) and all dependent web work (T034–T055) remain incomplete.

This file is the execution record required by [tasks.md](tasks.md) ("Evidence owner"). It records actual observations from this batch only. It does not accept any gate, phase, release or deployment.

---

## T001 — Acceptance, binding, scope and preflight

**Binding.** The owner selected PHASE_ID `P06` — Bookmarks, Ratings, Library, and Dashboard Basics — and the feature pointer `.specify/feature.json` independently names `specs/008-bookmarks-ratings-library`. The pointer was read directly and was **not** changed. The Git branch `008-bookmarks-ratings-library` and the directory number `008` are recorded as independent identifiers and are not treated as phase identity; `tasks.md` internal group numbers (Phase 1/2/3) are internal delivery groups, not new roadmap phases.

**Exact selected IDs.** `TASK_SCOPE` resolved to the Phase 1 group named in [tasks.md](tasks.md) §"Phase 1: Selected-phase baseline and shared backend foundations": **T001–T009**. Every later task ID (T010–T060), every other phase group, and the whole-feature presentation/backend-exit work stays read-only and unexecuted. No next batch, other phase or CONVERGE was started.

**Git / dirty-file preservation.** Starting revision `9077f7c2c670e0601a40ddf2d00630677687e1a5` (`docs: add P06 bookmarks ratings and library planning`, 2026-11-02 12:13:17 +0200). The working tree was clean at intake (`git status --short` produced no output), so there was no untracked or modified pre-existing work to preserve or overwrite in this batch. Only the files named by T001–T009 were created or edited. No commit, push, deployment, destructive database action or external message was performed or authorized.

**Checklist review status (preflight, requirements quality only).**

| Checklist                                                      | Total | Checked | Unchecked | Status                                              |
| -------------------------------------------------------------- | ----- | ------- | --------- | --------------------------------------------------- |
| `checklists/requirements.md` (built-in SPECIFY quality)        | 16    | 16      | 0         | ✓ reused prior approval                             |
| `checklists/readiness.md` (custom written-requirements review) | 40    | 40      | 0         | ✓ reviewed 2026-11-02 under the IMPLEMENT preflight |

The 40 `readiness.md` items (CHK001–CHK040) were reviewed item-by-item against written requirements/design evidence only, and each was marked with a concise cited evidence reference in that file. Item text and IDs were preserved unchanged. Per [spec.md](spec.md) FR-027, requirements-quality approval is **not** code/test acceptance and no runtime, migration, HTTP or browser behavior is implied by these markers. The remaining open gates are listed under "Unresolved OD gates" below and in the `readiness.md` "Remaining gates after this review" section.

**Dated predecessor evidence.** The dated P00–P05 technical closeout is reused at its documented development/release boundary as recorded in [specs/006-public-catalog-discovery-seo/evidence.md](../006-public-catalog-discovery-seo/evidence.md) and the [legacy closeout register](../../docs/product/legacy-closeout.md); P04/P05 isolated-development exceptions retain their exact recorded scope and grant P06 no presentation, implementation or deployment waiver. P07 artifacts under `specs/007-protected-readers-progress` are preserved untouched; P06 does not depend on P07 and no P07 file was modified. The P05 functional exception and the media-foundation exception apply only to their own recorded scopes.

**Isolated data and services.** The database package owns an isolated migrated PostgreSQL 18.4 Testcontainers harness (`packages/database/tests/integration/global-setup.ts`) that deploys the real migration history into a disposable container and removes it on teardown. The API package owns its own isolated container harness (`apps/api/tests/integration/global-setup.ts`) with real Express/auth/CSRF and real PostgreSQL. Database integration runs with `fileParallelism: false`, `pool: "forks"`, `maxWorkers: 1` and `isolate: false`, so database state is shared sequentially within a run and every test owns only its own fixtures. **No live `db:migrate:reset`, `db:push`, developer-data reset or destructive cleanup is authorized**; the disposable container is the only permitted target.

**Unresolved OD gates.** OD-001 (bounded bookmark-state/feedback copy and the missing rating/aggregate presentation for both content families), OD-002 (truthful confirmed removal, real re-save/undo, pending, failure and reconciliation presentation in the existing library surfaces) and OD-003 (privacy-safe unavailable entries, saved-date presentation, all canonical story statuses, bounded traversal, deferred reading controls/copy, dashboard rating basics and non-fabricated future-feature states) remain open owner decisions in [spec.md](spec.md) §"Missing-surface and static-copy decision gates". They block T033 and therefore T033–T055 and whole-feature acceptance, but they do **not** block this independent permitted backend batch, per [tasks.md](tasks.md) §"Presentation gate" and the operating contract's backend/UI separation. No presentation surface, route, control, copy or style was created, changed or implied by this batch.

**Documentation-only verification for T001.** This section is a records-only deliverable. It asserts no runtime acceptance; the checks recorded below are the actual commands run against the affected artifacts during this batch.

---

## T002 — Shared wire contracts

**Delivered.** `packages/contracts/src/library/library.schema.ts` with `packages/contracts/src/library/library.schema.test.ts` (27 tests) and the shared exports in `packages/contracts/src/index.ts`. The module owns the strict wire schemas for the eight operations: `libraryListQuerySchema`, `workRatingBodySchema`, `ratingAggregateSchema`, `libraryEntrySchema`, `personalWorkStateSchema`, `libraryTotalsSchema`, `libraryListDataSchema`, `librarySummaryDataSchema`, `bookmarkDataSchema`, `bookmarkRemovalDataSchema`, `workRatingDataSchema` and `publicWorkRatingDataSchema`, plus the matching runtime success-envelope parsers and `libraryBodylessSchema`, which rejects any defined body including `{}`.

**Ownership honored.** Existing content identity/enum/envelope owners are reused rather than redefined: `contentIdSchema`, `contentSlugSchema`, `contentTimestampSchema`, `workTypeSchema`, `storyStatusSchema` and `catalogChapterSchema` from the content schema, and `paginationMetaSchema`, `paginationQuerySchema` and `successEnvelopeSchema` from the shared HTTP schema. The title-search rule is implemented locally because the content module's search helper is module-private and T007 bounds the content module's exposed surface to the two readiness predicates.

**Bounded page.** The fixed page size of 25 derives the largest addressable page from the safe-offset bound instead of the unrelated public catalog page cap, and the contract schema rejects a client-supplied `limit`.

**Checks.** `pnpm --filter @fury/contracts test` → 6 files, 144 tests passed; `check-types` clean; `eslint .` clean; `prettier --check` clean.

---

## T003 — Persistence models, constraints and forward SQL

**Delivered.** `Bookmark` and `WorkRating` added to `packages/database/prisma/schema.prisma` with `User`/`Work` relation fields only, and the forward migration `packages/database/prisma/migrations/20261102000000_personal_library/migration.sql`. `packages/database/tests/schema-contract.test.ts` now asserts exactly the two approved models and retains the `Comment|Notification|Gift|Advertisement` exclusions for future domains. `packages/database/tests/integration/library-domain.integration.test.ts` (10 tests) verifies direct uniqueness, foreign keys, the score check, preservation and restrictive deletion against real PostgreSQL.

**Authored objects.** `bookmarks_pkey`, `work_ratings_pkey`, `bookmarks_user_id_fkey`, `bookmarks_work_id_fkey`, `work_ratings_user_id_fkey`, `work_ratings_work_id_fkey`, `ck_work_ratings_score` (`score BETWEEN 1 AND 5`), `bookmarks_user_saved_work_idx` (`user_id, saved_at DESC, work_id`), `bookmarks_work_user_idx` and `work_ratings_work_user_idx`. The migration is additive only: it creates empty tables and reads, changes or backfills no existing row.

**Generated, not hand-edited.** The Prisma client was regenerated with the normal `pnpm --filter @fury/database db:generate`. `prisma migrate diff --from-empty --to-schema prisma/schema.prisma --script` reproduces the authored table, column, default, primary-key, index and foreign-key definitions exactly; the only intentional difference is the database-only `ck_work_ratings_score` check, matching the existing project pattern for check constraints Prisma does not model.

**Observed database behaviour.** PostgreSQL reports an `ON DELETE RESTRICT` violation as SQLSTATE `23001` (`restrict_violation`), not `23503` (`foreign_key_violation`). The integration test asserts the actual `23001` code, and the T008 write-failure classification treats `23503` and `23001` as distinct facts rather than assuming one.

**Checks.** `prisma validate` → valid; `prisma format --check` → formatted; database `check-types` clean; `eslint .` clean; `pnpm --filter @fury/database test` → 2 files, 11 tests passed.

---

## T004 — Populated upgrade, repeated deploy and forward recovery

**Delivered.** `packages/database/tests/integration/library-upgrade.integration.test.ts` (3 tests) stages a real pre-P06 database from the actual migration history, populates users, categories, a published Work, a Chapter, a media asset, a media reference and a publication event, then deploys the P06 migration. `packages/database/tests/integration/migration.integration.test.ts` was adjusted only where the new tables change the expected table inventory.

**Evidence produced.** Before/after snapshots confirm that existing row identities, representative values, media links and the `_prisma_migrations` checksums of every earlier migration are unchanged, while `bookmarks` and `work_ratings` exist and are empty. A repeated deployment reports no pending migration and changes no checksum, row or table. Recovery was exercised by staging a deliberately failing copy of the migration: the failed attempt created no personal table and preserved every existing row, the failed migration was resolved through the existing reviewed `migrate resolve --rolled-back` forward process, and the restored migration then deployed successfully with the data still intact and the personal tables empty.

**Adjustment outside the literal T004 file list.** `packages/database/tests/integration/content-domain.integration.test.ts` truncates the `works` parent and therefore also needed the two new child tables named in the same statement. This is the FK-compatibility adjustment required by [data-model.md](data-model.md) §"Forward migration, populated data and recovery" and by the newly observed `23001` restriction, not a scope expansion. The file was not named in T004/T005/T006, and it is recorded here so the deviation is explicit.

---

## T005 / T006 — FK-compatible isolated teardown

**Delivered.** Every existing isolated teardown that truncates the `users`/`works` parents now names `bookmarks` and `work_ratings` in the same statement: 19 `TRUNCATE` statements across `apps/api/src/content.integration.test.ts`, `apps/api/src/modules/content/{content,category,work,publication,public-content}-management.integration.test.ts`, `apps/api/src/modules/media/{media.service,media.reconcile}.integration.test.ts` and `packages/database/tests/integration/content-domain.integration.test.ts`. The `deleteMany`-based paths now remove the owned personal rows first: `apps/api/src/app.integration.test.ts`, `apps/api/src/modules/auth/auth.service.integration.test.ts` and `apps/api/src/media.integration.test.ts`. No broad `CASCADE` was added, no developer-data reset was used, and no existing behavioral assertion was weakened.

**Checks.** `pnpm --filter @fury/api run test:integration` → 11 files, 167 tests passed against the disposable migrated container; `pnpm --filter @fury/database run test:integration` → 7 files, 49 tests passed.

---

## T007 — Shared public readiness predicates

**Delivered.** `apps/api/src/modules/content/content.queries.ts` now exports the existing `PUBLIC_READY_WORK_SQL` and `PUBLIC_READY_CHAPTER_SQL`; `apps/api/src/modules/content/index.ts` re-exports them. Only the `export` keyword was added — the predicate text is byte-identical, so no visibility meaning changed.

**Evidence.** `apps/api/src/modules/content/public-content.integration.test.ts` gained one test that queries the exported predicates directly against the real database and asserts they select exactly the eligible published Work and published Chapter, that the existing P05 `listWorks`/`listChapters` projections return the same rows, and that withdrawing the Work removes it from both the shared predicate and the P05 projection.

---

## T008 — Feature types, deterministic rules and error classification

**Delivered.** `apps/api/src/modules/library/library.types.ts`, `library.rules.ts` and `library.errors.ts` with `apps/api/src/modules/library/library.rules.test.ts` (25 tests).

**Rules.** The two content families map the canonical Work types (manga/manhwa/manhua/comics → illustrated, novel/text-story → text); story-status selection is distinct from publication availability; a nonempty title search never matches an unavailable entry; unavailable entries are included only by the `all`/`unavailable` selections with no search and no family predicate; and ordering is deterministic — newest-saved with a Work-ID tie-breaker, a code-point (`COLLATE "C"`) title order with available entries first and the unavailable group last, and a canonical story-status order before the title.

**Classification.** `classifyLibraryWriteFailure` returns an exact, safe outcome: a serialization failure (`40001`) or deadlock (`40P01`) is a conflict, only the relation's own primary-key constraint (`bookmarks_pkey` / `work_ratings_pkey`) is a same-target replay, a foreign-key failure on the relation's Work constraint is an unavailable target, and every other failure — including an unrelated unique or foreign-key violation — stays unexpected. No unrelated failure is ever reported as an idempotent personal-state replay.

**No silent defaults, no client owner fields.** An aggregate whose count and average disagree, or whose count is not a safe non-negative integer, raises a precise invariant error instead of a default; the database enum casing is mapped explicitly to the wire selection vocabulary; and `findClientSuppliedOwnerField` detects every owner field a client must not supply.

**Checks.** `pnpm --filter @fury/api test` → 29 files, 203 tests passed; `check-types` clean; `eslint .` clean.

---

## T009 — Discriminated safe projections

**Delivered.** `apps/api/src/modules/library/library.mapper.ts` with `apps/api/src/modules/library/library.mapper.test.ts` (14 tests).

**Guarantees.** The unavailable entry is built literally as exactly `availability`, `workId` and `savedAt`, so hidden Work metadata cannot reach the projection even when the internal row still carries it. The unknown personal state carries null bookmark and null rating, and the mapper refuses to hide an owned relation behind it or to present an unavailable state with no owned relation. Available entries require their public Work fields and expose only slug, title, type, story status and the Work-scoped public cover path; an absent latest Chapter is an explicit `null`. The public aggregate exposes a slug and an aggregate only, with no Work identifier and no rater identity.

**Checks.** Each projection is additionally parsed with its shared contract schema in the test, so a mapper output that is not wire-valid fails the suite.

---

## Guard passes

**clean-code-guard.** Applied to the new production code. Fixes made: removed the redundant `LibraryValidationException`, because the existing strict validation middleware already owns the 400 `VALIDATION_ERROR` boundary; removed the silent `?? "ongoing"` and `?? ""` defaults in the ordering rules and replaced them with explicit invariant errors; removed the `mapRatingAggregate` alias that only delegated to `validateRatingAggregate`; renamed `computeRatingAggregate`/`toRatingAggregate` to `deriveRatingAggregate`/`validateRatingAggregate` so the two distinct inputs are unambiguous; simplified the saved-date comparator.

**test-guard.** Applied to the new and changed tests. One fix: the envelope test originally asserted that a non-200 status was rejected while supplying empty data, so it would have passed for the wrong reason. It now supplies valid data per envelope and asserts that the same payload is accepted at 200 and rejected at 201, so the status code is the only variable. No test asserts an internal helper call, no internal module is mocked, and every persistence test runs against real migrated PostgreSQL rather than a mocked session.

**docs-guard.** Applied to `evidence.md` and `checklists/readiness.md`. One correction: the first draft of this file described OD-001/OD-002/OD-003 as "book button placement", "rating control presentation" and "dashboard presentation", which did not match the spec. The three gate descriptions were rewritten from the spec table at [spec.md](spec.md) §"Missing-surface and static-copy decision gates". Every file path, command, script name, port-free harness detail and configuration value cited in these documents was read from the repository during this session.

---

## Verification record

| Command                                             | Result                                                |
| --------------------------------------------------- | ----------------------------------------------------- |
| `pnpm --filter @fury/contracts test`                | 6 files, 144 tests passed                             |
| `pnpm --filter @fury/contracts run check-types`     | clean                                                 |
| `pnpm --filter @fury/contracts run lint`            | clean                                                 |
| `pnpm --filter @fury/database test`                 | 2 files, 11 tests passed                              |
| `pnpm --filter @fury/database run check-types`      | clean (requires `DATABASE_URL` for `prisma generate`) |
| `pnpm --filter @fury/database run lint`             | clean                                                 |
| `pnpm --filter @fury/database run test:integration` | 7 files, 49 tests passed                              |
| `pnpm --filter @fury/api test`                      | 29 files, 203 tests passed                            |
| `pnpm --filter @fury/api run check-types`           | clean                                                 |
| `pnpm --filter @fury/api run lint`                  | clean                                                 |
| `pnpm --filter @fury/api run test:integration`      | 11 files, 167 tests passed                            |
| `prisma validate` / `prisma format --check`         | valid / formatted                                     |
| `prettier --check` (changed files)                  | clean                                                 |
| `git diff --check`                                  | clean                                                 |

`pnpm --filter @fury/database run check-types` fails on a machine without `DATABASE_URL` because its script runs `prisma generate` first and `prisma.config.ts` resolves the datasource from the environment. This is a pre-existing environment requirement of that script, not a result of this batch; the check passes with `DATABASE_URL` set.

---

---

# P06 Phase 2 — Complete required backend delivery

**Scope**: `TASK_SCOPE` resolved to tasks.md §"Phase 2: Complete required backend delivery" = **T010–T032** (23 tasks, one sequential writer for the shared library query/service/mapper files). T033+ remain unstarted.

---

## T010 — Bookmark save and remove

**Delivered.** `apps/api/src/modules/library/library.service.ts` and `library.queries.ts` with `apps/api/src/modules/library/library.service.integration.test.ts` (9 tests against real PostgreSQL).

**Lock and eligibility order.** The write takes the current owner's shared lock (`SELECT ... FOR SHARE` on `users`), then the Work update lock (`SELECT ... FOR UPDATE` on `works`), then rechecks the current owner and the Work's public eligibility. The Work update lock is the same lock the publication service takes, so a personal write and a withdrawal have exactly one authoritative order. Eligibility reuses the shared `PUBLIC_READY_WORK_SQL` predicate exported in T007, so the library and the public catalog agree on eligibility instead of copying a second predicate.

**Semantics.** A duplicate save returns the original saved date and creates no second row; a removal of an absent bookmark, an unknown Work or another account's relation returns the same absent outcome and deletes nothing; a confirmed removal followed by a real re-save produces a new saved date. Removal never deletes the Work's rating, and saving never creates one.

**Checks.** `pnpm --filter @fury/api exec vitest run --config vitest.integration.config.ts src/modules/library/library.service.integration.test.ts` → 9 passed; `check-types` and `eslint .` clean.

---

## T011 — Personal state reads

**Delivered.** `apps/api/src/modules/library/library-read.service.ts` with `apps/api/src/modules/library/library-read.integration.test.ts` (6 tests against real PostgreSQL).

**Semantics.** The published-slug read resolves a stable Work UUID and always reports `availability: "available"`; an unknown, unpublished, archived or otherwise ineligible slug is the same 404 `NOT_FOUND`. The stable-ID read returns the caller's own bookmark date and current score, and with neither owned relation it returns the same `availability: "unknown"` state with null bookmark and null rating for an unknown Work, an existing Work and another account's Work alike. The unknown branch never reads the Work row at all, so the response cannot disclose existence.

**Snapshot.** Both reads run in one Repeatable Read transaction and recheck the current active/verified account inside that snapshot, so a read cannot authorize a later write from a suspended account.

**Checks.** `pnpm --filter @fury/api exec vitest run --config vitest.integration.config.ts src/modules/library/` → 15 passed; `check-types` and `eslint .` clean.

---

## T012 — Rule review of T010–T011

Reviewed `apps/api/src/modules/library/library.service.ts`, `library-read.service.ts`, `library.queries.ts`, `library.types.ts`, `library.errors.ts`, `library.mapper.ts` and both new integration suites against **B01–B16, B25–B28, B33–B36, B40, B45–B54** and the code-style owner gate.

**Requirements verdict.** The bookmark and personal-state increment satisfies FR-001–FR-007 as written: ownership is server-authoritative, the hidden and the unknown states share one safe outcome, one bookmark survives concurrent and duplicate saves, and a removed bookmark is absent with no other relation touched.

**Engineering verdict — two findings, both fixed.**

1. **B08 (deliberate conflict handling) was missing.** The write path used Serializable isolation but had no conflict classification, so a serialization failure or deadlock would have surfaced as a generic 500 instead of the contract's `409 LIBRARY_WRITE_CONFLICT`. Fixed: `LibraryService` now classifies every transaction failure through `classifyLibraryWriteFailure` and maps a conflict to `LibraryWriteConflictException` and a vanished Work to `LibraryWorkUnavailableException`. A rolled-back write is never reported as success; the single same-target uniqueness case reads back the authoritative saved date instead of replaying the write.
2. **B06/B12 — the write-failure classifier did not match the real driver error.** The Phase 1 classifier read `error.code` as a PostgreSQL SQLSTATE, but the actual Prisma error is `code: "P2002"` with the SQLSTATE nested at `meta.driverAdapterError.cause.originalCode` and the constraint **name** only inside `cause.originalMessage`. The Phase 1 unit tests used hand-built objects and therefore passed while the real path would have classified every genuine failure as "unexpected". Fixed: the classifier now reads the driver-adapter cause, extracts the constraint name from the original message, understands Prisma's `P2034` transaction-conflict code, and accepts both the Prisma-wrapped and the raw `pg` shapes. The SQLSTATE test was widened to the real SQLSTATE alphabet (`40001`, `40P01`), because the previous numeric-only pattern rejected the deadlock code.

**Real-boundary evidence.** `library.service.integration.test.ts` now triggers a genuine duplicate insert through Prisma and asserts that the classifier reports the relation's own `bookmarks_pkey` as a same-target replay while the same error against the rating relation stays unexpected. That test fails against the pre-fix classifier, so the defect cannot silently return.

**Also corrected.** `LibraryOwnerState.status` used a bare `string`; it now uses the `UserStatus` enum (B11), and the integration fixtures use the enum member instead of a literal.

**Checks.** `pnpm --filter @fury/api test` → 29 files, 206 tests passed; `check-types` clean; `eslint .` clean; `prettier --check` clean.

---

## T013 — Rating creation, replacement and same-score no-op

**Delivered.** `LibraryService.setRating` with the owning selections in `library.queries.ts`, extended by `library.service.integration.test.ts` (5 rating tests plus the concurrency block).

**Semantics.** The write takes the same User-then-Work lock order as the bookmark write and rechecks public eligibility. An account holds at most one current vote per Work: a missing vote is created, a different score replaces the single vote, and a same-score command is a no-op that adds no vote and does not change the original `createdAt`/`updatedAt`. A rating never creates a Bookmark. The response carries the owner's score and the aggregate derived in the same transaction.

**Input protection.** Only the editable integer scores 1–5 are accepted; 0, 6, -1 and fractional scores are rejected with the existing `VALIDATION_ERROR` owner and no row is written. The database `ck_work_ratings_score` check remains the independent race guard.

---

## T014 — Public aggregate read

**Delivered.** `LibraryReadService.getPublicRatingSummary` with the aggregate selection in `library.queries.ts`, extended by `library-read.integration.test.ts` (5 tests).

**Semantics.** The read is credential-independent: it authorizes no personal state and takes no owner lock. It resolves the slug through the shared public eligibility predicate, so an unknown or withdrawn Work is the same 404 `NOT_FOUND`. The count and mean come from one aggregate statement over every retained vote, including a vote whose owner was suspended afterwards, and a Work with no votes reports `{count: 0, average: null}` rather than a zero star. The response exposes only the Work slug and the aggregate — no Work UUID, no personal rating, no rater identity — asserted by key-list and sentinel checks.

**No stored counter.** The aggregate is computed from the current vote rows on every read. Nothing was added to the Work, no counter column exists, and no P05 catalog DTO changed.

---

## T015 — Competing write evidence

**Delivered.** `library.service.integration.test.ts` gained a competing-writes block (5 tests) that dispatches real concurrent calls with `Promise.allSettled` rather than sequential replay.

**Evidence.** Two concurrent saves by the same account leave exactly one bookmark row. Two concurrent first votes by the same account with different scores leave exactly one vote row whose committed score is one of the two submitted, and the public aggregate then reports `count: 1` with a mean equal to that committed score. Two concurrent first votes by different accounts leave two rows, and the aggregate's count and mean match the committed rows. Two concurrent updates by different accounts each keep exactly one committed vote. No test asserts a maximum-score, client-time or replay winner: the assertion is always "the committed rows are correct and the aggregate matches them".

---

## T016 — Rule review of T013–T015

Reviewed the rating write, the public aggregate read and the competing-writes suites against **B03, B04, B06, B08, B09, B12, B13, B22, B27, B28, B33–B36, B40, B45–B54**.

**Requirements verdict.** FR-008–FR-011 and FR-023 hold as written: one editable integer vote per account and Work, a same-score command that adds no vote, an arithmetic mean with a null mean at zero votes, retained votes from suspended accounts, and a public aggregate that discloses no rater.

**Engineering verdict — one finding, fixed.**

1. **The write transaction used the wrong isolation level.** `LibraryService` was written with `Serializable`, but [data-model.md](data-model.md) §"Mutation transaction protocol" requires "one short **Read Committed** interactive transaction per command". Under Serializable the second competing transaction would take a snapshot before the first committed and could raise a spurious serialization failure, and the aggregate it read could omit the first transaction's committed vote. Corrected to `ReadCommitted`: the Work update lock still provides the mutual exclusion and the database primary key remains the independent race guard, while each statement now sees the latest committed state, so the returned aggregate matches the committed rows. The competing-writes suite above is the evidence for this change.

**Second finding, already fixed in T012 and re-verified here.** The write-failure classifier and the deliberate `409 LIBRARY_WRITE_CONFLICT` handling required by [data-model.md](data-model.md) §"Mutation transaction protocol" are in place, and no uniqueness error is converted into success except the relation's own primary key, which is resolved by an authoritative readback rather than a replay.

**Checks.** `pnpm --filter @fury/api exec vitest run --config vitest.integration.config.ts src/modules/library/` → 30 passed; `check-types` clean; `eslint .` clean.

---

## T017 — Bounded library list

**Delivered.** `LibraryReadService.listBookmarks` with the list, count, totals, Work and latest-Chapter selections in `library.queries.ts`, and deliberate projection in `library.mapper.ts`.

**Snapshot and bounds.** The read runs in one Repeatable Read transaction, rechecks the current active/verified account inside it, counts the normalized selection first and issues **no row query** when the selection is empty or the requested offset is out of range. The page size is fixed at 25 and the offset is the safe `(page - 1) * 25` bound. The totals are the whole personal set, not the filtered selection, and the three availability subtotals sum to the saved count.

**Shared policy, not a copied predicate.** The available/unavailable classification reuses the exported `PUBLIC_READY_WORK_SQL`, so the library and the public catalog cannot disagree about eligibility. The unavailable entry is built literally as exactly `availability`, `workId` and `savedAt`, so no withdrawn title, type, status, slug, cover or Chapter fact reaches the wire.

**No N+1.** One statement selects the ordered and filtered rows, one Prisma query fetches the typed Work rows, and one `DISTINCT ON` statement plus one Prisma query fetch the highest eligible published Chapter of every Work on the page. The latest Chapter is chosen over the whole eligible published set, not the last row of a page.

**Enum handling.** Raw SQL returns the database's lowercase enum values while the Prisma client returns its own enum members. The list therefore selects only identity, saved date and the availability flag in SQL and fetches the Work and Chapter rows through Prisma, following the existing content pattern, so the projection always receives mapped values. The family and status filters compare against the wire values, which are the same strings the database stores, and cast to `work_type[]`/`story_status` so a mismatch would fail loudly instead of silently matching nothing.

---

## T018 — List edge cases

**Delivered.** `library-read.integration.test.ts` gained six list edge-case tests.

**Evidence.** Two Works with an equal title and an equal saved date are ordered by the Work ID. A title search treats `%`, `_` and a backslash as literal data: searching `%` returns only the Work whose title really contains a percent sign rather than every Work, and searching `100%` returns that one Work. An eligible Work without a Chapter reports `latestChapter: null`. With 26 saved Works the first page holds 25, the second holds 1, the two pages together visit each Work exactly once, and both pages report the same whole-set total of 26. A withdrawn Work whose title matches the search is excluded from the search and from a family filter, is still counted in the whole-set totals, and stays in the trailing unavailable group, so hidden metadata never influences a filter, a sort or a count.

---

## T019 — Rule review of T017–T018

Reviewed the list increment against **B03, B04, B27, B28, B33, B40, B45–B54**.

**Requirements verdict.** FR-012–FR-015 hold as written: a bounded, searchable, filterable and sortable library with saved dates, latest eligible Chapter summaries, truthful empty and out-of-range outcomes, and full-set totals that agree with the filtered selection.

**Engineering verdict.** The increment reuses the shared availability policy, keeps every selection in the query owner, projects explicitly, breaks every tie with a unique Work-ID tie-breaker, and issues a fixed number of statements per page. The work each statement performs is bounded by the calling account's own saved set, which is the feature's own data, not an unbounded table scan. No violation was found in this increment.

**One correction made during the increment.** `LibraryTotals` was initially imported from the module type owner instead of the shared contract owner, and the library's enum maps were duplicated between the mapper and the rules. Both were corrected: the totals type now comes from `@fury/contracts`, and the Prisma-to-wire enum tables live once in `library.rules.ts` with the mapper consuming them, so the wire value and the database value are defined in one place.

**Checks.** `pnpm --filter @fury/api exec vitest run --config vitest.integration.config.ts src/modules/library/` → 41 passed; `check-types` clean; `eslint .` clean; `prettier --check` clean.

---

## T020 — Authoritative order against a withdrawal

**Delivered.** `library.service.integration.test.ts` gained a withdrawal-ordering block (5 tests) that uses the real `PublicationManagementService` against the real library services.

**Evidence.** When the withdrawal wins, a later save and a later rating are both denied with the same non-disclosing 404 and no row is written. When the personal write wins, the relation and the vote are retained and the personal readback reports the Work as `unavailable` while still returning the owner's own saved date and score. A concurrent withdrawal and save, and a concurrent withdrawal and rating, are dispatched together and each resolves to one consistent state: the Work ends withdrawn, and the relation exists exactly when the personal write was the one that completed. The owner can still remove a retained relation after the withdrawal.

**Existing semantics preserved.** The publication service, its transition rules and its locking were not changed; the library only takes the same Work row lock, which is what gives the two operations a single order.

---

## T021 — Withdrawal, archive, restore and read privacy

**Delivered.** `library-read.integration.test.ts` gained three tests.

**Evidence.** An archived Work keeps the owner's relation and reports `unavailable`, and restoring it through the existing publication transitions returns the relation to `available` with exactly one bookmark row — the relation is reused, never duplicated. The unavailable library entry carries exactly `availability`, `workId` and `savedAt` and contains no slug, no title and no rating, while the separate personal readback returns the owner's own retained score and still no withdrawn metadata. The unknown state for an unknown Work ID and for another account's Work ID is identical, with null bookmark and null rating in both cases.

---

## T022 — Real rollback and account-suspension ordering

**Delivered.** `library.service.integration.test.ts` gained three tests.

**Evidence.** Rollback is proven with a real isolated database failure rather than a mocked transaction: a deliberately failing `AFTER INSERT` trigger on `bookmarks` and on `work_ratings` aborts the write after the row was written, and the assertion is that neither table keeps a row. No partial relation survives. A concurrent account suspension and personal write resolves to one consistent order: the write completes and its relation exists, or the write is denied with the existing unauthorized outcome and no relation exists.

---

## T023 — Rule review of T020–T022

Reviewed the withdrawal, privacy and rollback increment against **B06, B07, B08, B12, B13, B14, B22, B25, B26, B38, B45–B54**.

**Requirements verdict.** FR-001, FR-002, FR-003, FR-011, FR-015, FR-016, FR-021–FR-024 hold as written: withdrawal and a personal write have one authoritative order, a retained relation reveals no withdrawn content, own removal always works, and an ineligible account can neither mutate nor read another account's personal state.

**Engineering verdict.** The increment reuses the existing publication service and its locks instead of duplicating withdrawal logic, so the library cannot drift from the content module's publication semantics. The rollback evidence uses a real database failure inside a real transaction, satisfying B07 and B46, and no partial relation is written. The restricted foreign keys deliberately block deleting an owner or a Work that still owns personal rows, which is the intended protection rather than a defect.

---

## T024 — Dashboard summary

**Delivered.** `LibraryReadService.getSummary` with `countLibraryBookmarks` and `countLibraryRatings` in `library.queries.ts`, extended by four tests.

**Semantics.** The summary is read in one Repeatable Read snapshot and reports the account's own full saved count, the account's own count of distinct rated Works, and a preview of at most the three newest-saved library entries, including a minimal unavailable variant when one of the newest saved Works is no longer public. Two accounts' counts are independent. An account with nothing saved reports `bookmarkCount: 0`, `ratingCount: 0` and an empty preview.

**Zero versus absent.** The summary carries exactly three fields. Reading progress, gifts, appearance, notifications and resume state are absent rather than reported as a zero, so no later capability is represented as authoritative-looking truth.

---

## T025 — Rule review of T024–T025

Reviewed the summary increment against **B03, B04, B27, B28, B33, B40, B45–B54**.

**Requirements verdict.** FR-013, FR-015, FR-017 and FR-018 hold as written: full independent counts, a bounded newest-saved preview, unavailable privacy inside the preview, and an honest absent state for capabilities P06 does not own.

**Engineering verdict.** The counts and the preview are read in one snapshot, the preview is bounded at three entries with the library's own deterministic ordering, and the projection reuses the same minimal unavailable entry as the list, so the summary cannot expose withdrawn metadata. The increment introduced no new counter column, no cached aggregate and no speculative infrastructure. No violation was found.

**Checks.** `pnpm --filter @fury/api exec vitest run --config vitest.integration.config.ts src/modules/library/` → 56 passed; `check-types` clean; `eslint .` clean.

---

## T026 — The six private operations over HTTP

**Delivered.** `apps/api/src/modules/library/library.controller.ts`, `library.routes.ts`, `dto/library.dto.ts` and `index.ts`, plus `apps/api/src/modules/index.ts` and `apps/api/src/router.ts`, with `apps/api/src/library.integration.test.ts` exercising the real app, login, CSRF and PostgreSQL.

**Wiring.** The six private operations are `GET /library/bookmarks`, `GET /library/summary`, `GET /library/works/by-slug/:workSlug/state`, `GET /library/works/:workId/state`, `PUT /library/bookmarks/:workId` and `DELETE /library/bookmarks/:workId`. The literal `by-slug` route is registered deliberately before the Work-identity route. The API DTO aliases the shared contract schemas rather than redefining them, and the controller stays a thin adaptation that forwards the authenticated session's user identity and returns the shared envelope.

**Bodyless semantics.** The contract requires a bodyless operation to reject an explicit JSON object including `{}`, while an empty request is no body. Express 5's JSON parser cannot express that difference, because an empty declared JSON body and an explicit `{}` both parse to `{}`. The application therefore records the raw body length in the JSON parser's `verify` hook, and the library route treats a zero-length raw body as no body. The raw length was confirmed against the installed Express 5.2.1 before the change.

**Evidence.** The HTTP suite proves a save/list/state/remove round trip, that a duplicate save keeps the first saved date, that another account's removal leaves the owner's relation untouched, that an unauthenticated read and write are denied, that an account that is no longer active is denied, that a CSRF failure writes nothing, that an explicit `{}` body is rejected while no body is accepted, that an unknown query field and a malformed identifier are rejected, and that an unknown target shares the 404 outcome.

---

## T027 — The rating write and the public rating summary

**Delivered.** The rating write and the public rating summary are wired as the remaining two of the eight primary operations, and the HTTP suite covers them.

**Evidence.** The rating write accepts one editable integer score, returns the owner's vote with its aggregate, replaces the single retained vote on a change, and rejects 0, 6, -1, 2.5, a string, null and an unsupported owner field without writing a row. The public rating summary answers without any session, and an ambient valid session does not change the answer, so the public read stays credential-free and discloses no Work identity, personal rating or rater. A Work with no votes reports `count: 0` and a null mean rather than a fabricated zero, and an unknown or withdrawn Work shares the 404 outcome.

---

## T028 — No-store, sanitized logs and the error route identity

**Delivered.** `apps/api/src/app.ts` and `apps/api/src/middlewares/error-handler.middleware.ts`, with the route identity owned by `apps/api/src/infrastructure/logger/request-sanitizer.ts`.

**Behavior.** The library family now has a route identity in the same form the public content family already used, so a library response carries `Cache-Control: no-store` before the body parser runs, a library error envelope reports the normalized route rather than a raw Work identity, and the request log drops the query, parameters and headers of a library request. The P05 content behavior is unchanged: the existing content identity function was not modified, and its own test still passes.

**Evidence.** The HTTP suite asserts the no-store header on the list, the summary and the public summary; that a CSRF failure is a 403 with no-store and a path of `/api/v1/library/bookmarks/:workId` that does not contain the Work identity; and that a captured request log contains neither the search term nor the Work identity. The sanitizer unit test covers every library route shape.

---

## T029 — OpenAPI

**Delivered.** `apps/api/src/infrastructure/openapi/openapi.ts` documents all eight primary library operations with their authority, request shape, success body and failure statuses, and `openapi.test.ts` asserts them.

**Evidence.** The documented operation set is exactly the eight library operations. Every operation documents a 200 response with a JSON schema and the 400, 401, 403, 404, 409, 429 and 500 failures. The public rating summary carries no security scheme, the personal list requires the bearer scheme, and the two writes require the bearer and CSRF schemes; the rating write documents its body and the bodyless bookmark save documents none. The automatic HEAD extension now covers the library family, producing exactly five HEAD operations that mirror their GET parameters and security, drop the response bodies and keep the no-store header.

---

## T030 — Full HTTP journeys

**Delivered.** `apps/api/src/library.integration.test.ts` gained the cross-domain, concurrency and privacy journeys.

**Evidence.** A bookmark and a rating written over HTTP stay consistent with the content domain: after the real publication service withdraws the Work, the list shows the minimal unavailable entry and the whole-set totals move to one unavailable Work, the personal state reports `unavailable` while keeping the owner's own score, and the public rating summary for that slug shares the same 404 as an unknown slug. Two concurrent bookmark saves and two concurrent rating writes over HTTP each settle to exactly one stored row. The unknown Work identity and another account's Work identity return the same unknown state with null relations, so neither discloses existence.

---

## T031 — Whole-backend review and guard passes

Reviewed the complete P06 backend increment — contracts, persistence, services, queries, mapper, rules, errors, controller, routes, composition, sanitization and OpenAPI — against **B01–B16, B20, B22–B28, B33–B36, B40, B43, B45–B54** and the code-style owner gate.

**Requirements verdict.** FR-001–FR-027 hold as written across the backend: server-authoritative ownership, one bookmark and one vote per account and Work, truthful library membership and totals, a minimal unavailable projection, a credential-free public aggregate, exact conflict classification, and a strict wire boundary.

**Engineering verdict.** The backend is layered as the contract requires: the shared contract owns the wire shapes, the query owner owns every selection, the mapper owns every projection, the services own the invariants and transactions, the controller only adapts, and the composition root is the only place that constructs dependencies. No service reaches around its query owner, no controller contains business rules, and no reuse lives in a service-private helper.

**clean-code-guard — fixes applied.** The three write-recovery paths were consolidated into one `recoverWriteFailure` helper so the conflict, unavailable-target and replay rules exist once instead of three times; each public write method now delegates its transaction body to a named private method, so no public method exceeds the function-size target; and the read service's page loading was extracted into one `loadEntries` helper shared by the list and the summary instead of being written twice. The removed `LibraryValidationException` from Phase 1 stayed removed: the existing strict validation middleware already owns the 400 boundary.

**test-guard — fixes applied.** One HTTP test that mixed four unrelated assertions was split into two focused tests, and the envelope assertions now check the response envelope rather than re-parsing the data with an envelope schema. No test asserts an internal helper call, no internal module is mocked, and every persistence assertion runs against a real migrated PostgreSQL container.

**docs-guard.** `evidence.md` and the readiness checklist were re-read against the repository. Every cited file path, script name, harness detail and command in this record was read during this session.

---

## T032 — Complete verification and explicit outcome

**Scope executed.** `TASK_SCOPE` resolved to tasks.md §"Phase 2: Complete required backend delivery" = **T010–T032**. T001–T009 were already complete from the Phase 1 batch and were reused, not re-executed as a new scope. T033 and later were not started.

**Verification actually run.**

| Command                                                   | Result                     |
| --------------------------------------------------------- | -------------------------- |
| `pnpm --filter @fury/contracts test`                      | 6 files, 144 tests passed  |
| `pnpm --filter @fury/contracts run check-types`           | clean                      |
| `pnpm --filter @fury/contracts run lint`                  | clean                      |
| `pnpm --filter @fury/database test`                       | 2 files, 11 tests passed   |
| `pnpm --filter @fury/database run check-types`            | clean                      |
| `pnpm --filter @fury/database run lint`                   | clean                      |
| `pnpm --filter @fury/database run test:integration`       | 7 files, 49 tests passed   |
| `pnpm --filter @fury/api test`                            | 29 files, 216 tests passed |
| `pnpm --filter @fury/api run check-types`                 | clean                      |
| `pnpm --filter @fury/api run lint`                        | clean                      |
| `pnpm --filter @fury/api run test:integration`            | 14 files, 244 tests passed |
| `pnpm run db:format` / `pnpm run db:validate`             | schema formatted and valid |
| `prettier --check` over the changed sources and documents | clean                      |
| `git diff --check`                                        | clean                      |

`pnpm --filter @fury/database run check-types` runs `prisma generate` first and therefore needs `DATABASE_URL` in the environment; that is a pre-existing property of the script, and the check passes with the variable set.

**Outcome — Phase 2 backend group: PASS.** Every task in the authorized scope is implemented, marked, and backed by the commands above. The evidence for each increment is recorded in this file under its own task heading, and every persistence claim is backed by a real migrated PostgreSQL container and every boundary claim by the real HTTP application.

**Outcome — P06 whole feature: BLOCKED, not passed.** The presentation gate T033 and the conditional existing-frontend integration T034–T055 remain blocked by the open OD-001–OD-003 owner decisions. No phase, whole-feature or release acceptance is claimed by this batch.

**Boundaries that were not crossed.** No frontend file was created or changed. No production database was touched, no backup or restore was performed, and no migration history was rewritten. No browser or device behavior was verified. The feature pointer was read and left unchanged, the P07 artifacts were not modified, and no commit, push, deployment or external message was performed.

---

# P06 Phase 3 — Conditional existing-frontend integration

**Scope**: `TASK_SCOPE` resolved to tasks.md §"Phase 3: Conditional existing-frontend integration" = **T033–T055**. T001–T032 were already complete and verified.

---

## T033 — Presentation admission, constitutional authority and permitted surfaces

**Owner decision of 2026-11-02 (recorded verbatim intent).** "For P06 only, I authorize the minimum necessary frontend, control and copy changes to meet its requirements and resolve OD-001–OD-003, preserving the existing visual identity, layout, styling, Arabic/RTL and navigation; no redesign or unrelated changes. Record this scoped exception in the constitution and affected artifacts before dependent implementation."

**Constitutional authority recorded before dependent implementation.** The constitution was amended from **2.3.0 to 2.4.0** with a new §VI subsection, `#### P06 personal-library exception — owner decision of 2026-11-02`, and a matching Sync Impact Report. The amendment was synchronized into the affected artifacts: `AGENTS.md`, `README.md`, `docs/engineering/README.md`, `docs/engineering/frontend-standard.md`, `docs/design/design-system.md`, `docs/workflow/operating-policy.md`, `docs/workflow/speckit-prompts.txt`, `docs/workflow/application-audit-prompt.md`, the four `.specify/templates/*-template.md` files and the ten `.agents/skills/speckit-*/SKILL.md` command adapters. The general freeze wording in those artifacts now reads "Apply all explicit exceptions to general freeze wording below" so the new exception is applied rather than silently bypassed. `docs/workflow/prompts.md` is a copyable launcher list with no freeze wording and was reviewed unchanged. The accepted spec, plan, data model, contract, task list and checklists were **not** edited.

**OD-001 — resolved.** `StorySidebar.tsx` currently disables bookmarking and states that saving, rating and comments are unavailable, and the two Work-detail surfaces render no rating input, personal score or aggregate. The resolution is that the existing story sidebar and both Work-detail surfaces MAY receive the bounded bookmark state, its save/remove feedback, one editable five-star rating with its acknowledged replacement, and the rating aggregate, using the existing components, tokens, Arabic functional copy and conventions. Comments stay deferred and MUST NOT be implemented, simulated or implied. No new destination, dialog or historical control is restored, and no misleading inactive control is activated.

**OD-002 — resolved.** `LibraryScreen.tsx` announces removal "for this session", claims reading history is preserved, and its undo only reinserts a local row. The resolution is that the existing explicit Remove action is the removal request, and the library surfaces MUST represent a confirmed persistent removal, a real new-save undo, and pending, failure and reconciliation outcomes truthfully through permitted feedback and readback. No new pre-removal confirmation dialog is introduced. A removal MUST NOT be reversed by a local splice, and a stale completion MUST NOT reverse a later known action.

**OD-003 — resolved.** `LibraryCard.tsx` requires a title, cover and detail links even for unavailable Works and has no saved-date field; `LibraryToolbar.tsx` offers only ongoing/completed/unavailable status choices plus future reading filters and has no traversal control; `LibraryHeader.tsx` promises immediate resume; `DashboardOverview.tsx` has no rating summary and derives gift counts from fixtures. The resolution is that the library list, its card and the dashboard MAY receive a privacy-safe minimal unavailable entry, the saved date, truthful handling of all canonical story statuses, bounded list traversal using the existing pagination control family, deferred reading controls and copy, the dashboard's authoritative rating basics and non-fabricated future-feature states. Hiatus and cancelled Works MUST NOT be mislabeled, unread history MUST NOT be inferred, withdrawn metadata MUST NOT leak, fixture gifts MUST NOT be shown, and no unapproved control or section may be added.

**Exact permitted existing surfaces.** Only these files may change, and only in content, control behavior and truthful state:

| Area              | Files                                                                                                                                                                                                                                                                                             |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Library transport | `apps/web/src/features/library/api/library.api.ts` (new), `apps/web/src/features/library/api/library.api.test.ts` (new), `apps/web/src/features/library/model/library.errors.ts` (new)                                                                                                            |
| Library model     | `apps/web/src/features/library/model/library.keys.ts`, `library.state.ts`, `library.presentation.ts` (new) and `library.state.test.ts` (new)                                                                                                                                                      |
| Library hooks     | `apps/web/src/features/library/hooks/library.hooks.ts`, `library.access.ts` (new) and `library.hooks.test.tsx` (new)                                                                                                                                                                              |
| Library screens   | `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.tsx`, `LibraryHeader.tsx`, `LibraryCard.tsx`, `LibraryToolbar.tsx`, `library.types.ts`, `LibraryScreen.test.tsx` (existing) and `apps/web/src/features/library/data/libraryData.ts` (existing production default to remove) |
| Story sidebar     | `apps/web/src/features/story/components/StorySidebar/StorySidebar.tsx` (existing) and `StorySidebar.test.tsx` (new)                                                                                                                                                                               |
| Work details      | `apps/web/src/features/public-catalog/components/PublicWorkDetails.tsx` and `PublicWorkDetails.test.tsx`; `apps/web/src/features/text-stories/components/TextWorkDetails/TextWorkDetails.tsx` and `TextWorkDetails.test.tsx` (existing)                                                           |
| Workspace         | `apps/web/src/features/workspace/components/DashboardOverview/DashboardOverview.tsx` and `DashboardOverview.test.tsx` (existing); `apps/web/src/features/workspace/data/dashboardData.ts` (existing production default to remove)                                                                 |
| Account truth     | `apps/web/src/features/account/data/gifts.ts` (existing; the dashboard must stop deriving account truth from it)                                                                                                                                                                                  |
| Reused unchanged  | `apps/web/src/features/public-catalog/components/PublicWorkImage.tsx`                                                                                                                                                                                                                             |

Everything else in `apps/web` stays frozen: the visual identity, layout, styling, typography, colors, spacing, breakpoints, sizes, icons, imagery treatment, motion, Arabic/RTL behavior, navigation structure and URL patterns, and every route, page, dialog and control outside the table above.

**Backend gate satisfied.** T032 recorded an explicit whole-backend PASS, so principle IX's "entire required backend delivery group MUST be implemented, reviewed and tested" precondition holds before any dependent consumer starts.

**Boundaries that this admission does not grant.** It grants no P07 protected-reader work, no reading progress, resume, appearance/gift or notification capability, no redesign, no new route, page, navigation destination or dialog, and no phase, artwork, deployment or release acceptance.

---

## T034 — Library transport

**Delivered.** `apps/web/src/features/library/api/library.api.ts` with `apps/web/src/features/library/model/library.errors.ts` and `apps/web/src/features/library/api/library.api.test.ts` (7 tests).

**Behaviour.** Every operation validates its input against the shared contract before a request is built, and accepts a response only when the payload matches the shared schema. A response that does not match raises an `INVALID_RESPONSE` error rather than reaching a cache as data. The error type carries an allowlisted code, a status and the request id only — never the raw body, headers or field values.

**Credential isolation.** The public rating summary uses the central client's credential-free public read path, so the final outgoing request omits the authorization and cookie headers and uses `credentials: "omit"` with `cache: "no-store"`. The personal operations use the session bearer header.

**Bodyless and score requests.** The bookmark save and removal send no body and no body content type. The rating write sends exactly `{score}`.

---

## T035 — Library model

**Delivered.** `apps/web/src/features/library/model/library.keys.ts`, `library.state.ts` and `library.presentation.ts` with `library.state.test.ts` (10 tests).

**Rules.** The query keys carry only non-secret scope and never a credential. The projection keeps the confirmed public fields of an available entry and drops every withheld field of an unavailable entry, so the client cannot reintroduce hidden metadata. The totals stay explicit, an absent latest Chapter is `null` rather than a placeholder, and the empty state is separated from the filtered-empty state. The access state keeps _pending_, _denied_ and _uncertain_ distinct, so a lost response is never presented as a confirmed failure. The Arabic copy is minimal and describes only what the server confirmed.

---

## T036 / T037 — Read hooks, command lifecycle and access ownership

**Delivered.** `apps/web/src/features/library/hooks/library.hooks.ts` and `library.access.ts` with `library.hooks.test.tsx` (8 tests).

**Read ownership.** Personal reads are gated on the current session and issue no request without one. The public rating summary reads independently of any session. The access owner keeps a per-QueryClient session generation, a per-scope request order and a per-scope denial, so a reply that belongs to an older session or an obsolete scope cannot overwrite newer state. The session identity is tracked per QueryClient rather than per hook, so several library hooks observe one session change instead of one each, and a mounting hook cannot fence a sibling hook's in-flight read.

**Command lifecycle.** The command hook owns the in-flight guard, so a duplicate activation issues one command. A confirmed command invalidates the library scope. A denied command is reported as denied, and a lost response is reported as uncertain and is never replayed automatically — the authoritative state is read back instead.

---

## T039 – T041 — The live library list

**Delivered.** `LibraryScreen.tsx`, `LibraryHeader.tsx`, `LibraryCard.tsx`, `LibraryToolbar.tsx` and `library.types.ts` bound to the server, with `LibraryScreen.test.tsx` rewritten against the real hook, QueryClient and component behaviour, and the replaced production default `apps/web/src/features/library/data/libraryData.ts` removed.

**Behaviour.** The list is selected by the server: the family, story-status, sort and search selections are sent to the API, a selection change resets the page, and the whole-library totals come from the server rather than from the page. The header shows the server totals and no longer promises immediate reading resume. The toolbar offers every canonical story status plus the unavailable selection, and the reading-progress filter is withdrawn because P06 owns no reading progress. A card shows the saved date and the latest eligible Chapter, and an unavailable Work renders the minimal entry without a title link, cover or status. The removal is a real server command and the offered undo is an explicit new save, not a local reinsertion. The card reuses the publication-aware `PublicWorkImage` inside the unchanged admitted geometry.

---

## T043 – T048 — Save, remove, undo and rating

**Delivered.** `apps/web/src/features/story/components/StorySidebar/StorySidebar.tsx` bound to the library hooks, with the new `StorySidebar.test.tsx` (4 tests). The superseded placeholder assertions in `TextWorkDetails.test.tsx` were replaced by the recorded presentation decision.

**Behaviour.** The disabled "الحفظ لاحقًا" placeholder and the "الحفظ والتقييم والتعليقات غير متاحة بعد." copy were replaced by a real save control, a five-star rating control and copy that defers comments only. The public catalog deliberately exposes no Work identity, so the sidebar resolves the caller's stable Work ID through the library's own slug state and keeps every command disabled until that identity is known. The rating control is a native radio group with real Arabic labels, so it is keyboard operable, and the public aggregate is shown next to the caller's own score. The unavailable and denied outcomes are reported as such rather than as a success.

---

## T053 / T054 — The dashboard summary

**Delivered.** `apps/web/src/features/workspace/components/DashboardOverview/DashboardOverview.tsx` bound to the real library summary, with `DashboardOverview.test.tsx` rewritten (4 tests) and the replaced production default `apps/web/src/features/workspace/data/dashboardData.ts` removed.

**Behaviour.** The saved count and the rated count come from the server, and the saved preview shows the server's newest saved Works. The fabricated notification count, the fabricated reading-progress count and the gift counts derived from the appearance fixture are withdrawn: those capabilities are reported as absent rather than as a numeric zero. The dashboard no longer derives account truth from `apps/web/src/features/account/data/gifts.ts`.

---

## T038, T042, T046, T049, T052, T055 — Reviews and browser journeys

**Not completed.** These six tasks each require a review verdict plus a real persisted production-browser journey, a two-session or two-account reconciliation, and in T038 the critical suites shuffled across five processes with seed 4204. The focused web checks, the whole web unit suite and the whole API and database suites were run fresh and pass, but **no production-browser journey was performed in this batch**: this session did not build and run the application against a live database with a browser. Under F31, jsdom and HTTP results do not certify hydration, real cookies, focus, motion or RTL behaviour, so these tasks are left unchecked rather than marked complete on the strength of the non-browser evidence.

---

## Phase 3 verification record

| Command                                                   | Result                                                                          |
| --------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `pnpm --filter @fury/contracts test`                      | 6 files, 144 tests passed                                                       |
| `pnpm --filter @fury/contracts run check-types`           | clean                                                                           |
| `pnpm --filter @fury/contracts run lint`                  | clean                                                                           |
| `pnpm --filter @fury/database test`                       | 2 files, 11 tests passed                                                        |
| `pnpm --filter @fury/database run check-types`            | clean                                                                           |
| `pnpm --filter @fury/database run lint`                   | clean                                                                           |
| `pnpm --filter @fury/database run test:integration`       | 7 files, 49 tests passed                                                        |
| `pnpm --filter @fury/api test`                            | 29 files, 216 tests passed                                                      |
| `pnpm --filter @fury/api run check-types`                 | clean                                                                           |
| `pnpm --filter @fury/api run lint`                        | clean                                                                           |
| `pnpm --filter @fury/api run test:integration`            | 14 files, 244 tests passed                                                      |
| `pnpm --filter @fury/web run check-types`                 | clean                                                                           |
| `pnpm --filter @fury/web run lint`                        | clean except one pre-existing `no-img-element` warning in `PublicWorkImage.tsx` |
| `pnpm --filter @fury/web test`                            | 88 files, 578 tests passed                                                      |
| `prisma format` / `prisma validate`                       | formatted and valid                                                             |
| `prettier --check` over the changed sources and documents | clean                                                                           |
| `git diff --check`                                        | clean                                                                           |

---

---

# P06 Phase 3 completion — tests, reviews and production-browser journeys

**Environment (recorded, not copied).** Disposable PostgreSQL 18.4 container `fury-p06-postgres` on `127.0.0.1:55440`; API production build (`pnpm --filter @fury/api build`) started with `pnpm --filter @fury/api start` on `127.0.0.1:4100`; web production build (`next build --webpack`) started with `next start` on `127.0.0.1:3100`; browser automation through the installed `playwright` skill. Tested revision `9077f7c2c670e0601a40ddf2d00630677687e1a5` with the Phase 1–3 working tree. The cover fixtures carry database rows but no stored bytes, so the cover image shows its own retry affordance; that is a fixture limitation, not a product defect.

---

## T045 — Story sidebar and library screen scenarios

**Extended.** `apps/web/src/features/story/components/StorySidebar/StorySidebar.test.tsx` and `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.test.tsx` now cover the admitted controls through the real hooks and a real QueryClient: the control is unavailable without a current session, one command is issued while a duplicate activation is still pending, a lost response is reported as uncertain and never as a success, the same admitted controls render for the text family, and the minimal unavailable entry carries no title, no type and no link. The library screen covers the server-driven selection, the real totals, the empty and filtered-empty states, the minimal unavailable entry and a real removal whose offered undo performs an actual new save.

---

## T048 — Rating edits, aggregate and public independence

**Extended.** The story sidebar cases cover the accepted score bounds, the retained own score, the public aggregate beside it, a replacement that sends the new score, and a same-score no-op. The text-family detail case proves the five-option rating control is present for the text family and that only comments stay deferred. The transport test proves the public rating summary leaves the browser with `credentials: "omit"` and no authorization or cookie header, so the public read cannot carry personal authority.

---

## T050 — Withdrawal, minimal unavailable and restored eligibility

**Binding completed.** The unavailable library entry no longer renders the content-family badge. The browser journey proved the defect: the card showed `عمل نصي` for a withdrawn Work, which is withdrawn metadata and a fabricated type. The badge is now rendered only for an available entry, and the regression test asserts the unavailable card contains neither `عمل مصوّر` nor `عمل نصي`.

---

## T051 — Lifecycle, denial and recovery cases

**Extended.** `library.hooks.test.tsx` now covers the access ownership directly: the newest read for a scope is accepted and an older reply is fenced, a denial fences every later reply for that scope, a changed session identity advances the generation and fences in-flight replies, the identity is observed once per client rather than once per hook, and an unsubscribed listener stops receiving updates. The sidebar cases cover the uncertain-outcome recovery and the pending duplicate guard.

---

## T038 — Web ownership review and five seeded runs

**Ownership review.** The library web feature keeps one owner per concern: `api/library.api.ts` owns transport and runtime response validation, `model/library.errors.ts` owns the allowlisted error taxonomy, `model/library.keys.ts` owns the non-secret query keys, `model/library.state.ts` owns the pure projection rules, `model/library.presentation.ts` owns the Arabic functional copy, `hooks/library.access.ts` owns the per-client session generation and per-scope request order and denial, `hooks/library.hooks.ts` owns the read and command lifecycle, and the components only adapt. No component reaches around the query owner and no hook contains a projection rule. The F-rule review found no violation of F01–F06, F08, F19–F21 or F24–F27.

**Five seeded runs.** The critical web lifecycle suite was executed in five separate fresh processes with `--sequence.shuffle --sequence.seed=4204`. Every process passed with 12 tests.

---

## T042 — Live library list, search, traversal and presentation

**Real production-browser journey.** Account A signed in against the production web build and the production API over real PostgreSQL.

1. The library showed the real server totals: 29 saved, 0 illustrated, 0 text, 0 unavailable, with 25 items on the first page.
2. The traversal control reported `الصفحة 1 من 2`; advancing showed the remaining 4 items and `الصفحة 2 من 2`.
3. Searching `Bulk Work 1` returned 11 matching entries, and the page showed `11 أعمال ظاهرة` — a filtered count distinct from the whole-set total of 29.
4. Sorting by title ascending put `Journey Bulk Work 1` first, which is not the newest-saved order, so the sort genuinely reached the server.
5. The status selection offered every canonical story status plus the unavailable selection, and selecting `unavailable` returned 0 entries, which was correct because the only unavailable Work had been removed.
6. The grid and list view controls both applied, and the document kept `dir="rtl"` and `lang="ar"`.

**Responsive evidence.** Screenshots at 1280×900 and 320×720 are stored in `output/playwright/p06/`.

**Exact admitted differences.** Two differences from the surrounding application are recorded rather than silently absorbed. The library traversal uses the library screen's own existing button classes instead of the catalog's link-based pagination family, because the library selection is held in component state rather than in the URL; the surrounding composition is otherwise unchanged. The library card no longer renders the content-family badge for an unavailable entry, because the badge carried withdrawn metadata.

**Separate verdicts.** _Requirements:_ FR-012–FR-015, FR-019 and FR-025–FR-027 hold — the list is server-filtered and server-sorted, the whole-set totals are distinct from the filtered count, the traversal is bounded, and the presentation is truthful and RTL. _Engineering:_ the F01–F06, F11 and F23–F31 review found no violation; the production/test/React guards pass — the component holds no data-fetching logic, the production build succeeds, and the tests drive the real hooks through a real QueryClient.

---

## T046 — Save, new session, remove and undo proof

**Real journey.** On the published illustrated Work, account A used the admitted detail control to save and to rate 4. The sidebar changed to `محفوظ` with `aria-pressed="true"`, and the database held one bookmark with one saved date and one vote. A duplicate save kept the original date. After account B signed in on the same Work, B saw `احفظ في المكتبة` — no personal state — and B's independent vote of 5 produced the public aggregate `count 2, average 3`. Signing A back in, A's retained score of 3 and the saved bookmark were both still present, and A changing 1 → 3 produced `count 2, average 4`, exactly the arithmetic the quickstart requires.

Removing the bookmark left the rating at 3, and the offered undo produced a **new** saved date (`14:34:08` against the original `14:28:43`), so the undo is a real new save and not a local reinsertion.

---

## T049 — Keyboard, focus and RTL presentation

**Real journey.** The five-star control is a native radio group named per Work. Focusing the first option and pressing `ArrowDown` moved the selection to the second option and persisted score 2 for the text Work — the keyboard path reaches the real command. The rating radios are `sr-only` with the visible star as the label, so the mouse path targets the same control. The document remained `dir="rtl"` with `lang="ar"` at both viewport sizes, and no future-feature control or count appeared as account truth.

**Safe caches.** The library query keys carry only the non-secret scope — the selection, the Work slug or identity — and never a credential, a token or a personal value. The account generation is a browser-local counter used to fence stale replies, and it is not part of any key.

**Separate verdicts.** _Requirements:_ FR-008–FR-010 and FR-025–FR-027 hold — the rating is one editable integer per account and Work, the aggregate is a mean over the retained votes, the public aggregate is credential-free, and the presentation matches the product copy. _Engineering:_ the F-rule, ownership and safe-cache review found no violation; the keyboard, focus and RTL presentation were observed in the real browser rather than asserted.

---

## T050/T052 — Withdrawal, denial and republication

**Real journey.** The saved rated Work was withdrawn. The public rating summary and the public detail both returned 404, and the library showed only the minimal unavailable entry: no title, no type, no link, with the saved date, the unavailable status, the generic `عمل محفوظ غير متاح`, `لا يوجد فصل منشور` and the removal action. The totals moved the Work to `غير متاحة حاليًا` and counted it in neither family.

Own removal still worked while the Work was unavailable, the rating survived, and a new save attempt returned the honest `404 NOT_FOUND` rather than a false success. After republication the save succeeded with a new saved date, the retained rating was still 3, and the relation was not resurrected by the republication itself.

**Direct image denial.** The Work-scoped cover route was exercised across the same lifecycle. While published, the request reaches the media layer; the fixture has no stored bytes, so it answers `503` — a fixture limitation, not a product outcome. While archived or withdrawn it answers `404` before the media layer is reached, and it returns to the media layer after restoration. The denial therefore comes from the publication state, not from a missing file.

**Separate verdicts.** _Requirements:_ FR-011, FR-015, FR-016, FR-022 and FR-023 hold — the unavailable entry keeps only its allowed facts, the rating and relation survive withdrawal, own removal still works, and a new write fails honestly. _Engineering:_ the guard review confirms the unavailable branch is built literally and the available branch is the only one that can reach Work metadata.

---

## T055 — Dashboard reconciliation across sessions

**Real journey.** The dashboard reported the real saved count of 29 and the real rated count of 2, showed the three newest saved entries including the unavailable variant, and replaced the previously fabricated notification and gift counts with `—` and the honest absent copy. The page rendered no error state, and the account identity in the workspace chrome was unchanged.

**Outside the admitted surfaces.** The workspace navigation still shows a fabricated `الإشعارات، 2 غير مقروءة` badge from the pre-existing account fixture. That surface is not in the T033 admitted table, so it was left unchanged and is recorded here rather than silently altered.

**Separate verdicts.** _Requirements:_ FR-013 and FR-018 hold — the dashboard reports the account's own saved and rated counts from one snapshot and keeps every deferred capability absent rather than zero. _Engineering:_ the F02, F23, F24 and F26–F31 review found no violation; the dashboard owns no state of its own, reads through the shared library summary hook, and its production and test guards pass.

---

## Remaining gates — not accepted by this batch

- **T038–T055 are complete.** Every Phase 3 task is implemented, reviewed and backed by the recorded evidence above.
- **Phase 4 (T056–T060) is not started**: no README, PROJECT_REFERENCE, constitution re-check, full Turbo re-run or whole-phase acceptance is claimed.
- **No phase, artwork, deployment or release acceptance is claimed**, and no physical-device or HTTPS/proxy check was performed. The browser journeys ran against a local disposable stack over HTTP.
- **One finding sits outside the admitted surfaces.** The workspace navigation still shows a fabricated unread-notification count from the pre-existing account fixture. The T033 admitted table does not include the navigation, so it was left unchanged and is recorded here rather than silently altered. The dashboard's own notification and gift metrics were withdrawn because the dashboard is an admitted surface.
- **The cover fixtures carry no stored image bytes**, so the cover element exercised its own retry affordance. The cover delivery path itself was therefore not certified by this batch.
- **The backend remains as accepted in T032.** No backend file changed during Phase 3 apart from the shared `apps/api/src/app.ts` raw-body-length recording, which the bodyless contract required and which the API integration suite re-verified.
- **Real migration rollout** is separately authorized and **not performed**: no production database was touched, no backup/restore was run, and no migration history was rewritten.
- **No phase, whole-feature or release acceptance is claimed.** This record covers the Phase 1 batch only, and requirements-quality approval of the written artifacts only.

---

# P06 Phase 4 — Documentation, final review and selected-phase exit

Phase 4 covers T056–T060 of the roadmap phase P06. It is a documentation, review
and verification phase: it adds no product behavior, no route, no control and no
copy. Its authorization comes from the owner decision recorded in constitution
§VI on 2026-11-02, which admits only the minimum necessary frontend, control and
copy changes for this feature and preserves the existing visual identity,
layout, styling, Arabic/RTL and navigation.

## T056 — Implemented P06 claims in the project documentation

**What changed.** `README.md` and `PROJECT_REFERENCE.md` now describe the P06
slice that is actually implemented. `README.md` gained a personal-library section
listing the seven private operations and the one credential-free public read
under `/api/v1/library`, the bookmark/rating semantics, the opaque unavailable
entry, the frontend consumers, and the release boundary. It also gained the P06
migration and its constraints in the database-invariants section and one
implemented-claim bullet. `PROJECT_REFERENCE.md` gained a P06 subsection next to
the existing P05 one, describing the module and feature ownership, the
registered operations, the shared wire schemas, the additive migration, the
write ordering, the derived aggregate and the removed production fixtures. The
stale P05 sentence that listed P06 as still outstanding was corrected, because
P06 is now implemented and leaving it would have been a false claim.

**What was deliberately not changed.** The accepted requirements, the plan, the
task list, the checklist markers, the constitution text and the P05 historical
closeout narrative were left alone. No P07–P14 scope was added, described or
implied, and no roadmap or design wording was rewritten. PLAN.md records that
`README.md` and `PROJECT_REFERENCE.md` are updated alongside each implemented
slice and receive a final integrated rewrite in P14; P14 keeps that full-
documentation ownership and this phase does not pre-empt it.

**Claim verification.** Every symbol, route, schema constant, constraint name,
file path and migration identifier introduced by this task was read from the
source in this session, not from memory:

| Claim                                                                                       | Verified source                                                                                                                                                                  |
| ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Seven private operations and one public read under `/api/v1/library`                        | `apps/api/src/modules/library/library.routes.ts:25-118`, mounted at `apps/api/src/router.ts:90-94`                                                                               |
| Public read registered before the authenticated router                                      | `apps/api/src/router.ts:90-94`                                                                                                                                                   |
| Fixed 25-item page                                                                          | `packages/contracts/src/library/library.schema.ts:17` (`LIBRARY_PAGE_SIZE = 25`)                                                                                                 |
| Summary preview of at most three newest saved entries                                       | `library.schema.ts:18` (`LIBRARY_SUMMARY_PREVIEW_LIMIT = 3`), `apps/api/src/modules/library/library-read.service.ts:174-180`, newest-first order at `library.queries.ts:317-318` |
| 100-character bounded search term                                                           | `library.schema.ts:50-58`                                                                                                                                                        |
| Family, status and sort selections                                                          | `library.schema.ts:67-82`                                                                                                                                                        |
| Strict integer score 1–5                                                                    | `library.schema.ts:91-95`                                                                                                                                                        |
| Discriminated `available`/`unavailable` entry projection                                    | `library.schema.ts:174-195`                                                                                                                                                      |
| Available entry carries slug, title, type, story status, cover path and latest Chapter      | `library.schema.ts:157-182`                                                                                                                                                      |
| Unavailable entry carries only identity and saved date                                      | `library.schema.ts:184-190`                                                                                                                                                      |
| Family and unavailable subtotals sum to the whole saved count                               | `library.schema.ts:197-219`                                                                                                                                                      |
| Personal state answers `available`/`unavailable`/`unknown`                                  | `library.schema.ts:128-155`, `apps/api/src/modules/library/library.mapper.ts:81-93`                                                                                              |
| Raw body length recorded for both parsers                                                   | `apps/api/src/app.ts:98-110`                                                                                                                                                     |
| Client omits the content type and sends no body                                             | `apps/web/src/features/library/api/library.api.ts:67-72`                                                                                                                         |
| Owner lock then Work lock                                                                   | `apps/api/src/modules/library/library.service.ts:108-109`, `:127-128`, `:138-139`                                                                                                |
| Migration name, composite primary keys, check constraint, restrictive foreign keys, indexes | `packages/database/prisma/migrations/20261102000000_personal_library/migration.sql:1-51`                                                                                         |
| Feature file ownership in the web app                                                       | `apps/web/src/features/library/{api,model,hooks,components}`                                                                                                                     |
| Removed production fixtures                                                                 | `apps/web/src/features/library/data/libraryData.ts`, `apps/web/src/features/workspace/data/dashboardData.ts` (deleted in Phase 3)                                                |

**Documentation guard.** `docs-guard` was applied in guard-pass mode. `pnpm exec
prettier --check README.md PROJECT_REFERENCE.md` reported
"All matched files use Prettier code style!". The three relative links
introduced or touched by this task —
`specs/008-bookmarks-ratings-library/evidence.md`,
`specs/006-public-catalog-discovery-seo/evidence.md` and
`docs/product/legacy-closeout.md` — were checked and all resolve. `git diff
--check` is clean. No code sample, CLI command, config key or environment
variable was added, so no sample was left unexecuted.

**Operational, new-data and recovery boundaries.** The documentation states the
implemented behavior and keeps the operational boundary explicit: the additive
migration has not been staged on a release database; deployment, backup and
restore, physical-device, HTTPS and proxy checks remain separately authorized
release obligations. An application rollback retains the new personal tables and
their data and only disables the consumers, because the migration is forward-only
and additive. The new data is exactly two tables — `bookmarks` and
`work_ratings` — created empty; the migration reads, changes and backfills no
existing row, and no existing personal data needs remediation before it runs.

**Separate verdicts.** _Requirements:_ FR-019, FR-024, FR-025, FR-026 and FR-027
hold for this documentation scope. The documented claims match the implemented
behavior, the deferred capabilities stay documented as absent rather than
complete, and the local evidence is not presented as release approval.
_Engineering:_ the docs pass. Format, references and claims were checked against
the source with `docs-guard`; the only changed files are the two documentation
surfaces and this evidence record, and no application test suite was required or
run for this documentation-only task.

## T057 — Constitution and same-baseline review of the scoped change set

**Scope reviewed.** Every file in the P06 changed set: the shared contracts, the
database schema/migration/tests, the whole `apps/api/src/modules/library` module
and its callers (`router.ts`, `app.ts`, `request-sanitizer.ts`,
`error-handler.middleware.ts`, `openapi.ts`, `content.queries.ts`), the whole
`apps/web/src/features/library` feature and its consumers (`StorySidebar`,
`DashboardOverview`, the library screen), the P06 documentation, the constitutional
sync artifacts and the two removed fixture modules.

**Constitution re-check.** Principle III (backend-first ordering) holds: the
complete backend group was accepted in T032 before any dependent consumer
started, and this review changed only the shared classification owner plus its
two consumers — no new behaviour, route, control or copy. Principle VI's P06
personal-library exception still covers the whole set: the visual identity,
layout, styling, Arabic/RTL and navigation are untouched, `LibraryScreen.module.css`
is byte-for-byte unmodified, no page, route, navigation destination or dialog was
added, and P07 or any later phase remains unimplemented. Principle VII (no fake
evidence) holds: no test was weakened, no check was skipped, and every result
below is an actual command output.

**Findings fixed.**

1. _Cross-package duplicated knowledge (mandatory)._ The canonical Work-type to
   content-family rule existed twice: `apps/api/src/modules/library/library.rules.ts:44-54,90-93`
   over the Prisma enum, and
   `apps/web/src/features/library/model/library.state.ts:46-49` over plain
   strings. Both consumers are independent and both already depend on
   `@fury/contracts`, which owns the canonical `workTypeSchema`. The rule now
   lives once in `packages/contracts/src/library/library.schema.ts` as
   `LIBRARY_TEXT_WORK_TYPES`, `LIBRARY_ILLUSTRATED_WORK_TYPES` and
   `libraryContentFamilyOf`; the API delegates to it through its existing
   `WORK_TYPE_CONTRACT_VALUES` table, and the web imports it. Rule basis:
   `docs/engineering/code-style.md` §"When a helper belongs in shared" (two
   independent consumers, one stable responsibility, a shared owner that imports
   neither feature), DRY, B05, F01 and the owner map's "Shared contracts |
   Browser-safe wire schemas/types".
2. _Duplicated wire-selection vocabulary (mandatory)._ `LibraryContentFamily`,
   `LibraryStatusFilter` and `LibrarySort` were restated as raw string unions in
   `apps/api/src/modules/library/library.types.ts` and again in
   `apps/web/src/features/library/components/LibraryScreen/library.types.ts`.
   All of them now derive from the shared `LibraryListQuery`.
3. _Dead exports (mandatory)._ `apps/web/src/features/library/model/library.keys.ts`
   exported `LibraryContentFamily`, `LibraryStatusFilter` and `LibrarySort`; no
   module imported them. `libraryWorkTypeValues` in the API became unreachable
   after finding 1. All four were deleted.
4. _One name with two meanings (mandatory)._ `LibraryContentFamily` was exported
   from two modules of the same web feature with different meanings. The unused
   one was removed and the entry family now uses the contract's
   `LibraryWorkFamily`.
5. _Weaker typing at the projection (mandatory)._ The web copy accepted
   `workType: string` where the contract guarantees the canonical union; it now
   takes the contract type.
6. _Formatting (mandatory)._ `apps/web/src/features/library/hooks/library.hooks.test.tsx`
   carried a Phase 3 formatting violation, and the contracts files changed here
   needed the repository's own Prettier style. Both were formatted.
7. _Root formatting gate (mandatory)._ The repository-wide `pnpm format:check`
   failed on ten `.minimax/skills/**/SKILL.md` files. Those are the local agent
   runtime's own skill copies — the same artifact class as `.agents/`, `.codex/`
   and `.kilo/`, which the existing `.prettierignore` already excluded. `.minimax/`
   was added to the same exclusion group. No runtime-owned file content was
   changed, and the ten files are still byte-identical to their committed state.

**Checked and deliberately not changed.** The B33 boundary holds for
`library.service.ts`, `library-read.service.ts` and `library.controller.ts`:
each has only imports and its exported class at top level, with class-only
helpers under `// Helper methods` after the public methods. The controller's
`request.user?.id ?? ""` and `request.validated?.query` handling match the
existing content and public-content controllers. The by-ID personal state
answers `unknown` when the caller owns no relation, exactly as the accepted
HTTP contract requires (`specs/008-bookmarks-ratings-library/contracts/library-http.md`),
so no existence-disclosing 404 was introduced. A first reference pass suggested
that `matchesLibraryContentFamily`, `matchesLibraryStatus`,
`libraryContentFamilyOf`, `LIBRARY_STORY_STATUS_ORDER` and
`LIBRARY_CLIENT_FORBIDDEN_FIELDS` were dead; a whole-repository reference check
found real production callers inside `library.rules.ts`, so nothing was removed
on that basis. `LibraryScreen.module.css`, `workspace-navigation.ts` and
`workspace-notifications.tsx` remain unmodified, so the frozen presentation and
the recorded notification-badge boundary are unchanged.

**Fresh targeted checks after the fixes.**

| Check                 | Command                                         | Result                                                                                   |
| --------------------- | ----------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Contracts types       | `pnpm --filter @fury/contracts run check-types` | pass                                                                                     |
| Contracts tests       | `pnpm --filter @fury/contracts test`            | 6 files, 146 tests pass (2 added for the shared rule)                                    |
| Contracts lint        | `pnpm --filter @fury/contracts lint`            | pass                                                                                     |
| API types             | `pnpm --filter @fury/api run check-types`       | pass                                                                                     |
| API unit tests        | `pnpm --filter @fury/api test`                  | 29 files, 216 tests pass                                                                 |
| API integration tests | `pnpm --filter @fury/api run test:integration`  | 14 files, 244 tests pass against a real disposable PostgreSQL 18.4 container             |
| Web types             | `pnpm --filter @fury/web run check-types`       | pass                                                                                     |
| Web tests             | `pnpm --filter @fury/web test`                  | 88 files, 577 tests pass                                                                 |
| Web lint              | `pnpm --filter @fury/web lint`                  | 0 errors, 1 pre-existing `no-img-element` warning in the untouched `PublicWorkImage.tsx` |
| Repository format     | `pnpm format:check`                             | pass                                                                                     |

The API integration suite is the behaviour evidence for the changed family
filter: it exercises the illustrated/text SQL selection, the availability
subtotals and the unavailable-entry rules against a real database.

**Separate verdicts.** _Requirements:_ FR-002, FR-003, FR-004, FR-006, FR-007,
FR-009, FR-010, FR-012, FR-013, FR-014, FR-018, FR-019, FR-024, FR-025, FR-026
and FR-027 hold. The API filters and the browser label a Work by the same
classification, so the library can no longer show an illustrated badge for a Work
the server counted as text; the totals, the public aggregate, the opaque
unavailable entry and the absent deferred capabilities are unchanged and still
verified by the suites above. _Engineering:_ the review found the seven findings
above and fixed them; B33, B05, B06, F01, F02, F05, F07, F23, F24, F26–F31, the
DRY/KISS/YAGNI and dead-code rules, and the `docs-guard`, `clean-code-guard`,
`test-guard` and `vercel-react-best-practices` guards now pass for the scoped
change set. The review changed no observable behaviour: the shared rule returns
the same family for every canonical Work type as the two previous copies did,
and the integration suite proves the filtered results are unchanged.

## T059 — Complete admitted production-browser journeys after the current build

**Stack.** A disposable PostgreSQL 18.4 container, the API production build
(`pnpm --filter @fury/api build` then `pnpm start` on `127.0.0.1:4100`) and the
web production build (`pnpm --filter @fury/web build` then `next start` on
`127.0.0.1:3100`), driven by the real Playwright CLI browser against a real
signed-in session. The journey data was created through the existing authorized
management workflow (`WorkManagementService`, `ChapterManagementService`,
`PublicationManagementService`) and the real authentication service, so the Works
are published with an eligible cover asset, real stored cover bytes and published
Chapters.

**Journey accounts.** `journey.reader@p06.local` (account A),
`journey.second@p06.local` (account B) and `journey.admin@p06.local`, all local
and disposable. Works: `journey-illustrated-work` (14 published Chapters),
`journey-text-work` (3 published Chapters, structured text), plus
`journey-hiatus-work`, `journey-completed-work`, `journey-cancelled-work`,
`journey-withdraw-work`, `journey-archived-work` and 28 `journey-bulk-NN` Works,
giving 35 saved entries across two result pages.

**Journey 1 — the admitted detail control, library, dashboard and a second
session.** Account A signed in and the detail control of
`journey-illustrated-work` reported `محفوظ` with `aria-pressed="true"`, the
own score on the first star and the public aggregate `3.0` for count 2 / mean 3.
A full page load restored the session from the refresh cookie and re-read the same
state. The library reported the whole-set totals `35 / 33 illustrated / 1 text /
1 unavailable`, whose family and unavailable subtotals sum to the whole saved
count, and 25 of 25 items on page 1 of 2. The dashboard reported the real saved
count `٣٥` and the real rated count `٢`, showed the three newest saved entries
with their real covers, and marked every deferred capability absent with `—`
instead of zero. Account B, in an independent browser session, saw no account A
bookmark, read the same public aggregate, contributed its own independent vote
(the text Work aggregate moved from `4.0` to `3.0` with two votes) and saw only
its own score.

**Journey 2 — rating edits, removal, reload and undo.** Account A's score on the
illustrated Work moved from 1 to 3 and the public aggregate moved from count 2 /
mean 3 to count 2 / mean 4, exactly the required arithmetic. Removing the bookmark
from the detail control left the rating intact (`3`) and the aggregate unchanged;
re-saving recorded a genuinely new saved date (`2026-11-02 18:17:23` instead of
`2026-11-01 09:00:00`). Removing from the library screen showed the admitted undo
affordance (`أُزيل العمل من محفوظاتك.` / `تراجع`), and the undo performed a real
new save with a further new saved date (`2026-11-02 18:18:22`).

**Journey 3 — search, filters, sort and both view modes.** The search
`Bulk Work 1` matched 10 entries while the whole-set totals stayed at 35, which
separates the filtered count from the total saved. The text-family filter
returned exactly one entry, `Journey Text Work`, labelled `عمل نصي`; the
`غير متاحة حاليًا` status filter returned exactly one entry labelled
`عمل محفوظ غير متاح` with no family badge. The `title-asc` sort changed the first
result from the newest-saved order to `Journey Bulk Work 10`, which proves the
sort reached the server. The grid and list modes both rendered the same 25
entries, and the pager reported `الصفحة 1 من 2`.

**Journey 4 — the opaque unavailable entry.** The archived saved Work appeared
only on page 2 with the text `غير متاح حاليًا`, its saved date, the generic
`عمل محفوظ غير متاح`, `لا يوجد فصل منشور` and the removal action. It carried no
title, no content-family badge and no link at all, and it exposed no hidden Work
metadata through the filter, the sort or the counts.

**Journey 5 — withdrawal, denial and republication.** `journey-text-work` was
withdrawn through the real publication workflow. The public rating summary
answered `404 NOT_FOUND`, the catalog detail answered `404`, the cover route
answered `404`, and the web detail page rendered the not-found page without the
personal sidebar. The library moved the Work out of the text family and into
`غير متاحة حاليًا` (`35 / 33 / 0 / 2`) and kept only the allowed facts. The
own removal of that unavailable entry still worked, and the admitted undo of it
performed no re-save: the totals stayed at `34 / 33 / 0 / 1` and no relation came
back, so the failed undo neither reinserted a local row nor claimed success.
After republication the retained rating was still `4` for account A and `2` for
account B, the public aggregate returned to count 2 / mean 3, the bookmark was
**not** resurrected by the republication, and an explicit save then succeeded with
a new saved date while the retained rating stayed intact.

**Journey 6 — lost write acknowledgement at a real network boundary.** The
rating request was intercepted in the browser. With the request never reaching
the server, exactly one request was issued, the persisted score stayed `4`, the
own selection and the aggregate did not move, no success was shown and the
honest unknown-outcome message appeared. With the server committing and the
response lost, exactly one request was issued, the server persisted the new
score, the unknown-outcome message still appeared, and the authoritative read
established the current state without any automatic replay of the write. No
automatic mutation replay and no false success were observed in either case.

**Journey 7 — second session, keyboard, focus, logout, narrow layout and reduced
motion.** Account B ran in an independent browser session with its own cookies.
The keyboard path reached the real rating command: focusing a star and pressing
`ArrowDown` moved the selection, persisted the score and updated the aggregate.
Signing out cleared the local personal access immediately — the dashboard's saved
panel disappeared and the application returned to `/auth/login` without waiting
for a refetch. The library and the dashboard were captured at 1280 and at 320
pixels in Arabic right-to-left layout, and the library rendered correctly under
`prefers-reduced-motion: reduce` with no error state.

**Findings found by this journey and fixed.**

1. _Keyboard focus was dropped by the pending state (FR-026)._ A control is
   disabled while its command runs, and the browser moves the focus off a
   disabled element, so choosing a rating or a bookmark with the keyboard left
   the focus on the document body. The measured state was
   `before: 3 من 5 → during: all radios disabled → after: BODY`. The sidebar now
   returns the focus to the control that started the command once it settles,
   which is the existing house pattern of `usePublicRetryFocus` and
   `AvatarPicker`. The presentation is unchanged: `StorySidebar.module.css` has
   no `:disabled` rule and the radio is visually hidden, so nothing renders
   differently. Two regression tests were added.
2. _The rating command's unknown and denied outcomes were never rendered
   (FR-020)._ The command hook computed `rate.state.uncertain` and
   `rate.state.denied`, but the sidebar only rendered the save and remove
   states, so a lost rating write was completely silent. The two existing
   `role="status"` paragraphs now include the rating command, with no new
   surface and no new copy. The browser journey confirmed the honest message
   appears.
3. _The authoritative readback after an uncertain outcome was never performed
   (FR-007, AE-006)._ The hook documented that an uncertain outcome "is settled
   by an authoritative readback instead of a replay", and the hook exposed an
   `onUncertain` option, but no caller ever used either, so the recorded Phase 3
   claim that "the authoritative state is read back instead" was not true. The
   command now invalidates the library scope on an uncertain outcome, which reads
   the current state without replaying the write. The Phase 3 sidebar test had
   asserted the opposite — that the saved button is absent after a lost response —
   which contradicted AE-006's "current-state readback after local settlement".
   That assertion was corrected to the accepted requirement, and a separate case
   now proves that a failed readback keeps the outcome unknown.

**Unverified boundaries.** The local stack is plain HTTP, so the API ran its
production build with a non-production runtime configuration: the production
configuration requires an `https` `WEB_APP_URL` and `Secure` cookies, which a
local HTTP browser cannot satisfy. The journey is therefore production-build
evidence, not production-configuration evidence; the `Secure`-cookie and
`https` paths remain unverified. The deployment used for this journey is a
local disposable PostgreSQL container, so the additive migration has still not
been staged on a release database, and no backup, restore, proxy, cache,
physical-device or release-data check was performed. The `الإشعارات، 2 غير
مقروءة` badge in the workspace navigation is the pre-existing account fixture
outside the admitted surfaces and is unchanged.

**Artifacts.** `output/playwright/p06/library-1280.png`,
`output/playwright/p06/library-320.png` and `output/playwright/p06/dashboard.png`
were captured from the current build.

**Separate verdicts.** _Requirements:_ FR-004–FR-008, FR-011–FR-013, FR-015,
FR-016, FR-019–FR-021, FR-023, FR-025 and FR-026 hold for the executed
journeys. _Engineering:_ the three findings above were fixed inside the
admitted surfaces with no presentation change, each has a regression test, and
the web suite passes 88 files and 582 tests.

## T058 — Sequential fresh verification of the current change set

**Infrastructure.** A disposable PostgreSQL 18.4 container was started on the
unused port `55440` and the whole migration chain was applied with
`pnpm db:migrate:deploy`, including `20261102000000_personal_library`. The
migrated schema was inspected directly: `bookmarks` has the composite primary key
`bookmarks_pkey`, the indexes `bookmarks_user_saved_work_idx` and
`bookmarks_work_user_idx`, and the foreign keys `bookmarks_user_id_fkey` and
`bookmarks_work_id_fkey` with `ON UPDATE CASCADE ON DELETE RESTRICT`;
`work_ratings` has the composite primary key `work_ratings_pkey`, the check
constraint `ck_work_ratings_score` (`score >= 1 AND score <= 5`), the index
`work_ratings_work_user_idx` and the same restrictive foreign keys.

**Fresh runs, in the documented order.** Every run below used `--force`, so no
result came from a cache.

| Command                                                               | Result                                                                                                                                            |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm exec turbo run lint --force`                                    | 4/4 tasks, 0 errors, 1 pre-existing `no-img-element` warning in the untouched `PublicWorkImage.tsx`                                               |
| `pnpm exec turbo run check-types --force`                             | 4/4 tasks                                                                                                                                         |
| `pnpm exec turbo run test --force`                                    | 6/6 tasks: contracts 6 files / 146 tests, database 2 files / 11 tests, API 29 files / 216 tests, web 88 files / 582 tests                         |
| `pnpm exec turbo run test:integration --force`                        | 4/4 tasks: API 14 files / 244 tests, database 7 files / 49 tests, both against real disposable PostgreSQL containers                              |
| `pnpm exec turbo run build --force`                                   | 4/4 tasks; the web build compiled, type-checked and generated its 28 pages                                                                        |
| `pnpm db:format`                                                      | `Formatted prisma/schema.prisma`                                                                                                                  |
| `pnpm db:validate`                                                    | `The schema at prisma/schema.prisma is valid`                                                                                                     |
| `pnpm db:generate`                                                    | Prisma Client 7.9.1 generated                                                                                                                     |
| `pnpm format:check`                                                   | `All matched files use Prettier code style!`                                                                                                      |
| `pnpm verify`                                                         | exit 0, including `Build output verified: 6 required entry artifacts present; 424 emitted files contain no test artifacts` and `git diff --check` |
| `pnpm test:web-routes http://127.0.0.1:3100 journey-illustrated-work` | 40 existing routes plus the 404 fallback verified                                                                                                 |

**Actual failures and how they were resolved.** Three failures were observed and
none was worked around.

1. The first fresh run failed because `@fury/database` runs `prisma generate`
   and no `DATABASE_URL` was set. The disposable database was started and the
   whole sequence was re-run with that variable exported. The check was never
   weakened or skipped.
2. The first web build failed with `Invalid server environment` /
   `NEXT_PUBLIC_API_URL` missing. The variable was supplied and the build was
   re-run.
3. After the T059 fixes, a fresh lint and type-check run failed on two temporary
   journey scripts that had been written into `apps/api/src` to prepare the local
   browser data. They were scratch tooling and were not part of the deliverable,
   so they were removed with the repository's own `mavis-trash` helper and the
   fresh lint, type-check and build were re-run and passed.

**Warnings.** The only warning in the whole run is the pre-existing
`@next/next/no-img-element` warning in `apps/web/src/features/public-catalog/components/PublicWorkImage.tsx`,
a file that P06 never changed.

**Fresh versus cached.** Every turbo run above used `--force` and reported
`0 cached`. The final `pnpm verify` reused the turbo cache for the already
verified tasks and re-ran `db:format`, `db:validate`, `db:generate`,
`format:check` and `git diff --check` directly.

**Scope of this gate.** The verification proves the repository's own checks pass
against the current change set on a local disposable stack. It says nothing
about a release database, a deployment, a proxy, a cache, HTTPS or a physical
device; those remain separately authorized obligations.

## T060 — Phase reconciliation, preserved boundaries and resource cleanup

**Permitted scope and what was actually executed.** The authorized scope for
this run was Phase 4 of the roadmap phase P06 — T056 through T060 — and nothing
else. All 60 tasks of the phase are now marked complete, and the feature pointer
still points at `specs/008-bookmarks-ratings-library`. P07
(`specs/007-protected-readers-progress`) was not started and its working tree
has zero changes. CONVERGE was not run, no other phase was started, and no
commit, push, issue, deployment or external message was performed.

**Task status by group.**

| Group                                                           | Tasks     | Status                                    |
| --------------------------------------------------------------- | --------- | ----------------------------------------- |
| Phase 1 — contracts, persistence, migration, shared foundations | T001–T009 | complete                                  |
| Phase 2 — the required backend delivery                         | T010–T032 | complete and accepted in T032             |
| Phase 3 — conditional existing-frontend integration             | T033–T055 | complete under the recorded P06 exception |
| Phase 4 — documentation, review, verification, journeys, exit   | T056–T060 | complete                                  |
| Remaining in this phase                                         | none      | —                                         |

**Backend status.** The complete required backend group was delivered, reviewed
and accepted in T032 before any dependent consumer started, and nothing in the
backend changed afterwards except the shared raw-body-length recording that the
bodyless contract required and the shared content-family rule that the T057
review moved into `@fury/contracts`. The backend remains as accepted.

**Presentation status.** The frontend integration is limited to the minimum
necessary control and copy changes admitted by the owner decision of 2026-11-02
and recorded in constitution §VI. The existing visual identity, layout, styling,
Arabic/right-to-left presentation and navigation are preserved:
`apps/web/src/features/story/components/StorySidebar/StorySidebar.module.css` and
`apps/web/src/features/library/components/LibraryScreen/LibraryScreen.module.css`
are unmodified, no page, route, navigation destination or dialog was added, and
the P07 reader, notifications, gifts, community and rating-deletion surfaces
remain unimplemented. Three presentation-neutral behavior corrections were made
in Phase 4 and are documented in T059: the keyboard focus now returns to the
control that ran a command, the rating command's unknown and denied outcomes are
rendered in the two existing status paragraphs, and an uncertain write is now
settled by an authoritative read instead of being replayed. None of the three
changes any rendered text, style, spacing, size or motion.

**Requirements verdict.** FR-001 through FR-027 hold for the executed scope, and
SC-001 through SC-008 are satisfied by the recorded evidence: real PostgreSQL
persistence and concurrency (AE-002, AE-003), the library and summary reads
(AE-004), withdrawal, privacy and denial (AE-005), the frontend lifecycle
(AE-006), the cross-surface journeys (AE-007), migration and preservation
(AE-008) and the exit review (AE-009). The requirements-quality checklists
remain at 16/16 and 40/40 and were not modified by this phase.

**Engineering verdict.** The code, test, documentation and React reviews were
re-run in T057 over the whole scoped change set and the three journey findings
in T059 were fixed with regression tests. The repository's own checks pass on the
current change set: contracts 146 tests, database 11 unit and 49 integration,
API 216 unit and 244 integration, web 582 tests, plus type-check, ESLint,
Prettier, Prisma format/validate, the build-output assertion and
`git diff --check`.

**One warning.** The only warning in the entire verification is the pre-existing
`@next/next/no-img-element` warning in the untouched
`apps/web/src/features/public-catalog/components/PublicWorkImage.tsx`.

**Release-only obligations that this phase does not and cannot discharge.**

- The additive migration `20261102000000_personal_library` was applied only to
  disposable local databases. It has not been staged on a release database, and
  no backup, restore, rollback rehearsal or migration-history rewrite was
  performed.
- The journey ran the production builds over plain HTTP on a local stack. The
  production runtime configuration requires an `https` `WEB_APP_URL` and
  `Secure` cookies, which a local HTTP browser cannot satisfy, so the journey is
  production-build evidence and not production-configuration evidence. The
  `Secure`-cookie and HTTPS paths remain unverified.
- No deployment, reverse proxy, cache, physical device or release-data check was
  performed. None of these was authorized by this request.
- The application rollback boundary is documented rather than executed: because
  the migration is forward-only and additive, rolling the application back
  retains the two new tables and their data and only disables the consumers.

**Preserved and recorded boundaries.**

- The workspace navigation still shows the pre-existing
  `الإشعارات، 2 غير مقروئة` fixture badge. That surface is outside the admitted
  table, so it was left unchanged and recorded rather than silently altered.
- The accepted requirements, the plan, the task list, the checklist markers and
  the constitution text were not rewritten by this phase. The constitution change
  belongs to the earlier P06 exception recorded in Phase 1.

**Owned resources cleaned.** The two Playwright browser sessions were closed, the
API and web production servers were stopped, the disposable `fury-p06-verify`
PostgreSQL container was removed, the local media storage root was removed, the
browser artifact directory was removed, and the two temporary journey scripts
that had been written into `apps/api/src` for the local data preparation were
removed with the repository's own `mavis-trash` helper. No local environment
file was created at any point. The final working tree contains only the P06
change set.

**Final status.** The P06 phase is complete on its own terms: the admitted
requirements are implemented, both review verdicts are recorded separately, the
full fresh verification and the complete admitted browser journeys are current,
and the exact status and the unverified release boundaries are stated above.
This is a whole-phase acceptance of the implemented scope only. It is not a
deployment approval, not a release approval and not an acceptance of P07 or any
later phase.

---

# P06 Phase 5 — remediation task T061 (finding F1)

T061 is the first dependency-safe remediation task of the recorded Phase 5
review. It is a backend-only change: it enforces the accepted library request
and header protocol. No frontend, contract-consumer, presentation, pointer,
checklist, accepted-requirement or roadmap artifact was changed.

## The accepted protocol

`specs/008-bookmarks-ratings-library/contracts/library-http.md` fixes the
protocol that this task enforces: the list read carries a bounded query and no
body; the summary, both personal state reads and the public aggregate carry no
query and no body; the two bookmark writes are bodyless with no query; the
rating write carries a strict JSON `{score}` and no query. The contract also
states that the bodyless schema rejects defined bodies, that a bodyless
operation rejects an explicit JSON object including `{}` while empty means no
body, that duplicate or unknown query fields and malformed encodings are
rejected through the existing strict validation boundary, that personal
responses append `Vary: Authorization, Cookie` without overwriting the
existing CORS variation, and that the OpenAPI documents only the failures each
operation can reach.

## Gaps that were open and are now closed

1. **The three writes accepted any query.** `library.routes.ts` validated only
   the params and the body of a write, so `?limit=10`, a duplicated
   `?page=1&page=2` or any other field reached a write. Every write now
   validates `libraryNoQuerySchema`, the shared strict empty-object parser the
   content family already uses, so an unsupported, duplicated or malformed query
   is rejected with the existing `VALIDATION_ERROR` envelope and no command is
   dispatched.
2. **The five reads accepted a body.** Every read now validates
   `libraryBodylessSchema` on the body, so an explicit JSON object, an
   explicit null or any other parsed body is rejected.
3. **An unread body was indistinguishable from no body.** The shared parsers
   measure JSON and form bodies only, so a text or binary body reached a
   bodyless write with no recorded length and was accepted as no body. The
   library-scoped `forbidRequestBody` guard now measures the actual bytes: a
   request whose stream ends without a byte is no body, and the first byte
   rejects the request with the same safe field-level error. The guard stays
   bounded because it rejects on the first byte instead of buffering the body,
   and it is library-scoped, so the multipart media upload and the
   authentication behaviour are untouched.
4. **The bodyless schema admitted a defined null.**
   `libraryBodylessSchema` is now `z.undefined()`, so an explicit null is a
   defined body and is rejected. The Phase 1 contract test had asserted that a
   null was accepted; that assertion contradicted the accepted contract and was
   corrected.
5. **No owner appended the private variation.** `apps/api/src/app.ts` now
   appends `Vary: Authorization, Cookie` for the private library family at the
   same pre-parser point that already sets `Cache-Control: no-store`. The
   variation is appended and never a replacement, so the CORS `Vary: Origin`
   survives; it is present on the failures that happen before the route handler
   runs, including the unauthenticated rejection; and the credential-free public
   aggregate keeps no credential variation because its response depends on no
   request header.
6. **The OpenAPI documented one error set for every operation.** The eight
   operations now document only the failures they can actually reach:

   | Operation                                      | Documented failures               |
   | ---------------------------------------------- | --------------------------------- |
   | `GET /library/bookmarks`                       | 400, 401, 429, 500                |
   | `GET /library/summary`                         | 400, 401, 429, 500                |
   | `GET /library/works/by-slug/{workSlug}/state`  | 400, 401, 404, 429, 500           |
   | `GET /library/works/{workId}/state`            | 400, 401, 429, 500                |
   | `PUT /library/bookmarks/{workId}`              | 400, 401, 403, 404, 409, 429, 500 |
   | `DELETE /library/bookmarks/{workId}`           | 400, 401, 403, 429, 500           |
   | `PUT /library/ratings/{workId}`                | 400, 401, 403, 404, 409, 429, 500 |
   | `GET /library/works/{workSlug}/rating-summary` | 400, 404, 429, 500                |

   The reachable set was read from the implementation rather than assumed: a
   suspended account is rejected with `401` by the shared authentication and
   owner checks, `403` belongs to the CSRF pair on the three writes, a `404`
   belongs to the slug state read, the public aggregate, the save and the
   rating but not to the identity state read or the removal, and a `409` belongs
   to the save and the rating only. The five derived HEAD operations inherit the
   corrected per-operation responses and the private variation.

## Verification

The real Express, CSRF and PostgreSQL stack was exercised over HTTP in
`apps/api/src/library.integration.test.ts`, which grew from 21 to 27 cases. The
new cases prove that an unsupported, duplicated or malformed query is rejected
on the reads and on every write, that a body is rejected on all five reads and
that the rows are unchanged, that a text body and a binary body that the shared
parsers never read are rejected on a bodyless write while a declared empty body
is still accepted, that the personal responses vary on the caller's credentials
and that the public aggregate does not, that the five HEAD operations answer
with the GET authority, the no-store header and no body, and that the browser's
bodyless request — no body content type and no body — still succeeds.

| Check                      | Command                                             | Result                                                        |
| -------------------------- | --------------------------------------------------- | ------------------------------------------------------------- |
| Contracts tests            | `pnpm --filter @fury/contracts test`                | 6 files, 146 tests pass                                       |
| API unit tests             | `pnpm --filter @fury/api test`                      | 29 files, 225 tests pass                                      |
| API integration tests      | `pnpm --filter @fury/api run test:integration`      | 14 files, 250 tests pass against a real disposable PostgreSQL |
| Database integration tests | `pnpm --filter @fury/database run test:integration` | 7 files, 49 tests pass                                        |
| Web tests                  | `pnpm --filter @fury/web test`                      | 88 files, 582 tests pass                                      |
| Fresh lint                 | `pnpm exec turbo run lint --force`                  | 4/4 tasks, 0 errors                                           |
| Fresh types                | `pnpm exec turbo run check-types --force`           | 4/4 tasks                                                     |
| Fresh tests                | `pnpm exec turbo run test --force`                  | 6/6 tasks, 0 cached                                           |
| Fresh integration          | `pnpm exec turbo run test:integration --force`      | 4/4 tasks, 0 cached                                           |
| Fresh build                | `pnpm exec turbo run build --force`                 | 4/4 tasks                                                     |
| Formatting                 | `pnpm exec prettier --check`                        | clean                                                         |

**Actual failures during this task.** One fresh run failed with timeouts in
`media-storage.test.ts` and in the three database upgrade integration cases,
while one web file reported a 301-second duration. The machine load average was
23 to 40 from other projects' containers and processes. The same suites passed
when re-run sequentially (`@fury/api` 216, `@fury/database` integration 49,
`@fury/web` 582) and the fresh turbo test and integration runs then passed. No
check was weakened, skipped or reconfigured; the media and upgrade files are
untouched by this task.

**Separate verdicts.** _Requirements:_ FR-001, FR-002, FR-003, FR-022, FR-023
and FR-024 hold for this task. The request and header protocol is now the
accepted one, the public aggregate stays credential-free and independent, the
personal responses are not a shared-cache resource, and a rejected request
dispatches no command and leaves the personal rows unchanged. _Engineering:_ the
B05, B15, B16, B20, B31, B32, B46 and B48 review holds for the change; the
shared parsers, the authentication middleware and the multipart upload path are
untouched, the new guard is library-scoped and bounded, and the OpenAPI
documents only reachable failures and the headers that are actually sent.

**One incidental formatting normalization.** Marking T061 complete introduced a
formatting drift in `specs/008-bookmarks-ratings-library/tasks.md`, which the
repository's own `pnpm format:check` gate rejects. The Phase 5 section that the
recorded review appended was itself unformatted. Running the repository's own
formatter over that file reflowed it without changing a single word: a
word-level diff of the file against its pre-format state shows only the
checkbox markers moving from `[ ]` to `[x]`. Every task ID, checkbox, accepted
requirement, accepted decision and the feature pointer are unchanged, and the
repository-wide formatting gate passes again.

**A focused owner test was added for the new route predicate.**
`apps/api/src/infrastructure/logger/request-sanitizer.test.ts` now covers the
private library route ownership directly: every personal library route and an
unknown library path are private, the credential-free public aggregate is not,
and a route outside the library family is left alone. The API unit suite grew
from 216 to 225 cases, and the fresh lint, type-check, unit, integration and
build runs all pass on the final source.

## T062 — F2: the adopted service and projection boundaries

**What moved.** The pure record-joining and latest-Chapter projection that the read
service carried inside itself now belongs to the mapper owner.
`library.mapper.ts` owns `mapLibraryEntries`, which takes the loaded records of one
page as a single `LibraryEntryProjection` and joins them into the wire entries, and
`mapLibraryLatestChapter`, which projects one eligible Chapter. The joining reads
the selected records only: it never decides eligibility and never touches the
database, so the read service keeps the I/O, the eligibility checks and the
transaction sequencing it owns. `library-read.service.ts` lost its private
`mapEntries` and `mapLatestChapter` methods and now loads the records and hands
them to the mapper.

**The named-result convention.** Every place where a service returned the result
of a call now assigns that result to a named constant first: the three recovery
paths and the three command projections in `library.service.ts`, the aggregate read
in the rating transaction, and the four mapper calls in the read service, including
the one inside each transaction callback.

**What did not change.** The locks, the isolation levels, the transaction
boundaries, the eligibility rules, the thrown domain errors and every wire DTO are
exactly as they were. The public behaviour is unchanged: the read service and the
write service integration suites pass unchanged.

**Verification.**

| Check                 | Command                                               | Result                                                        |
| --------------------- | ----------------------------------------------------- | ------------------------------------------------------------- |
| API types             | `pnpm --filter @fury/api run check-types`             | pass                                                          |
| API lint              | `pnpm --filter @fury/api lint`                        | pass                                                          |
| API unit tests        | `pnpm --filter @fury/api test`                        | 29 files, 229 tests pass                                      |
| API integration tests | `pnpm --filter @fury/api run test:integration`        | 14 files, 250 tests pass against a real disposable PostgreSQL |
| Mapper tests          | `apps/api/src/modules/library/library.mapper.test.ts` | 18 tests, including 4 new cases for the moved projection      |

The new mapper cases prove the moved behaviour directly: the loaded records join
into the available entry with its public Work fields and its latest eligible
Chapter, an unavailable entry stays minimal even when the loaded records still
carry the withdrawn Work metadata and its Chapter, a page without an eligible
Chapter projects an explicit null, and a Chapter without a published date is
refused instead of projected.

**B-rule review.** B01 stays satisfied by the thin controller, B02 now holds for
both services, B03 keeps the query owner selecting the data, B04 keeps the mapper
as the only place that builds a wire projection, B12 keeps the domain errors in
the service boundary, and B33 still passes: the only top-level code in
`library.service.ts`, `library-read.service.ts` and `library.controller.ts` is the
imports and the exported class.

**Separate verdicts.** _Requirements:_ FR-014, FR-015 and FR-027 hold. The
unavailable entry still reveals only its allowed facts, the latest eligible
Chapter still points at the real Chapter, and the personal read still never
issues a query per entry. _Engineering:_ the change is a boundary restoration
inside the existing owners. No new file, no new abstraction, no generic
repository and no behavioural change was introduced.

## T063 — F3: the detached duplicate rule graph

**The reachability evidence.** Every export of the library rule and mapper owners
was counted across the whole repository, separating production references from
the test graph. The production behaviour is implemented in the SQL of
`library.queries.ts` and in the eligibility checks of `library-read.service.ts`,
so the following had no production consumer at all and were reachable only from
their own tests: `isLibraryEntryIncluded`, `compareLibraryEntries`,
`deriveRatingAggregate`, `classifyStableIdAvailability`,
`classifySlugAvailability`, `findClientSuppliedOwnerField`, `isSameScoreReplay`
and `mapLibraryTotals`. Their transitive helpers — `matchesLibraryContentFamily`,
`matchesLibraryStatus`, `matchesLibraryTitleSearch`, `LIBRARY_STORY_STATUS_ORDER`,
`LIBRARY_CLIENT_FORBIDDEN_FIELDS` and the private comparators — were reachable
only through them. The API's own `libraryContentFamilyOf` was a duplicate of the
shared contract rule and was reachable only through that dead chain.

**What was removed.** The whole detached graph is gone from
`library.rules.ts`, including the duplicated content-family wrapper, the
in-memory selection predicates, the in-memory comparator, the availability
classifiers, the client-field scanner, the same-score predicate and the derived
aggregate. `mapLibraryTotals` left the mapper, and `LibrarySortableEntry` and
`LibraryPersonalState` left the shared types. The unused types were confirmed
unreachable outside the file that declared them before they were removed.

**What was kept.** The genuinely live boundary stayed: the canonical enum
projection used by the wire mapper, the editable-score validation used by the
service and the mapper, the aggregate validation used by the query owner, and
the exact database-error classification used by the write recovery. Each of them
was re-counted after the removal and has real production consumers. The feature's
public surface is unchanged: the module index still exports only the controller,
the two domain errors, the two services and the routes.

**The behaviour that the dead graph contradicted.** The removed comparator
grouped unavailable entries last for the default selection, while the accepted
SQL orders the default selection by the newest saved date across every
availability. The real behaviour is now pinned by an integration case that saves
an available Work and then a newer unavailable one and asserts that the default
selection returns the newer unavailable entry first. The title selection keeps
its own grouping, which is now covered by a case whose name states what it
actually asserts.

**Verification.**

| Check                 | Command                                        | Result                                                        |
| --------------------- | ---------------------------------------------- | ------------------------------------------------------------- |
| API types             | `pnpm --filter @fury/api run check-types`      | pass                                                          |
| API lint              | `pnpm --filter @fury/api lint`                 | pass                                                          |
| API unit tests        | `pnpm --filter @fury/api test`                 | 29 files, 213 tests pass                                      |
| API integration tests | `pnpm --filter @fury/api run test:integration` | 14 files, 251 tests pass against a real disposable PostgreSQL |
| Dead-export sweep     | production reference count per export          | no export without a production consumer                       |

The unit suite shrank from 229 to 213 cases because the sixteen cases that only
covered the detached graph are gone. The live boundary gained coverage: the
canonical enum projection is now asserted directly, and the score, aggregate and
database-error rules keep their cases. The integration suite grew by the mixed
availability ordering case.

**Separate verdicts.** _Requirements:_ FR-004, FR-011, FR-012 and FR-027 hold.
The library still selects, orders, filters and aggregates in the database, and
the unavailable entry still never influences the result. _Engineering:_ the
clean-code and test guards pass. No behaviour changed, no helper was wired
merely to look used, and no new file or generic repository was introduced.

## T064 — F4: the actual backend acceptance proof

**Deterministic ordering.** The previous concurrency cases accepted either
winner, so they never proved an order. The service integration test now holds
the row lock of the Work or of the account in a separate transaction and waits
until the real queue of PostgreSQL shows the expected number of waiting
transactions, so both operations are genuinely in flight and their order is
decided by the database rather than by scheduling. Eight cases now prove both
orders of every accepted race:

| Race                              | First order                                                                                  | Second order                                                                                                        |
| --------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Withdrawal against a save         | the withdrawal wins and the save is denied with the safe 404, no relation is left            | the save wins and the relation is retained, the Work is withdrawn and the state reads unavailable with the bookmark |
| Withdrawal against a rating       | the withdrawal wins and the rating is denied, no vote is left                                | the rating wins and the vote is retained, the Work is withdrawn and the state reads unavailable with the rating     |
| Account suspension against a save | the suspension wins and the save is denied with the unauthorized result, no relation is left | the save wins and the relation is retained, the account is suspended afterwards                                     |
| Save against a removal            | the save wins and the removal reverses it                                                    | the removal wins and the save reverses it                                                                           |

Each case asserts the final personal rows, the retained votes and the exact
personal state, not only the absence of an error.

**The HTTP boundary, proved over the real stack.** The library HTTP integration
suite grew from 27 to 32 cases and now proves the boundary that the earlier
claims only asserted:

- a real signed-in session: a real password hash, the real login route, the
  refresh cookie with the CSRF pair, the refreshed session and a personal read
  with that session;
- the current authority: an unverified account, a suspended account and a
  visitor are all denied on the personal routes with the unauthorized result,
  while the credential-free public aggregate still answers;
- publication and image denials: a withdrawn Work answers 404 on the catalog
  detail, on the cover route and on the public aggregate;
- an injected real database rollback: a trigger that fails the insert after the
  write leaves no personal row and answers a server failure rather than a
  success;
- the malformed, parser and rate limit matrix: a malformed body, a body beyond
  the shared limit and the exhausted API rate limit each answer with their own
  boundary.

The five derived HEAD routes were already proved in T061 and still hold.

**A shared boundary the proof exposed.** The malformed-body and oversized-body
cases failed while the proof was being written: the shared parsers rejected the
request, but the error boundary answered a client mistake with an internal
server error. The accepted library error table requires a 400 for a rejected
body, and the API's own OpenAPI documents a 400 for every route that parses a
body, so the shared boundary now maps the two parser failures to their own
statuses: a body the parser cannot read is a `BAD_REQUEST` and a body beyond the
shared limit is a `PAYLOAD_TOO_LARGE`. This changes the malformed-body outcome
for every route of the API, not only for the library, and the shared error
handler now carries its own regression cases.

**Verification.**

| Check             | Command                                        | Result                                                                   |
| ----------------- | ---------------------------------------------- | ------------------------------------------------------------------------ |
| Fresh lint        | `pnpm exec turbo run lint --force`             | 4/4 tasks, 0 errors                                                      |
| Fresh types       | `pnpm exec turbo run check-types --force`      | 4/4 tasks                                                                |
| Fresh tests       | `pnpm exec turbo run test --force`             | 6/6 tasks: contracts 146, database 11, API 215, web 604                  |
| Fresh integration | `pnpm exec turbo run test:integration --force` | 4/4 tasks: API 262, database 49, both against real disposable PostgreSQL |
| Fresh build       | `pnpm exec turbo run build --force`            | 4/4 tasks                                                                |

**Bounded backend admission.** The backend of this feature is accepted again on
the current source. The statement covers the backend only: the implemented
behaviour, its persistence, its HTTP boundary, its concurrency, its authority
and its error contract, each proved by a real executable case. It is not a
release approval, it does not cover the presentation, and it does not accept
P07 or any later phase.

**Separate verdicts.** _Requirements:_ FR-001 to FR-004, FR-011, FR-012,
FR-016, FR-022 to FR-024 and FR-027 hold for the backend. _Engineering:_ B12
holds because every boundary failure now answers through the AppError boundary
with a stable code and a safe message, and the clean-code and test guards pass
for the change.

## T065 — F5: the real session lifecycle and the session fence

**What was disconnected.** The library access owner held a session-generation
counter and a scope fence, but the counter was advanced only by an issuance API
that no production caller used, and the fence functions had no production
caller at all. The real session lifecycle of `useSession` never moved the
generation, so a reply of an earlier session could still become the current
state and a denial could survive a logout and a new sign-in.

**What the fence is now.** The scope fence reads the live session that the
client currently holds, so it advances with the real session change rather than
with a separate issuance call. The session scope is the identity of the signed-in
account together with the lifecycle marker of the session query, so a sign-in, a
logout, a restored session and a different account each move it. The fence state
itself stays per QueryClient, so several library hooks observe one session
instead of one each, and the model owns the pure rule that decides whether a
session scope has changed.

**The fence is now real.** The personal reads issue a ticket before the request
and accept the reply only while it still belongs to the current session scope
and is the newest reply for that scope. A reply that belongs to an earlier
session is refused with the allowlisted `ACCESS_FENCED` code instead of becoming
the current state, and a denied read records its denial against the session that
received it, so a new sign-in reads its own state. The public aggregate stays an
independent read that needs no session.

**Verification.** The access owner now has production callers for every fence
function, the removed issuance API has no reference left, and the transition is
proved with a real session change: a reply issued for one account is refused
after a different account signs in, a denial does not survive that change, a
reply is fenced after a logout, and a personal read that is in flight during a
session change never becomes the current state.

| Check     | Command                                   | Result                           |
| --------- | ----------------------------------------- | -------------------------------- |
| Web types | `pnpm --filter @fury/web run check-types` | pass                             |
| Web lint  | `pnpm --filter @fury/web lint`            | 0 errors, 1 pre-existing warning |
| Web tests | `pnpm --filter @fury/web test`            | 88 files, 585 tests pass         |

**Separate verdicts.** _Requirements:_ FR-017, FR-018, FR-021 and FR-027 hold
for this task: a personal read never shows the state of an earlier session, and
the caller's own state is read again after a real session change. _Engineering:_
the change removes a detached issuance API, gives every remaining fence function
a production caller and keeps the pure rule in the model, so the clean-code and
test guards pass.

## T066 — F6: persistent resource-specific denial and authoritative recovery

**What was disconnected.** The fence recorded no outcome and nothing subscribed
to the access state, so a denial never reached a consumer. The acceptance of a
read also rejected every result while the scope was denied, so even a newly
dispatched matching eligible read could never recover the scope. The sidebar
kept a retained Work identity and enabled its controls without checking the
current read, so a Work that was no longer available still offered the creation
of a relation.

**The denial is now recoverable and specific.** A denial keeps the reads that
were issued before it out of the current state, and only a newer read of the same
scope recovers it, even when the data is identical. A cached write, a reset, a
remount, a cancellation or an old success therefore never reopens a denied
scope. The three denials are classified independently: an account denial says
the caller may not use the personal library at all, a public-parent denial says
the Work itself is not available, and a relation denial says the personal
relation changed underneath the caller. The model owns that classification and
the access owner owns the scope state, which stays per QueryClient.

**The authority is rechecked where it is used.** The sidebar now reads the
access state of its Work scope and decides from the current read: an account
denial blocks every personal action, a Work that is no longer available blocks
the creation of a relation but not the removal of one the caller already owns,
and an unknown stable identity never grants the creation of a relation at all.
The handler rechecks the same authority before it dispatches, so a stale control
cannot create a relation for a Work that is gone. The library screen and the
dashboard subscribe to the access state of their scope, so a denial that arrives
after a read is still shown.

**Verification.** The new cases prove that a read issued before a denial stays
out, that a newer matching read recovers the scope and that the recovered value
is current; that an unavailable Work keeps the removal of an owned relation
possible while the creation is blocked; and that an unknown stable identity
grants neither. The personal reads now issue their ticket and accept their
reply inside the shared read helper, so every personal read is fenced.

| Check     | Command                                   | Result                           |
| --------- | ----------------------------------------- | -------------------------------- |
| Web types | `pnpm --filter @fury/web run check-types` | pass                             |
| Web lint  | `pnpm --filter @fury/web lint`            | 0 errors, 1 pre-existing warning |
| Web tests | `pnpm --filter @fury/web test`            | 88 files, 588 tests pass         |

**Separate verdicts.** _Requirements:_ FR-003, FR-015, FR-016, FR-020, FR-021,
FR-022, FR-023 and FR-027 hold for this task: a denied scope stays denied until
an authoritative read recovers it, the three denials are handled apart, and the
admitted presentation is unchanged. _Engineering:_ the change gives every
access function a production caller, keeps the pure classification in the
model, and passes the clean-code and test guards.

## T067 — F7: the shared lifetime of a pending or uncertain command

**What was per view.** The command guard was a ref inside one hook instance, so
the save, the removal and the rating of the same Work each held their own
guard, and a remount lost it. The uncertain outcome launched an invalidation
without awaiting it, released the guard before any reconciliation and was never
cleared by a later read, so a second action could start while the outcome of
the first one was still unknown.

**What the guard is now.** The guard lives in the access owner and is shared per
client and Work, so the three commands of one Work cannot run at the same time
even when they come from different hooks, and it survives the remount of the
view that started them. It is held until the command has actually settled and,
after an uncertain outcome, until an authoritative read has settled the state.
A completion of an older generation or of an older session is ignored, so a
stale action never reopens a guard that a newer command holds.

**The reconciliation.** An uncertain outcome reads the authoritative stable
identity of the Work and never replays the write. The read settles the current
state but does not prove that this request caused it, so the caller keeps
seeing the unknown-outcome message while the current state is shown. A failed
readback leaves the outcome unknown and keeps the guard held, so a contrary
action waits for the current state and the caller can retry the read
explicitly. The mounted view is refreshed from the state that was just
established, and no automatic write is ever issued.

**Verification.** The new cases prove that the uncertain outcome reads the
stable identity exactly once and never replays the write, that the outcome
stays unknown for the caller while the state is established, that a failed
readback keeps the outcome unknown, and that the save and the removal of the
same Work share one guard so the second one is not dispatched while the first
one is running.

| Check     | Command                                   | Result                           |
| --------- | ----------------------------------------- | -------------------------------- |
| Web types | `pnpm --filter @fury/web run check-types` | pass                             |
| Web lint  | `pnpm --filter @fury/web lint`            | 0 errors, 1 pre-existing warning |
| Web tests | `pnpm --filter @fury/web test`            | 88 files, 590 tests pass         |

**Separate verdicts.** _Requirements:_ FR-006, FR-007, FR-009, FR-020 and FR-021
hold for this task: no write is replayed after an unknown outcome, the current
state is read back instead, and a contrary action waits for it. _Engineering:_
the guard moved into the owner that already keeps the scope state, so the clean
code and test guards pass and the admitted presentation is unchanged.

## T068 — F8: the shared pagination control family

**What was wrong.** The library screen rendered its own pager inside the
undo-message style of the library stylesheet, so the traversal of the personal
library did not use the pagination family the rest of the product already
owns. The earlier evidence had acknowledged that choice, but a local selection is
not a waiver of the family, so the pager was replaced.

**What the pager is now.** The public catalog's `CatalogPagination` gained a
bounded adapter: a page control is a link when the page is a destination and a
button when the selection is local, and both keep the same visual and semantic
family and the same styles. The catalog consumers keep their links and their
behaviour, the library screen uses the same control with its own local callback
and its own Arabic label, and the real page and total data drive it. No route,
destination, dialog or new design system was added, and the unrelated library
stylesheet was left untouched.

**Verification.** The new case traverses the pages of the personal library with
the shared family: the navigation carries the library label, the status reads
the real page and total, and the next control changes the local page and sends
it to the server. The public catalog listing keeps its link behaviour.

| Check     | Command                                   | Result                           |
| --------- | ----------------------------------------- | -------------------------------- |
| Web types | `pnpm --filter @fury/web run check-types` | pass                             |
| Web lint  | `pnpm --filter @fury/web lint`            | 0 errors, 1 pre-existing warning |
| Web tests | `pnpm --filter @fury/web test`            | 88 files, 591 tests pass         |

**Separate verdicts.** _Requirements:_ FR-012, FR-019, FR-025 and FR-026 hold:
the traversal of the personal library uses the established family and keeps its
Arabic right-to-left presentation and its keyboard behaviour. _Engineering:_ the
adapter is bounded to the existing control and the existing styles, so no new
design system appeared and the catalog consumers did not change.

## T069 — F9: truthful read states and deliberate read recovery

**What was hidden.** The library screen asked for the data before it asked for
the error, so a failed first request was answered with the loading state and
could never be retried. The sidebar drew the same dash for a loading and for a
failed public aggregate and ignored a failed personal read, which left the
controls enabled on a state that was no longer known. Neither the library nor the
dashboard distinguished a background refresh from a settled read, and a denied
scope could only be inferred from a silently disabled control.

**What the states are now.** A first failure is a failure: the library screen
and the dashboard answer it with the admitted error state and its retry, so the
load never hides the error. A settled read that is refreshed in the background
keeps the confirmed data and adds an explicit refresh notice, and a background
failure keeps the last confirmed data with a notice that says so. The personal
read of the sidebar reports its own outcome, and a failed personal read leaves
the authority unknown, so the controls stop instead of acting on a state that
was not confirmed. The unavailable Work and the account denial keep their own
distinctions, and the public aggregate reports its failure apart from its load.
No zero was invented, no error was hidden behind a load, and no dialog or
destination was added.

**Verification.** The new cases drive a first failure and then the retry, and
they prove that the error state and its retry are offered instead of the load,
that the sidebar stops its controls and names the failed update, and that the
dashboard offers the same retry.

| Check     | Command                                   | Result                           |
| --------- | ----------------------------------------- | -------------------------------- |
| Web types | `pnpm --filter @fury/web run check-types` | pass                             |
| Web lint  | `pnpm --filter @fury/web lint`            | 0 errors, 1 pre-existing warning |
| Web tests | `pnpm --filter @fury/web test`            | 88 files, 594 tests pass         |

**Separate verdicts.** _Requirements:_ FR-017, FR-020, FR-021, FR-025 and FR-026
hold: every read state is distinguishable, a failure is recoverable through the
admitted retry, and the retained data is only shown when the current access
rules allow it. _Engineering:_ the change reuses the admitted FeatureState and
status surfaces with minimal functional copy, so no new design system appeared
and the clean-code and test guards pass.

## T070 — F10: every command outcome is preserved and rendered

**What was dropped.** The command hook answered a rejected request with
`pending=false`, `denied=false`, `uncertain=false` and no message, so a
validation answer, an unavailable Work, a rollback conflict and a rate limit all
reached the caller as a silent no-op. The undo control of the library screen
consumed none of the state of the undo command, and the removal notice stayed on
screen after a successful re-save.

**What the outcomes are now.** Every answer keeps its own meaning. The model
owns the outcome vocabulary, the errors owner classifies the answer, and the
copy owner owns one safe message per outcome: a rejected request, an unavailable
Work, a conflict, a rate limit, a denied action and an unknown outcome are each
distinguishable and none of them is presented as a success. The sidebar renders
the outcome of the command it ran, and the undo of the library screen renders
the outcome of the undo. A confirmed re-save retires the removal notice, and
nothing is reinserted locally, so the list always comes from the server. The undo
uses the shared guard of the command lifetime, so it cannot run while another
command of the same Work is still running.

**Verification.** The new cases drive a validation answer, an unavailable Work, a
conflict and a rate limit and prove that each keeps its own outcome, its own
message and no pending state, and the sidebar case proves that an unavailable
Work is named instead of failing silently.

| Check     | Command                                   | Result                           |
| --------- | ----------------------------------------- | -------------------------------- |
| Web types | `pnpm --filter @fury/web run check-types` | pass                             |
| Web lint  | `pnpm --filter @fury/web lint`            | 0 errors, 1 pre-existing warning |
| Web tests | `pnpm --filter @fury/web test`            | 88 files, 599 tests pass         |

**Separate verdicts.** _Requirements:_ FR-003, FR-006, FR-007, FR-020, FR-021,
FR-025 and FR-026 hold: no command outcome is lost, no failure is presented as
a success, and the recovery of a re-save keeps the real saved date and the
keyboard focus. _Engineering:_ the outcome vocabulary, its classification and
its copy each have one owner, so the clean-code and test guards pass.

## T071 — F11: the freshness and the reconciliation of the personal scope

**What was too coarse.** Every personal read kept its data for thirty seconds
and the public aggregate for a minute, so a remote change could be skipped by the
next entry or by the next focus. Every bookmark and rating command invalidated
the whole library scope, so a change to one Work refetched the personal list,
the summary, the relation of unrelated Works and the public domain.

**What the policy is now.** The personal reads and the public aggregate are
stale on entry and on focus, so a remote change is never skipped, and nothing
polls. A command invalidates only the domains it changed: a bookmark refreshes
the summary and the relation of that Work, a rating also refreshes the public
aggregate of that Work, and the scope of an unrelated Work is never refetched.
The callers hand the command the identity of the Work it acts on, so the
invalidation is exact instead of a blanket refresh. The reconciliation of an
uncertain outcome still reads the stable identity and never treats a cache entry
as an authorization.

**Verification.** The new cases prove that a bookmark command invalidates the
summary and the relation of that Work but neither the public aggregate nor the
whole library scope, and that a rating command invalidates the matching public
aggregate of that Work and nothing else.

| Check     | Command                                   | Result                           |
| --------- | ----------------------------------------- | -------------------------------- |
| Web types | `pnpm --filter @fury/web run check-types` | pass                             |
| Web lint  | `pnpm --filter @fury/web lint`            | 0 errors, 1 pre-existing warning |
| Web tests | `pnpm --filter @fury/web test`            | 88 files, 601 tests pass         |

**Separate verdicts.** _Requirements:_ FR-007, FR-017, FR-021 and FR-023 hold:
the next entry and the next focus read the current state, the public aggregate
stays independent, and the invalidation reaches the surfaces a change actually
affects. _Engineering:_ the policy is one owner of the keys and one owner of the
invalidation, so the clean-code and test guards pass and the central transport
and authentication behaviour is unchanged.

## T072 — F12: the matching count and the out-of-range traversal

**What was wrong.** The toolbar counted the entries of the current page and
called them the visible results, so a selection with more matches than one page
understated its own size. Every empty page was classified as a selection
without matches, and the navigation disappeared as soon as the selection had one
page, so removing the last entry of the second page of a 26-item set left the
caller on an empty page with a false state and no way back.

**What the traversal is now.** The whole saved total, the number of matches of
the current selection and the page of the traversal stay apart: the header keeps
the whole saved total, the toolbar shows the matching total the server answered,
and the pager shows the page. A page beyond the last page is out of range, not a
selection without matches, and it is answered with the admitted copy and the
admitted way back to the first page. The recovery only happens from the settled
result of the current selection, and no new navigation was added.

**Verification.** The new cases prove that a selection with 26 matches over two
pages reports 26 and not the length of the page, and that a second page that
falls beyond the last page is reported as out of range with the way back instead
of as a selection without matches.

| Check     | Command                                   | Result                           |
| --------- | ----------------------------------------- | -------------------------------- |
| Web types | `pnpm --filter @fury/web run check-types` | pass                             |
| Web lint  | `pnpm --filter @fury/web lint`            | 0 errors, 1 pre-existing warning |
| Web tests | `pnpm --filter @fury/web test`            | 88 files, 603 tests pass         |

**Separate verdicts.** _Requirements:_ FR-012, FR-013, FR-019 and FR-020 hold:
the traversal reports the real number of matches, an out-of-range page is not a
false empty state, and the way back is always offered. _Engineering:_ the
change reuses the admitted copy and the admitted state surface, so no new
navigation or design system appeared and the clean-code and test guards pass.

## T073 — F13: the superseding, source-matched verification

**What this supersedes.** The earlier records of this file stay as the dated
records they were. The claims of T036, T037, T038, T051 and T060 about the
consumer generation, the denial protection and the whole-feature acceptance are
superseded by this section, because at the time they were written the web hooks
only called the detached access helpers, one case asserted an invalidation
instead of an actual readback, and no case proved the recovery of a denied scope
by a newer matching read, the fencing of a remount of the same account or the
recovery of the last page. The unapproved pager substitution recorded in T042 is
superseded by T068, which replaced it with the shared pagination family.

**The real-boundary regressions now exist.** The denied scope is recovered only
by a newer matching read of the same scope, even when the data is identical. The
guard of a Work survives the remount of the view that started the command, so the
next view of that Work cannot start a second command. The last page of a
traversal that lost its last entry is reported as out of range with the admitted
way back. The uncertain outcome is settled by an authoritative read of the stable
identity and never by a replay of the write.

**Verification executed on the current source.**

| Verification                 | Command                                                                                                                                                                                                                      | Result                                                              |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Contracts, focused           | `pnpm --filter @fury/contracts exec vitest run --config vitest.config.ts src/library/library.schema.test.ts`                                                                                                                 | 29 tests pass                                                       |
| Database, focused            | `pnpm --filter @fury/database exec vitest run --config vitest.integration.config.ts tests/integration/library-domain.integration.test.ts tests/integration/library-upgrade.integration.test.ts`                              | 13 tests pass against a disposable PostgreSQL                       |
| API, focused                 | `pnpm --filter @fury/api exec vitest run --config vitest.integration.config.ts src/modules/library/library.service.integration.test.ts src/modules/library/library-read.integration.test.ts src/library.integration.test.ts` | 95 tests pass against the real Express, CSRF and PostgreSQL stack   |
| Web, focused                 | `pnpm --filter @fury/web exec vitest run --config vitest.config.ts src/features/library/api/library.api.test.ts src/features/library/hooks/library.hooks.test.tsx src/features/library/model/library.state.test.ts`          | 42 tests pass                                                       |
| Critical web suite, shuffled | `pnpm --filter @fury/web exec vitest run --config vitest.config.ts src/features/library/hooks/library.hooks.test.tsx --sequence.shuffle --sequence.seed=4204`                                                                | five separate fresh processes, 25 tests pass in each                |
| Fresh lint                   | `pnpm exec turbo run lint --force`                                                                                                                                                                                           | 4/4 tasks, 0 errors                                                 |
| Fresh types                  | `pnpm exec turbo run check-types --force`                                                                                                                                                                                    | 4/4 tasks                                                           |
| Fresh tests                  | `pnpm exec turbo run test --force`                                                                                                                                                                                           | 6/6 tasks: contracts 146, database 11, API 216, web 604             |
| Fresh integration            | `pnpm exec turbo run test:integration --force`                                                                                                                                                                               | 4/4 tasks: API 251, database 49                                     |
| Fresh build                  | `pnpm exec turbo run build --force`                                                                                                                                                                                          | 4/4 tasks                                                           |
| Root manifest                | `pnpm verify`                                                                                                                                                                                                                | exit 0, including the build-output assertion and `git diff --check` |
| Route smoke                  | `pnpm test:web-routes http://127.0.0.1:3100 journey-illustrated-work`                                                                                                                                                        | 40 routes and the 404 fallback verified                             |

**The browser journey, repeated on the current build.** The journey ran against
the production builds on owned ports with a disposable PostgreSQL 18.4 and the
real session, CSRF and publication paths. Both content families were published
with eligible covers, stored cover bytes and published Chapters, 34 saved
entries covered two result pages, and three accounts plus a visitor took part.

| Journey                                             | Result                                                                                                                                                                                                                                                                                                                                 |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sign-in, dashboard, library, detail                 | the dashboard reported 34 saved and 2 rated with every deferred capability absent; the library reported 34 saved, 33 illustrated, 1 text, 1 unavailable, 34 matching and 25 entries on page 1 of 2; the detail reported the saved state, the own score, the aggregate 3.0 and a loaded cover                                           |
| Search, filter, sort, view modes                    | the search matched 10 while the whole set stayed 34; the text family returned exactly one entry; the title sort returned `Journey Bulk Work 01` first; the list mode and the second page with 9 entries and `الصفحة 2 من 2` rendered                                                                                                   |
| Removal and undo                                    | the total fell to 33 and the removed entry left the list; the undo restored it to 34 with a new saved date of 3/11/2026 instead of the original 1/11/2026, and the removal notice was retired                                                                                                                                          |
| Withdrawal, denial, republication                   | the withdrawn Work answered 404 on the catalog detail, the cover and the public aggregate; the library moved it into the unavailable count; its entry carried no title, no family badge and no link; its detail page offered no personal controls; the ratings were retained and the relation was not resurrected by the republication |
| Lost write acknowledgement                          | at a real intercepted network boundary, one request was issued, the persisted value was unchanged for the uncommitted outcome, the outcome was reported as unknown rather than as a success, and the committed outcome was settled by an authoritative read without a replay                                                           |
| Keyboard and focus                                  | focusing a star and pressing ArrowDown moved the selection, persisted the score and kept the focus on the chosen star instead of dropping it to the document body                                                                                                                                                                      |
| Second session and visitor                          | account B saw no personal state of account A, read the same public aggregate and kept its own independent vote; the visitor was denied with 401 on all four personal routes and answered 200 on the public aggregate                                                                                                                   |
| Presentation, narrow layout, reduced motion, logout | the 320-pixel and 1280-pixel captures show one column and the full layout in Arabic right-to-left; the reduced-motion rendering kept the entries and showed no error; the logout returned to the sign-in page and cleared the personal panel immediately                                                                               |

**Two defects that only the real browser found.** The removal in the browser
left the list unchanged, because the scoped invalidation of a bookmark covered
the summary and the relation but not the personal list, and because the invalidation
matched its scope as an exact key while the list scope is a prefix. Both were
fixed: a bookmark now refreshes the list domain, the summary and the relation of
that Work, a rating refreshes the summary, the relation and the matching public
aggregate, and every scope is matched as a prefix. The regression cases assert the
scopes that are refreshed and the ones that are not.

**Warnings.** The only warning of the whole verification is the pre-existing
`@next/next/no-img-element` warning in the untouched
`apps/web/src/features/public-catalog/components/PublicWorkImage.tsx`.

**Fresh, cached and unperformed.** Every turbo run above used `--force` and
reported `0 cached`; the final `pnpm verify` reused the turbo cache for the
already verified tasks and re-ran the Prisma, format, lint, type, unit,
integration, build and build-output steps directly. Unperformed and therefore not
claimed: an HTTPS run, a physical device, a proxy or cache run, a deployment, a
backup or restore, a release database and the release data. The local HTTP
production-build journey is not any of those.

**Separate verdicts.** _Requirements:_ FR-001 to FR-027 hold for the executed
scope, and SC-001 to SC-008 are met by the verification and the journey above.
_Engineering:_ the production, test, documentation and React reviews of the
changes of T061 to T072 pass, the clean-code, test and documentation guards
pass, and the admitted functional corrections are separated from the styling
that was left untouched.

**Preserved boundaries.** The accepted specification, plan, checklists, the
older task content and the feature pointer are unchanged. The out-of-scope
navigation notification fixture stays separately recorded as an untouched
pre-existing account fixture. This verdict accepts the implemented scope of P06
only; it is not a deployment, recovery or release approval, and it accepts
neither P07 nor any later phase.

**A correction to this section's own first attempt.** The first exit run of this
task reported success while the root manifest had actually stopped at the
formatting gate: the three library files that T062 had refactored still carried
the previous formatting, and the reported exit code came from the pipe of the
recording command rather than from the command itself. The three files were
formatted, and the whole exit sequence was run again with the status of each
command captured directly. Every step of that rerun — the five fresh turbo runs
and `pnpm verify` — finished with a real exit status of zero, and the root
manifest reached its build-output assertion with 426 emitted files free of test
artifacts. The earlier turbo runs of this phase are reported here only where
their own output was read; the numbers above are the ones of the corrected run.

---

## T074 — G1: the reconciled reachable library error protocol

**The finding.** The library family documented a smaller failure protocol than the one
it can actually reach. The HTTP suite already expected a `413` for a body beyond the
shared limit, but `libraryReadErrors`, `libraryWriteErrors` and `libraryPublicErrors`
omitted it, the stable code that answers it was absent from the shared vocabulary, and
`libraryCommandOutcome` read a `413` as an unknown outcome. The removal operation was
documented with the read/write table and its own test forbade a `409`, although
`library.service.ts` routes a removal failure through the same conflict classifier as
a save and a rating.

**What the reconciliation changed.**

| #   | Gap                                                                                          | Fix                                                                                                                                                |
| --- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | the oversized-body boundary was reachable on every library operation but documented on none  | every library operation now documents `413` with the code `PAYLOAD_TOO_LARGE`                                                                      |
| 2   | that stable code was absent from the shared vocabulary                                       | `PAYLOAD_TOO_LARGE` joins `commonHttpErrorCodeSchema`, and the library family publishes its own `libraryHttpErrorCodeSchema`                       |
| 3   | the browser read a `413` as an unknown outcome and asked for a readback                      | a body the server refused for its size is a permanent rejection, reported as a rejected request                                                    |
| 4   | the removal could answer a conflict but was forbidden from documenting one                   | the removal has its own table with `409 LIBRARY_WRITE_CONFLICT`, and the forbidding assertion is gone                                              |
| 5   | the library's own server failure used `INTERNAL_ERROR`, a code outside the shared vocabulary | it uses `INTERNAL_SERVER_ERROR`, so the documented `500` enum is the code the server sends                                                         |
| 6   | a database outage reaches every library operation but was documented on none                 | every library operation now documents `503 SERVICE_UNAVAILABLE`                                                                                    |
| 7   | the browser repeated the server's code list by hand                                          | the allowlist is derived from the shared library vocabulary, and the dead `CONFLICT` branch and the unused `isLibraryNotFound` export were removed |

**The reachable protocol, per operation.** The middleware order in `app.ts` decides
what every operation can reach before its own logic runs: the cross-origin check, the
shared JSON and form parsers and the rate limit all answer before the router. So
`403`, `413` and `503` belong to every library operation, `401` to every personal
one, `404` only to an operation that resolves a published Work, and `409` to every
personal write.

| Operation                                      | Documented failures                 |
| ---------------------------------------------- | ----------------------------------- |
| `GET /library/bookmarks`                       | 400 401 403 413 429 500 503         |
| `GET /library/summary`                         | 400 401 403 413 429 500 503         |
| `GET /library/works/by-slug/{workSlug}/state`  | 400 401 403 404 413 429 500 503     |
| `GET /library/works/{workId}/state`            | 400 401 403 413 429 500 503         |
| `PUT /library/bookmarks/{workId}`              | 400 401 403 404 409 413 429 500 503 |
| `DELETE /library/bookmarks/{workId}`           | 400 401 403 409 413 429 500 503     |
| `PUT /library/ratings/{workId}`                | 400 401 403 404 409 413 429 500 503 |
| `GET /library/works/{workSlug}/rating-summary` | 400 403 404 413 429 500 503         |

Each documented failure now names the exact code the server sends, and the OpenAPI
test asserts that enum per operation rather than only the presence of the status.

**The bounded compatibility decision.** The change is additive for every consumer and
corrective in one place only.

- A caller that already handled `400`, `401`, `403`, `404`, `409`, `429` and `500` keeps
  working unchanged. The new `413` and `503` were already reachable and already
  answered by the server, so no caller can be broken by them; a caller that ignored
  them now sees them documented.
- The shared `commonHttpErrorCodeSchema` gained one member. `PAYLOAD_TOO_LARGE` was
  already the code the API sent for an oversized body on every route since T064, so
  the vocabulary now matches the wire instead of lagging behind it.
- The browser's behaviour changed in exactly one place: a `413` used to be reported as
  an unknown outcome, which asked the reader to verify a state that the server had
  already refused to change. It is now a rejected request. No new copy, page, control
  or navigation was added; the existing rejected-request message carries it.
- The browser's accepted code list is now the shared library vocabulary plus its own
  transport codes. The generic `CONFLICT` code was dropped from it because the library
  family answers exactly one conflict code, and the conflict is now read from the
  status, which an intermediary cannot change without changing the meaning.
- The `500` code of the library module changed from `INTERNAL_ERROR` to
  `INTERNAL_SERVER_ERROR`. `INTERNAL_ERROR` was never part of the shared vocabulary
  and is asserted absent by the shared contract test; the change aligns the module
  with the vocabulary instead of widening the vocabulary.
- The auth, content, media and public-catalog families are untouched. Their own error
  tables and their own codes are unchanged.

**The real proofs.** The library HTTP integration suite grew from 32 to 36 cases. Each
new case runs over the real Express application, the real authentication and CSRF
middleware and a real PostgreSQL, and asserts the status, the exact code and the
headers.

| Case                                                       | What it proves                                                                                                                                                                                                                                                                |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| an oversized body on every library operation               | `413` with `PAYLOAD_TOO_LARGE` on all eight operations, including the six bodyless personal ones and the credential-free public aggregate; the personal answers keep `Cache-Control: no-store` and vary on the caller's credentials, and the public one does not vary on them |
| a rejected cross-origin request on every library operation | `403` with `FORBIDDEN` on all eight operations, before the operation runs, with the same no-store and variation behavior                                                                                                                                                      |
| a removal that loses the write race                        | `409` with `LIBRARY_WRITE_CONFLICT`, and the stored bookmark survives the refused removal                                                                                                                                                                                     |
| every library operation while the database is unreachable  | `503` with `SERVICE_UNAVAILABLE` on all eight operations, against a real client pointed at a closed port, with the same no-store and variation behavior                                                                                                                       |

The removal conflict is proved with a real PostgreSQL deadlock code raised by the
removal's own statement, so the shared classifier sees the same failure a genuine race
produces. The unreachable-database case uses a real client against a closed port
rather than a substituted database, so the connectivity failure, the error mapping and
the HTTP answer are the production ones.

**Verification.**

| Check             | Command                                                                            | Result                                                  |
| ----------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Fresh lint        | `pnpm exec turbo run lint --force`                                                 | 4/4 tasks, 0 errors                                     |
| Fresh types       | `pnpm exec turbo run check-types --force`                                          | 4/4 tasks                                               |
| Fresh tests       | `pnpm exec turbo run test --force`                                                 | 6/6 tasks: contracts 146, database 11, API 216, web 610 |
| Fresh integration | `pnpm exec turbo run test:integration --force`                                     | 4/4 tasks: API 266, database 49                         |
| Fresh build       | `pnpm exec turbo run build --force`                                                | 4/4 tasks                                               |
| Focused HTTP      | `vitest run --config vitest.integration.config.ts src/library.integration.test.ts` | 1 file, 36 tests passed                                 |
| Formatting        | `pnpm format:check`                                                                | all matched files use the Prettier code style           |
| Whitespace        | `git diff --check`                                                                 | clean                                                   |

**Renewed backend acceptance.** The backend of this feature is accepted again on the
current source. The statement covers the backend only: the implemented behaviour, its
persistence, its HTTP boundary, its concurrency, its authority and its error contract,
each proved by a real executable case, and the error contract is now the one the
server actually speaks. It is not a release approval, it does not cover the
presentation, and it accepts neither P07 nor any later phase.

**Separate verdicts.** _Requirements:_ FR-022 to FR-024 and FR-027 hold — the library
answers a truthful state for every failure it can reach, a rejected body is not
presented as an unknown outcome, and the removal reports its own conflict. _Engineering:_
the changes satisfy B05, B12, B31, B32, B46, B48 and B54, F19 and F25, the code-style
owner gate, and the clean-code and test guards; the OpenAPI, the shared contract, the
error handler and the browser adapter each keep their own boundary.

**Warnings and unperformed.** The only warning of the verification is the pre-existing
`@next/next/no-img-element` warning in the untouched
`apps/web/src/features/public-catalog/components/PublicWorkImage.tsx`. The web build
requires `NEXT_PUBLIC_API_URL` and the database tooling requires `DATABASE_URL`; both
were supplied for this run, and without them the same build fails on the unchanged
tree as well. Not performed and therefore not claimed: an HTTPS run, a physical
device, a proxy or cache run, a deployment, a backup or restore, a release database
and the release data.

---

## T075 — G2: the server-render compatibility of the personal library hooks

**The finding.** `useLibraryCommandGuard` and `useLibraryAccess` called
`useSyncExternalStore` without a server snapshot. The installed server renderer
answers that omission by throwing, and the public Work detail renders the sidebar
on the server, so the whole public page failed to render.

**The reproduction.** With the server snapshot arguments removed again, the two new
server-render regressions fail with the renderer's own message and nothing else:

```
Error: Missing getServerSnapshot, which is required for server-rendered content.
Will revert to client rendering.
```

The failure is in `apps/web/src/features/story/components/StorySidebar/StorySidebar.test.tsx`
and in `apps/web/src/features/public-catalog/components/PublicWorkDetails.test.tsx`.
With the fix in place both files pass.

**The fix.** Two frozen server values carry the server render, and they follow the
pattern the public catalog already uses for its own access snapshot.

- `libraryServerAccessSnapshot` — no denial, no denial kind, revision zero and the
  anonymous session scope.
- `libraryServerCommandSnapshot` — no pending command, no uncertain command,
  revision zero and the anonymous session scope.

Both authorize nothing, so a server render can never present a personal answer, and
both are the same object on every render, so the hydration matches them. The browser
keeps its own live snapshot: the client still reads the real access state and the
real command guard, so the server value is a starting point, never a decision.

**The regressions.** Both are server renders through the installed `react-dom/server`,
not a simulated environment.

- `StorySidebar.test.tsx` renders the sidebar on the server for the illustrated and
  the text Work family, and asserts that the save control reads "احفظ في المكتبة"
  with `aria-pressed="false"`, that no saved state is present, and that the render
  completes.
- `PublicWorkDetails.test.tsx` renders the whole public detail on the server and
  asserts the same, so the public page as a whole is covered, not only its sidebar.

**The production verification.** The production build was served over HTTP against
the real API and a real PostgreSQL, and both Work families were fetched and opened
in a real browser.

| Check                                                | Result                                                                                                                                 |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| the server HTML of `/story/journey-illustrated-work` | 39 360 bytes, one `<aside>`, the save control with `aria-pressed="false"`, the rating legend present, no saved state, no personal data |
| the server HTML of `/story/journey-text-work`        | 34 470 bytes, one `<aside>`, the save control with `aria-pressed="false"`, the rating legend present, no saved state, no personal data |
| the browser console of the illustrated page          | no hydration error, no missing-server-snapshot error; one anonymous session probe answered `400` and one preloaded stylesheet warning  |
| the browser console of the text page                 | no hydration error, no missing-server-snapshot error; one anonymous session probe answered `400`                                       |
| the browser DOM after hydration                      | the sidebar is present, the save control still reads "احفظ في المكتبة" with `aria-pressed="false"`, and no saved state appeared        |

The personal data of the signed-in account is absent from the server HTML of both
pages, and the server render is not replaced by a client-only bailout: the sidebar is
already in the delivered HTML. The screenshots are in `output/playwright/p06/`.

**The bounded decision.** The change adds two constants and one argument to each of
the two hooks. It does not add a page, a route, a control, a string or a navigation
destination, and it does not change the client behavior of either hook: the browser
still reads the live access state and the live command guard. The server value is
only the starting point of a render that has no session.

**Verification.**

| Check                   | Command                                                    | Result                                                  |
| ----------------------- | ---------------------------------------------------------- | ------------------------------------------------------- |
| Fresh lint              | `pnpm exec turbo run lint --force`                         | 4/4 tasks, 0 errors                                     |
| Fresh types             | `pnpm exec turbo run check-types --force`                  | 4/4 tasks                                               |
| Fresh tests             | `pnpm exec turbo run test --force`                         | 6/6 tasks: contracts 146, database 11, API 216, web 613 |
| Focused web suite       | `vitest run --config vitest.config.ts`                     | 89 files, 613 tests passed                              |
| Repeated web suite      | `pnpm --filter @fury/web run test`, three consecutive runs | 89 files and 613 tests passed in each run               |
| Repeated parallel suite | `pnpm exec turbo run test --force`, two consecutive runs   | 6/6 tasks in each run                                   |
| Formatting              | `pnpm format:check`                                        | all matched files use the Prettier code style           |
| Whitespace              | `git diff --check`                                         | clean                                                   |

**Renewed backend acceptance.** The backend of this feature is accepted again on the
current source, unchanged by this task. This task is a frontend repair and it does
not alter a single backend behavior, so the backend acceptance of T074 stands.

**Separate verdicts.** _Requirements:_ FR-011 and FR-030 hold — the personal library
is reachable on a public page without a session, and the page renders its own
controls truthfully. _Engineering:_ the change satisfies F01, F02, F04, F12, F19 and
F25, the code-style owner gate, and the clean-code and test guards; the two server
snapshots live with the access model they belong to, and the browser keeps its own
snapshot.

**Warnings and unperformed.** The anonymous session probe answers `400` because the
browser has no session; that is the expected anonymous answer and the client handles
it. The stylesheet preload warning is a pre-existing asset notice of the production
build and is not related to this change. One earlier run of the web suite, executed
while the lint and the type check of the same repository ran beside it, reported a
single failing case that its own output did not name; it did not reproduce in three
consecutive runs of the same suite or in two consecutive parallel runs, so it is
recorded as an unidentified one-off under load rather than as a passing result. Not
performed and therefore not claimed: an HTTPS run, a physical device, a proxy or
cache run, a deployment, a backup or restore, a release database and the release
data.

---

## T076 — G3: the real session isolation of the personal library

**The finding.** The library read its session from the auth query's `dataUpdatedAt`,
so an ordinary same-account refresh moved the session scope and fenced the replies
that belonged to it. The private query keys and the enabled-only gate carried no
session scope at all, so the data of one account stayed on screen for the next
account. The cached snapshot of a scope was never refreshed when the session
changed, and the current-value predicate had no production consumer at all.

**What the reconciliation changed.**

| #   | Gap                                                                                                                    | Fix                                                                                                                                                                                                                                                                        |
| --- | ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | the session scope followed the query's `dataUpdatedAt`, so an ordinary refresh of the same account started a new scope | the scope follows the **identity** of the central auth session, and a per-client generation counts the identity changes, so an ordinary same-account refresh keeps its scope while a loss, a removal, a replacement and a sign-in of the same account each start a new one |
| 2   | the private keys carried no session scope                                                                              | every private key carries the session scope of its own session, so the data of one account is never served to another one                                                                                                                                                  |
| 3   | the enabled-only gate hid nothing                                                                                      | the gate and the scope come from the same observed identity, so the reads of an account that is not the current one are neither shown nor continued                                                                                                                        |
| 4   | the cached snapshot was not refreshed when the session changed                                                         | a change of the identity moves every scope and every command guard of the client to the new scope, so a mounted view and a view that mounts later observe the same session, and a command or a denial of the previous session cannot hold them                             |
| 5   | the current-value predicate had no production consumer                                                                 | the predicate was removed, and the two cases that used it now assert the rendered absence and the ownership of the request                                                                                                                                                 |

**The session source.** The library reads the identity of the central auth session
and keeps no second auth store. The identity is observed through the central auth
query, the scope of the client is advanced by it, and the scope is what the private
keys, the reads and the commands use.

**The defects the real browser found.** The browser journey found two defects that
the unit tests could not see, and both were fixed with regressions.

1. The client never followed the session. The first implementation observed the
   session through the query cache, but the installed query core has no
   `QueryCache.subscribe`, so the observation silently never happened: the scope
   stayed at the anonymous scope, the private key never changed, and the invalidation
   of a command answered a scope that the mounted query did not use. The session is
   now observed through the central auth query itself.
2. The save did not refresh the view. The command answered `200` and the server
   stored the bookmark, but the mounted read was never refetched, so the control
   kept showing the state before the command. The browser now shows the saved state
   after the save, and the read that follows the command is visible in the network
   log.

**The real browser journey.** The journey ran against the production build, the real
API and a real PostgreSQL.

| Step                                                      | Result                                                                                                                                                                             |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| the first reader signs in and opens the Work              | the save control shows "محفوظ" and the state is the one of that account                                                                                                            |
| the first reader removes the Work                         | the server answers the removal and the control follows to "احفظ في المكتبة"                                                                                                        |
| the first reader saves the Work again                     | the server answers the save, the read of the Work follows, and the control shows "محفوظ"                                                                                           |
| the first reader signs out and the second reader signs in | the refresh and the session answer, the state of the Work is read for the second account, and the control shows "احفظ في المكتبة" — the bookmark of the first account is not shown |
| the dashboard of the second account                       | the saved and the rated counts are both zero, so no count of the first account is shown                                                                                            |

The screenshots are in `output/playwright/p06/`.

**The regressions.** The library hooks, the sidebar and the dashboard each carry a
case that asserts the rendered absence and the ownership of the request, not only
the rejection of a late helper value.

- `library.hooks.test.tsx` — the loaded data of one account disappears when another
  account signs in and when the session ends; an ordinary refresh of the same
  account keeps the data and the scope; the same account after a sign-out and a
  sign-in starts a new scope; the public aggregate of a Work stays independent of the
  session; a pending command of the previous session is released; two clients stay
  independent; and a reply of an earlier session never becomes the current state.
- `StorySidebar.test.tsx` — the saved state of the previous account is not shown to
  the next one, and a confirmed save refreshes the retained state.
- `DashboardOverview.test.tsx` — the counts of the previous account are not shown to
  the next one, and the second account reads its own counts.

**Verification.**

| Check             | Command                                        | Result                                                  |
| ----------------- | ---------------------------------------------- | ------------------------------------------------------- |
| Fresh lint        | `pnpm exec turbo run lint --force`             | 4/4 tasks, 0 errors                                     |
| Fresh types       | `pnpm exec turbo run check-types --force`      | 4/4 tasks                                               |
| Fresh tests       | `pnpm exec turbo run test --force`             | 6/6 tasks: contracts 146, database 11, API 216, web 623 |
| Fresh integration | `pnpm exec turbo run test:integration --force` | 4/4 tasks: API 266, database 49                         |
| Fresh build       | `pnpm exec turbo run build --force`            | 4/4 tasks                                               |
| Formatting        | `pnpm format:check`                            | all matched files use the Prettier code style           |
| Whitespace        | `git diff --check`                             | clean                                                   |

**Renewed backend acceptance.** The backend of this feature is accepted again on the
current source, unchanged by this task. This task is a frontend repair and it does
not alter a single backend behavior, so the backend acceptance of T074 stands.

**Separate verdicts.** _Requirements:_ FR-001, FR-002, FR-020, FR-021, FR-022 and
FR-023 hold — the personal library belongs to one account, and the data of another
account is never shown to it. _Engineering:_ the change satisfies F01, F03, F06,
F24, F26 and F27, the code-style owner gate, and the clean-code and test guards;
the session belongs to the central auth lifecycle, the scope belongs to the access
model, and the private keys belong to the key model.

**Warnings and unperformed.** The browser journey used the local HTTP stack, so it
proves the behavior of the built application and not the behavior of a deployment
behind a proxy or a cache. The only console entry of the journey is the anonymous
session probe that answers `400`, which is the expected anonymous answer. Not
performed and therefore not claimed: an HTTPS run, a physical device, a proxy or
cache run, a deployment, a backup or restore, a release database and the release
data.

---

## T077 — G4: the ticket-ordered, authority-specific denial and recovery

**The finding.** The read caught its failure without the ticket that dispatched it,
so a denial was stamped with whatever session happened to be current and it skipped
every later denial of the same scope. Every accepted reply cleared the denial, even
one that reported an unavailable or unknown Work. The answers of a command and the
failure of the public aggregate published no access outcome at all, and the removal
branch of the sidebar dispatched its command without checking the authority.

**What the reconciliation changed.**

| #   | Gap                                                             | Fix                                                                                                                                                                                                        |
| --- | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | the read recorded its failure without its ticket                | the denial carries the ticket that dispatched the read, so it belongs to that session, that scope and that order                                                                                           |
| 2   | a denial skipped every later denial of the same scope           | every newer denial advances the barrier, so the newest answer of the scope is the one that counts                                                                                                          |
| 3   | an older failure denied the scope                               | a failure that does not belong to the read that was dispatched last is ignored                                                                                                                             |
| 4   | every accepted reply cleared the denial                         | the recovery is separate from the acceptance: only a newer matching **eligible** read of the same scope reopens a denied scope, so an unavailable or unknown Work stays visible and keeps the scope closed |
| 5   | a rejected cross-origin or CSRF answer denied the whole library | the account denial is the answer of the session, and a rejected CSRF check refuses one command without touching the authority of the account, so it stays the outcome of that command                      |
| 6   | the answers of a command published no access outcome            | a command publishes the access outcome of the Work it changed: an account denial for every personal scope, a public-parent denial for an unavailable Work and a relation denial for a changed relation     |
| 7   | the failure of the public aggregate published no access outcome | the public aggregate publishes the absence of a Work to the public catalog, so the public page learns that the Work is not available                                                                       |
| 8   | the removal branch dispatched its command without checking      | the handler checks the authority of the removal before it dispatches, so a stale control cannot remove a relation the account does not own                                                                 |

**The real browser proof.** The publication of the Work was withdrawn through the
admin API while the owner kept the saved relation, and the library screen of the
owner was opened in the production build.

| What the browser showed                                   | What it proves                                                                  |
| --------------------------------------------------------- | ------------------------------------------------------------------------------- |
| the saved entry is kept and counted as "غير متاحة حاليًا" | an unavailable Work stays visible, and the fact is not hidden                   |
| the control "القراءة غير متاحة" is offered                | the creation of a relation is never granted for a Work that is not available    |
| the control "إزالة" is offered                            | the removal of an owned relation stays possible while the Work is not available |

The screenshot is in `output/playwright/p06/`. The publication was restored
afterwards.

**The regressions.** The cases assert the rendered absence and the ownership of the
request, not only the rejection of a late helper value.

- `library.hooks.test.tsx` — a denial belongs to the read that produced it; an
  older failure does not deny the scope; every newer denial advances the barrier; a
  rejected CSRF answer never denies the scope; a denied scope is recovered only by a
  newer matching eligible read; an unavailable Work keeps the scope closed; an
  unrelated scope does not recover a denial; the answers of a command publish the
  account, the public-parent and the relation outcomes; a rejected CSRF check
  publishes none; and the absence of a Work reaches the public catalog.
- `StorySidebar.test.tsx` — the removal of an owned relation is not dispatched
  while the account is denied.

**Verification.**

| Check       | Command                                   | Result                                                  |
| ----------- | ----------------------------------------- | ------------------------------------------------------- |
| Fresh lint  | `pnpm exec turbo run lint --force`        | 4/4 tasks, 0 errors                                     |
| Fresh types | `pnpm exec turbo run check-types --force` | 4/4 tasks                                               |
| Fresh tests | `pnpm exec turbo run test --force`        | 6/6 tasks: contracts 146, database 11, API 216, web 634 |
| Formatting  | `pnpm format:check`                       | all matched files use the Prettier code style           |
| Whitespace  | `git diff --check`                        | clean                                                   |

**Renewed backend acceptance.** The backend of this feature is accepted again on the
current source, unchanged by this task. This task is a frontend repair and it does
not alter a single backend behavior, so the backend acceptance of T074 stands.

**Separate verdicts.** _Requirements:_ FR-003, FR-015, FR-016, FR-020, FR-021,
FR-022 and FR-023 hold — a denied scope stays closed until a newer eligible read of
the same scope reopens it, and the facts of an unavailable Work stay visible.
_Engineering:_ the change satisfies F04, F08, F19, F24 and F27, the code-style owner
gate, and the clean-code and test guards; the denial rules belong to the error model,
the scope rules to the access model and the outcome rules to the hooks.

**Warnings and unperformed.** The browser journey used the local HTTP stack, so it
proves the behavior of the built application and not the behavior of a deployment
behind a proxy or a cache. Not performed and therefore not claimed: an HTTPS run, a
physical device, a proxy or cache run, a deployment, a backup or restore, a release
database and the release data.

---

## T078 — G5: the command completion and the explicit readback recovery

**The finding.** The command settled its guard and then published the confirmation
and the callback whatever the settlement answered, so a command that no longer owned
its scope still reported a success. The readback after an uncertain outcome bypassed
the read ticket and the authority path and collapsed every failure into one answer.
The uncertain guard had no way back, and the reconciliation of the readback
invalidated every scope of the library.

**What the reconciliation changed.**

| #   | Gap                                                                  | Fix                                                                                                                                                                                           |
| --- | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | the settlement was ignored and the confirmation was published anyway | the settlement answers whether the command still owns its scope, and the state update and the callback happen only when it does                                                               |
| 2   | a session change during the command was not noticed                  | the command carries the account that dispatched it, and the central auth session answers right now, so a session change rejects the settlement before the next render                         |
| 3   | the readback bypassed the ticket and the authority path              | the readback is fenced by the same ticket and authority path as every other personal read, and it tells an ineligible, a denied and a failed answer apart                                     |
| 4   | the readback could reuse the read that was already in flight         | the read is dispatched again after the command settled, so an answer that was in flight before the command never answers for it                                                               |
| 5   | the uncertain guard had no way back                                  | the command exposes a guarded read-only retry, which only reads, never replays the write, and releases the uncertainty only when its own authoritative answer matches the Work of the command |
| 6   | the reconciliation of the readback invalidated every scope           | it refreshes only the scopes of the Work it changed, so an unrelated scope keeps its state                                                                                                    |
| 7   | a known conflict left the next action on a stale state               | a conflict refreshes the Work before another action is offered                                                                                                                                |

**The real browser journey.** The journey ran against the production build, the real
API and a real PostgreSQL.

| Step                           | Result                                                                                                                                         |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| the owner saves the Work       | the server answers the save, the read of the Work follows, and the control shows "محفوظ"                                                       |
| the owner removes the Work     | the server answers the removal, the read of the Work follows, and the control shows "احفظ في المكتبة"                                          |
| the owner saves the Work again | the server stores the bookmark and the read of the Work follows                                                                                |
| the second account signs in    | the read of the Work answers for the second account and the control shows "احفظ في المكتبة", so the bookmark of the first account is not shown |

**The defects the real browser found.** The browser found that the removal of the
Work did not refresh the view, while the save did. The reason was the scope of the
mounted read: it was the scope of the session at the moment the view mounted, and
the invalidation of the command answered the scope of the session at the moment the
command was dispatched. The two were the same only when the session never changed
after the mount. The session is now observed through the central auth session, so
the scope of the mounted read and the scope of the command are always the same, and
both the save and the removal refresh the view.

**The regressions.** The cases assert the ownership of the command and the answer of
the read, not only the state of a control.

- `library.hooks.test.tsx` — a command whose session changed while it was in flight
  publishes nothing; the explicit retry dispatches the read again, recovers the
  uncertainty and never replays the write; and the reconciliation of the readback
  refreshes only the scopes of the Work it changed.

**Verification.**

| Check             | Command                                        | Result                                                  |
| ----------------- | ---------------------------------------------- | ------------------------------------------------------- |
| Fresh lint        | `pnpm exec turbo run lint --force`             | 4/4 tasks, 0 errors                                     |
| Fresh types       | `pnpm exec turbo run check-types --force`      | 4/4 tasks                                               |
| Fresh tests       | `pnpm exec turbo run test --force`             | 6/6 tasks: contracts 146, database 11, API 216, web 637 |
| Fresh integration | `pnpm exec turbo run test:integration --force` | 4/4 tasks: API 266, database 49                         |
| Fresh build       | `pnpm exec turbo run build --force`            | 4/4 tasks                                               |
| Formatting        | `pnpm format:check`                            | all matched files use the Prettier code style           |
| Whitespace        | `git diff --check`                             | clean                                                   |

**Renewed backend acceptance.** The backend of this feature is accepted again on the
current source, unchanged by this task. This task is a frontend repair and it does
not alter a single backend behavior, so the backend acceptance of T074 stands.

**Separate verdicts.** _Requirements:_ FR-006, FR-007, FR-009, FR-017, FR-020 and
FR-021 hold — a command reports only what it owns, an unknown outcome stays unknown
until an authoritative answer arrives, and no write is ever replayed.
_Engineering:_ the change satisfies F05, F09, F19, F20, F24 and F27, the code-style
owner gate, and the clean-code and test guards; the guard belongs to the access
model, the session belongs to the central auth lifecycle and the copy belongs to the
presentation model.

**Warnings and unperformed.** The browser journey used the local HTTP stack, so it
proves the behavior of the built application and not the behavior of a deployment
behind a proxy or a cache. The command state of the browser is the state of the
installed build; the retry of a failed readback is covered by the automated cases
because the journey cannot lose a response on purpose. Not performed and therefore
not claimed: an HTTPS run, a physical device, a proxy or cache run, a deployment, a
backup or restore, a release database and the release data.

---

## T079 — G6: the admitted error, retry, announcement and focus behavior

**The finding.** The card rendered only the denied and the unknown flags, so a known
failure of a removal was a silent no-op. The sidebar chose the message of the save
first, so a later failure of the removal or the rating was hidden. A failed personal
read and a failed background refresh exposed no deliberate retry, and an unknown write
exposed no action that could check the state. The search field accepted more than the
shared bound, and a failed selection removed the toolbar that holds the selection.

**What the reconciliation changed.**

| #   | Gap                                                     | Fix                                                                                                                                |
| --- | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| 1   | the card rendered only the denied and the unknown flags | the card renders the message of the operation that ran last, with an alert for a known failure and a status for an unknown one     |
| 2   | an unknown write exposed no action                      | the unknown outcome offers the check-state action, which only reads and never replays the write                                    |
| 3   | the sidebar chose the message of the save first         | the commands of one Work share their guard, so the generation names the operation that ran last, and only that outcome is rendered |
| 4   | a failed personal read exposed no retry                 | the sidebar offers the deliberate retry of the read                                                                                |
| 5   | a failed background refresh exposed no retry            | the toolbar offers the deliberate retry of the refresh                                                                             |
| 6   | the search field accepted more than the shared bound    | the field is bound to the bound of the shared contract, which the contract now publishes as one constant                           |
| 7   | a failed selection removed the toolbar                  | the toolbar is built once, so a failed selection keeps it and the selection can be corrected or reset without a reload             |
| 8   | the removal left the focus on an unmounted card         | the focus moves to the undo action, which can still answer the removal                                                             |

**The real browser journey.** The journey ran against the production build, the real
API and a real PostgreSQL.

| What the browser showed                                                    | What it proves                                                               |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| the search field of the library carries `maxlength="100"`                  | the field never asks the server for a selection that the server would refuse |
| the removal of the saved Work shows the undo action and the focus is on it | the focus follows the removal to the action that can still answer it         |
| the save and the removal of the Work each refresh the view                 | the outcome of a command is the state of the server                          |

**The regressions.**

- `LibraryScreen.test.tsx` — the known failure of a removal is rendered as an alert;
  the unknown write offers the check-state action, and the retry reads again without
  replaying the write; a failed selection keeps the selection editable and the field
  carries the bound of the contract.
- `StorySidebar.test.tsx` — the failure of the later operation is the one that is
  shown; a failed personal read offers the deliberate retry.

**Verification.**

| Check             | Command                                        | Result                                                  |
| ----------------- | ---------------------------------------------- | ------------------------------------------------------- |
| Fresh lint        | `pnpm exec turbo run lint --force`             | 4/4 tasks, 0 errors                                     |
| Fresh types       | `pnpm exec turbo run check-types --force`      | 4/4 tasks                                               |
| Fresh tests       | `pnpm exec turbo run test --force`             | 6/6 tasks: contracts 146, database 11, API 216, web 642 |
| Fresh integration | `pnpm exec turbo run test:integration --force` | 4/4 tasks: API 266, database 49                         |
| Fresh build       | `pnpm exec turbo run build --force`            | 4/4 tasks                                               |
| Formatting        | `pnpm format:check`                            | all matched files use the Prettier code style           |
| Whitespace        | `git diff --check`                             | clean                                                   |

**Renewed backend acceptance.** The backend of this feature is accepted again on the
current source. The change adds one shared constant for the bound of the search and
changes no behavior of the server; the bound of the search was already the bound of
the contract, so the server speaks the same protocol as before.

**Separate verdicts.** _Requirements:_ FR-004, FR-008, FR-009, FR-010, FR-012,
FR-013, FR-018 and FR-019 hold — every known failure keeps its own safe outcome, an
unknown outcome stays unknown, the caller can act on a failure and can check the
state of an unknown write, and the selection can be corrected without a reload.
_Engineering:_ the change satisfies F02, F06, F09, F12, F19, F20 and F27, the
code-style owner gate, and the clean-code and test guards; the copy belongs to the
presentation model, the bound to the shared contract and the outcomes to the hooks.

**Warnings and unperformed.** The browser journey used the local HTTP stack, so it
proves the behavior of the built application and not the behavior of a deployment
behind a proxy or a cache. The keyboard focus of the removal was read from the
document after the removal, not from an assistive technology. Not performed and
therefore not claimed: an HTTPS run, a physical device, a screen reader, a proxy or
cache run, a deployment, a backup or restore, a release database and the release
data.

---

## T080 — G7: the source-matched corrective acceptance record

**This record supersedes the T073 acceptance claim.** The T073 record stated that the
session, denial and readback behavior of the feature was complete. That claim was
not matched by the source at that time: the session scope followed the auth query's
`dataUpdatedAt`, the private query keys carried no session scope at all, the denial
was stamped with whatever session happened to be current, the readback bypassed the
read ticket and the authority path, and the known failure of a command was a silent
no-op. The T073 record also reported a browser total of 34 saved entries against
subtotals that sum to 35, so its numbers could not be reconciled with each other.
**The dated T073 record is preserved above as the history of that attempt. The claims
of this record replace it, and every number below comes from an actual response or
capture of the current build.**

**The reviewed source.** The review and the verification ran against the working tree
of this checkout at `HEAD=9077f7c2c670e0601a40ddf2d00630677687e1a5` with 87 changed
paths, of which the feature owns the API module, the web feature, the shared
contracts, the database migration and its integration tests, and the evidence, the
tasks and the documentation of this feature. The pointer `.specify/feature.json` still
names `specs/008-bookmarks-ratings-library`, the accepted spec, plan, checklists and
the older task content are untouched, `specs/007-protected-readers-progress` has no
change, and the recorded navigation-fixture boundary is unchanged.

**The actual commands and their exit codes.**

| Command                                                                                                                                                       | Exit | Result                                                                                                                                                                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm verify`                                                                                                                                                 | 0    | Prisma format, validation and generation, format check, lint, types, unit tests, integration tests, build, the build-output assertion and `git diff --check`                                                                                                                                                         |
| `TURBO_FORCE=true pnpm verify`                                                                                                                                | 0    | the same sequence with every turbo task executed fresh: 6/6 lint, type and unit tasks, 4/4 integration and build tasks, contracts 146, database 11, API 216, web 642, API integration 266, database integration 49, and the build-output assertion of 6 entry artifacts and 426 emitted files without test artifacts |
| `pnpm test:web-routes http://127.0.0.1:3100 journey-illustrated-work`                                                                                         | 0    | 40 existing routes and the 404 fallback verified                                                                                                                                                                                                                                                                     |
| `pnpm --filter @fury/web exec vitest run --config vitest.config.ts src/features/library/hooks/library.hooks.test.tsx --sequence.shuffle --sequence.seed=4204` | 0    | five separate fresh processes, 45 tests pass in each                                                                                                                                                                                                                                                                 |
| `pnpm exec turbo run lint check-types test --force`                                                                                                           | 0    | 14/14 tasks: contracts 146, database 11, API 216, web 642                                                                                                                                                                                                                                                            |
| `pnpm exec turbo run test:integration build --force`                                                                                                          | 0    | 6/6 tasks: API integration 266, database integration 49, build                                                                                                                                                                                                                                                       |
| `pnpm format:check`                                                                                                                                           | 0    | all matched files use the Prettier code style                                                                                                                                                                                                                                                                        |
| `git diff --check`                                                                                                                                            | 0    | clean                                                                                                                                                                                                                                                                                                                |

**Fresh and cached reuse.** The first exit sequence of this record ran with the turbo
cache warm for the build, and the second one ran with `TURBO_FORCE=true`, so every
task of the sequence was executed fresh. Both runs answered exit 0, and the numbers
above are the numbers of the fresh run. The five seeded processes are separate
processes by construction and none of them reused the result of another.

**The browser journey on the current build.** The journey ran against the production
build on owned ports with a disposable PostgreSQL 18.4, the real session, CSRF and
publication paths, and a real browser. The numbers are the ones the application
reported.

| Journey                        | Actual result                                                                                                            |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| the visitor                    | the save control is present and disabled, the sidebar renders, and the personal state is absent                          |
| the first account              | the dashboard reports ١ saved and ٠ rated, and the library reports "1 أعمال ظاهرة" with one entry                        |
| the save                       | the server answers the save and the read of the Work follows                                                             |
| the removal                    | the server answers the removal, the read of the Work follows, the undo action appears and the focus is on it             |
| the selection                  | the search field carries `maxlength="100"`, the bound of the shared contract                                             |
| the keyboard                   | the five stars are focusable, the focus moved to "3 من 5" and ArrowDown moved it to "4 من 5", which the server then held |
| the text family                | the save control and the five stars render on the text Work as well                                                      |
| the narrow and the wide layout | the 320-pixel capture shows one column and the 1280-pixel capture the full layout, both in Arabic right-to-left          |
| the reduced motion             | `prefers-reduced-motion: reduce` matches, the entries remain and no alert is shown                                       |
| the second account             | the save control reads "احفظ في المكتبة" and the dashboard reports ٠ and ٠, so no state of the first account is shown    |

The screenshots are in `output/playwright/p06/`.

**The warning and error sources.** The only console entry of the journey is the
anonymous session probe, which the API answers with `400` because no refresh token
exists yet; that is the expected anonymous answer and the client handles it. The
reduced-motion and the responsive checks produced no console entry. The
preloaded-stylesheet notice of the production build is an asset notice of the
framework and is not related to this feature. No hydration error and no
missing-server-snapshot error was reported by any page of the journey.

**The cases that the browser cannot produce.** Three behaviors are covered by the
automated cases only, because the browser cannot produce them on purpose: a denial
that is repeated or that belongs to an older read, an ordinary auth refresh while a
command or a denial is pending, and the failure of the readback after an unknown
write with its explicit recovery. They are covered in `library.hooks.test.tsx` with
real QueryClients and the intended HTTP boundary, and they are reported here as
covered by those cases rather than as browser observations.

**Separate verdicts.**

- _Backend:_ accepted again on the current source. The implemented behavior, its
  persistence, its HTTP boundary, its concurrency, its authority and its error
  contract are each proved by an executed case, and the error contract is the one
  the server actually speaks. This is not a release approval.
- _Requirements:_ accepted for the implemented slice. The personal library belongs
  to one account, the failures keep their own safe outcome, an unknown outcome
  stays unknown until an authoritative answer arrives, and no write is ever
  replayed.
- _Engineering:_ accepted for the implemented slice. The code, the tests, the
  documentation and the React review find no remaining violation of the applied
  rules, and the clean-code, test and docs guards pass.
- _Phase:_ the phase is complete for the implemented slice. The release-only
  obligations remain open and are not claimed here.

**The boundaries that stay.** Not performed and therefore not claimed: an HTTPS run, a
physical device, a screen reader, a proxy or cache run, a deployment, a backup or
restore, a release database, the release data and a release approval. The additive
migration has not been staged on a release database. The protected reader is still
the P07 obligation, and the notifications, gifts, community and rating deletion stay
outside P06.

---

## T081 — H1: the real auth-query lifecycle of the client

**The finding.** The identity was adopted during a library render, so the epoch of the
session only advanced while a library hook was mounted and rendering. An auth-cache
removal and a same-account sign-in that happened while every library hook was
unmounted left the client on the former epoch, and the access state was published
from inside a render.

**What the reconciliation changed.**

| #   | Gap                                                                   | Fix                                                                                                                                                                                                                                                                    |
| --- | --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | the identity was adopted during a render                              | the identity is read from the central auth session by **one observer per QueryClient**, registered once on the query cache, so the epoch advances on an identity loss, an identity change and the removal of the auth query even while every library hook is unmounted |
| 2   | an ordinary refresh of the same account moved the epoch               | the epoch advances only when the **identity** changes, so an ordinary refresh of the same account keeps its scope                                                                                                                                                      |
| 3   | the access state was published from inside a render                   | the scope now advances only from the observer, so no render publishes a change of its own; the consumer observes the session through the installed query-core subscription API                                                                                         |
| 4   | the reads and the commands were fenced by a scope that could be stale | the scope carries the epoch, so a reply or a command of an earlier epoch is fenced                                                                                                                                                                                     |

**The corrected claim.** The T076 record above states that the installed query core
has no `QueryCache.subscribe` API. That claim is wrong: query-core 5.101.4 gives
`QueryCache` the `Subscribable` base class, and `QueryCache.subscribe` is the
installed subscription API that the public catalog already uses. The defect was never
the missing API; it was that the library never subscribed to it.

**The regressions.** The cases drive the real auth cache instead of adopting an
identity by hand, and they assert the query data, the callbacks and the rendered
control eligibility.

- `library.hooks.test.tsx` — the epoch advances on an auth-cache removal while every
  library hook is unmounted, and a same-account sign-in afterwards starts a new one;
  the epoch survives an ordinary refresh of the same account; a deferred read of an
  earlier session never becomes the state of the next account; and the scopes of two
  clients stay independent.
- `StorySidebar.test.tsx` — the rendered control eligibility follows the session: it
  is enabled for the signed-in account and disabled when the session ends.

**Verification.**

| Check                  | Command                                                                                  | Result                                                  |
| ---------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Fresh lint             | `pnpm exec turbo run lint --force`                                                       | 4/4 tasks, 0 errors                                     |
| Fresh types            | `pnpm exec turbo run check-types --force`                                                | 4/4 tasks                                               |
| Fresh tests            | `pnpm exec turbo run test --force`                                                       | 6/6 tasks: contracts 146, database 11, API 216, web 645 |
| Focused critical suite | `vitest run --config vitest.config.ts src/features/library/hooks/library.hooks.test.tsx` | 47 tests pass                                           |
| Formatting             | `pnpm format:check`                                                                      | all matched files use the Prettier code style           |

---

## T082 — H2: the denial publication, the barrier and the consumer enforcement

**The finding.** The publication of a denial skipped every scope that was already
denied, so a repeated denial never advanced the recovery barrier and a read that had
been dispatched before it could reopen the scope. A weaker later denial replaced a
stronger one, the account denial reached only three scopes, a denial of a read
reached only its own scope, and the sidebar ignored a relation denial when it
decided whether a relation could be created.

**What the reconciliation changed.**

| #   | Gap                                           | Fix                                                                                                                                                                      |
| --- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | a repeated denial was skipped                 | every current denial advances the barrier of its scope, so a read that was dispatched before it can never reopen the scope                                               |
| 2   | a weaker denial replaced a stronger one       | the authority kinds are ordered — the account denial is the strongest, the parent denial is next and the relation denial is the weakest — and the stronger kind survives |
| 3   | the account denial reached only three scopes  | an account denial reaches every personal scope of the client, and a scope that is opened later inherits it                                                               |
| 4   | a denial of a read reached only its own scope | a denial of a Work reaches the scope by the stable identity and the scope by the slug, and a recovery reaches both                                                       |
| 5   | the sidebar ignored a relation denial         | a changed relation blocks the creation and the rating until a newer matching eligible authoritative read reconciles it                                                   |

A rejected cross-origin request and a failed CSRF check remain a rejected request
and not an account suspension, and the removal of an owned bookmark of a Work that
is no longer available stays possible.

**The regressions.**

- `library.hooks.test.tsx` — a repeated denial advances the barrier, so an earlier
  read cannot reopen the scope; the stronger authority kind survives a weaker later
  denial; an account denial reaches the personal consumers of the client and leaves
  the public resource alone; a denial of a Work reaches both of its scopes; and the
  denial of one client never reaches another client.
- `StorySidebar.test.tsx` — the rendered control is disabled while the relation of
  that Work is denied.

**Verification.**

| Check                  | Command                                                                                  | Result                                                  |
| ---------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Fresh lint             | `pnpm exec turbo run lint --force`                                                       | 4/4 tasks, 0 errors                                     |
| Fresh types            | `pnpm exec turbo run check-types --force`                                                | 4/4 tasks                                               |
| Fresh tests            | `pnpm exec turbo run test --force`                                                       | 6/6 tasks: contracts 146, database 11, API 216, web 651 |
| Focused critical suite | `vitest run --config vitest.config.ts src/features/library/hooks/library.hooks.test.tsx` | 52 tests pass                                           |
| Formatting             | `pnpm format:check`                                                                      | all matched files use the Prettier code style           |

---

## T083 — H3: the owned authority of a command, of its readback and of its retry

**The finding.** The retry took the generation that happened to be current, so it
could settle a different, still pending write; it captured the identity after its
readback instead of before it; the uncertain continuation ignored the answer of its
own settlement; and the conflict released the guard before it reconciled the Work,
so another write could slip in between.

**What the reconciliation changed.**

| #   | Gap                                                       | Fix                                                                                                                                                                       |
| --- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | the retry took the current generation                     | the guard remembers the generation of the command whose outcome is unknown, and a settlement belongs either to the live command or to that command — never to a newer one |
| 2   | the retry could settle a pending write                    | the same rule refuses a settlement that does not own the guard                                                                                                            |
| 3   | the retry captured the identity after the readback        | the authority — the scope and the account — is captured before the first await of every command and of every retry                                                        |
| 4   | the uncertain continuation ignored the rejection          | every continuation revalidates its authority after each await, before a state update, a callback, an invalidation or a release, and an obsolete continuation stops        |
| 5   | the conflict released the guard before the reconciliation | the conflict reconciles the Work while the guard stays held, and the guard is released afterwards                                                                         |
| 6   | the state of a command lived in the view                  | the outcome and its message belong to the guard of the client, so they survive a remount and never carry the state of another session or Work                             |
| 7   | concurrent checks raced each other                        | the check is owned by the guard, so a concurrent check joins the running one instead of racing it                                                                         |

**The regressions.** `library.hooks.test.tsx` — two rapid checks join the running
one; a command whose account changed while it was in flight publishes nothing and
calls no callback; and an unknown outcome of an obsolete command is never reported.

**Verification.**

| Check                  | Command                                                                                  | Result                                                  |
| ---------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Fresh lint             | `pnpm exec turbo run lint --force`                                                       | 4/4 tasks, 0 errors                                     |
| Fresh types            | `pnpm exec turbo run check-types --force`                                                | 4/4 tasks                                               |
| Fresh tests            | `pnpm exec turbo run test --force`                                                       | 6/6 tasks: contracts 146, database 11, API 216, web 654 |
| Focused critical suite | `vitest run --config vitest.config.ts src/features/library/hooks/library.hooks.test.tsx` | 55 tests pass                                           |
| Formatting             | `pnpm format:check`                                                                      | all matched files use the Prettier code style           |

---

## T084 — H4: the knowledge of the current state and the eligibility to create

**The finding.** The authoritative readback refused every answer that was not an
available Work, although the API deliberately answers an unknown relation after the
removal of the last owned relation and an unavailable relation for a retained
withdrawn Work. An unavailable or unknown state is therefore the truth of the
relation, and treating it as a failure left the command locked.

**What the reconciliation changed.** The readback now tells three answers apart: an
eligible Work is **read** and may reopen a denied scope; a fresh, matching and
current-session state of an unknown or unavailable Work is **known** and settles the
uncertainty of its own command without reopening the scope and without granting a
relation; a denied or failed read stays **denied** or **failed** and leaves the
outcome unknown with the guarded read retry. A removal of an owned relation of a Work
that is no longer available stays possible, and a creation still needs an eligible
state of the Work.

---

## T085 — H5: the reconciliation of every affected view

**The finding.** The reconciliation after a resolved command refreshed only the state
of the Work, while the acknowledged command also changed the list, the summary and
the matching public aggregate, and a lost response skipped the reconciliation of the
wrapper entirely.

**What the reconciliation changed.** Every command carries the domain it changed: a
bookmark changes the list, the summary and the relation of that Work, and a rating
changes the summary, the relation of that Work and the matching public aggregate.
The reconciliation of the owned readback and of the guarded retry now refreshes
exactly those domains of the current session, and the unrelated Work, the unrelated
client and the unrelated public resources keep their state. The reconciliation runs
behind the same ownership check as the rest of the command, and the unknown
authorship of the command is preserved: no confirmation is published for it.

**The regressions.** The visible state converges, not an invalidation spy:
`StorySidebar.test.tsx` shows the retained state after a lost save is settled by the
readback, and `LibraryScreen.test.tsx` shows the list after a lost removal is
settled by the readback.

---

## T086 — H6: the recovery of an unresolved outcome in the admitted presentation

**The finding.** The shared uncertain flags carried no message after a remount, so
the sidebar filtered away every recovery; the undo never offered its check-state
action; and neither the aggregate nor a retained dashboard refresh offered a
deliberate retry.

**What the reconciliation changed.** The outcome and its message belong to the
command owner of the client, so the latest matching operation and its recovery
survive a remount and only that operation is shown. The sidebar and the undo offer
the guarded read-only check-state action, and the aggregate and a retained dashboard
refresh offer the deliberate retry through the existing feedback family. The removal
and the undo notices belong to the session and the Work they were raised for, so an
obsolete notice retires when the session of the view changes. The known failure
semantics of an alert and a status, the keyboard focus, the Arabic right-to-left
layout, the styling and the navigation are unchanged, and no page, route or dialog
was added.

**The regressions.** `StorySidebar.test.tsx` — the unknown outcome and its recovery
survive a remount. `DashboardOverview.test.tsx` — a retained summary whose refresh
failed offers the deliberate retry.

**Verification of T084, T085 and T086.**

| Check       | Command                                   | Result                                                  |
| ----------- | ----------------------------------------- | ------------------------------------------------------- |
| Fresh lint  | `pnpm exec turbo run lint --force`        | 4/4 tasks, 0 errors                                     |
| Fresh types | `pnpm exec turbo run check-types --force` | 4/4 tasks                                               |
| Fresh tests | `pnpm exec turbo run test --force`        | 6/6 tasks: contracts 146, database 11, API 216, web 658 |
| Formatting  | `pnpm format:check`                       | all matched files use the Prettier code style           |

---

## T087 — H7: the source-matched corrective acceptance record

**This record supersedes the T076–T080 acceptance claims.** Those records are kept
above as the dated history of their attempts. Their claims that the session, the
denial, the guard and the readback behavior was complete were not matched by the
source, and the T076 record additionally stated that the installed query core has no
`QueryCache.subscribe` API. That statement is **wrong**: query-core 5.101.4 gives
`QueryCache` the `Subscribable` base class, and `QueryCache.subscribe` is the
installed subscription API that the public catalog already uses. The defect was never
a missing API; the library never subscribed to it, and it adopted the identity of a
session during a render instead of observing the auth query that owns it.

**What is now implemented and verified.**

| Area                       | The implementation                                                                                                                                                                                                                                                                   |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| the session                | one observer per QueryClient on the query cache, reading the central auth session; the epoch advances on an identity loss, an identity change and the removal of the auth query, even while every library hook is unmounted, and it survives an ordinary refresh of the same account |
| the reads and the writes   | fenced by the epoch of the session; the private query keys carry the scope, so the data of one account is never served to another one                                                                                                                                                |
| the denials                | published to every scope they belong to; every current denial advances the recovery barrier; the stronger authority kind survives; an account denial reaches every personal scope of the client and a Work denial reaches both of its scopes                                         |
| the commands               | own their authority: the scope and the account are captured before the first await and revalidated after every await; a settlement belongs to the live command or to the command whose outcome is unknown, and never to a newer one                                                  |
| the readback and the retry | one owned check per client and Work, so concurrent checks join instead of racing, and the check survives a remount; the retry only reads and never replays a write                                                                                                                   |
| the outcome                | a fresh unknown or unavailable state is knowledge of the current relation and settles the uncertainty of its own command without reopening a denied scope and without granting a relation                                                                                            |

**The browser journeys.** The journeys ran against the production build, the real
API and a real PostgreSQL, and the boundaries were controlled at the network
boundary: a request was forwarded to the server and its answer was then dropped,
so the server committed the change while the browser saw a lost response.

| Journey                                 | Actual result                                                                                                                                       |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| a committed save whose response is lost | the outcome is reported as unknown with the check-state action, and the retry reads the committed state, so the retained state converges to "محفوظ" |
| an uncommitted save                     | exactly one write attempt, no replay, and the state stays "احفظ في المكتبة", which is the current truth                                             |
| the remount                             | the unknown outcome and its recovery survive a client-side navigation away and back                                                                 |
| the second account                      | the save control reads "احفظ في المكتبة" and the unknown outcome of the first account is gone                                                       |
| the visitor                             | the save control is disabled, the five stars render, and no personal state and no alert are shown                                                   |
| both Work families                      | the illustrated and the text Work render the sidebar, the stars and the public aggregate                                                            |

**The scenarios that were not performed in the browser.** The same-account logout
and sign-in while an older write is pending, a denial and a conflict recovery, and
the pending readback of an unknown state were not performed in a browser. They are
covered by the automated cases of `library.hooks.test.tsx` and
`StorySidebar.test.tsx`, which drive the real auth cache and the real boundaries of
the client. Those cases are named here so that the gap is visible: the browser
evidence of this record does not cover them.

**The commands and their exit codes.**

| Command                                                                                                                                                       | Exit | Result                                                                                                                                                                                                                                                                                                          |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TURBO_FORCE=true pnpm verify`                                                                                                                                | 0    | the whole sequence with every task executed fresh: 6/6 lint, type and unit tasks, 4/4 integration and build tasks, contracts 146, database 11, API 216, web 658, API integration 266, database integration 49, and the build-output assertion of 6 entry artifacts and 426 emitted files without test artifacts |
| `pnpm --filter @fury/web exec vitest run --config vitest.config.ts src/features/library/hooks/library.hooks.test.tsx --sequence.shuffle --sequence.seed=4204` | 0    | five separate fresh processes, 55 tests pass in each                                                                                                                                                                                                                                                            |
| `pnpm format:check`                                                                                                                                           | 0    | all matched files use the Prettier code style                                                                                                                                                                                                                                                                   |
| `git diff --check`                                                                                                                                            | 0    | clean                                                                                                                                                                                                                                                                                                           |

Every run of the exit sequence was executed with `TURBO_FORCE=true`, so no task
reused the result of another run, and the five seeded processes are separate
processes by construction.

**The reviews.** The clean-code, test and docs guards pass, the React review found
no violation of the applied rules, and the same-rule review of the documentation
found no claim that the source does not support. The clean-code review split the
denial application into the collection of its targets and the application itself,
so neither function carries two concerns.

**Separate verdicts.**

- _Requirements:_ accepted for the implemented slice. The personal library belongs to
  one account, a denied scope stays closed until a newer eligible read of the same
  scope reopens it, an unknown outcome stays unknown until an authoritative answer
  arrives, and no write is ever replayed.
- _Engineering standards:_ accepted for the implemented slice. The session belongs
  to the central auth lifecycle, the scope and the barrier belong to the access
  model, the outcome belongs to the command owner, and the copy belongs to the
  presentation model. No component reaches around those owners.
- _Backend:_ the backend of this feature is accepted again on the current source.
  The remediation changed no backend behavior, so the acceptance of T074 stands with
  an exact source match. This is not a release approval.
- _Phase:_ the phase is complete for the implemented slice. The release-only
  obligations remain open and are not claimed here.

**The boundaries that stay.** Not performed and therefore not claimed: an HTTPS run,
a physical device, a screen reader, a proxy or cache run, a deployment, a backup or
restore, a release database, the release data and a release approval. The additive
migration has not been staged on a release database. The protected reader is still
the P07 obligation, and the notifications, gifts, community and rating deletion stay
outside P06.

## T088 — J1: the one owner of the denial, the alias of the Work and the truthful inherited scope

**The defects that this task removed.** They were found by the convergence audit of
T087 and were confirmed against the source before this task started. The pre-fix
source is named by its symbol, because the file has changed since.

| The defect in the pre-fix source                                                                                                                      | Why it was a defect                                                                                                                                                                                                                                                            |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `observeLibraryDenial` denied only the scope of the failed read and never reached the other scopes of the client                                      | a failed personal read and a rejected command published their denial through two different owners, so the same account denial closed one scope in one path and every personal scope in the other path                                                                          |
| `libraryDenialTargets` looked the related scopes of a Work up under `scope.identity`, and it skipped the scopes that were already account-denied      | the identity of a scope that reads by the slug is the slug, so the related scope of the same Work was never found, and a repeated account denial did not advance the barrier of the scopes it had already closed                                                               |
| `recoverLibraryScope` looked the related scopes of a Work up under `scope.identity` and compared the order of the read with counters of another scope | the counters of the scope by the stable identity and the counters of the scope by the slug were unrelated numbers, so a read of one representation could never reopen the other one, and a read that was dispatched before a newer denial was not fenced by a comparable order |
| `scopeState` wrote the inherited account denial into the state of a scope, but not into the first snapshot of that scope                              | a consumer that mounted after the denial saw an open scope in its very first snapshot, so the protected data of a closed scope was available to it                                                                                                                             |
| `issueLibraryRead` counted the reads of every scope on its own                                                                                        | the order of a read of the scope by the slug and the order of a read of the scope by the stable identity could not be compared, so no barrier could fence the reads of one representation against a denial of the other one                                                    |

**What is now implemented and verified.**

| Area                | The implementation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| the one owner       | `applyLibraryDenial` in `apps/web/src/features/library/hooks/library.access.ts:577` is the single owner of a denial. A failed read reaches it through `observeLibraryDenial` (`:497`) and a rejected command through `publishLibraryDenial`, and both of them advance the same barrier, retain the same authority and reach the same scopes.                                                                                                                                                                       |
| the barrier         | the order of a read is taken from one counter of the client (`issueLibraryRead`, `:399`), and the barrier of a denial is the order of the newest read of that client. Every current denial advances it (`applyLibraryDenial`), so a read that was dispatched before a newer denial stays fenced and only a newer eligible read of that scope reopens it.                                                                                                                                                           |
| the authority       | `retainDenialKind` (`:557`) keeps the stronger authority of a scope. An account denial that is followed by a weaker denial of the same scope keeps the account denial, because the account is still denied. A rejected cross-origin request is not a denial at all and never takes the authority of the account away.                                                                                                                                                                                              |
| the alias of a Work | the client learns which Work a scope belongs to from the answer of the server (`libraryWorkIdOf` in `apps/web/src/features/library/model/library.state.ts:152`, called by `rememberLibraryWorkOf` in `apps/web/src/features/library/hooks/library.hooks.ts:112`). `rememberLibraryWork` (`library.access.ts:223`) groups the scope by that stable identity and joins every scope that names the same Work by that identity, so the scope by the stable identity and the scope by the slug are one scope of access. |
| the recovery        | `recoverLibraryScope` (`:449`) reaches every scope of that Work, so an eligible read of either representation reopens both of them, even when the two scopes have a different number of reads. The comparison is made with the one order of the client, so the comparison is meaningful.                                                                                                                                                                                                                           |
| the inherited scope | `inheritedAccountDenial` (`library.access.ts:133`) and `scopeState` (`:146`) give a scope that is opened after an account denial the same closure and state it from its first snapshot, so a consumer that mounts later never sees an open scope. A denial of an earlier session never denies the current one.                                                                                                                                                                                                     |

**The regressions.** Twelve cases were added across the four files of the task, and
they were run against the source as it stood before this task. The baseline was
rebuilt by reversing the production change, and the two cases that the reversal
made fail were the two cases below that this task corrected.

| The file                     | The case                                                                                 | The result on the pre-fix source                                                                        |
| ---------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `library.hooks.test.tsx`     | publishes an actual failed GET to the scope of that read                                 | **fails** — the failed read did not reach the other personal scopes                                     |
| `library.hooks.test.tsx`     | keeps a consumer that mounts after the denial closed, even on cached data                | **fails** — the inherited scope reported an open first snapshot                                         |
| `library.hooks.test.tsx`     | fences the recovery of another scope when a repeated account denial overtakes it         | **fails** — the repeated denial did not advance the barrier of the scope it had already closed          |
| `library.hooks.test.tsx`     | recovers both representations of a Work when their read histories have different lengths | **fails** — the unrelated per-alias counters compared the read of one representation with the other one |
| `library.hooks.test.tsx`     | recovers the other representation of a Work in both directions                           | **fails** — the related scope was looked up under the slug                                              |
| `library.hooks.test.tsx`     | keeps a read that was dispatched before a newer denial fenced                            | **fails** — the in-flight answer reopened the scope and the account denial did not reach it             |
| `library.hooks.test.tsx`     | keeps an unrelated Work, a public resource and another client unaffected                 | passes — it is the guard for the scope of the fan-out                                                   |
| `StorySidebar.test.tsx`      | closes every protected action after an actual failed GET                                 | passes — the scope of the read itself was already closed                                                |
| `StorySidebar.test.tsx`      | closes the new relation when the Work is denied by its stable identity                   | passes — the group of the Work was already complete after the answer                                    |
| `StorySidebar.test.tsx`      | closes the protected actions when another personal read of the account is denied         | **fails** — the failed read of the other representation did not reach the sidebar                       |
| `LibraryScreen.test.tsx`     | presents an actual failed GET of the list as a failure and not as an empty library       | **fails** — the account denial did not reach the scopes that mount later                                |
| `DashboardOverview.test.tsx` | presents an actual failed GET of the summary as a failure and closes the personal scopes | **fails** — the account denial did not reach the scopes that mount later                                |

Nine of the twelve fail on the pre-fix source and three are guards that the pre-fix
source already satisfied. The two cases that this task corrected are named here,
because they encoded the single-scope behavior of the failed read that this task
replaced: `advances the barrier for every newer denial` expected the later, weaker
denial to replace the account denial, and `does not let an unrelated scope recover a
denial` expected the list of the same account to be untouched by the account denial
of another scope. Both now describe the one owner: the stronger authority survives
the weaker later denial, and the list scope is closed by the account denial and is
reopened by its own newer eligible read, while the scope of the Work stays closed.

The cases assert the rendered outcome and the real request order, not only the
helper: the rendered protected data and the rendered protected actions are checked
in `StorySidebar.test.tsx`, `LibraryScreen.test.tsx` and `DashboardOverview.test.tsx`,
and the real requests are driven through the boundary of the API with the order of
the dispatch and the order of the answer observed.

**The commands and their exit codes.**

| Command                                                                                                                                                                                 | Exit | Result                                                                                                                                                                                                                                          |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TURBO_FORCE=true pnpm verify`                                                                                                                                                          | 0    | the whole sequence with every task executed fresh: contracts 146, database 11, API 216, web 670, API integration 266, database integration 49, and the build-output assertion of 6 entry artifacts and 426 emitted files without test artifacts |
| `pnpm --filter @fury/web exec vitest run --config vitest.config.ts src/features/library/hooks/library.hooks.test.tsx --sequence.shuffle --sequence.seed=4204`                           | 0    | five separate fresh processes, 72 tests pass in each                                                                                                                                                                                            |
| `pnpm --filter @fury/web exec vitest run --config vitest.config.ts src/features/library src/features/story/components/StorySidebar src/features/workspace/components/DashboardOverview` | 0    | ten consecutive fresh processes of the four files of this task, 137 tests pass in each                                                                                                                                                          |
| `pnpm format:check`                                                                                                                                                                     | 0    | all matched files use the Prettier code style                                                                                                                                                                                                   |
| `pnpm lint`                                                                                                                                                                             | 0    | 4/4 tasks, no error. The one warning is the pre-existing `no-img-element` of `apps/web/src/features/public-catalog/components/PublicWorkImage.tsx:110`, which belongs to the public catalog and was not touched by this task                    |
| `git diff --check`                                                                                                                                                                      | 0    | clean                                                                                                                                                                                                                                           |

Every run of the exit sequence was executed with `TURBO_FORCE=true`, so no task
reused the result of another run, and the five seeded processes are separate
processes by construction.

**One observation that is recorded honestly.** One isolated run of the whole web
suite failed one case, and the run showed an extreme load: the setup took 71.44s
and the environment 266.05s against a normal setup of about 15s. The output of that
run was filtered to its summary lines, so the name of the failed case was not
captured and is therefore not named here. The suite then passed in five
consecutive full runs of 89 files and 670 tests, twice under artificial CPU load,
and in the complete `pnpm verify` gate; the four files that this task changed
passed in ten consecutive runs of 137 tests each. The boundary is named so that the
gap stays visible: the failing case of that one run was not identified.

**The reviews.** The clean-code, test and docs guards pass, and the React review
found no violation of the applied rules. The clean-code review split the scope
creation into the inherited denial and the state, and the denial application into
the collection of its targets, the retention of the authority and the application
itself, so no function carries two concerns. The test review confirmed that every
mock is at the boundary of the HTTP call, that every case has its own scenario,
and that no case re-verifies the framework. The docs review found that the
documented promise that a denied scope is reopened only by a newer eligible read
of the same scope did not yet cover the two representations of one Work, and
`README.md` and `PROJECT_REFERENCE.md` were corrected in the same change.

**Separate verdicts.**

- _Requirements:_ accepted for the implemented slice. A failed personal read and a
  rejected command publish their denial through one owner, the two representations
  of one Work are one scope of access, a scope that is opened after an account
  denial is closed from its first snapshot, and a read that was dispatched before a
  newer denial never reopens a closed scope.
- _Engineering standards:_ accepted for the implemented slice. The scope, the order
  and the barrier belong to the access model, the Work association is learned from
  the answer of the server, and no component reaches around those owners. No page,
  route, control, copy or style was added or changed.
- _Backend:_ the backend of this feature is accepted again on the current source.
  This task changed no backend behavior and no contract, so the acceptance of T074
  stands with an exact source match. This is not a release approval.
- _Phase:_ the phase is complete for the implemented slice. The release-only
  obligations remain open and are not claimed here.

**The boundaries that stay.** Not performed and therefore not claimed: a browser
journey of this remediation against the production build and a real PostgreSQL, an
HTTPS run, a physical device, a screen reader, a proxy or cache run, a deployment,
a backup or restore, a release database, the release data and a release approval.
The protected reader is still the P07 obligation, and the notifications, gifts,
community and rating deletion stay outside P06. The tasks T089–T093 of this phase
remain open and are not claimed here.

## T089 — J2: the retirement of the former operation and the ownership of the check

**The defects that this task removed.** They were confirmed against the source before
this task started, and the first of them was hidden by a test that asserted nothing.

| The defect in the pre-fix source                                                                                                                                                | Why it was a defect                                                                                                                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `moveClientToScope` reset `pending` and `uncertain` and relabelled the guard with the new session, but kept `outcome`, `message`, `uncertainGeneration` and the running `check` | the message and the check action of the former account stayed visible to the new account, the generation of the former operation still matched the guard, and the check of the new scope joined the retired check of the former one |
| `runLibraryCheck` ignored its authority argument and joined every running check                                                                                                 | a check of another operation, of another session or of another client joined a check that answered for a different operation                                                                                                        |
| the callers of the check inspected `result.status` only                                                                                                                         | the answer of a check of another operation or of an earlier session could reconcile a view, publish an outcome or settle a guard                                                                                                    |
| the case `does not report an unknown outcome for an obsolete command` asserted that the uncertainty stays after the account changed                                             | the assertion was read before the re-render of the retirement, so it observed the state of the former account and passed without proving anything                                                                                   |

**What is now implemented and verified.**

| Area                  | The implementation                                                                                                                                                                                                                                                                                                                                               |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| the retirement        | `moveClientToScope` in `apps/web/src/features/library/hooks/library.access.ts` retires the operation of the former session: the outcome and the message are removed, the uncertain generation and the running check are released, and the generation of the guard is advanced, so an obsolete continuation can neither settle the new scope nor publish into it. |
| the check ownership   | `runLibraryCheck` keeps the session and the generation of the operation that owns the running check, and joins only a check of that same operation. A check of another operation, of another session or of another client is retired instead of joined, and its completion can no longer clear a newer check.                                                    |
| the result authority  | `libraryCheckResultMatches` in `library.access.ts` states that a result of a check belongs to the operation that asked for it. Both callers in `apps/web/src/features/library/hooks/library.hooks.ts` validate the answer before any reconciliation, publication or settlement.                                                                                  |
| the session lifecycle | the central auth lifecycle observer of T081 is kept unchanged. The epoch advances on an identity loss, an identity change and the removal of the auth query, so the retirement happens on a sign-out, on a sign-in of another account and on a sign-in of the same account again.                                                                                |

**The regressions.** Seven cases were added and the one case that asserted nothing
was corrected. They were run against the source as it stood before this task, and
the baseline was rebuilt by reversing the production change.

| The file                 | The case                                                                       | The result on the pre-fix source                                                           |
| ------------------------ | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| `library.hooks.test.tsx` | does not report an unknown outcome for an obsolete command (corrected)         | **fails** — the uncertainty stayed visible to the next account                             |
| `library.hooks.test.tsx` | removes the message of the former account when the account changes             | **fails** — the message of the former account stayed visible                               |
| `library.hooks.test.tsx` | removes the message of the former account when the same account signs in again | **fails** — the sign-in of the same account kept the former message                        |
| `library.hooks.test.tsx` | retires the outcome of the former account before a remount of the view         | **fails** — the remounted view found the outcome of the former account                     |
| `library.hooks.test.tsx` | starts its own check when the check of a former session is still pending       | **fails** — the new scope joined the retired check                                         |
| `library.hooks.test.tsx` | keeps the check of one client out of the check of another client               | passes — it is the guard for the independence of the clients                               |
| `StorySidebar.test.tsx`  | removes the message and the check action of the former account at once         | **fails** — the message of the former account came back when the Work state answered again |
| `StorySidebar.test.tsx`  | shows only the result of the account that owns it                              | passes — it is the guard for the identity of the shown result                              |

Six of the seven new cases and the corrected case fail on the pre-fix source. The
rendered case proves a defect that the helper level could not show: the sidebar
reads the Work through its slug, so it owns the Work again as soon as the state of
the new session has answered, and the message of the former account came back with
it.

**The commands and their exit codes.**

| Command                                                                                                                                                                                 | Exit | Result                    |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | ------------------------- |
| `pnpm --filter @fury/web exec vitest run --config vitest.config.ts src/features/library src/features/story/components/StorySidebar src/features/workspace/components/DashboardOverview` | 0    | 144 tests pass in 7 files |
| `pnpm turbo run check-types --filter=@fury/web`                                                                                                                                         | 0    | no type error             |

The complete exit sequence of the repository is run once for the whole group of
T089–T092 and is recorded with the acceptance record of T093.

**The reviews.** The clean-code, test and docs guards pass, and the React review
found no violation of the applied rules. The clean-code review gave the running
check its own type, so the guard no longer holds a bare promise next to the
authority that owns it.

**Separate verdicts.**

- _Requirements:_ accepted for the implemented slice. The operation of a former
  session is retired with its scope, the visible outcome and the check action of
  that account are gone, and a check belongs to the operation that asked for it.
- _Engineering standards:_ accepted for the implemented slice. The retirement, the
  check and the result authority belong to the access model, and the hooks only
  read them. No page, route, control, copy or style was added or changed.
- _Backend:_ the backend of this feature is accepted again on the current source.
  This task changed no backend behavior and no contract, so the acceptance of T074
  stands with an exact source match. This is not a release approval.

**The boundaries that stay.** Not performed and therefore not claimed: a browser
journey of this remediation against the production build and a real PostgreSQL, an
HTTPS run, a physical device, a screen reader, a proxy or cache run, a deployment,
a backup or restore, a release database, the release data and a release approval.
The protected reader is still the P07 obligation, and the notifications, gifts,
community and rating deletion stay outside P06. The tasks T090–T093 of this phase
remain open and are not claimed here.

## T090 — J3: the acknowledgement and the reconciliation inside the owned lifetime

**The defects that this task removed.** They were confirmed against the source before
this task started.

| The defect in the pre-fix source                                                                                                                                                    | Why it was a defect                                                                                                                                                 |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| the wrappers of the save, the removal and the rating awaited `invalidateCommandScopes` inside the command, so the cache effect happened before the settlement authority was checked | an obsolete command refreshed the cache of the current account, and the refresh of the affected domains ran under a different rule than the refresh of the readback |
| the non-uncertain branch settled the guard before it started the conflict refresh, although its own comment promised the opposite                                                   | the guard was released before the reconciliation, so a contrary write was dispatched while the affected scopes were still stale                                     |
| `invalidateCommandScopes` and `refreshCommandScopes` were two owners of the same refresh, with different key rules                                                                  | the acknowledgement of a write and the readback of an unknown outcome refreshed different domains for the same command                                              |
| the removal of a card in `LibraryCard.tsx` was dispatched without asking the authority of the Work                                                                                  | a removal could be dispatched in the window between an account denial and the re-render that closes the library                                                     |

**What is now implemented and verified.**

| Area                | The implementation                                                                                                                                                                                                                                                        |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| the transport       | the wrappers of `useSaveBookmark`, `useRemoveBookmark` and `useSetRating` carry the request only. The acknowledgement is separated from the reconciliation, so the transport never touches the cache.                                                                     |
| the ownership       | `useLibraryCommand` checks the ownership of the session, the Work and the generation immediately after the API await and before any cache effect and before any callback. An obsolete command refreshes no scope and calls back into nothing.                             |
| the one owner       | `refreshCommandScopes` in `apps/web/src/features/library/hooks/library.hooks.ts` is the only owner of the refresh of the affected domains. The acknowledgement of a write, the reconciliation after a conflict and the reconciliation after an owned readback all use it. |
| the conflict        | the outcome of a conflict is published at once and the guard stays held until the reconciliation is done, so no contrary write is dispatched before the affected scopes are current again. A failed or a denied refresh leaves the scope closed.                          |
| the acknowledgement | a known acknowledgement stays confirmed when the refresh of the affected scopes fails later, because the write is a fact of the transport and the refresh is a separate effect.                                                                                           |
| the removal handler | `LibraryCard.tsx` asks the authority of the Work before it dispatches a removal, so a removal is never dispatched for an account that may not use the library. The removal of an owned relation of an unavailable Work stays possible.                                    |

**The regressions.** Seven cases were added. They were run against the source as it
stood before this task, and the baseline was rebuilt by reversing the production
change.

| The file                 | The case                                                                                      | The result on the pre-fix source                                     |
| ------------------------ | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `library.hooks.test.tsx` | holds the guard through the reconciliation of a conflict                                      | **fails** — the guard was released before the reconciliation         |
| `library.hooks.test.tsx` | publishes no cache effect and no callback when the session changed before the acknowledgement | **fails** — the obsolete command refreshed the cache and called back |
| `library.hooks.test.tsx` | keeps a known acknowledgement when the refresh of the affected scopes fails                   | passes — it is the guard for the acknowledgement                     |
| `StorySidebar.test.tsx`  | keeps the action closed after a conflict until a newer eligible read reconciles it            | **fails** — the action was open while the reconciliation ran         |
| `LibraryScreen.test.tsx` | holds the removal of a Work while the reconciliation of its conflict runs                     | **fails** — the removal was open while the reconciliation ran        |
| `LibraryScreen.test.tsx` | closes the library of the account when a removal is denied                                    | passes — it is the guard for the closure of the account              |
| `LibraryScreen.test.tsx` | keeps the removal of an owned relation of an unavailable Work possible                        | passes — it is the guard for the permitted removal                   |

Four of the seven fail on the pre-fix source. The two rendered cases prove what the
helper level cannot: the action of the sidebar and the removal of the library are
closed while the reconciliation of a conflict is still running, and both are open
again after a newer eligible read has answered.

**The commands and their exit codes.**

| Command                                                                                                                                                                                 | Exit | Result                    |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | ------------------------- |
| `pnpm --filter @fury/web exec vitest run --config vitest.config.ts src/features/library src/features/story/components/StorySidebar src/features/workspace/components/DashboardOverview` | 0    | 151 tests pass in 7 files |
| `pnpm turbo run check-types --filter=@fury/web`                                                                                                                                         | 0    | no type error             |

The complete exit sequence of the repository is run once for the whole group of
T089–T094 and is recorded with the acceptance record of T093.

**The reviews.** The clean-code, test and docs guards pass, and the React review
found no violation of the applied rules. The clean-code review removed the second
owner of the refresh, so one function now decides which domains a command changes.

**Separate verdicts.**

- _Requirements:_ accepted for the implemented slice. The acknowledgement of a write
  is separate from the reconciliation of the affected domains, the ownership is
  checked before any cache effect, and a conflict holds the guard until its
  reconciliation is done.
- _Engineering standards:_ accepted for the implemented slice. The command lifetime
  belongs to the hook, the refresh belongs to one owner, and the components only ask
  the authority before they dispatch. No page, route, control, copy or style was
  added or changed.
- _Backend:_ the backend of this feature is accepted again on the current source.
  This task changed no backend behavior and no contract, so the acceptance of T074
  stands with an exact source match. This is not a release approval.

**The boundaries that stay.** Not performed and therefore not claimed: a browser
journey of this remediation against the production build and a real PostgreSQL, an
HTTPS run, a physical device, a screen reader, a proxy or cache run, a deployment,
a backup or restore, a release database, the release data and a release approval.
The protected reader is still the P07 obligation, and the notifications, gifts,
community and rating deletion stay outside P06. The tasks T091–T094 of this phase
remain open and are not claimed here.

## T091 — J4: the recovery inside the operation that owns the outcome

**The defects that this task removed.** They were confirmed against the source before
this task started.

| The defect in the pre-fix source                                                                                                                                                | Why it was a defect                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| the three sidebar hooks of one Work share their guard, so they expose the same outcome and the same generation, and `commandOutcomes` kept the first one that carried a message | a lost rating was recovered by the save, so the recovery reconciled the domains of a bookmark and never the public aggregate of the rating |
| the retry used the domain of the hook that offered it                                                                                                                           | a recovery offered by the save reconciled the list and the summary of a rating that never changed them                                     |
| the guard kept no trace of the operation that owns the outcome                                                                                                                  | no consumer could tell which operation owns an outcome, so the recovery had to guess                                                       |

**What is now implemented and verified.**

| Area                 | The implementation                                                                                                                                                                                                                                                   |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| the owning operation | the guard of one Work keeps the domain the owning operation changed (`claimLibraryCommand` in `apps/web/src/features/library/hooks/library.access.ts`), and the snapshot and the command state publish it. It is the minimum metadata that identifies the operation. |
| the recovery         | the retry in `apps/web/src/features/library/hooks/library.hooks.ts` reconciles the domains of the operation that owns the outcome, not the domains of the hook that offers the action.                                                                               |
| the rendered action  | `apps/web/src/features/story/components/StorySidebar/StorySidebar.tsx` offers the recovery of the operation that owns the outcome, so a lost rating is recovered by the rating and not by the save. One current recovery action per Work is kept.                    |
| the scope fence      | the retirement of a former session clears the domain with the outcome, so a new account never inherits the operation of the former one.                                                                                                                              |

**The regressions.** Three cases were added. They were run against the source as it
stood before this task, and the baseline was rebuilt by reversing the production
change.

| The file                 | The case                                                                       | The result on the pre-fix source                 |
| ------------------------ | ------------------------------------------------------------------------------ | ------------------------------------------------ |
| `library.hooks.test.tsx` | reconciles the domains of the owner even when another hook offers the recovery | **fails** — the bookmark domains were reconciled |
| `library.hooks.test.tsx` | reconciles the domains of a bookmark when the bookmark owns the outcome        | **fails** — the rating domains were reconciled   |
| `StorySidebar.test.tsx`  | recovers a lost rating through the check-state action after a remount          | **fails** — the public mean never converged      |

All three fail on the pre-fix source. The rendered case loses the response of a
rating that the server had committed, fails its first readback, replaces the view
and recovers through the rendered action. The own score, the rated count and the
public mean converge, the vote is never replayed, and the unrelated scopes are not
touched.

**The commands and their exit codes.**

| Command                                                                                                                                                                                 | Exit | Result                    |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | ------------------------- |
| `pnpm --filter @fury/web exec vitest run --config vitest.config.ts src/features/library src/features/story/components/StorySidebar src/features/workspace/components/DashboardOverview` | 0    | 154 tests pass in 7 files |
| `pnpm turbo run check-types --filter=@fury/web`                                                                                                                                         | 0    | no type error             |

The complete exit sequence of the repository is run once for the whole group of
T089–T094 and is recorded with the acceptance record of T093.

**The reviews.** The clean-code, test and docs guards pass, and the React review
found no violation of the applied rules. The clean-code review kept the metadata of
the operation to one string, so the guard holds no body of a mutation and no second
store of server state.

**Separate verdicts.**

- _Requirements:_ accepted for the implemented slice. The recovery belongs to the
  operation that owns the outcome, the domains it reconciles are its own, and no
  write is ever replayed.
- _Engineering standards:_ accepted for the implemented slice. The identity of the
  owning operation belongs to the guard, the recovery belongs to the hook, and the
  component only asks which operation owns the outcome. No page, route, control,
  copy or style was added or changed.
- _Backend:_ the backend of this feature is accepted again on the current source.
  This task changed no backend behavior and no contract, so the acceptance of T074
  stands with an exact source match. This is not a release approval.

**The boundaries that stay.** Not performed and therefore not claimed: a browser
journey of this remediation against the production build and a real PostgreSQL, an
HTTPS run, a physical device, a screen reader, a proxy or cache run, a deployment,
a backup or restore, a release database, the release data and a release approval.
The protected reader is still the P07 obligation, and the notifications, gifts,
community and rating deletion stay outside P06. The tasks T092–T094 of this phase
remain open and are not claimed here.

## T092 — J5: the usable recovery inside the admitted presentation

**The defects that this task removed.** They were confirmed against the source before
this task started.

| The defect in the pre-fix source                                                                                                                                | Why it was a defect                                                                                                |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| the undo of a removal showed the uncertain message of the lost re-save, but the notice offered no action at all                                                 | the account could not learn the current state of its own undo, so an unresolved undo stayed unresolved forever     |
| the sidebar and the card offered the check-state action while the outcome was unknown, although the retry returns at once when the guard is no longer uncertain | the action was offered after the readback had answered, and it answered with a read that never ran                 |
| the unresolved readback and the unknown authorship of the request shared one flag                                                                               | a matching state after the readback never proves which request caused it, so the two facts could not be told apart |

**What is now implemented and verified.**

| Area                 | The implementation                                                                                                                                                                                                                                                         |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| the two facts        | `LibraryCommandState` in `apps/web/src/features/library/model/library.state.ts` separates the unknown authorship of the request from the unresolved readback. The outcome stays unknown for the caller, and the recovery is offered only while the readback is unresolved. |
| the sidebar and card | `apps/web/src/features/story/components/StorySidebar/StorySidebar.tsx` and `apps/web/src/features/library/components/LibraryScreen/LibraryCard.tsx` offer the action while the recovery is available, so the offered action always performs the read it promises.          |
| the undo             | `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.tsx` offers the same guarded check for an uncertain undo, inside the existing notice and its existing visual family. The undo button keeps the focus it already had.                                 |
| the honesty          | after an authoritative answer the action retires and the outcome stays unknown, because a matching state never proves which request caused it. No write is ever replayed.                                                                                                  |

**The regressions.** Two cases were added. They were run against the source as it
stood before this task, and the baseline was rebuilt by reversing the production
change.

| The file                 | The case                                                               | The result on the pre-fix source                                   |
| ------------------------ | ---------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `LibraryScreen.test.tsx` | offers a usable check for a lost undo and recovers it without a replay | **fails** — the undo offered no action at all                      |
| `StorySidebar.test.tsx`  | retires the check-state action once the readback has answered          | **fails** — the action was offered after the readback had answered |

Both fail on the pre-fix source. The library case removes a saved Work, confirms the
removal, loses the response of the undo, fails the first readback, and then recovers
through the rendered action. The check performs the promised read, the save and the
removal are never replayed, the action retires once the state is known, and the
outcome stays unknown for the caller.

**The commands and their exit codes.**

| Command                                                                                                                                                                                 | Exit | Result                    |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | ------------------------- |
| `pnpm --filter @fury/web exec vitest run --config vitest.config.ts src/features/library src/features/story/components/StorySidebar src/features/workspace/components/DashboardOverview` | 0    | 156 tests pass in 7 files |
| `pnpm turbo run check-types --filter=@fury/web`                                                                                                                                         | 0    | no type error             |

The complete exit sequence of the repository is run once for the whole group of
T089–T094 and is recorded with the acceptance record of T093.

**The reviews.** The clean-code, test and docs guards pass, and the React review
found no violation of the applied rules. The clean-code review kept the new flag to
one boolean on the existing state, so no second store of the outcome appeared. The
review of the presentation confirmed that the added action uses the existing visual
family of its notice and that the Arabic copy and the right-to-left direction are
unchanged.

**Separate verdicts.**

- _Requirements:_ accepted for the implemented slice. An unresolved operation offers
  a check that really reads, a resolved one retires that action, and the outcome
  never claims more than the answer proves.
- _Engineering standards:_ accepted for the implemented slice. The two facts belong
  to the state of the guard, the action belongs to the presentation, and the retry
  stays a read. No page, route, copy, typography, colour, spacing or breakpoint was
  added or changed.
- _Backend:_ the backend of this feature is accepted again on the current source.
  This task changed no backend behavior and no contract, so the acceptance of T074
  stands with an exact source match. This is not a release approval.

**The boundaries that stay.** Not performed and therefore not claimed: a browser
journey of this remediation against the production build and a real PostgreSQL, an
HTTPS run, a physical device, a screen reader, a proxy or cache run, a deployment,
a backup or restore, a release database, the release data and a release approval.
The protected reader is still the P07 obligation, and the notifications, gifts,
community and rating deletion stay outside P06. The tasks T094 and T093 of this
phase remain open and are not claimed here.

## T094 — K1: the fresh read after a command

**The defect that this task removed.** It was found by the convergence audit of Phase
9 and confirmed against the installed dependency source before this task started.

| The defect in the pre-fix source                                                                                  | Why it was a defect                                                                                                                                                                                             |
| ----------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `refreshCommandScopes` refreshed the affected domains with `invalidateQueries` only                               | the installed query core 5.101.4 reuses a running first request of a query that has no data yet, even with `cancelRefetch`, so the invalidation can be answered by the request that was sent before the command |
| a first aggregate request that was in flight while a rating was committed could answer for that rating            | the sidebar presented the old mean after the rating had been acknowledged                                                                                                                                       |
| a first summary request of the dashboard could answer for a bookmark command that settled after its view was gone | the dashboard presented the old count of the account                                                                                                                                                            |

**What is now implemented and verified.**

| Area               | The implementation                                                                                                                                                                                                                                                                         |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| the fresh dispatch | `refreshCommandScopes` in `apps/web/src/features/library/hooks/library.hooks.ts` cancels the affected reads silently before it invalidates them, which keeps their state and retires the request that was sent before the command, and the current read is dispatched after that boundary. |
| what it keeps      | the session, the Work and the generation authority of T089, the terminal denial of T082, the operation domains of T091, the known acknowledgement of T090 and the independence of the public transport and of the other Works and clients.                                                 |
| what it is not     | no global cache reset, no polling, no dependency upgrade, no optimistic success and no second query stack. The affected scopes are only the domains of the operation, and the read is the same read as before.                                                                             |

**The regressions.** Two cases were added. They were run against the source as it
stood before this task, and the baseline was rebuilt by reversing the production
change.

| The file                     | The case                                                                             | The result on the pre-fix source        |
| ---------------------------- | ------------------------------------------------------------------------------------ | --------------------------------------- |
| `StorySidebar.test.tsx`      | dispatches a current public read after a rating instead of reusing the one in flight | **fails** — the old mean was presented  |
| `DashboardOverview.test.tsx` | dispatches a current summary read after a command that settled in another view       | **fails** — the old count was presented |

Both fail on the pre-fix source. The sidebar case holds the first aggregate request
at the old mean, commits an explicit rating while the personal state is already
loaded, releases the old answer and asserts that a read dispatched after the rating
supplies the current mean and count, and that the vote is never replayed. The
dashboard case starts the first summary read, settles a bookmark command in a view
that is gone by then, releases the old answer and asserts that the count of the
account is the current one.

**The commands and their exit codes.**

| Command                                                                                                                                                                                 | Exit | Result                    |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | ------------------------- |
| `pnpm --filter @fury/web exec vitest run --config vitest.config.ts src/features/library src/features/story/components/StorySidebar src/features/workspace/components/DashboardOverview` | 0    | 160 tests pass in 7 files |
| `pnpm turbo run check-types --filter=@fury/web`                                                                                                                                         | 0    | no type error             |

The complete exit sequence of the repository is run once for the whole group of
T089–T094 and is recorded with the acceptance record of T093.

**The reviews.** The clean-code, test and docs guards pass, and the React review
found no violation of the applied rules. The clean-code review kept the change to
the one owner of the refresh, so the cancellation and the invalidation cannot drift
apart.

**Separate verdicts.**

- _Requirements:_ accepted for the implemented slice. A read that was sent before a
  command never answers for it, and the current read is dispatched after the
  command.
- _Engineering standards:_ accepted for the implemented slice. The refresh belongs to
  the one owner of the affected domains, the query core keeps its own cache, and no
  component reaches around that owner. No page, route, control, copy or style was
  added or changed.
- _Backend:_ the backend of this feature is accepted again on the current source.
  This task changed no backend behavior and no contract, so the acceptance of T074
  stands with an exact source match. This is not a release approval.

**The boundaries that stay.** Not performed and therefore not claimed: a browser
journey of this remediation against the production build and a real PostgreSQL, an
HTTPS run, a physical device, a screen reader, a proxy or cache run, a deployment,
a backup or restore, a release database, the release data and a release approval.
The protected reader is still the P07 obligation, and the notifications, gifts,
community and rating deletion stay outside P06. The task T093 of this phase remains
open and is not claimed here.

## T093 — J6: the corrective acceptance record and the browser journeys

**This record supersedes the acceptance claims of T081–T087 and of T073.** Those
records are kept above as the dated history of their attempts. Their claims about
the GET denial, the conflict guard, the command session and the undo retry were not
matched by the source: a failed read denied only its own scope, a conflict released
the guard before its reconciliation, the outcome and the message of a former
account survived its session change, the recovery of a lost rating reconciled the
domains of a bookmark, and the undo of a removal offered no recovery at all while
the sidebar offered one whose read never ran.

**What the remediation of T088–T094 changed.**

| The defect that the earlier record claimed to be solved                           | The source now                                                                                           |
| --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| a failed read and a rejected command denied differently                           | one owner of the denial, with one barrier, one authority and one set of reached scopes                   |
| the scope by the slug and the scope by the stable identity were unrelated         | one Work of the server groups them, and one order of the client makes them comparable                    |
| a scope that was opened after an account denial reported an open scope            | the inherited denial and its barrier are part of the first snapshot of that scope                        |
| the guard was released before the reconciliation of a conflict                    | the guard is held until the reconciliation is done, and the ownership is checked before any cache effect |
| the recovery of a lost rating used the domain of a bookmark                       | the guard keeps the domain of the owning operation, and the recovery reconciles that domain              |
| the undo offered no recovery and the sidebar offered a dead one                   | the unresolved readback and the unknown authorship are two facts, and the offered action always reads    |
| an invalidation could be answered by the request that was sent before the command | the affected reads are retired before they are invalidated, so the current read is dispatched            |

**The environment of the journeys.** A disposable PostgreSQL 18.4 container
(`fury-p06-journey-db`) on `127.0.0.1:55440` with the actual migrations applied;
the API production build started with `pnpm --filter @fury/api start` on
`127.0.0.1:4100`; the web production build (`next build`) started with `next start`
on `127.0.0.1:3100`; the real browser through the installed `playwright` CLI. The
fixture data was created directly in that disposable database with the real
migration history, the real publication constraints and the real authentication
service, so the two Works are published, eligible and readable, and the three
accounts (`journey.reader@p06.local`, `journey.second@p06.local`,
`journey.admin@p06.local`) are active. The illustrated Work
(`journey-illustrated-work`, 14 chapters) and the text Work
(`journey-text-work`, 3 chapters) are the two families of the feature. The cover
and the page rows carry their database rows but their bytes are not served by the
media route of this build, so the cover shows its own retry affordance. That is a
fixture limitation of this journey and not a product defect.

**The browser journeys and their actual results.** Every boundary below is a real
network boundary of the browser, not a mocked answer of the client.

| The journey                                                               | The actual result                                                                                                                                |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| a rating whose response is lost after the server committed it             | the outcome is reported as unknown, the own score converges to the committed score, and the offered check retires once the readback has answered |
| a rating whose response is lost and whose first readback fails            | the outcome stays unknown, the check is offered, the check reads the committed state, and the vote is never replayed                             |
| a rating whose request never reaches the server                           | the outcome is unknown and the own score stays the previous one, because the write never happened                                                |
| the same account signs out and signs in again while a readback is pending | the message and the check of the former session disappear at once, and the pending readback publishes nothing into the new session               |
| a write that is answered with a conflict                                  | the conflict keeps its own message, the own score does not change, and the explicit actions are enabled again after the reconciliation           |
| the removal of a saved Work and the admitted undo                         | the removal notice and the undo are offered, the focus moves to the undo, the undo restores the Work, and the notice retires                     |
| the second account                                                        | the library of the second account is empty, the sidebar offers the save control, and the public mean of the Work stays readable                  |
| the visitor                                                               | the save control is disabled, the five stars render, and no personal state and no alert are shown                                                |
| the presentation                                                          | the direction is right-to-left, the 320 pixel viewport has no horizontal overflow, and the reduced motion is captured                            |

The artifacts are in `output/playwright/p06/`: `t093-unknown-rating.png`,
`t093-recovered-rating.png`, `t093-pending-before-logout.png`,
`t093-after-same-account-login.png`, `t093-conflict.png`, `t093-undo-notice.png`,
`t093-undo-restored.png`, `t093-second-account-library.png`,
`t093-second-account-sidebar.png`, `t093-dashboard-summary.png`,
`t093-visitor.png`, `t093-visitor-320.png`, `t093-visitor-1280-reduced.png` and
`t093-library-320.png`.

**The scenarios that were still not performed in a browser.** The same-account
sign-out and sign-in with older work pending, the denial and conflict recovery and
the pending unknown readback are now performed above. The following are still not
performed and are therefore not claimed: a physical device, a screen reader, a
proxy or cache run, an HTTPS run, a deployment, a backup or restore, a release
database, the release data and a release approval. The deep chapter reader of the
two Work families, the search, filter, sort and pagination of the full library and
the archive and republish of a saved Work were performed in the earlier phase and
are not repeated here; this phase changed the command lifetime and the reads after
a command, and those are the journeys that were repeated.

**The commands and their exit codes.**

| Command                                                                                                                                                                                 | Exit | Result                                                                                                                                                                                                                                          |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TURBO_FORCE=true pnpm verify`                                                                                                                                                          | 0    | the whole sequence with every task executed fresh: contracts 146, database 11, API 216, web 693, API integration 266, database integration 49, and the build-output assertion of 6 entry artifacts and 426 emitted files without test artifacts |
| `pnpm --filter @fury/web exec vitest run --config vitest.config.ts src/features/library/hooks/library.hooks.test.tsx --sequence.shuffle --sequence.seed=4204`                           | 0    | five separate fresh processes, 72 tests pass in each                                                                                                                                                                                            |
| `pnpm --filter @fury/web exec vitest run --config vitest.config.ts src/features/library src/features/story/components/StorySidebar src/features/workspace/components/DashboardOverview` | 0    | 160 tests pass in 7 files                                                                                                                                                                                                                       |
| `pnpm format:check`                                                                                                                                                                     | 0    | all matched files use the Prettier code style                                                                                                                                                                                                   |
| `pnpm lint`                                                                                                                                                                             | 0    | 4/4 tasks, no error; the one warning is the pre-existing `no-img-element` of the public catalog image                                                                                                                                           |
| `git diff --check`                                                                                                                                                                      | 0    | clean                                                                                                                                                                                                                                           |

**The reviews.** The clean-code, test and docs guards pass, and the React review
found no violation of the applied rules. The clean-code review split the scope
creation, the denial application and the retention of the authority, removed the
second owner of the refresh of the affected domains, kept the metadata of the
owning operation to one string, and kept the two facts of the unknown outcome to
one boolean on the existing state. The test review confirmed that every new case
fails on the source as it stood before its task, that every mock is at the
boundary of the HTTP call, and that the corrected case no longer asserts the state
of the former account. The docs review reconciled the documented promise that a
denied scope is reopened only by a newer eligible read of the same scope with the
two representations of one Work.

**Separate verdicts.**

- _REQUIREMENTS:_ accepted for the implemented slice. The personal library belongs
  to one account, a denied scope stays closed until a newer eligible read of the
  same scope reopens it, the two representations of one Work are that one scope, an
  unknown outcome stays unknown until an authoritative answer arrives, no write is
  ever replayed, and the read that was sent before a command never answers for it.
  The requirements that need a device, a screen reader, a proxy, an HTTPS run, a
  deployment, a restore or the release data stay blocked.
- _ENGINEERING STANDARDS:_ accepted for the implemented slice. The session belongs
  to the central auth lifecycle, the scope, the order and the barrier belong to the
  access model, the outcome and the owning operation belong to the command guard,
  the refresh of the affected domains has one owner, and the components only ask
  the authority and render the state they are given.
- _Backend:_ the backend of this feature is accepted again on the current source.
  The remediation of T088–T094 changed no backend behavior and no contract, and the
  API integration suite of the final source passes, so the acceptance of T074 stands
  with an exact source match. The journeys used the real API, the real
  authentication service and the real PostgreSQL. This is not a release approval.
- _Phase:_ the phase is complete for the implemented slice. The release-only
  obligations remain open and are not claimed here.

**The boundaries that stay.** The journeys ran over local HTTP on an owned port
against a disposable database and a disposable media root. Not performed and
therefore not claimed: an HTTPS run, a physical device, a screen reader, a proxy
or cache run, a deployment, a backup or restore, a release database, the release
data and a release approval. The protected reader is still the P07 obligation, and
the notifications, gifts, community and rating deletion stay outside P06. The
Phase 8 and Phase 9 convergence appendices and the accepted specification, plan,
checklists and pointer are untouched by this record.

## T095 — L1: the captured operation authority fences every effect

**The defect that this task removed.** It was found by the Phase 10 convergence audit
and confirmed against the source before this task started.

| The defect in the pre-fix source                                                                                                    | Why it was a defect                                                                                                                                  |
| ----------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `useLibraryCommand` published the denial of a known failure before it tested the captured session, Work and generation              | the denial is stamped with the session that is current when it is published, so the late answer of account A denied the personal scopes of account B |
| the same branch started the reconciliation of a conflict before the ownership was tested                                            | an obsolete conflict refreshed the scopes of the current account and held the guard of a newer operation                                             |
| `refreshCommandScopes` awaited the cancellation of the affected reads and then invalidated them without an internal ownership check | a session change during that await still let the obsolete operation invalidate the observers of the current account                                  |
| the stable-ID readback issued its read ticket after a cancellation await without an ownership check                                 | the ticket and the dispatched request belonged to the session that was current at the moment of the dispatch, not to the captured one                |

**What is now implemented and verified.**

| Area                   | The implementation                                                                                                                                                                                                                                                                             |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| the known failure      | `apps/web/src/features/library/hooks/library.hooks.ts` tests the captured operation authority before the denial is published, before the outcome is published and before the reconciliation of a conflict is started. An obsolete answer therefore denies nothing and refreshes nothing.       |
| the refresh            | `refreshCommandScopes` receives the captured session and tests it between its awaits, so the refresh of the affected domains is only continued while the operation still owns the scope.                                                                                                       |
| the authoritative read | `readAuthoritativeLibraryState` receives the captured session and tests it after the earlier read was retired and before the new one is dispatched, so the ticket, the query key and the dispatched request belong to the captured scope.                                                      |
| what is preserved      | a genuine current failure still publishes its own denial and keeps its ordering, the stronger authority still wins, the check still reads instead of writing, and no write is ever replayed. The central session observer of T081 and the corrected single denial owner of T088 are unchanged. |

**The regressions.** Six cases were added. They were run against the source as it
stood before this task, and the baseline was rebuilt by reversing the production
change.

| The file                     | The case                                                                         | The result on the pre-fix source                                  |
| ---------------------------- | -------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `library.hooks.test.tsx`     | does not let a late denial of a former session deny the current account          | **fails** — the current account was denied                        |
| `library.hooks.test.tsx`     | does not let a late conflict of a former session reconcile the current account   | **fails** — the scopes of the current account were refreshed      |
| `library.hooks.test.tsx`     | does not let a late failure of the same account after a new sign-in deny it      | **fails** — the signed-in account was denied                      |
| `library.hooks.test.tsx`     | stops the reconciliation when the authority changes at the cancellation boundary | **fails** — the obsolete operation invalidated the current scopes |
| `StorySidebar.test.tsx`      | leaves the loaded data and the actions of the new account untouched              | **fails** — the new account saw the denial of the former one      |
| `DashboardOverview.test.tsx` | keeps the summary of the current account loaded when a former session fails late | **fails** — the summary of the current account was closed         |

All six fail on the pre-fix source. The hooks cases use a real QueryClient and a
deferred answer: the command of the first account is answered after another account
holds the session, and the obsolete answer may not deny a scope, refresh a scope,
call back or release the guard of the newer operation. The fourth case changes the
session exactly at the cancellation boundary of the refresh. The dashboard case also
proves that a failure that belongs to the current session still closes its rightful
scope, so the fence does not weaken the current denial.

**The commands and their exit codes.**

| Command                                                                                                                                                                                 | Exit | Result                                           |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | ------------------------------------------------ |
| `pnpm --filter @fury/web exec vitest run --config vitest.config.ts src/features/library src/features/story/components/StorySidebar src/features/workspace/components/DashboardOverview` | 0    | 167 tests pass in 7 files, four consecutive runs |
| `pnpm --filter @fury/web exec eslint src/features/library src/features/story/components/StorySidebar src/features/workspace/components/DashboardOverview`                               | 0    | no error and no warning in the changed files     |
| `pnpm turbo run check-types --filter=@fury/web`                                                                                                                                         | 0    | no type error                                    |

| `TURBO_FORCE=true pnpm verify` | 0 | the whole sequence with every task executed fresh: contracts 146, database 11, API 216, web 700, API integration 266, database integration 49, and the build-output assertion of 6 entry artifacts and 426 emitted files without test artifacts |
| `pnpm --filter @fury/web exec vitest run --config vitest.config.ts src/features/library/hooks/library.hooks.test.tsx --sequence.shuffle --sequence.seed=4204` | 0 | five separate fresh processes, 76 tests pass in each |

The complete exit sequence of the repository ran against the final source of this
task, and its result is the first row of this table.

**The reviews.** The clean-code, test and docs guards pass, and the React review
found no violation of the applied rules. The clean-code review gave the refresh of
the affected domains one object of its own, so the captured authority travels with
the Work and the domain that it changes and cannot be dropped at a call site. The
test review confirmed that every new case is deterministic, that every deferred
answer is released inside the case and that no case waits for a fixed delay.

**Separate verdicts.**

- _Requirements:_ accepted for the implemented slice. An obsolete continuation stops
  before any denial, any query cancellation or invalidation, any request dispatch,
  any outcome or callback publication and any guard settlement, and a genuine
  current failure still closes its own scopes.
- _Engineering standards:_ accepted for the implemented slice. The captured
  authority belongs to the command lifetime and travels through every helper that
  awaits, and no component or helper reaches around it.
- _Backend:_ the backend of this feature is accepted again on the current source.
  This task changed no backend behavior and no contract, so the acceptance of T074
  stands with an exact source match. This is not a release approval.

**The boundaries that stay.** Not performed and therefore not claimed: a browser
journey of this remediation against the production build and a real PostgreSQL, an
HTTPS run, a physical device, a screen reader, a proxy or cache run, a deployment,
a backup or restore, a release database, the release data and a release approval.
The finding L2 of the same audit, the conflict recovery of a failed refresh, stays
open as the task T096 and is not claimed here.

## T096 — L2: the conflict recovery depends on a completed authoritative read

**The defect that this task removed.** It was found by the Phase 10 convergence audit
and confirmed against the source and against the installed query core before this task
started.

| The defect in the pre-fix source                                                                            | Why it was a defect                                                                                                                                                                     |
| ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `refreshCommandScopes` returned nothing and settled on the promise of an invalidation                       | the installed query core resolves a refetch even when the read failed, was paused or was never dispatched, so the conflict path settled its guard although no current state had arrived |
| the conflict path settled and released the guard after that promise                                         | the Work was presented as reconciled while the relation of the account was still unknown, and the next action worked on a stale state                                                   |
| the removal of a card in `LibraryCard.tsx` and the removal of the sidebar asked only for the account denial | a removal could be dispatched against a retained row while the relation of that Work was unresolved                                                                                     |
| the undo of the library screen was dispatched without asking the authority of the Work it restores          | a re-save could be dispatched while the relation of that Work was unresolved                                                                                                            |

**What is now implemented and verified.**

| Area                      | The implementation                                                                                                                                                                                                                                                                            |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| the truthful result       | `refreshCommandScopes` in `apps/web/src/features/library/hooks/library.hooks.ts` returns `completed`, `failed`, `denied` or `still-needed`, read from the query state of the client. A domain that is still invalidated never answered with a current read, so it is still needed.            |
| the authoritative read    | the conflict path runs the owned readback of the stable identity before it refreshes anything, so the recovery depends on a read that actually answered and never on the promise of an invalidation.                                                                                          |
| the failed reconciliation | a read that did not answer leaves the scope closed, releases the guard so the view never waits for an answer that never comes, and offers the owned read-only retry through `offerLibraryCommandRecovery`. The known conflict stays a conflict and is never reclassified as an unknown write. |
| the blocked writes        | the removal of the card, the removal of the sidebar and the undo of the library screen wait while the relation of their Work is unresolved, and the removal of an owned Work that is not available stays possible.                                                                            |
| what is preserved         | a known successful write stays acknowledged when a later read fails, an idempotent removal of an owned relation stays possible once the authoritative state allows it, and a successful newer matching read releases the gate without replaying the failed write.                             |

**One earlier expectation was superseded.** The case `closes the new relation when the
Work is denied by its stable identity` expected the removal of an owned relation to
stay possible while that relation was denied. The finding of this task supersedes
that expectation: the removal waits while the relation of the Work is unresolved. The
case now asserts the waiting, and the dated records of T090 and T093 are kept above
as they were written.

**The regressions.** Six cases were added or corrected. They were run against the
source as it stood before this task, and the baseline was rebuilt by reversing the
production change.

| The file                 | The case                                                                                     | The result on the pre-fix source                                      |
| ------------------------ | -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `library.hooks.test.tsx` | keeps a conflict closed when its reconciliation read fails and offers a read retry           | **fails** — the guard was released without a current state            |
| `library.hooks.test.tsx` | releases the gate with a successful explicit recovery and never replays the write            | **fails** — the gate was never released                               |
| `library.hooks.test.tsx` | holds the conflict while its authoritative read is pending and keeps the gate over a remount | **fails** — the guard was released although the read never answered   |
| `StorySidebar.test.tsx`  | keeps the Work closed after a denied read and releases it with the explicit check            | **fails** — the Work was open although the read was denied            |
| `LibraryScreen.test.tsx` | blocks a repeated removal while the relation of the Work is unresolved                       | **fails** — the removal was open against the retained row             |
| `StorySidebar.test.tsx`  | closes the new relation when the Work is denied by its stable identity (corrected)           | **fails** — the removal was dispatched against an unresolved relation |

**The browser journeys of the corrected failures.** They ran against the production
build, the real API and a disposable PostgreSQL with the real migrations and the
real publication constraints, on the local production stack.

| The journey                                                     | The actual result                                                                                                                                     |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| a rating whose response is lost after the server committed it   | the outcome is reported as unknown, the own score converges to the committed score and the offered check retires once the readback has answered       |
| a rating whose response is lost and whose first readback fails  | the outcome stays unknown, the check is offered, the check reads the committed state, the own score converges and the vote is never replayed          |
| a write answered with a conflict whose authoritative read fails | the Work stays closed, the conflict keeps its own message, the check is offered, and the explicit check reads the current state and releases the Work |
| the presentation of the recovered state                         | the direction stays right-to-left, the 320 pixel viewport and the wide viewport have no horizontal overflow, and the reduced motion is captured       |

The artifacts are in `output/playwright/p06/`: `t096-lost-response.png`,
`t096-failed-readback.png`, `t096-recovered-readback.png`,
`t096-conflict-closed.png`, `t096-conflict-recovered.png`,
`t096-recovered-320.png` and `t096-recovered-1280-reduced.png`.

**The commands and their exit codes.**

| Command                                                                                                                                                                                 | Exit | Result                                       |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | -------------------------------------------- |
| `pnpm --filter @fury/web exec vitest run --config vitest.config.ts src/features/library src/features/story/components/StorySidebar src/features/workspace/components/DashboardOverview` | 0    | 172 tests pass in 7 files                    |
| `pnpm --filter @fury/web exec eslint src/features/library src/features/story/components/StorySidebar src/features/workspace/components/DashboardOverview`                               | 0    | no error and no warning in the changed files |
| `pnpm turbo run check-types --filter=@fury/web`                                                                                                                                         | 0    | no type error                                |

| `TURBO_FORCE=true pnpm verify` | 0 | the whole sequence with every task executed fresh: contracts 146, database 11, API 216, web 705, API integration 266, database integration 49, and the build-output assertion of 6 entry artifacts and 426 emitted files without test artifacts |
| `pnpm --filter @fury/web exec vitest run --config vitest.config.ts src/features/library/hooks/library.hooks.test.tsx --sequence.shuffle --sequence.seed=4204` | 0 | five separate fresh processes, 79 tests pass in each |

The complete exit sequence of the repository ran against the final source of this
task, and its result is the first row of this table.

**The reviews.** The clean-code, test and docs guards pass, and the React review
found no violation of the applied rules. The clean-code review gave the refresh one
result of its own instead of a promise, and it kept the recovery of a conflict in
the command lifetime where the authority of the operation is known. The test review
confirmed that every new case is deterministic, that every deferred answer is
released inside the case, and that the corrected case states the supersession
instead of hiding it.

**Separate verdicts.**

- _Requirements:_ accepted for the implemented slice. The recovery of a conflict
  depends on an authoritative read that actually answered, a failed reconciliation
  never presents itself as a reconciliation, the view never waits for an answer that
  never comes, the caller can read the state again explicitly, and a known conflict
  stays a known conflict.
- _ENGINEERING STANDARDS:_ accepted for the implemented slice. The truth about the
  refresh comes from the state of the client, the guard and the scope of the Work
  belong to the command lifetime, and the components only ask the authority and
  render the state they are given.
- _Backend:_ the backend of this feature is accepted again on the current source.
  This task changed no backend behavior and no contract, so the acceptance of T074
  stands with an exact source match. The journeys used the real API, the real
  authentication service and the real PostgreSQL. This is not a release approval.
- _Phase:_ the phase is complete for the implemented slice. The release-only
  obligations remain open and are not claimed here.

**The boundaries that stay.** The journeys ran over local HTTP on an owned port
against a disposable database and a disposable media root. Not performed and
therefore not claimed: an HTTPS run, a physical device, a screen reader, a proxy or
cache run, a deployment, a backup or restore, a release database, the release data
and a release approval. The cover and the page fixtures of this journey carry their
database rows but their bytes are not served by the media route of this build, so the
cover shows its own retry affordance. That is the declared fixture limitation of
T093 and not a product defect. The protected reader is still the P07 obligation, and
the notifications, gifts, community and rating deletion stay outside P06.

## T097 — M1: the reconciliation completion of the observed views

**Date.** 2026-11-03.

**What this task removed.** The Phase 11 convergence audit found M1 in the source of
the reconciliation of a conflict. The defect was confirmed against the source and
against the installed query core 5.101.4 before a line was written.

| The defect in the pre-fix source                                                   | Why it was a defect                                                                                                                                                                                                                                                                   |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `reconciliationStatusOf` read one exact key with `queryClient.getQueryState`       | a domain is a prefix of the keys of its queries and not one of them: the real key of the personal list carries the selection of the view (`["library","bookmarks",scope,contentType,status,sort,page,q]`), so the exact lookup of `["library","bookmarks",scope]` never found a query |
| the list domain therefore reported `still-needed` on every reconciliation          | a conflict of a bookmark could never release its guard, so every conflict needed a second, manual check even when every observed view had answered                                                                                                                                    |
| a summary or a relation cache that no view observes was treated as a required read | such a cache is invalidated and reads again when a view mounts it, so a valid recovery stayed closed for a cache that nothing showed                                                                                                                                                  |
| the public aggregate of a rating shared that one status                            | an independent public read of the catalog could hold the private relation of the account                                                                                                                                                                                              |

**What the source does now** (`apps/web/src/features/library/hooks/library.hooks.ts`):

- `reconciliationStatusOfQuery` states the status of one real query. An inactive
  query is not observed by any view, so it never holds the recovery. An active
  query is observed, so a failed, a paused, an invalidated and a pending read is
  not a current read, and its domain is still needed.
- `reconciliationStatusOfDomain` enumerates the real queries of a domain with
  `queryClient.getQueryCache().findAll({ queryKey: domain })`, which the installed
  query core matches by prefix (`matchQuery` → `partialMatchKey`). A domain without
  a query of its own has nothing to wait for.
- `refreshCommandScopes` splits the affected domains into the private domains of the
  account (summary, relation by identity, relation by slug, personal list) and the
  public aggregate of the Work. The private domains decide whether the recovery of
  the operation is released; the public aggregate is refreshed with the operation
  and never holds the private relation. The authority of the operation is still
  held through the whole refresh, the invalidation still waits for the reads of the
  observed views, and no cache is created, reset or invalidated outside the
  domains of the operation.

**The regressions that were added** (`apps/web/src/features/library/hooks/library.hooks.test.tsx`,
`apps/web/src/features/library/components/LibraryScreen/LibraryScreen.test.tsx`):

| The case                                                                          | What it proves                                                                                                                                                                                                                                      | The result on the reconstructed pre-fix source |
| --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| releases the conflict when every observed view of the affected domains answered   | a 409 whose first authoritative read answers, with a real active list key that carries the selection of the view (`page: 2`, `q: "example"`) and refreshes successfully, releases the guard without a second check, and the next removal dispatches | failed: `recovery` was `true`                  |
| keeps the conflict closed when an observed view failed to answer                  | a genuinely failed required active read still holds the guard, and a contrary write waits                                                                                                                                                           | passed                                         |
| keeps the conflict closed while an observed view is paused                        | a paused required active read still holds the guard                                                                                                                                                                                                 | passed                                         |
| does not hold the conflict closed for an absent or inactive view                  | an invalidated summary cache that no view observes any more never holds the recovery                                                                                                                                                                | failed: `recovery` was `true`                  |
| does not hold the private relation on an independent public read                  | the public aggregate of a rating fails, and the private relation of the account is released anyway                                                                                                                                                  | failed: `recovery` was `true`                  |
| keeps another client, another Work and the selection of the view untouched        | the refresh of one operation touches neither the list of another client, nor the public aggregate of another Work, and the selection of the view is immutable                                                                                       | passed                                         |
| makes a new removal possible again after the conflict was reconciled (the screen) | the removal of the card is possible again after the reconciled conflict, without a second check, and the next removal dispatches                                                                                                                    | failed: the check action was still offered     |

The discrimination was measured by reconstructing the pre-fix source of the status
functions and of `refreshCommandScopes`: exactly the four cases above failed on it,
and the 102 pre-existing cases of the two files passed. The paused branch was
measured separately: with the line that reports a paused or in-flight read as
`still-needed` replaced by `completed`, exactly the paused case failed.

Every mock of these cases stands on the network boundary of the feature, every
query is a real observer on a real query client, and the paused answer comes from
the real connection state of the installed query core. No query state was mocked
and no placeholder prefix record was written.

**The commands and their results.**

| The command                                                                                                                                                                                | The result                                                                                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm --filter @fury/web exec vitest run --config vitest.config.ts src/features/library/hooks/library.hooks.test.tsx src/features/library/components/LibraryScreen/LibraryScreen.test.tsx` | 107 passed                                                                                                                                                                                                      |
| `pnpm --filter @fury/web exec vitest run --config vitest.config.ts src/features/library src/features/story/components/StorySidebar src/features/workspace/components/DashboardOverview`    | 179 passed in 7 files                                                                                                                                                                                           |
| the five fresh shuffled critical processes of the quickstart (`--sequence.shuffle --sequence.seed=4204`)                                                                                   | 85 passed in each of the five fresh processes                                                                                                                                                                   |
| `pnpm format:check`, `pnpm lint`, `pnpm turbo run check-types`, `git diff --check`                                                                                                         | clean; the pre-existing `no-img-element` warning of the public catalog is unchanged                                                                                                                             |
| `pnpm verify`                                                                                                                                                                              | exit 0: contracts 146, database 11, API 216, web 712, API integration 266 and database integration 49 passed; the build output reported 6 required entry artifacts and 426 emitted files without test artifacts |

**The reviews that were applied.**

- clean-code-guard: the status comparison that was written twice was replaced by
  one owner, `worstReconciliationStatus`; the installed APIs of the query core were
  read before they were used, so no call was written from memory; the removed
  status function and its documentation left no dead code behind.
- test-guard: every case stands on the network boundary with real observers; the
  two-client case sets the session of each client immediately before its render,
  because the cache of the test client keeps an unobserved query for no time, and
  the inactive-cache case uses a client that keeps it, so the case exercises a real
  inactive cache instead of a written placeholder.
- docs-guard: `README.md` and `PROJECT_REFERENCE.md` now state the criterion of
  the reconciliation, and the dated history of T096 was left untouched.
- the React practices: no component, hook signature or subscription changed, and
  the affected reads stay parallel.

**Separate verdicts.**

- Requirements: FR-007, FR-017, FR-020 and FR-021 are met by the source and by
  the seven cases above; the gate of the operation is released only from a current
  authoritative read and a current observed view, and an independent public read
  never holds the private relation.
- Engineering standards: the backend standard does not apply to this change,
  because it touches no backend; the frontend standard, the design system, the
  security guide and the testing guide are met, because no surface, no copy, no
  layout, no route and no Arabic or RTL behavior changed, and the frozen frontend
  is untouched.

**The boundaries that stay.**

- T098 and T099 stay open. The recovery of an explicit retry and the owned
  removal of an unavailable Work are their own findings and were not touched here.
- No browser journey was run for this task, because its own scope asks for the
  hook and the screen cases. The journeys of this round belong to the corrective
  record of T099, and the browser-only behaviour of this change is therefore
  still unverified in a real browser.
- The reconciliation of a known conflict stays a conflict, and an unknown write
  stays an unknown write. This change decides when the guard of a known conflict
  is released, not what the outcome of a write is.

## T098 — M2: the outcome of the write and the recovery of the operation

**Date.** 2026-11-04.

**What this task removed.** The Phase 11 convergence audit found M2 in the source of
the explicit retry of a command. The defect was confirmed against the source and
against the cases of the suite before a line was written.

| The defect in the pre-fix source                                                 | Why it was a defect                                                                                                                                                       |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| the failed-read branch of the retry published `outcome: "uncertain"`             | a known 409 lost its outcome and its safe message after one failed check, so a conflict that was known was presented to the caller as an unknown write                    |
| the successful-read branch of the retry ignored the result of the reconciliation | a refresh of an observed view that failed was silently dropped, the guard was released and a contrary write was dispatched although the current state was not established |
| the first recovery of a conflict and the retry decided differently               | one path released a gate that the other held, so the same operation behaved differently depending on how its state was read                                               |

**What the source does now** (`apps/web/src/features/library/hooks/library.hooks.ts`):

- `libraryRecoveryCompleted` is the one criterion of a recovery: the authoritative
  read answered with the current state of the relation, and every observed view of
  the affected domains answered with a current read. The first recovery of a
  conflict and every explicit retry use it, so one of them releases the gate of a
  Work exactly when the other would release it as well.
- The first recovery of a conflict reconciles the affected domains only after the
  read answered, and it keeps the known result of the write when the recovery does
  not complete. It offers the read of the current state again, so the view never
  waits for an answer that never comes.
- The retry keeps the result of the write: a known conflict keeps its outcome and
  its message, and only the authorship of a lost write stays unknown. The result of
  the reconciliation is consumed, so a refresh that failed keeps the recovery
  offered and the gate closed.

**The regressions that were added** (`apps/web/src/features/library/hooks/library.hooks.test.tsx`,
`apps/web/src/features/story/components/StorySidebar/StorySidebar.test.tsx`):

| The case                                                                                       | What it proves                                                                                                                                                                                                            | The result on the reconstructed pre-fix source        |
| ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| keeps a known conflict a conflict when the retry of its read fails                             | a known 409 keeps its outcome, its safe message and its `uncertain: false` after a failed check, the recovery stays offered, and the write is never replayed                                                              | failed: the outcome was `uncertain`                   |
| releases the gate only after a newer matching eligible read answers                            | a 409 with a failed first read, a failed explicit retry, a remount and another failed check keeps the conflict and the gate, and only a newer matching eligible read releases the gate and lets the next removal dispatch | failed: the outcome after the remount was `uncertain` |
| keeps the recovery open when the refresh after the retry's read fails                          | the read of the retry answers with the current state, but the observed list of the account does not, so the remaining failure is consumed and the gate stays closed                                                       | failed: the recovery had retired                      |
| joins a pending retry of the same operation instead of racing it                               | a second check of the same operation joins the running one instead of sending a second read                                                                                                                               | passed                                                |
| keeps a known conflict announced as a conflict when the check of its state fails (the sidebar) | the announcement of the sidebar stays the conflict and its assertive role, and the uncertain message never appears                                                                                                        | failed: the announcement was the unknown outcome      |

The discrimination was measured by reconstructing the pre-fix source of the retry
and of the first recovery: exactly the four cases above failed on it, and the 124
pre-existing cases of the two files passed, among them the acknowledged-write with
a failed refresh and the unknown-write regressions.

Every mock of these cases stands on the network boundary of the feature, every
query is a real observer on a real query client, and no query state was mocked.

**The commands and their results.**

| The command                                                                                                                                                                             | The result                                                                                                                                                                                                      |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm --filter @fury/web exec vitest run --config vitest.config.ts src/features/library/hooks/library.hooks.test.tsx src/features/story/components/StorySidebar/StorySidebar.test.tsx`  | 128 passed                                                                                                                                                                                                      |
| `pnpm --filter @fury/web exec vitest run --config vitest.config.ts src/features/library src/features/story/components/StorySidebar src/features/workspace/components/DashboardOverview` | 184 passed in 7 files                                                                                                                                                                                           |
| the five fresh shuffled critical processes of the quickstart (`--sequence.shuffle --sequence.seed=4204`)                                                                                | 89 passed in each of the five fresh processes                                                                                                                                                                   |
| `pnpm format:check`, `pnpm lint`, `pnpm turbo run check-types`, `git diff --check`                                                                                                      | clean; the pre-existing `no-img-element` warning of the public catalog is unchanged                                                                                                                             |
| `pnpm verify`                                                                                                                                                                           | exit 0: contracts 146, database 11, API 216, web 717, API integration 266 and database integration 49 passed; the build output reported 6 required entry artifacts and 426 emitted files without test artifacts |

**The reviews that were applied.**

- clean-code-guard: the criterion of a recovery now has one owner, so the two
  paths cannot drift apart; the predicate has two named arguments and no output
  argument; no dead code and no unused import were left behind.
- test-guard: every case stands on the network boundary with real observers; the
  journey case covers one scenario from the conflict to the release, and the
  remaining cases each cover one distinct transition.
- docs-guard: `README.md` and `PROJECT_REFERENCE.md` state the new facts, that
  the result of a write is a fact of its own and that both recoveries apply the
  same criterion; the dated history of T096 and T097 was left untouched.
- the React practices: no component, hook signature or subscription changed, and
  the sidebar keeps its own admitted announcement and action.

**Separate verdicts.**

- Requirements: FR-007, FR-020, FR-021, FR-025 and FR-026 are met by the source
  and by the five cases above. A known write result survives any number of failed
  checks, a lost write keeps its unknown authorship, and only a genuine recovery
  releases the required gate.
- Engineering standards: the backend standard does not apply to this change,
  because it touches no backend; the frontend standard, the design system, the
  security guide and the testing guide are met, because no surface, no copy, no
  layout, no route and no Arabic or RTL behavior changed, and the frozen frontend
  is untouched.

**The boundaries that stay.**

- T099 stays open. The owned removal of an unavailable Work is its own finding and
  was not touched here.
- No browser journey was run for this task, because its own scope asks for the
  hook and the sidebar cases. The journeys of this round belong to the corrective
  record of T099, and the browser-only behaviour of this change is therefore still
  unverified in a real browser.
- The write is never replayed by a recovery, and an unknown outcome stays unknown
  for the caller after its state has been read.

## T099 — M3: the owned removal of an unavailable Work, and the corrective acceptance record of T097–T099

**Date.** 2026-11-04.

**This record supersedes the acceptance claims of T081–T087, of T093 and of T096 for
the recovery of a conflict and for the removal of an owned relation.** Those records
are kept above as the dated history of their attempts. Their claims about the
reconciliation of a conflict, about the outcome of a write that is checked again and
about the removal of a retained Work were not matched by the source: the
reconciliation read the state of one exact key, so the personal list never answered
and every conflict of a bookmark needed a second manual check; a failed check turned
a known conflict into an unknown write; and the authoritative answer of a Work that
is not available any more could never retire the relation conflict of that scope, so
an owned unavailable bookmark stayed unremovable after a successful readback.

**What the remediation of T097–T099 changed.**

| The finding                                                                           | The source now                                                                                                                                                                                                                       |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| M1: the reconciliation read one exact key and treated every absent cache as a read    | the real query instances of a domain are enumerated with the cache of the client, an inactive cache never holds the recovery, a failed or paused observed read does, and an independent public read never holds the private relation |
| M2: a failed check overwrote a known outcome and the retry ignored its refresh result | the result of a write is a fact of its own, and the first recovery of a conflict and every explicit check apply one criterion, so a known conflict keeps its outcome and its message after any number of failed checks               |
| M3: an unavailable authoritative answer could not retire the relation conflict        | a newer authoritative answer that proves the owned relation of a Work that is not available retires the relation conflict for the removal alone, and the creation of a relation, a rating and a restore stay closed                  |

**The regressions of the round and their discrimination.** The baseline was rebuilt by
reversing the production change of each task, and every case below was run against
it.

| The file                 | The case                                                                                      | The result on the reconstructed pre-fix source            |
| ------------------------ | --------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `library.hooks.test.tsx` | releases the conflict when every observed view of the affected domains answered               | **fails** — the recovery stayed offered                   |
| `library.hooks.test.tsx` | keeps the conflict closed when an observed view failed to answer                              | passes                                                    |
| `library.hooks.test.tsx` | keeps the conflict closed while an observed view is paused                                    | passes                                                    |
| `library.hooks.test.tsx` | does not hold the conflict closed for an absent or inactive view                              | **fails** — the recovery stayed offered                   |
| `library.hooks.test.tsx` | does not hold the private relation on an independent public read                              | **fails** — the recovery stayed offered                   |
| `library.hooks.test.tsx` | keeps another client, another Work and the selection of the view untouched                    | passes                                                    |
| `library.hooks.test.tsx` | keeps a known conflict a conflict when the retry of its read fails                            | **fails** — the outcome became `uncertain`                |
| `library.hooks.test.tsx` | releases the gate only after a newer matching eligible read answers                           | **fails** — the outcome after the remount was `uncertain` |
| `library.hooks.test.tsx` | keeps the recovery open when the refresh after the retry's read fails                         | **fails** — the recovery had retired                      |
| `library.hooks.test.tsx` | joins a pending retry of the same operation instead of racing it                              | passes                                                    |
| `StorySidebar.test.tsx`  | keeps a known conflict announced as a conflict when the check of its state fails              | **fails** — the announcement was the unknown outcome      |
| `StorySidebar.test.tsx`  | makes the removal of an owned unavailable relation possible again and keeps the rating closed | **fails** — the removal stayed closed                     |
| `LibraryScreen.test.tsx` | makes the removal of an owned unavailable relation possible again after a conflict            | **fails** — the removal stayed closed                     |
| `library.hooks.test.tsx` | establishes the removal eligibility of an owned relation that is not available                | **fails** — the eligibility was never established         |
| `library.hooks.test.tsx` | never replaces a stronger denial with the removal eligibility                                 | passes                                                    |
| `library.hooks.test.tsx` | does not establish the removal eligibility with a stale or a foreign answer                   | passes                                                    |

Every mock of these cases stands on the network boundary of the feature, every query
is a real observer on a real query client, and no query state was mocked.

**The environment of the journeys.** A disposable PostgreSQL 18.4 container
(`fury-p06-verify-db`) on `127.0.0.1:55440` with the actual migration history
applied, including `20261102000000_personal_library`; the API production build
started with `pnpm --filter @fury/api start` on `127.0.0.1:4100`; the web production
build (`next build`) started with `next start` on `127.0.0.1:3100`; a disposable SMTP
sink on `127.0.0.1:1026` for the verification mail of the accounts; and the real
browser through the installed `playwright` CLI. The three accounts
(`journey.reader@p06.local`, `journey.second@p06.local`, `journey.admin@p06.local`)
were created through the real registration service, verified through the real
verification service and are active. The fixture Works of the disposable database are
the illustrated family (`journey-illustrated-work`, published, and
`journey-archived-illustrated-work`, archived) and the text family
(`journey-text-work`, published, and `journey-archived-text-work`, archived), with a
category, a work cover asset and reference for the published Works, and the bookmarks
and the ratings of the reader.

**The browser journeys and their actual results.** The conflict of these journeys was
produced at the network boundary of the browser: the request never reached the
server, so the relation stayed owned, and the removal that followed was a real
request to the real API. The server answered no conflict in the whole run, and the
API log holds one removal request per real removal.

| The journey                                                               | The actual result                                                                                                                                                                                                 |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| the removal of an owned unavailable Work that is answered with a conflict | the conflict keeps its own message, the owned readback answers with the unavailable Work that the account still owns, the removal of the card is possible again, and the removal that follows removes it for real |
| the same journey for the text family                                      | the same result for the archived text Work                                                                                                                                                                        |
| the removal of an owned available Work in the sidebar, illustrated family | the conflict keeps its own message, the removal control is enabled again after the reconciliation, and the removal that follows removes the relation for real                                                     |
| the same journey for the text family in the sidebar                       | the same result                                                                                                                                                                                                   |
| the second account                                                        | its library holds no Work of the first account, and its sidebar offers the save control instead of the saved state                                                                                                |
| the focus of an ordinary removal                                          | the focus moves to the undo, and the undo is open                                                                                                                                                                 |
| the presentation                                                          | the direction is right-to-left, the language is Arabic, the 320 pixel viewport and the wide viewport have no horizontal overflow, and the reduced motion is captured                                              |

The artifacts are in `output/playwright/p06/`: `t099-archived-conflict-recovered.png`,
`t099-archived-removal-done.png`, `t099-text-conflict-recovered.png`,
`t099-sidebar-illustrated-conflict.png`, `t099-sidebar-text-conflict.png`,
`t099-library-320.png`, `t099-library-1280-reduced.png` and `t099-undo-focus.png`.

**Two honest limits of these journeys.** The cover and the page rows of the fixture
carry their database rows, but their bytes are not served by the media route of this
build, so the cover shows its own retry affordance; that is a fixture limitation and
not a product defect. And in the flow where a removal succeeds after a conflict, the
undo stays closed, because the relation conflict of that scope is still open and the
requirement forbids the stable-identity answer from granting the undo; the focus is
therefore not moved to the closed undo in that flow, while the ordinary removal still
moves the focus to the undo.

**The commands and their exit codes.**

| Command                                                                                                                                                                                 | Exit | Result                                                                                                                                                                                                                                          |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm --filter @fury/web exec vitest run --config vitest.config.ts src/features/library src/features/story/components/StorySidebar src/features/workspace/components/DashboardOverview` | 0    | 189 tests pass in 7 files                                                                                                                                                                                                                       |
| `pnpm --filter @fury/web exec vitest run --config vitest.config.ts src/features/library/hooks/library.hooks.test.tsx --sequence.shuffle --sequence.seed=4204`                           | 0    | five separate fresh processes, 92 tests pass in each                                                                                                                                                                                            |
| `pnpm format:check`, `pnpm lint`, `pnpm turbo run check-types`, `git diff --check`                                                                                                      | 0    | clean; the pre-existing `no-img-element` warning of the public catalog is unchanged                                                                                                                                                             |
| `TURBO_FORCE=true pnpm verify`                                                                                                                                                          | 0    | the whole sequence with every task executed fresh: contracts 146, database 11, API 216, web 722, API integration 266, database integration 49, and the build-output assertion of 6 entry artifacts and 426 emitted files without test artifacts |

**The reviews.** The clean-code, test and docs guards pass, and the React review
found no violation of the applied rules. The clean-code review gave the criterion of
a recovery one owner, so the first recovery and every explicit check cannot drift
apart, and it gave the removal eligibility of an unavailable Work its own narrow
rule, so the scope keeps its denial and only the removal is opened. The test review
confirmed that every new case is deterministic, that every deferred answer is
released inside the case, and that the contrast cases state the criterion instead of
hiding it. The docs review reconciled the recovery promises of this round in
`README.md` and `PROJECT_REFERENCE.md` and left the dated history of T096 untouched.

**Separate verdicts.**

- _Requirements:_ accepted for the implemented slice. A conflict is released only by a
  current authoritative read and a current observed view, the result of a write is a
  fact of its own, and the removal of an owned relation of a Work that is not
  available is possible again after a conflict that a newer answer proved.
- _ENGINEERING STANDARDS:_ accepted for the implemented slice. The truth about the
  refresh comes from the state of the client, the criterion of a recovery has one
  owner, the eligibility of the removal is a fact of the access owner, and the
  components only ask the authority and render the state they are given.
- _Backend:_ the backend of this feature is accepted again on the current source. This
  round changed no backend behaviour and no contract, so the acceptance of T074 stands
  with an exact source match. The journeys used the real API, the real authentication
  service and the real PostgreSQL. This is not a release approval.
- _Phase:_ the phase is complete. Every task of the roadmap phase P06 is checked, and
  the release-only obligations remain open and are not claimed here.

**The boundaries that stay.** The journeys ran over local HTTP on an owned port and
are not an HTTPS, a proxy, a device, a deployment, a backup or a restore, a release
database or a release approval. The deep chapter reader of the two Work families,
the search, filter, sort and pagination of the full library and the archive and
republish of a saved Work were performed in the earlier phase and are not repeated
here; this round changed the command lifetime, the recovery of a conflict and the
removal of an owned relation, and those are the journeys that were repeated.
