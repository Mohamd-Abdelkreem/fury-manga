# P07 Future Verification Guide

**Status:** The backend group, the web groups and the production-browser group ran during IMPLEMENT; the commands below were executed and their results are recorded in [evidence.md](evidence.md). [Plan](plan.md), [data model](data-model.md), [API contract](contracts/reader-api.md).

**Current boundary (2026-11-16):** T104–T106 are complete after the Phase 19
corrections, with passing local requirements/engineering reviews and G4 readmission
in the [Phase 20 exit record](evidence.md#phase-20-verified-remediation-exit--2026-11-16).
The current proof includes reused-asset selected-page association and one-pixel
in-place reflow in both illustrated modes. The planned sections below retain their
design history; exact executed commands and source/build identities belong to the
exit record. The P06 pointer and accepted artifacts remain unchanged. Physical-device,
native-window/GPU, HTTPS/proxy, production recovery and deployment remain unverified.

## Admission and services

Before implementation, obtain accepted P06 exit and selected requirements, then use a separately authorized TASKS/IMPLEMENT scope. Before any dependent UI binding, pass the entire required backend group and resolve applicable OD-001–OD-003 presentation decisions. This guide grants no proceed-anyway exception.

Use the installed Node 24/pnpm 11 workspace. Docker must support the existing disposable PostgreSQL 18.4 Testcontainers harnesses. API/database integration setup deploys migrations into its own container and removes the inherited DATABASE_URL; it is not proof about a developer/staging/production database. Provide isolated persistent media storage and real static/animated test files, plus active verified ordinary/admin, unverified and suspended test accounts. Never reset a shared database or reuse real content for teardown.

The paths below are the implemented owners. The integration setup deploys the
migrations into its own container and removes the inherited DATABASE_URL; it is
not proof about a developer/staging/production database. The production-browser
journeys need an isolated persistent media storage and real static and animated
test files, and they ran against the production build with the persisted state.

## Focused verification after implementation

Run from repository root, after reviewing each script's side effects:

```sh
pnpm --filter @fury/contracts test src/reader/reader.schema.test.ts
pnpm --filter @fury/database test:integration tests/integration/reader-progress.integration.test.ts
pnpm --filter @fury/api test:integration src/modules/reader/reader.integration.test.ts src/modules/reader/reading-progress.integration.test.ts src/modules/reader/chapter-opens.integration.test.ts
pnpm --filter @fury/web test src/features/reader
pnpm --filter @fury/web exec vitest run --config vitest.config.ts src/features/reader/hooks/reader.hooks.test.tsx src/features/reader/hooks/use-reader-progress.test.tsx --sequence.shuffle --sequence.seed=4204
```

For changed critical race suites, run the last command in five separate processes and record each outcome under F30; do not repeat failed tests until they pass. Use controlled clock/IDs, actual hooks/QueryClient and real PostgreSQL concurrency/rollback. Mocks replace only intended external boundaries, never the authority/persistence under examination.

Also run affected existing content, publication, media, authentication, shared-contract, canonical-renderer, progressive-resource, login-return and migration/schema-inventory suites. Re-run relevant package lint/types/format checks discovered from manifests. Apply `clean-code-guard` to production changes, `test-guard` to tests and `vercel-react-best-practices` to React/Next work; record separate requirements/engineering verdicts. These future checks are required before backend admission, not deferred until final UI completion.

## Smallest real reading journey

1. With isolated persisted editorial data/private media, use the existing administrator flow to create and publish illustrated and text Chapters. Verify their canonical representation, current publication rules and actual private storage.
2. Directly request body and image GET/HEAD as visitor, unverified, suspended, wrong/mismatched identities and eligible ordinary user. Verify no-store, byte/header agreement and absence of protected data on denial. For parsed invalid reader inputs, assert HTTP 400 `VALIDATION_ERROR` and the existing error envelope with safe `errors: [{ field, message }]` and exactly one body/params/query prefix; include extra fields, wrong content kind and non-finite/out-of-bound locations. Separately assert existing HTTP 400 `BAD_REQUEST` for malformed raw query encoding under strictQueryEncoding; do not treat every failure as validation. All rejected commands leave state unchanged. Preserve existing public Work images and administrator preview behavior.
3. Read both content types, save below/at/above 75% without display-rounding errors, leave and establish a fresh eligible session. Compare Work details/library/dashboard resume against persisted state. Direct Chapter 3 must stay Chapter 3 even if Work resume points to Chapter 7.
4. Exercise backward reading, unchanged events, same-base competing sessions, lost acknowledgement, conflict queue disposal and later new movement. Inspect final rows/version/order/completion; cause a genuine dependent-write failure and prove rollback. Remove a P06 bookmark without changing history.
5. Replace/remove a saved page, reorder a surviving page, edit a text document and create ambiguous identical blocks. Verify only proven anchors restore; changed fallback is honest and stays in the same Chapter. Descriptor/anchor reads and programmatic fallback positioning produce zero writes. With no valid acknowledged position for current content, first actual useful foreground display after positioning ends produces one normally coalesced save without another gesture, dwell timer or control. Include an absent row and an invalid-anchor saved row: the latter keeps expectedVersion N, not 0, and uses a fresh command ID/current token/current locator. A fully displayed short Chapter may save 100%/completion only on acknowledgement; prior saved claims survive failed acknowledgement. A valid saved-position restoration and its initial display produce zero saves or Work-resume changes, requiring later deliberate reading. Hidden, failed, denied, speculative or not-yet-displayed content cannot trigger an initial save. Repeated callbacks/remount do not create new initial commands; eligible retries retain the original immutable command ID. Withdrawal produces unavailable with no alternate destination; stale success/cache/remount cannot clear denial.
6. Replay one visit concurrently; then make a later deliberate entry. Inspect one accepted event per eligible visit, original replay time and exact seven-day boundaries. Fallback/content replacement within the same intentional entry does not allocate another visit ID. GET/HEAD, prefetch, progress, completion and administrator preview create no opens themselves. Inspect public responses/logs for private-history absence.

## Long illustrated Chapter and presentation evidence

Use a long persisted Chapter through the protected API and production browser build, not MOCK_PAGES or administrator preview. Capture cold and retained-warm runs, continuous/single modes, wide/narrow RTL, keyboard/focus, static/animated pages, ordinary/throttled slow/save-data connections, page-5/page-3 extension, jump/reversal, failure/retry, logout/actor/Chapter changes and publication withdrawal.

Measure actual transfer order/concurrency/bytes, first useful image, boundary stalls, retained counts/encoded/decoded/still-resource limits, stable dimensions and exact object-URL cleanup. Cancellation keeps its slot until settlement. Record normal-motion frame changes and reduced-motion still display while stored animation remains intact. Report application-owned JS/resources separately from unmeasured native/GPU memory. Exercise 429 handling under the existing global limiter without weakening it to pass a journey.

Inspect production reader entry/shared dependencies plus actual network/DOM in both content types and success/loading/error/denied states: zero advertisement provider, slot or detector import/execution. Compare the preserved baseline presentation; separately authorized differences must have exact owner/amendment evidence. If full eligible Chapter-selector traversal cannot be provided with bounded reads and existing presentation, stop that integration at its named owner gate.

## Phase exit and recovery

Only after the authorized implementation and focused gates, run the existing full `pnpm verify`, then `pnpm test:web-routes` against the intended running server and actual browser/dependency checks. The aggregate writes Prisma/generated/build outputs; route smoke is not E2E. Browser use requires the matching installed Playwright skill and recorded server/build identity. Do not invent a missing browser-test package script.

Before deployment, separately authorize the environment/migration, back up database and media together using [media-backup-restore.md](../../docs/operations/media-backup-restore.md), verify restore and retain the prior application rollback point. Additive schema rollback retains new history; database repair is a reviewed forward correction or verified restore, not automatic deletion.

Save later execution evidence under this feature with tested revision, environment, migration, real services/storage/build, commands and fresh/cached/historical results, request/state assertions, browser captures, warnings, unperformed device/deployment checks and separate requirements/standards verdicts. No gate is accepted by running a command without its required outcome. Stop at the authorized command/phase; no commit, push or release follows from this guide.

## Current verification and recovery boundary (2026-11-16)

This guide specifies required verification; it is not a completed acceptance record.
Use the [current Phase 18 exit evidence](evidence.md#phase-18--verified-denial-resource-and-entry-exit-2026-11-16)
for fresh local outcomes. The bounded Constitution VI 2.6.0 presentation admission
and local complete-feature exit passed; release-only obligations remain separate. Earlier evidence suggesting table/sequence drops is explicitly
superseded by the [recovery correction](evidence.md#phase-17-t093--recovery-and-acceptance-correction-2026-11-15).
Application rollback must retain reader history. No destructive recovery command is
authorized or required by this guide.

## Phase 19 planned verification

Use the [filled remediation blueprints](plan.md#phase-19-remediation-design-2026-11-16)
and [planned contract](contracts/reader-api.md#phase-19-planned-contract-correction).
Keep the existing spec/checklists/98 completed markers and P06 pointer intact.
No new infrastructure, setting, dependency, database migration or UI is required.

**Backend first — T099:** With the existing real Express/Testcontainers/private-
storage harness, capture descriptor page P / asset A. Use P04's supported update
with both the **same page id P** and asset B; assert persisted P survived and its
media reference now names B. Preserve the old browser helper as historical evidence; its payload omits the id. Create a Phase 19 helper using the retained id.
An old `?assetId=A` GET/HEAD must produce 409/no image before storage access;
`?assetId=B` must match B's stored bytes/headers. Also replace during a controlled
storage-read barrier; 409 follows the final eligible-page recheck. Withdrawal stays 404. Cover equally sized assets, different geometry, unavailable files and retained
page reordering. Missing/invalid/repeated/nested/extra query input is 400; malformed
encoding is BAD_REQUEST. Check body rejection, early auth/no-store, privacy/log
redaction, normal CORS transport, public Work images and ADMIN preview unchanged.

```sh
pnpm --filter @fury/contracts test src/reader/reader.schema.test.ts
pnpm --filter @fury/api test:integration src/modules/reader/reader-media.integration.test.ts src/modules/reader/reader-content.integration.test.ts src/modules/reader/reader.integration.test.ts
pnpm --filter @fury/api test src/infrastructure/openapi/openapi.test.ts
```

Run relevant owning package lint/check-types and exact changed-file formatting,
review production/test owners and record separate passing requirements/engineering
verdicts plus targeted G2 readmission in evidence.md **before T103 web edits**.
Do not rerun unrelated completed foundations or reinterpret a mocked media response
as backend admission.

**Web cases — T100/T101/T103:** Extend existing adapter, hook, component and route
tests. Assert outgoing page assetId through the actual central transport; reject
incorrect Blob size before URL/still/resource admission, including equally sized
replacement counterexamples whose identity is established by the server binding.
Exercise deliberate descriptor-refresh retry, unchanged versus new descriptor,
failed refresh, overlapping clicks, old session/closure, resource caps and settlement.
For both readers, deliver an edited descriptor before a held progress refresh:
entry fallback and prior completion are qualified before any save. Fast matching
ack cancels the delayed read safely and clears qualification only on a genuinely
newer valid current-content row; failed/uncertain save keeps it. Include late
changed reads, readback after lost ack, surviving anchors, hidden/failed content and
no extra positioning save/open. For two same-Work text Chapters with identical
tokens/locators, deliver a matching-looking wrong-Chapter save reply: no query
cancellation, cache/ack/outcome/invalidation or receipt clearing may follow it.
Remove/recreate the descriptor while awaiting cancellation; retain uncertainty and
cover genuine saved/unchanged/replayed replies and deliberate readback/retry.

Existing concrete owners: reader `api/reader.api.test.ts`,
`hooks/use-reader-images.test.tsx`, `hooks/use-reader-progress.test.tsx`,
`hooks/reader.hooks.test.tsx`, `components/IllustratedChapterReader.test.tsx`,
`components/ReaderSaveFeedback.test.tsx`, and `model/reader-position.test.ts`;
existing text-reader, protected-route and progressive-resource suites below.
Add the pure projection cases to a proposed sibling
`apps/web/src/features/reader/model/reader.presentation.test.ts`; do not test a
duplicate implementation. No test file is created by planning.

```sh
pnpm --filter @fury/web test src/features/reader src/features/content/hooks src/features/text-stories/components/TextChapterReader 'src/app/story/[id]/chapter/[chapterId]/page.test.tsx'
```

**Final readmission — T102:** Run those affected web paths under the existing
Vitest config in five separate processes, with `--sequence.shuffle` and recorded
seeds 9404, 9405, 9406, 9407 and 9408. Apply the production/test/React guards, owning
package checks, uncached root verification (`TURBO_FORCE=true pnpm verify`) and
intended-server route smoke. Record the final production build/source/migration
identities. Add real production-browser retained-page-ID replacement in ordinary/
constrained and normal/reduced-motion cases, plus both descriptor-first fallback
races, then retain the existing A–E journeys and visual/accessibility/resource/no-ad
checks. Verify matching state through actual HTTP/persisted rows and exact URL
cleanup. Only then update current completion overlays and G4 with separate
REQUIREMENTS and ENGINEERING STANDARDS verdicts. Do not reuse Phase 18 counts as
fresh proof. Keep physical-device/native/GPU/HTTPS/proxy/backup/deployment boundaries
explicitly unverified unless separately authorized and measured. Stop this current
request after documentation checks and read-only analysis; all commands here are
future IMPLEMENT work.
