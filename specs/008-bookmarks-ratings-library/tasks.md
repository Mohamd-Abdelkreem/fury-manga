# Tasks: Bookmarks, Ratings, Library, and Dashboard Basics

**Roadmap Phase**: P06 — Bookmarks, Ratings, Library, and Dashboard Basics
**Feature Directory**: `specs/008-bookmarks-ratings-library`
**Created**: 2026-11-02
**Input**: [Clarified spec](spec.md), [plan](plan.md), [model](data-model.md), [contract](contracts/library-http.md), [research](research.md), [quickstart](quickstart.md).
**Implementation Scope**: None authorized by TASKS. A later IMPLEMENT request must select exact IDs/a dependency-safe batch under the [operating contract](../../docs/workflow/speckit-prompts.txt). All 60 tasks below are unexecuted and unchecked.

## Prerequisites, gates and ownership

The populated constitution, complete roadmap and all nine engineering guides were read during this P06 session; their intake hashes are unchanged. Preserve the current feature pointer, existing dirty/untracked artifacts, accepted IDs/decisions and all earlier features. These numbered internal groups are not new roadmap phases.

- **Requirements preflight is not a code task**: [requirements.md](checklists/requirements.md) has 16 checked SPECIFY-quality items; [readiness.md](checklists/readiness.md) has 40 unchecked, unreviewed custom items. This generation approves neither. The later IMPLEMENT launcher must review every scanned checklist against written evidence before implementation starts. Existing supported approvals are reused; no code task edits approval markers. Missing required written-quality/predecessor evidence blocks the selected dependent work.
- **Predecessors**: Reuse the current dated P00–P05 technical closeout at its documented development/release boundary. No earlier isolated-development exception becomes a P06 implementation, presentation or deployment waiver.
- **Backend gate**: T001–T032 implement/review/test the entire required backend group. No dependent web API, hook or component work T034–T055 starts before T032 passes. Partial services, mocked transactions, route statuses or fixture screenshots cannot pass it.
- **Presentation gate**: T033 only records separately existing owner decisions/constitutional authority for OD-001–OD-003; it cannot create that authority. If unresolved, T033–T055 and whole-feature acceptance remain BLOCKED. No ordinary task creates a new screen/dialog/destination/control, changes static copy/style or silently removes a requirement. A decision requiring changes beyond the present spec/plan needs a separately authorized artifact amendment before dependent implementation.
- **Frozen baseline**: Existing public/workspace/auth/admin/reader routes, composition, controls, static copy, Arabic/RTL, typography, colors, spacing, sizes, breakpoints, imagery treatment, motion and interaction presentation remain frozen except separately recorded explicit authority. P05/media-foundation exceptions retain their exact existing scopes; they grant P06 no blanket presentation exception.
- **Exclusions**: No reader replacement/progress/resume/opens, community, notifications, gifts/appearance, support/admin-user/ad/launch feature, rating deletion, operation-history subsystem, toolkit installation, speculative optimization or repeated foundational setup.
- **Task completion rule**: Each production/test task includes its focused meaningful tests and applicable `clean-code-guard`/`test-guard`/`vercel-react-best-practices` review before completion. Use `docs-guard` after technical docs and `playwright` for actual browser claims. Later group review tasks add cross-file coverage; they do not postpone these local guards. Passing tests do not waive file ownership, B33 or other mandatory rules.
- **Review baseline**: Apply [code style](../../docs/engineering/code-style.md) and [review procedure](../../docs/engineering/code-review.md) with the plan's applicable B/F map. Services/controllers contain only imports plus the exported class; class-private helpers follow public methods under `// Helper methods`. Keep reusable errors/types/rules/queries/mappers and web api/hooks/model/component responsibilities in their named owners. Record concrete file/rule findings and fixes or a clean pass, separate REQUIREMENTS/ENGINEERING STANDARDS verdicts, and actual focused type/lint/format/behavior outcomes.
- **Evidence owner**: `specs/008-bookmarks-ratings-library/evidence.md` is proposed IMPLEMENT output, not created now. Each task records its scoped outcome/commands there without claiming later gates. All source/test/migration paths below marked by creation verbs are proposed work, not existing implementation claims.

## Format and verification conventions

Every task uses `- [ ] T### [P?] [US?] description with target paths`. Dependencies are explicit; a review/check task cannot be marked complete on future evidence. `[P]` permits only independent file ownership after all listed prerequisites, never agent delegation. Shared schema/service/query/controller/component writers remain sequential. No empty layers, tests mirroring method names, ignored checks, broad resets or forced-success fallback.

Use the actual manifest-backed verification families below during later authorized implementation, scoped to touched files/packages. They are not executed by TASKS.

| Code | Actual commands/services and evidence                                                                                                                                                                                                                                                                                                                                                                                                     |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C    | `pnpm --filter @fury/contracts exec vitest run --config vitest.config.ts src/library/library.schema.test.ts`; package `check-types`/`lint`; targeted Prettier. Strict inputs, output absence, variants and envelope agreement.                                                                                                                                                                                                            |
| D    | `pnpm --filter @fury/database exec vitest run --config vitest.integration.config.ts tests/integration/library-domain.integration.test.ts tests/integration/library-upgrade.integration.test.ts`; package unit tests, `db:validate`/`db:generate` and appropriate schema-format check. Real isolated migrated PostgreSQL 18.4/Testcontainers; no live reset/push.                                                                          |
| A    | `pnpm --filter @fury/api exec vitest run --config vitest.integration.config.ts` with exact task-owned file filters; API unit tests plus `check-types`/`lint` and appropriate build. Real PostgreSQL and actual Express/auth/CSRF for HTTP claims; external email only may be faked.                                                                                                                                                       |
| W    | `pnpm --filter @fury/web exec vitest run --config vitest.config.ts` with exact owned test paths; web `check-types`/`lint`, targeted format and actual production build for browser claims. Real component/hooks/QueryClient; mock only the intended external request boundary, never the hook under test.                                                                                                                                 |
| B    | Production API/web using existing `build`/`start` scripts on owned ports, real persisted isolated data and actual browser/network evidence. Route smoke `pnpm test:web-routes` proves statuses only. Record RTL/320px/wide/keyboard/focus/reduced motion and approved functional differences versus styling drift.                                                                                                                        |
| X    | Sequential fresh `pnpm exec turbo run lint --force`, `pnpm exec turbo run check-types --force`, `pnpm exec turbo run test --force`, `pnpm exec turbo run test:integration --force`, `pnpm exec turbo run build --force`, then root `pnpm verify`, configured route smoke and browser journeys, as detailed in quickstart. Identify later cached reuse honestly; root verify writes schema/generated/build artifacts and is not read-only. |

Every meaningful behavior has automated file work below. Test a bug through a reproduced failure before fixing it. Assert final persisted state, actual competing requests/rollback and forbidden-field absence where claimed; a mocked transaction or successful status is insufficient. Changed critical web async suites run seed 4204 with `--sequence.shuffle --sequence.seed=4204` in five separate processes. Clean owned servers/clients/containers/media/timers/listeners/promises on success and failure, preserving unrelated services/data. Required unavailable infrastructure leaves its gate incomplete.

## Phase 1: Selected-phase baseline and shared backend foundations

**Goal**: Establish only P06's admission/evidence, contracts, additive personal schema and shared owners. Do not bootstrap a new app, re-ratify policy or repeat accepted setup. The requirement-review preflight precedes these tasks; T001 does not approve checklists.

- [x] T001 Record P06/spec/pointer, exact selected IDs, Git/dirty-file preservation, existing checklist review status, dated predecessor evidence, isolated-data/services and unresolved OD gates in `specs/008-bookmarks-ratings-library/evidence.md`; preserve all checklist markers and do not claim runtime acceptance. (Depends: none; FR-025–FR-027; docs-only verification.)
- [x] T002 Implement the eight-operation strict wire schemas/inferred exports in `packages/contracts/src/library/library.schema.ts` and `packages/contracts/src/index.ts`, with meaningful accepted/rejected score/body/query/UUID/slug/envelope/available-unavailable-unknown projection tests in `packages/contracts/src/library/library.schema.test.ts`; reuse existing identity/no-query/enum/envelope owners. (Depends: T001; FR-001–FR-003, FR-008–FR-010, FR-012, FR-015, FR-022–FR-023; C.)
- [x] T003 Add exactly Bookmark/WorkRating, restrictive relations, named composite/check/index constraints and forward SQL in `packages/database/prisma/schema.prisma` and `packages/database/prisma/migrations/20261102000000_personal_library/migration.sql`; update `packages/database/tests/schema-contract.test.ts` and create `packages/database/tests/integration/library-domain.integration.test.ts` for direct uniqueness/FK/score/preservation cases. Generate normally; never hand-edit generated client/history or backfill fixtures. (Depends: T002; FR-004–FR-005, FR-008–FR-011, FR-024; D.)
- [x] T004 Create meaningful populated pre-P06 upgrade/repeated-deploy/recovery tests in `packages/database/tests/integration/library-upgrade.integration.test.ts`, and adjust only affected isolated cleanup/assertions in `packages/database/tests/integration/migration.integration.test.ts`; preserve old identities/values/media links/migration checksums and require empty new personal tables. (Depends: T003; FR-024, FR-027; D.)
- [x] T005 [P] Update explicit isolated parent-table teardown for the two new children in `apps/api/src/content.integration.test.ts`, `apps/api/src/app.integration.test.ts` and `apps/api/src/media.integration.test.ts`; retain behavioral assertions and run those actual HTTP suites against disposable migrated databases without broad CASCADE or developer-data reset. (Depends: T004; FR-024, FR-027; A.)
- [x] T006 [P] Inspect and update affected isolated User/Work cleanup only in `apps/api/src/modules/content/content-management.integration.test.ts`, `apps/api/src/modules/content/category-management.integration.test.ts`, `apps/api/src/modules/content/work-management.integration.test.ts`, `apps/api/src/modules/content/publication-management.integration.test.ts`, `apps/api/src/modules/content/public-content.integration.test.ts`, `apps/api/src/modules/media/media.service.integration.test.ts`, `apps/api/src/modules/media/media.reconcile.integration.test.ts` and `apps/api/src/modules/auth/auth.service.integration.test.ts`; retain fixture ownership/assertions and verify affected suites. (Depends: T004; FR-024, FR-027; A.)
- [x] T007 Expose existing `PUBLIC_READY_WORK_SQL`/`PUBLIC_READY_CHAPTER_SQL` through `apps/api/src/modules/content/content.queries.ts` and `apps/api/src/modules/content/index.ts` without changing predicate meaning; extend `apps/api/src/modules/content/public-content.integration.test.ts` for unchanged Work/Chapter visibility and existing P05 projections. (Depends: T005, T006; FR-003, FR-014–FR-016, FR-023; A.)
- [x] T008 Create feature-owned types, deterministic family/status/order rules and exact safe conflict/error classification in `apps/api/src/modules/library/library.types.ts`, `apps/api/src/modules/library/library.rules.ts` and `apps/api/src/modules/library/library.errors.ts`; add meaningful pure boundary/classification tests in `apps/api/src/modules/library/library.rules.test.ts`. No reusable error/type belongs in a service-private helper. (Depends: T007; FR-001–FR-003, FR-007–FR-012, FR-022; A unit/type/lint.)
- [x] T009 Create discriminated safe projections in `apps/api/src/modules/library/library.mapper.ts` and meaningful presence/absence/date/numeric/zero-vote/unknown-state tests in `apps/api/src/modules/library/library.mapper.test.ts`; enforce minimal unavailable output and no rater/private content leakage instead of casting rows into DTOs. (Depends: T008; FR-002, FR-010, FR-013–FR-015, FR-017, FR-022–FR-023; A unit/type/lint.)

## Phase 2: Complete required backend delivery

Each story subsection is independently testable at its stated real service/data boundary. It is not a separately releasable frontend increment; every subsection plus the shared HTTP/review/admission group must finish before Phase 3. Shared library query/service/mapper files have one sequential writer.

### US1 — Keep and remove a personal bookmark (P1), backend

**Independent criterion**: Two eligible accounts and persisted illustrated/text Works; duplicate save preserves one date, repeated removal is absent, actual re-save gets a new date, rating remains independent and stable-ID readback establishes current state across new sessions/withdrawal.

- [x] T010 [US1] Implement current-User shared lock then Work update lock, eligibility recheck, save/remove and original-date preservation in `apps/api/src/modules/library/library.service.ts` with owning selections in `apps/api/src/modules/library/library.queries.ts`; create real PostgreSQL cases in `apps/api/src/modules/library/library.service.integration.test.ts`. Preserve B33 and committed-order/idempotent semantics; do not implement undo as local restoration or write future records. (Depends: T009; FR-001–FR-007; A.)
- [x] T011 [US1] Implement published-slug and stable-ID personal state reads in `apps/api/src/modules/library/library-read.service.ts` and `apps/api/src/modules/library/library.queries.ts`; create `apps/api/src/modules/library/library-read.integration.test.ts` covering own retained score/date, exact unknown-null state, missing/cross-owner identity, withdrawal and no public metadata leakage. Preserve B33 and one consistent read snapshot. (Depends: T010; FR-001–FR-003, FR-007, FR-015, FR-021–FR-023; A.)
- [x] T012 [US1] Review T010–T011 against B01–B16/B25–B28/B33–B36/B40/B45–B54 and the current code-style owner gate; apply production/test guards, fix scoped findings, run focused package checks and record separate requirements/standards results in `specs/008-bookmarks-ratings-library/evidence.md`. This accepts only the bookmark/state service increment, not HTTP/backend/UI completion. (Depends: T011; FR-004–FR-007, FR-027; A.)

### US2 — Submit and edit one five-star rating (P1), backend

**Independent criterion**: Eligible users submit/edit one integer vote each; examples 1+5 → count 2/mean 3 and 3+5 → count 2/mean 4 hold, zero votes are unrated, and same/different-user competing writes produce aggregates matching committed rows.

- [x] T013 [US2] Implement composite-identity rating creation/replacement/no-op same-score behavior in `apps/api/src/modules/library/library.service.ts` and `apps/api/src/modules/library/library.queries.ts`, extending `apps/api/src/modules/library/library.service.integration.test.ts` for 1/5 bounds, invalid input protection, no implicit Bookmark and one retained current vote; preserve B33 and lock order. (Depends: T012; FR-003, FR-008–FR-011; A.)
- [x] T014 [US2] Implement credential-independent public-eligible aggregate reads in `apps/api/src/modules/library/library-read.service.ts` and aggregate selections in `apps/api/src/modules/library/library.queries.ts`; extend `apps/api/src/modules/library/library-read.integration.test.ts` for count/mean from one snapshot, null mean at zero, withdrawal and retained suspended-account votes. No stored counter, rater identity or P05 DTO change; preserve B33. (Depends: T013; FR-010–FR-011, FR-023; A.)
- [x] T015 [US2] Extend actual competing same-account/different-account first-vote/update/same-score scenarios in `apps/api/src/modules/library/library.service.integration.test.ts` and aggregate observation cases in `apps/api/src/modules/library/library-read.integration.test.ts`; assert committed rows and matching means/counts, not sequential replay, client-time or maximum-score winners. Correct any scoped invariant defect in the named library service/query owners. (Depends: T014; FR-008–FR-011, FR-024; A.)
- [x] T016 [US2] Apply the same-rule production/test review to T013–T015, including B33, exact error ownership and absence of speculative aggregate infrastructure; run focused API checks and record concrete findings/fixes, real concurrency evidence and separate verdicts in `specs/008-bookmarks-ratings-library/evidence.md`. (Depends: T015; FR-008–FR-011, FR-027; A.)

### US3 — Find saved Works in a truthful library (P1), backend

**Independent criterion**: A multi-page persisted set spans six Work types/four story statuses and tied keys; search/filter/sorts, full versus matching totals, saved dates/latest eligible Chapter and distinct empty/out-of-range outcomes match one selected snapshot.

- [x] T017 [US3] Implement bounded list/filter/count/full-totals/latest-Chapter selections in `apps/api/src/modules/library/library.queries.ts` and `apps/api/src/modules/library/library-read.service.ts`, with deliberate DTO mapping in `apps/api/src/modules/library/library.mapper.ts`; extend `apps/api/src/modules/library/library-read.integration.test.ts` for fixed 25-row pages, safe offsets, all canonical types/statuses, complete-set latest Chapter and truthful null/empty outcomes. Preserve B33, content policy reuse and no N+1/unbounded record download. (Depends: T016; FR-012–FR-015; A.)
- [x] T018 [US3] Extend `apps/api/src/modules/library/library-read.integration.test.ts` for equal title/date/status ties, literal percent/underscore/backslash search, absent/out-of-range pages, no eligible Chapter, unavailable-only/mixed sets and page/full-count consistency; assert hidden metadata never influences unavailable filters/sorts/counts. Fix scoped query/projection defects in `apps/api/src/modules/library/library.queries.ts` and `apps/api/src/modules/library/library.mapper.ts`. (Depends: T017; FR-012–FR-015; A.)
- [x] T019 [US3] Review the list increment for B03/B04/B27/B28/B33/B40 and data/contract/production/test quality, run focused checks and record actual bounded-read/privacy/ordering evidence and separate verdicts in `specs/008-bookmarks-ratings-library/evidence.md`. (Depends: T018; FR-012–FR-015, FR-027; A.)

### US4 — Retain an unavailable bookmark privately (P1), backend

**Independent criterion**: Existing publication services withdraw/archive/restore a saved rated Work; relations persist, unavailable output stays minimal, own removal succeeds, new writes are denied when withdrawal wins, and actual account/write/rollback races retain correct rows.

- [x] T020 [US4] Add deterministic concurrent withdrawal/save/rating cases using real `PublicationManagementService` and the actual library services in `apps/api/src/modules/library/library.service.integration.test.ts`; exercise both authoritative orders and retained relations. Correct only in-scope lock/eligibility defects in `apps/api/src/modules/library/library.service.ts` and `apps/api/src/modules/library/library.queries.ts`; preserve existing publication semantics and B33. (Depends: T019; FR-003, FR-011, FR-016; A.)
- [x] T021 [US4] Extend `apps/api/src/modules/library/library-read.integration.test.ts` and `apps/api/src/modules/library/library.mapper.test.ts` for withdrawal/archive/republication, unavailable library versus minimal own-score readback, unknown/cross-owner ID symmetry and forbidden-field absence across list/summary-ready projections; correct scoped mapper/query ownership without exposing a hidden slug/title/type/cover. (Depends: T020; FR-002–FR-003, FR-011, FR-015–FR-016; A.)
- [x] T022 [US4] Extend real commit-failure/rollback and current-account suspension/write-order cases in `apps/api/src/modules/library/library.service.integration.test.ts`; assert final rows/ratings/mean and no partial relation, using an actual isolated database failure after a write rather than a mocked transaction. Do not invent dependent counters/audit or a P12 control. Fix scoped defects in `apps/api/src/modules/library/library.service.ts` and `apps/api/src/modules/library/library.errors.ts`. (Depends: T021; FR-001, FR-016, FR-021–FR-024; A.)
- [x] T023 [US4] Review authority/publication/privacy/rollback evidence and B33/file owners after T020–T022, apply production/test guards, run focused checks and record exact outcomes/limitations and separate verdicts in `specs/008-bookmarks-ratings-library/evidence.md`. (Depends: T022; FR-001–FR-003, FR-011, FR-015–FR-016, FR-024, FR-027; A.)

### US5 — See authoritative dashboard basics (P2), backend

**Independent criterion**: Full owned saved/rated counts and a newest-saved preview of at most three safe entries reconcile with the library, including unavailable-only, zero-bookmark/existing-rating and independent-account cases; no future capability is represented as an authoritative-looking zero.

- [x] T024 [US5] Implement one-snapshot dashboard summary in `apps/api/src/modules/library/library-read.service.ts` and `apps/api/src/modules/library/library.queries.ts`; extend `apps/api/src/modules/library/library-read.integration.test.ts` for full independent counts, bounded preview/order, unavailable privacy, zero versus absent future capability and multiple accounts. Preserve B33; send no fake progress/gift/appearance/notification/resume data. (Depends: T023; FR-013, FR-015, FR-017–FR-018; A.)
- [x] T025 [US5] Review summary projections/count semantics against B03/B04/B27/B28/B33 and metric/privacy requirements, run focused tests/types/lint and record scope-limited requirements/standards results in `specs/008-bookmarks-ratings-library/evidence.md`. (Depends: T024; FR-013, FR-017–FR-018, FR-027; A.)

