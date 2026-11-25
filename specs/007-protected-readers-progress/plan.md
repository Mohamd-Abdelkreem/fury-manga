# Implementation Plan: Protected Readers, Progress, Completion, and Resume

**Branch**: `007-protected-readers-progress` | **Date**: 2026-11-02
**Roadmap Phase**: P07 — Protected Readers, Progress, Completion, and Resume
**Feature Directory**: `specs/007-protected-readers-progress`
**Spec**: [spec.md](spec.md), including its five recorded clarification decisions
**Current status (2026-11-16)**: Planning amendment for T099–T103; implementation has not started for these IDs. Use the [Phase 19 design](#phase-19-remediation-design-2026-11-16) and its current gates below.
**Historical baseline**: Sections Summary through PLAN verification record retain the original 2026-11-02 design and its then-blocked prerequisites. Their proposed owners now exist. Their P06/presentation-blocked statements describe that intake, not current admission. Later G1/G2 evidence and Constitution VI 2.6.0's bounded G3 authority supersede those statements; the Phase 19 findings require renewed correction/verification, not another feature or constitutional amendment.

## Summary

Replace the fixture readers through a narrow Express reader module, shared schemas and the existing authenticated web transport. Persist one progress row per user/Chapter and one minimal event per deliberate visit. Derive Work resume from accepted progress order. Reuse media storage, integrity checks, structured text and bounded image policy; preserve administrator preview authority.

This PLAN invocation produces design documents only. The pre-design check identifies unmet gates; the proposed design records their dependencies without passing or waiving them. No code, migration execution, tasks, checklist approvals, specification amendment or policy change is authorized or performed.

This amendment synchronizes the A1 fallback/display clarification and resolves U1 by reusing the existing request-validation protocol. Existing task identities, checklist review and TASKS-only acceptance remain unchanged; this is not renewed implementation approval.

## Scope and preservation

Deliver FR-001–FR-034 only. Exclude P06 bookmarks/ratings/base library, P08 community, P09 notifications, P10 gifts, public trending presentation and release. Preserve the existing reader URL, immutable Work slug, positive Chapter number, navigation, both illustrated modes, text preferences, RTL, static copy and all current presentation.

| Presentation gate | Existing source and required outcome                                                                                                                                               |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| OD-001            | `apps/web/src/features/text-stories/components/TextChapterReader/TextChapterReader.tsx`: session-only/unsaved copy conflicts with persisted completion and honest save feedback    |
| OD-002            | `apps/web/src/features/story/components/ChapterList/ChapterList.tsx`: informational rows/first/latest and deferred-reading copy; no Work-detail resume control                     |
| OD-003            | `apps/web/src/app/story/[id]/chapter/[chapterId]/page.tsx`: no illustrated image-error/retry or save-feedback surface; administrator preview is a different presentation/authority |

Each affected integration waits for a valid existing feedback mapping or a separate explicit owner decision and constitutional amendment authorizing its bounded presentation change. No surface/copy design is approved here and no requirement is dropped. Re-inspect the completed P06 library/dashboard before binding them.

Earlier P04/P05 isolated-development decisions and constitution VI's P05/media exceptions retain their exact scope. None authorizes P07 execution or presentation changes. Preserve existing auth/session/CSRF, central transport, QueryClient, editorial/publication/media history and stored animation.

## Technical Context

| Topic            | Verified baseline / selected design                                                                                                                                                                                                                                                                                            |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Runtime          | Node 24, pnpm 11.17.0, TypeScript 5.9.3; existing `@fury/api`, `@fury/web`, `@fury/contracts`, `@fury/database`                                                                                                                                                                                                                |
| Libraries        | Express 5.2.1, Next 16.2.12, React 19.2.8, React Query 5.101.4, Zod 4.4.3, Prisma 7.9.1; no new dependency or lockfile change planned                                                                                                                                                                                          |
| Persistence      | Two new models plus a database sequence; existing PostgreSQL transaction/advisory-lock pattern; forward migration only                                                                                                                                                                                                         |
| HTTP             | Proposed `/reader` mount in the existing API router. Default full prefix `/api/v1`, configurable through existing `API_PREFIX`                                                                                                                                                                                                 |
| Media            | Existing `MediaStorage` and `readVerifiedMedia`; dedicated Chapter/page reads, no generic private-asset permission expansion                                                                                                                                                                                                   |
| Framework        | Keep a thin client reader composition and existing `ProtectedRoute`; authenticated effects load content after session admission. No protected body in RSC props, public HTML, framework/shared persistent cache or browser storage                                                                                             |
| Framework intake | Read local `01-app/01-getting-started/05-server-and-client-components.md` and `04-linking-and-navigating.md` under `apps/web/node_modules/next/dist/docs/` before architecture selection. Preserve navigation and prevent route prefetch from dispatching reading commands                                                     |
| Verification     | Vitest 4.1.10; real Express/auth/CSRF, disposable PostgreSQL 18.4 Testcontainers and isolated private files; production-build browser evidence later                                                                                                                                                                           |
| Media bounds     | FR-009–FR-015 unchanged: ordinary initial 10/page-5 extension, 2 transfers/1 until visible ready; constrained initial 5/page-3 extension/1 transfer; continuous rear 2, retained 20; encoded 24 MiB, decoded 32M pixels, temporary still 96 MiB; single current/rear 1/ahead 3 or 1 constrained                                |
| Save timing      | Proposed technical debounce: trailing 750 ms with 5 s maximum wait during continued meaningful movement; one unsettled save. These are implementation defaults, not durability/latency promises                                                                                                                                |
| Limits           | Keep existing global limiter (default 100 requests/minute under its current source policy). Proposed authenticated per-user ceilings: progress 60/minute and opens 30/minute, using existing middleware style. Test combined image/read/write pressure and 429 recovery; no blanket global increase or distributed-limit claim |

## Constitution Check

All nine engineering Markdown guides and the full roadmap were read during this same P07 intake. Their bytes and root instructions, constitution and command contract were verified unchanged before PLAN; relevant source/manifests/framework documentation were inspected again. PASS below concerns design coverage, never runtime acceptance.

For this amendment, the before/after columns record entry and completed design review. On entry, A1 was settled in the spec but not synchronized here, and U1 left the validation code undecided. The amended contract resolves these design gaps without accepting the remaining gates.

| Check                          | Before research     | After design        | Evidence / gate                                                                                                             |
| ------------------------------ | ------------------- | ------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| 1. Scope/binding/prerequisites | BLOCKED             | BLOCKED             | Pointer/spec/branch match P07. P06 exit and separate requirements acceptance remain unmet                                   |
| 2. Frozen frontend             | BLOCKED             | BLOCKED             | Existing surfaces and OD-001–OD-003 above; no presentation waiver                                                           |
| 3. Backend first               | PASS, design only   | PASS, design only   | Entire backend group below precedes all dependent bindings; execution evidence still required                               |
| 4. Authority/privacy           | PASS, design only   | PASS, design only   | Current active/verified account, ownership/publication, private media, no-store, CSRF, bounded input/output/errors          |
| 5. Contracts                   | BLOCKED, A1/U1      | PASS, design only   | [Reader API](contracts/reader-api.md); clarified display/save eligibility and existing validation envelope/code pinned      |
| 6. Ownership/code quality      | PASS, design only   | PASS, design only   | Exact owners below, B33 class-only service/controller files, no parallel stack or generic infrastructure                    |
| 7. Data/failure                | PASS, design only   | PASS, design only   | [Data model](data-model.md): uniqueness, CAS/order/replay, rollback, retention, forward upgrade/recovery                    |
| 8. Frontend truth              | BLOCKED             | BLOCKED             | State outcomes defined, but feedback conflicts require separate resolution; no UI acceptance                                |
| 9. Evidence/skills             | PASS, coverage only | PASS, coverage only | Real test paths/services/commands below; production/test/React guard passes belong to later changed artifacts               |
| 10. Change safety              | PASS                | PASS                | PLAN-owned documents only; spec, pointer, checklists, accepted work and user edits preserved; no next-stage/external action |

**Gate result: BLOCKED before and after design.** This draft cannot admit implementation. Justification does not approve P06, requirements, frontend changes or backend acceptance.

## Project Structure and Code Ownership

Every path labelled **proposed** is future work, not a file created by PLAN. Create owners only when their actual responsibility is implemented.

| Responsibility          | Existing owner / bounded proposed change                                                                                                                                                                                                                                                                                                                                   |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Plan records            | This file, [research.md](research.md), [data-model.md](data-model.md), [contracts/reader-api.md](contracts/reader-api.md), [quickstart.md](quickstart.md)                                                                                                                                                                                                                  |
| Composition             | Existing `apps/api/src/router.ts`, `apps/api/src/modules/index.ts`: construct/mount dependencies with database, storage, clock and UUID source. Existing `apps/api/src/app.ts`: apply reader-scoped no-store before parsing/auth/global limiting so early errors are private too                                                                                           |
| Shared schemas          | **Proposed** `packages/contracts/src/reader/reader.schema.ts` and `reader.schema.test.ts`; existing `packages/contracts/src/index.ts` exports browser-safe schemas/types                                                                                                                                                                                                   |
| HTTP/DTO                | **Proposed** `apps/api/src/modules/reader/reader.routes.ts`, `reader.controller.ts`, `dto/reader.dto.ts`, `index.ts`; existing auth/CSRF/validation/envelopes                                                                                                                                                                                                              |
| Use cases               | **Proposed** `apps/api/src/modules/reader/reader-content.service.ts`, `reading-progress.service.ts`, `chapter-opens.service.ts`: delivery/private I/O, transactional progress/resume, deliberate visit facts respectively                                                                                                                                                  |
| Rules/projection        | **Proposed** `apps/api/src/modules/reader/reader.rules.ts`, `reader.queries.ts`, `reader.mapper.ts`, `reader.errors.ts`, `reader.types.ts`; expose focused reusable eligibility helpers from existing `apps/api/src/modules/content/content.queries.ts` instead of duplicating catalog SQL                                                                                 |
| Media                   | Existing `apps/api/src/infrastructure/media/media-storage.ts`, `media-read-integrity.ts`; existing `modules/media` management endpoints keep their current permissions                                                                                                                                                                                                     |
| Database                | Existing `packages/database/prisma/schema.prisma`; **proposed** one new `packages/database/prisma/migrations/<new_timestamp>_protected_readers_progress/migration.sql`; never alter applied migrations                                                                                                                                                                     |
| OpenAPI                 | Existing `apps/api/src/infrastructure/openapi/openapi.ts`, `openapi.test.ts`: additive registrations and exact status/security agreement                                                                                                                                                                                                                                   |
| Web transport/lifecycle | **Proposed** `apps/web/src/features/reader/api/reader.api.ts`, `hooks/reader.hooks.ts`, `hooks/use-reader-progress.ts`; existing central `services/api/api-client.ts` and auth session/navigation owners                                                                                                                                                                   |
| Web pure state          | **Proposed** `apps/web/src/features/reader/model/reader.keys.ts`, `reader-access.ts`, `reader-progress.ts`, `reader-position.ts`: resource/session denial, progress and locator rules                                                                                                                                                                                      |
| Image reuse             | Existing `apps/web/src/features/content/model/progressive-images.ts`, `hooks/progressive-image-resources.ts`, `hooks/use-progressive-chapter-images.ts`; extract transport-independent effects only as needed into **proposed** `hooks/use-progressive-images.ts`. Administrator adapter retains ADMIN checks; reader supplies its dedicated adapter                       |
| Reader composition      | Existing reader route/text component above; **proposed** `apps/web/src/features/reader/components/IllustratedChapterReader.tsx` receives invisible extraction of the existing illustrated shell; no new route, styling or presentation                                                                                                                                     |
| Text interpretation     | Existing `apps/web/src/features/content/components/ChapterContentRenderer.tsx`; share canonical interpretation while preserving reader/preview shells; no authoring-format change                                                                                                                                                                                          |
| Resume consumers        | Existing `apps/web/src/features/text-stories/components/TextWorkDetails/TextWorkDetails.tsx`, `features/story/components/ChapterList/ChapterList.tsx`, `features/library/components/LibraryScreen/LibraryScreen.tsx`, `LibraryCard.tsx`, `features/workspace/components/DashboardOverview/DashboardOverview.tsx` (the latter feature paths are relative to `apps/web/src`) |

B33 applies to all proposed service/controller files: imports and exported class only at top level; class-only helpers follow public methods under `// Helper methods`. Independent errors/types/rules/queries/mappers stay in their named owners. Existing deviations are not patterns to copy.

## Backend Acceptance and Existing-UI Integration

Required sequence within this one feature, after prerequisite/requirements gates:

1. Shared schemas/DTOs/OpenAPI and forward schema/constraint/sequence changes; populated-upgrade and recovery design.
2. Shared current-content eligibility and protected body/page GET/HEAD, byte/geometry integrity, unavailable storage and withdrawal handling.
3. Progress/CAS/replay/unchanged saves, retained completion, cross-Chapter ordered resume, verified anchors and deliberate opens; real PostgreSQL/HTTP/storage race and rollback evidence.
4. Review the complete backend against the guides and actual focused/affected format/lint/types/tests. Record separate passing requirements and engineering verdicts in the later execution record. Partial endpoints, mocks and administrator preview cannot pass.
5. Only after the entire group passes, P06 is accepted and applicable OD gates are resolved: connect existing readers/personal consumers, remove replaced fixtures and capture real browser preservation/resource/access evidence.

### Reader lifecycle design

- Protected client loading follows session admission; GET/HEAD never write business state. Data/resources remain transient and actor/session/Chapter scoped, outside persistent/public caches.
- Descriptors return stable page/asset IDs, geometry, byte lengths and a content token. Dedicated media reads enforce Work/Chapter/page membership and final current eligibility; public Work-image URLs and administrator media permissions remain separate.
- Reuse pure image windows/budgets with reader authority. Cancellation holds its transfer slot until settlement; visible/resumed work wins; obsolete results are fenced and owned URLs released once. Reduced motion changes temporary display, never stored artwork.
- Suppress observations during programmatic restoration/fallback positioning and geometry/mode/preference changes. Useful resume uses a leading content-relative position; percentage uses the trailing visible reading edge. A valid acknowledged position's restoration and initial display produce no save or Work-resume change; later deliberate displayed movement is required.
- With no valid acknowledged position for current content, including an existing row whose anchor changed, first useful foreground display after positioning finishes qualifies for normal coalesced saving under FR-019. No extra gesture, dwell timer or control is required. A fully visible short Chapter may save 100% and complete only on acknowledgement. Descriptor/positioning alone and hidden, speculative, failed, denied or not-yet-displayed content never qualify. Repeated observer callbacks/remount do not duplicate this initial observation or replace an uncertain command; an eligible retry keeps its immutable command ID.
- An invalid anchor does not erase the row or its version: use its authoritative expectedVersion, a fresh command ID, current content token and current locator for the new observation. Only an absent row uses expectedVersion 0. Prior acknowledged position/completion remains authoritative until a save succeeds.
- Coalesce saves using the technical timing above; one unsettled command and newest pending location. Keep a command ID while acknowledgement is uncertain. Conflict refetches authoritative state without moving the viewport, discards losing/pre-conflict queued work, and requires new meaningful movement for a fresh save.
- Keep one visit UUID per intentional route entry, surviving remount/retry; later intentional Chapter navigation/reload starts another. Explicitly POST the open only after eligible foreground text/first image displays; reads/progress/prefetch never do so by themselves. Fallback or content replacement within the same entry does not create a new visit UUID.
- Keep unavailable history private and retained. A verified surviving page/block restores; unverifiable anchors use the clarified same-readable-Chapter beginning fallback with permitted truthful feedback. Fallback alone does not save or select another Chapter.
- Existing QueryClient/session lifetimes own scope. Confirmed denial survives remount/cache/reset/transient errors; only a newer matching authoritative read recovers it. The three consumers use one derived server resume result; independent browsers reconcile through actual reads/focus refresh, not a new synchronization service.
- No advertising provider, slot or detector import/execution may reach either reader, including shared shell dependencies and all failure states. Inspect the actual production graph and browser, without changing advertising policy elsewhere.

### Request validation protocol

Reuse `ValidationException` from `apps/api/src/core/errors/validation.error.ts`: invalid parsed reader inputs return HTTP 400 with `code: VALIDATION_ERROR`. Use the existing `errorEnvelopeSchema` and `fieldErrorSchema` in `packages/contracts/src/http/http.schema.ts`, including safe `errors: [{ field, message }]`. Existing `validationMiddleware` prefixes fields exactly once with body/params/query; semantic locator/content-kind validation uses the same exception and field convention. Enable its existing strictQueryEncoding mode for reader inputs: malformed raw query encoding returns the distinct existing HTTP 400 `BAD_REQUEST`, not a new reader-specific validation code. Do not reclassify authentication, CSRF, missing authority, content/version conflicts or unexpected parser failures as validation errors. See [errors and recovery](contracts/reader-api.md#errors-and-recovery).

## Verification and Review

All **proposed** test files are future implementation work. No application/database/browser/build command below ran during PLAN.

| Requirements                         | Concrete future evidence owner                                                                                                                                                                                           | Required boundary                                                                                                                                                                                                                                                                         |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-001–FR-007, FR-021                | **Proposed** `packages/contracts/src/reader/reader.schema.test.ts`, `apps/api/src/modules/reader/reader.integration.test.ts`                                                                                             | Shared parsing; exact 400 VALIDATION_ERROR/field envelope versus raw-query BAD_REQUEST; real Express/auth/CSRF; anonymous/unverified/suspended/cross-user/mismatched identities; safe output absence                                                                                      |
| FR-002–FR-006, FR-014–FR-015         | Same HTTP suite; existing API media/content suites and `apps/api/src/infrastructure/media/media-read-integrity.test.ts`                                                                                                  | Actual isolated files, direct GET/HEAD, no-store, page association, corrupt/missing bytes, withdrawal and current authority                                                                                                                                                               |
| FR-018–FR-025, FR-027                | **Proposed** `packages/database/tests/integration/reader-progress.integration.test.ts`, `apps/api/src/modules/reader/reading-progress.integration.test.ts`; extend existing migration integration/schema inventory tests | Real PostgreSQL first/duplicate/concurrent same-base saves, cross-Chapter order, dependent-write rollback, threshold boundaries/backward rereading, populated upgrades, independent bookmark removal and withdrawn history                                                                |
| FR-008–FR-020, FR-022, FR-026        | **Proposed** `apps/web/src/features/reader/model/reader-progress.test.ts`, `reader-position.test.ts`, `hooks/reader.hooks.test.tsx`, `hooks/use-reader-progress.test.tsx`; existing progressive policy/resource tests    | Actual hooks/QueryClient; 750 ms/5 s coalescing/one pending save; fallback positioning zero writes, first real display one save, valid restoration initial display zero saves; short-Chapter acknowledgement, version N, duplicate/retry/conflict guards, actor/denial/geometry isolation |
| FR-007, FR-016–FR-017, FR-024–FR-027 | Existing `ChapterContentRenderer.test.tsx`, text-reader tests, proposed reader tests and browser journey                                                                                                                 | Canonical safe blocks, preferences, direct Chapter identity, exact/duplicate/changed anchors, fresh-session restore and all three P06-backed resume consumers                                                                                                                             |
| FR-028–FR-030                        | **Proposed** `apps/api/src/modules/reader/chapter-opens.integration.test.ts` and reader lifecycle tests                                                                                                                  | Concurrent/repeated visit deduplication, distinct later visits, server-time seven-day boundaries, no read/prefetch/progress/preview writes and no exposed individual history                                                                                                              |
| FR-009–FR-015, FR-031–FR-032         | Production-build dependency inspection and long persisted-Chapter capture in [quickstart.md](quickstart.md)                                                                                                              | Static/animated, both modes, slow/save-data, retry/teardown/withdrawal, budget measurements, no ads, wide/narrow RTL, keyboard/focus and presentation comparison                                                                                                                          |
| FR-033–FR-034                        | Existing API content/media/auth, database and web regressions; final execution/review record                                                                                                                             | Connected fixture import absence, predecessor/backend/UI gates, current full checks and separate requirements/standards verdicts                                                                                                                                                          |

### Applicable rules and skills

| Owner / rule group                                                    | Evidence responsibility                                                                                                                                                                                                                       |
| --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Code style; B01–B17, B19–B20, B22–B23, B25, B27–B29, B31–B38, B40–B54 | Named HTTP/service/query/error/type/composition owners; bounded schemas/output, current private authority, CAS/order/replay/rollback, forward upgrades and real tests. B19 means exact relevant uniqueness classification, not random retries |
| F01–F11, F19–F21, F23–F31                                             | API/hooks/model/component owners, truthful feedback, duplicate/conflict guards, scoped cache/denial, safe errors, keyboard/RTL and browser evidence                                                                                           |
| F15–F16/image handoff                                                 | Applicable resource replacement/motion/teardown principles only; no new credential or camera feature                                                                                                                                          |
| Capability N/A                                                        | B26 deletion feature, B30 honeypot, F12/F14/F17/F18 special credential/device workflows: none introduced. Existing auth/return-path privacy still regresses                                                                                   |
| `clean-code-guard`, `test-guard`                                      | Later nontrivial production and changed test code respectively; no such pass claimed for PLAN                                                                                                                                                 |
| `vercel-react-best-practices`, `playwright`                           | Later React/Next review within the freeze, and real production-build browser verification                                                                                                                                                     |
| `docs-guard`                                                          | This plan suite: source/command/reference accuracy, consistency, formatting and permitted scope                                                                                                                                               |

Use manifest-backed focused commands in [quickstart.md](quickstart.md), then affected shared checks. Changed critical frontend race suites require seed 4204 shuffled ordering in five separate processes under F30. Full phase exit includes existing `pnpm verify`, route smoke and actual browser/bundle checks. The aggregate formats/generates/builds and cannot run during this documentation-only stage.

Record request IDs and safe errors, 401/404/409/429/503 outcomes, Retry-After/limiter scope, first useful image and boundary stalls. Do not log content/progress bodies, credentials or raw transport failures. Report native/GPU memory, physical devices, staging and deployment as unverified unless actually measured. No throughput/latency/release guarantee is invented.

## Complexity and Unresolved Decisions

| Issue                           | Smallest adequate approach                                                                            | Rejected alternative / gate                                                                                                                                                               |
| ------------------------------- | ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Resume ordering across Chapters | Per-user/Work transaction advisory lock plus acceptance sequence; derive resume from current progress | Timestamp/client-clock ties do not establish the clarified server order. Reuse the existing PostgreSQL lock pattern, without generic lock infrastructure or another editable resume table |
| Changed text positions          | Content digest plus exact block digest/relative position; only unambiguous exact matching             | Index-only/fuzzy relocation can identify different content; ambiguous/missing anchor uses the gated fallback                                                                              |
| Uncertain acknowledgement       | Last-command receipt in the current progress row; superseded retries safely conflict/refetch          | No scroll history, durable offline queue, warehouse or outbox                                                                                                                             |
| P06 / requirements acceptance   | Implementation admission remains BLOCKED                                                              | PLAN does not accept either gate or build missing foundations                                                                                                                             |
| OD-001–OD-003                   | Preserve outcomes and existing surfaces                                                               | Separate owner decision/amendment for presentation changes; no complexity-table waiver                                                                                                    |
| Runtime/rollout evidence        | Explicit future verification and recovery work                                                        | No database, HTTP, browser, production build, device, staging, migration execution, deployment or release acceptance in PLAN                                                              |

### PLAN verification record

The five linked planning documents are the only amended outputs. Validate formatting, links/anchors, requirement coverage, pointer/branch binding and byte preservation of all other pre-existing files. Source claims are distinguished from proposed symbols/paths/endpoints. Preserve spec, tasks and both checklists unchanged; downstream artifact amendments require their own selected command. Actual check results belong in the final report. No extension hooks are configured. Stop after PLAN.

## Phase 19 remediation design (2026-11-16)

This amendment resolves the design needed by [T099–T103](tasks.md#phase-19-convergence)
inside roadmap P07. The owner authorized PLAN, affected TASKS alignment and read-only
readiness analysis, stopping before IMPLEMENT. Target this directory directly and
preserve the P06 branch/pointer. Reuse the accepted spec, 98 completed tasks, both
requirements checklists, data model, migration history and historical evidence.
Only this plan, the reader contract, quickstart and affected open briefs change.
T099's backend and dependent web work are separated into T099 and new T103 to
make the required admission boundary executable; this adds no new finding or scope.

### Current gates and Constitution Check

The [Phase 18 evidence](evidence.md#phase-18--verified-denial-resource-and-entry-exit-2026-11-16)
records the preceding local acceptance. Phase 19 identifies uncovered cases; its
source-traced findings do not invalidate those historical runs or establish fresh
runtime failures. G1 predecessor admission and bounded G3 presentation authority
stand. Existing G2 supports independent T100/T101; the T099 contract/backend
correction must gain targeted G2 readmission before T103's dependent web edits. G4
and complete-feature REQUIREMENTS/ENGINEERING STANDARDS remain blocked until T102.

| Constitutional check      | Before design                                                         | After design / boundary                                                                                     |
| ------------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| 1. Scope and reality      | PASS                                                                  | Existing P07 only; no new spec, roadmap phase or pointer switch                                             |
| 2. Authority/privacy      | PASS                                                                  | Actor/publication/CSRF/no-store/log redaction preserved; asset ID is a precondition, never a credential     |
| 3. Contract agreement     | BLOCKED: T099 protocol undecided                                      | PASS for design: required asset query and exact statuses below; producer/consumer proof remains future work |
| 4. Architecture           | PASS                                                                  | Existing owners only; B33, shared schemas and API/hooks/model/component split retained                      |
| 5. Data and races         | PASS                                                                  | Retained page replacement supported; no schema/migration/data repair; old rows/receipts retained            |
| 6. Frontend truth/access  | BLOCKED: fallback lifetime and acknowledgement correlation incomplete | PASS for design: blueprints below, existing Arabic surfaces and denial/viewport rules                       |
| 7. Evidence               | PASS for coverage                                                     | Concrete HTTP/storage/hook/browser cases in briefs and quickstart; no execution pass claimed                |
| 8. Change safety          | PASS                                                                  | Four documentation owners; original tasks/checklist markers/source untouched; stop before IMPLEMENT         |
| 9. Engineering/skills     | PASS                                                                  | Current guide/owner baseline and future production/test/React guard gates below; docs-guard applies now     |
| 10. Backend/command gates | PASS                                                                  | T099 backend readmission precedes T103; no gate waived by planning                                          |
| 11. Handoff readiness     | BLOCKED: missing decisions above                                      | PASS for design: three filled blueprints and aligned T099–T103 briefs; execution dependencies remain        |

No material product question remains. This check establishes planning conformity,
not implementation acceptance. No new setting, dependency, generic abstraction,
queue, persistence field or UI surface is needed.

### T099 operation: descriptor-bound private page bytes

**Requirements/owners:** FR-003/FR-006/FR-009/FR-012–FR-015, US2/AC3/AC5,
SC-005–SC-006. Modify the existing shared `reader.schema.ts`, contracts export
barrel and API `dto/reader.dto.ts`, `reader.routes.ts`, `reader.controller.ts`,
`reader-content.service.ts`, OpenAPI and owning tests. API paths are under
`apps/api/src/modules/reader/` unless expanded in the brief. Reuse
`ReaderContentChangedException`, private integrity/storage and current eligibility
queries. P04's retained-page replacement implementation stays read-only.

**Selected protocol (proposed, not implemented):** Both GET and HEAD at
`/api/v1/reader/works/:workSlug/chapters/:chapterNumber/pages/:pageId/content`
require exactly one query field, `assetId`, from that page's authorized descriptor.
Add/export `readerPageQuerySchema = z.strictObject({ assetId: contentIdSchema })`
and its inferred `ReaderPageQuery`; DTO re-exports it. Missing, malformed, repeated,
array/object or extra query input is 400 `VALIDATION_ERROR` with the established
`query.assetId` or safe target field. Malformed raw encoding retains 400
`BAD_REQUEST`. Bodyless and strict-query-encoding rules remain. No new header,
response DTO, CORS configuration or additional HEAD probe is needed.

**Ordered backend algorithm:**

The proposed service signature is
`getPageContent(userId, workSlug, chapterNumber, pageId, expectedAssetId)`; both
controller methods pass the validated query's asset ID as that final argument.

1. Authenticate and validate, then resolve current eligible Work/Chapter/page using
   the current account/publication policy. Ineligible/unknown membership stays 404;
   do not look up the supplied asset globally or disclose its existence.
2. Compare that authorized page's asset ID with requested `assetId`. A mismatch is
   409 `READER_CONTENT_CHANGED`, before private storage access. Return no image or
   replacement asset identity. Reuse the existing safe error envelope.
3. Read and verify only the matching asset's stored bytes/hash/geometry. Re-resolve
   current authority after asynchronous I/O. If still eligible but its asset differs
   from the expected ID, return the same 409 without image bytes. Withdrawal remains
   404; missing/corrupt storage remains 503. Never hold a DB transaction over I/O.
4. Send the matching representation and existing private/no-store headers. Successful
   HEAD has GET's representation headers and no body; unsuccessful HEAD also has no
   body. No read causes progress/open writes. Reusing a surviving asset after page
   reordering remains valid; the whole Chapter token is not a page precondition.

**T103 web interface/recovery (after T099 admission):** In `api/reader.api.ts`, replace the page-ID-only input
with a bounded page request `{ pageId, assetId, byteLength }`, alongside existing
Work/Chapter/signal arguments. Its proposed signature is
`getPageContent(workSlug, chapterNumber, page, signal?)`. Validate IDs through shared schemas; send `assetId`
as Axios query params through `apiClient`. After existing HTTP/Blob/MIME validation,
require actual `Blob.size === byteLength` from the validated descriptor before any
object URL, still preparation or resource publication. A size mismatch is safe
`INVALID_RESPONSE`; it is not evidence of lost account authority. The existing
service's verified immutable asset binding establishes generation; length alone
does not establish identity, especially for equally sized replacements.

In `hooks/use-reader-images.ts`, supply the exact descriptor page projection and
preserve read tickets, session/denial fences, source reservations and settle-before-
release scheduling. Return the existing `ProgressiveImages` shape. Wrap its existing
`retry(assetId)` for a resource whose `code` is `READER_CONTENT_CHANGED`:

1. On the existing deliberate retry click, call `reconcileReaderDescriptor` for the
   current session/Work/Chapter. Concurrent requests share QueryClient's in-flight
   descriptor read; no per-page refresh on success, polling or automatic retry loop.
2. After settlement, recheck live session/access and that the failed descriptor's
   page/asset generation is still the active one. If the descriptor changed, let
   normal descriptor/resource reconciliation admit the new pages; do not retry the
   old closure. If the authoritative descriptor is unchanged, retry that one matching
   page through the existing resource owner, once for that deliberate click.
3. A failed descriptor refresh leaves the failed page retryable and other authorized
   artwork intact. Existing protected-read denial handles genuine 401/404; 409 and
   page-only 404 do not create whole-Chapter denial. Unknown delivery/invalid-response
   failures retain ordinary page retry. No late result establishes authority.

Use the existing image-wrapper message “تعذر تحميل صفحة الفصل.” and
“إعادة المحاولة” action. There is no editable product field; `query.assetId` is
internal adapter input. Preserve intrinsic geometry, animation, all caps, the
intentional visit UUID and administrator/public image consumers. Existing options,
page array and resource generation identify the failed closure; no global registry
or new application setting is required.

**Compatibility and admission:** This is a coordinated API/web contract correction.
Legacy page requests without `assetId` receive safe 400, never an unbound 200.
Update every real test/browser page caller and OpenAPI together; do not make the
precondition optional for old clients. A later release needs matching API/web
artifacts and a paired application rollback; old tabs can reload the matching web
build. No release or migration is performed here. In T099, first complete shared
contract/API/OpenAPI changes, real persisted HTTP/storage tests and package checks,
then record targeted G2 readmission before T103 edits the dependent web adapter/hook.

### T100 operation: truthful fallback feedback lifetime

**Owners/outcome:** FR-019/FR-025–FR-026, SC-002. `ChapterReaderEntry` in
`components/ChapterReaderScreen.tsx` already freezes entry progress and resolves it
against the current descriptor. Preserve that restoration base and viewport; do
not rerun positioning when progress is acknowledged. Add the minimum derived
feedback projection in the existing `model/reader.presentation.ts` and thread it
through the existing illustrated/text route components to both reader feedback
bindings. Its proposed pure export, `readerFallbackPending`, accepts the resolved
entry anchor, entry progress, current acknowledged progress and the current
acknowledged locator's resolved anchor status. It performs no cache writes.

For this content-token entry, retain fallback qualification if the entry anchor is
`changed`, until a saved acknowledgement for the same Chapter has **version greater
than the entry base**, server anchor status `valid`, and a locator independently
resolved as valid against this descriptor. A matching authoritative readback may
establish that acknowledgement after a lost response. A same-version cached valid
row, changed read result, pending/failed/uncertain save or malformed reply cannot
clear it. Entry progress `none` and a surviving relocated anchor do not create a
fallback notice. Later changed acknowledgements remain qualified by the existing
changed-anchor feedback. Session/Chapter/content-token replacement creates a new
entry through existing composition, not a second progress store.

Both the illustrated feedback visibility condition and `changedAnchor` prop must
use this derived outcome; updating the prop alone leaves the idle notice hidden.
Reuse `ReaderSaveFeedback`'s approved changed-location message and its exact retained-
completion qualification. `completed` still comes from authoritative progress;
while fallback is pending it cannot imply replacement content was read. Once a
genuine current-content acknowledgement establishes progress, clear the fallback
qualification and use ordinary acknowledged feedback. Preserve retained completion
semantics; do not add a second completion flag or patch the server's anchor status.
Use the existing `onLayoutShift` preservation where applicable. Hidden/failed
content still cannot qualify a save/open. No new copy, control, effect-driven
restoration or new UI is needed.

### T101 operation: Chapter-correlated save publication

**Owners/outcome:** FR-001/FR-006/FR-020/FR-022/FR-026, SC-004.
`hooks/use-reader-progress.ts` owns the live descriptor lookup and pending receipt;
`api/reader.api.ts` owns wire validation. Reuse shared `contentIdSchema`, target
query keys, descriptor/session/access owners and `SafeReaderError`.

1. When selecting the save owner in the existing hook, derive Chapter ID from the
   matching authorized descriptor and include it in `SaveTarget`, the owner key and
   memo dependencies. An absent descriptor produces a non-writable target. Never
   rebind an existing owner's immutable receipt to another Chapter, even if the
   canonical number/token/locator matches. Before dispatch, read the live descriptor
   for that exact session/Work/Chapter and require both its Chapter ID and token to
   match the captured owner identity. Missing or
   changed descriptor prevents dispatch; keep any existing uncertain receipt and
   use existing reconciliation before a later deliberate retry.
2. Proposed adapter signature:
   `saveProgress(workSlug, chapterNumber, expectedChapterId, body, signal?)`.
   Validate `expectedChapterId` locally; it is correlation context, never an extra
   body field or authorization claim. Add Chapter equality to existing envelope,
   HTTP-status, Work, locator, outcome/version and command correlation checks.
3. Before cancelling the progress query, publishing cache/ack/outcome, clearing the
   receipt or invalidating consumers, the hook must verify the still-live descriptor
   has the captured Chapter ID and target token, in addition to existing actor,
   denial, read-ticket and active-owner checks. Recheck after awaited cancellation
   and retain the newer-cache-version guard before final publication.
4. A schema-valid wrong-Chapter reply is `INVALID_RESPONSE` through the existing safe
   boundary. For the still-active command it means **uncertain**, retaining the
   immutable receipt, prior acknowledged row and viewport. It neither proves that
   the server rejected the command nor revokes Chapter access. Obsolete owners
   publish nothing. Existing matching saved/unchanged/replayed outcomes retain
   their semantics; no automatic replay or extra write is introduced.
5. Existing authoritative readback must still validate intended Chapter identity
   before resolving the receipt. Preserve the existing “التحقق من الموضع المحفوظ”
   and subsequent deliberate same-command retry actions and the exact uncertain
   Arabic message in `model/reader.presentation.ts`. No raw response is displayed.

No server contract/body, database field or component save-call interface changes
are needed for T101; the hook captures identity from the already authorized
descriptor. A new Chapter identity selects a new owner, while old receipts remain
fenced in their original owner. Test descriptor removal/recreation even when another Chapter has an
identical text token/locator; token equality alone is insufficient.

### Verification, ownership and stop boundary

Use the [Phase 19 verification cases](quickstart.md#phase-19-planned-verification)
and the bounded T099–T103 briefs for exact test owners/commands and expected state.
Backend: B01–B05/B12–B16/B22/B31–B33/B43 and the applicable B45–B51 testing
baseline. Web: F01/F02/F05/F07/F20/F21/F24–F31, existing progressive-image policy
and the code-style ownership/review gates. Other original applicable rules remain
in force; no speculative abstraction, new transport, broad refactor or limit change.

Future implementation applies `clean-code-guard` after production edits,
`test-guard` after test edits and `vercel-react-best-practices` to React changes;
real browser verification uses the installed Playwright skill and recorded build.
This amendment applies `docs-guard` to its documentation only. Planning checks
formatting, references, source assumptions and preserved bytes. ANALYZE follows
read-only after TASKS alignment. No application tests/builds/generation, database
operations, checklist approvals or task completions are part of this request.
