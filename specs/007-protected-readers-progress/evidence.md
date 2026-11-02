# P07 Execution Evidence — Phase 1 (Selected-phase prerequisites and baseline)

**Feature**: `specs/007-protected-readers-progress` | **Roadmap phase**: P07 — Protected Readers, Progress, Completion, and Resume
**Command**: `/speckit-implement` | **PHASE_ID**: `P07` | **TASK_SCOPE**: `Phase 1` → **T001, T002, T003**
**Date**: 2026-11-02 | **Status**: Phase 1 batch complete. G1/G2/G3/G4 remain unmet; no P07 behavior was implemented.

This file is the execution record required by [tasks.md](tasks.md) ("Evidence owner"). It records actual observations from this batch only. It does not accept any gate, phase, release or deployment.

---

## T001 — Acceptance, binding, scope and preflight

### Revision and binding

| Item          | Observed value                                                                                                                                |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Branch        | `007-protected-readers-progress`                                                                                                              |
| HEAD          | `c577f24f8a9efb25a9980dbe70ba6037c283da36` — 2026-11-02 10:01:35 +0200 — "chore: add P07 planning artifacts and refresh Spec Kit integration" |
| Pointer       | `.specify/feature.json` → `specs/007-protected-readers-progress` (unchanged by this command)                                                  |
| Roadmap match | `PLAN.md` §"## P07 — Protected Readers, Progress, Completion, and Resume" (line 403), suggested slug `protected-readers-progress`             |
| Constitution  | 2.3.0 (ratified 2026-09-22, amended 2026-11-01)                                                                                               |
| Permitted IDs | `T001`, `T002`, `T003` only                                                                                                                   |

PHASE_ID, pointer, feature spec, branch and roadmap title agree. The pointer was not changed. `TASK_SCOPE=Phase 1` resolved to the internal task group "Phase 1: Selected-phase prerequisites and baseline" in [tasks.md](tasks.md) lines 38–44, which contains exactly T001–T003 in dependency order (T001 → T002 → T003). No other task, group, story or roadmap phase was selected or executed.

### Limited acceptance actually in force

- [tasks.md](tasks.md) line 10 records the TASKS amendment's own limit: _"The original acceptance remains for TASKS only; no checklist, predecessor, backend or presentation gate is accepted by this amendment."_
- Consequently the only prior acceptance available to this batch is the task breakdown itself. G1 (predecessor), G2 (backend), G3 (presentation) and G4 (phase exit) were **not** inherited and are not satisfied by this record.
- Phase 1's own gate note is explicit: _"unmet prerequisites stop dependent work rather than become P07 implementation tasks."_ T001–T003 are the admission-capture tasks, so the unmet P06 prerequisite is recorded here and stops T004+ rather than being implemented or waived.

### Checklist preflight results (G0 written-quality review)

| Checklist                              | Total | Checked before | Checked after | Kind                                    | Status                             |
| -------------------------------------- | ----- | -------------- | ------------- | --------------------------------------- | ---------------------------------- |
| `checklists/requirements.md`           | 16    | 16             | 16            | Built-in SPECIFY written-quality        | PASS — markers preserved unchanged |
| `checklists/reader.md` (CHK001–CHK040) | 40    | 0              | 40            | Custom requirements-quality             | PASS after review                  |
| `checklists/reader.md` (CHK041–CHK050) | 10    | 0              | 10            | Custom requirements-quality (amendment) | PASS after review                  |

- All 50 `reader.md` items were individually reviewed against the actual written artifacts (spec.md, plan.md, data-model.md, contracts/reader-api.md, research.md, quickstart.md) and each was marked supported with a named source. The per-item evidence table is recorded in `checklists/reader.md` under "Review Evidence → Review record — 2026-11-02, IMPLEMENT preflight". Item text and IDs are unchanged.
- `requirements.md` markers were **not** modified; its 16/16 state is the pre-existing SPECIFY review.
- **G0 result: satisfied for written requirements quality only.** It establishes that the requirements/design are complete, clear, consistent and testable. It is not code acceptance, not P06 acceptance, not backend acceptance and not presentation approval. The remaining gates are explicitly unchanged by the review.
- No requirement, spec, plan, contract, data model or task was weakened or rewritten to obtain a checked marker.

### Preserved edits and user work