### Shared HTTP, realistic authority and whole-backend acceptance

These shared transport tasks serve all stories and therefore have no individual story label. Each task authors/extends meaningful actual tests alongside its production change.

- [x] T026 Wire the six private list/summary/slug-state/ID-state/bookmark-save/bookmark-remove operations in `apps/api/src/modules/library/library.controller.ts`, `apps/api/src/modules/library/library.routes.ts`, `apps/api/src/modules/library/dto/library.dto.ts`, `apps/api/src/modules/library/index.ts`, `apps/api/src/modules/index.ts` and `apps/api/src/router.ts`; create `apps/api/src/library.integration.test.ts` using actual app/login/CSRF/PostgreSQL to prove positive, wrong-account/status, strict input/bodyless and idempotent behavior. Construct dependencies only in composition; preserve controller B33 and thin adaptation. (Depends: T025; FR-001–FR-007, FR-012–FR-017, FR-022; A.)
- [x] T027 Add rating-write and credential-free public rating-summary wiring to `apps/api/src/modules/library/library.controller.ts` and `apps/api/src/modules/library/library.routes.ts`; extend `apps/api/src/library.integration.test.ts` for all eight operations, ignored ambient public session authority, correct private CSRF/current account rules and safe aggregates. Register public reads before the authenticated router and preserve B33; do not change P05 public shapes or auth/refresh behavior. (Depends: T026; FR-008–FR-011, FR-022–FR-023; A.)
- [x] T028 Extend library-family pre-parser no-store/log/error route identity in `apps/api/src/app.ts`, `apps/api/src/infrastructure/logger/request-sanitizer.ts` and `apps/api/src/middlewares/error-handler.middleware.ts`; extend `apps/api/src/library.integration.test.ts` and existing `apps/api/src/middlewares/error-handler.middleware.test.ts` for success/malformed/auth/CSRF/rate/parser failures, sanitized paths/body/query/header sentinels and private Vary without CORS regression. (Depends: T027; FR-002, FR-015–FR-016, FR-022–FR-023; A.)
- [x] T029 Document all eight primary and five GET-derived HEAD operations through existing shared schemas in `apps/api/src/infrastructure/openapi/openapi.ts`; extend `apps/api/src/infrastructure/openapi/openapi.test.ts` and `apps/api/src/library.integration.test.ts` for exact paths/status/error/authority/input/output/header agreement, bodyless versus empty JSON and no business writes from GET/HEAD. Preserve existing P05/auth/media descriptions and runtime schemas. (Depends: T028; FR-022–FR-023, FR-027; C, A.)
- [x] T030 Complete real HTTP cross-domain/security/concurrency journeys in `apps/api/src/library.integration.test.ts`, with necessary affected coverage in `apps/api/src/content.integration.test.ts` and `apps/api/src/media.integration.test.ts`; use actual migrated rows, real sessions/CSRF, owned media bytes and publication services for new-session persistence, withdrawal/direct-image denial, both competing write orders, suspension, aggregate/rollback and safe log/cache boundaries. No fixture reader or mocked persistence counts as proof. (Depends: T029; FR-001–FR-024; A.)
- [x] T031 Perform the whole-backend code-style/file-owner/B33/B-rule review against all changed contracts/database/API files, applying production/test/docs guards and fixing required scoped findings; record rule/file coverage, separate requirements/standards verdicts, actual focused type/lint/format/integration results and unperformed boundaries in `specs/008-bookmarks-ratings-library/evidence.md`. (Depends: T030; FR-022–FR-027; C, D, A.)
- [x] T032 Run complete current contracts/database/API unit/integration, migration, lint/type/build and affected shared regressions using actual package scripts; reconcile all eight operations and final persisted invariants, review T001–T031 evidence and explicitly record whole-backend PASS or BLOCKED in `specs/008-bookmarks-ratings-library/evidence.md`. A missing check/service or mandatory finding prevents admission; no dependent frontend task starts before PASS. (Depends: T031; FR-027; C, D, A.)

## Phase 3: Conditional existing-frontend integration

**Entry**: T032 PASS plus T033's separately sourced presentation admission. No task here silently authors a missing rating/saved-date/pagination/feedback surface or changes copy. If the accepted owner decision requires an unplanned surface/path or altered requirement, stop that dependent task for the separately authorized owning artifact update. Prototype rows must never be connected to real mutations.

### Shared frontend admission, transport and lifecycle

- [x] T033 Read and record the actual separately approved OD-001–OD-003 resolutions/constitutional authority and the exact permitted existing surfaces in `specs/008-bookmarks-ratings-library/evidence.md`; leave this task and dependent frontend BLOCKED if absent. Do not edit constitution/spec/plan/checklists or treat this task as approval to create UI/copy. (Depends: T032 plus external presentation decisions; FR-025–FR-027; documentation-only gate.)
- [x] T034 [P] Implement runtime-validated session/public requests in `apps/web/src/features/library/api/library.api.ts` and safe allowlisted transport errors in `apps/web/src/features/library/model/library.errors.ts`; create `apps/web/src/features/library/api/library.api.test.ts` asserting final outgoing credential isolation, bodyless/score requests, unknown/invalid responses and no raw transport data before caches. Reuse existing central client and safe session refresh. (Depends: T032, T033; FR-001–FR-003, FR-007, FR-022–FR-023; W.)
- [x] T035 [P] Implement non-secret session/Work/query keys and pure pending/unknown/access/projection rules in `apps/web/src/features/library/model/library.keys.ts`, `apps/web/src/features/library/model/library.state.ts` and `apps/web/src/features/library/model/library.presentation.ts`; create `apps/web/src/features/library/model/library.state.test.ts` for safe available/unavailable/unknown variants, explicit totals, obsolete scope events and no invented defaults. Models do not import components or become a second server store. (Depends: T032, T033; FR-012–FR-021, FR-025; W.)
- [x] T036 Implement read hooks and per-QueryClient/session/Work request-order/denial ownership in `apps/web/src/features/library/hooks/library.hooks.ts` and `apps/web/src/features/library/hooks/library.access.ts`; create `apps/web/src/features/library/hooks/library.hooks.test.tsx` with actual QueryClients for current session gating, independent public reads, parent/child/resource denial, transient/cache/reset/remount/old replies, newer identical-data recovery and same-user logout/login generation fencing. Clean subscriptions and cancel/ignore obsolete work. (Depends: T034, T035; FR-001–FR-003, FR-016–FR-017, FR-021–FR-023; W.)
- [x] T037 Add save/remove/undo/rating command lifecycle and scoped reconciliation in `apps/web/src/features/library/hooks/library.hooks.ts` and `apps/web/src/features/library/hooks/library.access.ts`; extend `apps/web/src/features/library/hooks/library.hooks.test.tsx` for actual pending guard through reset/unmount, lost-response readback after settlement, matching/different/failed outcomes, explicit eligible retry, no automatic replay and late-response fencing. Current matching state is not proof of the uncertain command's authorship. (Depends: T036; FR-004–FR-010, FR-017, FR-020–FR-021; W.)
- [x] T038 Review web api/hooks/model ownership and F01–F06/F08/F19–F21/F24–F27/F30 against actual changed files, apply production/test/React guards, run focused web checks and the critical shuffled suites in five processes with seed 4204; record concrete outcomes and separate verdicts in `specs/008-bookmarks-ratings-library/evidence.md`. No SSR/private seed, parallel client/auth or broad cache clear is permitted. (Depends: T037; FR-019–FR-027; W.)

### US3 — Live library data before persisted removal bindings (P1), frontend

US3's safe data surface precedes US1's library removal, despite all four principal stories having P1 priority. This avoids mutating fixture IDs and does not bypass any backend gate.

- [x] T039 [US3] Bind authoritative list/whole totals and safe entry variants through existing `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.tsx`, `apps/web/src/features/library/components/LibraryScreen/LibraryHeader.tsx` and `apps/web/src/features/library/components/LibraryScreen/LibraryCard.tsx`; update `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.test.tsx` alongside the change, remove the replaced production default in `apps/web/src/features/library/data/libraryData.ts`, reuse publication-aware `apps/web/src/features/public-catalog/components/PublicWorkImage.tsx` within unchanged admitted geometry, and keep mutation handlers guarded until real bindings exist. (Depends: T038; FR-012–FR-015, FR-019, FR-025; W.)
- [x] T040 [US3] Wire existing search/family/status/sort/grid/list and separately admitted traversal/saved-date/deferral presentation in `apps/web/src/features/library/components/LibraryScreen/LibraryToolbar.tsx`, `apps/web/src/features/library/components/LibraryScreen/library.types.ts` and `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.tsx`; extend `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.test.tsx` alongside the change for bounded server selection, query-change page reset and current-total last-page recovery. Do not classify missing progress as not started or invent controls/copy without admission. (Depends: T039; FR-012–FR-014, FR-018–FR-020, FR-025; W.)
- [x] T041 [US3] Replace fixture-only assertions with actual hook/QueryClient/component behavior in `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.test.tsx`; cover real DTO families/statuses, total-versus-page counts, safe unavailable/empty/filtered/out-of-range/error states, query races, traversal recovery and grid/list identity. Mock the intended HTTP boundary only, not the hook under test. (Depends: T040; FR-012–FR-015, FR-019–FR-020; W.)
- [x] T042 [US3] Review the live library bindings under F01/F02/F06/F11/F23–F31 and production/test/React guards; run focused checks and a persisted production-browser list/search/traversal/presentation journey, recording responsive/RTL/focus outcomes and exact admitted differences in `specs/008-bookmarks-ratings-library/evidence.md`. Missing frozen-surface authority remains blocked. (Depends: T041; FR-012–FR-015, FR-019, FR-025–FR-027; W, B.)

### US1 — Save, remove and actually undo through admitted controls (P1), frontend

- [x] T043 [US1] Bind existing admitted bookmark state/action in `apps/web/src/features/story/components/StorySidebar/StorySidebar.tsx` through library hooks and the current public-detail composition; create meaningful `apps/web/src/features/story/components/StorySidebar/StorySidebar.test.tsx` cases alongside the change, preserve public browsing and guard handlers using current parent/session/resource authority. Apply only separately authorized deferral-copy/feedback changes, never fixture success or a new destination/dialog. (Depends: T042; FR-001–FR-007, FR-019–FR-021, FR-025; W.)
- [x] T044 [US1] Bind real remove and explicit new-save undo in `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.tsx` and `apps/web/src/features/library/components/LibraryScreen/LibraryCard.tsx`; extend `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.test.tsx` alongside the change for admitted pending/failure/unknown/acknowledged feedback and readback instead of local splice/reinsert, preserving ratings and denying unavailable re-save. No stale completion may reverse a later known action. (Depends: T043; FR-004–FR-007, FR-020–FR-021, FR-025; W.)
- [x] T045 [US1] Extend `apps/web/src/features/story/components/StorySidebar/StorySidebar.test.tsx` and `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.test.tsx` with actual hooks for both content families, eligible/ineligible sessions, duplicate pending, real remove/undo dates and uncertain-outcome recovery; preserve explicit public/private state separation. (Depends: T044; FR-001–FR-007, FR-019–FR-021; W.)
- [x] T046 [US1] Apply scoped frontend ownership/style/production/test/React review and actual persisted save/new-session/remove/undo browser proof across detail/library, recording untouched presentation or separately approved functional differences and separate verdicts in `specs/008-bookmarks-ratings-library/evidence.md`. This is the first US1 demonstration after all mandatory shared/backend/UI/data gates, not an early partial-backend release. (Depends: T045; FR-004–FR-007, FR-025–FR-027; W, B.)

### US2 — One editable personal rating and public aggregate (P1), frontend

- [x] T047 [US2] Bind only separately admitted rating/current-score/aggregate surfaces in `apps/web/src/features/story/components/StorySidebar/StorySidebar.tsx`, `apps/web/src/features/public-catalog/components/PublicWorkDetails.tsx` and `apps/web/src/features/text-stories/components/TextWorkDetails/TextWorkDetails.tsx`, updating each owner's existing/new `.test.tsx` file alongside the change. Keep public aggregate/private state independent, with integer choices, unrated zero-count semantics and acknowledged replacement. No new surface or guessed display policy is authorized here. (Depends: T046; FR-008–FR-011, FR-019–FR-023, FR-025; W.)
- [x] T048 [US2] Extend `apps/web/src/features/story/components/StorySidebar/StorySidebar.test.tsx`, `apps/web/src/features/public-catalog/components/PublicWorkDetails.test.tsx` and `apps/web/src/features/text-stories/components/TextWorkDetails/TextWorkDetails.test.tsx` for admitted rating edits, zero/mean/count cases, pending/unknown/newer-score readback, public independence and both detail families; replace only assertions superseded by the actual recorded presentation decision. (Depends: T047; FR-008–FR-011, FR-020–FR-023; W.)
- [x] T049 [US2] Review F rules, ownership, safe caches and actual keyboard/focus/RTL presentation with matching production/test/React guards, run focused checks and a two-account persisted rating/new-session/aggregate production-browser journey; record actual evidence and separate verdicts in `specs/008-bookmarks-ratings-library/evidence.md`. (Depends: T048; FR-008–FR-011, FR-023, FR-025–FR-027; W, B.)

### US4 — Current unavailable state and denial fences (P1), frontend

- [x] T050 [US4] Complete current-withdrawal/minimal-unavailable and restored-eligibility bindings in `apps/web/src/features/library/components/LibraryScreen/LibraryCard.tsx`, `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.tsx` and `apps/web/src/features/story/components/StorySidebar/StorySidebar.tsx`, updating their owning `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.test.tsx`/`apps/web/src/features/story/components/StorySidebar/StorySidebar.test.tsx` cases alongside hook/access bindings. Preserve owned removal while preventing ineligible writes, hidden metadata/links and old-reply recovery of denied scopes. Do not change public/reader authority. (Depends: T049; FR-002–FR-003, FR-011, FR-015–FR-016, FR-020–FR-021, FR-025; W.)
- [x] T051 [US4] Extend actual lifecycle/component cases in `apps/web/src/features/library/hooks/library.hooks.test.tsx`, `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.test.tsx` and `apps/web/src/features/story/components/StorySidebar/StorySidebar.test.tsx` for withdrawal/republication, owner removal, absent-ID readback, account/session changes, terminal denial plus transient/reset/remount/old success, and only newer matching recovery. Inspect safe cache contents and forbidden-field absence. (Depends: T050; FR-002, FR-007, FR-011, FR-015–FR-016, FR-020–FR-023; W.)
- [x] T052 [US4] Review complete unavailable/access behavior with matching guards and real production-browser withdrawal/archive/restore/direct-image-denial evidence for both content families; use controlled isolated account-status changes rather than adding P12 UI, and record preserved relations, safe presentation and separate verdicts in `specs/008-bookmarks-ratings-library/evidence.md`. (Depends: T051; FR-001–FR-003, FR-011, FR-015–FR-016, FR-021–FR-027; W, B.)

### US5 — Authoritative dashboard basics, honest future capabilities (P2), frontend

- [x] T053 [US5] Bind the real summary to `apps/web/src/features/workspace/components/DashboardOverview/DashboardOverview.tsx` and update `apps/web/src/features/workspace/components/DashboardOverview/DashboardOverview.test.tsx` alongside it; remove replaced production defaults from `apps/web/src/features/workspace/data/dashboardData.ts` and stop deriving account truth from `apps/web/src/features/account/data/gifts.ts`. Use full bookmark/rating counts/safe preview and admitted honest future-capability states, preserving session identity. No gift/progress/notification services or unrelated settings changes. (Depends: T052; FR-013, FR-015, FR-017–FR-019, FR-025; W.)
- [x] T054 [US5] Replace fixture-summary success assertions in `apps/web/src/features/workspace/components/DashboardOverview/DashboardOverview.test.tsx` with actual query/component lifecycle cases for zero versus missing data, independent rated/saved counts, unavailable previews, failures, acknowledgement/focus freshness and account teardown, retaining valid navigation and approved presentation. (Depends: T053; FR-013, FR-015, FR-017–FR-021, FR-025–FR-026; W.)
- [x] T055 [US5] Review dashboard ownership and F02/F23/F24/F26–F31 with production/test/React guards, run focused checks and a two-session persisted dashboard/library/detail reconciliation production-browser journey, recording absence of fabricated future metrics and separate verdicts in `specs/008-bookmarks-ratings-library/evidence.md`. (Depends: T054; FR-013, FR-017–FR-021, FR-025–FR-027; W, B.)

## Phase 4: Documentation, final review and selected-phase exit

- [x] T056 Update only the implemented P06 claims in `README.md` and `PROJECT_REFERENCE.md`, preserving P14's full-documentation ownership; record actual operational/new-data/recovery boundaries in `specs/008-bookmarks-ratings-library/evidence.md` and apply `docs-guard` with formatting/reference/example checks. Do not rewrite accepted requirements, policy, checklist approvals or turn local evidence into release approval. (Depends: T055; FR-019, FR-024–FR-027; documentation checks.)
- [x] T057 Re-run the constitution and same-authoring-baseline code review on all scoped changed files/callers, including B33, API/web owner direction, Clean Code/SOLID/DRY/KISS/YAGNI, applicable B/F coverage and matching guards; fix mandatory scoped findings, run fresh targeted type/lint/format/behavior checks and record separate REQUIREMENTS/ENGINEERING STANDARDS verdicts in `specs/008-bookmarks-ratings-library/evidence.md`. (Depends: T056; FR-025–FR-027; C, D, A, W.)
- [x] T058 Run the sequential fresh Turbo/package/root verification and affected regressions documented in `specs/008-bookmarks-ratings-library/quickstart.md`, including real disposable-database migration/integration and build-output checks; record commands/services, actual warnings, fresh versus cached reuse and failures in `specs/008-bookmarks-ratings-library/evidence.md`. Missing infrastructure or unresolved findings keeps the gate incomplete. (Depends: T057; FR-024–FR-027; X.)
- [x] T059 Execute the complete admitted production-browser journeys from `specs/008-bookmarks-ratings-library/quickstart.md` after the current build: guest/two accounts, both Work families, save/edit/new session/remove/undo, list states/order, independent-session freshness, withdrawal, lost-response/denial, safe covers, RTL/320px/wide/keyboard/focus/motion and exact frozen/approved differences. Capture sanitized evidence in `specs/008-bookmarks-ratings-library/evidence.md`; mark unperformed physical-device/HTTPS/proxy/release-data checks honestly. (Depends: T058; FR-001–FR-027, SC-001–SC-008; B.)
- [x] T060 Reconcile exact permitted completed/remaining IDs and all backend/presentation/requirements/review/browser gates in `specs/008-bookmarks-ratings-library/evidence.md`; distinguish batch/backend/whole-phase status, release-only obligations, warnings and unverified boundaries, clean owned resources, and stop without automatically running CONVERGE, another phase, commit/push/issues/deployment or external messages. No required incomplete gate may be marked complete. (Depends: T059; FR-027; evidence/preservation review.)

## Dependencies and bounded batches

```text
Requirements-review/predecessor admission (separate IMPLEMENT preflight)
  → T001 → T002 → T003 → T004
  → (T005 || T006) → T007 → T008 → T009
  → US1 backend T010–T012 → US2 backend T013–T016
  → US3 backend T017–T019 → US4 backend T020–T023 → US5 backend T024–T025
  → HTTP/integration/review T026–T031 → T032 BACKEND PASS
  → T033 separately recorded OD-001–OD-003 presentation admission
  → (T034 || T035) → T036 → T037 → T038
  → US3 live-library T039–T042 → US1 controls T043–T046
  → US2 controls T047–T049 → US4 access T050–T052 → US5 dashboard T053–T055
  → T056 → T057 → T058 → T059 → T060
```

All listed dependencies must be satisfied; no graph arrow supplies authorization. Where a task spans tests and production, author the meaningful tests before/alongside its change and complete only after the appropriate focused checks pass. The full group gate remains separate from a task/batch pass.

