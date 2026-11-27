# Tasks — P08 Community and Moderation

**Feature directory** `specs/009-community-moderation`. The feature pointer selects this directory. The Git branch at generation was `008-bookmarks-ratings-library` at `f5936b6`.

**Input** [Clarified specification](spec.md), [implementation plan](plan.md), [design decisions](research.md), [data model](data-model.md), [HTTP and feedback contract](contracts/community-http.md) and [verification quickstart](quickstart.md).

**Scope** One P08 feature with three P1 stories. US1 covers reading and managing a discussion, US2 covers likes and reporting, and US3 covers investigation and moderation. Each checkbox is a future deliverable. IMPLEMENT requires a separately selected task scope. Work and Chapter discussions stay flat and separate across illustrated and text titles. P09 notifications, P10 appearance selection, P12 penalties/analytics, new destinations, threads and uploads stay outside these tasks.

## Prerequisites and decisions

- **Requirements review.** The [spec checklist](checklists/requirements.md) records 16 earlier checks. The [custom checklist](checklists/community.md) contains 36 questions awaiting preflight. The authorized IMPLEMENT preflight reviews written evidence before production edits. Keep unsupported items open, identify their dependent tasks, and keep approval markers read-only during code work. [Operating policy](../../docs/workflow/operating-policy.md#requirements-review-before-implementation)
- **G1.** The [P05 closeout](../../docs/product/legacy-closeout.md#cross-phase-browser-acceptance-follow-up--2026-11-01) and [P07 local exit](../007-protected-readers-progress/evidence.md#phase-21-documentation-closeout--2026-11-17) establish the inherited catalogue and reader baseline. P08 still needs its own persistence, authorization and browser evidence.
- **Public fields.** CHK006 is answerable from the [specification](spec.md#authority-privacy-and-state-truth) and [wire projections](contracts/community-http.md#projection-definitions). T006 must reject a guest revision and require it for a verified viewer.
- **G2 and G3.** T021 records whole-backend acceptance. Every web task depends on that acceptance. T026 verifies a separately enacted P08 presentation amendment against D3. T027 implements the proposed [feedback mapping](contracts/community-http.md#arabic-feedback-and-recovery) only within that authority. T031 exercises the reviewed-selection correction (CHK020). [Owner decisions](spec.md#owner-decisions) · [G1–G4](plan.md#backend-acceptance-and-existing-ui-integration)
- **Execution evidence.** T001 opens `specs/009-community-moderation/evidence.md` during implementation. Use that file for actual results throughout these briefs. Record the task ID, source revision/worktree, exact command, discovered files, services, result, warnings and unresolved boundary. Preserve failures and identify cached results. Only create evidence files when there is evidence to record.

## Task briefs

Paths are repository-relative. Each checkbox and its indented brief form one unit. A dependency refers to the completed and verified output of the named task. For each brief, read the named source and design section, write or extend the specified regression alongside the behavior, perform the ordered change and record its check. Create the proposed P08 files at the listed paths. Edit existing owners in place. Appendix commands run from the repository root during IMPLEMENT.

**Shared read-before-edit references**

- **Contract** covers exact methods, authority, inputs, projections, errors and status codes. **Feedback** supplies the proposed Arabic copy, field, surface, safe action and fallback for each mapped case. [Wire contract](contracts/community-http.md#envelope-and-inputs) · [Projections](contracts/community-http.md#projection-definitions) · [Failures](contracts/community-http.md#http-middleware-and-failures) · [Feedback](contracts/community-http.md#arabic-feedback-and-recovery)
- **Storage** defines the five records, checks, transaction/lock order, transitions, upgrade and recovery. **Blueprints** assign the named operations and their algorithms. **Cases** V1–V6 identify real test boundaries and expected outcomes. [Storage](data-model.md#records-and-constraints) · [Transaction order](data-model.md#authority-and-write-order) · [Blueprints](plan.md#operation-blueprints) · [Cases](quickstart.md#cases-and-owners) · [Acceptance examples](quickstart.md#critical-acceptance-runs)
- For backend work read the [owner/rule matrix](plan.md#verification-and-review), [B rules](../../docs/engineering/backend-standard.md), [contracts](../../docs/engineering/api-contracts.md), [data](../../docs/engineering/data-patterns.md) and [security](../../docs/engineering/security.md). Apply B33 on every service/controller edit. Only imports and the exported class belong at top level. Private class helpers follow public methods. Rules, errors, mappers, queries and types have separate named owners.
- For web work read [web instructions](../../apps/web/AGENTS.md), the applicable installed Next.js guidance, [F rules](../../docs/engineering/frontend-standard.md) and [design](../../docs/design/design-system.md). Use the existing session, central transport and QueryClient. Check `vercel-react-best-practices` on React changes. Apply `clean-code-guard` after nontrivial production changes, `test-guard` after test changes, and `docs-guard` for technical documentation. Use the [code-style](../../docs/engineering/code-style.md), [review](../../docs/engineering/code-review.md) and [testing](../../docs/engineering/testing.md) guides at both acceptance gates.

### Intake and backend foundations

- [x] T001 Record the selected scope and preflight evidence in `specs/009-community-moderation/evidence.md`.

  **Depends on** none. **Trace** FR-001–FR-013, AE-005, G1.

  **Read first** The two P08 checklists, the G1 records above, `.specify/feature.json` and the operating policy.

  **Edit scope** `specs/009-community-moderation/evidence.md`.

  **Steps** At the start of an authorized scope, verify the effective pointer, branch, existing edits and predecessor evidence. Record review results from preflight, unresolved IDs, their owners, and the exact work they affect. Distinguish proposed source paths from existing ones. Recheck manifests and disposable test services before scheduling the relevant batch.

  **Verification** Use `git status --short --branch`, the read-only prerequisites command and document links. The record must identify whether the selected batch may proceed. A blocked gate stays open. This task never grants D3 or G2.

- [x] T002 Add the community records and forward migration in `packages/database/prisma/schema.prisma`.

  **Depends on** T001. **Trace** FR-001, FR-003–FR-012, AE-002, AE-003.

  **Read first** Storage, especially Records and constraints. Read `packages/database/prisma/migrations/20261115000000_reader_locator_checks/migration.sql` and the existing library upgrade test.

  **Edit scope** `packages/database/prisma/schema.prisma`, `packages/database/prisma/migrations/20261125000000_community_moderation/migration.sql`, `packages/database/src/index.ts`, `packages/database/tests/integration/community-domain.integration.test.ts` and only the reset statements in the [predecessor fixture inventory](#predecessor-fixture-resets-for-t002).

  **Steps** Add Comment, CommentLike, CommentReport, ModerationEvent and CommunityCommandReceipt with inverse relations on existing parents. Implement the specified indexes, XOR target, restrictive keys, revision and state checks, per-subject event uniqueness and one active filing per pair. Wrap new DDL in a transaction. Enforce canonical trimmed text and the 1,000 UTF-16-unit bound on stored bodies, snapshots and D1 fields. Export generated types or enums from the database package only where consumed. Add the five community tables to the same explicit TRUNCATE for each affected migrated parent reset in the inventory. Preserve staged pre-P08 fixtures and prior migration files. Enforce committed versus closed command-row shapes.

  **Verification** Run DB for the domain file. Use direct SQL against a freshly migrated disposable database to exercise both valid targets, invalid foreign keys, invalid state combinations, 500 supplementary characters versus one extra unit, and duplicate active filings. Initial P08 counts are zero. Run the listed API and database fixtures on the migrated disposable stores, including repeat setup/teardown. T021 reruns both complete suites.

- [x] T003 Prove a populated upgrade and migration recovery in `packages/database/tests/integration/community-upgrade.integration.test.ts`.

  **Depends on** T002. **Trace** FR-013, AE-002, SC-006.

  **Read first** Storage, Upgrade and recovery. Read `packages/database/tests/integration/library-upgrade.integration.test.ts` and `packages/database/tests/integration/global-setup.ts`.

  **Edit scope** `packages/database/tests/integration/community-upgrade.integration.test.ts`.

  **Steps** Populate the schema through the predecessor migration using genuine user, catalogue, media, library and reader relationships. Apply the P08 migration. Compare predecessor IDs, values, counts and migration checksums, then prove the empty new tables accept real relationships. Exercise failure partway through the DDL and recovery in a disposable database.

  **Verification** Run DB for the upgrade file. Verify old data remains usable after the failed attempt, the procedure permits a clean retry, and a successful application rollback can retain the additive schema. Capture migration identities and clean up both databases.

- [x] T004 Define shared inputs, reader commands and private acknowledgements in `packages/contracts/src/community/community.schema.ts`.

  **Depends on** T001. **Trace** FR-001–FR-007, FR-012, D1, V1.

  **Read first** Contract, Envelope and inputs. Read `packages/contracts/src/http/http.schema.ts`, `packages/contracts/src/content/content.schema.ts` and `packages/contracts/src/library/library.schema.ts`.

  **Edit scope** `packages/contracts/src/community/community.schema.ts`, `packages/contracts/src/community/community.schema.test.ts`, `packages/contracts/src/index.ts`.

  **Steps** Define target parameters, safe page bounds, text normalization, private command inputs, actor-scoped receipt states, operation-specific Ack/status schemas and shared conflict codes. Expose the inferred types from the package. Keep public output fields for T006. Bind one original command ID to one intent. Define `text` on create/edit, private readback and explicit `closeAttempt`, closed-key and confirmed-rollback conflicts. Define the operation and acknowledgement vocabulary for both actors here so a moderator receipt can also be read back by its authorized actor.

  **Verification** Run Contracts on the new tests. Cover blank/omitted, prohibited characters, UTF-16 boundaries, reason choices, extra keys/forged authority, success versus replay status, UUIDs and malformed acknowledgements.

- [x] T005 [US3] Define moderator contracts and bounded group decisions in `packages/contracts/src/community/moderation.schema.ts`.

  **Depends on** T004. **Trace** FR-008–FR-012, D1, D2, V1.

  **Read first** Contract rows from `listAdminComments` to `resolveReports`, the projection definitions and `apps/web/src/features/admin/types/admin.types.ts` for the existing vocabulary.

  **Edit scope** `packages/contracts/src/community/moderation.schema.ts`, `packages/contracts/src/community/moderation.schema.test.ts`, `packages/contracts/src/index.ts`.

  **Steps** Define strict queue and choice JSON search bodies, including integer pages and a JSON boolean for `reported`, plus detail, history and mutation schemas. Correlate outcome, comment revision and exact distinct reviewed pairs. Preserve nullability, status vocabulary and the private reported/current text distinction. Export from the same index in sequence.

  **Verification** Run Contracts. Cover 1, 100 and 101 members, duplicates, malformed versions, missing conditional hide revision, terminal field combinations, and the three optional note limits. Reject invalid inputs before any command.

- [x] T006 [US1] Define public and viewer discussion responses in `packages/contracts/src/community/community.schema.ts`.

  **Depends on** T004. **Trace** FR-001, FR-002, FR-005, FR-007, SC-005, CHK006.

  **Read first** Contract projection definitions and the spec’s Authority, Privacy, and State Truth. Use the public and verified-viewer field lists in the reconciled contract.

  **Edit scope** `packages/contracts/src/community/community.schema.ts`, `packages/contracts/src/community/community.schema.test.ts`, `packages/contracts/src/index.ts`.

  **Steps** Define separate strict public/viewer page shapes with fixed target identity, ordering metadata and the private actor flags. Use the reconciled allowlist for public rows and the current revision where authorized. Keep default decoration and exclude protected content and moderation fields.

  **Verification** Run Contracts. Inject a numerical revision, personal flags, report snapshots, internal notes or media locations into a public page and require rejection. Require the revision on the viewer response and verify actor-specific state is accepted only there.

- [x] T007 Share publication authority locks with the protected reader in `apps/api/src/modules/content/content.queries.ts`.

  **Depends on** T001. **Trace** FR-001, FR-003–FR-007, FR-012, AE-001.

  **Read first** Storage, Authority and write order. Read `lockReaderWriteTarget`, `lockCategoryEligibilityState`, `PUBLIC_READY_WORK_SQL`, `READER_ELIGIBLE_CHAPTER_SQL` and their progress/open callers.

  **Edit scope** `apps/api/src/modules/content/content.queries.ts`, `apps/api/src/modules/reader/reader.queries.ts`, `apps/api/src/modules/reader/reader.queries.integration.test.ts`.

  **Steps** Extract the common Work, optional Chapter, cover and relevant page/reference/asset locks as `lockDiscussionTargetAuthority`. Keep the original reader-specific progress, account and category ordering. Preserve current slug/number resolution for the reader and parent/UUID validation for P08, including a target changed while waiting.

  **Verification** Run API-DB for `src/modules/reader`. Add a real contested target/withdrawal case and compare reader opens, eligibility and progress handling. A discussion must acquire authority without opening a reader or writing progress.

- [x] T008 Implement command identity, atomic receipts and private readback in `apps/api/src/modules/community/community-command.ts`.

  **Depends on** T002, T004. **Trace** FR-003–FR-012, SC-002, AE-002.

  **Read first** Storage, Authority and write order, and the Reconcile an uncertain command blueprint. Read `apps/api/src/modules/library/library.service.ts` and `apps/api/src/modules/reader/chapter-opens.service.ts`.

  **Edit scope** `apps/api/src/modules/community/community-command.ts`, `apps/api/src/modules/community/community-read.service.ts`, `apps/api/src/modules/community/community.service.ts`, `apps/api/src/modules/community/community.errors.ts`, `apps/api/src/modules/community/community.rules.ts`, `apps/api/src/modules/community/community.types.ts`, `apps/api/src/modules/community/community.service.integration.test.ts`.

  **Steps** Lock and recheck the actor, serialize actor/command ID, compare the digest of normalized operation, target and reviewed set, then commit the effect and receipt once on the same transaction. Implement `getReceipt` on CommunityReadService and `closeAttempt` on CommunityService. Serialize closure on the original actor/key. Require the role for supplied and stored operations, map confirmed deadlock/serialization aborts to 409, and reject a delayed write on a closed key. Require current ADMIN for an admin receipt. Unknown and foreign keys return the same unconfirmed shape.

  **Verification** Run API-DB on the service file. Use independent transactions for same key/same input and different input, rollback before receipt, replay after a later state change, unknown/foreign IDs and a demoted admin. Exercise closure before and after the original, repeat closure and force a confirmed create rollback. Expect one effect at most, minimal historical acknowledgement or the specified conflict. Check B33. A foreign or missing key yields the same unconfirmed state. A removed ADMIN role bars administrative readback. A receipt after withdrawal acknowledges the original operation without revealing the current target.

### Discussion and moderation backend

- [x] T009 [US1] Implement public and viewer discussion reads in `apps/api/src/modules/community/community-read.service.ts`.

  **Depends on** T006, T007, T008. **Trace** FR-001, FR-002, FR-005, FR-007, SC-001, SC-005.

  **Read first** Read a Work or Chapter discussion blueprint and the eligibility SQL in `apps/api/src/modules/content/content.queries.ts`. Follow `apps/api/src/modules/library/library-read.service.ts`.

  **Edit scope** `apps/api/src/modules/community/community-read.service.ts`, `apps/api/src/modules/community/community.queries.ts`, `apps/api/src/modules/community/community.mapper.ts`, `apps/api/src/modules/community/community.types.ts`, `apps/api/src/modules/community/community-read.integration.test.ts`.

  **Steps** Implement `listDiscussion` and `listViewerDiscussion`. Resolve the actual target in one snapshot, apply identical predicates to list and total, fetch only allowed author fields and like counts, then join the viewer’s own flags on the private path. Use 25 rows, newest first with the documented tie-break.

  **Verification** Run API-DB on the new read suite. Seed the four target/family combinations and equal timestamps. Traverse stable pages, distinguish empty from unavailable, withdraw one Chapter, reject a mismatched parent and prove zero private fields, media reads, opens or progress writes. Check B33.

- [x] T010 [US1] Implement comment creation, owner edits and soft deletion in `apps/api/src/modules/community/community.service.ts`.

  **Depends on** T007, T008. **Trace** FR-003, FR-004, FR-012, SC-001, SC-002.

  **Read first** Publish, edit and remove blueprint and Storage state transitions. Reuse T007 authority and T008 command handling. Read `apps/api/src/modules/library/library.service.integration.test.ts` for fixture and transaction conventions.

  **Edit scope** `apps/api/src/modules/community/community.service.ts`, `apps/api/src/modules/community/community.queries.ts`, `apps/api/src/modules/community/community.rules.ts`, `apps/api/src/modules/community/community.errors.ts`, `apps/api/src/modules/community/community.service.integration.test.ts`.

  **Steps** Implement `createComment`, `editComment`, `deleteOwnComment`. Derive actor, ID and time on the server, lock and recheck eligibility and exact owner, compare version and write once. Preserve related data and history. Same-text edits at the current version retain the revision.

  **Verification** Run API-DB on the service file. Cover blank, 1,000 and 1,001 units, another owner, withdrawal, stale/hidden/deleted records and two identical bodies with distinct intent IDs. Verify durable text/revision, affected row counts and receipt identity. Check B33.

- [x] T011 [US2] Persist likes and private reports under contention in `apps/api/src/modules/community/community.service.ts`.

  **Depends on** T010. **Trace** FR-005–FR-007, FR-011, FR-012, D2, SC-003.

  **Read first** Set or clear a like and file a report blueprint, the five model definitions and T004 command schemas.

  **Edit scope** `apps/api/src/modules/community/community.service.ts`, `apps/api/src/modules/community/community.queries.ts`, `apps/api/src/modules/community/community.rules.ts`, `apps/api/src/modules/community/community.errors.ts`, `apps/api/src/modules/community/community.service.integration.test.ts`.

  **Steps** Implement `setLike` as a desired boolean with relation version, retaining the false revision. For `fileReport`, lock a visible eligible comment, reject self-filing, recognize the caller’s active duplicate, compare observed revision and save the exact authoritative body and version. Classify only the named active-report uniqueness violation after rollback. Renderable text stays plain throughout. An active duplicate remains private to its reporter and preserves the existing filing.

  **Verification** Run API-DB on the service file. Exercise two connections and two actors, delayed unlike/like, active duplicate under review, new filing after closure, separate snapshots before/after edit, and a stale first submission. Assert no extra like, visibility change or exposed reporter.

- [x] T012 [US3] Implement privileged moderation searches and details in `apps/api/src/modules/community/moderation.service.ts`.

  **Depends on** T005, T011. **Trace** FR-008, FR-011, D2, SC-004, SC-005.

  **Read first** Search and investigate blueprint, Contract projection definitions and the existing `apps/web/src/features/admin/components/AdminComments/AdminComments.tsx` filter/metric logic.

  **Edit scope** `apps/api/src/modules/community/moderation.service.ts`, `apps/api/src/modules/community/moderation.queries.ts`, `apps/api/src/modules/community/community.mapper.ts`, `apps/api/src/modules/community/community.types.ts`, `apps/api/src/modules/community/moderation.service.integration.test.ts`.

  **Steps** Implement `listAdminComments`, `listAdminReports`, `getAdminComment`, `getAdminReport`, `listHistory` and `listFilterChoices`. Check current ADMIN before selecting private columns in the snapshot. Use literal bounded search, eight-row pages, exact Work/Chapter filters, filtered pagination totals and full-queue metrics. Keep comment-context links and paginate related filings/history independently.

  **Verification** Run API-DB on the moderation service suite. Exercise cross-page lookups, a comment with only closed filings, unmatched filters, withdrawn targets, and two reports bracketing an edit. A guest, reader or demoted admin sees no snapshots or notes. Check B33.

- [x] T013 [US3] Make visibility and individual report transitions auditable in `apps/api/src/modules/community/moderation.service.ts`.

  **Depends on** T008, T012. **Trace** FR-008–FR-012, D1, SC-004.

  **Read first** Moderate a comment or an individual report blueprint, Storage transitions and Contract defaults for quick hide, detail hide and administrative closure.

  **Edit scope** `apps/api/src/modules/community/moderation.service.ts`, `apps/api/src/modules/community/moderation.queries.ts`, `apps/api/src/modules/community/community.rules.ts`, `apps/api/src/modules/community/community.errors.ts`, `apps/api/src/modules/community/moderation.service.integration.test.ts`.

  **Steps** Implement `setVisibility`, `startReview`, `dismissReport` with current ADMIN, expected revision, transition and event in one command. Distinguish hidden from author-deleted. Preserve withdrawal on normal reads, terminal history and account state. A committed retry cannot create another event or undo a later action.

  **Verification** Run API-DB on the moderation service suite. Exercise quick/detail defaults, 1,000/1,001-unit reasons and notes, open to review, dismissal from either active state, demotion and attempts to restore an owner-deleted comment. Compare the exact events, receipt and durable states. Check B33.

- [x] T014 [US3] Resolve exactly the reviewed reports in one transaction in `apps/api/src/modules/community/moderation.service.ts`.

  **Depends on** T013. **Trace** FR-009–FR-012, D2, AE-002, SC-004.

  **Read first** Resolve the reviewed reports blueprint, all four ordered steps, and Quickstart cases 1 and 2. Read T005’s discriminated schema and T008’s command transaction.

  **Edit scope** `apps/api/src/modules/community/moderation.service.ts`, `apps/api/src/modules/community/moderation.queries.ts`, `apps/api/src/modules/community/community.errors.ts`, `apps/api/src/modules/community/moderation.service.integration.test.ts`.

  **Steps** Implement `resolveReports` for one or 1–100 distinct submitted ID/version pairs. Lock the selected comment and exact members in stable order. Reject a changed, missing, wrong-comment or terminal member. Require reviewed comment revision for a hide. Apply the named outcome, at most one hide, per-report events and receipt atomically. Preserve unrelated, previously closed and newly arrived reports.

  **Verification** Run API-DB. R1/R2 reviewed plus late R3 gives two closures and R3 open. A stale R2 rejects the whole decision. Inject a database fault after a tentative hide and before the final disposition in a disposable transaction fixture. Assert zero partial effects, restore the fixture, cover all four outcomes and same-key replay. Check B33.

### HTTP contracts, verification and backend acceptance

- [x] T015 Protect community routes before parsing and logging in `apps/api/src/app.ts`.

  **Depends on** T004. **Trace** FR-001, FR-008, FR-012, AE-001, SC-005.

  **Read first** Contract HTTP middleware and failures. Read `createApp`, `apiRouteIdentity`, `sanitizeRequestQuery`, `sanitizeRequestForLog`, the reader limiter and existing auth/CSRF/error middleware.

  **Edit scope** `apps/api/src/app.ts`, `apps/api/src/infrastructure/logger/request-sanitizer.ts`, `apps/api/src/infrastructure/logger/request-sanitizer.test.ts`, `apps/api/src/middlewares/rate-limit.middleware.ts`, `apps/api/src/middlewares/index.ts`, `apps/api/src/app.integration.test.ts`.

  **Steps** Classify the exact guest GETs by method and path. Apply no-store to public and private/no-store plus appended credential Vary to all other community responses, including unmatched subpaths. Sanitize dynamic paths and redact query/body values before logging and envelope construction. Export an actor-keyed shared limiter of 30 writes per minute for composition.

  **Verification** Run API-unit for request sanitization and API-DB for `src/app.integration.test.ts`. Send malformed JSON/private queries and unknown routes through real middleware. Assert early errors carry the correct headers, Vary is preserved, and sentinel values stay out of logs and error paths. T016/T017 exercise the mounted limiter.

- [x] T016 [US1] Mount discussion, participation and receipt HTTP operations in `apps/api/src/modules/community/dto/community.dto.ts`.

  **Depends on** T009, T011, T015. **Trace** FR-001–FR-007, FR-012, US2, AE-001, AE-003.

  **Read first** Contract reader operations through `closeAttempt`. Read `apps/api/src/modules/library/library.routes.ts`, `library.controller.ts` in that module, `apps/api/src/router.ts`, and `apps/api/src/library.integration.test.ts`.

  **Edit scope** `apps/api/src/modules/community/dto/community.dto.ts`, `apps/api/src/modules/community/community.controller.ts`, `apps/api/src/modules/community/community.routes.ts`, `apps/api/src/modules/community/index.ts`, `apps/api/src/modules/index.ts`, `apps/api/src/router.ts`, `apps/api/src/community.integration.test.ts`.

  **Steps** Re-export shared DTOs. Bind the two target path variants to the same operation owners. Mount public GETs before private handlers. Build services, auth and the one write limiter in composition. For private writes apply authentication, CSRF, limiter and strict validation in contract order. Scope auth to its own routes so admin routes can be mounted safely. Return 201 for first create/report, 200 for committed replay, with validated identity and safe errors.

  **Verification** Run API-DB for `src/community.integration.test.ts`. Use genuine bearer/session and CSRF flows plus guest calls to exercise each of the nine reader/recovery operations. Assert `body.text` for blank/1,001-unit create/edit and `body` for a root validation issue. Test authenticated, CSRF-protected closure with its target UUID in the path. Assert statuses, actor isolation, real effects, no-store, public/private shapes and no automatic effects from reads. Check B33.

- [x] T017 [US3] Mount role-protected moderator HTTP operations in `apps/api/src/modules/community/moderation.controller.ts`.

  **Depends on** T014, T016. **Trace** FR-008–FR-012, AE-001, AE-002, SC-005.

  **Read first** Contract last ten operations, `apps/api/src/middlewares/authorization.middleware.ts`, the T016 service graph and the private history and resolution projections.

  **Edit scope** `apps/api/src/modules/community/moderation.controller.ts`, `apps/api/src/modules/community/moderation.routes.ts`, `apps/api/src/modules/community/dto/community.dto.ts`, `apps/api/src/modules/community/index.ts`, `apps/api/src/modules/index.ts`, `apps/api/src/router.ts`, `apps/api/src/community-moderation.integration.test.ts`.

  **Steps** Bind the six moderation reads and four commands to ModerationService. Require authentication and current ADMIN on every route, check CSRF on commands and POST searches. Only domain commands use the shared write limiter here. For all three search POSTs reject URL filters and verify that private search text is confined to the JSON request body. Compare real parsed inputs, safe error status/code and private results against the contract. Do not dispatch a separate hide from the controller.

  **Verification** Run API-DB for `src/community-moderation.integration.test.ts` with two admins, ordinary, pending and suspended actors. Exercise each HTTP operation including direct detail IDs, wrong-comment members, missing CSRF and grouped conflict. Inspect persisted state after denials and verify route-only errors. Check B33.

- [x] T018 Publish operation-specific OpenAPI definitions in `apps/api/src/infrastructure/openapi/community.openapi.ts`.

  **Depends on** T017. **Trace** FR-001–FR-012, AE-001, AE-003, V1.

  **Read first** Contract method/path table and `buildOpenApiDocument` in `apps/api/src/infrastructure/openapi/openapi.ts`. Compare the actual routers from T016/T017.

  **Edit scope** `apps/api/src/infrastructure/openapi/community.openapi.ts`, `apps/api/src/infrastructure/openapi/openapi.ts`, `apps/api/src/infrastructure/openapi/openapi.test.ts`.

  **Steps** Export `communityPaths` for the mounted paths. Use the shared schemas, actual status pairs, private/public security, required headers, bodyless GETs, strict JSON bodies for all three moderator searches and operation-specific errors. The three Work/Chapter variants each need distinct ForWork/ForChapter operation IDs.

  **Verification** Run API-unit for `src/infrastructure/openapi/openapi.test.ts`. Cover 19 logical operations across 22 method/path combinations, unique IDs, public/private separation and 200/201 replay semantics. Compare with real HTTP results. Cross-check bodyless GET rules, malformed input, and the contract's domain errors, including closed command and confirmed rollback against the real middleware status.

- [x] T019 Exercise publication, account races and failure recovery across HTTP in `apps/api/src/community.integration.test.ts`.

  **Depends on** T017, T018. **Trace** FR-001–FR-012, AE-001–AE-003, SC-002–SC-005.

  **Read first** Quickstart V2/V3 and its six critical cases. Read `apps/api/src/test-support/http-server.test-helper.ts`, `apps/api/src/test-support/content-publication-fixture.test-helper.ts`, and the existing API Testcontainers global setup.

  **Edit scope** `apps/api/src/community.integration.test.ts`, `apps/api/src/community-moderation.integration.test.ts`, `apps/api/src/modules/community/community.service.integration.test.ts`, `apps/api/src/modules/community/moderation.service.integration.test.ts`.

  **Steps** Use independent real database clients and authenticated requests. Control both commit orders for withdrawal/account suspension/role loss. Exercise lost responses before and after commit, correct key replay, changed-payload conflict and lookup by another actor. Verify original-first and closure-first orders after reload, repeat closure, and distinguish a proven rollback from a dropped response. Hit shared limits across different write operations. Probe early 400/401/403/404/413/429/500 and 503 where reachable without weakening production controls.

  **Verification** Run API-DB for `community` and the predecessor API regression set below. Assert result envelopes, retained rows, private headers and safe logs. Reconcile each controlled interleaving to a single legal outcome. Remove synthetic faults, accounts and test media and close resources.

- [x] T020 Review all backend owners and resolve in-scope findings in `specs/009-community-moderation/evidence.md`.

  **Depends on** T003, T019. **Trace** FR-001–FR-012, AE-005, G2 review.

  **Read first** Plan Verification and review, code-review and code-style guides, and complete changed paths from T002–T019 including callers and tests.

  **Edit scope** `specs/009-community-moderation/evidence.md`.

  **Steps** Review contracts, migration, authority locks, command transaction, controllers, routes, early headers, limiter and OpenAPI against applicable B01–B54 and the plan matrix. Check B33 on every service/controller and inspect mapping, file ownership, abstraction, failures, data retention and review skills. Repairs are bounded to the applicable producer task’s listed files and regressions.

  **Verification** Record concrete file/rule evidence, applicability, unresolved findings and separate requirements and engineering verdicts. Run affected package type/lint, formatting and the owning tests after any repair. A failing verdict keeps G2 open.

- [x] T021 Record whole-backend acceptance before web integration in `specs/009-community-moderation/evidence.md`.

  **Depends on** T020. **Trace** FR-001–FR-012, AE-001–AE-003, AE-005, G2.

  **Read first** Quickstart V1–V3, G2 in the plan and actual T020 findings. Read the API/database Vitest configs and the two separate container global setups.

  **Edit scope** `specs/009-community-moderation/evidence.md`.

  **Steps** Run the full contracts, database and API package checks and predecessor regressions specified under G2 commands. Record actual discovery, services, migration identities, source identity and distinct review verdicts. Confirm all 20 predecessor reset owners ran against the migrated schema. Reconcile first install/upgrade, every route, racing writes and rollback, privacy and retained reader/library behavior.

  **Verification** Admit G2 only on passing complete evidence with required review findings resolved. Docker, PostgreSQL, auth, private test media and actual HTTP must have been exercised at their stated boundaries. Record the reason and keep web consumers pending if any part is unavailable.

### Web integration after backend acceptance

- [x] T022 Prevent automatic authentication replay for P08 private requests in `apps/web/src/services/api/api-client.ts`.

  **Depends on** T021. **Trace** FR-012, AE-004, V4.

  **Read first** Client lifecycle blueprint. Read the existing Axios augmentation, `furyPublicRead` and the 401 refresh and `apiClient.request(config)` path in the central client.

  **Edit scope** `apps/web/src/services/api/api-client.ts`, `apps/web/src/services/api/api-client.test.ts`.

  **Steps** Add the opt-in `furySkipAuthReplay` flag to the typed request config. For opted-in requests propagate the original 401 before refresh or replay. Preserve public credential stripping and the established behavior of other authenticated callers.

  **Verification** Run Web for `src/services/api/api-client.test.ts` at the final adapter. Show exactly one P08 write on 401, zero refresh/replay for a flagged request, and the existing refresh behavior on an unflagged request.

- [x] T023 Add validated reader and moderator API adapters in `apps/web/src/features/community/api/community.api.ts`.

  **Depends on** T022. **Trace** FR-001–FR-012, V4.

  **Read first** Contract including its conflict table. Read `apps/web/src/features/library/api/library.api.ts`, its tests, and T018’s published routes.

  **Edit scope** `apps/web/src/features/community/api/community.api.ts`, `apps/web/src/features/community/api/moderation.api.ts`, `apps/web/src/features/community/api/community.api.test.ts`, `apps/web/src/features/community/api/moderation.api.test.ts`, `apps/web/src/features/community/model/community.errors.ts`.

  **Steps** Implement the named operations using the central client, strict status/envelope/target/action checks and AbortSignal. Use credential-free public reads and disable replay for private calls. Classify validated failures by operation, safe code/field and dispatch certainty. A malformed write acknowledgement stays uncertain.

  **Verification** Run Web for `src/features/community/api`. Cover both targets, scoped and public credentials, 200/201 versus malformed or mismatched responses, empty/denied reads and one outgoing request for each deliberate write. Assert the three moderator searches never place a sentinel in request URLs, browser URLs or logs. Validate committed/closed/unconfirmed states for reads and disallow unconfirmed on closure. Protect notes and raw error text.

- [x] T024 [US1] Fence reader queries, drafts and pending actions by session and target in `apps/web/src/features/community/hooks/community.access.ts`.

  **Depends on** T023. **Trace** FR-001–FR-007, FR-012, SC-002.

  **Read first** Client lifecycle and Reconcile an uncertain command blueprints. Read `apps/web/src/features/library/hooks/library.access.ts`, its hooks and `apps/web/src/features/auth/hooks/auth.hooks.ts`.

  **Edit scope** `apps/web/src/features/community/hooks/community.access.ts`, `apps/web/src/features/community/hooks/community.hooks.ts`, `apps/web/src/features/community/model/community.keys.ts`, `apps/web/src/features/community/hooks/community.hooks.test.tsx`, `apps/web/src/features/auth/hooks/auth.hooks.ts`, its `auth.hooks.test.tsx`, and proposed sibling `auth.session-generation.ts` for the non-secret generation only.

  **Steps** Implement `useDiscussion` and `useDiscussionActions` with separate public and session-scoped queries, per-operation pending ownership and matching refetch. Use an opaque intent in mutation state. Retain same-context editable input in memory. Persist only actor/session-bound operation, key and target for readback in the tab. Rotate the origin-local generation at auth login/termination, preserve it on token refresh and check it across tabs and reloads. Clear mismatched sessions and handle unavailable storage. On uncertainty wait for settlement, read the original receipt. Retry only identical input still in memory. After reload disable re-entry on the old key, allow explicit closure, read back on a lost closure response and require a new deliberate key after confirmed closure.

  **Verification** Run Web for `src/features/community/hooks/community.hooks.test.tsx` with a real QueryClient. Also run `pnpm --filter @fury/web test src/features/auth/hooks/auth.hooks.test.tsx` for generation rotation and refresh stability. Exercise cross-tab account switch, same-account re-login, target switch, concurrent remount, offline/reconnect, lost replies both sides of commit and reload without the draft. Late responses cannot reverse denial or dispatch a mutation.

- [x] T025 [US3] Fence moderator queues, detail and grouped commands by role in `apps/web/src/features/community/hooks/moderation.hooks.ts`.

  **Depends on** T024. **Trace** FR-008–FR-012, V4.

  **Read first** Search and investigate, Resolve the reviewed reports and Client lifecycle blueprints. Reuse T024 pending and session ownership.

  **Edit scope** `apps/web/src/features/community/hooks/moderation.hooks.ts`, `apps/web/src/features/community/hooks/moderation.hooks.test.tsx`, `apps/web/src/features/community/hooks/community.access.ts`, `apps/web/src/features/community/model/community.keys.ts`.

  **Steps** Implement `useModerationQueue`, `useModerationDetail`, `useModerationActions`. Scope keys by authorized session, target and filters. Keep raw search text out of diagnostic keys. Preserve a frozen decision through background refetch. Apply T024's closure rules to moderator commands, rechecking ADMIN for all acknowledgements. After matching acknowledgement refresh relevant queues, detail, history and affected public/viewer state. Drop protected results immediately on role loss.

  **Verification** Run Web for `src/features/community/hooks/moderation.hooks.test.tsx`. Use a real QueryClient. Simulate denial followed by older success, filter/page changes, malformed acknowledgements and two reviewed reports plus one arrival. Check that stale rejection retains the note only while authorized and dispatches no follow-up hide.

- [x] T026 Verify presentation authority and capture the existing page baseline in `specs/009-community-moderation/evidence.md`.

  **Depends on** T021. **Trace** FR-013, D3, G3, AE-004.

  **Read first** Constitution VI, spec Owner decisions, the affected routes in Scope and Current Reality, [design reference](../../DESIGN-SYSTEM.md) and Quickstart V5. Read `output/playwright/p07-phase20-final-visuals.cjs` for the local capture convention.

  **Edit scope** `specs/009-community-moderation/evidence.md`, `output/playwright/p08-community-moderation.cjs`.

  **Steps** Record the separately adopted amendment and map its exact placements, labels, states and accessibility scope to T027–T032. On an isolated running build, capture pre-change Work and both Chapter presentations and admin queues/dialogs at narrow/wide sizes with test-only accounts. Record build, routes and viewport. Extend the proposed browser runner with this baseline mode only. Match every display change to the actual amendment. Link evidence to the exact constitutional section and the baseline screenshots for the affected route.

  **Verification** Use Playwright against the intended local services. Store sanitized captures under `output/verification/p08-community-moderation/` and link them from the evidence record. In the current constitution G3 is blocked. If admitted scope is narrower, identify the exact affected task/placement and leave it open.

- [x] T027 Implement the admitted Arabic feedback and recovery mappings in `apps/web/src/features/community/model/community.feedback.ts`.

  **Depends on** T023, T026. **Trace** FR-003, FR-006, FR-009, FR-011–FR-013, D1, D3.

  **Read first** Feedback table, its field-path rules and T026’s enacted scope. Use the existing text-discussion field owner and contract’s named messages for the event being mapped.

  **Edit scope** `apps/web/src/features/community/model/community.feedback.ts`, `apps/web/src/features/community/model/community.feedback.test.ts`, `apps/web/src/features/community/model/community.errors.ts`.

  **Steps** Map client validation and safe server code/path to the approved Arabic text, field, eligible surface and safe action. Distinguish blank versus invalid reasons, overlength body/notes, unavailable/stale, duplicate, 401/403, rate limit and unknown read versus uncertain write. Map `body.text`, `body.reviewed`, confirmed rollback and each closure outcome to their exact field or action messages. Only a matching committed acknowledgement confirms the original action. T031 wires the selection mapping to the admitted dialog.

  **Verification** Run Web for `src/features/community/model/community.feedback.test.ts`. Assert exact admitted strings for each field and fallback, the draft/focus action and safe refusal to display raw diagnostics or private state. Form-level display and announcements are exercised in T028–T031.

- [x] T028 [US1] Connect the shared discussion model to both Chapter readers in `apps/web/src/features/community/components/CommunityDiscussion.tsx`.

  **Depends on** T024, T027. **Trace** FR-001–FR-007, FR-012, FR-013, US2, SC-001–SC-003.

  **Read first** Read both discussion components, `ChapterReaderScreen` including its text route, the admitted D3 scope and the Client lifecycle blueprint. Preserve protected descriptor admission and each variant’s existing presentation.

  **Edit scope** `apps/web/src/features/community/components/CommunityDiscussion.tsx`, `apps/web/src/features/story/components/CommentsSection/CommentsSection.tsx`, `apps/web/src/features/text-stories/components/TextDiscussion/TextDiscussion.tsx`, `apps/web/src/features/reader/components/ChapterReaderScreen.tsx`, `apps/web/src/features/text-stories/components/TextChapterReader/TextChapterReader.tsx`, `apps/web/src/features/story/components/CommentsSection/CommentsSection.test.tsx`, `apps/web/src/features/text-stories/components/TextChapterReader/TextChapterReader.test.tsx`, `apps/web/src/app/story/[id]/chapter/[chapterId]/page.test.tsx`.

  **Steps** Create the common binding and pass canonical descriptor Work slug and Chapter UUID to both variants. The text reader currently receives title/number and an empty local discussion, so pass its admitted target explicitly. Wire paged public/viewer reads, composer, owner edit/delete, likes and report reason/description. Keep Chapter navigation, focus and existing status regions. Validate fields through T027 and disable duplicate dispatch.

  **Verification** Run Web for the listed component suites and exact Chapter route test. Cover guest and denied reader, blank/overlong body, missing/invalid report reason, retained description after stale text, lost acknowledgement, confirmed success, target switch and discussion-only failure. Assert the Arabic text, field focus and independent protected reader. For comment text and public author display names containing markup-like characters, assert literal text and no injected element.

- [x] T029 [US1] Mount Work discussions and retire reader sample records in `apps/web/src/features/public-catalog/components/PublicWorkDetails.tsx`.

  **Depends on** T028. **Trace** FR-001–FR-007, FR-012, FR-013, US2, SC-001, SC-006.

  **Read first** Read both Work detail branches, the shared T028 component, its tests, and actual importers of `STORY_COMMENTS`, `FixtureComment` and `COMMENTS`. Follow T026’s placements.

  **Edit scope** `apps/web/src/features/public-catalog/components/PublicWorkDetails.tsx`, `apps/web/src/features/text-stories/components/TextWorkDetails/TextWorkDetails.tsx`, `apps/web/src/features/public-catalog/components/PublicWorkDetails.test.tsx`, `apps/web/src/features/text-stories/components/TextWorkDetails/TextWorkDetails.test.tsx`, `apps/web/src/features/story/data/comments.ts`, `apps/web/src/features/text-stories/data/textStories.ts`, `apps/web/src/features/story/components/CommentsSection/CommentsSection.tsx`, `apps/web/src/features/text-stories/components/TextDiscussion/TextDiscussion.tsx`.

  **Steps** Bind the canonical Work slug once per illustrated/text branch. Keep the Work independent of its Chapters and a discussion error independent of valid detail. Remove replaced row collections, local IDs and like/report/deletion paths when their callers are wired. Preserve unrelated story fixture fields and Work detail navigation.

  **Verification** Run Web for PublicWorkDetails, TextWorkDetails, CommentsSection and TextChapterReader. Verify two distinct target pages, actual empty state, owner changes after refetch, Arabic failure/recovery, no invented rows and no protected bytes or reader progress. Audit all remaining fixture references with `rg`.

- [x] T030 [US3] Wire moderator comment searches and visibility decisions in `apps/web/src/features/admin/components/AdminComments/AdminComments.tsx`.

  **Depends on** T025, T027. **Trace** FR-008, FR-009, FR-011–FR-013, D3, SC-004, SC-005.

  **Read first** Search and investigate and Moderate a comment blueprints, the current table/dialog and `apps/web/src/features/admin/hooks/use-admin-dialog-focus.ts`. Use the approved Arabic feedback and T026 baseline.

  **Edit scope** `apps/web/src/features/admin/components/AdminComments/AdminComments.tsx`, `apps/web/src/features/admin/components/AdminComments/AdminCommentDetailsModal.tsx`, `apps/web/src/features/admin/components/AdminComments/AdminComments.test.tsx`, `apps/web/src/features/admin/types/admin.types.ts`, `apps/web/src/features/admin/types/admin.types.test.ts`.

  **Steps** Replace local filtering and synchronous mutations with the persisted queue, detail, related links/history and `setVisibility`. Reset paging on filters, keep context links working outside the current page, use exact Chapter choices and distinguish owner-deleted. Apply quick/detail reasons and keep the dialog/note on validation or stale state. Limit shared type/label changes to the admitted moderator vocabulary and reuse the persisted contract for row types.

  **Verification** Run Web for AdminComments. Cover two pages, reported-only including historical filings, totals versus filtered rows, denied details, a 1,001-unit hide reason, stale hide, restore and loss of role. Assert exact admitted field text, announced status and returned focus.

- [x] T031 [US3] Wire report investigation, single and reviewed-group decisions in `apps/web/src/features/admin/components/AdminReports/AdminReports.tsx`.

  **Depends on** T025, T027. **Trace** FR-008–FR-013, D1–D3, SC-004, CHK020.

  **Read first** Resolve the reviewed reports blueprint, the existing `onResolveRelated` callback, Contract detail fields and Feedback. Use the field-specific `body.reviewed` wording and placement under matching G3 authority.

  **Edit scope** `apps/web/src/features/admin/components/AdminReports/AdminReports.tsx`, `apps/web/src/features/admin/components/AdminReports/AdminReportDetailsModal.tsx`, `apps/web/src/features/admin/components/AdminReports/AdminReports.test.tsx`, `apps/web/src/features/community/model/community.feedback.ts`, `apps/web/src/features/community/model/community.feedback.test.ts`.

  **Steps** Bind real queues, filters, comment links, independently paginated related reports/history and distinctly labeled report-time/current text. Default to the open primary report and reset on close or primary-record change. Preserve explicit selections across related pages. Inspect each additional active report before adding it, and show selected IDs and count before confirmation. Replace comment-ID-only resolution with the exact reviewed ID/version set and conditional comment version. Associate actions with the current detail, keep the note on conflict, and use one command for resolution plus hide. Reject 101 locally with the admitted Arabic instruction to select a smaller group.

  **Verification** Run Web for AdminReports and community.feedback. Assert single default on first open, reopen and primary change, deliberate multi-page selection, single resolution and dismissal, two reviewed plus one late arrival, all-or-nothing stale refusal, 100 accepted/101 rejected without dispatch, retained note, unknown-outcome readback, private text access and exact dialog feedback/focus. Include markup-like descriptions, hide reasons and resolution notes. Both report-time and current text must be plain text in the admitted moderator view.

- [x] T032 Remove local admin moderation state and preserve other previews in `apps/web/src/features/admin/context/admin-context.tsx`.

  **Depends on** T030, T031. **Trace** FR-008, FR-012, FR-013, SC-006.

  **Read first** Client lifecycle, fixture retirement and accessibility blueprint. Read `deriveAdminMetrics`, `useAdminData`, the shell’s active-report count, existing routes and remaining importers before removing exports.

  **Edit scope** `apps/web/src/features/admin/context/admin-context.tsx`, `apps/web/src/features/admin/hooks/use-admin-moderation-actions.ts`, `apps/web/src/features/admin/data/adminFixtures.ts`, `apps/web/src/features/admin/model/admin-metrics.ts`, `apps/web/src/features/admin/components/AdminLayout/AdminLayout.tsx`, `apps/web/src/features/admin/context/admin-context.test.tsx`, `apps/web/src/features/admin/components/AdminLayout/AdminLayout.test.tsx`, `apps/web/src/features/admin/components/AdminDashboard/AdminDashboard.test.tsx`.

  **Steps** Retire `INITIAL_ADMIN_COMMENTS`, `INITIAL_ADMIN_REPORTS` and local moderation actions after both queues detach. On the two P08 pages use authorized open + under-review totals and the admitted unavailable state/notice. Preserve the separate dashboard’s existing open-report baseline and other shell previews, including their displayed counts. Leave unrelated admin stores intact.

  **Verification** Run Web for admin-context, AdminDashboard, AdminLayout, AdminComments and AdminReports. Compare pre-change unrelated preview values, loading/error/role loss on P08 pages, and a fresh database with zero moderation rows. Audit live fixture imports and local mutators.

### Integrated verification and phase exit

- [x] T033 Prove the integrated journeys on a production build in `output/playwright/p08-community-moderation.cjs`.

  **Depends on** T026, T029, T032. **Trace** FR-001–FR-013, AE-004, SC-001–SC-006, V5.

  **Read first** Quickstart Environment and Critical acceptance runs, T026’s captures and the admitted presentation. Use the existing Playwright workflow and the two actual start scripts.

  **Edit scope** `output/playwright/p08-community-moderation.cjs`, `specs/009-community-moderation/evidence.md`.

  **Steps** Extend the browser runner for an independent guest, author, reporters and admins. Exercise both Work types and both Chapter readers against real data across reloads. File, edit, compare the two texts in admin, like, hide, restore and resolve. Capture the two-reviewed-plus-one-late case, a competing state change, outage/unknown acknowledgement and account switch. Correlate browser observations with persisted results.

  **Verification** Use Browser checks below. Verify Arabic messages, fields, retained drafts, RTL narrow/wide, keyboard/dialog focus and reduced motion. Compare before/after screenshots and verify protected reader access and unchanged opens/progress on discussion-only access. Record sanitized evidence and remove disposable sessions, services and media. Include a harmless markup-shaped sentinel in public comments and private moderation notes, and compare guest, reader and ADMIN responses after reload.

- [x] T034 Review integrated code, localized feedback and predecessor compatibility in `specs/009-community-moderation/evidence.md`.

  **Depends on** T033. **Trace** FR-001–FR-013, AE-004, AE-005, G4 review.

  **Read first** Read the original changed files and their callers across T022–T033, plan rule matrix, current constitution and T020/G2 verdicts. Use the review procedure and the F01–F31 rules applicable to each path.

  **Edit scope** `specs/009-community-moderation/evidence.md`.

  **Steps** Trace actual page to component, hook, adapter, real API and stored result. Review error/field ownership, draft and pending lifetime, privacy after denial, no automatic write replay and bounded fixture cleanup. Compare admitted visible changes to T026 and T033. Apply the named web/code/test/docs skills. Repair only in the named producer paths and rerun their checks. Reopen backend review and G2 for an affected backend repair before readmitting consumers.

  **Verification** Record separate requirements/standards verdicts, file/rule findings, dispositions and actual type/lint/format outcomes. Exercise changed race-sensitive web suites in five independent shuffled processes. Inspect real browser evidence for F31. A warning or missing case must have an explicit disposition.

- [x] T035 Record full P08 exit results and remaining boundaries in `specs/009-community-moderation/evidence.md`.

  **Depends on** T034. **Trace** FR-001–FR-013, AE-001–AE-005, SC-001–SC-006, G4.

  **Read first** Read the plan’s gate table, all P08 task evidence, Quickstart V6 and `scripts/check-web-routes.mjs`. Recheck source/build identity against the final workspace.

  **Edit scope** `specs/009-community-moderation/evidence.md`.

  **Steps** Run the full repository verification and separate route smoke on the intended production build. Reconcile every story and success criterion to fresh or explicitly identified reused evidence and both review verdicts. Re-run affected journeys if a repair changed their build or behavior. List actual completed task IDs, remaining prerequisites, warnings and unverified release/device boundaries.

  **Verification** Use Exit below. Record migration/build identities, local route and browser outcomes and full command results. Only mark G4 once G2, applicable G3, V4–V6 and all required criteria have evidence. Record local acceptance separately from deployment, real production data and release-target recovery.

## Predecessor fixture resets for T002

Target the explicit non-cascading TRUNCATE statements on migrated parents in these existing integration files. Add `community_command_receipts`, `community_moderation_events`, `community_comment_reports`, `community_comment_likes` and `community_comments` together with the existing parent set. Keep the explicit transaction and cleanup boundaries of each fixture. Run the API files with `pnpm --filter @fury/api test:integration` and database files with `pnpm --filter @fury/database test:integration`, using the listed paths relative to that package.

- `apps/api/src/content.integration.test.ts`
- `apps/api/src/library.integration.test.ts`
- `apps/api/src/modules/content/category-management.integration.test.ts`
- `apps/api/src/modules/content/content-management.integration.test.ts`
- `apps/api/src/modules/content/public-content.integration.test.ts`
- `apps/api/src/modules/content/publication-management.integration.test.ts`
- `apps/api/src/modules/content/work-management.integration.test.ts`
- `apps/api/src/modules/library/library-read.integration.test.ts`
- `apps/api/src/modules/library/library.service.integration.test.ts`
- `apps/api/src/modules/media/media.reconcile.integration.test.ts`
- `apps/api/src/modules/media/media.service.integration.test.ts`
- `apps/api/src/modules/reader/chapter-opens.integration.test.ts`
- `apps/api/src/modules/reader/reader-content.integration.test.ts`
- `apps/api/src/modules/reader/reader-media.integration.test.ts`
- `apps/api/src/modules/reader/reader.integration.test.ts`
- `apps/api/src/modules/reader/reader.queries.integration.test.ts`
- `apps/api/src/modules/reader/reading-progress.integration.test.ts`
- `packages/database/tests/integration/content-domain.integration.test.ts`
- `packages/database/tests/integration/library-domain.integration.test.ts`
- `packages/database/tests/integration/reader-progress.integration.test.ts`

## Verification commands and services

These commands are for future execution under the task’s scope. Append the exact package-relative test path(s) named in a brief to the corresponding test script. Choose the matching integration configuration. Validate that the intended files were discovered. The [quickstart](quickstart.md#commands) gives the broader selections and the [environment](quickstart.md#environment) defines the setup and cleanup.

| Check           | Command and boundary                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Contracts       | `pnpm --filter @fury/contracts test src/community` for the group or one named schema test. Unit process, no database.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| DB              | `pnpm --filter @fury/database test:integration tests/integration/community`. Use Docker and the database package’s PostgreSQL 18.4 Testcontainers setup. For a single task select its actual package-relative file. Use `pnpm db:validate` and `pnpm db:generate` for the changed schema.                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| API-unit        | `pnpm --filter @fury/api test src/infrastructure/openapi/openapi.test.ts src/infrastructure/logger/request-sanitizer.test.ts`. Select the affected suite for each task.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| API-DB          | `pnpm --filter @fury/api test:integration community` for all community service and HTTP suites. Use the API package’s own PostgreSQL 18.4 setup, real publication data, disposable private media and test-only credentials. Use the actual route composition for HTTP claims.                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Predecessor API | `pnpm --filter @fury/api test:integration src/modules/reader src/modules/content src/content.integration.test.ts src/library.integration.test.ts`. Include the ordinary reader, content and library cases when checking changed shared boundaries.                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| G2              | Run each of `pnpm --filter @fury/contracts test`, `pnpm --filter @fury/database test`, `pnpm --filter @fury/database test:integration`, `pnpm --filter @fury/api test` and `pnpm --filter @fury/api test:integration`. Run each affected backend package’s `lint`, `check-types` and `build` scripts, plus `pnpm format:check` and `git diff --check`. Record fixture isolation, container shutdown and any warnings.                                                                                                                                                                                                                                                                                                     |
| Web             | `pnpm --filter @fury/web test src/features/community src/services/api/api-client.test.ts`. For surface suites use `pnpm --filter @fury/web test CommentsSection TextChapterReader PublicWorkDetails TextWorkDetails AdminComments AdminReports AdminLayout AdminDashboard admin-context`. Quote `'src/app/story/[id]/chapter/[chapterId]/page.test.tsx'` as a single literal argument for the Chapter route regression.                                                                                                                                                                                                                                                                                                   |
| F30             | Run `pnpm --filter @fury/web test src/features/community/hooks --sequence.shuffle --sequence.seed=4204` in five independent processes, adding the other changed critical race suites by their package-relative paths. Record each actual seed/result and ensure natural teardown.                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Browser         | Build accepted API/web against the isolated database and test origins with `pnpm --filter @fury/api build` and `pnpm --filter @fury/web build`. Start the intended builds with `pnpm --filter @fury/api start` and `pnpm --filter @fury/web start`. With the Playwright skill wrapper bound to `PWCLI`, run `"$PWCLI" -s=p08 open "$P08_WEB_ORIGIN"` then `"$PWCLI" -s=p08 run-code --filename=output/playwright/p08-community-moderation.cjs`. The runner uses the authenticated test contexts prepared for the selected baseline or journey. Capture sanitized artifacts in `output/verification/p08-community-moderation/`. Record the actual runner invocation, origin, build, accounts by role and resource cleanup. |
| Exit            | `pnpm verify` and separately `pnpm test:web-routes "$P08_WEB_ORIGIN" "$P08_PUBLISHED_WORK_SLUG"` using that live local server and a published Work from its isolated database. Report fresh versus cached checks. Route smoke establishes route status. The multi-session journeys establish persisted behavior.                                                                                                                                                                                                                                                                                                                                                                                                          |

## Dependencies and bounded batches

These are internal P08 batches in recommended review order. The **Depends on** line in each brief is authoritative. Within a batch, execute IDs in sequence. When a scoped gate is unresolved, another task with satisfied prerequisites can be selected separately. Serialize writers to the same schema, queries, tests, package index or evidence file. The first safe batch for a later IMPLEMENT invocation is **T001 alone**.

| Batch                  | Exact IDs | Output                                                  |
| ---------------------- | --------- | ------------------------------------------------------- |
| Intake                 | T001      | Preflight and captured scope                            |
| Storage                | T002–T003 | Additive schema, real constraints and populated upgrade |
| Input contracts        | T004–T005 | Shared command and moderator contracts                  |
| Discussion outputs     | T006      | Reconciled public fields                                |
| Write foundations      | T007–T008 | Authority locks and atomic receipts                     |
| Discussions            | T009–T011 | Visible reads, author changes, likes and filings        |
| Moderation             | T012–T014 | Private reads, audit and exact group resolution         |
| HTTP                   | T015–T017 | Early privacy, reader and admin routes                  |
| Backend verification   | T018–T019 | OpenAPI, middleware and cross-session races             |
| Backend admission      | T020–T021 | Two review verdicts and complete G2 evidence            |
| Web data               | T022–T023 | Central transport and validated adapters                |
| Web session state      | T024–T025 | Scoped reader and moderator hooks                       |
| Presentation admission | T026      | Constitutional scope and baseline captures              |
| Reader integration     | T027–T029 | Admitted feedback, Chapter and Work surfaces            |
| Moderator integration  | T030–T032 | Admin queues, bounded decisions and sample retirement   |
| Feature exit           | T033–T035 | Browser journeys, standards review and G4               |

## Completion and convergence

Record only observed results for the selected implementation scope. A checked task requires its own evidence. T021 owns backend acceptance and T035 owns the complete local P08 exit. The feature pointer, historical evidence and prior task IDs stay under their existing owners. Any later convergence audit requires its own invocation.

## Phase 6: Convergence

This section follows the five task groups ending at T035. The 312-input G2 source digest, the community migration digest, the built API entrypoint and the Web build ID matched the recorded evidence during this audit. G3 admits these fixes on the existing D3 surfaces. The findings below reopen integrated acceptance. Preserve the original T001–T035 results and the 16 baseline captures.

For T036–T042, use the existing QueryClient and transport harnesses in the named suites. A test for a race must control response order and assert what the user can see or send. Record each focused command and result in [evidence.md](evidence.md) during IMPLEMENT. The shared [verification commands](#verification-commands-and-services) and [quickstart](quickstart.md) apply. No backend contract, migration, new route or new dialog is required.

- [x] T036 **CRITICAL** — Prevent requests already in flight at denial from restoring private data or action access per FR-008, FR-012, SC-005 and F27 (contradicts).

  **Depends on** T024–T025. **Evidence** In `apps/web/src/features/community/hooks/community.access.ts`, `deny` records the ID of the request that received denial. `readProtected` can then admit a different request dispatched before the denial arrived if its sequence is higher. The existing moderation hook test covers the reverse dispatch order.

  **Edit and verify** Read F27, the plan’s client lifecycle blueprint and `protectedQuery`, `readProtected`, `denyCommandAuthority` and command settlement in the same file. Preserve authority ordering while recording the highest request already issued when an applicable denial is observed. Only a matching authoritative read dispatched after that barrier may recover access. Keep the scope per client, session, authority and resource. Preserve eligible public reads and the existing separation between an account denial and an unavailable resource. Extend `apps/web/src/features/community/hooks/moderation.hooks.test.tsx` and `apps/web/src/features/community/hooks/community.hooks.test.tsx`. Dispatch A then B, observe A’s denial while B is outstanding, then deliver B’s success. Assert private rows stay absent, a protected write sends nothing and a fresh eligible read can recover. Retain the existing reverse-order and session-change cases. Run the two named hook suites.

- [x] T037 **CRITICAL** — Apply confirmed target withdrawal to both discussion projections and expose recovery for failed reads per FR-001, FR-002, FR-012, Constitution VI and F02/F27–F29 (contradicts).

  **Depends on** T036. **Evidence** `useDiscussion` in `apps/web/src/features/community/hooks/community.hooks.ts` tracks the public and viewer reads independently. `DiscussionContent` in `apps/web/src/features/community/components/CommunityDiscussion.tsx` renders `viewerPage ?? reads.public.data`. A confirmed target 404 on one projection can leave the other projection’s earlier rows visible. The rendered retry requires a failed public query and no discussion data, so a successful public read plus a failed initial viewer read leaves participation without its retry.

  **Edit and verify** Use those two files, `apps/web/src/features/community/hooks/community.access.ts` for shared ordering, and the existing `model/community.feedback.ts` mappings in the community feature. A confirmed target-unavailable response gates older rows, counts and actions for that target across both projections. Keep a session-only denial distinct so an eligible guest projection can still be read. Surface the contracted unavailable, rate-limit or transient message and a deliberate read retry in the existing discussion region. Preserve eligible parent content and isolate other targets. Cover public-first and viewer-first 404s with cached or delayed successes, independent-account denial, a viewer-only outage with successful public rows, and subsequent recovery. Run `apps/web/src/features/community/hooks/community.hooks.test.tsx` and `apps/web/src/features/story/components/CommentsSection/CommentsSection.test.tsx` through the Web test command.

- [x] T038 **CRITICAL** — Clear private moderator search drafts and local selections on authority loss or account change per FR-008, FR-012, SC-005 and F26–F27 (contradicts).

  **Depends on** T036. **Evidence** `AdminComments` and `AdminReports` retain `searchQuery` in ordinary page state and render its value even when moderation access becomes null. `AdminComments` also retains the locally opened comment ID independently of the actor. Clearing the protected query cache does not clear these fields. An observed moderation 403 can precede any change to the enclosing session route.

  **Edit and verify** Limit edits to `apps/web/src/features/admin/components/AdminComments/AdminComments.tsx`, `apps/web/src/features/admin/components/AdminReports/AdminReports.tsx` and their adjacent `AdminComments.test.tsx` and `AdminReports.test.tsx`. Read the existing session boundary, scoped drafts, direct comment link handling and private search blueprint. Bind locally entered filter text, selected filters, paging and locally opened records to current moderation authority. On confirmed loss retire the previous values and close their local decisions. Preserve same-scope navigation and ordinary transient errors. A legitimate route-supplied comment ID still requires a fresh authorized detail read. On each mounted page, enter a unique private phrase, observe an actual adapter denial, then recover under another ADMIN. Assert the phrase disappears immediately and is absent from subsequent search requests, URLs and query keys. Run both named component suites.

- [x] T039 **CRITICAL** — Move community HTTP execution and wire-response validation into the feature API per Constitution IV, F01/F25 and T023 (contradicts).

  **Depends on** T023. **Evidence** `requestCommunity` in `apps/web/src/features/community/model/community.errors.ts` imports the central client, dispatches Axios requests and validates the returned envelope. Both feature adapters import this transport from the error model. The style guide assigns these responsibilities to the feature API.

  **Edit and verify** Read the two adapters, the existing error/feedback callers, and the F01/F25 ownership table. Move the shared transport into `apps/web/src/features/community/api/community.request.ts` and update `community.api.ts` and `moderation.api.ts` in that directory. Retain pure safe classification, typed field paths and semantic errors in `apps/web/src/features/community/model/community.errors.ts`. Keep transport-specific response inspection at the API boundary. Preserve operation and identity checks, cancellation, public credentials policy, private replay suppression, error certainty and minimal cached errors. Run the adjacent `community.api.test.ts` and `moderation.api.test.ts` and `apps/web/src/features/community/model/community.feedback.test.ts`. Verify with a source import check that the model no longer dispatches through the HTTP client. The existing exported domain operations keep their signatures.

- [x] T040 Bind reader edits and filings to the comment revision the reader reviewed per FR-004, FR-006, FR-012, US1/AC4, D2 and F07 (partial).

  **Depends on** T028 and T037. **Evidence** `DiscussionCard` opens an edit or report with local draft state, then reads `viewer.version` at submission in `apps/web/src/features/community/components/CommunityDiscussion.tsx`. A background refetch between opening and submitting substitutes a newer version. An edit can overwrite another session’s correction, or a filing can capture text different from the report the reader composed.

  **Edit and verify** Use the shared component, the existing `model/community.feedback.ts` and, for pure draft/revision decisions, `apps/web/src/features/community/model/discussion-draft.ts` if needed. Read the publish/edit and file-report blueprints. Capture the reviewed revision when the form opens. Preserve body, reason and description on a competing edit and use the admitted stale feedback to require deliberate review of the current text before adopting its revision. Retire the draft when the target or account loses access. Keep submitted input and subsequent edits distinct when settling a command. Extend `apps/web/src/features/story/components/CommentsSection/CommentsSection.test.tsx` using the real shared component and transport. Open at version 1, type a draft, deliver version 2 before submission and assert no write can silently use version 2. Cover both edit and filing, retained fields, deliberate retry and refreshed visibility. Run this component suite and the community hook suite.

- [x] T041 Preserve the moderator’s reviewed revision and allow deliberate recovery with the original note per FR-009–FR-012, US3/AC5, T025, T030 and T031 (partial).

  **Depends on** T030–T031 and T038. **Evidence** `AdminCommentDetailsModal.tsx` and the single-report path in `AdminReportDetailsModal.tsx` construct commands from current query props at confirmation. Refreshing those props can silently replace the reviewed version. In `AdminComments.tsx`, `QuickHideComment` captures a version once and cannot adopt a newly reviewed version within that dialog. Closing it to reset the version discards the reason.

  **Edit and verify** Use `apps/web/src/features/admin/components/AdminComments/{AdminComments,AdminCommentDetailsModal}.tsx`, `apps/web/src/features/admin/components/AdminReports/AdminReportDetailsModal.tsx` and their existing `AdminComments.test.tsx` and `AdminReports.test.tsx` suites. Pure decision-to-command shaping belongs in `apps/web/src/features/community/model/moderation-decision.ts` if extracted. Capture the reviewed report/comment revisions for a pending decision. Keep eligible reasons/notes through a stale refusal and let the moderator review the refreshed state and deliberately continue in the existing dialog. A terminal report or owner deletion constrains the available next action. Preserve grouped membership and its versions across paging. Test background changes before confirmation for detail hide and single-report disposition, a quick-hide stale refusal followed by a successful deliberate retry with the same reason, and two independent moderators. Assert the exact versions and number of dispatched commands. Run both component suites.

- [x] T042 Require a corrected reviewed selection after an attempted 101st report per FR-011, SC-002, T031 and the empty/oversized selection acceptance case (contradicts).

  **Depends on** T041. **Evidence** In `toggleInspected` in `apps/web/src/features/admin/components/AdminReports/AdminReportDetailsModal.tsx`, attempting to add the 101st distinct report shows an error and keeps the first 100. `executeResolution` only checks the retained array length, so immediate confirmation can send the first 100 without the moderator correcting their decision.

  **Edit and verify** Use that modal and `apps/web/src/features/admin/components/AdminReports/AdminReports.test.tsx`. Keep the note, chosen identities and field-associated Arabic feedback. Block dispatch in the actual confirmation handler after the oversized attempt until the moderator deliberately reduces the selection. Preserve a valid exactly-100 decision, cross-page membership and the single atomic command. Use the existing paged detail/queue harness with 101 distinct active reports. Assert a valid 100 sends exactly once, the attempted 101st followed by confirmation sends zero requests, focus reaches the reviewed selection, and correction enables only the explicitly confirmed IDs. Run the component suite and the existing moderation adapter boundary test.

- [x] T043 Complete the missing moderator verification and renew local integrated acceptance per T031, T033–T035, AE-004–AE-005, SC-002, SC-004 and SC-006 (missing).

  **Depends on** T036–T042. **Evidence** `apps/web/src/features/admin/components/AdminReports/AdminReports.test.tsx` checks single resolution and explicit group membership. The recorded browser loss-of-acknowledgement and reload cases exercise comment creation. These records do not establish T031’s moderator dialog readback after an uncertain resolution, individual dismissal from the dialog, or the 1,001-unit note correction through that form.

  **Edit and verify** Extend the named report suite and `output/playwright/p08-community-moderation.cjs`. Use the feature’s isolated PostgreSQL, built API and built Web setup. Verify dismissal affects only the selected report. Assert a 1,001-unit note stays visible with focus and the accepted correction, with zero writes. Lose the acknowledgement of a committed moderator decision, reload the same authorized context, recover via the original receipt and inspect persisted history for one disposition per selected report and at most one intended hide. Count resolution dispatches. Exercise the amended reader and moderator stale journeys on the final build, including denial and deliberate recovery. Run the affected V4 suites, five independent shuffled F30 runs, V5, `pnpm verify` and the separate route smoke from T035. Save sanitized new run results under `output/verification/p08-community-moderation/` and append requirements and standards verdicts, identities, actual commands, warnings and cleanup to `specs/009-community-moderation/evidence.md`. Retain prior evidence and baseline images. Renew G4 only after the repairs and checks pass on that build.

## Phase 7: Convergence

The audit matched the 312 G2 inputs, compiled API, migration, Web build ID and browser runner to the T043 record. The five community service/controller files satisfy the B33 top-level class rule. G1, local G2 and the G3 presentation admission stand. G4 needs the following Web corrections and evidence. The existing D3 Work, Chapter and admin placements cover the work.

During IMPLEMENT, record focused results in [evidence.md](evidence.md). Use the existing real QueryClient, feature adapters and [verification commands](#verification-commands-and-services). Keep the accepted HTTP contracts, authorization checks and T001–T043 evidence intact.

- [x] T044 **CRITICAL** — Distinguish a failed background read from current rows, counts and empty results per Constitution VI, FR-002, FR-008, FR-012, F02/F07/F08 and T030–T032 (contradicts).

  **Depends on** T037–T038, T043. **Evidence** In `apps/web/src/features/community/hooks/community.access.ts`, `protectedQuery` returns cached data alongside a refresh error. The installed QueryClient retains the preceding data on error. Both moderator queues and primary detail dialogs render their error and retry only when the data is absent. A previously empty page can therefore report no matches during an outage. The shell badge also consumes the old totals as current. In the shared reader a failed viewer refresh can display an old empty viewer page alongside a failure even when a newer public page is available.

  **Edit scope** The community owners `hooks/community.access.ts`, `hooks/community.hooks.ts`, `hooks/moderation.hooks.ts` and `components/CommunityDiscussion.tsx` under `apps/web/src/features/community/`. The consumers are `apps/web/src/features/admin/components/AdminComments/{AdminComments,AdminCommentDetailsModal}.tsx`, `apps/web/src/features/admin/components/AdminReports/{AdminReports,AdminReportDetailsModal}.tsx` and `apps/web/src/features/admin/components/AdminLayout/AdminLayout.tsx`. Use the adjacent queue/layout tests and `apps/web/src/features/story/components/CommentsSection/CommentsSection.test.tsx`.

  **Implement and verify** Follow the plan’s read and investigation blueprints and the [Arabic feedback contract](contracts/community-http.md#arabic-feedback-and-recovery). Carry read freshness to the existing statuses and retry controls. Keep an eligible open editor and its draft mounted through a transient failure. Reserve confirmed-empty copy and current counts for a successful matching projection. Permit independently successful public reads. Retain the existing terminal-denial fences. In the named component suites, first return an empty or populated success, then fail the same query on refresh. Check the error, retry, count/badge, retained detail note and restored state after success. Include different public/viewer outcomes and verify that a read retry sends zero writes.

- [x] T045 **CRITICAL** — Keep reader recovery visible after a command receives a session denial per Constitution VI, FR-012, SC-002 and F27–F29 (contradicts).

  **Depends on** T036–T037, T043. **Evidence** A write-time 401 closes viewer authority in `apps/web/src/features/community/hooks/community.access.ts`. `CommunityDiscussion.tsx` keys the form and its local feedback by that authority. After remount, the status considers read errors and the cached session, while the opted-out API client preserves the original 401. With two fresh successful reads and a cached active session there can be public rows, no composer, and no explanation or recovery action.

  **Implement and verify** Limit edits to those two files, `apps/web/src/features/community/hooks/community.hooks.ts`, their existing `community.hooks.test.tsx` suite and `apps/web/src/features/story/components/CommentsSection/CommentsSection.test.tsx`. Surface the safe reason from the current authority owner above the retiring draft in the existing discussion status. Use the contracted sign-in message or matching authoritative read recovery as applicable. Continue to clear unauthorized drafts and viewer data. Exercise the actual mounted composer with the production query freshness policy. Prime public, viewer and session reads, return the validated 401 to a deliberate write, and assert visible recovery, eligible public content and zero automatic write replays. A fresh eligible read can restore participation. Also confirm a record-specific rejection retains its narrower meaning.

- [x] T046 **CRITICAL** — Put reviewed-report decision rules and command shaping in the community model per Constitution IV, F01, FR-011 and the plan’s “Resolve the reviewed reports” blueprint (contradicts).

  **Depends on** T041–T042. **Evidence** `ReportDetailBody` in `apps/web/src/features/admin/components/AdminReports/AdminReportDetailsModal.tsx` selects the submitted report/version pairs, decides whether the outcome requires a comment revision, and constructs the resolution body in `executeResolution`. These pure decisions remain in the rendering owner after T039 moved HTTP execution to the adapter.

  **Implement and verify** Move the pure decision-to-input logic to `apps/web/src/features/community/model/moderation-decision.ts`, the owner already identified in T041. Use the existing `ResolveReportsInput`, outcome vocabulary, count bound and captured revisions. The dialog continues to own the note, selection, focus, display and deliberate confirmation. The hook continues to freeze the submitted payload and dispatch once. Use `apps/web/src/features/admin/components/AdminReports/AdminReports.test.tsx` and `apps/web/src/features/community/api/moderation.api.test.ts` to verify exact single and grouped payloads, a conditional comment version only for hiding, stale review, 0/100/101 bounds and zero automatic member additions or extra writes.

- [x] T047 **CRITICAL** — Restore reader keyboard focus when an inline action removes its focused control per Constitution VI, FR-013, AE-004 and F28 (partial).

  **Depends on** T028, T040. **Evidence** In `apps/web/src/features/community/components/CommunityDiscussion.tsx`, cancel and successful edit/report set the open form to null. Owner deletion removes the card and updates a parent status. Field errors have focus handling, but none of these removal paths moves focus to a surviving element. The existing browser focus assertions cover report validation and moderator dialogs.

  **Implement and verify** Limit production edits to the shared discussion component. Return keyboard focus to an eligible existing per-comment control or the local status when its opener is disabled. On removal use a surviving discussion target. Keep late settlements scoped so that navigating elsewhere or deliberately moving focus while waiting cannot steal focus back. Extend `apps/web/src/features/story/components/CommentsSection/CommentsSection.test.tsx` with keyboard cancel, acknowledged edit/report and deletion. Assert the active element after DOM removal. Carry the actual browser focus check into T050 on the admitted reader presentations.

- [x] T048 Keep an eligible quick-hide decision open when its queue row moves off the current page per FR-008, FR-009, FR-012, T030, T041 and F07–F08 (partial).

  **Depends on** T041, T044. **Evidence** `AdminCommentsQueue` in `apps/web/src/features/admin/components/AdminComments/AdminComments.tsx` looks up the selected ID in `paginatedComments` on every render. A new comment that pushes the selected last row to the next page makes the quick-hide modal unmount. Its reason and reviewed revision disappear although the actor, target and filter are unchanged.

  **Implement and verify** Use that component, its adjacent `AdminComments.test.tsx` and the existing `useModerationDetail` and scoped-draft APIs. Bind the open dialog to the selected ID and moderator scope. Keep its reviewed version and reason available when table membership changes. Load or revalidate the selected record independently, keep the stale-review guard and close or disable access for a true denial. In the component suite open the last row of a full page, type a reason, refresh the same queue with a newer row, and verify that the same dialog stays open. Confirm the original ID, deliberately reviewed revision and reason are sent once. Cover a real detail denial and a deliberate cancellation separately.

- [x] T049 Retire the prior report decision when navigation changes the queue’s comment context per FR-008, FR-011, FR-012, US3/AC1, T031 and F06 (partial).

  **Depends on** T038, T046. **Evidence** `apps/web/src/features/admin/components/AdminReports/AdminReports.tsx` binds paging to the URL’s `commentId`, but selects the open report using only the moderator scope. Next.js preserves client state on a same-page search-parameter change. A queue for comment B can therefore retain the actionable dialog, reviewed reports and note opened under comment A.

  **Implement and verify** Use `AdminReports.tsx` and its adjacent `AdminReports.test.tsx`. Tie the decision and its feedback to the route context as well as the moderator. On a change or removal of the context, retire the old selection and draft. Preserve an open decision across ordinary paging of its own related reports. Preserve actor-bound receipt recovery for already dispatched work. Change the search parameters under the same mounted page with A’s dialog open, assert B’s queue loads and A’s actions disappear, then open B and verify its single-report default. A delayed A result cannot populate B’s detail or submit another command.

- [x] T050 Prove the complete four-target reader lifecycle and integrated withdrawal, then renew local G4 per SC-001, AE-004–AE-005, T033–T035 and the plan’s V4–V6 gate (missing).

  **Depends on** T044–T049. **Evidence** In `output/playwright/p08-community-moderation.cjs` the four-target loop posts and reloads in the author’s tab. The later edit uses the illustrated Work and the deletion uses the text Work. The retained eleven-scenario result, backend publication tests and component withdrawal cases leave the four independent-viewer lifecycles and the persisted withdrawal on a mounted browser surface unverified.

  **Implement and verify** Extend that runner using its isolated production-build Web/API/PostgreSQL setup. For illustrated Work, text Work, illustrated Chapter and text Chapter, use distinct persisted comments and a separate authorized viewer. Verify exactly one visible copy after create and reload, its edited text after reload, absence after owner deletion, and isolation from other targets. Withdraw a disposable eligible Chapter through its existing publication owner and refresh the mounted surface. Verify its discussion becomes unavailable while its Work or a published sibling remains eligible. Exercise the preceding fixes in the affected browser journeys, including report navigation, a background refresh failure and keyboard focus on the repaired reader. Check the sensitive controls at 320 CSS pixels as required by F28, alongside the existing RTL narrow/wide evidence.

  **Exit evidence** Follow [verification commands and services](#verification-commands-and-services) and [quickstart](quickstart.md). Run affected V4 tests, five independent F30 shuffle runs, V5, `pnpm verify` and the separate route smoke on the matching final build. Keep new sanitized browser results and any captures under `output/verification/p08-community-moderation/`. Append source/build identities, actual outcomes, both review verdicts, warnings and disposable cleanup to `specs/009-community-moderation/evidence.md`. Renew G4 once the cases pass. The earlier 48 captures and acceptance records remain the comparison baseline.

## Phase 8: Convergence

G2 matches the 312 accepted backend inputs. G3 admits these corrections on the existing D3 surfaces. The Phase 7 production browser result matches the current Web build, compiled API entry, migration and runner. Its 15 scenarios and 65 accumulated captures remain the baseline. The following findings reopen local G4.

- [x] T051 **CRITICAL** — Show the persisted reporter as a registered member in the report queue per FR-006, FR-008, FR-013, Constitution VI and F02/F29 (contradicts).

  **Depends on** T031–T032. **Evidence** In `apps/web/src/features/admin/components/AdminReports/AdminReports.tsx`, the reporter cell tests `reporterId.startsWith("user-")`. The presenter in `apps/web/src/features/admin/types/admin.types.ts` passes through the account UUID. Every accepted filing therefore displays the existing visitor label. The filing contract requires an active verified account.

  **Implement and verify** Edit `apps/web/src/features/admin/components/AdminReports/AdminReports.tsx` and its adjacent `AdminReports.test.tsx`. Use the existing registered-member label in that cell and the persisted reporter name. Exercise a valid report summary with a UUID through the queue adapter and assert both values within that reporter’s row. Keep the existing cell, Arabic copy choices and private projection.

- [x] T052 **CRITICAL** — Give moderators an actionable correction for invalid queue filters per FR-008, FR-012, the HTTP contract’s “Invalid outcome or invalid filter” feedback row, Constitution VI and F29 (contradicts).

  **Depends on** T023, T027, T030–T031, T049. **Evidence** `apps/web/src/features/community/api/moderation.api.ts` validates the search body, including the report queue’s route-supplied comment ID. In `apps/web/src/features/community/model/community.feedback.ts`, validation of a moderation filter falls through to the queue load-failure message. Retrying repeats the invalid filter. In `AdminReports.tsx`, a comment ID alone also enables the reset control, whose handler only clears local filters.

  **Implement and verify** Use `apps/web/src/features/community/model/community.feedback.ts`, its adjacent `community.feedback.test.ts`, and the two queue owners and adjacent tests at `apps/web/src/features/admin/components/AdminComments/{AdminComments.tsx,AdminComments.test.tsx}` and `apps/web/src/features/admin/components/AdminReports/{AdminReports.tsx,AdminReports.test.tsx}`. Map recognized local and HTTP filter-validation failures to the admitted filter message. Associate an editable invalid field with its feedback. For a malformed comment-context link, make recovery through the existing all-reports destination clear. Ensure each displayed reset or clear action actually clears the filters it represents. Preserve valid context during local-only corrections and keep search prose out of URLs. Test an invalid search field, a malformed context, the corrected page-one result and a genuine transient failure with working retry.

- [x] T053 **CRITICAL** — Keep the reader’s rejected-action feedback visible when the affected comment disappears per US1/AC4, FR-004, FR-006, FR-012, Constitution VI and F02/F28–F29 (contradicts).

  **Depends on** T028, T037, T040, T047. **Evidence** In `apps/web/src/features/community/components/CommunityDiscussion.tsx`, `DiscussionCard.setFailure` writes only to the card. On `COMMUNITY_UNAVAILABLE`, `apps/web/src/features/community/hooks/community.access.ts` refreshes the discussion. When a moderator has hidden the comment, the successful list response removes the card and its status. The surviving discussion currently receives feedback only from successful owner deletion.

  **Implement and verify** Use `apps/web/src/features/community/components/CommunityDiscussion.tsx` and `apps/web/src/features/story/components/CommentsSection/CommentsSection.test.tsx`. Deliver the existing unavailable message to the surviving discussion status for the original target and actor. Keep ordinary field corrections with their fields. A removed row must lose its private form and controls. Recover keyboard focus when it was on the disappearing action and respect focus the reader moved elsewhere. Exercise a rejected edit or filing followed by a successful refreshed list containing a sibling. Assert the sibling and durable Arabic feedback are present, the hidden text is absent and the write count stays at one. A late failure after navigation must leave the next discussion untouched.

- [x] T054 **CRITICAL** — Allow only the current comment decision to remain actionable after same-page comment navigation per FR-008, FR-012, FR-013, US3/AC1, Constitution VI and F06/F28 (contradicts).

  **Depends on** T030, T038, T048. **Evidence** In `apps/web/src/features/admin/components/AdminComments/AdminComments.tsx`, `selectedCommentId` follows the URL, while `hideSelection` is bound only to the moderator. The two dialogs are rendered by independent conditions. Navigating to comment B while quick-hide for A is open can mount B’s details alongside A’s confirmation and reason.

  **Implement and verify** Use that component and `apps/web/src/features/admin/components/AdminComments/AdminComments.test.tsx`. Bind the quick-hide decision to its navigation context as well as its moderator and selected record. Preserve T048’s same-context queue refresh and recovery of commands already dispatched. Change the search parameter under the same mounted page with an unsent reason for A. Assert there is exactly one dialog for B, A’s reason and confirmation are gone, and a delayed response about A cannot reopen it. Exercise browser history back and verify zero visibility writes from navigation.

- [x] T055 **CRITICAL** — Restore keyboard focus after a moderation dialog loses its queue opener per FR-013, T030–T031, AE-004, Constitution VI and F28 (partial).

  **Depends on** T030–T031, T048–T049, T054. **Evidence** Cleanup in `apps/web/src/features/admin/hooks/use-admin-dialog-focus.ts` focuses the captured opener only while it is connected. A normal queue refresh can remove the row while its dialog stays open, as covered by T048. Cancelling that dialog then leaves keyboard focus without a destination in the queue.

  **Implement and verify** Use `apps/web/src/features/admin/hooks/use-admin-dialog-focus.ts` and the P08 callers in `apps/web/src/features/admin/components/AdminComments/{AdminComments,AdminCommentDetailsModal}.tsx` and `apps/web/src/features/admin/components/AdminReports/{AdminReports,AdminReportDetailsModal}.tsx`. Supply a stable, meaningful existing queue element as the fallback. Preserve focus return to a surviving opener, deliberate focus elsewhere, and focus inside a newly opened dialog on route change. Keep other admin consumers compatible. Extend the adjacent `AdminComments.test.tsx` and `AdminReports.test.tsx`. In Chromium, focus a row action, open its dialog, refresh away the opener, close with Escape and assert the actual focused element before the next Tab.

- [x] T056 Preserve an eligible inline draft when a refreshed discussion page drops its row per FR-004, FR-006, FR-012, T040, T044 and F07–F08 (partial).

  **Depends on** T028, T040, T044, T053. **Evidence** The open form, text, reason and originally reviewed revision all live in `DiscussionCard` in `apps/web/src/features/community/components/CommunityDiscussion.tsx`. A new comment can push that card off the displayed page while the original remains visible and eligible. This also occurs when a viewer refresh fails and the fresh public page takes precedence. Returning to the original row creates a blank form. The draft helper exercised in `community.hooks.test.tsx` is not used by this rendered editor.

  **Implement and verify** Edit `apps/web/src/features/community/components/CommunityDiscussion.tsx` and `apps/web/src/features/story/components/CommentsSection/CommentsSection.test.tsx`. If using the existing scoped draft API, its owners are `apps/web/src/features/community/hooks/{community.hooks,community.access}.ts` and the adjacent `community.hooks.test.tsx`. Keep eligible drafts in memory under the actor, target, comment and action. Restore them only on an authorized matching row, with the original reviewed revision. Clear them on cancellation, confirmed completion or lost eligibility. In the rendered editor, enter an edit and a report in separate cases, move the last row to the next page during a refresh, then read that page as the same viewer. Check text, reason, stale-review gating and zero automatic writes. Change the actor or target and verify the previous draft cannot appear.

- [x] T057 Keep an uncertain resolution recoverable when a sibling report on the same comment opens per FR-011, FR-012, T025, T031, T049 and the plan’s command-reconciliation blueprint (partial).

  **Depends on** T025, T031, T049. **Evidence** A resolution from report A records A’s detail view and the comment ID in `apps/web/src/features/community/hooks/moderation.hooks.ts`. In `apps/web/src/features/admin/components/AdminReports/AdminReports.tsx`, opening B on that comment suppresses the queue recovery controls by comment ID. The access owner’s `ownsAttempt` in `apps/web/src/features/community/hooks/community.access.ts` does not assign A’s attempt to B’s report detail. B can consequently show a resolution button that returns a pending-command error while neither displayed recovery region offers the receipt.

  **Implement and verify** Align the existing queue and dialog with the hook’s original-view ownership using those files and `apps/web/src/features/admin/components/AdminReports/AdminReportDetailsModal.tsx`. Keep the pending decision identifiable and reachable through its authorized scope. Guard a conflicting replacement before submission and keep B’s draft independent of A’s settlement. Extend `apps/web/src/features/admin/components/AdminReports/AdminReports.test.tsx` and, for changed ownership logic, `apps/web/src/features/community/hooks/moderation.hooks.test.tsx`. Lose A’s resolution acknowledgement, close A, open sibling B and reconcile A through the existing recovery flow. Assert the original UUID is checked once, the domain command is never replayed, B’s note survives, and independent comments retain their own actions.

- [x] T058 Return readers to the last valid discussion page after owner deletion per FR-002, FR-004, T028 and F06 (partial).

  **Depends on** T028, T047, T053. **Evidence** `DiscussionContent.onRemoved` in `apps/web/src/features/community/components/CommunityDiscussion.tsx` updates focus and feedback. After the refreshed current page confirms that its last item was deleted, the page owner still renders the out-of-range page and requires a manual previous-page action. F06 requires clamping after deletion from a settled authoritative result.

  **Implement and verify** Use `apps/web/src/features/community/components/CommunityDiscussion.tsx`, `apps/web/src/features/community/hooks/community.hooks.ts` if freshness metadata is needed, and `apps/web/src/features/story/components/CommentsSection/CommentsSection.test.tsx`. Reconcile the page only against current, successful pagination for that actor and target. Preserve deletion feedback, keyboard focus and page one for a truly empty discussion. Delete the sole item on page two, delay the refreshed response, then confirm page one is fetched and its remaining comments appear. Verify that pending, failed and superseded responses do not move the reader.

**Integrated verification after T051–T058.** During IMPLEMENT, use the [existing verification commands](#verification-commands-and-services) and [quickstart](quickstart.md). Extend `output/playwright/p08-community-moderation.cjs` for the affected reader and moderator journeys, including cross-session removal during editing, comment-context navigation, disconnected-opener keyboard recovery and sibling-report readback. Keep the prior captures and results. Record focused V4 results, five F30 shuffle runs, V5 on the production build, `pnpm verify`, the matching route smoke and disposable cleanup in `specs/009-community-moderation/evidence.md`. Store new sanitized browser evidence under `output/verification/p08-community-moderation/`. Renew local G4 after the requirements and engineering verdicts both pass.

## Phase 9: Convergence

G1, local backend acceptance (G2) and the D3 presentation admission (G3) stand. The 312 backend inputs, compiled API entrypoint, community migration, Web build ID and browser runner match the Phase 8 evidence. The five community service and controller files satisfy B33. The recorded 20 browser scenarios and 83 accumulated captures support the paths they exercised. The following Web findings reopen local G4.

- [x] T059 **CRITICAL** — Distinguish a confirmed transaction rollback from an unknown write outcome throughout recovery per FR-012, SC-002, Constitution VI and the command-reconciliation blueprint (contradicts).

  **Depends on** T024–T025 and T027. **Evidence** In `apps/web/src/features/community/hooks/community.access.ts`, a validated `COMMUNITY_WRITE_ROLLED_BACK` keeps the original attempt available for readback, but its public pending entry omits the known rollback. In `apps/web/src/features/community/components/CommunityDiscussion.tsx`, `CommunityRecovery` labels every idle attempt unconfirmed. The action status can therefore tell the user that the write rolled back while its recovery status says its outcome is unknown.

  **Implement and verify** Use those owners and the existing `apps/web/src/features/community/model/community.feedback.ts` mapping. Keep the known result for the live attempt, retain its frozen input and require readback before an identical retry. A dispatched retry or a lost response must report its own certainty. Reuse the approved [feedback contract](contracts/community-http.md#arabic-feedback-and-recovery) and the existing storage limits. Cover the rendered rollback and lost-response branches in `apps/web/src/features/story/components/CommentsSection/CommentsSection.test.tsx` and the lifecycle in `apps/web/src/features/community/hooks/community.hooks.test.tsx`. Verify the draft, original key, visible message, zero automatic retries and one deliberate retry after readback.

- [x] T060 **CRITICAL** — Deliver the result of a submitted edit or report when its card leaves the current page per FR-004, FR-006, FR-012, Constitution VI and F02/F07 (partial).

  **Depends on** T040, T053 and T056. **Evidence** In `apps/web/src/features/community/components/CommunityDiscussion.tsx`, `DiscussionCard.done` and `setFailure` write edit and filing feedback to card-local state. Pagination remains available during submission. If paging or a refresh unmounts the card before the response, a committed receipt settles the guard and clears the draft, but no mounted status receives the success. A validation or stale rejection can likewise lose its correction. T053 covers the unavailable-row branch, and T056 covers retaining an unsubmitted off-page draft.

  **Implement and verify** Use the same component and its existing actor- and target-bound discussion status. Deliver the original outcome once, keep eligible rejected drafts bound to their comment and preserve the reader’s current page and deliberate focus. In `apps/web/src/features/story/components/CommentsSection/CommentsSection.test.tsx`, hold an edit or report response, page away, then deliver a matching acknowledgement or a rejection. Assert the visible outcome, the appropriate draft state on return and one write. Repeat with a target or account change and verify the previous result stays outside the new discussion.

- [x] T061 **CRITICAL** — Restore keyboard focus when terminal receipt recovery removes its active control per FR-012, FR-013, AE-004, Constitution VI and F28 (partial).

  **Depends on** T047, T055 and T057. **Evidence** `CommunityRecovery` removes its buttons as soon as a receipt commits or closes. The top-level composer receipt handler in `apps/web/src/features/community/components/CommunityDiscussion.tsx` only updates feedback, draft and page. The sibling recovery handler in `apps/web/src/features/admin/components/AdminReports/AdminReportDetailsModal.tsx` only updates a status string. Neither path restores focus from the disappearing control. T055 restores focus when the whole dialog closes, a different transition.

  **Implement and verify** Use those two components and the existing `CommentsSection.test.tsx` and `AdminReports.test.tsx` beside the story and admin consumers. Return focus to a surviving outcome or control in the same region when the focused readback or closure control disappears. Respect an intentional move elsewhere while the request is outstanding. Verify keyboard-initiated committed readback and confirmed closure in the discussion and the open dialog, subsequent Tab navigation, and a delayed response after focus has moved.

- [x] T062 Identify each pending action before the user reads, retries or closes it from a shared recovery area per FR-012, US2/AC4, SC-002 and F05/F28 (partial).

  **Depends on** T024–T025 and T057. **Evidence** The access hook retains independent attempts on different records. `CommunityRecovery` maps their keys to identical messages and buttons. The discussion collects off-page attempts in one region, and the moderation queues collect attempts from multiple records. The command UUID is a React key only. Two pending actions on different comments therefore offer indistinguishable closure controls, each of which can permanently close a different original attempt.

  **Implement and verify** Use `apps/web/src/features/community/components/CommunityDiscussion.tsx`, `apps/web/src/features/community/hooks/community.access.ts` for existing safe metadata, and `apps/web/src/features/community/model/community.feedback.ts` for any shared action labels. Identify the operation and its target within each existing recovery group using admitted Arabic terminology and safe record identity. Keep user prose, credentials and payloads out of recovery storage. Exercise two uncertain attempts on different records in `apps/web/src/features/story/components/CommentsSection/CommentsSection.test.tsx` and `apps/web/src/features/admin/components/AdminReports/AdminReports.test.tsx`. Select one by its accessible context after reload, verify only its original key is checked or closed, and verify that the other remains recoverable.

- [x] T063 Keep an original visibility receipt reachable inside an open comment detail when the detail read fails per FR-009, FR-012, T025, T030 and F08 (partial).

  **Depends on** T030, T044 and T054. **Evidence** In `apps/web/src/features/admin/components/AdminComments/AdminComments.tsx`, the queue excludes the selected comment’s `setVisibility` attempt from its recovery controls. In `apps/web/src/features/admin/components/AdminComments/AdminCommentDetailsModal.tsx`, only `CommentDetailBody` renders recovery. With a selected comment and no detail data after a failed first read, the open dialog offers only detail retry or exit. The actor-scoped receipt endpoint is independent of the detail read.

  **Implement and verify** Use those two components and their existing `AdminComments.test.tsx`. Follow the plan’s reconciliation and investigation blueprints. Keep one owner for the pending visibility controls. Permit authorized readback or explicit closure in the existing dialog while the resource read is unavailable, and preserve the separate detail retry, authority checks and disabled visibility writes. Restore an uncertain attempt after reload on a comment deep link, fail the detail read, and settle the matching receipt from the dialog. Assert one original domain write, correct terminal feedback and zero private recovery controls after authority loss.

- [x] T064 Preserve an open edit or report draft when its existing opener is activated again per FR-004, FR-006, FR-012, D2, T040 and F07 (contradicts).

  **Depends on** T040 and T056. **Evidence** In `DiscussionCard` in `apps/web/src/features/community/components/CommunityDiscussion.tsx`, the Edit and Report buttons remain active while their forms are open. Each opener unconditionally constructs a fresh draft with the current row revision. A second activation replaces an unsaved edit with the stored body or clears the report reason and description. After a competing edit it also replaces the originally reviewed revision.

  **Implement and verify** Keep the existing draft on repeated activation in the same actor, target, comment and form. Use the existing cancel, review-current-version and completion controls for their respective transitions. In `apps/web/src/features/story/components/CommentsSection/CommentsSection.test.tsx`, activate each opener twice after changing its fields, including after a refresh advances the comment revision. Assert that text, reason and review requirement survive, that cancellation still clears them, and that clicking the opener issues no write.

- [x] T065 Use the existing safe Chapter return destination from discussion sign-in recovery per FR-012, FR-013, US1/AC1 and the HTTP guest/401 recovery row (partial).

  **Depends on** T028 and T045. **Evidence** The sign-in link in `apps/web/src/features/community/components/CommunityDiscussion.tsx` always points to `/auth/login`. In `apps/web/src/features/auth/components/login-form.tsx`, an absent `returnTo` resolves to the dashboard. A reader who follows this link after a discussion-only 401 loses their Chapter even though `apps/web/src/features/auth/utils/safe-return-path.ts` already admits the canonical Chapter pathname.

  **Implement and verify** Use the existing discussion link and auth return-path owner. Use the actual Chapter route with its Chapter number and keep the current fallback for destinations outside the allowlist. In `apps/web/src/features/story/components/CommentsSection/CommentsSection.test.tsx`, cover an eligible mounted Chapter after a discussion-only 401 and a public Work using the existing policy. Follow the Chapter sign-in link on the production build and verify that successful authentication returns to the same Chapter and its protected reader still checks access.

- [x] T066 Move the reader draft-switch assertion onto the production composer and retire its test-only hook per T024, FR-012, F01/F30 and the code-style dead-code review (unrequested).

  **Depends on** T024 and T028. **Evidence** A caller search finds `useDiscussionDraft` from `apps/web/src/features/community/hooks/community.hooks.ts` only in `community.hooks.test.tsx`. The live composer in `apps/web/src/features/community/components/CommunityDiscussion.tsx` owns its draft in component state. The hook test’s draft assertion would continue to pass if production started carrying that draft into the next target.

  **Implement and verify** Use `apps/web/src/features/community/hooks/{community.hooks.ts,community.hooks.test.tsx}` and `apps/web/src/features/story/components/CommentsSection/CommentsSection.test.tsx`. Exercise a draft entered through the real composer, then switch the mounted target and assert its absence on the new target. Retain the existing hook-level late-command and stale-handler coverage and the shared `useCommunityDraft` used by moderation. Verify the resulting reader draft coverage uses a live caller.

**Integrated verification after T059–T066.** During IMPLEMENT, run the [existing checks](#verification-commands-and-services) and follow the [verification quickstart](quickstart.md). Extend `output/playwright/p08-community-moderation.cjs` for the reader and moderation transitions above using the production Web/API and disposable PostgreSQL. Record the affected V4 results, five independent F30 shuffled runs, V5, `pnpm verify`, the matching route smoke, source/build identities and cleanup in `specs/009-community-moderation/evidence.md`. Keep new sanitized results and captures in `output/verification/p08-community-moderation/`. Renew local G4 after both requirements and engineering standards pass.

## Phase 10: Convergence

The T066 local acceptance record covers 25 Chromium scenarios. This audit matched its Web build ID, browser runner, API entrypoint, migration and 312-input G2 backend digest. G1–G3 apply to this batch. Local G4 needs renewed evidence for the cases below. Use the existing D3 placements and the [operation blueprints](plan.md#operation-blueprints). Paths below `apps/web/src/` are relative to that directory unless otherwise indicated.

- [x] T067 **CRITICAL** — Suppress a comment whose owner deletion has committed when subsequent list reads fail per FR-002, FR-004, FR-012, US1/AC3, Constitution VI and F02/F27 (contradicts).

  **Depends on** T024, T044, T053 and T058. **Evidence** In `features/community/components/CommunityDiscussion.tsx`, `notifyRemoval` clears the draft and posts status. `useDiscussionActions` invalidates both lists. If both refreshes fail, `DiscussionContent` can render the previous nonempty viewer page, including the comment it just announced as deleted. T053 covers a successful list refresh.

  **Implement and verify** Use `features/community/hooks/{community.access,community.hooks}.ts`, the discussion component and `features/story/components/CommentsSection/CommentsSection.test.tsx`. Apply the validated delete acknowledgement to the original target and record across its cached public and viewer pages, including a delete confirmed by receipt. Fence older in-flight results. Keep unrelated rows and drafts, the failed-read status and retry. Derive totals and page bounds from a current response. Exercise a nonempty page with a sibling, a committed delete, both reads failing and an older reply arriving late. The deleted body and controls must stay absent through recovery. Confirm one delete and correct pagination after a successful read. An uncertain or rolled-back delete still requires reconciliation.

- [x] T068 **CRITICAL** — Reconcile a rolled-back closure before repeating it per FR-012, SC-002, Constitution VI and the HTTP `COMMUNITY_WRITE_ROLLED_BACK` contract (contradicts).

  **Depends on** T024, T025 and T059. **Evidence** In `features/community/hooks/community.access.ts`, the rollback branch handles send and retry only. The close branch sets `closing`, and `recover` permits another closure as soon as the first request settles. The feedback describes an unsaved action even though the failed transaction established only that the closure rolled back.

  **Implement and verify** Use that hook, `features/community/model/community.feedback.ts`, the shared `CommunityRecovery`, `features/community/hooks/community.hooks.test.tsx`, `features/community/model/community.feedback.test.ts` and the existing discussion component test. Keep the original domain outcome distinct from the closure result. After a confirmed closure rollback, require a new matching receipt read before a deliberate same-key closure repeat. A committed or closed receipt settles normally. An unconfirmed receipt permits another closure, and a failed read retains the guard. Verify the request order, actionable Arabic status, retained eligible draft and zero domain resubmissions. Preserve the accepted lost-closure-response behavior and the metadata-only tab storage.

- [x] T069 **CRITICAL** — Show a confirmed closure alongside a concurrent version or visibility change per FR-011, FR-012, SC-002, Constitution VI and F02/F29 (contradicts).

  **Depends on** T041, T053 and T061. **Evidence** `DiscussionCard` gives `needsReview` priority over receipt feedback. `QuickHideComment` gives changed visibility/version priority, and `ReportDetailBody` gives review priority over a closure because `confirmed` is true only for a commit. The pending entry disappears even when the only visible message describes the newer record.

  **Implement and verify** Use `features/community/components/CommunityDiscussion.tsx`, `features/admin/components/AdminComments/AdminComments.tsx`, `features/admin/components/AdminReports/AdminReportDetailsModal.tsx` and the existing `CommentsSection.test.tsx`, `AdminComments.test.tsx` and `AdminReports.test.tsx` beside their consumers. In the existing status areas, communicate the terminal receipt and any review required for a new decision. Keep the eligible draft and original reviewed revision. Exercise an uncertain edit and moderator decision, an independently changed record, then explicit closure of the original key. Assert the closed-without-effect message, the review step where applicable, and zero replacement writes.

- [x] T070 **CRITICAL** — Announce a committed like receipt when the affected comment is off-page per FR-005, FR-012, US2/AC4, Constitution VI and F02/F28 (partial).

  **Depends on** T060 and T062. **Evidence** In `features/community/model/community.feedback.ts`, committed `setLike` maps to an empty string because the mounted card has a pressed button and count. The off-page receipt handler in `DiscussionContent` uses the same empty string. The selected recovery group disappears without a visible or announced result. The existing off-page like test exercises closure.

  **Implement and verify** Use the feedback model, `features/community/components/CommunityDiscussion.tsx`, its existing `CommentsSection.test.tsx` consumer suite and `features/community/model/community.feedback.test.ts`. For an off-page acknowledgement or committed readback, confirm the original like change in the existing discussion status. The receipt identifies the operation and comment. Only a current viewer projection supplies its present pressed state and count. Retain the current page and on-card behavior. Exercise a lost acknowledgement, paging, reload and committed readback. Check one domain write, the correct key, perceivable success, and the authoritative button and total upon returning to the row.

- [x] T071 **CRITICAL** — Preserve keyboard focus on terminal recovery in both moderator queues, quick-hide and primary-report detail per FR-012, FR-013, AE-004, Constitution VI and F28 (partial).

  **Depends on** T055, T061 and T069. **Evidence** The queue and quick-hide callers in `features/admin/components/AdminComments/AdminComments.tsx`, the queue in `features/admin/components/AdminReports/AdminReports.tsx`, and the primary recovery in `AdminReportDetailsModal.tsx` omit the shared recovery focus destination. A closure removes its focused button. The primary report also focuses its status on every committed completion, even if the moderator moved focus while waiting. T061 covered the discussion and sibling-report recovery.

  **Implement and verify** Use those three admin files, `features/community/components/CommunityDiscussion.tsx` for shared recovery, and the adjacent admin queue tests. Give each surviving placement a focusable outcome or contextual fallback. Restore only when the completed interaction still owns focus. Keep quick-hide's established whole-dialog close behavior on commit. Test keyboard readback and closure in both queues and the open dialogs, a delayed primary readback after focus moves to a surviving control, and the next Tab or Shift+Tab. Verify the correct original key and the existing dialog boundary in Chromium.

- [x] T072 **CRITICAL** — Explain and retry a failed initial session read in the public Work discussion per FR-012, FR-013, SC-002, Constitution VI and F02/F29 (missing).

  **Depends on** T024, T028–T029 and T045. **Evidence** In `DiscussionContent`, the participation area handles a loaded viewer, a known guest, a verification state and a community 401. If `useSession()` fails before yielding an account, the viewer query is disabled. A successful public list then has no participation status or retry for the failed session read. The existing component harness seeds a known account or guest.

  **Implement and verify** Use `features/community/components/CommunityDiscussion.tsx`, `features/community/model/community.feedback.ts` if needed, and `features/story/components/CommentsSection/CommentsSection.test.tsx`. Reuse `useSession().refetch` and the existing discussion status for safe Arabic feedback. Keep public rows readable and private controls gated while authority is unknown. Start a real QueryClient without a seeded session, fail the session transport, succeed the public read and retry. Verify independent recovery to both a verified participant and a confirmed guest, with zero domain writes. Preserve the existing sign-in return behavior.

- [x] T073 Retain an eligible draft across a same-target parent remount per FR-004, FR-006, FR-012, T024, T056, T066 and F03/F07/F08 (partial).

  **Depends on** T056, T064 and T066. **Evidence** `DiscussionContent` owns the composer and inline draft map in component state. In `features/public-catalog/components/PublicWorkDetails.tsx`, a transient detail refresh error replaces the whole discussion. In `features/reader/components/ChapterReaderScreen.tsx`, a new content token remounts the reader subtree for the same Chapter UUID. Both transitions discard the draft and its original reviewed revision while the actor and discussion target can remain identical.

  **Implement and verify** Keep draft ownership in memory at the same-route, same-actor, same-target boundary across these two transitions. The permitted owners are the two parent files, `features/community/components/CommunityDiscussion.tsx`, `features/community/hooks/community.access.ts`, and, for passing the binding through existing shells, `features/story/components/CommentsSection/CommentsSection.tsx` and `features/text-stories/components/{TextWorkDetails/TextWorkDetails,TextChapterReader/TextChapterReader,TextDiscussion/TextDiscussion}.tsx`. Restore text, report reason and reviewed revision only after matching access returns. Retire them on actual navigation, confirmed withdrawal, actor change or reload. Preserve the catalogue error surface and protected-reader access and position handling. Test through `features/public-catalog/components/PublicWorkDetails.test.tsx` and `app/story/[id]/chapter/[chapterId]/page.test.tsx` using the real discussion. Cover transient parent failure and recovery, same-Chapter token replacement, withdrawal and target or account switch. Assert that restoration sends zero writes.

**Integrated verification for T067–T073.** During IMPLEMENT use the [existing verification commands](#verification-commands-and-services) and [quickstart](quickstart.md). Exercise the new cases with the real Web hooks and adapters. Extend `output/playwright/p08-community-moderation.cjs` for the affected reader and moderator interactions against production builds and disposable PostgreSQL. Record injected transport outcomes separately from real database outcomes. Keep historical captures and add sanitized evidence under `output/verification/p08-community-moderation/`. Record the focused suites, five independent F30 shuffled runs, browser results, `pnpm verify`, route smoke on the same build, source/build identities and cleanup in [evidence.md](evidence.md). Renew local G4 once the requirements and engineering verdicts both pass.

## Phase 11: Convergence

The [T067–T073 acceptance record](evidence.md#t067t073--discussion-recovery-and-renewed-local-phase-exit) covers 34 Chromium scenarios. The 312 backend inputs, migration, built API entrypoint, Web build ID and browser runner match that record. G1–G3 apply. The following cases require renewed local G4 evidence. Paths beginning with `features/` are relative to `apps/web/src/`. Use the existing D3 surfaces, [operation blueprints](plan.md#operation-blueprints) and [HTTP feedback contract](contracts/community-http.md#arabic-feedback-and-recovery).

- [x] T074 **CRITICAL** — Suppress an ordinary cached comment after moderation changes its visibility until a current list establishes what readers may see, per FR-001, FR-009, FR-010, FR-012, US3/AC2, Constitution VI and F02/F24 (contradicts).

  **Depends on** T025, T044 and T067. **Evidence** In `features/community/hooks/moderation.hooks.ts`, `refreshModeration` invalidates lists after a confirmed hide or hide resolution. It leaves the previous row in the cache. In `features/community/components/CommunityDiscussion.tsx`, `DiscussionContent` can display that nonempty viewer page after both reads fail. T067 removes the row for an owner deletion only. A moderator who returns to the ordinary discussion in the same tab can therefore read text they just hid.

  **Implement and verify** Use the existing cache owners `features/community/hooks/{community.access,community.hooks,moderation.hooks}.ts` and the discussion component. Fence pre-decision public and viewer responses for the affected record on the same QueryClient. A minimal historical receipt establishes a command outcome. When its direction or the current visibility is unknown, withhold the stale row until an authoritative matching read succeeds. Keep unrelated rows, eligible drafts, and private moderator detail/history accessible. Cover direct hide and resolution with the comment-hidden outcome, including recovery by receipt. In `features/community/hooks/moderation.hooks.test.tsx` and `features/story/components/CommentsSection/CommentsSection.test.tsx`, prime ordinary reads, commit the decision, fail both refreshes, and release an older response. Verify that the body stays absent, retry is available, a subsequent legitimate restore is visible after a fresh read, and a separate target is unaffected.

- [x] T075 **CRITICAL** — Deliver a submitted comment’s terminal outcome across a same-target remount per FR-003, FR-012, SC-001, US2/AC4, Constitution VI and F02/F03/F07 (contradicts).

  **Depends on** T024, T060 and T073. **Evidence** `useCommunityCommands` in `features/community/hooks/community.access.ts` removes the attempt in `settle` before checking whether the hook that dispatched the request is still mounted. A valid acknowledgement arriving after that hook unmounts is reported to its caller as `ACCESS_CHANGED`. T073 retains the composer text above that remount. The replacement composer can therefore offer the already-published text for a new submission without showing the original outcome.

  **Implement and verify** Use that hook, `features/community/hooks/community.hooks.ts` and `features/community/components/CommunityDiscussion.tsx`. Bind delivery or same-key readback to the original actor, login generation, target, operation and command UUID. On a matching return, settle once and clear only the confirmed submission. Keep an eligible draft after closure without effect. Continue to discard replies at a different account or target. Preserve metadata-only tab storage. In `features/community/hooks/community.hooks.test.tsx`, `features/public-catalog/components/PublicWorkDetails.test.tsx` and `apps/web/src/app/story/[id]/chapter/[chapterId]/page.test.tsx`, hold the create response across a same-Work parent remount or same-Chapter content revision. Release it after the old composer detaches. Check the surviving status, draft, guard and request identities. A second viewer must see one comment and the remount must send zero replacement writes.

- [x] T076 **CRITICAL** — Report a committed on-card like when the viewer state fails to refresh per FR-005, FR-012, SC-002, Constitution VI and F02/F28 (partial).

  **Depends on** T044 and T070. **Evidence** `DiscussionCard.done` in `features/community/components/CommunityDiscussion.tsx` uses `communityReceiptFeedback` for a mounted card. Its committed like message is empty. After a failed viewer refresh, the component still supplies the previous viewer row to the card, which renders its old pressed state. T070 supplies confirmation only when the row is off-page.

  **Implement and verify** Use the discussion component, `features/community/model/community.feedback.ts` and, if needed for freshness, `features/community/hooks/community.hooks.ts`. In the existing card or discussion status, distinguish the confirmed action from the current count and personal flag while a matching viewer read is unavailable. Use current public counts where available. Restore the normal control once the viewer projection succeeds. Cover like and unlike via immediate acknowledgement and same-key readback in `features/story/components/CommentsSection/CommentsSection.test.tsx` and the existing `features/community/model/community.feedback.test.ts` for changed mappings. Check a successful public refresh with a failed private one, then a failure of both. Verify perceivable Arabic confirmation, a read retry, one domain write, and the authoritative pressed state/count after recovery.

- [x] T077 **CRITICAL** — Distinguish an out-of-range moderation page from an empty filtered queue per FR-008, FR-013, US3/AC1, Constitution VI and F02/F06 (contradicts).

  **Depends on** T030, T031 and T044. **Evidence** `features/admin/components/AdminComments/AdminComments.tsx` and `features/admin/components/AdminReports/AdminReports.tsx` choose the queue-wide empty or no-matches message from the current page’s item count. When a successful hide or report disposition removes the last matching row on page two, the service can return zero rows for that page and eight matching records overall. Both components already receive the authoritative pagination total.

  **Implement and verify** Update those queue components and their adjacent `AdminComments.test.tsx` and `AdminReports.test.tsx` suites. Use a successful matching response’s page bounds to return to a valid page with the same filters. Preserve eligible open details and drafts. Only show the queue-wide empty message when the filtered total is zero. A failed read keeps its retry state. Cover nine matching records at eight per page, removal of the ninth by a committed decision, eight remaining results, a genuine zero-match result, and a failed page refresh. Verify that correcting the page sends reads only.

- [x] T078 **CRITICAL** — Keep keyboard focus in the original recovery area after a repeated write fails per FR-012, FR-013, AE-004, Constitution VI and F28 (partial).

  **Depends on** T061, T068 and T071. **Evidence** In `features/community/hooks/community.access.ts`, `canRetry` becomes false when a retry starts. `CommunityRecovery` in `features/community/components/CommunityDiscussion.tsx` then removes the focused retry button. Its focus restoration handles terminal receipts only. If the retry loses its acknowledgement or rolls back again, the composer’s failure handler changes feedback and keyboard focus can remain on the document body.

  **Implement and verify** Use the shared recovery component and the access hook for existing attempt state. Preserve keyboard position on a surviving control or status for that exact attempt when it still owns focus. Respect a user who moves focus while the request is pending. Keep same-key readback and the rollback guard intact. Exercise a keyboard retry after an unconfirmed read, followed by a second rollback and a lost response, in `features/story/components/CommentsSection/CommentsSection.test.tsx`. Include an open moderator dialog in `features/admin/components/AdminReports/AdminReports.test.tsx`. Verify the active element and next Tab in Chromium, the original key, and zero automatic writes.

- [x] T079 Require a fresh reviewed report selection after a deliberate resolution retry receives a stale conflict per FR-011, FR-012, US3/AC5 and the reviewed-resolution blueprint (partial).

  **Depends on** T041, T046 and T057. **Evidence** In `features/admin/components/AdminReports/AdminReportDetailsModal.tsx`, `ReportDetailBody.reject` clears a stale selection only when its operation argument is `resolveReports`. The shared recovery callback always supplies `getReceipt`, including after a deliberate retry of the domain write. If only a sibling report changed, the primary report and comment versions can remain current. The rejected group then stays selected and the moderator can confirm it again without reinspection.

  **Implement and verify** Use that dialog, `features/community/components/CommunityDiscussion.tsx` only if the shared callback needs the actual failed operation, and the adjacent `features/admin/components/AdminReports/AdminReports.test.tsx`. Route a retry’s domain rejection through the same stale-group handling as the initial submission. Preserve the note, refresh the relevant records, and require deliberate reinspection and selection of the remaining active members. A failed receipt read alone must retain the group. Exercise two reviewed members, an initially uncertain resolution, unconfirmed readback, a second administrator deciding only the sibling, and a same-key retry rejected as stale. Verify zero partial dispositions, no automatic replacement command and a fresh command key only after a newly reviewed decision.

**Integrated verification for T074–T079.** During IMPLEMENT use the [verification commands and services](#verification-commands-and-services) and [quickstart](quickstart.md#commands). Run the named Web suites and five independent F30 shuffled processes. Extend `output/playwright/p08-community-moderation.cjs` for the affected reader and moderator journeys on production builds with disposable PostgreSQL. Record actual database outcomes and identify injected transport failures. Preserve historical captures, retain new sanitized results under `output/verification/p08-community-moderation/`, and append the requirements and engineering verdicts, build identities, `pnpm verify`, same-build route smoke and cleanup to [evidence.md](evidence.md). Renew local G4 when both verdicts pass.

## Phase 12: Convergence

The [Phase 11 record](evidence.md#t074t079--discussion-and-moderation-recovery) covers T001–T079. The 312 backend inputs, migration, API entrypoint, Web build ID and browser runner match that local record. G1 and the D3 admission apply. For this batch, complete the contract work in T080 and the backend choice-label work in T083 first. Record renewed backend requirements and engineering verdicts before integrating their Web consumers. Paths beginning with `features/` are relative to `apps/web/src/`. The [operation blueprints](plan.md#operation-blueprints) and [HTTP and feedback contract](contracts/community-http.md) define the operations and admitted status surfaces.

- [x] T080 **CRITICAL** — Reject discussion and moderation pages whose rows disagree with their pagination per FR-002, FR-008, US1/AC1, US3/AC1, T005–T006, T023 and Constitution VI (contradicts).

  **Depends on** T005, T006, T018 and T023. **Evidence** In `packages/contracts/src/community/community.schema.ts` and `packages/contracts/src/community/moderation.schema.ts`, the list schemas cap array length and validate pagination metadata separately. On page one, a total of one with zero items passes both checks. Two rows with the same ID can also satisfy a total of two. The adapters accept these payloads. The discussion and admin tables can announce an empty list or render the same record twice.

  **Implement and verify** Enforce agreement between the requested page, limit, total, row count and distinct row identities at the shared P08 wire boundary. Apply it to public and viewer discussions, both admin queues, history and filter choices. Preserve genuine empty, partial last and beyond-last pages. Use the two schema files and their adjacent tests. Check the existing consumers in `features/community/api/{community,moderation}.api.ts` and their adjacent tests. Prove both malformed examples produce the existing invalid-read response and retry state. Check real positive responses through `apps/api/src/{community,community-moderation}.integration.test.ts`. If an existing P08 test fixture claims an impossible successful page, correct its rows or pagination within the affected suite and retain the original behavior assertion.

- [x] T081 **CRITICAL** — Honor an unavailable target or comment reported by a reader write while subsequent reads are pending or fail per FR-001, FR-004, FR-006, FR-012, US1/AC4, Constitution VI and F02/F27 (contradicts).

  **Depends on** T037, T053 and T074. **Evidence** In `features/community/hooks/community.access.ts`, a write rejected with `COMMUNITY_UNAVAILABLE` calls the invalidation callback without identifying the rejection. In `features/community/hooks/community.hooks.ts`, only a committed owner deletion suppresses the cached record. `DiscussionCard` clears the form and announces the rejection, yet `DiscussionContent` can render the old nonempty viewer page after both refreshes fail. A rejected create names the Work or Chapter itself and currently leaves its prior pages readable under the same conditions.

  **Implement and verify** Use those hooks and `features/community/components/CommunityDiscussion.tsx`. On a target-addressed create rejection, fence the target's public and viewer pages. For a record-addressed rejection, withhold the affected record until a newer matching authoritative read establishes its availability. Preserve eligible sibling records, unrelated drafts, other targets, safe Arabic status and read retry. Use `features/community/hooks/community.hooks.test.tsx` and `features/story/components/CommentsSection/CommentsSection.test.tsx` to cover an earlier in-flight read, failed refreshes and later successful recovery. In the persisted journey, use a second administrator to hide the comment while the author edits it. Verify the refusal, the absence of that body during the outage, and an independent sibling still visible. Cover the target branch with a withdrawn target and a rejected create.

- [x] T082 **CRITICAL** — Deliver terminal edits and report filings to a replacement discussion that still holds the submitted inline draft per FR-004, FR-006, FR-012, US2/AC4, T060, T073, T075 and Constitution VI (partial).

  **Depends on** T060, T073 and T075. **Evidence** In `features/community/hooks/community.access.ts`, a terminal result for `editComment` or `fileReport` calls `settle` before checking whether its dispatching hook has detached. The same-target draft boundary in `features/community/components/CommunityDiscussion.tsx` retains the editor or report form. The replacement sees the submitted draft without a recovery key or success status. T060 handles a card leaving the page while its command hook survives. T075 retains the key across a hook remount for creates.

  **Implement and verify** Use those two owners and `features/community/hooks/community.hooks.ts` as needed. Keep the original actor, login generation, target, comment, operation and command key together until an eligible mounted caller can reconcile the result. Clear the submitted inline form on confirmed commit and preserve eligible input on closure without effect. Keep other drafts intact and tab storage metadata-only. Extend `features/community/hooks/community.hooks.test.tsx`, `features/public-catalog/components/PublicWorkDetails.test.tsx` and `apps/web/src/app/story/[id]/chapter/[chapterId]/page.test.tsx`. Hold an edit or filing response across an actual same-target parent remount. Verify the replacement can identify the outcome, the previous account or another target sees no feedback, and remount/readback dispatches zero replacement writes. In the integrated journey verify the persisted revision or filing count after reconciliation.

- [x] T083 Distinguish same-titled Chapters in the existing moderator filter per FR-008, FR-013, D3, US3/AC1 and T012/T030 (partial).

  **Depends on** T012, T021 and T030. **Evidence** The database identifies a Chapter within its Work by number and permits duplicate titles. `readModerationFilterChoices` in `apps/api/src/modules/community/moderation.queries.ts` returns the title alone as the label. `features/admin/components/AdminComments/AdminComments.tsx` renders that label alone. Two different selectable IDs can therefore have identical visible and accessible names. The current service integration example has one Chapter.

  **Implement and verify** Use the established Chapter number to identify each Chapter within the selected Work in the existing choice label. Preserve the bounded `{id,label}` wire shape, full ID for filtering, stable traversal, existing Arabic/RTL control and maximum label length, including a maximum-length stored title. Verify the query and its service caller in `apps/api/src/modules/community/moderation.service.integration.test.ts`; cover two same-titled Chapters with different numbers and comments, and check each ID selects only its Chapter's rows. After backend admission, use the existing admin component and `features/admin/components/AdminComments/AdminComments.test.tsx` for any necessary selected-label retention and to verify selection by accessible name, including across choice pages. Keep the selected Chapter identifiable when browsing another choice page.

- [x] T084 Refresh affected moderation records after the current administrator participates as a reader per FR-003–FR-008, US3/AC1, T024–T025 and F24 (partial).

  **Depends on** T024, T025, T032 and T074. **Evidence** `useDiscussionActions` in `features/community/hooks/community.hooks.ts` refreshes only public and viewer discussion keys. The moderation keys in `features/community/hooks/moderation.hooks.ts` inherit the 30-second freshness interval from `apps/web/src/shared/query/query-client.ts`. For example, an administrator can open the reports queue, file a report from a Work, then immediately return to a cached zero count and missing filing. A first comment on a Chapter also changes its eligibility for the moderator's filter choices.

  **Implement and verify** Use the existing community query hooks and `features/community/model/community.keys.ts` for scoped cache ownership. Map committed reader operations, including same-key readback, to the affected authorized moderation queues, counts, related detail or choice lists on the same QueryClient. Cover comment creation, edit, owner deletion, like changes and report filing according to the fields each changes. Keep unrelated details and separate sessions isolated. A reader action must never request admin data on behalf of an ordinary account. In `features/community/hooks/{community,moderation}.hooks.test.tsx` and `features/admin/components/AdminReports/AdminReports.test.tsx`, prime the caches, perform the action, then revisit within the freshness interval. Verify the real read supplies the new row, count or detail, and the domain write is sent once. Cover the queue and its active-report badge together in the existing browser journey.

**Integrated verification for T080–T084.** During IMPLEMENT use the [verification commands and services](#verification-commands-and-services) and [quickstart](quickstart.md#commands). Record the reviewed backend source identity and V1–V3 results for the shared contract and choice-query changes. After backend admission, run the affected adapter, hook and component tests and five independent F30 shuffled runs. Extend `output/playwright/p08-community-moderation.cjs` for the affected persisted journeys. Record which failures were injected, real database outcomes, production build identities, same-build route smoke, `pnpm verify` and cleanup in [evidence.md](evidence.md). Preserve historical captures and append sanitized browser evidence under `output/verification/p08-community-moderation/`. Renew local G4 once both verdicts pass on the resulting sources.

## Phase 13: Convergence

The audit matched the [Phase 12 record](evidence.md#t080t084--integrated-verification-and-local-g4) to the current 312-input backend digest, migration, API entry point, Web build and browser runner. The record contains 42 browser scenarios and 18 captures. The five Community and Moderation service/controller files meet B33. G1 and the Constitution VI D3 admission apply. For the next implementation, complete the contract work in T085 and the API work in T090 and renew G2 before their Web consumers. Paths starting with `features/` are relative to `apps/web/src/`.

- [x] T085 **CRITICAL** — Reject moderator queue metrics that contradict the returned records or filter per FR-008, US3/AC1, Constitution III and VI, F23, and the [moderation projections](contracts/community-http.md#projection-definitions) (contradicts).

  **Depends on** T005, T012, T023 and T080. **Evidence** `adminCommentListSchema` checks the arithmetic within the global counters. `adminReportListSchema` checks each counter independently. The adapter checks row filters and page identity. An otherwise valid page with one open report and zero open reports globally passes all three relevant boundaries. The table then shows the filing while `LiveReportBadge` can display zero. An unfiltered empty page with a positive global count also passes.

  **Implement and verify** Use `packages/contracts/src/community/moderation.schema.ts` and its adjacent test for invariants visible in the response. In `features/community/api/moderation.api.ts` and its adjacent test, apply the checks that depend on the normalized request. On both queues the global counts must accommodate the page's rows and the filtered total. Require equality for the unfiltered queue and for totals exactly determined by the supplied filter. Preserve valid filtered subsets, last pages and beyond-last pages. Exercise positive results from the actual search endpoints in `apps/api/src/community-moderation.integration.test.ts`. After G2, verify invalid data takes the existing read-error path in `features/admin/components/AdminReports/AdminReports.test.tsx`, including the active-report badge, and verify a valid retry. Correct impossible fixtures in those suites and, if affected, in `features/admin/components/AdminComments/AdminComments.test.tsx` and `features/community/hooks/moderation.hooks.test.tsx` while preserving their original behavior assertions.

- [x] T086 **CRITICAL** — Keep the visible resolution outcome bound to the decision awaiting confirmation or recovery per FR-010–FR-012, SC-002, T025, Constitution VI and F05/F09 (contradicts).

  **Depends on** T025, T041, T046 and T079. **Evidence** In `features/admin/components/AdminReports/AdminReportDetailsModal.tsx`, the note and reviewed selection are guarded during a pending resolution. The outcome select still calls `setResolution`. In `features/community/hooks/moderation.hooks.ts`, a deliberate retry uses the original frozen outcome. A moderator can submit a hide, change the visible selection to no violation, and then retry the original hide under that new label.

  **Implement and verify** Guard the existing outcome control and its handler while the original resolution owns this decision. Keep receipt readback and closure available. After a confirmed closure, allow a fresh deliberate decision with a new key. In `features/admin/components/AdminReports/AdminReports.test.tsx`, delay a resolution and cover the unconfirmed/readback/identical-retry path. Assert the displayed outcome, original UUID, submitted report IDs and actual outcome agree. Cover closure followed by a deliberately different outcome, and preserve the separate note and controls of a different primary report. In the browser journey compare the selected outcome with the persisted visibility and disposition.

- [x] T087 **CRITICAL** — Preserve undelivered terminal results for reader likes, owner deletions and moderator commands when a matching view is replaced per FR-004, FR-005, FR-009–FR-012, US2/AC4, SC-002, Constitution VI and F02/F05 (partial).

  **Depends on** T024, T025, T070, T075 and T082. **Evidence** In `features/community/hooks/community.access.ts`, the terminal branch retains an attempt after the dispatching hook detaches only for create, edit and report filing. For the other operations it calls `settle` and removes the stored key, then rejects the original caller with `ACCESS_CHANGED`. A replacement view loses the pending guard and cannot report the original result. This also applies when an explicit closure is already in flight and the user reopens the same moderator detail before it settles.

  **Implement and verify** Use the same hook and existing receipt/status consumers in `features/community/components/CommunityDiscussion.tsx` and `features/admin/components/{AdminComments/AdminCommentDetailsModal,AdminReports/AdminReportDetailsModal}.tsx` as necessary. Deliver a validated terminal outcome once to the matching actor, login generation and permitted target or moderation context, including when the deleted row is already absent. Preserve the existing cross-context privacy gates, metadata-only storage, input release on genuine navigation and exact-key readback. Extend `features/community/hooks/{community,moderation}.hooks.test.tsx` across the remaining operations and both terminal states. Exercise a like or deletion during a same-target parent remount in `features/public-catalog/components/PublicWorkDetails.test.tsx` and a closed/reopened report detail in `features/admin/components/AdminReports/AdminReports.test.tsx`. Assert the original key, visible outcome, absence of an automatic replacement write, and isolation after account or target changes.

- [x] T088 **CRITICAL** — Report the actual Work or Chapter filter-choice failure in the existing moderation feedback per FR-008, FR-012, SC-002, Constitution VI, F29 and the [Arabic failure contract](contracts/community-http.md#arabic-feedback-and-recovery) (contradicts).

  **Depends on** T023, T027, T030 and T052. **Evidence** The choices branch in `features/admin/components/AdminComments/AdminComments.tsx` renders the invalid-filter instruction for every `workQuery.isError || chapterQuery.isError`. A transport failure gets the same instruction as invalid input. A validated 429 loses its retry delay. With all Works selected, both observers point to the same Work query, and the retry button calls both refetch functions.

  **Implement and verify** Use the actual failed choice query and the existing `communityFeedback` and `moderationFilterFeedback` owners in `features/community/model/community.feedback.ts`. Keep validated field corrections, failed reads, authority failures and rate limits distinct. Retry each distinct failed choice read once and preserve unrelated filters and their results. Extend `features/admin/components/AdminComments/AdminComments.test.tsx` with a failed Work choice read while the queue succeeds, a Chapter-only 429 with a validated wait, and successful retries. Assert the Arabic instruction, transport call counts and the retained selected Work. Keep the existing D3 feedback placement.

- [x] T089 Keep keyboard focus inside comment detail when opening, cancelling or submitting its hide form per FR-009, FR-013, AE-004, D3 and F28 (partial).

  **Depends on** T030, T055 and T071. **Evidence** In `CommentDetailBody` in `features/admin/components/AdminComments/AdminCommentDetailsModal.tsx`, opening the form removes the focused hide button. Cancelling or directly confirming a hide removes the focused form control. These branches change `hideVersion` without transferring focus. The dialog’s key handler is attached inside the dialog, and the receipt recovery status handles a different path.

  **Implement and verify** Use the existing opener, reason field, status or dialog control to retain keyboard focus during these three transitions. Keep the dialog open and avoid stealing focus after the user moves it or closes the dialog before the asynchronous reply. Keep current stale, validation and receipt feedback. Exercise the detail flow in `features/admin/components/AdminComments/AdminComments.test.tsx` and in the production browser journey. Open by keyboard, cancel, reopen and confirm a persisted hide. Verify the active element at each transition, then Escape and return to the queue opener or its established fallback.

- [x] T090 Distinguish same-titled Works and retain the selected Work label across moderator choice pages per FR-008, FR-013, US3/AC1, T012, T030 and F06/F28 (partial).

  **Depends on** T012, T030 and T083. **Evidence** `packages/database/prisma/schema.prisma` permits duplicate Work titles and gives each Work a unique canonical slug. In `apps/api/src/modules/community/moderation.queries.ts` the Work choice selects only its ID and title for display. `mapModerationFilterChoice` returns that title alone. In `features/admin/components/AdminComments/AdminComments.tsx` the Work selection stores only an ID and shows a generic label when its option is off-page. Two different Works can have indistinguishable choices even though the server filters by the correct UUID.

  **Implement and verify** Use the established query and `apps/api/src/modules/community/community.mapper.ts` to provide distinguishable Work labels using the canonical slug within the existing bounded `{id,label}` response. Preserve deterministic title/ID traversal, full selector identity and readable Unicode. Check the existing caller in `apps/api/src/modules/community/moderation.service.ts`. In `apps/api/src/modules/community/moderation.service.integration.test.ts`, seed two same-titled Works with different slugs and comments, cover a maximum-length title, and confirm each UUID selects only its persisted rows. After G2, retain the chosen Work's label when the options page changes in `features/admin/components/AdminComments/AdminComments.tsx`. Extend its adjacent test and the existing browser journey to choose both Works by accessible name, page the choices and verify the displayed selection, Chapter context and queue membership.

**Integrated verification for T085–T090.** Use the existing [verification commands](#verification-commands-and-services) and [quickstart](quickstart.md#commands). Record separate backend requirements and standards verdicts with the resulting source identity before Web integration. Use the focused contract, real Express/PostgreSQL, Web adapter and rendered component suites named above, plus five independent F30 shuffled runs. Extend `output/playwright/p08-community-moderation.cjs` within the existing D3 routes. Preserve the historical captures, identify any injected failures, and record the production-build journeys, persisted outcomes, `pnpm verify`, same-build route smoke and cleanup in [evidence.md](evidence.md). Renew local G4 after the resulting evidence supports both verdicts.

## Phase 14: Convergence

The review matched the [Phase 13 evidence](evidence.md#t085t090--integrated-verification-and-local-g4) to the current 312 backend inputs, migration, API entry point, Web build and browser runner. The retained run covered 48 Chromium scenarios. All five community services and controllers meet B33. G1 and the Constitution VI D3 admission still apply. The findings below reopen local G4. During IMPLEMENT, complete the shared-contract and HTTP work in T092, T093 and T095 and record renewed G2 before dependent Web work. Paths beginning with `features/` are relative to `apps/web/src/`.

- [x] T091 **CRITICAL** — Keep the original command recoverable after a deliberate retry fails before reaching the receipt transaction, per FR-003, FR-011, FR-012, US2/AC4, Constitution VI, F05 and the command-reconciliation blueprint (contradicts).

  **Depends on** T024–T025, T059, T068 and T087. **Evidence** In `features/community/hooks/community.access.ts`, the rejection branch at line 775 calls `settle(attempt)` for both a first send and a retry. A receipt lookup can return `unconfirmed` while the original request is delayed. A retry that receives a middleware 429 then drops the key and enables a new create. The delayed original can still commit. Similarly, rollback of the retry transaction establishes the outcome of that transaction alone.

  **Implement and verify** Track what is known about the original attempt in the existing command hook. Keep the original actor, scope and UUID recoverable after a failed retry whose response cannot settle the earlier send. Present the retry failure and the safe readback or closure action through `features/community/components/CommunityDiscussion.tsx` and the existing feedback model in `features/community/model/community.feedback.ts` as needed. Retain prompt release after a definitive first-send rejection, terminal closure, and stale reviewed-set handling. In `features/community/hooks/community.hooks.test.tsx` and `features/story/components/CommentsSection/CommentsSection.test.tsx`, hold the original create, return an unconfirmed read, then reject its identical retry before the domain handler. Assert a fresh key cannot be submitted, the draft survives, and readback of the original key reports its later commit exactly once. Cover closure winning the opposite ordering and a retry rollback following an ambiguous first send. Verify persisted comment count and absence of an automatic send in the browser journey.

- [x] T092 **CRITICAL** — Reject contradictory report evidence in moderator detail per FR-006, FR-008, FR-011, US3/AC1 and AC4, Constitution III, F23 and the [moderation projections](contracts/community-http.md#projection-definitions) (partial).

  **Depends on** T006, T012, T023 and T031. **Evidence** `adminReportContextSchema` in `packages/contracts/src/community/moderation.schema.ts` checks the comment ID and version ordering. It accepts a report and current comment with different authors or Work/Chapter targets. It also accepts two different texts labelled with the same comment version. `ReportEvidence` in `features/admin/components/AdminReports/AdminReportDetailsModal.tsx` takes the attribution from the report and displays the current body from the comment. The production mapper derives the shared identity from the same stored record.

  **Implement and verify** Enforce the within-response correlations at the shared schema, including matching author and target identity, matching text for an identical revision, and a detail snippet consistent with its report-time body under the existing 160-scalar projection. Preserve different texts on different revisions and valid Unicode truncation. Cover malformed pairs and valid edited reports in `packages/contracts/src/community/moderation.schema.test.ts`. Check the real producer through `apps/api/src/community-moderation.integration.test.ts`, including a filing followed by an edit. After G2, exercise the adapter in `features/community/api/moderation.api.test.ts` and the initial detail read in `features/admin/components/AdminReports/AdminReports.test.tsx`. A malformed pair must take the Arabic read-error path with no actionable misattributed detail. A valid retry must restore the correct evidence. Align positive fixtures in the named suites and `features/community/hooks/moderation.hooks.test.tsx` where they currently encode an impossible projection.

- [x] T093 **CRITICAL** — Reject impossible personal interaction flags in the viewer discussion response per FR-005–FR-007, SC-003, Constitution III, F23 and the discussion-read blueprint (partial).

  **Depends on** T005, T009, T011 and T023. **Evidence** In `packages/contracts/src/community/community.schema.ts`, `viewerCommentSchema` checks that an active like has a positive version. It accepts `liked: true` with `likeCount: 0`, and `isOwn: true` with `hasActiveReport: true`. The server counts the actor's committed like in the same snapshot and prohibits self-reporting. `DiscussionCard` can render an unlike control with a zero count from the first invalid response.

  **Implement and verify** Add both correlations to the viewer schema and its adjacent `community.schema.test.ts`. Keep zero for an unliked comment, a positive historical version after unlike, likes on the reader's own comment, and another reader's active report valid. Confirm real viewer projections in `apps/api/src/modules/community/community-read.integration.test.ts`. After G2, use `features/community/api/community.api.test.ts` and `features/story/components/CommentsSection/CommentsSection.test.tsx` to check that an invalid personal response surfaces the viewer read error, an independently successful public page stays readable, and a valid retry restores the actual controls without a write. Preserve prior assertions when correcting any positive interaction fixtures in those files or `features/community/hooks/{community,moderation}.hooks.test.tsx`.

- [x] T094 **CRITICAL** — Avoid displaying a default hide outcome for a different pending decision after reopening report detail, per FR-010–FR-012, SC-002, T086, Constitution VI and F05/F29 (contradicts).

  **Depends on** T025, T086 and T087. **Evidence** `ReportDetailBody` in `features/admin/components/AdminReports/AdminReportDetailsModal.tsx` initializes its outcome to `comment_hidden` on every mount. The selector locks when a pending resolution is found. Submit `duplicate` and close and reopen the same still-open report before a terminal result. The locked field now displays a hide. The T086/T087 reopen test submits the default hide, so it cannot distinguish the two decisions.

  **Implement and verify** Keep a recoverable prior decision distinct from the new single-report form. Display the frozen outcome only where the matching view still knows it. When the original input has been released on navigation or reload, use the admitted recovery status and controls without attributing a guessed outcome or member set to the pending command. Keep tab storage metadata-only, other reports' notes independent, and deliberate new input available after confirmed closure. Use the detail component, `features/community/hooks/{community.access,moderation.hooks}.ts` and `features/admin/components/AdminReports/AdminReports.test.tsx` as needed. Start with a non-default outcome, then close/reopen and reload before readback. Assert truthful presentation, the same original key, no automatic decision, and a fresh key after closure. Include an independently persisted non-hide outcome and visible comment in the browser check.

- [x] T095 **CRITICAL** — Deliver the API's supplied rate-limit delay to the authorized cross-origin Web client per FR-012, SC-002, T088, Constitution VI, F29 and the [Arabic feedback contract](contracts/community-http.md#arabic-feedback-and-recovery) (partial).

  **Depends on** T015, T019, T023 and T088. **Evidence** The real limiter sets `Retry-After`, which `apps/api/src/community-moderation.integration.test.ts` asserts on a 429. The CORS options in `apps/api/src/app.ts` omit response-header exposure. The cross-origin browser therefore cannot pass the supplied seconds to `features/community/api/community.request.ts`. The Phase 13 runner injects both the delay and `Access-Control-Expose-Headers` for the Chapter-choice scenario.

  **Implement and verify** Make `Retry-After` readable on the existing allowed-origin community route family for early global and community-write 429s. Preserve existing allowed origins, credentials, cache policy, limits and private-header boundaries. At the actual HTTP boundary use `apps/api/src/app.integration.test.ts` and `apps/api/src/community-moderation.integration.test.ts` to cover the allowed origin, a denied origin, the real delay and exposure. After G2, extend `output/playwright/p08-community-moderation.cjs` to obtain the localized wait from a genuine 429 on the configured separate Web and API origins. The browser fixture must use the API's own exposure policy. Verify the Arabic generic fallback when a valid delay is absent, the next deliberate action and preserved draft or filter. Reuse the existing parser and feedback mapping.

- [x] T096 Keep keyboard focus inside comment detail through a direct restore and cancellation during a pending hide, per FR-009, FR-013, AE-004, D3 and F28 (partial).

  **Depends on** T030, T055 and T089. **Evidence** In `features/admin/components/AdminComments/AdminCommentDetailsModal.tsx`, direct restore calls `setVisibility("visible")` without the form that owns the focus transfer. Pending state disables the focused restore button, and a successful refresh removes it. Cancel remains active during a pending hide and targets the hide opener, which is disabled while that command is outstanding. Once focus falls to the document body, the dialog's key handler cannot receive Escape. The retained T089 journey exercises a successful hide and cancellation before submission.

  **Implement and verify** Use the existing dialog focus and status controls in that component to retain a usable keyboard position while pending and after success or failure. Preserve intentional moves to another control, the active recovery controls, and return to the queue opener or existing fallback on Escape. Extend `features/admin/components/AdminComments/AdminComments.test.tsx` and the production browser journey. Activate restore by keyboard on a persisted hidden comment, hold and then release its response, and verify focus and the persisted visibility transition. Separately cancel the hide form while its request is pending and check focus before and after settlement and on Escape. Assert each original visibility write occurs once.

**Integrated verification for T091–T096.** Use the [existing verification commands](#verification-commands-and-services) and [quickstart](quickstart.md#commands). Record the new backend identity, V1–V3 evidence and separate requirements and standards verdicts before the dependent Web work. Run the named focused suites and five shuffled Web runs, then verify the affected journeys in `output/playwright/p08-community-moderation.cjs` against disposable migrated PostgreSQL and production builds. Preserve the earlier captures and distinguish injected failures from actual HTTP and database outcomes. Record `pnpm verify`, the same-build route smoke, D3 keyboard/RTL evidence, cleanup and both local G4 verdicts in [evidence.md](evidence.md) during IMPLEMENT.

## Phase 15: Convergence

The Phase 14 backend source digest, API entrypoint, migration, browser runner and Web build ID match the retained evidence. G1 and the D3 presentation admission stand. T097 requires renewed backend acceptance before its dependent Web verification. The following findings reopen local G4. Paths in the briefs are relative to the repository root.

- [x] T097 **CRITICAL** — Reject moderation report reads that contradict filing identity, active-report uniqueness or the parent comment's report count, per FR-006–FR-008, US2/AC3, Constitution III and the [projection definitions](contracts/community-http.md#projection-definitions) (partial).

  **Depends on** T012, T021, T080 and T092–T093. **Source evidence** In `packages/contracts/src/community/moderation.schema.ts`, the report summary accepts equal reporter and author IDs. The report page checks distinct report IDs and status totals, so two distinct active rows for the same reporter and comment pass those checks. Report detail also accepts a matching parent with `reportCount: 0`. The filing service rejects self-reporting, the database constrains the active pair, and the parent query counts terminal filings as well as active ones. T092 checks the two versions of the comment, and T093 covers the viewer projection.

  **Implement and verify** Apply the filing rules at the shared summary, page and detail boundaries in the named schema. Use normalized IDs. Accept distinct readers with the same display name, a closed filing followed by a new active one, and the same reader filing on different comments. Check the active-pair constraint within the returned page. Cover the three malformed responses and the valid cases in `packages/contracts/src/community/moderation.schema.test.ts`. Check the existing producer in `apps/api/src/modules/community/{community.service,moderation.queries,community.mapper}.ts`. In `apps/api/src/community-moderation.integration.test.ts`, verify a real related list and report detail after close and refile, including the persisted total. Preserve wire fields and valid responses. Renew G2, then cover malformed queue/detail reads and valid retry in `apps/web/src/features/community/api/moderation.api.test.ts` and `apps/web/src/features/admin/components/AdminReports/AdminReports.test.tsx`. For an initially malformed primary detail, confirm that the existing Arabic error and retry appear and the moderator cannot dispatch a decision.

- [x] T098 Recover participation on a mounted Work discussion after another tab removes the session-generation key, per FR-003, FR-012, US2/AC4 and the [command-recovery blueprint](plan.md#reconcile-an-uncertain-command--fr-004fr-012) (partial).

  **Depends on** T022, T024 and T036. **Source evidence** In `apps/web/src/features/auth/hooks/auth.session-generation.ts`, observing removal of a previously durable key sets the generation ID to an empty string. Its initialization effect runs only on mount. `apps/web/src/features/auth/hooks/auth.hooks.ts` can successfully refresh the session and read the current account, but `readBinding` in `apps/web/src/features/community/hooks/community.access.ts` still rejects the empty ID. The already-mounted public Work can therefore show the public list indefinitely while its verified reader has no composer.

  **Implement and verify** Use those auth and community owners to establish a fresh binding after key removal on the mounted page. Require current session evidence before restoring protected controls. Retire the former generation's drafts, pending keys and private data. Preserve ordinary token refresh and the existing in-memory behavior when storage denies access. In `apps/web/src/features/auth/hooks/auth.hooks.test.tsx` and `apps/web/src/features/community/hooks/community.hooks.test.tsx`, deliver a key-removal storage event to the mounted client, delay the session read, then return a verified account. Check the fresh binding, isolation while waiting, and absence of an automatic write. Cover anonymous or failed revalidation. In `apps/web/src/features/story/components/CommentsSection/CommentsSection.test.tsx`, verify the composer returns on the same Work after successful revalidation and accepts a deliberate new command under a fresh key.

- [x] T099 Keep keyboard focus inside quick-hide and report-detail dialogs while a directly submitted moderation decision is pending, per FR-009–FR-010, FR-013, AE-004, D3 and F28 (partial).

  **Depends on** T030–T031, T055, T071 and T096. **Source evidence** In `apps/web/src/features/admin/components/AdminComments/AdminComments.tsx`, quick hide disables the focused submit button as soon as the command is pending. In `apps/web/src/features/admin/components/AdminReports/AdminReportDetailsModal.tsx`, start review, dismiss and resolve do the same. The report's direct focus handoff runs on commit. The shared Escape and Tab handler in `apps/web/src/features/admin/hooks/use-admin-dialog-focus.ts` receives events only from inside the dialog. T096 covers the separate comment-detail form. Phase 14 also records Chromium's native blur when a focused action becomes disabled.

  **Implement and verify** Use the existing dialog controls, focus targets and outcome feedback in the two components. Retain a keyboard position inside the dialog from submission through a delayed response, honor a deliberate focus move and preserve normal Escape return. If the user dismisses the dialog while waiting, retain the single original command and its existing recovery behavior. Extend the adjacent `AdminComments.test.tsx` and `AdminReports.test.tsx` suites for quick hide, start review, dismiss and resolve, including rejection as well as success. Use the existing browser runner to hold a quick-hide response and a direct report-decision response, activate the buttons by keyboard, check focus before releasing each response and exercise Escape while one is pending. Count dispatches and verify the persisted visibility or disposition.

- [x] T100 Return a guest to the last valid discussion page after deletion and a settled public refresh, per FR-001–FR-002, US1/AC1, T058 and F06 (partial).

  **Depends on** T028–T029 and T058. **Source evidence** In `DiscussionContent` in `apps/web/src/features/community/components/CommunityDiscussion.tsx`, the page-correction effect takes its total only from `currentViewerPage`. A guest has no viewer query. With 26 visible comments, the guest can open page two, another account can remove its sole item, and the next successful public read can return 25 comments total and one page. The UI remains on the empty second page until the guest selects Previous. T058's regression covers the signed-in author who performs the deletion.

  **Implement and verify** Use the settled, successful public result for the current target and requested page when browsing as a guest. Keep the existing signed-in viewer checks and manual navigation. A pending, failed, superseded or different-target read must not move the user. In `apps/web/src/features/story/components/CommentsSection/CommentsSection.test.tsx`, cover a delayed public refresh, failure, then success after another actor removes the final row on page two. Assert the transition to page one, remaining rows, and zero private viewer requests. Verify the same guest journey against an independent author's persisted deletion in the existing browser runner.

**Integrated verification for T097–T100.** During IMPLEMENT, use the [verification commands](#verification-commands-and-services) and [quickstart](quickstart.md#commands). Record T097's backend source identity, V1–V3 results and both backend verdicts before its dependent Web checks. Use `output/playwright/p08-community-moderation.cjs` and `output/verification/p08-community-moderation/` for the additional production-build journeys. Record the focused suites, five F30 shuffled runs, real browser behavior, persisted outcomes, `pnpm verify`, same-build route smoke and disposable cleanup in [evidence.md](evidence.md). Renew local G4 after the requirements and engineering verdicts pass.

## Phase 16: Convergence

The Phase 15 record matches all 312 backend inputs, the migration, API entry point, Web build ID and browser runner. G1, G2 and the D3 presentation admission stand. T101 reopens local G4 for the discussion's session recovery.

- [x] T101 **CRITICAL** — Offer a session read retry on the mounted Work discussion when cross-tab revalidation fails, per FR-012, FR-013, SC-002, AE-004, Constitution VI and F02/F29 (partial).

  **Depends on** T026, T028–T029, T072 and T098. **Source evidence** In `apps/web/src/features/auth/hooks/auth.hooks.ts`, `useSession` clears the cached account to `null` before revalidating a changed generation. The unavailable case in the adjacent `auth.hooks.test.tsx` establishes that a 503 yields `data === null` together with `isError`. In `apps/web/src/features/community/components/CommunityDiscussion.tsx`, `DiscussionContent` selects the guest sign-in link for that null value. The session-error branch requires undefined data, so the reader loses the session retry. T072 covers an initial read with undefined data. T098's mounted browser journey covers successful revalidation.

  **Implement and verify** Update the participation status in `DiscussionContent` using the [client lifecycle blueprint](plan.md#client-lifecycle-fixture-retirement-and-accessibility--fr-001fr-013) and the [Arabic feedback contract](contracts/community-http.md#arabic-feedback-and-recovery). A cleared account awaiting revalidation represents unknown participation. On transient failure show the existing `discussionSessionFailure` and `session.refetch` control. Show guest sign-in on confirmed anonymous recovery and retain the existing explicit unauthorized path. Public rows stay readable throughout. Only a fresh verified result may restore the composer, with the previous session's draft and commands retired.

  Extend `apps/web/src/features/story/components/CommentsSection/CommentsSection.test.tsx` with a mounted Work, a successful public list and a generation removal from another tab. Hold the session read, fail it, then activate the displayed retry. Cover both a verified reader and a confirmed guest. Assert the visible status in each state, the correct controls, and zero community writes. Extend the existing cross-tab journey in `output/playwright/p08-community-moderation.cjs` to exercise the failed read and deliberate recovery against the persisted Work. During IMPLEMENT, follow the [verification commands](#verification-commands-and-services) for the affected Web suite, five F30 shuffled runs, integrated browser verification, root verification and same-build route smoke. Record the results and separate requirements and standards verdicts in [evidence.md](evidence.md), with captures under `output/verification/p08-community-moderation/`, before renewing local G4.

## Phase 17: Convergence

G1, G2 and the Constitution VI D3 admission stand. The Phase 16 browser runner, API entry point, Web build ID, migration and 312 backend inputs match the recorded acceptance. T102 reopens local G4 for the public Work discussion.

- [x] T102 **CRITICAL** — Honor the current session check when deciding which participation controls and recovery message the Work discussion shows, per FR-012, FR-013, SC-002, AE-004, Constitution VI and F27–F29 (partial).

  **Depends on** T024, T026, T028–T029, T072, T098 and T101. **Source evidence** In `apps/web/src/features/auth/hooks/auth.hooks.ts`, `loadSession` propagates a 403 from the account check or refresh. The adjacent `auth.hooks.test.tsx` confirms that behavior. A background query failure retains its previous account data. In `apps/web/src/features/community/hooks/community.access.ts`, `readBinding` reads that account without checking the session error. In `apps/web/src/features/community/components/CommunityDiscussion.tsx`, a cached viewer page therefore still selects the composer and personal controls after a session-only 403. With an empty account cache, the same component uses the generic session failure for both a forbidden check and a rate-limited check. T101 exercises a 503 after the cross-tab generation change clears the account. Server-side write authorization remains enforced.

  **Implement** Use those two community owners and the existing `apps/web/src/features/community/model/community.feedback.ts` and `apps/web/src/features/community/model/community.errors.ts` as needed. Follow the [client lifecycle blueprint](plan.md#client-lifecycle-fixture-retirement-and-accessibility--fr-001fr-013) and [Arabic recovery table](contracts/community-http.md#arabic-feedback-and-recovery). On a confirmed session 403, keep public comments visible, retire the previous private controls and draft, and show the existing forbidden-account guidance with a session-read retry. Only a newer successful session check may restore participation after that denial. Use the existing wait guidance for a session 429, including validated delay information when available. Preserve eligible drafts across transient failures, T101's 503 retry and confirmed guest sign-in.

  **Verify** Extend `apps/web/src/features/story/components/CommentsSection/CommentsSection.test.tsx` and `apps/web/src/features/community/hooks/community.hooks.test.tsx`. Start with a settled account, public comments, viewer data and a draft on a mounted Work. Refresh only the session, return a validated 403, and assert the Arabic denial, public rows, loss of personal controls and zero community writes. A later transport failure must preserve the denial. Recover through the session retry and confirm a fresh verified viewer gets an empty composer. Exercise an initial 403 and a 429 with and without a usable delay, alongside the existing anonymous and 503 cases. In `output/playwright/p08-community-moderation.cjs`, verify the cached-account denial and deliberate recovery on a persisted Work, keeping the auth response and persisted results distinguishable. Follow the [verification commands](#verification-commands-and-services) for the focused suites, five F30 shuffled runs, production-build browser journey, root verification and same-build route smoke. Retain the capture under `output/verification/p08-community-moderation/` and record both verdicts in [evidence.md](evidence.md) before renewing G4.

## Phase 18: Convergence

The Phase 17 record matches the current 312 backend inputs, migration, API entry point, Web build ID and browser runner. G1–G3 stand. The local G4 review has four open Web findings. Paths starting with `features/`, `components/` or `app/` below are relative to `apps/web/src/`. The tasks use the existing D3 placements and the [client lifecycle blueprint](plan.md#client-lifecycle-fixture-retirement-and-accessibility--fr-001fr-013).

- [x] T103 **CRITICAL** — Show a retry for a failed Work session refresh when the account is cached, per FR-012, FR-013, SC-002, AE-004, Constitution VI and F29 (partial).

  **Depends on** T072, T101 and T102. **Source evidence** In `features/community/components/CommunityDiscussion.tsx`, `DiscussionContent` requires falsy `session.data` to show `discussionSessionFailure`. The first 503 in the T102 regression leaves a previously verified account and its draft in place. The test triggers the next session read through the QueryClient. With successful discussion reads, the rendered Work offers no session error or retry in that state.

  **Implement and verify** Update that component and `features/story/components/CommentsSection/CommentsSection.test.tsx`. Use the existing Arabic session message and read retry when a background session check fails transiently. Preserve the public list and same-reader draft. Keep T102's confirmed denial and rate-limit feedback distinct. Extend the cached-account regression to activate the displayed retry, return a successful check for the same reader, and assert that the message clears, the draft survives and no community write occurs. Follow the [feedback contract](contracts/community-http.md#arabic-feedback-and-recovery).

- [x] T104 **HIGH** — Retain Chapter discussion drafts through a transient session error on the same reader route, per FR-004, FR-006, FR-012, SC-002, AE-004 and F03/F07/F08 (partial).

  **Depends on** T024, T029, T073, T082 and T102. **Source evidence** In `features/reader/components/ChapterReaderScreen.tsx`, `ProtectedRoute` wraps the entire reader, including `DiscussionDraftBoundary`. On a session read error, `components/auth/protected-route.tsx` renders its retry screen and unmounts those children. The Chapter boundary keeps drafts in component state. Its existing cross-remount snapshot is specific to Work paths. T073 covers replacement of a Chapter content token below the draft owner. A 503 above that owner loses the draft even when the retry returns the original account and Chapter.

  **Implement and verify** Use `features/reader/components/ChapterReaderScreen.tsx`, `features/community/components/CommunityDiscussion.tsx` and, if needed for scoped retirement, `features/community/hooks/community.access.ts`. Keep the Chapter composer and inline form values, reason and original reviewed version in memory for the interrupted route. Restore them only after the same login generation, actor and eligible Chapter UUID are confirmed. Retire them on confirmed access loss, account or target change, navigation away or reload. Preserve the protected route's existing error screen and read retry. Exercise both reader families in `app/story/[id]/chapter/[chapterId]/page.test.tsx`. Start with an open draft, fail a session recheck, assert the protected content is absent, then retry. Verify same-scope restoration, retirement on denied or changed authority, stale-version review after an intervening edit and zero automatic discussion writes.

- [x] T105 **HIGH** — Preserve an open moderation draft when the admin route recovers from a temporary session error, per FR-009, FR-011, FR-012, SC-002, AE-004 and F07/F08/F27 (partial).

  **Depends on** T025, T030–T031, T038, T044, T094 and T102. **Source evidence** In `app/admin/layout.tsx`, the ADMIN `ProtectedRoute` unmounts the queue and dialog on any session read error. `AdminComments` and `AdminReports` keep the open record in local state. `useModerationDraft` delegates to component-local `useCommunityDraft`, and `ReportDetailBody` keeps the reviewed selection and versions locally. The existing failed-detail regression keeps the dialog mounted. A session-only 503 instead closes the decision and discards unsent input before the same administrator can retry.

  **Implement and verify** Use `features/community/hooks/community.access.ts`, `features/community/hooks/moderation.hooks.ts`, `features/admin/components/AdminComments/AdminComments.tsx`, `features/admin/components/AdminComments/AdminCommentDetailsModal.tsx`, `features/admin/components/AdminReports/AdminReports.tsx` and `features/admin/components/AdminReports/AdminReportDetailsModal.tsx` as needed. Retain the interrupted form in memory by login generation, actor, route, record and form. After the route admits the same ADMIN and the detail read confirms eligibility, restore the hide reason or resolution note and the original decision with its reviewed versions. Changed records require the existing review flow. Preserve single-report defaults on deliberate close/reopen or primary change. Retire private state on denied access, changed authority, navigation away or reload. Keep the existing route error/retry outside the private content. In the adjacent `AdminComments.test.tsx` and `AdminReports.test.tsx`, exercise a mounted ADMIN route guard around the real queue with quick hide, detail hide and a grouped report decision. Verify restored input after 503 and same-account recovery, a competing update during interruption, disposal after confirmed denial or account change, and zero automatic moderation writes.

- [x] T106 **MEDIUM** — Correct public discussion pagination after deletion when the session check is denied or unavailable, per FR-001, FR-002, US1/AC1, T100 and F06 (partial).

  **Depends on** T058, T100 and T102. **Source evidence** In `DiscussionContent`, `currentGuestPage` requires a successful null session. A person with a denied session can still select page two of a public discussion. If another reader removes its only row, a settled public response reports one remaining page. Both `currentViewerPage` and `currentGuestPage` are undefined, so the UI continues displaying the empty second page until Previous is selected.

  **Implement and verify** Update `features/community/components/CommunityDiscussion.tsx` and `features/story/components/CommentsSection/CommentsSection.test.tsx`. When the displayed discussion is public-only, take the last page from the successful, settled public response for the same target and requested page. Keep viewer pagination authoritative in its own scope. Delayed, failed or superseded public reads must not move the page. Extend the 26-to-25 deletion case with a confirmed session denial and an unavailable session with no viewer binding. Assert the correction to page one after the settled public read, continued session-recovery feedback, and zero private requests caused by paging.

**Integrated verification for T103–T106.** During IMPLEMENT, extend the existing `output/playwright/p08-community-moderation.cjs` journeys for the cached-account retry, protected Chapter and moderator draft recovery, and public-only page correction. Use persisted records and independent actors, distinguish controlled session failures from live successful reads, and check command counts. Follow the [verification commands](#verification-commands-and-services) for focused Web suites, five independent F30 shuffled runs, production-build browser checks, `pnpm verify` and same-build route smoke. Record captures under `output/verification/p08-community-moderation/` and both verdicts in [evidence.md](evidence.md) before renewing local G4.

## Phase 19: Convergence

The Phase 18 record matches the current 312 backend inputs, migration, API entry point, Web build and browser runner. G1–G3 stand. The following Web findings reopen local G4. Paths beginning with `app/` or `features/` are relative to `apps/web/src/`. The [client lifecycle blueprint](plan.md#client-lifecycle-fixture-retirement-and-accessibility--fr-001fr-013) applies to all three tasks.

- [x] T107 **HIGH** — Discard an interrupted Chapter draft when the protected reader confirms withdrawal before the discussion remounts, per FR-001, FR-012, SC-002, T104 and F08/F27 (partial).

  **Depends on** T073 and T104. **Source evidence** In `features/reader/components/ChapterReaderScreen.tsx`, `ProtectedChapterRoute` returns the unavailable screen before mounting `DiscussionDraftBoundary`. A session 503 can already have saved the draft. If the same reader retries and the Chapter descriptor now returns 404, the reader records that denial in `features/reader/model/reader-access.ts`. It never reaches the community draft owner. The saved draft still matches the route, actor and UUID when a later read confirms republication. The T104 test withdraws the Chapter after the draft has already been restored.

  **Implement and verify** Use the existing denial observation in `features/reader/components/ChapterReaderScreen.tsx` and the draft owners in `features/community/hooks/community.access.ts` and `features/community/components/CommunityDiscussion.tsx` as needed. Retire the interrupted composer and inline decision for the affected reader and Chapter on confirmed parent denial. Keep them through a transient descriptor failure. Extend `app/story/[id]/chapter/[chapterId]/page.test.tsx` for both reader families. Save a composer and an inline report, interrupt the session, then return a valid session while the Chapter is withdrawn. After republication on the same route, assert an empty composer, a closed inline form and zero automatic community writes. Exercise a transient parent failure in the same sequence and verify same-reader recovery retains the draft.

- [x] T108 **MEDIUM** — Retire interrupted drafts on client-side navigation when the browser lacks the Navigation API, per FR-012, T104–T105 and F03/F06 (partial).

  **Depends on** T104–T105. **Source evidence** In `features/community/hooks/community.access.ts`, a saved draft listens for `popstate` and `pagehide`. Observing a new history entry also requires `window.navigation`. Next's App Router uses `history.pushState` and `replaceState` for client-side navigation. Neither call emits either fallback event. For example, a reader can leave using the navbar while a recovered Chapter descriptor is still loading and return through a link. With the same QueryClient and original URL, the old draft can match again.

  **Implement and verify** Update `features/community/hooks/community.access.ts` and, if needed, the existing route-wide QueryClient owner in `app/providers.tsx`. Observe departures while the protected editor is absent. Cover changes of pathname and changes of moderation record context on the same pathname. Preserve same-route retries and reload disposal. Keep draft contents in memory. In `app/story/[id]/chapter/[chapterId]/page.test.tsx` and `features/admin/components/AdminReports/AdminReports.test.tsx`, exercise the fallback with the Navigation API absent. Use client-side history updates to leave and return without dispatching a synthetic traversal event. Confirm the previous draft or reviewed selection is gone, a retry that stays in the same context still restores it, and neither path sends a community command.

- [x] T109 **MEDIUM** — Restore the moderator's search, filters and page after a temporary session failure on the same queue, per FR-008, FR-012, US3/AC1, T038 and F06/F26–F27 (partial).

  **Depends on** T038, T105 and T108. **Source evidence** In `features/admin/components/AdminComments/AdminComments.tsx` and `features/admin/components/AdminReports/AdminReports.tsx`, search, filters and page numbers use component-local state. The ADMIN route guard unmounts the queues on a session 503. T105 restores the open decision, but the same moderator returns to an unfiltered first page. T038 requires same-scope continuity through transient errors.

  **Implement and verify** In those two queue owners, reuse the scoped in-memory recovery in `features/community/hooks/community.access.ts`. Restore the private search, selected filters and pagination only for the same verified ADMIN, login generation, route and queue context. Preserve selected Work and Chapter labels on the comments queue, the report context on the reports queue, and the existing page correction after a settled filtered result. A confirmed denial, account change or departure retires the saved search. Extend the adjacent `features/admin/components/AdminComments/AdminComments.test.tsx` and `features/admin/components/AdminReports/AdminReports.test.tsx` using their actual route guard. Filter a multi-page queue, select page two, fail the session refresh and retry. Check the restored controls, request and rows. Verify retirement after denial or account change and keep search prose out of URLs, query keys and browser storage.

**Integrated verification for T107–T109.** During IMPLEMENT, extend `output/playwright/p08-community-moderation.cjs` for a Chapter withdrawn during session recovery, a client-side departure before the editor remounts, and recovery of a filtered moderation queue. Use persisted records, distinguish controlled browser failures from live reads, and check that recovery sends zero community commands. Follow the [verification commands](#verification-commands-and-services) for the named Web suites, the five F30 shuffled runs, production-build browser verification, root verification and same-build route smoke. Record captures under `output/verification/p08-community-moderation/` and separate requirements and engineering verdicts in [evidence.md](evidence.md) before renewing local G4.

## Phase 20: Convergence

- [ ] T110 **CRITICAL** — Show the original report's confirmed outcome after the same Work discussion remounts, per FR-006, FR-012, US2/AC4, SC-002, SC-006, AE-004–AE-005, Constitution VI and F02/F05/F28 (partial).

  **Depends on** T024, T073 and T082. G1–G3 stand. The T107–T109 checks passed for their selected journeys. In the full Phase 19 run, four attempts stopped after 39 completed scenarios. The filing returned HTTP 201 and a deliberate read of the original command returned a committed receipt, yet the discussion continued to show the unconfirmed-action message. The journey passed in isolation. [Phase 19 results](../../output/verification/p08-community-moderation/phase-19/browser-result.json) · [G4 disposition](evidence.md#t107t109--chapter-withdrawal-navigation-and-queue-recovery)

  **Trace and correct** Start with the existing `committed inline report across a same-Work remount` scenario in `output/playwright/p08-community-moderation.cjs`. Use the persisted report and original command ID to distinguish the initial write acknowledgement, the viewer read, the deliberate receipt read and the resulting visible status. Follow `getReceipt` through `apps/web/src/features/community/api/community.api.ts`, `useCommunityCommands` in `apps/web/src/features/community/hooks/community.access.ts`, `useDiscussionActions` in the adjacent `community.hooks.ts`, and the recovery and card callbacks in `apps/web/src/features/community/components/CommunityDiscussion.tsx`. The Work retry calls `router.refresh()` in `apps/web/src/features/public-catalog/hooks/use-public-work-metadata.ts`. The command hook checks its mounted owner before settlement, and the card holds its feedback locally. Establish which transition explains the recorded result before changing the responsible owner. Preserve the original receipt validation and the D3 status surface. [Recovery blueprint](plan.md#reconcile-an-uncertain-command--fr-004fr-012) · [HTTP and feedback contract](contracts/community-http.md#arabic-feedback-and-recovery)

  **Regression** Extend `apps/web/src/features/public-catalog/components/PublicWorkDetails.test.tsx`. Its current report case returns the receipt immediately and keeps `hasActiveReport` false after filing. Model the committed viewer state and control the order of the Work remount, delayed acknowledgement and receipt response. Use `apps/web/src/features/community/hooks/community.hooks.test.tsx` for a command-ownership regression if that is where the result is lost. After one deliberate check, the same authorized reader sees “أُرسل البلاغ للمراجعة.”, the recovery prompt and submitted form disappear, and the unrelated composer draft survives. A different account or Work receives no previous confirmation. An unconfirmed receipt retains the existing recovery controls.

  **Local exit** Keep the full browser scenario in its original sequence. Verify one filing request, one persisted report, the matching receipt and the visible confirmation. Preserve those assertions if the full-run diagnosis requires a fixture or sequencing correction. During IMPLEMENT, run the focused suites, the five independent F30 shuffles, the complete production-build Chromium journey against disposable PostgreSQL, root verification and route smoke on the same build. Keep sanitized results and D3 captures under `output/verification/p08-community-moderation/phase-20/`. Record actual outcomes and separate requirements and engineering verdicts in [evidence.md](evidence.md). Renew G4 only when the full journey and remaining exit checks pass. [Verification commands and services](#verification-commands-and-services)