- Worktree at intake was **clean**: `git status --short` returned nothing; no stashes existed (`git stash list` empty).
- Changes made by this command, exhaustively: `specs/007-protected-readers-progress/checklists/reader.md` (approval markers + review record), `specs/007-protected-readers-progress/evidence.md` (this new file), and the T001–T003 completion markers in `specs/007-protected-readers-progress/tasks.md`.
- Verified untouched by `git diff --name-only`: all of `apps/`, `packages/`, `PLAN.md`, `docs/`, `.specify/`, plus this feature's `spec.md`, `plan.md`, `data-model.md`, `contracts/`, `research.md`, `quickstart.md` and `checklists/requirements.md`.
- No user edit, accepted decision, completed task identity or historical record was overwritten, moved or removed. The only pre-existing checked marker set outside `reader.md` (`requirements.md`) is byte-identical.

### Write scope of this batch

Documentation only. No application source, test, configuration, manifest, lockfile, Prisma schema, migration, route, component, copy or style was changed. No migration executed, no database touched, no container started, no commit/push/PR, no deployment, no external message.

---

## T002 — Predecessor exits, P06 owners, frozen surfaces, OD status

### Actual predecessor exits

| Phase   | Feature directory                        | Dated evidence owner                      | Observed disposition                                                                                        |
| ------- | ---------------------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| P00     | `specs/001-content-domain-foundation`    | `tasks.md`                                | Technical closeout recorded (legacy register allowlist)                                                     |
| P01     | `specs/002-persistent-vps-media`         | `implementation-evidence.md`, `evidence/` | Technical closeout recorded; P01 T004/T021 chronology SUPERSEDED                                            |
| P02     | `specs/003-repository-product-alignment` | `implementation-evidence.md`              | Technical closeout recorded                                                                                 |
| P03     | `specs/004-admin-categories-works`       | `tasks.md`                                | Technical closeout recorded; inherited formal acceptance blocked through P02                                |
| P04     | `specs/005-admin-chapter-publishing`     | `evidence.md`                             | Technical closeout recorded; deployment/rollout obligations release-only                                    |
| P05     | `specs/006-public-catalog-discovery-seo` | `evidence.md`, `evidence/`                | **COMPLETE** — connected implementation, real browser evidence, independent reviews, final aggregate passed |
| **P06** | —                                        | —                                         | **ABSENT**                                                                                                  |

Current dated overlay in `docs/product/legacy-closeout.md` (top section, 2026-11-01):

- "LEGACY CLOSEOUT: COMPLETE. NEXT SPEC: READY." — this admits the _next specification_ (which is this P07 draft); it is not a P06 exit.
- Media-foundation closeout 2026-11-01: "The owner explicitly approved every existing numerical media limit. P02 T002/T067 are satisfied by that dated decision… The old artwork/bounds blocker is resolved." Ledger: 458 unique task identities, 456 VERIFIED COMPLETE / 2 SUPERSEDED, 457 checked / 1 unchecked, the sole unchecked identity being superseded P01 T004 chronology.
- "The real protected reader remains the `MOCK_PAGES` prototype; P07 owns its real API/content/progress/resume/opens." — confirmed in current source, see below.
- Dated records: fresh forced `pnpm verify` passing 1,032 tests and 40 routes plus 404. **Reused historical evidence, not re-executed by this batch.**

### P06 is absent — verified in current source

- No P06 specification, plan, tasks or evidence exists. `specs/006-public-catalog-discovery-seo` is P05, not P06.
- `packages/database/prisma/schema.prisma` contains no Bookmark or WorkRating model. Actual model inventory: `User`, `RefreshToken`, `Work`, `Category`, `WorkCategory`, `WorkTag`, `Chapter`, `ChapterPage`, `PublicationEvent`, `MediaAsset`, `UploadAttempt`, `MediaReference`, `MediaReferenceEvent`. No `ReadingProgress` or `ChapterOpen` model either.
- Prisma migration inventory (10): `20260818000000_init_authentication`, `20260922010000_content_domain_foundation`, `20260923000000_remove_obsolete_phone`, `20260923010000_persistent_vps_media`, `20260925010000_p03_editorial_foundation`, `20260925020000_p03_published_readiness`, `20260926010000_p03_work_category_limit`, `20260926020000_p03_enabled_category_assignments`, `20260926030000_p04_chapter_expand`, `20260926040000_p04_chapter_enforce`. No P05, P06 or P07 migration.
- No bookmark/rating API route, contract, service or schema exists. The only `Bookmark` identifiers under `apps/` are a `lucide-react` icon import (`AccessibleNavbar.tsx`, `DashboardOverview.tsx`) and a fixture field `bookmarkCount: number` in `features/workspace/data/dashboardData.ts` — neither is persistence.
- `PLAN.md` media-foundation handoff (line 443): "P06 remains the recorded P07 prerequisite."