| Bounded batch                       | Exact IDs                                             | Prerequisite / owner boundary                                                                                                             | Minimum completion evidence                                                                                                      |
| ----------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| First proposed implementation batch | T001–T002                                             | Separately authorized requirements review/predecessor preflight; evidence plus contracts/schema-test/index owners only. No migrations/UI. | Preserved admission baseline, strict contract tests and applicable contracts type/lint/format/guard pass.                        |
| Additive persistence                | T003–T004                                             | Contracts accepted; database schema/migration/inventory/upgrade owners.                                                                   | Actual constraint and populated-upgrade/repeated-deploy/preservation evidence.                                                   |
| Existing harness compatibility      | T005–T007                                             | Persistence accepted; disjoint cleanup writers before sequential policy exports.                                                          | Affected real existing integration suites, unchanged visibility.                                                                 |
| Feature pure owners                 | T008–T009                                             | Policy/fixtures ready; library types/rules/errors then mapper.                                                                            | Meaningful boundary/projection tests and scoped production/test review.                                                          |
| Story backend batches               | T010–T012; T013–T016; T017–T019; T020–T023; T024–T025 | Sequential shared service/query owners; each prior increment accepted.                                                                    | Named story service/data tests, guards and separate scope-limited verdicts.                                                      |
| HTTP and complete backend gate      | T026–T032                                             | All story backends complete; sequential transport/shared-boundary writers.                                                                | Actual eight-operation/five-HEAD authority/headers/privacy/concurrency tests and complete backend evidence.                      |
| Presentation admission              | T033                                                  | T032 plus separate actual owner/constitutional decisions.                                                                                 | Read-only authority evidence; unresolved decision means BLOCKED, not waived.                                                     |
| Web behavior foundation             | T034–T038                                             | Both gates passed; disjoint transport/pure-model work, then sequential hooks/access.                                                      | Actual adapters/QueryClient lifecycle, five seeded runs, applicable checks/review.                                               |
| Existing-surface story batches      | T039–T042; T043–T046; T047–T049; T050–T052; T053–T055 | In this order; current data before persisted removal; no concurrent component writers.                                                    | Each story's meaningful component and persisted browser evidence, preserved/explicitly approved presentation.                    |
| Final scoped exit                   | T056–T060                                             | All admitted story work complete.                                                                                                         | Accurate docs, both review verdicts, current full verification/browser evidence, exact status and unverified release boundaries. |

### Parallel opportunities and story examples

Only T005/T006 and T034/T035 carry `[P]`: within each pair, all prerequisites are met and target files do not overlap. Use focused verification per writer and stable shared source before group checks. These markers never authorize sub-agents or concurrent writes to schema/service/query/component/evidence files.

Story production writers remain sequential because they share owners. After their writes settle, the scoped review may run the following independent validation processes; these examples are not permission to execute tasks or approve missing gates:

| Story | Independent verification example after writes settle                                                                                                                            | Writer restriction                                                         |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| US1   | Contract schema suite and library bookmark service/component suites use their separate claimed boundaries; browser proof still follows its current build/session prerequisites. | T010/T011 share query owners; T043/T044 share detail/library lifecycle.    |
| US2   | Rating service integration and public-aggregate read integration can be separate processes with their own isolated databases.                                                   | T013/T014/T015 share query/service/test owners until edits settle.         |
| US3   | Pure projection/state tests and real list-read integration can run independently after their prerequisites.                                                                     | T039/T040 share LibraryScreen/header/toolbar ownership.                    |
| US4   | Real backend withdrawal/rollback and frontend access-lifecycle validations use independent isolated services/clients.                                                           | Access/service writers and their existing test files stay sequential.      |
| US5   | Summary-read integration and DashboardOverview component validation can run separately after binding is complete.                                                               | Summary/query and dashboard/test writers are sequential within each owner. |

### Story and contract traceability

| Story             | Backend tasks        | Frontend tasks       | Primary requirements / completed journey                                                                                                   |
| ----------------- | -------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| US1 (7 tasks)     | T010–T012            | T043–T046            | FR-001–FR-007: one persistent save, original/new saved-date distinction, removal/rating independence and real re-save/unknown recovery.    |
| US2 (7 tasks)     | T013–T016            | T047–T049            | FR-008–FR-011/FR-023: one editable integer vote, public mean/count, no vote duplication or private rater data.                             |
| US3 (7 tasks)     | T017–T019            | T039–T042            | FR-012–FR-015/FR-019: actual searchable/filtered/sorted/traversable personal set and truthful distinct states.                             |
| US4 (7 tasks)     | T020–T023            | T050–T052            | FR-001–FR-003/FR-011/FR-015–FR-016/FR-020–FR-024: retained safe unavailable relations, current authority, race/rollback and denial fences. |
| US5 (5 tasks)     | T024–T025            | T053–T055            | FR-013/FR-015/FR-017–FR-021: authoritative independent full counts/preview, freshness and no fabricated later capabilities.                |
| Shared (27 tasks) | T001–T009, T026–T032 | T033–T038, T056–T060 | Foundation, all interface wiring/HEAD/errors/privacy, complete backend/presentation gates, verification/review/docs and final status.      |

All eight operations are covered by T002 schemas, T026 private list/summary/two-state/bookmark operations, T027 rating write/public aggregate, T028 no-store/log/error boundaries, T029 OpenAPI/HEAD and T030 actual combined authority journeys. Model/rollback choices flow through T003–T004/T010/T013/T020–T024; uncertain/freshness decisions flow through T011/T034–T038 and every dependent story. FR-025–FR-027 and AE-001–AE-009 govern every relevant group; SC-001–SC-008 are final T058–T060 acceptance inputs, never generation passes.

## Implementation strategy and stop boundary

The first bounded backend batch proposed for a future IMPLEMENT request is T001–T002, **after** the required checklist/predecessor preflight. At generation, the 40-item readiness checklist is unreviewed; no implementation readiness is implied.

US1 is the suggested first user-facing demonstration, but only after the complete backend gate, separate presentation admission, shared frontend behavior and live-library prerequisites through T042. Its demonstrable slice finishes at T046; it does not permit skipping the other required backend stories or declaring P06 complete. Follow with the remaining admitted stories and final exit tasks. A completed internal batch/story/backend group is not whole-phase or release acceptance.

TASKS ends after generating/reviewing this document. A separately requested ANALYZE is read-only; a separately scoped IMPLEMENT must resolve exact IDs first. Requirements approvals stay read-only during code work. CONVERGE runs only when requested and appends traceable remediation rather than rewriting these IDs. No automated next stage, external message or Git/deployment action follows from this file.

## Initial TASKS generation record — 2026-11-02

Generated T001–T060 unchecked: US1/US2/US3/US4 each have seven labelled tasks, US5 has five, and 27 shared tasks cover foundations, transport, gates and final verification. `docs-guard` review and documentation checks cover source versus proposed paths, manifest-backed commands, IDs/labels, explicit dependencies, backend/presentation barriers, all 27 functional requirements, independent story criteria and bounded parallel ownership. These are task-artifact checks, not requirements approval or runtime acceptance.

Targeted Prettier, local link/reference validation and `git diff --check` passed. All 1,158 pre-existing non-ignored tracked/untracked files match their intake byte hashes; only this tasks file was added. Spec/plan/model/contract/quickstart, both checklists and their markers, feature pointer and application files remain unchanged. During generation the actual Git branch changed from `007-protected-readers-progress` to `008-bookmarks-ratings-library`; this run issued no branch-change command and preserves that current branch. The earlier plan's branch field remains its dated observation. No extension hooks are installed. No application tests/builds/migrations, implementation, ANALYZE/CONVERGE, commit/push/deployment or external messages ran.

## Phase 5: Convergence

**Audit date**: 2026-11-02. **Command**: CONVERGE only, PHASE_ID=P06.
**Feature**: `specs/008-bookmarks-ratings-library`. **Reviewed HEAD**:
`9077f7c2c670e0601a40ddf2d00630677687e1a5`, including the current staged,
unstaged and untracked P06 implementation. The pointer already selected this
feature; the non-persisting prerequisite resolver agreed. No extension hooks exist.

This section supersedes earlier whole-feature PASS claims for the current source
without rewriting their history or T001–T060. The P06 constitutional exception and
recorded OD-001–OD-003 decisions remain accepted within their exact limits.
The findings below do not reopen those decisions or authorize P07, a redesign,
new destinations/dialogs, deployment or release. Only this section was appended
during CONVERGE; application checks, repairs and evidence-file edits were not run.

### Audit coverage and evidence limits

The inventory covered FR-001–FR-027, SC-001–SC-008, all 26 user-story acceptance
scenarios, research decisions R1–R8, all nine constitutional principles and all 60
existing tasks. AE-001–AE-009 were assessed as implementation evidence obligations;
AE-010 is the historical SPECIFY documentation check and adds no application work.

- **Contracts; B05/B16/B20/B22/B23/B31/B32.** Shared library schemas/DTOs, routes/controller, app pre-parser boundary, logger/error handling, OpenAPI and HTTP tests. BLOCKED: F1 and F4. Strict personal projections and public/private router separation exist; request restrictions, private Vary and runtime verification are incomplete.

- **Ownership/style; B01–B04/B12/B33/B34/B36/B53/B54.** Complete library production module, router composition and immediate content-policy callers. BLOCKED: F2/F3. B33's imports-plus-exported-class top-level boundary itself passes static inspection in all three service/controller files; it does not excuse misplaced pure projections or B02 violations.

- **Data; B06–B11/B13–B15/B25–B29/B40/B43/B45–B52.** Prisma models, additive migration, lock/query/mapper owners, service/read/database tests and recorded migration/rollback evidence. Constraints, User-then-Work locking, Read Committed writes, Repeatable Read projections, bounded SQL and derived aggregates exist. Backend acceptance remains BLOCKED by F1–F4; nondeterministic races do not prove both required concurrent orders.

- **Web; F01–F06/F08–F11/F19–F21/F23–F31.** Library API/hooks/access/model, library/sidebar/dashboard consumers, existing public-detail/access/image owners and actual component/hook tests. BLOCKED: F5–F12. Public transport and minimal unavailable DTOs exist; detached access helpers, command lifetime, feedback, freshness and traversal do not satisfy the stated lifecycle.

- **Presentation; constitution VI P06 exception, design guide, F28/F29/F31.** Existing library/sidebar/dashboard components and styles, CatalogPagination family, recorded OD resolutions and retained library screenshot. BLOCKED: F8/F9/F10/F12. The screenshot's green undo-styled pager and source agree with the recorded deviation; recording it does not waive the required pagination family. No fresh browser acceptance is claimed.

- **Testing/docs; constitution VII/IX, B45–B54/F30/F31.** Existing tests, evidence.md T032/T038/T051/T057–T060, README and PROJECT_REFERENCE claims. BLOCKED: F4/F13. Reused local execution records are retained; helper-only assertions and invalidation spies do not prove consumer denial recovery/readback.

- **Capability N/A.** B17/B19/B30/B37/B38/B41/B42/B44; F07/F12–F18/F22. No new credential issuance/collision, bot form, external delivery, versioned editor/current-child replacement, legacy conversion, device flow or immutable event is introduced. Existing auth/media remain regression boundaries.

Read-only skill reviews applied `clean-code-guard`, `test-guard`,
`docs-guard`, `vercel-react-best-practices` and `ui-ux-pro-max`.
The repository's concrete ownership and preservation rules take precedence over
generic size/style/design advice. Code-quality review identified detached/dead rule
graphs, misplaced projections and silently collapsed outcomes; it did not impose
arbitrary file/function sizes or new abstractions. React review retained independent
public/private reads and the existing React Query stack; no SWR or cache redesign
is proposed. UI review was limited to truthful feedback, recovery and the admitted
component family.

**Counts**: 13 findings: 6 contradicts, 6 partial, 1 unrequested, 0 missing;
8 CRITICAL and 5 HIGH. CRITICAL identifies direct constitutional authority,
architecture, privacy, command-lifetime or required-backend-evidence violations.
**REQUIREMENTS: BLOCKED. ENGINEERING STANDARDS: BLOCKED.**
Recorded local tests/builds/journeys were inspected, not rerun or certified as fresh.
No broad out-of-phase implementation, production dataset, physical device,
HTTPS/proxy or release acceptance is included.

### Required remediation tasks

Each task below is a finding against the present implementation, rather than a
second copy of an already resolved task. All new tasks remain unchecked. Preserve
old task IDs/checkmarks, accepted spec/plan/checklists and the feature pointer.
Use the existing C/D/A/W/B/X command families only during a separately authorized
IMPLEMENT. Complete T061–T064 and record renewed whole-backend acceptance before
dependent frontend corrections. Subsequent tasks are sequential because they
share lifecycle/component owners.

- [x] T061 CRITICAL — F1: Enforce the accepted library request and header protocol in `apps/api/src/modules/library/library.routes.ts`, `apps/api/src/app.ts`, `packages/contracts/src/library/library.schema.ts` and `apps/api/src/infrastructure/openapi/openapi.ts`, with corresponding `packages/contracts/src/library/library.schema.test.ts`, `apps/api/src/library.integration.test.ts` and `apps/api/src/infrastructure/openapi/openapi.test.ts` regressions. Evidence: routes.ts:90–117 omits query validation on all three writes; all five GET handlers omit body rejection; app.ts:98–109 records body length only for JSON/form parsers, so an unparsed nonempty text/binary body can reach a bodyless write as undefined; libraryBodylessSchema also admits defined null despite the accepted bodyless contract. No API owner appends `Vary: Authorization, Cookie`; OpenAPI applies the same 401/403/404/409 failures to every operation, including the credential-free public read and indistinguishable ID-state/removal outcomes. Reject unsupported/duplicate/malformed query input and actual nonempty bodies with bounded, library-scoped handling, preserve legitimate empty requests and upload/auth behavior, append private Vary before preceding failures without replacing CORS Vary, and document only reachable per-operation errors/headers. Verify all eight methods and five derived HEAD operations against the real Express/CSRF/PostgreSQL stack, final unchanged rows on rejection, no-store, sanitized failures and compatible browser bodyless requests. (Depends: T032; constitution II/III; FR-001–FR-003, FR-022–FR-024, AE-001/AE-005; contracts/library-http.md Operations/Shared owners; B05/B15/B16/B20/B31/B32/B46/B48; C, A; contradicts.)

- [x] T062 CRITICAL — F2: Restore the adopted service/projection boundaries in `apps/api/src/modules/library/library.service.ts`, `apps/api/src/modules/library/library-read.service.ts` and `apps/api/src/modules/library/library.mapper.ts`, using the existing query/type owners only as needed. Evidence: library.service.ts:56/75/95 directly returns recovery calls and :147 directly returns the aggregate query; library-read.service.ts:231 directly returns a multi-argument mapper call, while :234–282 embeds pure record-joining/Chapter projection inside the service. Move independently owned pure projections to library.mapper.ts, retain I/O/eligibility/transaction sequencing in the services, and apply B02's named-result convention without changing locks, atomicity, errors or DTOs. Extend `apps/api/src/modules/library/library.mapper.test.ts` for the moved available/unavailable/latest-Chapter projection; retain real `apps/api/src/modules/library/library-read.integration.test.ts` and `apps/api/src/modules/library/library.service.integration.test.ts` behavior coverage. Review complete files and callers for B01/B02/B03/B04/B12/B33, run focused API checks and production/test guards, and record concrete evidence. B33 already passes at top level and must remain passing; no arbitrary splitting or generic repository is requested. (Depends: T061; constitution IV; plan Project Structure and Code Ownership; FR-014–FR-015, FR-027; code-style module pattern/review gate; A; contradicts.)

- [x] T063 CRITICAL — F3: Remove the detached duplicate implementation graph from `apps/api/src/modules/library/library.rules.ts`, `apps/api/src/modules/library/library.mapper.ts` and now-unused `apps/api/src/modules/library/library.types.ts` members, updating `apps/api/src/modules/library/library.rules.test.ts` and `apps/api/src/modules/library/library.mapper.test.ts` without deleting live-boundary regression coverage. Evidence: repository references show `isLibraryEntryIncluded`, `compareLibraryEntries`, `deriveRatingAggregate`, `classifyStableIdAvailability`, `classifySlugAvailability`, `findClientSuppliedOwnerField`, `isSameScoreReplay` and `mapLibraryTotals` are consumed only by their test graph, while actual requests implement selection/order/aggregation in library.queries.ts and availability in library-read.service.ts. The unused comparator even groups unavailable rows last for default sorting, unlike the accepted newest-saved SQL. Transitive calls within this unused graph are not real production consumers. Keep genuinely used enum projection, score validation, aggregate validation and exact database-error classification; consolidate only at a real existing owner and do not wire redundant helpers merely to make them appear used. Preserve meaningful contract/SQL/service cases in `apps/api/src/modules/library/library-read.integration.test.ts` and `apps/api/src/modules/library/library.service.integration.test.ts`, including mixed availability/newest-saved ordering. Verify production reference reachability, API unit/integration/type/lint checks and clean-code/test guards. (Depends: T062; constitution I/IV; plan R1/R3/R6 and no-speculative-infrastructure boundary; code-style Clean code/Verification; B03/B04/B33/B53; A; unrequested.)

- [x] T064 CRITICAL — F4: Complete actual backend acceptance proof and renew its admission in `apps/api/src/modules/library/library.service.integration.test.ts`, `apps/api/src/library.integration.test.ts` and `specs/008-bookmarks-ratings-library/evidence.md`. Evidence: service.integration.test.ts:395–439 proves two sequential orders; :441–495 starts competing calls but accepts either winner, so it never deterministically proves both concurrent withdrawal orders. The account-suspension race similarly accepts either result. library.integration.test.ts has no HEAD dispatch, pending-verification, malformed/parser/rate-limit matrix or actual competing withdrawal/commit-failure HTTP proof despite T028–T032's claims; OpenAPI schema-only HEAD assertions do not execute HTTP authority. Use deterministic lock/barrier coordination with real PostgreSQL and real library/publication use cases to force both withdrawal-versus-save/rating orders, both relevant suspension orders, and competing save/remove ordering; assert final personal rows, retained votes and exact aggregates. Add real HTTP tests for the five HEAD routes and preceding failures, current unverified/suspended/visitor authority, real login/new-session reads, publication/image denials and injected real database rollback, reusing the existing HTTP/media/auth harness. Run the required current contracts/database/API checks and affected shared regressions after T061–T063, review B/F applicability and guards, and append a bounded backend PASS only when every required case/check passes. Do not infer release acceptance. (Depends: T063; constitution VII/IX; FR-001–FR-011, FR-016, FR-021–FR-024, FR-027; AE-001–AE-005/AE-008, SC-001/SC-002/SC-004/SC-006/SC-008; T020/T022/T028–T032; quickstart deterministic-barrier requirement; B45–B51/B54; C, D, A; partial.)

- [x] T065 CRITICAL — F5: Connect actual session lifecycle and generation fencing in `apps/web/src/features/library/hooks/library.access.ts`, `apps/web/src/features/library/hooks/library.hooks.ts` and `apps/web/src/features/library/model/library.keys.ts`, with real lifecycle regressions in `apps/web/src/features/library/hooks/library.hooks.test.tsx` and the existing sidebar/dashboard tests. Evidence: library.keys.ts:10–37 has no account/session generation in private keys; hooks.ts:45–55 observes only mounted-hook identity changes in an effect, while every private query returns raw results and every command continuation lacks a captured scope/generation check. The access owner's epoch is never consulted by these production requests. Normal logout clears QueryClient, but that alone does not protect passive session loss, same-account logout/login while library hooks are unmounted, or old command callbacks after a new scope mounts. Subscribe once per QueryClient to the existing auth-session lifecycle, including removal/null/replacement, scope private data and work to a non-secret session generation, synchronously withhold obsolete personal data/actions, and fence late results/callbacks. Keep public aggregates independent and do not store tokens or create another auth owner. Verify account A to B, passive expiry/denial, same-user logout/login, unmounted transitions and delayed reads/writes with actual hooks/QueryClients, independent clients and intended HTTP-boundary doubles. (Depends: T064; constitution II/IV/VI; FR-001–FR-002, FR-020–FR-023, AE-006, SC-006; plan Responsibility and integration rules/R7; F01/F03/F06/F24/F26/F27; W; contradicts.)

- [x] T066 CRITICAL — F6: Wire persistent resource-specific denial and authoritative recovery through `apps/web/src/features/library/hooks/library.access.ts`, `apps/web/src/features/library/hooks/library.hooks.ts`, `apps/web/src/features/library/model/library.errors.ts` and the existing `apps/web/src/features/story/components/StorySidebar/StorySidebar.tsx`, `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.tsx` and `apps/web/src/features/workspace/components/DashboardOverview/DashboardOverview.tsx` consumers. Evidence: issueLibraryRead/acceptLibraryRead/observeLibraryDenial are referenced only by tests, the production hooks never record outcomes or subscribe to access state, and acceptLibraryRead at access.ts:141 rejects every result while denied so even a newly dispatched matching eligible GET can never recover. isLibraryDenied recognizes only 401/403 although slug/public aggregate 404 confirms Work unavailability; sidebar controls use retained workId without checking current read error/availability/denial. Tie real request dispatch/settlement to scoped barriers, handle account versus relation versus public-parent denial independently, bridge the existing public Work access owner where appropriate, and recheck authority in handlers. Cache writes/reset/remount/cancellation/old success must not reopen a denied scope; only a newer matching eligible GET can recover, even with identical data. Stable-ID unknown must not grant create eligibility, while owned unavailable removal remains possible. Extend actual hook/sidebar/library/dashboard tests for those paths and independent resources/clients; preserve the current API/publication model and admitted presentation. (Depends: T065; constitution II/IV/VI; FR-003, FR-015–FR-016, FR-020–FR-023, AE-005/AE-006, SC-004/SC-006; F04/F08/F19/F24/F27; W; partial.)

- [x] T067 CRITICAL — F7: Give pending and uncertain personal commands a shared QueryClient/session/Work lifetime in `apps/web/src/features/library/hooks/library.access.ts`, `apps/web/src/features/library/hooks/library.hooks.ts` and pure rules in `apps/web/src/features/library/model/library.state.ts`. Evidence: useLibraryCommand at hooks.ts:178 creates a hook-instance ref, :208 launches invalidation without awaiting/readback state, :212 releases the guard before reconciliation, and no subsequent matching GET clears uncertainty. Save/remove instances do not share that guard; unmount/remount loses it. An uncertain rating/bookmark therefore allows another command while readback is pending or failed, and only active queries are invalidated rather than guaranteeing stable-ID reconciliation. Retain the guard through actual network settlement and obsolete-view cleanup; after uncertainty, read authoritative stable-ID state without replay, classify matching/different/failed readback without attributing authorship, and permit a contrary new explicit action only after current state/eligibility is established. A failed readback must stay unknown with a guarded read retry. Fence stale undo/actions and old completions after query/Work/session changes. Extend `apps/web/src/features/library/hooks/library.hooks.test.tsx`, `apps/web/src/features/story/components/StorySidebar/StorySidebar.test.tsx` and `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.test.tsx` for remount/reset, simultaneous owners, matching/different/newer-score outcomes, failed readback/retry and zero automatic writes. (Depends: T066; constitution IV/VI; FR-006–FR-007, FR-009, FR-020–FR-021, AE-006, US1/AC5, US2/AC6, SC-006; F05/F09/F20/F24/F27; W; partial.)

- [x] T068 CRITICAL — F8: Replace the custom undo-styled library pager in `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.tsx` with a bounded adapter of the existing pagination control family owned by `apps/web/src/features/public-catalog/components/CatalogPagination.tsx` and its existing `apps/web/src/features/text-stories/components/TextStoriesListing/TextStoriesListing.module.css` styles. Evidence: LibraryScreen.tsx:174–197 renders a new nav using styles.undo; evidence.md's T042 explicitly acknowledges choosing this instead of the existing family because library selection is local. Constitution VI's P06 exception and the admitted OD-003 require that family; local selection is not a waiver. Reuse its visual/semantic family while supporting the existing local callbacks without adding routes, destinations, a new design system or changing catalog consumers' behavior. Extend `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.test.tsx` and affected `apps/web/src/features/public-catalog/components/PublicCatalogListing.test.tsx` coverage, then capture narrow/wide RTL keyboard/focus browser preservation with real persisted pages. Preserve all unrelated CSS/layout/navigation. (Depends: T067; constitution VI P06 bounded-traversal exception; FR-012, FR-019, FR-025–FR-026, SC-007; OD-003; design guide, F01/F28/F29/F31; W, B; contradicts.)

- [x] T069 HIGH — F9: Implement truthful read states and deliberate read recovery within `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.tsx`, `apps/web/src/features/story/components/StorySidebar/StorySidebar.tsx`, `apps/web/src/features/workspace/components/DashboardOverview/DashboardOverview.tsx` and their existing hook/model owners. Evidence: LibraryScreen.tsx:62–90 checks undefined data before isError, so any first-request failure is permanently rendered as loading without retry. StorySidebar.tsx:187–193 renders the same dash for aggregate loading/failure and ignores personal-state read failure; retained data may keep controls enabled. Library/dashboard have no distinct background-refresh feedback, and denied/unknown recovery cannot be inferred from a silent disabled control. Use admitted FeatureState/status/error/retry surfaces and minimal functional copy to distinguish initial pending, failure, stale refresh, denied/unavailable and successful absence, preserving any safe retained data only under current access rules. Add regressions in the existing `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.test.tsx`, `apps/web/src/features/story/components/StorySidebar/StorySidebar.test.tsx` and `apps/web/src/features/workspace/components/DashboardOverview/DashboardOverview.test.tsx` that drive first failure then retry, background failure/refresh, independent public/personal failure and terminal denial. Do not invent zero totals, hide an error behind loading or create a new dialog/destination. (Depends: T068; FR-017, FR-020–FR-021, FR-025–FR-026; US3/AC4, US5/AC4; F02/F19/F23/F27–F31; W; contradicts.)

- [x] T070 HIGH — F10: Preserve and render every command outcome in `apps/web/src/features/library/hooks/library.hooks.ts`, `apps/web/src/features/library/model/library.errors.ts`, `apps/web/src/features/library/model/library.state.ts`, `apps/web/src/features/library/model/library.presentation.ts`, `apps/web/src/features/story/components/StorySidebar/StorySidebar.tsx`, `apps/web/src/features/library/components/LibraryScreen/LibraryCard.tsx` and `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.tsx` at their established feature paths. Evidence: hooks.ts:192–203 turns 400/404/409 into pending=false/denied=false/uncertain=false/message=null, making validation, target withdrawal and rollback conflict completely silent. The undo button at LibraryScreen.tsx:127–135 consumes none of undo.state and never clears/updates the old removed confirmation after a successful re-save; card removal can unmount before feedback/recovery is rendered. Expose acknowledged, pending, known failed/conflict/unavailable and uncertain/readback outcomes separately; show safe error and retry guidance in the admitted surfaces with appropriate alert/status semantics, use the T067 lifecycle, reconcile known conflicts before deliberate retry, and retire obsolete remove/undo notices without local reinsertion. Preserve ratings, real new saved dates and keyboard focus after removal/re-save, including when the initiating card disappears. Extend the existing hook/sidebar/library component tests for failed unavailable undo, conflict, 400, 429, failed reconciliation, successful re-save and focus/announcement behavior. (Depends: T069; FR-003, FR-006–FR-007, FR-020–FR-021, FR-025–FR-026; US1/AC4–AC5, US4/AC2; F02/F05/F09/F19/F20/F28/F29; W; partial.)

- [x] T071 HIGH — F11: Make active personal/public freshness and mutation reconciliation match the accepted triggers in `apps/web/src/features/library/hooks/library.hooks.ts` and `apps/web/src/features/library/model/library.keys.ts`, with actual observer/request tests in `apps/web/src/features/library/hooks/library.hooks.test.tsx` and affected sidebar/dashboard tests. Evidence: all personal reads use staleTime=30000 and public aggregates use staleTime=60000, so default mount/focus refetch can skip a remote change within those windows despite FR-017's next-entry/focus requirement. Every bookmark/rating command invalidates libraryKeys.all(), refetching unrelated Works and the public domain even for bookmark-only changes. Adopt stale-on-entry/focus or an equivalent explicit authoritative policy without polling; scope list/summary/relation and matching public aggregate invalidation to the domains actually changed. Do not treat cache patches as authorization or let old reconciliation clear a newer command/access barrier. Verify immediate independent-session entry/focus/retry after a remote score/bookmark/withdrawal change, affected local cross-surface convergence, public independence and zero refetch of unrelated Work scopes; retain all central transport/auth behavior. (Depends: T070; FR-007, FR-017, FR-021, FR-023; US5/AC2, AE-006/AE-007, SC-005; plan R7; F03/F04/F24/F25/F30; W; contradicts.)

- [x] T072 HIGH — F12: Correct matching-count and out-of-range traversal behavior in `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.tsx`, `apps/web/src/features/library/components/LibraryScreen/LibraryToolbar.tsx`, `apps/web/src/features/library/components/LibraryScreen/library.types.ts` and their existing hook/model owners, with actual multi-page `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.test.tsx` regressions. Evidence: LibraryScreen.tsx:104 displays items.length instead of the server's matching total, :146–153 classifies every empty page as filtered-empty, and :174 hides navigation whenever totalPages drops below two. Removing the only item on page two of a 26-item set therefore leaves page two empty, reports a false no-match state and removes the way back; no settled-current-total recovery exists. Keep whole saved totals, matching totals and current-page counts distinct using admitted copy; distinguish out-of-range from zero matches. Recover to an existing page only from the current selection's settled authoritative result, or expose the admitted return action even when totalPages is zero/one. Test 26-to-25 removal, multi-page filtered matches, zero-match pages, rapid query/status/account changes with delayed old totals, stable fixed-set traversal and grid/list membership, using the T068 family without new navigation. (Depends: T071; FR-012–FR-013, FR-019–FR-020; US3/AC1/AC4/AC5, AE-004/AE-006, SC-003; F02/F06/F11/F23/F28; W, B; partial.)

- [x] T073 HIGH — F13: Replace unsupported current acceptance claims with complete, source-matched verification in `specs/008-bookmarks-ratings-library/evidence.md`, `README.md` and `PROJECT_REFERENCE.md` after T061–T072, preserving historical evidence as dated records. Evidence: evidence.md T036/T037/T038/T051/T060 claims consumer generation/denial protection and whole-feature PASS, but hooks.test.tsx:283–343 only invokes detached access helpers, :237–260 asserts invalidateQueries rather than an actual readback, and no test proves newer identical-data denial recovery, same-account remount fencing or last-page recovery. PROJECT_REFERENCE.md's P06 test section likewise claims stale-reply fencing/denial recovery; T042 records an unapproved pager substitution. Complete each preceding task's real-boundary regressions, apply production/test/docs/React and same-rule reviews, run the critical suites shuffled with seed 4204 in five fresh processes and the manifest-backed focused/shared plus sequential forced full exit commands from quickstart, then rebuild and repeat the complete admitted persisted browser journeys. Include both content families, two accounts/visitor, immediate entry/focus freshness, pending/unmount/late replies, failure/unknown/readback retry, withdrawal/restore, pagination collapse, real covers, keyboard/focus/status/alert, 320px/wide RTL and reduced motion; capture before/after evidence separating admitted functional corrections from styling drift. Append a superseding exact-source backend/phase verdict, results, warnings and fresh/cached/unperformed boundaries; keep accepted spec/plan/checklist/old task content/pointer unchanged. Local HTTP production-build evidence must not become HTTPS, physical-device, deployment/recovery or release approval, and the existing out-of-scope navigation notification fixture stays separately recorded. Missing execution or any mandatory finding keeps both affected gates open. (Depends: T072; FR-019–FR-027, AE-006–AE-009, SC-001–SC-008; constitution VII/IX; testing/code-review and docs-guard Rules 3/4/6; W, B, X; partial.)

### Handoff and stop

The first dependency-safe remediation is **T061**. The explicit order is
**T061 → T062 → T063 → T064 (renewed backend gate) → T065 → T066 → T067 →
T068 → T069 → T070 → T071 → T072 → T073**. No parallel markers are assigned to
shared source/evidence writers. This is internal Phase 5 of roadmap P06, never P07.

A future owner request may invoke `speckit-implement PHASE_ID=P06 TASK_SCOPE=T061`
under the OPERATING CONTRACT. That recommendation supplies no execution authority
now. CONVERGE ends with 13 open remediation tasks and no code repair, test/build/
formatter/generation, pointer/checklist change, commit/push or external action.
No remediation has been executed.

## Phase 6: Convergence

**Date**: 2026-11-03. **Roadmap phase**: P06, Bookmarks, Ratings, Library,
and Dashboard Basics. **Feature**: `specs/008-bookmarks-ratings-library`.
**Command**: CONVERGE only. Reviewed HEAD
`9077f7c2c670e0601a40ddf2d00630677687e1a5` together with the current
tracked/untracked implementation and recorded T061–T073 remediation.

The selected pointer and the non-persisting prerequisite resolver agree with P06.
The constitution is populated and ratified at 2.4.0. The whole-roadmap, all nine
engineering-guide and accepted spec/plan/research/model/contract/quickstart reads
from this conversation were reused only after their current byte hashes matched;
the applicable rules, source, callers and new evidence were revisited. The P06
exception and OD-001–OD-003 remain accepted within their recorded scope.
No extension hooks are installed.

### Findings and dispositions

This audit does not repeat resolved work: the request/body/query guards, private
Vary, named service results, mapper extraction, detached backend-rule removal,
deterministic service race cases, shared pagination family, first-load error,
zero-stale-time reads, matching count and out-of-range recovery are present.
Their original IDs and completed markers remain historical records. T074–T080
cover specific residual defects or new regressions, rather than regenerating
T061–T073 or redoing completed foundations.

- **G1 — CRITICAL, contradicts; contract agreement.** The shared parser now
  emits 413/PAYLOAD_TOO_LARGE and the library HTTP test asserts 413, but the
  library OpenAPI response sets omit 413, the shared common error vocabulary
  omits the code and the web classifier treats 413 as an uncertain command.
  Removal still reaches recoverWriteFailure and can emit
  LIBRARY_WRITE_CONFLICT/409, while its OpenAPI test explicitly forbids 409.
  Constitution III, FR-022 and B05/B12/B31 remain unmet.
- **G2 — CRITICAL, missing; preserved server rendering.** The two subscriptions
  at `apps/web/src/features/library/hooks/library.hooks.ts:115` and :125 pass
  no third getServerSnapshot argument. They are reached from the public
  StorySidebar through PublicWorkDetails, including anonymous server renders.
  The installed Next/React renderer explicitly throws for that omission and
  falls back to client rendering. The existing public-catalog access hook
  supplies a stable server snapshot. This is a source-confirmed framework
  contract violation, not a freshly executed SSR/browser reproduction.
- **G3 — CRITICAL, partial; actual session isolation.** Private query keys still
  omit account/session scope. The gate returns only a boolean, accepted values
  are returned directly and isLibraryReadCurrent is used only by tests.
  Therefore an already cached personal result can survive a current-session
  change even though an old in-flight success is now fenced. There is no
  access-owner auth-lifecycle subscription to mask/remove it or refresh cached external-store
  snapshots. Conversely, librarySessionScope uses dataUpdatedAt, so an ordinary
  same-account session GET changes the purported session generation and can
  clear denial/reset a pending guard. Ticket checks alone do not satisfy
  FR-002/FR-021 or plan R7.
- **G4 — CRITICAL, partial; denial ordering and authority.** A failed GET records
  denial without its issued ticket, against whichever session is current at
  failure. A stale account/resource failure can therefore deny newer work.
  observeLibraryDenial returns early for an already denied scope, so a second
  denial cannot fence a recovery GET already in flight. Successful stable-ID
  reads are accepted without checking available versus unavailable/unknown.
  Known command denials and public aggregate failures never enter the access
  owner, and consumers do not connect account/public-parent/relation scopes.
  This leaves FR-016/FR-021 and F08/F27 only partially implemented.
- **G5 — CRITICAL, partial; command settlement and readback.** Command callbacks,
  state updates and invalidations continue after scope changes and ignore a
  rejected settleLibraryCommand result. The guard compares only captured
  generation/session values, not the current client authority. Readback uses a
  separate unfenced fetchQuery that can reuse an older in-flight GET, catches
  every failure as failed and never exposes a retry action. After failed
  readback, the uncertain guard remains locked across remount; ordinary GET
  success cannot release it. The successful readback path also invalidates the
  entire library root. FR-007/FR-020/FR-021 and F20/F24 remain unmet.
- **G6 — HIGH, partial; user-visible recovery.** LibraryCard consumes only denied
  and uncertain flags, so validation/conflict/rate-limit messages are still
  dropped. Sidebar read failures and background list failures show text without
  a deliberate retry; unknown commands have no check-state action. Sidebar's
  persistent save message masks newer remove/rating messages, every outcome
  uses informational status semantics and successful removal can discard the
  focused card. Search can exceed the 100-character contract, replace the
  toolbar with an error and leave no way to edit/reset the invalid selection.
  These are current FR-020/FR-026 gaps inside the admitted surfaces.
- **G7 — HIGH, partial; acceptance evidence.** The current tests prove several
  helper transitions and guard behaviors but not the rendered cached-data,
  repeated-denial, session-refresh, failed-readback recovery or SSR scenarios
  above. Invalidation spies do not prove active observers reconcile. The T073
  browser table at `specs/008-bookmarks-ratings-library/evidence.md:1881`
  records 34 saved with 33 illustrated, 1 text and 1 unavailable, which sums
  to 35 and cannot pass the shared totals invariant. Passing local command
  records remain reused evidence, not proof that these current gaps are closed.

**Inventory**: FR-001–FR-027, SC-001–SC-008, 26 acceptance scenarios, R1–R8,
nine constitutional principles and all 73 existing tasks. AE-001–AE-009 were
assessed as implementation obligations; AE-010 is historical SPECIFY work.
**Counts**: 7 findings; 1 contradicts, 1 missing, 5 partial, 0 unrequested;
5 CRITICAL and 2 HIGH.

### Engineering review and execution boundary

- **Backend owners / B01–B16/B20/B22/B23/B25–B29/B31–B36/B40/B43/B45–B54:**
  inspected current library services/controller/routes/queries/mappers/errors,
  app/parser/logger/OpenAPI boundaries and relevant integration tests. B33's
  top-level imports-plus-exported-class restriction passes static inspection in
  the three service/controller files. Projection/error/query ownership and the
  additive database invariants remain present; G1 blocks contract/backend
  acceptance until the reachable error protocol is reconciled.
- **Frontend / F01–F06/F08–F11/F19–F21/F23–F31:** inspected the complete library
  lifecycle/model/API owners and library/sidebar/dashboard consumers, plus
  immediate public-detail/access/pagination/auth callers. G2–G6 block lifecycle,
  rendering, authority, recovery and truthful-state acceptance. Source inspection
  confirms the restored pagination family; unchanged CSS/routes and retained
  screenshots are limited preservation evidence, not a new browser pass.
- **Code/test/docs/React/UI skills:** applied the previously read
  `clean-code-guard`, `test-guard`, `docs-guard`,
  `vercel-react-best-practices` and `ui-ux-pro-max` in review-only mode.
  Code review traced actual error/continuation ownership and avoided arbitrary
  function-size or abstraction demands. Test review distinguished real observer
  outcomes from helper/invalidation assertions. Docs review found the impossible
  recorded total and unsupported lifecycle claims. React review checked the
  installed server/client guide and renderer implementation, rather than assuming
  a client component skips server rendering. UI review applied only admitted
  feedback/recovery/keyboard requirements, without design-system changes.
- **Capability N/A:** B17/B19/B30/B37/B38/B41/B42/B44 and F07/F12–F18/F22 add
  no new credential issuance, bot form, external provider, versioned editor,
  current-child replacement, legacy conversion, device or immutable-event work.
  Existing auth, private media and later-phase boundaries remain regression
  obligations, not new P06 product scope.

**REQUIREMENTS: BLOCKED. ENGINEERING STANDARDS: BLOCKED.**
T073's whole-phase PASS is insufficient for the reviewed source. No old marker or
evidence entry is rewritten by this result. Recorded local PostgreSQL, HTTP,
five seeded web processes, full checks and production-build journeys were read,
not rerun or certified as fresh. No test, build, formatter, generation, browser
journey, migration, repair, pointer/checklist edit or external action ran here.

### Remediation tasks

The task order first restores and re-accepts the affected backend contract, then
corrects the dependent frontend. Each task includes its actual boundary tests and
applicable guards during a separately authorized IMPLEMENT. Source line numbers
below identify this audit's observations; later corrections may move them.