**G1 result: UNMET.** The P06 predecessor exit does not exist in this checkout. Earlier isolated-development/media/P05 exceptions retain only their recorded scope and are not P07 execution authority (constitution VI exceptions; constitution IX).

### P06 producer/contract/consumer paths (current actual state)

`PLAN.md` P06 requires: Bookmark and WorkRating through a forward migration; one bookmark and one rating per user/work; `/library`; personal sections on `/dashboard`; bookmark/rating controls on `/story/[id]`; library/dashboard sections no longer importing fixture records.

| P06 obligation                            | Current actual owner                                                                                                                                                 | State        |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| Bookmark persistence                      | none                                                                                                                                                                 | Absent       |
| WorkRating persistence                    | none                                                                                                                                                                 | Absent       |
| Bookmark/rating contract                  | none (`packages/contracts/src` has account, auth, content, http, media only)                                                                                         | Absent       |
| Bookmark/rating API                       | none                                                                                                                                                                 | Absent       |
| `/library` real state                     | `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.tsx` imports `LIBRARY_WORKS` from `../../data/libraryData` — **fixture**                       | Fixture only |
| Dashboard personal sections               | `apps/web/src/features/workspace/components/DashboardOverview/DashboardOverview.tsx` uses `features/workspace/data/dashboardData.ts` — **fixture** (`bookmarkCount`) | Fixture only |
| Story-detail bookmark/rating control      | `TextWorkDetails.tsx` / story detail compose `ChapterList`, `SimilarStories`, `StorySidebar` — no bookmark/rating control                                            | Absent       |
| P07 resume consumers on library/dashboard | `LibraryScreen.tsx`, `LibraryCard.tsx`, `DashboardOverview.tsx` — fixture-backed, no P07 resume binding                                                              | Absent       |

**Scoped TASKS amendment required.** T002 requires that the missing exact P06 owners be pinned before dependent tasks are selected. Specifically, before **T025** and **T053–T056** are selected, a separately requested TASKS amendment must pin: (a) the P06 producer path that owns personal saved-work state, (b) the P06 contract owner and its exported shapes, and (c) the exact library/dashboard consumer paths P07 must integrate with. This batch records that requirement only. It does **not** amend `tasks.md` beyond the permitted T001–T003 completion markers, does **not** create P06 endpoints, models, contracts or UI, does **not** integrate fixtures as persistence, and does **not** expand scope to discover-and-build P06.

### Frozen surfaces — verified in current source

| Surface                 | Path                                                                                                                                           | Observed state                                                                                                                                                                                                                                                                                                                                                                |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reader route            | `apps/web/src/app/story/[id]/chapter/[chapterId]/page.tsx` (465 lines)                                                                         | Still consumes `MOCK_PAGES` (external Unsplash URLs) behind `ProtectedRoute`; continuous-scroll and single-page illustrated modes; skeleton loaders only                                                                                                                                                                                                                      |
| Text reader             | `apps/web/src/features/text-stories/components/TextChapterReader/TextChapterReader.tsx`                                                        | Local scroll progress; session-only completion copy (see OD-001)                                                                                                                                                                                                                                                                                                              |
| Work detail (text)      | `apps/web/src/features/text-stories/components/TextWorkDetails/TextWorkDetails.tsx` (28 lines)                                                 | `ChapterList` + `SimilarStories` + `StorySidebar`; no resume control                                                                                                                                                                                                                                                                                                          |
| Chapter list            | `apps/web/src/features/story/components/ChapterList/ChapterList.tsx` (224 lines)                                                               | P05-backed real public catalog now (`usePublicCatalogChapters`, `usePublicCatalogChapter`, pagination, search, `PublicCatalogState` loading/unavailable/retry), but first/latest quick links are `<span>`, chapter rows are `<div className={styles["chapterLink"]}>`, static note "القراءة غير متاحة بعد؛ هذه معلومات الفصول المنشورة." still present, **no resume control** |
| Library                 | `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.tsx`, `.../LibraryScreen/LibraryCard.tsx`                                | Fixture-backed                                                                                                                                                                                                                                                                                                                                                                |
| Dashboard               | `apps/web/src/features/workspace/components/DashboardOverview/DashboardOverview.tsx` (382 lines)                                               | Fixture-backed                                                                                                                                                                                                                                                                                                                                                                |
| Canonical text renderer | `apps/web/src/features/content/components/ChapterContentRenderer.tsx`                                                                          | Existing P04 owner, to be shared (not duplicated)                                                                                                                                                                                                                                                                                                                             |
| Progressive images      | `apps/web/src/features/content/model/progressive-images.ts`, `hooks/progressive-image-resources.ts`, `hooks/use-progressive-chapter-images.ts` | Existing P02/P04 owners; administrator-only adapter today                                                                                                                                                                                                                                                                                                                     |