- [x] T074 CRITICAL — G1: Reconcile the reachable library error protocol across `apps/api/src/infrastructure/openapi/openapi.ts`, `apps/api/src/infrastructure/openapi/openapi.test.ts`, `apps/api/src/library.integration.test.ts`, `packages/contracts/src/http/http.schema.ts`, `apps/web/src/features/library/model/library.errors.ts` and `apps/web/src/features/library/api/library.api.test.ts`. Evidence: the HTTP suite at :886–902 expects the new 413, while libraryReadErrors/libraryWriteErrors/libraryPublicErrors omit it; the new stable code is absent from the shared vocabulary; libraryCommandOutcome treats 413 as unknown. The DELETE documentation uses libraryWriteErrors and its test forbids 409, although `apps/api/src/modules/library/library.service.ts` removal invokes the same conflict classifier as save/rating. Keep truthful parser statuses, represent the known permanent rejection consistently, and document/test every reachable operation/HEAD failure, including removal conflict and applicable pre-parser/CORS failures, without weakening current auth/CSRF/no-store/Vary/privacy behavior or inventing unreachable statuses. Record the bounded compatibility decision and renewed backend requirements/standards acceptance in `specs/008-bookmarks-ratings-library/evidence.md` after focused real Express/PostgreSQL, shared contract, logger/error/OpenAPI, type/lint and affected regressions pass. Preserve accepted spec/plan, publication rules and migration history. (Depends: T073; constitution III/IX; FR-022–FR-024, FR-027, AE-001/AE-005/AE-009; B05/B12/B31/B32/B46/B48/B54, F19/F25; C, A, W; contradicts.)

- [x] T075 CRITICAL — G2: Restore server-render compatibility for `useLibraryCommandGuard` and `useLibraryAccess` in `apps/web/src/features/library/hooks/library.hooks.ts`, with safe initial snapshots owned by `apps/web/src/features/library/hooks/library.access.ts` or the existing feature model. Evidence: hooks.ts:115–128 omits getServerSnapshot in both useSyncExternalStore calls; the installed `apps/web/node_modules/next/dist/compiled/react-dom/cjs/react-dom-server.node.production.js` rejects that exact omission, and the public `apps/web/src/features/story/components/StorySidebar/StorySidebar.tsx` calls the hooks during public-detail prerender. Follow the existing `apps/web/src/features/public-catalog/hooks/public-catalog.hooks.ts` snapshot pattern with deterministic non-authorizing server values, stable hydration and no personal data in public HTML/metadata. Add meaningful server-render/hydration regressions in `apps/web/src/features/story/components/StorySidebar/StorySidebar.test.tsx` and `apps/web/src/features/public-catalog/components/PublicWorkDetails.test.tsx`, then verify both Work families in the production browser/build with server/client diagnostics and initial HTML, without a client-only bailout or warning suppression. Do not edit dependency/generated renderer files, change routes or redesign. (Depends: T074; constitution I/VI; FR-023, FR-025–FR-027, SC-007, AE-007/AE-008; plan Target runtime and framework intake; F01/F04/F30/F31; W, B; missing.)

- [x] T076 CRITICAL — G3: Complete real session isolation in `apps/web/src/features/library/hooks/library.access.ts`, `apps/web/src/features/library/hooks/library.hooks.ts`, `apps/web/src/features/library/model/library.keys.ts` and `apps/web/src/features/library/model/library.state.ts`, consuming the existing `apps/web/src/features/auth/hooks/auth.hooks.ts` lifecycle rather than creating another auth store. Evidence: access.ts:110–116 uses the auth query's dataUpdatedAt as session identity; :219–222 returns a cached snapshot that is not refreshed on auth changes. Private keys and the enabled-only gate have no session scope, and the current-value predicate has no production consumer, so existing cached data is not hidden when the actor changes. Subscribe once per QueryClient to actual identity loss/removal/replacement and same-user logout/login, maintain a stable generation across ordinary same-account GET/cache refresh, partition or synchronously withhold obsolete private data, and make mounted/unmounted access/command snapshots reflect the current scope. Test already-loaded nonempty A data changing to B/null, same-user re-login, passive expiry, session refresh while a command/denial is pending, cache writes and independent clients through actual mounted hooks/sidebar/dashboard in `apps/web/src/features/library/hooks/library.hooks.test.tsx`, `apps/web/src/features/story/components/StorySidebar/StorySidebar.test.tsx` and `apps/web/src/features/workspace/components/DashboardOverview/DashboardOverview.test.tsx`. Assert rendered absence and request ownership, not only rejection of a late helper value; preserve public aggregate independence and central auth behavior. (Depends: T075; constitution II/IV/VI; FR-001–FR-002, FR-020–FR-023, AE-006, SC-006; plan R7 and Responsibility and integration rules; F01/F03/F06/F24/F26/F27; W; partial.)

- [x] T077 CRITICAL — G4: Finish ticket-ordered, authority-specific denial and recovery in `apps/web/src/features/library/hooks/library.access.ts`, `apps/web/src/features/library/hooks/library.hooks.ts`, `apps/web/src/features/library/model/library.errors.ts` and `apps/web/src/features/story/components/StorySidebar/StorySidebar.tsx`, bridging the existing `apps/web/src/features/public-catalog/hooks/public-catalog.access.ts` boundary where required. Evidence: the GET catch at hooks.ts:85–87 records an error without its ticket; observeLibraryDenial at access.ts:185–198 stamps the current session and skips subsequent denials; every successful stable-ID object clears denial even when unavailable/unknown. Command 401/403/404/409 outcomes and public-rating failures do not publish corresponding access outcomes. Accept/ignore failures by their dispatched session/resource/order, advance the barrier for every relevant newer denial, and require a newer matching eligible GET for recovery; cache/reset/remount/old results and unrelated parent/child/resource success must not recover it. Apply account versus CSRF-command versus public-parent versus relation semantics from the actual contract, keep current unknown/unavailable facts visible only in their allowed projection and preserve owned removal without granting creation. Guard actual handlers, including the saved/removal branch. Extend real observer/component cases in `apps/web/src/features/library/hooks/library.hooks.test.tsx`, `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.test.tsx` and the existing sidebar/dashboard tests for old-session rejection after a new GET, repeated denial during recovery, identical-data eligible recovery, unavailable/unknown responses, public withdrawal and independent clients/scopes. (Depends: T076; constitution II/IV/VI; FR-003, FR-015–FR-016, FR-020–FR-023, AE-005/AE-006, SC-004/SC-006; F04/F08/F19/F24/F27; W; partial.)

- [x] T078 CRITICAL — G5: Complete command completion and explicit readback recovery in `apps/web/src/features/library/hooks/library.hooks.ts`, `apps/web/src/features/library/hooks/library.access.ts` and `apps/web/src/features/library/model/library.state.ts`. Evidence: hooks.ts:280–289 ignores settlement rejection and always publishes confirmation/callbacks; :233–247 bypasses the read ticket/authority path and collapses denial/cancellation/transient failure; :334–352 leaves the shared guard uncertain with no retry entry point, and :359 invalidates libraryKeys.all(). Check current session, Work/view identity and command generation before every continuation, invalidation, state update or callback; settlement rejection must have no effect on a newer scope. Reconcile an uncertain command through a fresh matching post-settlement stable-ID dispatch, not a reused pre-command in-flight GET, with explicit eligibility and scoped reconciliation. Expose a guarded read-only retry that can recover a failed readback across remount, and let only its matching authoritative outcome release uncertainty; never replay writes or infer authorship from matching state. Define the known-conflict refresh path before another eligible action and retain unrelated scopes. Extend `apps/web/src/features/library/hooks/library.hooks.test.tsx` and owning sidebar/library tests for old-session and Work changes during success/failure/readback, ignored old callbacks, a new guard already claimed, earlier in-flight GET, matching/different/newer-score results, failed readback followed by successful explicit retry, denial and independent clients. (Depends: T077; constitution IV/VI; FR-006–FR-007, FR-009, FR-017, FR-020–FR-021, US1/AC5, US2/AC6, AE-006, SC-006; F05/F09/F19/F20/F24/F27; W; partial.)

- [x] T079 HIGH — G6: Finish admitted error/retry/announcement/focus behavior in `apps/web/src/features/library/components/LibraryScreen/LibraryCard.tsx`, `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.tsx`, `apps/web/src/features/library/components/LibraryScreen/LibraryToolbar.tsx`, `apps/web/src/features/story/components/StorySidebar/StorySidebar.tsx` and `apps/web/src/features/library/model/library.presentation.ts`, using T077/T078 authority/recovery APIs. Evidence: LibraryCard still renders only denied/uncertain flags instead of known failure messages; Sidebar's save-first message selection can hide a later remove/rating failure; sidebar/background read failures expose no deliberate retry; unknown writes expose no check-state action. The search field accepts input beyond the shared bound and its failed selection can remove the editing toolbar. Render the current operation's safe outcome, appropriate alert versus informational status, pending/readback state and actionable read recovery inside existing admitted surfaces; permit correcting/resetting invalid input without a reload, preserve unknown truth and the guard, and restore useful focus when removal unmounts its initiating card. Use the contract's bounds without silent normalization that changes the requested selection. Extend the existing `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.test.tsx`, `apps/web/src/features/story/components/StorySidebar/StorySidebar.test.tsx` and `apps/web/src/features/workspace/components/DashboardOverview/DashboardOverview.test.tsx` at their owning component paths for card 400/409/429, sequential mixed command outcomes, failed readback retry, first/background/public/personal read retry, overlong search recovery, undo failure/success and actual keyboard focus/announcements. No new page, destination, dialog or redesign is authorized. (Depends: T078; FR-007, FR-012, FR-020–FR-021, FR-025–FR-026, AE-006/AE-007, SC-007; F02/F06/F19/F20/F28/F29/F31; W, B; partial.)

- [x] T080 HIGH — G7: Append source-matched corrective acceptance evidence in `specs/008-bookmarks-ratings-library/evidence.md` and reconcile implemented claims in `README.md` and `PROJECT_REFERENCE.md` after T074–T079. Evidence: T073 claims complete session/denial/readback behavior, but current tests do not exercise the remaining rendered scope/recovery/SSR cases; the browser total at evidence.md:1881 is 34 while its subtotals sum to 35. Preserve dated history and correct the claim with an explicit superseding record backed by actual responses/captures, not guessed replacement numbers. Run the preceding real-boundary regressions and matching code/test/docs/React reviews, five fresh critical async processes with seed 4204, affected shared checks and the manifest-backed current full exit sequence from `specs/008-bookmarks-ratings-library/quickstart.md`. Rebuild before browser claims; exercise both Work families and visitor/two-account sessions, initial server HTML/hydration diagnostics, already-cached account changes, ordinary auth refresh during denial/pending work, repeated/stale denials, unknown readback failure and explicit recovery, actual active-query reconciliation and keyboard/320px/wide/RTL/reduced-motion preservation. Use real QueryClients and intended HTTP-boundary control, not invalidation/helper spies as end-to-end proof. Record exact reviewed source identity, actual commands/exit codes, fresh versus cached reuse, warning/error sources, artifact paths and separate backend/requirements/engineering/phase verdicts; absence of required execution remains blocked. Keep accepted spec/plan/checklist/old task content/pointer untouched and preserve P07, the recorded navigation-fixture boundary and all release-only obligations. (Depends: T079; FR-019–FR-027, AE-001/AE-006–AE-009, SC-001–SC-008; constitution VII/IX; code-review/testing and docs-guard accuracy rules; C, D, A, W, B, X; partial.)

### Handoff and stop

**First dependency-safe remediation: T074.** Order:
T074 (contract and renewed backend gate) → T075 → T076 → T077 → T078 → T079 →
T080. No parallel writers are assigned to shared lifecycle/component/evidence files.
This is internal Phase 6 of P06, not roadmap P07.

Recommended later scope: `speckit-implement PHASE_ID=P06 TASK_SCOPE=T074`,
with the OPERATING CONTRACT and requirements-review preflight. This recommendation
does not execute IMPLEMENT. The current result is seven open remediation tasks;
only this convergence section is appended and no repairs are performed.

## Phase 7: Convergence

**Date**: 2026-11-03. **Roadmap phase**: P06, Bookmarks, Ratings, Library,
and Dashboard Basics. **Feature**: `specs/008-bookmarks-ratings-library`.
**Command**: CONVERGE only. Reviewed HEAD
`9077f7c2c670e0601a40ddf2d00630677687e1a5` and the current tracked/untracked
implementation after T074–T080 were marked complete.

The pointer, selected spec and previously executed non-persisting prerequisite
resolution agree. Constitution 2.4.0 is populated and ratified. The full-roadmap,
nine engineering-guide and accepted design reads from this conversation were
reused after their bytes matched, with relevant rules, current source, callers,
tests and T074–T080 evidence revisited. No extension hooks are installed.
An intake-to-pre-append comparison of 1,204 nonignored tracked/untracked files
found no changed bytes. The only authorized mutation is this appended section.

### Findings and dispositions

The reachable error vocabulary/OpenAPI correction, stable SSR snapshots,
session-scoped private keys and unchanged-account refresh behavior are present.
The earlier request guards, mapper/class ownership, persisted ordering, shared
pagination and truthful count/out-of-range corrections remain present. These
findings address residual paths, not copies of resolved tasks.

- **H1 — CRITICAL, partial; session lifecycle.** `useLibrarySession` at
  `apps/web/src/features/library/hooks/library.hooks.ts:78–99` calls
  `adoptLibraryIdentity` during render. `library.access.ts:125–225` stores the
  resulting identity/scope without an auth-query lifecycle subscription.
  A logout/cache removal and same-account login while library hooks are unmounted
  can therefore reuse the former epoch; checking the account ID at settlement
  cannot distinguish those sessions. Notifications also originate during render.
- **H2 — CRITICAL, partial; denial scope and ordering.**
  `library.access.ts:339–360` skips an already denied session, retaining an older
  barrier and denial kind after another command denial; account publication covers
  only the supplied Work scope, list and summary. GET account denial at :311–331
  affects only its immediate scope. `StorySidebar.tsx:131–142` ignores a relation
  denial, while the conflict path releases its guard before refreshing. A newer
  command denial can consequently be cleared by an already dispatched read, and
  other account-dependent controls can remain actionable.
- **H3 — CRITICAL, partial; command ownership.**
  `library.hooks.ts:526–555` retries using whichever guard generation is current,
  without claiming a readback operation or refusing a live write; it reads the
  identity after the await. The sidebar check-state action remains available
  during another command. A retry from an older uncertain save can settle a newer
  pending rating. The uncertain continuations at :468–514 ignore settlement
  rejection, and returned hook-local state at :578–584 is not fenced by Work or
  session, so obsolete pending/outcome state can survive a scope change.
- **H4 — HIGH, partial; authoritative absence.**
  `library.hooks.ts:307–310` treats every non-available readback as ineligible.
  `apps/api/src/modules/library/library-read.service.ts:69–87` intentionally
  returns `unknown` with null relations when neither relation exists and
  `unavailable` for owned relations after withdrawal. A lost successful removal
  of the last relation, or an uncommitted first save, therefore remains locked
  even after successful readback and repeated check-state requests. Personal
  outcome knowledge and permission to create are different obligations.
- **H5 — HIGH, partial; affected-view reconciliation.**
  `library.hooks.ts:321–335` refreshes only ID/slug state after uncertain readback.
  The broader list/summary/public-rating invalidation at :593–620 is reached only
  after an acknowledged API response. A committed write whose response was lost
  can leave its mounted library list, dashboard summary or public rating stale
  after its current personal state has been established.
- **H6 — HIGH, partial; usable recovery.** The shared guard carries flags but not
  the current outcome/message. A sidebar remount during unresolved uncertainty
  starts with null local messages; `StorySidebar.tsx:115–124` filters them out,
  hiding check-state recovery while commands remain guarded. The undo surface
  at `LibraryScreen.tsx:199–230` displays uncertainty but never exposes
  `undo.retry`. Public aggregate and retained dashboard refresh failures likewise
  display text without deliberate read retry. Old removal/undo notices are not
  bound to the session that produced them.
- **H7 — HIGH, partial; source-matched acceptance.** T076–T080 record real passing
  executions but claim broader lifecycle/recovery completion than these cases
  establish. The same-account test at `library.hooks.test.tsx:399–407` manually
  calls identity adoption rather than observing auth-cache removal; the pending
  session-change case at :443–474 asserts only the guard, not the rendered
  command state. The readback refresh case at :986–1022 checks invalidation keys,
  without affected consumers. T076 additionally claims the installed QueryCache
  has no subscribe API, but query-core 5.101.4's `QueryCache extends Subscribable`
  inherits `subscribe` from `src/subscribable.ts:8`; the existing public access
  owner already uses it. Preserve the dated record and explicitly correct that
  technical claim instead of using it to waive the accepted lifecycle design.

### Rule, owner and evidence coverage

- **Backend/contracts/data/security; constitution II–V/IX; B01–B16, B20, B22,
  B23, B25–B29, B31–B36, B40, B43, B45–B54.** Revisited library protocol,
  error definitions, HTTP tests and stable-ID read service; reused the matching
  broader migration/query/mapper/service/authority review and recorded T074
  whole-backend execution. The 413/503 vocabulary, removal 409 and safe 500 code
  now agree. LibraryService, LibraryReadService and LibraryController retain
  imports plus their exported class at top level under B33. No new backend
  remediation is identified; acceptance evidence is reused, not freshly executed.
- **Frontend ownership/access/cache; constitution II/IV/VI; F01–F06, F08–F11,
  F19–F21, F23–F31.** API/model/hook/component dependency direction and the existing
  transport/React Query stack are retained. H1–H6 block lifecycle, authority,
  command sequencing, reconciliation and recovery. Code-style/clean-code review
  found incorrect state ownership and asynchronous continuation checks, not a
  reason for arbitrary file splitting or speculative abstraction.
- **Presentation/design; constitution VI and OD-001–OD-003.** Reviewed current
  library/sidebar/dashboard markup and reused recorded RTL, responsive, focus
  and reduced-motion captures. No new styling, route, layout, dialog or product
  destination is proposed. H6 requires minimum functional feedback/retry inside
  the admitted surfaces; this read-only audit did not repeat browser verification.
- **Tests/documentation; constitution VII; testing/code-review guides.** Applied
  test-guard to actual hook/component/HTTP cases and docs-guard to evidence and
  reference claims. Real QueryClients and network-boundary doubles are present,
  but helper-only epoch assertions and invalidation spies miss H1–H6. H7 keeps
  overall acceptance open. No assertion weakening, synthetic success or omitted
  scenario may be substituted for the required real-boundary verification.
- **Capability N/A.** B17/B19/B30/B37/B38/B41/B42/B44; F07/F12–F18/F22:
  no new credential issuance, bot/provider/device flow, versioned editor,
  historical conversion or immutable event is introduced. Existing auth/media
  remain regression boundaries.

Review-only skills applied: `clean-code-guard`, `test-guard`, `docs-guard`,
`vercel-react-best-practices` and `ui-ux-pro-max` within repository preservation
rules. The documentation appended here was checked against source definitions,
paths, manifest commands and the task graph; no application guard pass is claimed.

**Inventory**: 27 functional requirements, 8 success criteria, 26 story acceptance
scenarios, 8 plan decisions, 9 constitutional principles and 9 runtime acceptance
gates; AE-010 remains historical SPECIFY evidence. **Findings**: 7 partial,
0 missing, 0 contradicts, 0 unrequested; 3 CRITICAL, 4 HIGH.
**REQUIREMENTS: BLOCKED. ENGINEERING STANDARDS: BLOCKED.**

### Required remediation tasks

All tasks below remain unchecked. Keep T001–T080, their completed markers,
accepted artifacts/checklists and the feature pointer unchanged. Retain the
source-matched T074 backend gate before dependent frontend work; if a remediation
requires a shared/backend change, complete and renew that whole backend gate
first. Use the existing command families only in a separately authorized IMPLEMENT.

- [x] T081 CRITICAL — H1: Observe the real auth-query lifecycle in `apps/web/src/features/library/hooks/library.access.ts` and `apps/web/src/features/library/hooks/library.hooks.ts`, using the existing `apps/web/src/features/auth/hooks/auth.hooks.ts` lifecycle as the authority. Evidence: identity adoption occurs only during library renders; sessionFor/librarySessionScope retain the former epoch through an unobserved cache removal and same-account login. Establish one deduplicated, correctly cleaned-up QueryClient lifecycle observer that advances the epoch on identity loss/change and auth-query removal even with every library hook unmounted; preserve the epoch through an ordinary same-account refresh. Use the installed query-core subscription API, remove render-time access notifications, and fence reads/commands against the current epoch without storing credentials or creating another auth store. Extend `apps/web/src/features/library/hooks/library.hooks.test.tsx` with real auth-cache clear/removal, unmounted logout/login of the same account, old deferred reads/writes, ordinary refresh and independent clients; assert actual query data, callbacks and rendered command eligibility, not manual adoption alone. (Depends: T080; constitution II/IV; FR-002, FR-020–FR-021; AE-006, SC-006; plan R7/lifecycle subscription; F01/F03/F24/F27; W; partial.)

- [x] T082 CRITICAL — H2: Complete denial publication, barrier advancement and consumer enforcement in `apps/web/src/features/library/hooks/library.access.ts`, `apps/web/src/features/library/hooks/library.hooks.ts`, `apps/web/src/features/library/model/library.errors.ts`, `apps/web/src/features/story/components/StorySidebar/StorySidebar.tsx`, `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.tsx` and `apps/web/src/features/workspace/components/DashboardOverview/DashboardOverview.tsx`. Evidence: publishLibraryDenial skips every already denied scope, can retain a relation kind after an account denial, and targets only three scopes; GET account denial affects only its immediate scope; sidebar canCreate ignores relation denial. Make every current denial advance the matching recovery barrier and preserve the stronger applicable authority kind; project current-account denial to its account-dependent personal consumers and Work/parent denial to its actual dependent ID/slug scopes without affecting unrelated public resources or clients. Recheck these denials in actual handlers. A relation conflict must block a contrary write until a newer matching eligible authoritative read reconciles it; cache writes, remount and a GET dispatched before a repeated command denial must not reopen access. Keep CSRF/cross-origin 403 a rejected request rather than account suspension, and retain eligible owned unavailable-bookmark removal. Add actual hooks/sidebar/library/dashboard regressions in their existing test files for repeated command denial with a recovery GET pending, relation-to-account denial, GET-originated account denial across personal consumers, independent resources/clients and newer identical eligible recovery. (Depends: T081; constitution II/VI; FR-015–FR-016, FR-020–FR-021; AE-005/AE-006, SC-004/SC-006; F04/F08/F09/F19/F27; W; partial.)

- [x] T083 CRITICAL — H3: Make every command and readback retry retain its own session/Work/generation authority in `apps/web/src/features/library/hooks/library.access.ts` and `apps/web/src/features/library/hooks/library.hooks.ts`. Evidence: retry takes the current guard generation without claiming it, can settle another pending write, captures identity after readback, and uncertain continuations ignore settleLibraryCommand rejection; conflict settlement releases the guard before reconciliation. Give readback/retry an explicit owned lifecycle that deduplicates concurrent checks, refuses to release a live or newer command and survives remount. Capture authority before awaits and revalidate after every await before state updates, callbacks, invalidation or guard release; stop obsolete continuations. Scope the hook's returned pending/outcome state to its current session/Work instead of retaining a previous scope's useState value; hold conflict reconciliation before another eligible write. Move acknowledgement-driven reconciliation behind the same ownership check rather than running it inside an unchecked command wrapper. Extend `apps/web/src/features/library/hooks/library.hooks.test.tsx` and `apps/web/src/features/story/components/StorySidebar/StorySidebar.test.tsx` with an old uncertain save's retry during a deferred newer rating, repeated rapid checks, delayed conflicting readback, Work/account changes and obsolete unknown callbacks. Assert no competing network write, no release of a newer guard and usable new-scope controls; never replay a mutation. (Depends: T082; constitution IV/VI; FR-006–FR-007, FR-009, FR-020–FR-021; US1/AC5, US2/AC6, AE-006; F05/F09/F20/F24/F27; W; partial.)

- [x] T084 HIGH — H4: Separate authoritative personal outcome knowledge from creation eligibility in `apps/web/src/features/library/hooks/library.hooks.ts` and `apps/web/src/features/library/model/library.state.ts`, keeping the current access rules in `apps/web/src/features/library/hooks/library.access.ts`. Evidence: readAuthoritativeLibraryState rejects every non-available response although `apps/api/src/modules/library/library-read.service.ts` deliberately returns unknown/null relations after removal of the last owned relation and unavailable for retained withdrawn relations. Accept a fresh, matching, current-session unknown or unavailable personal state as knowledge of current bookmark/rating state and settle only its owned uncertainty; do not clear a publication/access denial or grant create/undo/rating eligibility from that response. Obtain a newer eligible slug/parent read for a creation surface when required, retain permitted owned unavailable removal, and keep genuinely failed/denied readback unknown with guarded read retry. Add contract-faithful cases in `apps/web/src/features/library/hooks/library.hooks.test.tsx` and `apps/web/src/features/story/components/StorySidebar/StorySidebar.test.tsx` for a committed removal of the last unrated bookmark, an uncommitted first save, a different/newer authoritative rating and withdrawal; assert current truth without attributing the earlier command, no permanent lock after successful absence readback, no automatic write and no unknown-state creation permission. (Depends: T083; FR-003, FR-006–FR-007, FR-016, FR-020; US1/AC5, US2/AC6; plan stable-ID readback/R7; F04/F09/F19/F20/F27; W; partial.)

- [x] T085 HIGH — H5: Reconcile every affected active view after authoritative resolution of an uncertain command in `apps/web/src/features/library/hooks/library.hooks.ts` and `apps/web/src/features/library/model/library.keys.ts`. Evidence: refreshCommandScopes refreshes only ID/slug state, whereas acknowledged wrappers also invalidate bookmark lists, summary and the matching public rating aggregate; a lost response skips those wrappers' invalidation. Carry the command's changed domains through its owned readback/retry and refresh the affected current-session list/summary/relation domains for bookmark changes and summary/relation/matching public aggregate for rating changes, including valid absent/unavailable readbacks from T084. Keep unrelated Work/client/public domains untouched, fence obsolete reconciliation under T083 and preserve unknown authorship rather than emitting onConfirmed. In `apps/web/src/features/library/hooks/library.hooks.test.tsx` and the existing sidebar/library/dashboard test files, mount real observers, apply committed save/remove/undo/rating state at the network boundary and then lose the write response; prove visible list membership, counts, own score and aggregate converge after automatic readback and explicit read retry. Invalidation spies alone are insufficient. (Depends: T084; FR-007, FR-017, FR-020–FR-021; US1/AC5, US2/AC6, US5/AC2; AE-006/AE-007, SC-005; plan R7; F03/F04/F23/F24/F30; W; partial.)

- [x] T086 HIGH — H6: Make unresolved outcomes recoverable in the admitted presentation after remount and undo in `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.tsx`, `apps/web/src/features/library/components/LibraryScreen/LibraryCard.tsx`, `apps/web/src/features/story/components/StorySidebar/StorySidebar.tsx`, `apps/web/src/features/workspace/components/DashboardOverview/DashboardOverview.tsx` and the existing library hook/state/presentation owners. Evidence: shared uncertain flags have no message on sidebar remount, its commandOutcomes filter then hides all recovery; undo never renders undo.retry; aggregate and retained dashboard refresh failure have no deliberate retry. Expose the current owned outcome/recovery metadata from the existing command owner so only the latest matching operation is shown after remount, supply a guarded read-only check-state action for failed undo readback and sidebar uncertainty, and make these actions obey T083 during pending work. Bind removal/undo notices to their originating session/Work and retire obsolete notices on scope change. Provide deliberate retry for aggregate and dashboard background-read failure through the existing admitted feedback family. Preserve known failure alert/status semantics, keyboard focus, Arabic/RTL, current styling/layout and navigation; add no page, route or dialog. Extend the existing LibraryScreen, StorySidebar and DashboardOverview test files with actual remount, uncertain undo/readback failure then retry, pending-check deduplication, account change and rendered retry/focus assertions; verify the admitted browser behavior during T087. (Depends: T085; FR-006–FR-007, FR-017, FR-020–FR-021, FR-025–FR-026; US1/AC5, US3/AC4, US5/AC4; OD-001–OD-003; F02/F05/F19/F20/F28/F29; W, B; partial.)

- [x] T087 HIGH — H7: Append a source-matched corrective acceptance record in `specs/008-bookmarks-ratings-library/evidence.md` after T081–T086 and reconcile current P06 claims in `README.md` and `PROJECT_REFERENCE.md`. Preserve T076–T080 as dated history and explicitly supersede their overbroad session/denial/guard/readback completion claims. Correct T076's false claim that installed QueryCache has no subscribe API against query-core 5.101.4's QueryCache/Subscribable source; describe the implementation actually verified. Complete the preceding real hook/component/observer cases, applying clean-code/test/docs/React and same-rule reviews with separate REQUIREMENTS and ENGINEERING STANDARDS verdicts. Run quickstart's manifest-backed affected checks, critical hook suite shuffled with seed 4204 in five fresh processes, and the required sequential forced full exit verification on the final source; record exact commands, exit codes, warnings and fresh/cached distinctions. Rebuild and perform the required admitted persisted browser journeys for both Work families and two accounts/visitor, including same-account logout/login with old work pending, actual current-scope controls, uncertain committed/uncommitted writes, unknown/unavailable readback, failed read retry, remount, denial/conflict recovery and affected-view reconciliation. Use controlled request/network boundaries to lose/delay responses; if a required scenario is unperformed, name it and keep the affected gate open rather than saying a browser cannot produce it. Retain RTL, 320px/wide, reduced-motion, keyboard/focus and existing media/publication preservation evidence; reuse unchanged backend acceptance only with an exact-source match and renew it first if shared/backend code changes. Preserve accepted spec/plan/checklists/old task text/pointer, P07 exclusion, navigation-fixture boundary and all HTTPS/device/proxy/release/deployment limits. (Depends: T086; FR-019–FR-027; AE-001/AE-006–AE-009, SC-001–SC-008; constitution VII/IX; testing/code-review and docs-guard Rules 1/3/4/6; W, B, X; partial.)

### Handoff and stop

**First dependency-safe remediation: T081.** Execute only after a later authorized
IMPLEMENT with requirements-review preflight. Dependency order:
**T081 → T082 → T083 → T084 → T085 → T086 → T087**.
No parallel writers are assigned to the shared lifecycle/component/evidence owners.
This is internal Phase 7 of roadmap P06; it does not authorize roadmap P07.

Recommended later scope: `speckit-implement PHASE_ID=P06 TASK_SCOPE=T081`.
CONVERGE stops with seven new open remediation tasks. No code repair, application
test/build/formatter/generation, browser journey, checklist/pointer change,
commit/push, deployment or external action ran during this audit.

## Phase 8: Convergence

**Date**: 2026-11-03. **Roadmap phase**: P06, Bookmarks, Ratings, Library,
and Dashboard Basics. **Feature**: `specs/008-bookmarks-ratings-library`.
**Command**: CONVERGE only. Reviewed HEAD
`9077f7c2c670e0601a40ddf2d00630677687e1a5` with the current tracked/untracked
implementation and recorded T081–T087 execution. All earlier task markers were
complete at intake; this audit does not treat those markers as acceptance.

The selected pointer/spec and the one non-persisting prerequisite resolution
agree with P06. Constitution 2.4.0 remains populated and ratified. The complete
roadmap, nine engineering guides, applicable root/web instructions and accepted
design reads from this conversation were reused after a current hash comparison
confirmed unchanged bytes; relevant source, rules, callers, tests and new evidence
were revisited. No extension hooks are installed. The auth lifecycle observer,
valid unknown/unavailable readback, broader automatic readback reconciliation,
remount-visible command messages and aggregate/dashboard retry are now present.
These are specific residual defects, not instructions to rebuild those fixes.

### Findings

- **J1 — CRITICAL, partial; denial routing and comparable ordering.**
  `apps/web/src/features/library/hooks/library.hooks.ts:124–133` still calls only
  `observeLibraryDenial` after a failed GET; `library.access.ts:445–470` updates
  only that scope, bypassing the new fan-out/stronger-kind owner. The account
  fan-out at :503–509 also skips already account-denied dependent scopes, so a
  repeated denial can leave their recovery GET barriers behind. Recovery at
  :397–425 uses scope.identity instead of the recorded stable Work association
  and compares one alias's local ticket count with another alias's local barrier.
  A fresh ID read numbered 2 cannot recover a slug barrier numbered 10 even when
  it was actually dispatched later; reverse timing can admit an older alias read.
  Newly inherited account denial at :152–155 leaves snapshot.denied false until
  another notification, allowing retained personal data/actions before recovery.
- **J2 — CRITICAL, partial; session retirement of command state/checks.**
  `library.access.ts:232–248` moves the guard to a new session but retains its
  outcome, message, uncertainGeneration and pending check. `libraryCommandState`
  derives uncertainty from the retained outcome, so account B can see account A's
  unresolved message even though the guard's uncertain flag was cleared.
  `runLibraryCheck` at :831–846 ignores its session argument and joins any check
  for that Work; callers consume status without validating the returned scope
  and generation. The test at `library.hooks.test.tsx:1157–1202` explicitly
  expects uncertainty to remain after the account changes, codifying the leak.
- **J3 — CRITICAL, partial; acknowledgement/conflict sequencing.**
  `library.hooks.ts:652–725` still invalidates inside the command wrappers before
  `useLibraryCommand` checks settlement authority. A stale acknowledgement can
  therefore start reconciliation even when its eventual settlement is rejected.
  The conflict path at :439–445 calls settle before :469–485 starts/finishes its
  refresh; settle clears pending. Sidebar canRemove at :130 ignores relation
  denial, and LibraryCard removal checks pending only. A second removal can be
  dispatched while conflict reconciliation is unresolved despite the comment
  claiming the guard stays held.
- **J4 — HIGH, partial; retry follows the caller instead of the operation.**
  Command snapshots share the latest outcome but store no command/change domain.
  `StorySidebar.tsx:107–114` reads three identical snapshots, sorts equal
  generations and selects the first entry, save.retry. After a lost rating whose
  first readback failed, explicit recovery therefore uses the bookmark hook's
  change domain at `library.hooks.ts:600–605`, leaving the matching public rating
  aggregate unrefreshed. The original command's lifecycle metadata must determine
  recovery domains, including after a remount.
- **J5 — HIGH, partial; recovery actions remain incomplete.**
  `LibraryScreen.tsx` renders undo.state.message but still never renders or calls
  undo.retry, contrary to the T086 evidence. A failed uncertain undo can remain
  guarded with no usable read retry. After successful readback, the guard's
  uncertain flag is false while the presented outcome remains uncertain;
  sidebar/card still offer check-state, but retry at hooks.ts:565–567 immediately
  returns. Historical unknown authorship and current readback-needed state must
  not produce an inert action.
- **J6 — HIGH, partial; acceptance exceeds current proof.** T082/T083/T086/T087
  claim propagated GET denial, retained conflict guards, scope-clean command
  messages and undo check-state behavior that the current source does not supply.
  Several new denial cases invoke helpers only; the obsolete-command case
  asserts the wrong new-account outcome. The lost-removal component case at
  `LibraryScreen.test.tsx:406–430` supplies available/null/null for a stable-ID
  read although the real service returns unknown when both relations are absent.
  T087 explicitly leaves same-account pending logout/login, denial/conflict
  recovery and pending unknown readback browser cases unperformed, but still
  declares the phase complete. Those remain required local acceptance work,
  distinct from its honestly unclaimed release-only boundaries.

### Review coverage and verdicts

**Inventory**: 27 FRs, 8 success criteria, 26 story acceptance scenarios, 8 plan
decisions, 9 constitutional principles and 9 runtime acceptance gates; AE-010
remains historical SPECIFY evidence. **Findings**: 6 partial, 0 missing,
0 contradicts, 0 unrequested; 3 CRITICAL and 3 HIGH.

- **Backend/contracts/data/security — constitution II–V/IX; B01–B16, B20, B22,
  B23, B25–B29, B31–B36, B40, B43, B45–B54.** All API/package source hashes
  still match the prior complete review. Reused the source-matched T074 backend
  evidence and earlier migration/transaction/HTTP/media review, with the
  stable-ID contract revisited for the readback fixtures. LibraryService,
  LibraryReadService and LibraryController retain their B33 class boundaries.
  No new backend gap is identified; no backend check was freshly executed here.
- **Frontend — constitution II/IV/VI; F01–F06, F08–F11, F19–F21, F23–F31.**
  Reviewed the full current access/hook owners and immediate library/sidebar/
  dashboard consumers, current tests and reference claims. API/model/hook/
  component direction remains intact; J1–J5 block access, lifetime, command
  sequencing, reconciliation and usable recovery. Code-style/clean-code review
  identifies unenforced ownership metadata and duplicated reconciliation paths
  with divergent authority checks; no arbitrary size or abstraction work is added.
- **Tests/docs/design — constitution VI/VII; code-review/testing/design guides.**
  Applied test-guard to actual QueryClient/helper/component assertions and
  docs-guard to T081–T087 and current README/PROJECT_REFERENCE claims.
  The installed React review retained the existing external-store/React Query
  stack. UI review is limited to admitted functional feedback and recovery;
  source changes introduce no new route or CSS owner. Browser presentation
  claims are recorded evidence only, not fresh visual/keyboard verification.
  J6 blocks phase acceptance; passing recorded suites do not waive J1–J5.
- **Capability N/A.** B17/B19/B30/B37/B38/B41/B42/B44 and F07/F12–F18/F22:
  no new credential issuance, bot/provider/device flow, versioned editor,
  historical conversion or immutable event. Existing auth/media stay regression
  boundaries. P07 and later capabilities remain excluded.

Review-only skills applied: `clean-code-guard`, `test-guard`, `docs-guard`,
`vercel-react-best-practices` and `ui-ux-pro-max` under the repository's rules.
**REQUIREMENTS: BLOCKED. ENGINEERING STANDARDS: BLOCKED.** The findings above
are static source/caller traces, not newly executed runtime reproductions.
Recorded T087 full verification, five seeded processes and limited local browser
journeys were inspected as reused evidence; no application check ran in this audit.

### Required remediation tasks

Keep T001–T087, their completed markers, accepted artifacts/checklists and the
feature pointer unchanged. Preserve the source-matched whole-backend admission;
renew it before dependent frontend work if a required shared/backend correction
changes that baseline. The following tasks are sequential because their owners
overlap; each requires a separately authorized IMPLEMENT scope.

- [x] T088 CRITICAL — J1: Complete actual GET/command denial routing and alias recovery in `apps/web/src/features/library/hooks/library.access.ts` and `apps/web/src/features/library/hooks/library.hooks.ts`. Evidence: useLibraryRead/readAuthoritativeLibraryState send failed GETs only to the single-scope observeLibraryDenial; account fan-out skips already account-denied dependent scopes; recoverLibraryScope looks up scope.identity and compares unrelated per-alias counters; newly inherited denial is absent from the initial snapshot. Retain request-ticket/session validation, then route each accepted current denial through one consistent scope/authority owner for GETs and commands. Advance every affected barrier on repeated denial, retain the strongest applicable kind and initialize inherited snapshots truthfully. Resolve ID/slug aliases through the actual stable Work association and use comparable dispatch/denial ordering for those aliases; a later eligible matching GET must recover even when aliases have different request counts, while every read dispatched before a newer denial stays fenced. Preserve independent account/Work/public contexts, CSRF rejection semantics, unknown-state non-eligibility and permitted owned unavailable removal. Extend `apps/web/src/features/library/hooks/library.hooks.test.tsx`, `apps/web/src/features/story/components/StorySidebar/StorySidebar.test.tsx`, `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.test.tsx` and `apps/web/src/features/workspace/components/DashboardOverview/DashboardOverview.test.tsx` with actual failed GET propagation, cached newly mounted consumers, repeated account denial during another scope's recovery, ID/slug histories of different lengths, eligible recovery in both alias directions and independent resources/clients. Assert rendered protected data/actions and real request order, not helper fan-out alone. (Depends: T087; constitution II/VI; FR-015–FR-016, FR-020–FR-021; AE-005/AE-006, SC-004/SC-006; plan R7; F04/F08/F09/F19/F24/F27; W; partial.)

- [x] T089 CRITICAL — J2: Retire all former-session command presentation and check ownership in `apps/web/src/features/library/hooks/library.access.ts`, `apps/web/src/features/library/hooks/library.hooks.ts` and `apps/web/src/features/library/model/library.state.ts`. Evidence: moveClientToScope retains outcome/message/uncertainGeneration/check while relabelling the guard with the new session; runLibraryCheck ignores its authority argument and callers check only result.status. Keep the corrected single auth lifecycle observer, but invalidate the former operation's ownership and remove its visible outcome/recovery metadata on identity loss/change, auth-query removal and same-account new login. Scope a pending check to its client/session/Work/operation generation; join only a matching check and validate its result authority before any reconciliation, publication or settlement. Retire an old check from the new scope without letting its eventual completion clear a newer check or release a newer guard; preserve network settlement and zero mutation replay. In `apps/web/src/features/library/hooks/library.hooks.test.tsx` correct the obsolete-command assertion that currently expects uncertainty in the next account, and add real cache-driven tests for unknown/known-failure outcomes across account change, logout/login of the same account, an old check pending while a new-scope command needs readback, remount and independent clients. Extend `apps/web/src/features/story/components/StorySidebar/StorySidebar.test.tsx` to assert the previous account's message/check action disappears immediately and only the new account's own result can appear. (Depends: T088; constitution II/IV/VI; FR-002, FR-007, FR-020–FR-021; AE-006, SC-006; plan R7; F01/F05/F20/F24/F27; W; partial.)