Note for the owner: the ChapterList surface was **changed by accepted P05 work** after the P07 specification was drafted (it now consumes real public catalog data with pagination and search). The informational-row/no-resume conflicts asserted in OD-002 were re-verified against the current file and remain true; only the underlying data source changed.

### OD-001–OD-003 status — all three still open

| Gate       | Current source evidence                                                                                                                                                                                                                                                                                                | Status                         |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| **OD-001** | `TextChapterReader.tsx` lines 357–360: `"بلغت 75% — اكتملت القراءة في هذه الجلسة فقط، ولم تُحفظ في الحساب."` / `"عند بلوغ 75% سيظهر إكمال القراءة لهذه الجلسة فقط، دون حفظه في الحساب."` — completion is explicitly described as session-only and unsaved, contradicting persisted completion and honest save feedback | **OPEN** — owner-decision gate |
| **OD-002** | `ChapterList.tsx`: first/latest entries rendered as `<span>` (not links), chapter rows rendered as `<div>` (not links), static deferred-reading note present; neither `TextWorkDetails` nor the illustrated detail composition exposes a resume control                                                                | **OPEN** — owner-decision gate |
| **OD-003** | `apps/web/src/app/story/[id]/chapter/[chapterId]/page.tsx`: skeleton loader only; no image error/retry control and no save-feedback surface. The administrator preview's retry feedback is a different presentation and authority and must not be transplanted                                                         | **OPEN** — owner-decision gate |

**G3 remains unmet.** Each affected integration waits for a valid existing feedback mapping or a separate explicit owner decision and constitutional amendment. No surface, copy or presentation change was made by this batch.

---

## T003 — Manifests, configuration, prerequisites, baseline checks, rule coverage

### Root and owning package manifests (actual)

Root `package.json`: `fury-turbo`, private, Turbo 2.10.8, Prettier 3.9.6, `packageManager pnpm@11.17.0`, `engines` node `>=24 <25`, pnpm `>=11 <12`. Root `verify` script = `db:format → db:validate → db:generate → format:check → lint → check-types → test → test:integration → build → verify:build-output → git diff --check`. `pnpm-workspace.yaml` covers `apps/*` and `packages/*`.

| Package           | Version | Key runtime deps                                                                                                                 | Scripts relevant to P07                                                                                                             |
| ----------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `@fury/api`       | 0.1.0   | express 5.2.1, zod 4.4.3, `@fury/contracts` + `@fury/database` (workspace)                                                       | `test`, `test:integration` (vitest.integration.config.ts), `lint`, `check-types`                                                    |
| `@fury/web`       | 0.1.0   | next 16.2.12 (`next build --webpack`), react 19.2.8, `@tanstack/react-query` 5.101.4, axios 1.19.0, zod 4.4.3, `@fury/contracts` | `test` (vitest.config.ts), `lint`, `check-types`                                                                                    |
| `@fury/contracts` | 0.1.0   | zod 4.4.3 only                                                                                                                   | `build`, `test`, `lint`, `check-types`; exports `.` → `src/index.ts` (development) / `dist/index.js`                                |
| `@fury/database`  | private | prisma + `@prisma/client` 7.9.1, `@prisma/adapter-pg` 7.9.1, pg 8.22.0, `@testcontainers/postgresql` 12.1.0                      | `db:format`, `db:validate`, `db:generate`, `db:migrate:dev`, `db:migrate:deploy`, `test`, `test:integration`, `lint`, `check-types` |

TypeScript 5.9.3 and Vitest 4.1.10 across the workspace. **No new dependency, no lockfile change and no manifest change is required or proposed by this batch**; `pnpm-lock.yaml` is untouched.

### Configuration