- [x] T090 CRITICAL — J3: Put acknowledgement and conflict reconciliation inside the owned command lifetime in `apps/web/src/features/library/hooks/library.hooks.ts` and `apps/web/src/features/library/hooks/library.access.ts`, with matching handler eligibility in `apps/web/src/features/story/components/StorySidebar/StorySidebar.tsx` and `apps/web/src/features/library/components/LibraryScreen/LibraryCard.tsx`. Evidence: save/remove/rating wrappers await invalidateCommandScopes before settlement authority is checked, and the non-uncertain catch settles the guard before starting conflict refresh despite its comment. Keep transport acknowledgement separate from reconciliation; check current session/Work/generation ownership immediately after the API await and before any cache effect or callback. Use one affected-domain reconciliation owner instead of unchecked wrapper and readback paths with different authority rules. Hold the appropriate shared guard through conflict reconciliation; a failed/denied refresh must not enable a contrary stale write, and neither a remove handler nor another hook may bypass that state. Preserve allowed unavailable bookmark removal once its current personal state/authority is established, and distinguish a known write acknowledgement from a later read-refresh failure. Add deferred-boundary regressions in `apps/web/src/features/library/hooks/library.hooks.test.tsx`, `apps/web/src/features/story/components/StorySidebar/StorySidebar.test.tsx` and `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.test.tsx`: 409 followed by a slow/failed recovery and another removal/rating activation, delayed old-session success with active new-session observers, and a newer eligible recovery. Prove zero competing write before reconciliation, zero obsolete cache/callback publication and correctly enabled explicit actions afterwards. (Depends: T089; constitution IV/VI; FR-006–FR-007, FR-009, FR-016–FR-017, FR-020–FR-021; AE-006, SC-005/SC-006; F05/F09/F20/F24/F27; W; partial.)

- [x] T091 HIGH — J4: Bind readback retry to the original command's changed domains in `apps/web/src/features/library/hooks/library.access.ts`, `apps/web/src/features/library/hooks/library.hooks.ts`, `apps/web/src/features/library/model/library.state.ts` and `apps/web/src/features/story/components/StorySidebar/StorySidebar.tsx`. Evidence: all three sidebar hooks now expose the same guard outcome/generation, so commandOutcomes selects save.retry even for a rating; retry uses that hook's bookmark change domain. Retain only the minimum non-secret lifecycle metadata needed to identify the owning operation and affected domains, and derive recovery/reconciliation from it instead of whichever save/remove/rating hook renders first. Offer one current recovery action per Work; retain that operation identity through remount and T089's scope fencing, without retaining/replaying a mutation body or creating another server-state store. In `apps/web/src/features/story/components/StorySidebar/StorySidebar.test.tsx` and `apps/web/src/features/library/hooks/library.hooks.test.tsx`, lose a committed rating response, fail its first stable-ID readback, remount, then recover through the rendered check-state action with real public/personal observers. Assert current own score, rated count and matching public mean/count converge, unrelated lists/Works stay untouched and no vote is replayed; cover the corresponding bookmark/remove recovery domains too. (Depends: T090; FR-007, FR-009, FR-017, FR-020–FR-021; US2/AC6, US5/AC2; AE-006/AE-007, SC-005; plan R7; F03/F09/F23/F24/F30; W; partial.)

- [x] T092 HIGH — J5: Finish usable undo/readback recovery inside `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.tsx`, `apps/web/src/features/library/components/LibraryScreen/LibraryCard.tsx`, `apps/web/src/features/story/components/StorySidebar/StorySidebar.tsx` and the existing library hook/state/presentation owners. Evidence: undo shows its uncertain message without any undo.retry action, and sidebar/card offer check-state after successful readback even though retry immediately returns when guard.uncertain is false. Distinguish unresolved current readback from historical unknown authorship: expose a usable, guarded read-only check for uncertain undo and other still unresolved operations, with honest pending/failed/denied feedback; after authoritative resolution either retire that recovery action or make an offered deliberate read actually execute under its correct owner. Do not imply that matching state proves the lost write succeeded. Preserve real re-save semantics, current denial/eligibility, zero automatic writes, alert/status announcements and focus after removal/re-save or disappearance of the initiating card, within OD-001–OD-003's existing visual/control family and Arabic/RTL. Add actual `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.test.tsx` and `apps/web/src/features/story/components/StorySidebar/StorySidebar.test.tsx` cases for confirmed removal followed by lost undo response and failed readback, rendered retry then authoritative recovery, repeated checks while pending, remount, known state after a lost removal and session change. Assert the action performs the promised read, does not replay save/remove/rating and remains keyboard reachable with correct focus. (Depends: T091; FR-006–FR-007, FR-020–FR-021, FR-025–FR-026; US1/AC5; OD-001–OD-003; F02/F05/F19/F20/F28/F29; W, B; partial.)

- [x] T093 HIGH — J6: Append a corrective, source-matched acceptance record to `specs/008-bookmarks-ratings-library/evidence.md` after T088–T092 and reconcile current assertions in `README.md` and `PROJECT_REFERENCE.md`. Preserve dated T081–T087 records and explicitly supersede their unsupported GET-denial, conflict-guard, command-session and undo-retry claims; do not certify phase completion while required local scenarios remain unperformed. Complete the preceding real hook/component/observer regressions, including truthful new-account outcomes, asymmetric ID/slug ordering, failed rating readback recovered through the rendered action and uncertain undo recovery. Correct `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.test.tsx` stable-ID fixtures to match the real API: no bookmark and no rating yields unknown, while available/unavailable retained-relation variants have their actual semantics; exercise those variants rather than only the formerly accepted available/null/null fixture. Apply clean-code/test/docs/React and same-rule reviews, then run the manifest-backed affected checks, quickstart's five fresh shuffled critical-hook processes with seed 4204 and required sequential forced full exit verification against the final source. Rebuild and capture the required persisted illustrated/text, two-account/visitor journeys, completing T087's explicitly unperformed same-account pending logout/login, denial/conflict recovery and pending unknown/readback cases with controlled network boundaries; also prove affected rating/list/summary convergence, undo/read retry, focus, RTL, 320px/wide and reduced-motion preservation. Record exact commands/results, warnings, fresh/cached/reused evidence, source identity and separate REQUIREMENTS/ENGINEERING STANDARDS/backend/phase verdicts. Reuse unchanged source-matched backend acceptance only within its actual limits, renewing it first if shared/backend code changes; keep unperformed requirements blocked and HTTPS/device/proxy/release/deployment/recovery boundaries separate. Preserve accepted artifacts/old task content/pointer, the navigation-fixture boundary and P07 exclusion. (Depends: T092; FR-019–FR-027; AE-001/AE-006–AE-009, SC-001–SC-008; constitution VII/IX; testing/code-review and docs-guard Rules 1/3/4/6; W, B, X; partial.)

### Handoff and stop

**First dependency-safe remediation: T088.** The explicit dependency order is
**T088 → T089 → T090 → T091 → T092 → T093**. No parallel writers are assigned
to the shared lifecycle/component/evidence files. This is internal Phase 8 of P06,
not roadmap P08 and not authorization for P07.

Recommended later scope: `speckit-implement PHASE_ID=P06 TASK_SCOPE=T088`,
with requirements-review preflight and the OPERATING CONTRACT. This audit stops
with six new open tasks. Only this convergence appendix is written; no code repair,
application test/build/formatter/generation, browser journey, checklist/pointer
change, commit/push, deployment or external action is performed.

## Phase 9: Convergence

**Date**: 2026-11-03. **Roadmap phase**: P06, Bookmarks, Ratings, Library,
and Dashboard Basics. **Feature**: `specs/008-bookmarks-ratings-library`.
**Command**: CONVERGE only. Reviewed HEAD
`9077f7c2c670e0601a40ddf2d00630677687e1a5` with current tracked/untracked
source and recorded T088 execution. At intake T088 was complete and T089–T093
were still open. Their unresolved work is retained, not duplicated as new tasks.

The selected pointer/spec and the single non-persisting prerequisite resolution
agree with P06. Constitution 2.4.0 is populated and ratified. The complete
roadmap, all nine engineering guides, applicable root/web instructions and
accepted design reads from this conversation were reused after their current
bytes matched; relevant rules, source, callers, tests and new evidence were
revisited. No extension hooks are installed.

### Findings and disposition

**K1 — HIGH, partial; reconciliation can reuse a pre-write first read.**
`apps/web/src/features/library/hooks/library.hooks.ts:363–384` and :642–662
refresh affected scopes through invalidateQueries only. In installed query-core
5.101.4, QueryClient.invalidateQueries calls refetchQueries with cancelRefetch
true, but Query.fetch at `src/query.ts:400–419` returns its existing retryer
promise when the query has no data yet. That initial request is not cancelled
and no new request is dispatched. No library mutation barrier rejects its
otherwise valid read ticket merely because the command has since committed.

The existing sidebar permits rating while its independent public aggregate is
still loading. If that first aggregate request captured the old score before
the rating committed and its response is delayed until reconciliation, the
rating invalidation can reuse it and present the old mean after acknowledgement.
A similar race affects a dashboard's first summary read when a bookmark command
settles after navigation away from its initiating library view. StaleTime zero
and awaiting invalidateQueries do not guarantee post-command request dispatch.
The current rating test at `library.hooks.test.tsx:898–930` asserts invalidation
keys, not the freshness of an actual pending observer's response.

This is distinct from open T090's stale-command authority and conflict-guard
correction: it affects a valid current-session command whose affected GET was
already pending without data. T094 must use T090's owning reconciliation path
rather than introduce a second one. This finding is a static trace through
the current implementation and installed dependency source; no runtime
reproduction or application check ran during CONVERGE.

**Existing open findings remain assigned:**

- **T089 — CRITICAL:** session retirement still retains command outcome/message
  and pending checks; runLibraryCheck still ignores its authority argument.
- **T090 — CRITICAL:** acknowledgement wrappers still invalidate before ownership
  settlement, and the conflict path releases pending before reconciliation.
- **T091 — HIGH:** sidebar retry still chooses the first of identical command
  snapshots, so a rating recovery can use the bookmark domain.
- **T092 — HIGH:** undo still lacks its readback retry, and a resolved unknown
  outcome can still offer a check action whose handler immediately returns.
- **T093 — HIGH:** required corrective acceptance, truthful fixtures/assertions
  and complete local browser evidence remain outstanding. The T088 record
  explicitly leaves its remediation browser journey unperformed.

T088's single denial owner, client-wide comparable read sequence, stable Work
association and truthful initial account-denial snapshot are present, with new
actual-hook/component cases and recorded verification. They are not re-tasked.
That recorded slice does not close the open command/recovery or phase gates.

### Review coverage

**Inventory**: 27 FRs, 8 success criteria, 26 story acceptance scenarios, 8 plan
decisions, 9 constitutional principles and 9 runtime acceptance gates; AE-010
remains historical SPECIFY evidence. **New findings**: 1 partial/HIGH;
0 missing, contradicts or unrequested. **Remaining total**: six tasks,
2 CRITICAL and 4 HIGH, including the five existing open findings.

- **Backend/contracts/data/security — constitution II–V/IX; B01–B16, B20, B22,
  B23, B25–B29, B31–B36, B40, B43, B45–B54.** API/package source hashes match
  the earlier complete review and T074 backend admission. Reused the unchanged
  migration, query, mapper, service, contract, HTTP and media evidence; the
  three library service/controller class boundaries remain compliant with B33.
  No new backend finding or newly executed backend check is claimed.
- **Frontend — constitution II/IV/VI; F01–F06, F08–F11, F19–F21, F23–F31.**
  Reviewed current access/read/reconciliation/command owners, their immediate
  sidebar/library/dashboard callers, tests and the installed Query Core
  implementation. API/model/hook/component direction remains intact.
  Code-style/clean-code review identifies K1's incorrect freshness assumption
  and the already tasked lifecycle defects, without arbitrary refactoring.
- **Tests/docs/design — constitution VI/VII; code-review/testing/design guides.**
  Test-guard review distinguishes T088's actual consumer denials from helper
  ordering assertions and the invalidation-only mutation proof. Docs-guard
  review retains dated execution records and the explicit open-task/browser
  limits; it does not accept the old whole-phase claims. React review preserves
  the existing QueryClient, independent public/private reads and real session
  owner. UI review stays within admitted functional feedback; no route,
  layout, CSS or product surface change is proposed by K1.
- **Capability N/A.** B17/B19/B30/B37/B38/B41/B42/B44 and F07/F12–F18/F22:
  no new credential issuance, provider/bot/device flow, versioned editor,
  historical conversion or immutable event. Auth/media remain regression
  boundaries; P07 and every later phase remain excluded.

Review-only skills applied: `clean-code-guard`, `test-guard`, `docs-guard`,
`vercel-react-best-practices` and `ui-ux-pro-max`, subject to the repository's
ownership and presentation rules. Recorded T088 full verification, five seeded
critical processes and repeated focused runs were inspected as reused evidence.
Its unidentified one-off web failure and later successful runs remain recorded;
this audit does not invent a failing-test identity or certify fresh execution.
**REQUIREMENTS: BLOCKED. ENGINEERING STANDARDS: BLOCKED.**

### Additional remediation task

- [x] T094 HIGH — K1: Guarantee fresh post-command dispatch for every affected active query in `apps/web/src/features/library/hooks/library.hooks.ts` and, where request-order fencing is needed, `apps/web/src/features/library/hooks/library.access.ts`, using the reconciliation owner corrected by T090. Evidence: refreshCommandScopes and invalidateCommandScopes rely on invalidateQueries; installed query-core 5.101.4's Query.fetch reuses a running first request when state.data is undefined even with cancelRefetch true, so a pre-write response can satisfy reconciliation and leave a public mean or personal count stale. After a current command acknowledgement or owned authoritative readback resolution, retire/cancel or fence affected earlier in-flight reads and ensure the required current reads are actually dispatched after that boundary, including queries with no cached data. Keep session/Work/generation authority, terminal denial and the T091 operation domains intact; preserve known acknowledgement versus refresh failure, no automatic mutation replay, independent public transport and isolation of unrelated Works/clients. Do not solve this with a global cache reset, polling, a dependency upgrade, optimistic success or a second query stack. Add deterministic real-QueryClient/deferred-network cases in `apps/web/src/features/library/hooks/library.hooks.test.tsx` and `apps/web/src/features/story/components/StorySidebar/StorySidebar.test.tsx`: hold the first aggregate response at the old mean, commit an explicit rating while personal state is already loaded, then release that old response; assert a newly dispatched post-write read supplies the current own score and public mean/count and the old result is not accepted as reconciliation. Extend `apps/web/src/features/workspace/components/DashboardOverview/DashboardOverview.test.tsx` for an initial summary read overtaken by a bookmark command settling after its initiating view unmounts, and cover the corresponding uncertain-write/readback path and a failed fresh read without false zero/success. Assert visible current values, request dispatch/order, no replay and untouched unrelated scopes, rather than only invalidateQueries calls. Apply the matching production/test/React reviews and focused checks, and include this race, its final source and the admitted browser preservation in T093's final verification/evidence record. (Depends: T092; FR-007, FR-017, FR-020–FR-021; US5/AC2; AE-006/AE-007/AE-009, SC-005/SC-006; plan R7; F03/F04/F20/F23/F24/F30; W, B, X; partial.)

### Handoff and stop

**First dependency-safe task: T089.** The remaining implementation order is
**T089 → T090 → T091 → T092 → T094 → T093**. T094 is an additional prerequisite
to the final acceptance record owned by T093; its original task line is preserved.
No parallel writers are assigned to the shared source/evidence owners.
This is internal Phase 9 of P06, never authorization for another roadmap phase.

Recommended later scope: `speckit-implement PHASE_ID=P06 TASK_SCOPE=T089`,
with requirements-review preflight and the OPERATING CONTRACT. Only T094 is
newly appended; T089–T093 remain open and unchanged. No code repair, application
test/build/formatter/generation, browser journey, checklist/pointer change,
commit/push, deployment or external action is performed during this audit.

## Phase 10: Convergence

**Date**: 2026-11-03. **Roadmap phase**: P06, Bookmarks, Ratings, Library,
and Dashboard Basics. **Feature**: `specs/008-bookmarks-ratings-library`.
**Command**: CONVERGE only. Reviewed HEAD
`9077f7c2c670e0601a40ddf2d00630677687e1a5`, current tracked/untracked source
and recorded T089–T094 implementation/verification. All T001–T094 markers were
complete at intake. Completion markers are preserved and do not replace review.

The pointer/spec and the one non-persisting prerequisite resolution agree with
P06. Constitution 2.4.0 is populated and ratified. The complete-roadmap, nine
engineering-guide, root/web instruction and accepted-design reads from this
conversation were reused after a current hash comparison confirmed unchanged
bytes; relevant rules, current source, callers, tests and new evidence were
revisited. No extension hooks are installed.

The session retirement/check ownership, original-operation recovery domain,
usable undo recovery and separate recovery-needed state are present. The
transport wrappers now carry requests only, and the one reconciliation owner
cancels affected reads before invalidation. Recorded T093 browser journeys and
the new image artifacts were inspected; two captures were viewed directly.
These findings do not re-task those resolved corrections.

### Findings

**L1 — CRITICAL, partial; known failures bypass current-operation authority.**
`apps/web/src/features/library/hooks/library.hooks.ts:481–524` handles a known
failure by calling publishLibraryDenial before checking the captured command
authority. The access owner applies it using the session that is current when
called. If account A's pending command rejects with 401 after account B signs
in, that old answer can therefore deny B's personal scopes. A stale 404/409 can
likewise publish Work/relation denial; a stale 409 starts reconciliation before
the ownership check at :515. Guarded publishLibraryCommandState and a rejected
later settle do not undo the preceding denial/cache effects.

The success/readback callers check ownership around refreshCommandScopes, but
its :393–399 awaits cancellation and then invalidates without rechecking inside
the helper. A session transition during that await can still allow the old
operation to invalidate current public-rating observers. The stable-ID helper
also awaits cancellation before issuing its read ticket; its captured query
scope must stay matched to current operation authority at dispatch. These are
asynchronous ownership boundaries, not reasons to replace the corrected session
observer or relax denial persistence.

**L2 — HIGH, partial; failed conflict refresh is treated as reconciled.**
`refreshCommandScopes` returns void after default invalidateQueries calls.
Installed query-core 5.101.4's QueryClient.refetchQueries at :313–340 catches
fetch rejection unless throwOnError is requested, and can resolve paused queries
without a completed read. Consequently the conflict path at hooks.ts:504–524
can settle/release its guard even when no authoritative current state arrived.
Inactive ID/slug keys also need not dispatch any read. In the library, a failed
list refresh retains old rows; `LibraryCard.tsx` checks only account denial and
pending, so another removal can be dispatched against that retained state.
The successful-read conflict tests at `library.hooks.test.tsx:2145–2205` and
`LibraryScreen.test.tsx:685–749` do not cover this failure path.

The original command is known to have conflicted; its failed reconciliation is
a separate state. The correction must neither manufacture recovery nor keep
an endless pending spinner, and it must offer an owned read retry. Preserve
idempotent removal and owned unavailable removal once current state and authority
are established. A known successful write must still remain acknowledged when
a later read fails, as the existing positive regression requires.

Both findings are static traces through current source/callers and installed
dependency behavior. No failure sequence was executed during this audit.
T090/T093's claims that ownership precedes every cache effect and that a failed
conflict refresh leaves the scope closed need the bounded corrections below;
their recorded passing executions remain dated evidence, not fabricated failures.

### Coverage and verdicts

**Inventory**: 27 FRs, 8 success criteria, 26 story acceptance scenarios,
8 plan decisions, 9 constitutional principles and 9 runtime acceptance gates;
AE-010 remains historical SPECIFY evidence. **Findings**: 2 partial, 0 missing,
0 contradicts, 0 unrequested; 1 CRITICAL, 1 HIGH.