- `apps/web/AGENTS.md` contains only the installed Next.js agent-rules block: _"This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code."_ Next 16.2.12 is installed. No Next/web code was authored in this batch, so no Next documentation intake was required; it remains a precondition for the future frontend group.
- ESLint uses flat config per package (`apps/api/eslint.config.mjs`, `apps/web/eslint.config.mjs`, `packages/contracts/eslint.config.mjs`, `packages/database/eslint.config.mjs`) over `@fury/eslint-config` (`base`/`node`/`next`); shared `ignores` come from `packages/eslint-config/base.mjs` `defaultIgnores`. There is no `.eslintignore`, which flat config does not use. `apps/web/eslint.config.mjs` additionally carries the `fury/reference-ui-compatibility` scoped rule override for the frozen public surfaces — directly relevant to the P07 presentation freeze.
- Ignore files present and sufficient: `.gitignore` (52 lines: `node_modules/`, `.pnpm-store/`, `.turbo/`, `.next/`, `out/`, `dist/`, `build/`, `coverage/`, generated Prisma output, `.env*` with `!.env.example`, logs, `.playwright-cli/`, `*.tsbuildinfo`, `.vercel/`, IDE/OS entries), `.prettierignore` (23 lines), `.dockerignore` (13 lines). **No ignore/config change was needed or made** — this batch added and changed Markdown files only, and the contract forbids unrelated configuration churn.

### Docker, disposable database and private-storage prerequisites

| Prerequisite                | Observed                                                                                                                                                                                                                                                                                                  | Verdict                                                                                                                                                                 |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Docker engine               | server 29.8.2, `OSType=linux`                                                                                                                                                                                                                                                                             | **Available**                                                                                                                                                           |
| Disposable PostgreSQL image | `docker image inspect postgres:18.4` → `[postgres:18.4]` — image present locally                                                                                                                                                                                                                          | **Available**                                                                                                                                                           |
| Disposable DB harness       | `packages/database/tests/integration/global-setup.ts`: `PostgreSqlContainer("postgres:18.4")`, database `template_integration`, user `fury_test`, deletes the inherited `DATABASE_URL`, runs `prisma migrate deploy` into the container, stops the container on teardown                                  | **Satisfied**                                                                                                                                                           |
| Private media storage       | `apps/api/src/core/config/media.config.ts` requires `MEDIA_STORAGE_ROOT` to be an absolute, existing, writable directory outside the application release with no symlink in its path; server caps 12 MiB input / 24,000,000 decoded pixels. `.env.example` documents `MEDIA_STORAGE_ROOT=/srv/fury/media` | **Must be provisioned at implementation time** — this checkout has no `.env` and `/srv/fury/media` does not exist. Recorded as a prerequisite to satisfy, not a failure |

No container was started, no migration was executed and no database was modified by this batch.

### Focused baseline checks — FRESH, executed by this command

| Command                                                                                                                                             | Result                              |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| `pnpm --filter @fury/contracts test src/content/content.schema.test.ts`                                                                             | **PASS** — 1 file, 87 tests passed  |
| `pnpm --filter @fury/api test src/modules/content/content.rules.test.ts src/modules/content/content.mapper.test.ts`                                 | **PASS** — 2 files, 23 tests passed |
| `pnpm --filter @fury/web test src/features/content/model/progressive-images.test.ts src/features/content/hooks/progressive-image-resources.test.ts` | **PASS** — 2 files, 10 tests passed |

**Fresh total: 5 files, 120 tests, all passing (Vitest 4.1.10).** These establish the existing contract, content-rule/mapper and progressive-image baselines that the P07 backend and reader adapter must not regress.

Not performed in this batch, and therefore **not** claimed: full `pnpm verify` (the aggregate formats, generates Prisma output and builds — it is not read-only and is excluded outside an authorized implementation phase), `pnpm test:integration` (Testcontainers), `pnpm build`, `pnpm test:web-routes`, browser/Playwright runs, migration execution, deployment and release checks. No application code changed, so an aggregate run was not required by T003; these remain required at their later gates (G2, G4).

### Applicable B/F rule and skill coverage

Baseline from `plan.md` §"Applicable rules and skills" (design ownership, unchanged by this batch):

- **Backend**: B01–B17, B19–B20, B22–B23, B25, B27–B29, B31–B38, B40–B54 — named HTTP/service/query/error/type/composition owners, bounded schemas and output, current private authority, CAS/order/replay/rollback, forward upgrades, real tests. B19 means exact relevant uniqueness classification, not random retries.
- **Frontend**: F01–F11, F19–F21, F23–F31 — API/hooks/model/component owners, truthful feedback, duplicate/conflict guards, scoped cache and denial, safe errors, keyboard/RTL, browser evidence.
- **Image handoff**: F15–F16 applicable resource replacement/motion/teardown principles only; no new credential or camera feature.
- **Capability N/A**: B26 (deletion feature), B30 (honeypot), F12/F14/F17/F18 (special credential/device workflows) — none introduced; existing auth/return-path privacy still regresses.
- **Skills**: `clean-code-guard` (later nontrivial production), `test-guard` (changed tests), `vercel-react-best-practices` (later React/Next), `playwright` (browser), `docs-guard` (technical documentation).