- **Backend/contracts/data/security — constitution II–V/IX; B01–B16, B20, B22,
  B23, B25–B29, B31–B36, B40, B43, B45–B54.** Current API/package hashes
  match the earlier complete review and T074 admission. Reused the unchanged
  contract, migration, query, mapper, service, authority, concurrency and media
  evidence; LibraryService, LibraryReadService and LibraryController retain
  their B33 class boundaries. No new backend finding is identified and no
  backend execution was performed here.
- **Frontend — constitution II/IV/VI; F01–F06, F08–F11, F19–F21, F23–F31.**
  Reviewed current access/command/read/reconciliation owners, library/sidebar/
  dashboard consumers and corresponding tests. The existing API/model/hook/
  component direction, QueryClient and transport authority remain intact.
  Code-style/clean-code review finds L1's unowned effects and L2's collapsed
  reconciliation result; no arbitrary size, formatting or new abstraction task
  is added. Test-guard review finds successful acknowledgements and deferred
  successful conflict reads covered, but not the two negative sequences above.
- **Documentation/design — constitution VI/VII; testing/code-review/design
  guides.** Docs-guard review compared T089–T094 and current reference promises
  with those failure paths. React review retained independent public/private
  reads and stable external-store snapshots. The viewed T093 captures remain
  recorded local HTTP fixture evidence: they include the declared missing media
  bytes/error-retry limitation, not proof of successful cover delivery.
  No fresh browser, physical-device, HTTPS, proxy or release claim is made.
  Only minimum admitted functional recovery is proposed; no styling, route,
  page, dialog, navigation or unrelated capability is authorized.
- **Capability N/A.** B17/B19/B30/B37/B38/B41/B42/B44 and F07/F12–F18/F22:
  no new credential issuance, provider/bot/device flow, versioned editor,
  historical conversion or immutable event. Existing auth/media remain
  regression boundaries. P07 and later phases remain excluded.

Review-only skills applied: `clean-code-guard`, `test-guard`, `docs-guard`,
`vercel-react-best-practices` and `ui-ux-pro-max` under repository preservation
rules. Recorded T093 forced full verification, five seeded critical-suite
processes and limited production-build browser journeys were inspected as reused
evidence. They were not rerun or certified as fresh by this audit.
**REQUIREMENTS: BLOCKED. ENGINEERING STANDARDS: BLOCKED.**

### Required remediation tasks

- [x] T095 CRITICAL — L1: Fence every known-failure and asynchronous reconciliation effect by the captured operation authority in `apps/web/src/features/library/hooks/library.hooks.ts` and `apps/web/src/features/library/hooks/library.access.ts`. Evidence: useLibraryCommand's non-uncertain catch calls publishLibraryDenial and, for 409, refreshCommandScopes before testing current session/Work/generation; publishLibraryDenial stamps the current session, so A's late failure can deny B. The refresh helper also awaits cancellation and then invalidates without an internal ownership check, and stable-ID readback issues its ticket after a cancellation await. Stop obsolete continuations before any denial, query cancellation/invalidation, request dispatch, outcome/callback publication or guard settlement. Retain the operation lease through helper awaits and ensure a read ticket, query key and dispatched credentials belong to the captured current scope; a check only before entering and after returning from a multi-await helper is insufficient. Preserve real current-session account/Work denial and its ordering; do not clear valid denials to mask stale publication, reset unrelated caches or rebuild the session owner. Add deterministic real-QueryClient/deferred-network regressions in `apps/web/src/features/library/hooks/library.hooks.test.tsx` for late 401/404/409 after account replacement and same-account logout/login, and for an authority change at a cancellation/reconciliation boundary. Extend `apps/web/src/features/story/components/StorySidebar/StorySidebar.test.tsx` and `apps/web/src/features/workspace/components/DashboardOverview/DashboardOverview.test.tsx` to show that the new account's loaded data/actions and current operation remain untouched while a genuinely current failure still closes its rightful scopes. Assert no obsolete denial, refetch, callback, request replay or release of a newer guard; preserve independent clients/Works and ordinary refresh behavior. Record focused results and the production/test/React/same-rule review in `specs/008-bookmarks-ratings-library/evidence.md` under separate implementation authority. (Depends: T094; constitution II/IV/VI; FR-002, FR-007, FR-016–FR-017, FR-020–FR-021; AE-006, SC-005/SC-006; plan R7; F05/F08/F20/F24/F27; W; partial.)

- [x] T096 HIGH — L2: Make conflict recovery depend on an actually completed authoritative read in `apps/web/src/features/library/hooks/library.hooks.ts`, `apps/web/src/features/library/hooks/library.access.ts`, `apps/web/src/features/library/model/library.state.ts`, `apps/web/src/features/library/components/LibraryScreen/LibraryCard.tsx`, `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.tsx` and `apps/web/src/features/story/components/StorySidebar/StorySidebar.tsx` as their existing responsibilities require. Evidence: default invalidation can resolve after failed/paused reads or without fetching inactive keys; the 409 branch then settles the guard, while a retained library row's removal checks only account denial and pending. Give reconciliation a truthful completion/failure/denied or still-needed result; guarantee the current owned personal state needed by the operation is read rather than inferring recovery from an invalidation promise. Preserve a scoped conflict recovery gate through failed/paused reads, cache writes and remount, with pending versus failed feedback and a deliberate owned read-only retry through the admitted surfaces. Block actual contrary write handlers/hooks until current state and eligibility are established, while permitting idempotent/owned unavailable removal once its authoritative state allows it. A successful newer matching GET must release the gate without replaying the failed write; do not leave an endless spinner or permanent lock. Keep known successful write acknowledgement separate from later refresh failure, and do not reclassify a known conflict as an unknown write just because reconciliation failed. Extend `apps/web/src/features/library/hooks/library.hooks.test.tsx`, `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.test.tsx` and `apps/web/src/features/story/components/StorySidebar/StorySidebar.test.tsx` with 409 followed by failed/paused/inactive-read reconciliation, a retained row and repeated remove/rating/undo attempts, remount, denied read and successful explicit recovery. Assert zero competing write before authoritative recovery, zero automatic replay, safe alert/status/retry/focus behavior and preserved acknowledged-success semantics. After T095–T096, append a source-matched corrective record in `specs/008-bookmarks-ratings-library/evidence.md` and reconcile `README.md`/`PROJECT_REFERENCE.md` claims, preserving dated T090/T093 records. Apply clean-code/test/docs/React and same-rule reviews; execute the manifest-backed affected checks, quickstart's five fresh shuffled critical processes with seed 4204 and required sequential forced full exit checks on the final source, then capture the two corrected failure journeys on the admitted local production stack with both Work families/current accounts and preserved RTL/responsive/focus behavior. Separate actual successful media/presentation proof from the declared T093 fixture-image limitation, reuse unchanged backend acceptance only with a source match, and keep all unperformed and release-only gates explicit. (Depends: T095; FR-006–FR-007, FR-016–FR-017, FR-020–FR-021, FR-025–FR-027; AE-006–AE-009, SC-005–SC-008; plan R7; F02/F05/F08/F09/F19/F20/F24/F27–F31; W, B, X; partial.)

### Handoff and stop

**First dependency-safe remediation: T095.** Order: **T095 → T096**.
No parallel writers are assigned to shared lifecycle/component/evidence files.
This is internal Phase 10 of P06, not roadmap P10 or permission to begin P07.

Recommended later scope: `speckit-implement PHASE_ID=P06 TASK_SCOPE=T095`,
with requirements-review preflight and the OPERATING CONTRACT. This audit stops
with two new open tasks; T001–T094, their markers, accepted artifacts/checklists
and the feature pointer remain unchanged. No code repair, application test/build/
formatter/generation, browser journey, commit/push, deployment or external
action is performed during CONVERGE.

## Phase 11: Convergence

**Date**: 2026-11-03. **Roadmap phase**: P06, Bookmarks, Ratings, Library,
and Dashboard Basics. **Feature**: `specs/008-bookmarks-ratings-library`.
**Command**: CONVERGE only. Reviewed HEAD
`9077f7c2c670e0601a40ddf2d00630677687e1a5`, current tracked/untracked
implementation and recorded T096 execution. T001–T096 were all marked complete
at intake; their identities, text and markers are preserved.

The pointer/spec and the one non-persisting prerequisite resolution agree with
P06. Constitution 2.4.0 remains populated and ratified. The complete roadmap,
nine engineering guides, applicable root/web instructions and accepted design
reads from this conversation were reused after their current bytes matched;
relevant rules, source, callers, tests and new evidence were revisited.
No extension hooks are installed.

T095's failure/async authority fences remain present. T096 now performs an
owned stable-ID read for a conflict and offers deliberate recovery without
replaying the write. The remaining findings concern the new completion predicate,
repeated read recovery and action-specific eligibility, not a request to replace
those fixes or reopen the accepted product decisions.

### Findings

**M1 — HIGH, partial; reconciliation status reads the wrong query identity.**
`apps/web/src/features/library/hooks/library.hooks.ts:413–422` calls
getQueryState for each domain passed to refreshCommandScopes. The bookmark
domain is the prefix from `model/library.keys.ts`, while actual list keys append
selection/page/search fields. Installed query-core 5.101.4's getQueryState at
`src/queryClient.ts:230–243` performs an exact hash lookup, not prefix matching.
The list domain therefore reports still-needed even when its active page has
just refreshed successfully. Absent/inactive summary or detail caches likewise
cannot all become current through active-only invalidation.

The conflict branch at hooks.ts:628–647 turns any non-completed result into a
durable recovery gate. A fully known personal relation and successfully refreshed
active list can thus remain guarded solely because a prefix has no exact query
or an unrelated inactive view has not mounted. This is different from L2's
original swallowed-failure gap: the added status predicate itself is wrong.
Required personal authority, active-view reconciliation and deferred inactive
cache freshness must be distinguished under FR-017, not collapsed into one
all-cache completion requirement.

**M2 — HIGH, partial; repeated recovery changes the known write outcome.**
`library.hooks.ts:773–777` hardcodes outcome uncertain and its message whenever
a deliberate check fails, even if current.outcome is the known 409 conflict.
A second failed read therefore rewrites a known rejected write as a possibly
committed one. On the successful-read retry path at :781–794, the reconciliation
status is discarded and the guard is settled confirmed; the initial conflict
branch and explicit retry use different recovery predicates. Tests at
`library.hooks.test.tsx:2581–2697` cover a failed first read followed by successful
retry, not failed retry followed by another failure/recovery. T096's promise that
a conflict always stays a conflict is consequently broader than current proof.

**M3 — HIGH, partial; an owned unavailable bookmark can remain unremovable.**
`readAuthoritativeLibraryState` at hooks.ts:352–358 returns known for an
unavailable Work before recovering any relation denial. The access owner only
recovers eligible available Work state; the card and sidebar now block removal
whenever denialKind is relation. After a removal receives 409 and a newer ID
read confirms availability unavailable with an owned bookmark, the relation
denial stays set. Even a successful explicit retry can retire its check while
the card remains disabled until publication changes, despite FR-016 permitting
owned unavailable removal. Knowing the owned relation is current is not
permission to create a new relation or recover a public-parent denial.

These are static source/caller/dependency traces. No reproductions, tests, builds
or formatters ran here. The T096 record and screenshots remain dated evidence;
the two viewed recovery captures demonstrate a successful retry and preserved
RTL layout within the declared missing-media fixture limitation, not the three
untested transitions above.

### Coverage and verdicts

**Inventory**: 27 FRs, 8 success criteria, 26 story acceptance scenarios,
8 plan decisions, 9 constitutional principles and 9 runtime acceptance gates;
AE-010 remains historical SPECIFY evidence. **Findings**: 3 partial/HIGH;
0 missing, contradicts or unrequested; 0 CRITICAL.

- **Backend/contracts/data/security — constitution II–V/IX; B01–B16, B20,
  B22/B23, B25–B29, B31–B36, B40, B43, B45–B54.** API/package hashes
  still match the earlier complete review and T074 admission. Reused the unchanged
  contract, migration, query, mapper, service, HTTP, concurrency and media
  evidence. LibraryService, LibraryReadService and LibraryController retain
  their B33 class boundaries. No new backend gap or fresh execution is claimed.
- **Frontend — constitution II/IV/VI; F01–F06, F08–F11, F19–F21, F23–F31.**
  Reviewed current reconciliation/result/command/access owners and their
  library/sidebar consumers, real QueryClient tests and installed query-core
  behavior. Existing API/model/hook/component direction, transport and session
  ownership remain intact. Code-style/clean-code review identifies mismatched
  domain/query identities and divergent recovery transitions, not arbitrary
  file-size or abstraction work. Test-guard review finds the successful retry
  covered but the M1–M3 negative/boundary transitions absent.
- **Docs/design — constitution VI/VII; testing/code-review/design guides.**
  Docs-guard review compared T096 and current README/PROJECT_REFERENCE recovery
  claims with source. React review retains independent public/private reads,
  the existing QueryClient and stable external-store snapshots. UI review
  covers admitted feedback/action eligibility only. T096's recorded full
  verification, five seeded critical-suite processes and local browser journeys
  were inspected as reused evidence; two stored images were viewed without
  running a browser. Successful media delivery, physical-device, HTTPS, proxy
  and release checks are not certified.
- **Capability N/A.** B17/B19/B30/B37/B38/B41/B42/B44 and F07/F12–F18/F22:
  no new credential issuance, provider/bot/device flow, versioned editor,
  historical conversion or immutable event. Existing auth/media remain
  regression boundaries. P07 and all later phases remain excluded.

Review-only skills applied: `clean-code-guard`, `test-guard`, `docs-guard`,
`vercel-react-best-practices` and `ui-ux-pro-max` within repository preservation
rules. **REQUIREMENTS: BLOCKED. ENGINEERING STANDARDS: BLOCKED.**

### Required remediation tasks

- [x] T097 HIGH — M1: Correct reconciliation completion for prefix domains and active views in `apps/web/src/features/library/hooks/library.hooks.ts` and its existing key owner `apps/web/src/features/library/model/library.keys.ts`. Evidence: reconciliationStatusOf uses exact getQueryState lookup for listDomain, although real list keys contain the selection/page/search suffix; refreshCommandScopes also treats absent/inactive summary/detail caches as required completed reads, so a valid conflict recovery can stay guarded after every relevant active view answered. Enumerate the actual matching query instances with the installed supported QueryClient/QueryCache APIs; distinguish active required refreshes, failed/paused active reads and correctly invalidated inactive caches. Keep current personal relation/authority knowledge distinct from whether another view is observed. Do not create synthetic prefix query records, fetch every inactive view, block private eligibility solely on an independent public read, globally reset caches or infer completion from an invalidation promise. Preserve fresh post-command dispatch, scoped keys and T095's authority fences. Extend `apps/web/src/features/library/hooks/library.hooks.test.tsx` and `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.test.tsx` with a 409 whose first authoritative read succeeds, one or more real active paginated/filtered list keys that refresh successfully, and absent/inactive summary/detail caches. Assert the required gate releases without an unnecessary second check and a new explicit eligible removal actually dispatches; contrast a genuinely failed/paused required active read, independent Works/clients and immutable selection scope. Use real observers and deferred network responses, not mocked getQueryState or prefix placeholder data. (Depends: T096; FR-007, FR-017, FR-020–FR-021; AE-006/AE-007, SC-005/SC-006; plan R7; F03/F09/F20/F23/F24/F30; W; partial.)

- [x] T098 HIGH — M2: Preserve the original command outcome through every explicit read retry and use a consistent owned recovery predicate in `apps/web/src/features/library/hooks/library.hooks.ts`, `apps/web/src/features/library/hooks/library.access.ts` and `apps/web/src/features/library/model/library.state.ts`, with existing admitted sidebar/card/undo feedback as needed. Evidence: retry's failed-read branch overwrites current.outcome with uncertain even after a known conflict, and its successful-read branch ignores the reconciliation result that the initial conflict branch checks. Keep the immutable known write result separate from mutable read pending/failure/denied/recovery-needed facts; a known 409 must retain its conflict outcome and safe message after any number of failed checks, while a lost write keeps unknown authorship. Apply T097's explicit relation/authority and active-view criteria consistently to initial recovery and every retry; never release a required gate from a failed, paused, stale or undispatched authoritative read, and report remaining active refresh failure truthfully without making unused caches a prerequisite. Keep read retry pending feedback, deduplication, remount/session/Work ownership and zero mutation replay; offer the same usable read-only recovery until the actual criterion is met. Extend `apps/web/src/features/library/hooks/library.hooks.test.tsx` and `apps/web/src/features/story/components/StorySidebar/StorySidebar.test.tsx` with 409 followed by failed initial read, failed explicit retry, remount, another denied/failed check and finally a newer matching eligible read; assert the conflict never becomes an unknown write, the correct action/announcement remains usable, pending checks do not compete, and only genuine recovery releases the required gate. Also exercise failure after the retry's stable-ID read succeeds so its remaining reconciliation result is consumed rather than silently ignored. Preserve the existing acknowledged-write/refresh-failure and unknown-write regressions. (Depends: T097; FR-007, FR-020–FR-021, FR-025–FR-026; AE-006, SC-006/SC-007; plan R7; F02/F05/F19/F20/F24/F27–F30; W; partial.)

- [x] T099 HIGH — M3: Recover the current owned-removal relation after a conflict without requiring public availability in `apps/web/src/features/library/hooks/library.access.ts`, `apps/web/src/features/library/hooks/library.hooks.ts` and `apps/web/src/features/library/model/library.state.ts`, with the existing `apps/web/src/features/library/components/LibraryScreen/LibraryCard.tsx`, `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.tsx` and `apps/web/src/features/story/components/StorySidebar/StorySidebar.tsx` consumers. Evidence: an authoritative unavailable response returns known before relation recovery, while removal now rejects relation denial, so an owned unavailable bookmark stays unremovable after successful readback/retry. Define the smallest action-specific relation recovery rule: a newer matching current-session authoritative state that proves the owned unavailable bookmark may establish removal eligibility and retire only the applicable relation-conflict gate. Do not make unavailable/unknown generally eligible, clear a stronger account/public-parent denial, grant save/undo/rating permission from a stable-ID response, expose withdrawn metadata or replay the rejected write. Preserve request order, alias identity and T095 authority fencing. Add real-hook/component cases in `apps/web/src/features/library/hooks/library.hooks.test.tsx` and `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.test.tsx` for an unavailable retained bookmark, removal 409, fresh unavailable/owned readback, remount/explicit check and a new deliberate successful removal; assert the relation gate retires, removal dispatches only after authoritative knowledge, unavailable creation stays blocked, saved metadata remains minimal and ratings survive. Include stronger denial and stale/wrong-scope read guards. After T097–T099, append a source-matched corrective record in `specs/008-bookmarks-ratings-library/evidence.md` and reconcile `README.md`/`PROJECT_REFERENCE.md` recovery promises while preserving dated T096 history. Apply clean-code/test/docs/React and same-rule reviews, run manifest-backed affected checks, quickstart's five fresh shuffled critical processes with seed 4204 and required sequential forced full exit checks on the final source, then capture affected persisted recovery journeys for both Work families with current-account isolation, no replay, focus/RTL/narrow/wide preservation and honest media-fixture limits. Reuse unchanged backend acceptance only with a source match and keep unperformed device/HTTPS/proxy/release/deployment/recovery boundaries separate. (Depends: T098; FR-005–FR-007, FR-015–FR-017, FR-020–FR-021, FR-025–FR-027; US4/AC2; AE-005–AE-009, SC-004–SC-008; plan R7; F02/F04/F08/F09/F19/F20/F24/F27–F31; W, B, X; partial.)

### Handoff and stop

**The remediation of T097–T099 is done.** Order: **T097 → T098 → T099**.
No parallel writers were assigned to shared lifecycle/component/evidence files.
This was internal Phase 11 of P06, not roadmap P11 and not permission to begin
P07.

The dated records of the round are in `evidence.md` under "T097 — M1: the
reconciliation completion of the observed views", "T098 — M2: the outcome of the
write and the recovery of the operation" and "T099 — M3: the owned removal of an
unavailable Work, and the corrective acceptance record of T097–T099". The
reconciliation reads the real query instances of a domain, an inactive cache
never holds the recovery, a failed or paused observed read still holds it, and an
independent public read never holds the private relation of the account. The
result of a write is a fact of its own: a known conflict keeps its outcome and
its message after any number of failed checks, and the first recovery of a
conflict and every explicit check apply the same criterion. The removal of an
owned relation of a Work that is not available is possible again after a
conflict that a newer authoritative answer proved, and only that removal is
opened by it.

Every task of P06 is checked. The release-only obligations remain open and are
not claimed here, and the pointer still names this feature.