Applied in this batch:

- `docs-guard` — **applied**: this evidence file and the `reader.md` review record are technical documentation; checked for source/command/reference accuracy, internal consistency, formatting and permitted scope.
- `clean-code-guard` — N/A: no production code changed.
- `test-guard` — N/A: no test file changed.
- `vercel-react-best-practices` — N/A: no React/Next code changed.
- `playwright` — N/A: no browser verification is in this batch's scope, and no UI was touched.

Review applied: `docs/engineering/code-review.md`. This batch's changed files are Markdown only, so no B/F file-owner rule is triggered by an edit; the applicable checks were reference, path, command, manifest and consistency accuracy against the actual repository, recorded above.

### Existing owners confirmed present for the future backend group

Verified to exist: `apps/api/src/router.ts`, `apps/api/src/app.ts`, `apps/api/src/modules/index.ts`, `apps/api/src/modules/content/content.queries.ts`, `apps/api/src/modules/content/content.routes.ts`, `apps/api/src/modules/media/media.service.ts`, `apps/api/src/modules/media/media.routes.ts`, `apps/api/src/infrastructure/media/media-storage.ts`, `apps/api/src/infrastructure/media/media-read-integrity.ts`, `apps/api/src/infrastructure/openapi/openapi.ts`, `apps/api/src/core/errors/validation.error.ts`, `apps/api/src/middlewares/validation.middleware.ts`, `packages/contracts/src/http/http.schema.ts`, `packages/contracts/src/index.ts`, `apps/web/src/services/api/api-client.ts`, `apps/web/src/features/content/components/ChapterContentRenderer.tsx`.

---

## Gate status after this batch

| Gate                          | Status                               | Basis                                                                                                                                      |
| ----------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| G0 — implementation admission | **Satisfied (written quality only)** | requirements.md 16/16 preserved; reader.md CHK001–CHK050 reviewed against written evidence and supported with a per-item record            |
| G1 — predecessor admission    | **UNMET**                            | P06 absent: no specification, no Bookmark/WorkRating persistence, no exit evidence. `PLAN.md`: "P06 remains the recorded P07 prerequisite" |
| G2 — backend admission        | **UNMET**                            | T004–T037 outstanding; no backend group exists yet                                                                                         |
| G3 — presentation admission   | **UNMET**                            | OD-001, OD-002, OD-003 re-verified open in current source                                                                                  |
| G4 — phase exit               | **UNMET**                            | No implementation, no phase-exit verification                                                                                              |

## Required follow-ups before further P07 work

1. **TASKS amendment (owner request required).** Pin the exact P06 producer path, P06 contract owner and the library/dashboard resume-consumer paths, so T025 and T053–T056 can be selected. Do not select them before this.
2. **Owner decision on P06 prerequisite.** P06's specification and exit are absent. The owner must decide how the P06 prerequisite is satisfied (or explicitly amend the dependency) before any P07 implementation group proceeds. This batch neither waives nor satisfies it.
3. **OD-001–OD-003.** Each remains an owner-decision gate requiring a valid existing-surface feedback mapping or a separate explicit owner decision plus constitutional amendment. Backend work may proceed independently of these under the operating contract.
4. **Private storage root.** Provision an isolated `MEDIA_STORAGE_ROOT` outside the application release before any media-backed integration test.
5. **Next batch is not authorized by this record.** The dependency-safe successor to Phase 1 is T004 + T005 (independent after T003), but it requires an explicit owner IMPLEMENT request with an explicit TASK_SCOPE, and it remains downstream of the P06 prerequisite decision.

## Completion statement for this batch

Phase 1 (T001, T002, T003) is complete and verified: the acceptance/binding/scope/preflight record, the predecessor and P06 owner findings, the frozen-surface and OD status, the manifest and prerequisite verification, the fresh focused baseline checks and the B/F/skill coverage are all recorded above.

**This is a batch completion, not a phase completion.** The P07 phase remains at 3 of 68 tasks (T001–T003), with G1, G2, G3 and G4 unmet. No P07 behavior was implemented, no frontend surface was changed, no migration was executed and no release or deployment is authorized. The next command was not started.
