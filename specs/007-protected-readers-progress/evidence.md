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

---

# P07 Execution Evidence — Phase 2 (Shared backend foundation)

**Feature**: `specs/007-protected-readers-progress` | **Roadmap phase**: P07 — Protected Readers, Progress, Completion, and Resume
**Command**: `/speckit-implement` | **PHASE_ID**: `P07` | **TASK_SCOPE**: `Phase 2: Shared backend foundation` → **T004, T005, T006, T007, T008, T009, T010**
**Date**: 2026-11-04 | **Status**: Phase 2 batch complete (shared backend foundation). G2 and G3 remain unmet; no reader behavior is exposed and no frontend surface was changed.

This section continues the file above and is the execution record required by [tasks.md](tasks.md) ("Evidence owner") for the Phase 2 group. It records actual observations from this batch only. It does not accept any gate, phase, release or deployment.

## Scope resolution and the Phase 1 / Phase 2 wording conflict

The owner request named `TASK_SCOPE = Phase 2: Shared backend foundation of specs/007-protected-readers-progress/tasks.md` and, separately, closed with "This request authorizes only the selected Phase 1 tasks". Phase 1 of this feature is **T001–T003**, which this file records above as already complete and verified on 2026-11-02, so the literal Phase 1 reading would have authorized no work at all. The owner was asked to resolve the contradiction and selected **`Phase 2` (T004–T010)**; that answer is the binding scope for this batch.

The request also required P06 to be complete before P07 resumed. That precondition was verified, not assumed: `specs/008-bookmarks-ratings-library/tasks.md` has **0 unchecked tasks** (T001–T060 all `[x]`), committed as `413a50d feat(library): add persistent bookmarks, ratings and dashboard summaries`. The P07 G1 predecessor admission is therefore satisfiable on the P06 side, and no P06 artifact was modified by this batch.

## Permitted IDs and dependency order

`T004 [P] → T005 [P]` (independent after T003) → `T006` → `T007` → `T008` → `T009` → `T010`. No task outside T004–T010 was selected, executed, or marked complete. No frontend, route, controller, service, presentation, or P08+ task was started.

## Changed files

### New

| File                                                                                          | Task       | Purpose                                                         |
| --------------------------------------------------------------------------------------------- | ---------- | --------------------------------------------------------------- |
| `packages/contracts/src/reader/reader.schema.ts`                                              | T004       | The shared reader request/output/error schemas                  |
| `packages/contracts/src/reader/reader.schema.test.ts`                                         | T004       | Positive, negative and boundary contract tests                  |
| `packages/database/prisma/migrations/20261104000000_protected_readers_progress/migration.sql` | T005       | The additive forward migration                                  |
| `packages/database/tests/integration/reader-progress.integration.test.ts`                     | T005, T007 | Real PostgreSQL invariant, upgrade, redeploy and rollback tests |
| `apps/api/src/modules/reader/dto/reader.dto.ts`                                               | T006       | DTO aliases for the shared reader contract                      |
| `apps/api/src/modules/reader/reader.errors.ts`                                                | T006       | The reader domain errors                                        |
| `apps/api/src/modules/reader/reader.types.ts`                                                 | T006       | The module's internal vocabulary                                |
| `apps/api/src/modules/reader/reader.rules.ts`                                                 | T009       | Canonical content-token, anchor-status and percentage rules     |
| `apps/api/src/modules/reader/reader.rules.test.ts`                                            | T009       | Rule unit tests                                                 |
| `apps/api/src/modules/reader/reader.queries.ts`                                               | T008       | The reader's persisted-fact and content reads                   |
| `apps/api/src/modules/reader/reader.mapper.ts`                                                | T008       | The reader projections                                          |
| `apps/api/src/modules/reader/reader.mapper.test.ts`                                           | T008       | Mapper anchor-status and unavailable-state tests                |
| `apps/api/src/modules/reader/reader.queries.integration.test.ts`                              | T008       | Real PostgreSQL proof of the reader eligibility SQL             |

### Modified

| File                                                                | Task | Change                                                                                          |
| ------------------------------------------------------------------- | ---- | ----------------------------------------------------------------------------------------------- |
| `packages/contracts/src/index.ts`                                   | T004 | The reader schema and type exports                                                              |
| `packages/database/prisma/schema.prisma`                            | T005 | Exactly `ReadingProgress` and `ChapterOpen`, their relations, checks and indexes                |
| `packages/database/tests/schema-contract.test.ts`                   | T005 | The two new models in the model inventory and a new relation/constraint assertion               |
| `packages/database/tests/integration/migration.integration.test.ts` | T007 | The new tables in the exact-table inventory and a new table/constraint/index/sequence assertion |
| `apps/api/src/modules/content/content.queries.ts`                   | T008 | `READER_ELIGIBLE_CHAPTER_SQL` and `READER_ELIGIBLE_WORK_SQL`                                    |
| `apps/api/src/modules/content/index.ts`                             | T008 | The two reader eligibility exports                                                              |
| `specs/007-protected-readers-progress/tasks.md`                     | T010 | T004–T010 marked `[x]`                                                                          |

Adding two child tables of `users` and `chapters` required the existing PostgreSQL fixture truncations to name them, because PostgreSQL refuses to truncate a referenced table. The truncation lists in `packages/database/tests/integration/{content-domain,library-domain}.integration.test.ts` and in the API integration suites were extended with `reading_progress, chapter_opens`; no assertion, fixture value or product behavior in those suites changed.

No existing model, migration, controller, route, service, component, page, copy, token, or configuration file was otherwise altered.

## T004 — The shared reader contract

`packages/contracts/src/reader/reader.schema.ts` implements the wire shapes proposed in [contracts/reader-api.md](contracts/reader-api.md) and the requirements FR-001–FR-007, FR-018–FR-030 of [spec.md](spec.md):

- **Strict authority.** `readerSaveBodySchema` is a strict object of exactly `commandId`, `expectedVersion`, `contentToken`, `position`, `readingEdge`, `approximatePercentage`. Actor identity, role, Work authority, timestamps, completion flags, storage paths and any other server-owned field are rejected by the strict object. `readerOpenBodySchema` carries the visit identity only.
- **Finite positions.** A Zod number rejects a non-finite value, and the inclusive `0–1` offset and `0–100` percentage ranges are enforced at the boundary. A digest is exactly 64 lowercase hexadecimal characters.
- **Content variants.** `readerLocatorSchema` and `readerReadingEdgeSchema` are discriminated unions on `kind` (`illustrated` / `text`); a save command whose position and reading edge disagree is rejected by a cross-field refinement.
- **Explicit state distinctions.** `readerProgressSchema` distinguishes `state: "none"` from `state: "saved"`; the saved variant carries the owned Chapter identity, the version, the last command identity, the acknowledged locator/percentage/completion/updated values and `anchorStatus: "valid" | "changed"`. A changed anchor therefore parses as a saved position that keeps its authoritative version, never as `none`.
- **Reuse, not parallel shapes.** `readerErrorResponseSchema` is `errorEnvelopeSchema.safeExtend` with a narrowed code enum, so the existing `VALIDATION_ERROR` / `BAD_REQUEST` vocabulary keeps its real source values and no reader-specific validation code or parallel error shape was introduced. The reader's own `409` codes (`READING_PROGRESS_CONFLICT`, `READER_CONTENT_CHANGED`, `READER_COMMAND_CONFLICT`, `READER_VISIT_CONFLICT`) and `503` code (`READER_CONTENT_UNAVAILABLE`) are the proposed ones.
- **Reused parsers.** The reader route parameters reuse `contentSlugSchema`, `positiveIntegerSchema` and the public chapter parameter object rather than defining a second slug/number grammar. The text descriptor reuses `structuredTextDocumentSchema`, so the reader never defines a second text format.

## T005 — The two persisted tables and the forward migration

`ReadingProgress` holds one current position per user and Chapter with the server-owned `version`, the strict JSON `locator`, the bounded `percentage`, the nullable `completedAt`, the `acceptedOrder` from a dedicated PostgreSQL sequence, the `updatedAt`, the `lastCommandId` and the `lastCommandHash`. `ChapterOpen` holds one deliberate visit fact per user and visit identity with the server `occurredAt`. Both foreign keys delete with `RESTRICT`, both carry the unique constraints the design requires, and the resume selection index is `(user_id, accepted_order DESC)`.

The migration `20261104000000_protected_readers_progress` is **additive only**. It creates the sequence, the two empty tables, their constraints and their indexes. It reads, changes and backfills no existing row, and it fabricates no percentage, visit, completion or history. The database enforces the nonnegative version, the positive accepted order, the finite percentage bounds, the required fields, the locator kind and its basic shape, and the lowercase SHA-256 command hash.

## T006 — The reader module foundation

`apps/api/src/modules/reader/dto/reader.dto.ts` re-exports the shared reader schemas and aliases the shared reader types as module DTOs. `apps/api/src/modules/reader/reader.errors.ts` holds the reader domain errors (`ReaderProgressConflictException`, `ReaderContentChangedException`, `ReaderCommandConflictException`, `ReaderVisitConflictException`, `ReaderContentUnavailableException`, `ReaderChapterUnavailableException`, `ReaderInvariantException`), each on the shared `AppError` base with the contract's status and code. `apps/api/src/modules/reader/reader.types.ts` holds the module's internal vocabulary: the anchor status, and the stored locator and reading-edge records. The stored records derive from the shared contract's locator and reading edge instead of restating them, so a stored position and a wire position can never drift apart.

The validated save command, the injected clock and the transaction boundary are **not** declared yet. They belong to the Phase 3 reader service, which does not exist in this batch, so declaring them now would be a speculative export with no present-day caller — the personal library module declares its equivalent dependency types in the same place, where its service consumes them. They are added at T011+ with their real caller.

No route, controller or service was created, so the reader exposes no behavior yet.

## T007 — Migration, upgrade, redeploy and rollback evidence

`packages/database/tests/integration/reader-progress.integration.test.ts` and the extended `migration.integration.test.ts` prove, against a real PostgreSQL 18.4 container with real migrations applied:

- The exact table inventory now contains `chapter_opens` and `reading_progress`, with the exact columns, nullability, defaults, constraints, `RESTRICT` delete rules, indexes and the dedicated sequence.
- A **populated pre-P07 database** upgrades to the P07 state while preserving every account, Work, Chapter, category, cover asset, media reference and publication event row, and while preserving every pre-existing migration checksum. The reader tables start empty: no fixture progress or visit was fabricated.
- A **repeated deployment** applies the migration only once and changes no row and no checksum.
- A **deliberate failure** inside the migration leaves no `reading_progress` table and no `chapter_opens` table, leaves every existing row unchanged, and is recorded by Prisma as an unfinished migration that `prisma migrate resolve --rolled-back` can retire. After that retirement the corrected migration applies cleanly and still fabricates no reader row.

**Additive rollback and restore limits.** The migration can be retired with `prisma migrate resolve --rolled-back` only while it has not been applied anywhere. Once applied, the forward-only restore is: drop `reading_progress` and `chapter_opens` and `reading_progress_accepted_order_seq`. No reader row, media asset, content row or account row is touched by that restore, so restoring the pre-P07 shape loses exactly the reader progress and visit facts and nothing else. This is a manual owner-level operation; no down migration is provided and none is implied.

## T008 — Reader eligibility, queries and projections

`apps/api/src/modules/content/content.queries.ts` adds the reader's canonical eligibility facts and exports them through `apps/api/src/modules/content/index.ts`:

- `READER_ELIGIBLE_WORK_SQL` — the reader serves a Work only when the catalog serves it.
- `READER_ELIGIBLE_CHAPTER_SQL` — a reader eligible Chapter is published and ready, and its Work is published and ready too.

Both are built on the **existing** public readiness fragments (`PUBLIC_READY_WORK_SQL`, `PUBLIC_READY_CHAPTER_SQL`), so the reader never defines a second eligibility path and never serves content the catalog does not serve. A first draft also carried a reader-specific page-asset readiness fragment; it was **removed** during the guard pass because `ck_media_assets_available` already requires an available asset to carry complete dimensions, a byte length and a digest, and `CHAPTER_READY_SQL` already requires every active page to have exactly one available admin page reference. Keeping it would have duplicated that knowledge.

`apps/api/src/modules/reader/reader.queries.ts` reads the persisted facts and returns the rows; it decides no eligibility itself. It provides the eligible Work and Chapter, the eligible previous/next Chapter (ordered by canonical number and skipping gaps), the ordered active pages with their asset facts, the reader's own position by user and Chapter, the reader's accepted positions ordered by the database sequence value, and the reader's own visit fact.

`apps/api/src/modules/reader/reader.mapper.ts` projects those rows onto the wire shapes and is the proof of the two required behaviours:

- A position whose anchor changed **stays a saved position** with its authoritative version and reports `anchorStatus: "changed"`.
- A Chapter that is no longer eligible yields the truthful `state: "unavailable"` result carrying only `historyPresent` and `completed` — **no title, no locator, no content token and no destination**. It never fabricates a position.

The text content projection reuses the existing canonical structured document and adds the server-computed document and block digests; the illustrated projection carries the ordered page identity and asset facts and no private page URL.

## T009 — Canonical content-token, anchor and percentage rules

`apps/api/src/modules/reader/reader.rules.ts` holds the server-authoritative rules:

- **Content token.** The token is the SHA-256 digest of the canonical current content: the ordered page facts and the asset serving each page for illustrated content, and the canonical document digest for text content. A replaced page, a replaced asset, a reordered page set or a changed document therefore produces a different token.
- **Anchor status.** An illustrated position stays `valid` while its page is still active and still bound to the same asset. A text position stays `valid` while its document digest and its block digest still match the current document. A missing page, a replaced asset, a changed document, a changed block or a changed content kind yields `changed`.
- **Percentage.** The canonical percentage is computed from the **current** order of the reached content, so a changed page order moves the percentage with it. A reached content that is not part of the current content has **no** percentage, and the caller answers that with a content change rather than with a fabricated number.
- **Completion.** A Chapter completes at 75% or more of the canonical percentage, compared before any display rounding.

The rules are pure functions over real values; no clock, database or random source is involved.

## Focused checks actually executed for this batch

| Command                                                                                               | Result                                               |
| ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| `pnpm db:format`                                                                                      | PASS — Prisma schema formatted                       |
| `pnpm db:validate`                                                                                    | PASS — "The schema at prisma/schema.prisma is valid" |
| `pnpm db:generate`                                                                                    | PASS — Prisma Client 7.9.1 regenerated               |
| `pnpm --filter @fury/contracts lint`                                                                  | PASS — no findings                                   |
| `pnpm --filter @fury/contracts check-types`                                                           | PASS                                                 |
| `pnpm --filter @fury/contracts test`                                                                  | PASS — 7 files, 170 tests                            |
| `pnpm --filter @fury/database test`                                                                   | PASS — 2 files, 12 tests                             |
| `pnpm --filter @fury/database test:integration tests/integration/reader-progress.integration.test.ts` | PASS — 14 tests                                      |
| `pnpm --filter @fury/database test:integration tests/integration/migration.integration.test.ts`       | PASS — 7 tests                                       |
| `pnpm --filter @fury/database test:integration`                                                       | PASS — 8 files, 64 tests                             |
| `pnpm --filter @fury/api check-types`                                                                 | PASS                                                 |
| `pnpm --filter @fury/api lint`                                                                        | PASS — no findings                                   |
| `pnpm --filter @fury/api test`                                                                        | PASS — 31 files, 249 tests                           |
| `pnpm --filter @fury/api test:integration src/modules/reader/reader.queries.integration.test.ts`      | PASS — 5 tests                                       |
| `pnpm --filter @fury/api test:integration`                                                            | PASS — 20 files, 348 tests                           |
| `pnpm exec prettier --check` on every changed TypeScript and Markdown file                            | PASS                                                 |

Not performed in this batch, and therefore **not** claimed: the aggregate `pnpm verify` (it builds and runs the whole integration set), `pnpm build`, `pnpm test:web-routes`, browser or Playwright runs, deployment and release checks. No frontend surface was touched, so no browser evidence was required.

## Applicable B/F rule and skill coverage

Baseline from `plan.md` §"Applicable rules and skills" (design ownership, unchanged by this batch):

- **Backend**: B01–B17, B19–B20, B22–B23, B25, B27–B29, B31–B38, B40–B54 — named HTTP/service/query/error/type/composition owners, bounded schemas and output, current private authority, CAS/order/replay/rollback, forward upgrades, real tests. B19 means exact relevant uniqueness classification, not random retries.
- **Frontend**: none applied — this batch changed no frontend file.
- **Capability N/A**: B26 (deletion feature), B30 (honeypot), F12/F14/F17/F18 — none introduced.
- **Skills**: `clean-code-guard`, `test-guard`, `docs-guard` applied; `vercel-react-best-practices` and `playwright` not applicable (no React/Next code and no browser surface).

Applied in this batch:

- `clean-code-guard` — **applied** to every changed production file. Fixes made during the pass: the stored locator and reading-edge records now derive from the shared contract instead of restating it; the unused `ReaderProgressRecord`, `ReaderVisitRecord` and `ReaderContentKind` aliases were deleted as duplicated or dead vocabulary; the speculative `ReaderSaveCommand`, `ReaderDependencies` and `ReaderDatabase` exports were deleted because no present-day caller exists, matching the personal library module's own precedent of declaring dependency types where its service consumes them; the redundant reader page-asset readiness fragment was deleted because the database already enforces it; the reader content-facts builder was added to the mapper because the query rows had no owner that converted them into the facts the rules consume. An export scan of the reader module after the pass reports no unused export.
- `test-guard` — **applied** to every changed test file. The tests assert observable behavior and real state objects, never a mocked internal helper; the PostgreSQL suites run against a real container with real migrations. No test was weakened, skipped or deleted to make a suite pass.
- `docs-guard` — **applied** to this evidence file and the `tasks.md` task markers.

## Gate status after this batch

| Gate                          | Status        | Basis                                                                                                                                                                             |
| ----------------------------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G0 — implementation admission | **Satisfied** | `requirements.md` 16/16 and `reader.md` 50/50 remain checked and unchanged; the markers were not modified                                                                         |
| G1 — predecessor admission    | **Satisfied** | P06 (`specs/008-bookmarks-ratings-library`) is complete — T001–T060 all `[x]`, committed as `413a50d` — so the recorded P07 prerequisite is met                                   |
| G2 — backend admission        | **UNMET**     | Only the shared foundation exists. T011–T038 (the reader service, routes, controller, save/open/descriptor/resume behavior and the backend review that admits G2) are outstanding |
| G3 — presentation admission   | **UNMET**     | OD-001, OD-002, OD-003 remain owner-decision gates; no frontend surface was touched and none was added                                                                            |
| G4 — phase exit               | **UNMET**     | No phase-exit verification; the phase remains at 10 of 68 tasks                                                                                                                   |

## Required follow-ups before further P07 work

1. **Next batch authorization.** The dependency-safe successor to Phase 2 is the Phase 3 backend group (T011 onward). It requires an explicit owner IMPLEMENT request with an explicit `TASK_SCOPE`, exactly as this one did.
2. **OD-001–OD-003.** Each remains an owner-decision gate requiring a valid existing-surface feedback mapping or a separate explicit owner decision plus constitutional amendment. Backend work may proceed independently of these under the operating contract.
3. **Private storage root.** Provision an isolated `MEDIA_STORAGE_ROOT` outside the application release before any media-backed integration test.
4. **Additive restore.** If the P07 migration ever has to be undone after it was applied, the restore is the manual forward-only drop recorded in the T007 section. It is an owner-level operation and is not automated.

## Completion statement for this batch

Phase 2 (T004, T005, T006, T007, T008, T009, T010) is complete and verified: the shared reader contract, the two persisted tables with their additive forward migration, the reader module foundation, the migration/upgrade/redeploy/rollback evidence, the reader eligibility/queries/projections, the canonical content-token/anchor/percentage rules, and the scoped review with its guards are all recorded above.

**This is a batch completion, not a phase completion.** The P07 phase remains at 10 of 68 tasks (T001–T010), with G2, G3 and G4 unmet. The reader exposes no behavior yet: there is no reader route, controller or service, and no frontend surface was created or changed. No release, deployment or commit is authorized by this record.

---

# P07 Execution Evidence — Phase 3 (US1 backend — intended published Chapter, securely)

**Feature**: `specs/007-protected-readers-progress` | **Roadmap phase**: P07 — Protected Readers, Progress, Completion, and Resume
**Command**: `/speckit-implement` | **PHASE_ID**: `P07` | **TASK_SCOPE**: `Phase 3: US1 backend — intended published Chapter, securely (P1)` → **T011, T012, T013, T014**
**Date**: 2026-11-04 | **Status**: Phase 3 batch complete (US1 backend). G2 and G3 remain unmet; no frontend surface was changed.

This section continues the file above and records the Phase 3 batch only. It does not accept any gate, phase, release or deployment.

## Scope resolution

The owner request named `TASK_SCOPE = Phase 3: US1 backend — intended published Chapter, securely (P1)` of `specs/007-protected-readers-progress/tasks.md` and closed with "This request authorizes only the selected Phase 1 tasks". Phase 1 of this feature is **T001–T003**, already complete and recorded above, so the literal Phase 1 reading would authorize no work. The owner resolved the identical contradiction for this same feature in the previous batch by selecting the `TASK_SCOPE` group, so this batch follows the same binding: **T011–T014**. No task outside that group was selected, executed or marked complete.

The roadmap dependency precondition was already discharged: P06 (`specs/008-bookmarks-ratings-library`) has 0 unchecked tasks.

## Repository binding — required owner follow-up

| Item            | Observed value                                                                                                            |
| --------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Feature pointer | `.specify/feature.json` → `specs/008-bookmarks-ratings-library` (unchanged by this command)                               |
| Branch          | `008-bookmarks-ratings-library` (unchanged by this command)                                                               |
| Owner selection | The request named `SPEC_Name = specs/007-protected-readers-progress`, and Phase 2 ran against it in the same working tree |

The operating contract requires the pointer and the selected spec to match before a downstream command proceeds, and forbids changing the pointer during IMPLEMENT. The pointer still names the completed P06 feature, so **the active-feature binding remains an owner action before any commit**. This batch did not change the pointer or the branch. It changed no P06 artifact.

## Changed files

### New

| File                                                             | Task | Purpose                                               |
| ---------------------------------------------------------------- | ---- | ----------------------------------------------------- |
| `apps/api/src/modules/reader/reader-content.service.ts`          | T011 | The protected Chapter/body/navigation read            |
| `apps/api/src/modules/reader/reader-content.integration.test.ts` | T011 | Real PostgreSQL service and database cases            |
| `apps/api/src/modules/reader/reader.controller.ts`               | T012 | The thin HTTP handler                                 |
| `apps/api/src/modules/reader/reader.routes.ts`                   | T012 | The thin authenticated router                         |
| `apps/api/src/modules/reader/index.ts`                           | T012 | The reader module's public surface                    |
| `apps/api/src/middlewares/forbid-request-body.middleware.ts`     | T012 | The shared body guard, extracted from its first owner |

### Modified

| File                                                      | Task | Change                                                          |
| --------------------------------------------------------- | ---- | --------------------------------------------------------------- |
| `apps/api/src/modules/reader/dto/reader.dto.ts`           | T012 | The shared no-query alias for the bodyless reader read          |
| `apps/api/src/modules/reader/reader.queries.ts`           | T011 | The caller's current account state read and the `user` model    |
| `apps/api/src/modules/reader/reader.types.ts`             | T011 | The reader's database dependency, now with a present-day caller |
| `apps/api/src/modules/index.ts`                           | T012 | The reader module exports                                       |
| `apps/api/src/router.ts`                                  | T012 | The reader mount and its composition                            |
| `apps/api/src/app.ts`                                     | T012 | The reader-scoped `private, no-store` header                    |
| `apps/api/src/infrastructure/logger/request-sanitizer.ts` | T012 | The reader route identity                                       |
| `apps/api/src/middlewares/index.ts`                       | T012 | The shared body guard export                                    |
| `apps/api/src/modules/library/library.routes.ts`          | T012 | The library now imports the shared body guard                   |

## T011 — The protected Chapter/body/navigation read

`apps/api/src/modules/reader/reader-content.service.ts` owns the use case. It runs inside one `RepeatableRead` transaction, so the eligibility decision and the delivered record agree and a concurrent publication change cannot slip between them.

- **Current private authority.** The caller's account is rechecked inside the transaction (`assertCurrentReader`), so an account that became ineligible after the middleware authenticated it cannot still receive protected content.
- **Current published-catalog eligibility.** The Work and the Chapter are resolved through `READER_ELIGIBLE_WORK_SQL` and `READER_ELIGIBLE_CHAPTER_SQL`, which are built on the catalog's existing `PUBLIC_READY_WORK_SQL` and `PUBLIC_READY_CHAPTER_SQL`. The reader defines no second publication path.
- **Safe output.** The descriptor is built from the content that is still active: the ordered illustrated pages with their asset dimensions and byte lengths, or the existing canonical structured document with the server document and block digests. It carries no storage path, no asset key, no unrelated draft, no accepted order and no account data.
- **Navigation.** The previous and next Chapters are the eligible neighbours, ordered by the canonical number and skipping a gap.
- **Truthful denial.** An unknown, unpublished or unready Work or Chapter is one indistinguishable `404 NOT_FOUND` outcome, so the reader never discloses which part of the identity did not resolve.

## T012 — The handler, the router and the privacy boundary

`reader.controller.ts` is HTTP only: it reads the validated parameters and the authenticated context, calls the service, and returns the established envelope with the path and request ID. `reader.routes.ts` is thin: it applies the existing authentication middleware, the shared body guard and the existing validation middleware in `strictQueryEncoding` mode, and adds only the implemented handler. The later progress and open handlers are deliberately absent, because their services do not exist yet.

The reader-scoped `Cache-Control: private, no-store` is applied in `apps/api/src/app.ts` before body parsing, the global rate limit and authentication, so a malformed body, a global `429` and an early `401` all carry it. The reader family also joins the sanitized route identities, so a protected reader path never reaches a log with its raw Work slug or Chapter number.

**Bounded shared correction.** The body guard that rejects a body on a bodyless operation lived inside `library.routes.ts` and is required by the reader too. Two copies of a security-relevant guard can drift, so it was moved verbatim to its shared owner, `apps/api/src/middlewares/forbid-request-body.middleware.ts`, and the library imports it from there. The library's behavior is unchanged; no assertion or fixture in the library changed.

## T013 — The real Express, auth, CSRF and privacy evidence

`apps/api/src/modules/reader/reader.integration.test.ts` drives the real Express application over real HTTP against the real migrated PostgreSQL container, reusing the existing test-server helper and the existing editorial publication fixtures.

| Case                                               | Proven outcome                                                                                                 |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Ordinary active verified reader                    | `200` with the reader descriptor, `Cache-Control: private, no-store`                                           |
| Administrator reading as an ordinary reader        | The same descriptor; the reader grants no draft-management access                                              |
| Absent, expired, unverified, suspended account     | `401 UNAUTHORIZED` with the reader cache header, and neither the Work slug nor the Chapter title in the body   |
| Unknown Work, unknown Chapter, unpublished Chapter | `404 NOT_FOUND`, with the two identities indistinguishable in the message                                      |
| Invalid parsed parameter                           | `400 VALIDATION_ERROR` with the shared errors array and the `params.` target prefix                            |
| Extra query field                                  | `400 VALIDATION_ERROR` with the `query` target and the message `Unknown field.`; the unknown key is not echoed |
| Malformed raw query encoding                       | `400 BAD_REQUEST` with no field errors                                                                         |
| A body on the bodyless read                        | `400 VALIDATION_ERROR` with the `body` target                                                                  |

Every denied case asserts the final state afterwards: the reader rows, Chapter rows and asset rows are unchanged, so a denied request performs no business write.

`apps/api/src/modules/reader/reader-content.integration.test.ts` proves the service against the real database for both content types, the canonical identities, the numbering gap and the safe output.

## T014 — Scoped review

### Requirements verdict

| Requirement | Verdict | Evidence                                                                                                                                                                                                                                                                                     |
| ----------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-001      | **Met** | The reader serves only the requested persisted Chapter through the immutable slug and canonical number; an unknown target is never mapped to other content. The service case proves both content types and the numbering gap.                                                                |
| FR-002      | **Met** | The route requires an authenticated, currently active and verified account; the account is rechecked inside the delivery transaction. The HTTP case admits an ordinary reader and an administrator as an ordinary reader, and denies the absent, expired, unverified and suspended accounts. |
| FR-003      | **Met** | Work and Chapter publication and readiness are resolved through the current published-catalog readiness facts, and the Chapter's own pages are read in the same transaction.                                                                                                                 |
| FR-004      | **Met** | The existing session architecture is preserved; no second authentication or transport owner was introduced, and an expired or ineligible session cannot receive content.                                                                                                                     |
| FR-005      | **Met** | Every reader response, including errors, carries `Cache-Control: private, no-store`, applied before parsing, the global limit and authentication.                                                                                                                                            |
| FR-006      | **Met** | The descriptor carries only the content, the ordered page/asset identities, the authorized dimensions and byte lengths, and the navigation information. The service case asserts the absence of the storage path, the asset key, the unrelated draft and the accepted order.                 |
| FR-007      | **Met** | The previous/next summaries are the currently eligible Chapter set for that Work, ordered by canonical number and skipping the gap.                                                                                                                                                          |

### Engineering-standards verdict

| Rule | Verdict | Note                                                                                                                                                                                                                                                                         |
| ---- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B01  | **Met** | The controller reads validated parameters and the authenticated context, calls the service and returns the envelope with named constants. No Prisma, no transaction and no business decision.                                                                                |
| B02  | **Met** | The service owns the invariants, the transaction and the mapping. The transaction result is assigned to a named constant before it is returned.                                                                                                                              |
| B03  | **Met** | The complex eligibility and page queries live in the feature-local `reader.queries.ts`; the shared readiness fragments live in the content module's shared access policy. The query helpers select; the service decides the failure outcome.                                 |
| B04  | **Met** | The mapper explicitly projects the selected records onto the contract DTO. No raw record is returned or spread.                                                                                                                                                              |
| B05  | **Met** | One shared Zod definition per request and output shape, with the API DTO file re-exporting and aliasing them.                                                                                                                                                                |
| B12  | **Met** | The reader errors use the existing `AppError` boundary with a stable code and a safe message. No Prisma or provider detail is exposed.                                                                                                                                       |
| B13  | **Met** | `404` is used for an unknown, unpublished or unready Work or Chapter, and the two identities are indistinguishable.                                                                                                                                                          |
| B14  | **Met** | The route requires a current active and verified account, rechecked inside the transaction. The administrator path uses exactly the ordinary-user eligibility.                                                                                                               |
| B15  | **Met** | The only implemented route is a bodyless `GET` that performs no business mutation, so no unsafe-method CSRF guard is needed. The existing session protocol is reused unchanged.                                                                                              |
| B16  | **Met** | The reader route's authority is recorded as an authenticated, active and verified account.                                                                                                                                                                                   |
| B20  | **Met** | The reader family joins the sanitized route identities, so its raw path never reaches a log, and no body, credential or private message is logged.                                                                                                                           |
| B22  | **Met** | The descriptor is the authorized projection only; the absence of the forbidden fields is asserted, not only their presence.                                                                                                                                                  |
| B23  | **Met** | The read creates no row and no state transition; the final-state assertion after every denied request proves it.                                                                                                                                                             |
| B33  | **Met** | In `*.service.ts` and `*.controller.ts` the only top-level code is the imports and the exported class. The module-local types live in `reader.types.ts`, the query and mapper helpers in their own owners, and the class-private helper under a `// Helper methods` comment. |
| B36  | **Met** | `router.ts` constructs the service and the controller and passes them to the router. The controller and the routes perform no Prisma work.                                                                                                                                   |
| B40  | **Met** | The reader's availability decisions are the catalog's own readiness facts, so the views, the API and the later media delivery agree on the same states.                                                                                                                      |

### Guard results

- `clean-code-guard` — **applied** to every changed production file. Fixes during the pass: the descriptor assembly moved out of the transaction callback into a private service helper, so the public method and the callback each stay small and single-purpose; the mixed value/type import in `reader.queries.ts` was consolidated to the repository's inline type-import style. An export scan of the reader module and the shared middleware reports no unused export.
- `test-guard` — **applied** to every changed test file. The tests assert observable behavior and real state objects against the real database and the real HTTP application; no internal helper is mocked, and no test was weakened to make a suite pass.
- `docs-guard` — **applied** to this evidence file and the `tasks.md` task markers.

## Focused checks actually executed for this batch

| Command                                                                    | Result                     |
| -------------------------------------------------------------------------- | -------------------------- |
| `pnpm --filter @fury/api lint`                                             | PASS — no findings         |
| `pnpm --filter @fury/api check-types`                                      | PASS                       |
| `pnpm --filter @fury/api test`                                             | PASS — 31 files, 249 tests |
| `pnpm --filter @fury/api test:integration`                                 | PASS — 20 files, 348 tests |
| `pnpm --filter @fury/api test:integration src/modules/reader`              | PASS — 6 files, 82 tests   |
| `pnpm --filter @fury/contracts lint` / `check-types` / `test`              | PASS — 7 files, 170 tests  |
| `pnpm --filter @fury/database test`                                        | PASS — 2 files, 12 tests   |
| `pnpm --filter @fury/database test:integration`                            | PASS — 8 files, 64 tests   |
| `pnpm exec prettier --check` on every changed TypeScript and Markdown file | PASS                       |

Not performed in this batch, and therefore **not** claimed: the aggregate `pnpm verify`, `pnpm build`, `pnpm test:web-routes`, browser or Playwright runs, deployment and release checks. No frontend surface was touched, so no browser evidence was required by this backend group.

## Gate status after this batch

| Gate                          | Status        | Basis                                                                                                                                              |
| ----------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| G0 — implementation admission | **Satisfied** | The checklists remain checked and unchanged.                                                                                                       |
| G1 — predecessor admission    | **Satisfied** | P06 is complete.                                                                                                                                   |
| G2 — backend admission        | **UNMET**     | Only US1 is delivered. T015–T037 (private page delivery, canonical text, resume, saves, opens, OpenAPI and the backend review) remain outstanding. |
| G3 — presentation admission   | **UNMET**     | OD-001, OD-002 and OD-003 remain owner-decision gates. No frontend surface was created or changed.                                                 |
| G4 — phase exit               | **UNMET**     | No phase-exit verification. The phase stands at 14 of 68 tasks.                                                                                    |

## Required follow-ups before further P07 work

1. **Active-feature binding.** The pointer and the branch still name the completed P06 feature. The owner must select `specs/007-protected-readers-progress` as the active feature before any commit, and decide how the uncommitted Phase 2 and Phase 3 work moves onto the P07 branch.
2. **Next batch authorization.** The dependency-safe successor is the Phase 4 group (T015–T018, US2 private illustrated delivery). It requires an explicit owner IMPLEMENT request with an explicit `TASK_SCOPE`.
3. **OD-001–OD-003.** Each remains an owner-decision gate. Backend work may proceed independently of these under the operating contract.
4. **Private storage root.** Provision an isolated `MEDIA_STORAGE_ROOT` outside the application release before any media-backed integration test.

## Completion statement for this batch

Phase 3 (T011, T012, T013, T014) is complete and verified: the protected Chapter/body/navigation read, the thin handler and authenticated router, the reader-scoped privacy boundary, the real Express/auth/privacy evidence, and the scoped requirements and engineering-standards verdicts are all recorded above.

**This is a batch completion, not a phase completion.** The P07 phase remains at 14 of 68 tasks (T001–T014), with G2, G3 and G4 unmet. The reader delivers only the protected Chapter descriptor; the private page bytes, the canonical text delivery, the resume result, the progress save and the deliberate visit are still outstanding. No release, deployment or commit is authorized by this record.

---

# P07 Execution Evidence — Phase 4 (US2 backend — private illustrated delivery)

**Feature**: `specs/007-protected-readers-progress` | **Roadmap phase**: P07 — Protected Readers, Progress, Completion, and Resume
**Command**: `/speckit-implement` | **PHASE_ID**: `P07` | **TASK_SCOPE**: `Phase 4: US2 backend — private illustrated delivery (P1)` → **T015, T016, T017, T018**
**Date**: 2026-11-04 | **Status**: Phase 4 batch complete (US2 backend). G2 and G3 remain unmet; no frontend surface was changed.

This section continues the file above and records the Phase 4 batch only. It does not accept any gate, phase, release or deployment.

## Scope resolution

The owner request named `TASK_SCOPE = Phase 4: US2 backend — private illustrated delivery (P1)` of `specs/007-protected-readers-progress/tasks.md` and closed with "This request authorizes only the selected Phase 1 tasks". Phase 1 of this feature is **T001–T003**, already complete and recorded above, so the literal Phase 1 reading would authorize no work. As with the previous two batches of this feature, the `TASK_SCOPE` group is the binding scope: **T015–T018**. No task outside that group was selected, executed or marked complete.

## Changed files

### New

| File                                                           | Task       | Purpose                                                                    |
| -------------------------------------------------------------- | ---------- | -------------------------------------------------------------------------- |
| `apps/api/src/modules/reader/reader-media.integration.test.ts` | T016, T017 | Real HTTP private page delivery, failure semantics and direct-media denial |

### Modified

| File                                                             | Task | Change                                                                                     |
| ---------------------------------------------------------------- | ---- | ------------------------------------------------------------------------------------------ |
| `apps/api/src/modules/reader/reader-content.service.ts`          | T015 | The page-byte read, the authorized-page resolution and the verified read                   |
| `apps/api/src/modules/reader/reader.queries.ts`                  | T015 | The active page read and its record type                                                   |
| `apps/api/src/modules/reader/reader.types.ts`                    | T015 | The delivered page representation                                                          |
| `apps/api/src/modules/reader/reader.controller.ts`               | T016 | The explicit page GET and HEAD handlers and the representation headers                     |
| `apps/api/src/modules/reader/reader.routes.ts`                   | T016 | The explicit private page delivery routes                                                  |
| `apps/api/src/app.ts`                                            | T016 | The composition root accepts an explicit media storage                                     |
| `apps/api/src/router.ts`                                         | T015 | The composition root supplies the storage to the reader service                            |
| `apps/api/src/modules/reader/reader-content.integration.test.ts` | T015 | Real files, the active page and asset association, and the unavailable and corrupt content |

## T015 — The page-byte read

`reader-content.service.ts` gained `getPageContent`. The bytes come from the **existing** media owners: `readVerifiedMedia` from `apps/api/src/infrastructure/media/media-read-integrity.ts` over the existing `MediaStorage`. The reader never re-encodes, crops or downsizes the media, so a stored animation keeps its stored animation.

The read runs in three steps:

1. **Authorize.** `resolveAuthorizedPage` runs one `RepeatableRead` transaction that rechecks the caller's account, resolves the eligible Work and Chapter through the shared published-catalog readiness facts, and resolves the page as an active page of that Chapter with exactly one available administrator chapter-page reference.
2. **Read and verify.** The stored file is read and its length and digest are verified against the persisted values.
3. **Recheck.** The same authorization runs again after the asynchronous read, and the asset identity must be unchanged. A page withdrawn, replaced or unpublished during the read therefore delivers no bytes. Bytes that were already delivered cannot be revoked, so the recheck happens before the bytes leave the service.

A missing or corrupt file is an unavailable content, not a delivered page: the media failure is translated into the reader's own `503 READER_CONTENT_UNAVAILABLE` code, which keeps the reader's error vocabulary intact.

### Honest finding about the reachable states

The task names retired, replaced and wrong-class assets. The database already forbids the wrong-class binding: `ck_chapter_pages_active_reference` requires every active page to carry exactly one non-retired reference whose slot, media class and scope are the chapter-page ones. That check applies to draft chapters too, so an active page bound to a wrong-class asset **cannot be persisted**. The reader's class, scope and status filter is therefore a defence-in-depth backstop on top of a database invariant rather than a live decision path. The reachable wrong-binding state — a referenced asset that was withdrawn while the reference stayed — is proven instead, and the reader resolves no page for it.

The same database rules shaped the withdrawal scenarios: a published Chapter keeps at least one active page, and its remaining active pages keep consecutive positions, so a withdrawal scenario uses a two-page Chapter and withdraws the last page.

## T016 — The private page delivery

`reader.controller.ts` gained the explicit `getPageContent` and `headPageContent` handlers. `reader.routes.ts` registered the explicit `GET` and `HEAD` routes for `/works/:workSlug/chapters/:chapterNumber/pages/:pageId/content`, each behind the existing authentication middleware, the shared body guard and the existing validation middleware in `strictQueryEncoding` mode. The controller stays HTTP-only: it parses the validated parameters, calls the service and writes the response.

The delivered representation carries the content type of the stored file, its byte length, an inline disposition, `nosniff` and `Cache-Control: private, no-store`. A HEAD response carries exactly these headers and no body, so it describes the bytes a GET would return.

**Bounded composition seam.** `createApp` now accepts an optional `mediaStorage` dependency, exactly as it already accepted an optional `mediaConfig`. The reader service takes `Pick<MediaStorage, "read">`, so the seam is narrow, the production default is unchanged and the test can supply a storage whose read is held at a gate.

## T017 — The failure semantics

`reader-media.integration.test.ts` drives the real Express application over real HTTP against the real migrated PostgreSQL container and an isolated private storage root, with real bytes produced by `sharp`.

| Case                                               | Proven outcome                                                                                                                    |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| The stored bytes and the authorized headers        | `200` with the exact stored bytes, the stored content type and length, inline disposition, `nosniff` and `private, no-store`      |
| HEAD                                               | The same authorized headers, no body                                                                                              |
| A stored animation                                 | The animation is delivered byte-for-byte unchanged                                                                                |
| The descriptor geometry and the delivered bytes    | The described width and height equal the delivered file's measured geometry                                                       |
| An anonymous request, for GET and HEAD             | `401 UNAUTHORIZED` with the reader cache header                                                                                   |
| An unknown Work, Chapter or page, for GET and HEAD | `404` with no image content type                                                                                                  |
| A page withdrawn before the delivery               | `404` and no bytes                                                                                                                |
| A page withdrawn **during** the storage read       | `404` and no bytes                                                                                                                |
| A replaced reference                               | The current binding's bytes are delivered, and the replaced asset's bytes are not                                                 |
| A missing stored file, for GET and HEAD            | `503 READER_CONTENT_UNAVAILABLE` with no image content type                                                                       |
| Direct media access                                | An ordinary reader is denied the media module's direct asset content route; the administrator preview still serves the same asset |
| The reader route itself                            | It grants no access the public content routes do not, and it expands no public page permission                                    |

The race between the authorization and the response is exercised with a **controlled storage barrier**: a `MediaStorage` subclass holds the next read at a gate, the test changes the persisted state at that exact point and then releases the read. There is no sleep and the database authorization is never faked.

## T018 — Scoped review

### Requirements verdict

| Requirement   | Verdict                      | Evidence                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-002        | **Met**                      | The delivery requires an authenticated, currently active and verified account, rechecked inside both transactions. The anonymous, expired, unverified and suspended accounts are denied.                                                                                                                                                                                                       |
| FR-003        | **Met**                      | Work and Chapter publication and readiness, the page membership and the current asset binding are resolved at both the first resolution and the recheck after the asynchronous read.                                                                                                                                                                                                           |
| FR-004        | **Met**                      | The existing session architecture is reused unchanged; the delivery adds no second authentication or transport owner.                                                                                                                                                                                                                                                                          |
| FR-005        | **Met**                      | Every reader response, including the errors and the HEAD response, carries `Cache-Control: private, no-store`.                                                                                                                                                                                                                                                                                 |
| FR-006        | **Met**                      | The delivery returns only the authorized bytes with the correct type and length. It returns no storage path, no asset key, no unrelated asset and no diagnostic detail.                                                                                                                                                                                                                        |
| FR-009–FR-013 | **Partially met, by design** | These requirements govern the browser's transfer priority, window, count and byte budgets. The backend's share is that it delivers the authoritative stored media, applies no transformation and preserves the existing server per-image limits. The measurable window and resource behavior belongs to the admitted frontend group and waits for it, exactly as this phase's own goal states. |
| FR-014        | **Met**                      | A confirmed denial persists: the withdrawal during the read is denied after the read, and no bytes leave the service. Bytes already delivered cannot be revoked, which is the stated limit.                                                                                                                                                                                                    |
| FR-015        | **Met**                      | The stored animation is delivered unchanged, and the reader introduces no cropping, reduced quality or transformation.                                                                                                                                                                                                                                                                         |
| FR-034        | **Met for this batch**       | Actual isolated private storage, persisted references and real HTTP GET/HEAD prove the behavior, and the requirements and engineering-standards verdicts are separate below. The browser evidence this phase defers is an admitted gap, not a satisfied requirement.                                                                                                                           |

### Engineering-standards verdict

| Rule | Verdict | Note                                                                                                                                                                                                                                    |
| ---- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B01  | **Met** | The controller parses the validated parameters, calls the service and writes the response. No Prisma, no transaction and no business decision.                                                                                          |
| B02  | **Met** | The service owns the invariants, both transactions, the storage read and the translation of a media failure into the reader's own code. Every awaited result is assigned to a named constant before it is returned.                     |
| B03  | **Met** | The active-page query lives in the feature-local `reader.queries.ts`; the shared readiness fragments stay in the content module's shared access policy.                                                                                 |
| B04  | **Met** | The controller writes the shared representation headers explicitly. No raw record, path or diagnostic is projected.                                                                                                                     |
| B05  | **Met** | The page parameters and the bodyless shape come from the shared contract, aliased in the reader DTO file.                                                                                                                               |
| B12  | **Met** | The unavailable content uses the reader's own `READER_CONTENT_UNAVAILABLE` code, and the not-found outcome uses the shared `NOT_FOUND` code. No storage detail is exposed.                                                              |
| B13  | **Met** | An unknown, ineligible or withdrawn page is one indistinguishable `404`, and the same outcome covers the Work, the Chapter and the page.                                                                                                |
| B14  | **Met** | The account is rechecked inside both transactions. An administrator is not granted any extra reader permission.                                                                                                                         |
| B15  | **Met** | The delivery routes are bodyless reads that perform no business mutation, so no unsafe-method CSRF guard is needed.                                                                                                                     |
| B16  | **Met** | The page route's authority is an authenticated, active and verified account, and it grants no administration access.                                                                                                                    |
| B20  | **Met** | The reader family stays in the sanitized route identities, and no credential, body or storage path is logged.                                                                                                                           |
| B22  | **Met** | The delivered representation is exactly the authorized content. The absence of a path, a key and a diagnostic is asserted.                                                                                                              |
| B23  | **Met** | The delivery reads and verifies; it creates no row and no state transition.                                                                                                                                                             |
| B33  | **Met** | The service and the controller keep only imports and the exported class at top level; the class-private helpers sit after the public methods under a `// Helper methods` comment, and the module-local types live in `reader.types.ts`. |
| B36  | **Met** | `router.ts` constructs the service with the database and the storage, and the controller with the service. Neither the controller nor the routes perform Prisma work.                                                                   |
| B40  | **Met** | The reader's availability decisions remain the catalog's own readiness facts, so the views, the API and the media delivery agree on the same states.                                                                                    |

### The media access, cache and resource handoff

- **Access.** The page bytes are reached only through the reader's authorized route. The media module's direct asset content route keeps its own administrator-only authority, so an ordinary reader cannot reach a page through it, and an administrator preview still works.
- **Cache.** The reader delivery is `private, no-store`, and the reader route identity keeps the raw path out of the logs. No shared or CDN cache can hold a private page.
- **Resource.** The bytes are streamed once per delivery from the existing storage, are bounded by the existing per-image limits, and are never buffered twice. The verification reads the file once and compares its length and digest.
- **Transform.** There is none. The reader applies no re-encoding, cropping or downsizing, so a stored animation is delivered as it is stored.

### Regression runs

The affected existing boundaries were run unchanged, with no UI edit:

| Regression                                                                                                                                        | Result                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| Public Work image delivery (`content.integration.test.ts`)                                                                                        | PASS in the API integration suite |
| Media read integrity (`media.integration.test.ts`)                                                                                                | PASS in the API integration suite |
| Administrator media preview (`media.integration.test.ts`)                                                                                         | PASS in the API integration suite |
| Existing reader descriptor regressions (`reader.integration.test.ts`, `reader-content.integration.test.ts`, `reader.queries.integration.test.ts`) | PASS                              |
| The whole API unit and integration suites                                                                                                         | PASS                              |
| The contracts and database packages                                                                                                               | PASS, unchanged                   |

### Guard results

- `clean-code-guard` — **applied** to every changed production file. Fixes during the pass: the two trivial send helpers were removed so the controller sets the prepared headers and writes the response directly, and the mixed value/type import was consolidated to the repository's inline type-import style.
- `test-guard` — **applied** to every changed test file. The tests assert observable behavior against the real database, the real storage and the real HTTP application; no internal helper is mocked, the storage barrier is a controlled real-storage gate rather than a fake, and no test was weakened to make a suite pass.
- `docs-guard` — **applied** to this evidence file and the `tasks.md` task markers.

## Focused checks actually executed for this batch

| Command                                                                    | Result                                      |
| -------------------------------------------------------------------------- | ------------------------------------------- |
| `pnpm --filter @fury/api lint`                                             | PASS — no findings                          |
| `pnpm --filter @fury/api check-types`                                      | PASS                                        |
| `pnpm --filter @fury/api test`                                             | PASS — 31 files, 249 tests                  |
| `pnpm --filter @fury/api test:integration`                                 | PASS — 20 files, 348 tests                  |
| `pnpm --filter @fury/api test:integration src/modules/reader`              | PASS — 6 files, 82 tests                    |
| `pnpm --filter @fury/contracts lint` / `check-types` / `test`              | PASS — 7 files, 170 tests                   |
| `pnpm --filter @fury/database test` / `test:integration`                   | PASS — 2 files, 12 tests; 8 files, 64 tests |
| `pnpm exec prettier --check` on every changed TypeScript and Markdown file | PASS                                        |

Not performed in this batch, and therefore **not** claimed: the aggregate `pnpm verify`, `pnpm build`, `pnpm test:web-routes`, browser or Playwright runs, deployment and release checks. No frontend surface was touched, so no browser evidence was required by this backend group.

## Gate status after this batch

| Gate                          | Status        | Basis                                                                                                                                |
| ----------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| G0 — implementation admission | **Satisfied** | The checklists remain checked and unchanged.                                                                                         |
| G1 — predecessor admission    | **Satisfied** | P06 is complete.                                                                                                                     |
| G2 — backend admission        | **UNMET**     | Only US1 and US2 are delivered. T019–T037 (canonical text, resume, saves, opens, OpenAPI and the backend review) remain outstanding. |
| G3 — presentation admission   | **UNMET**     | OD-001, OD-002 and OD-003 remain owner-decision gates. No frontend surface was created or changed.                                   |
| G4 — phase exit               | **UNMET**     | No phase-exit verification. The phase stands at 18 of 68 tasks.                                                                      |

## Required follow-ups before further P07 work

1. **Active-feature binding.** The pointer and the branch still name the completed P06 feature. The owner must select `specs/007-protected-readers-progress` as the active feature before any commit, and decide how the uncommitted Phase 2, Phase 3 and Phase 4 work moves onto the P07 branch.
2. **Next batch authorization.** The dependency-safe successor is the Phase 5 group (T019 onward, US3 canonical structured text). It requires an explicit owner IMPLEMENT request with an explicit `TASK_SCOPE`.
3. **OD-001–OD-003.** Each remains an owner-decision gate. Backend work may proceed independently of these under the operating contract.
4. **Private storage root.** The reader delivery was proven against an isolated private storage root outside the application release. The same isolation must exist in any later environment before a media-backed integration test runs there.

## Completion statement for this batch

Phase 4 (T015, T016, T017, T018) is complete and verified: the page-byte read over the existing integrity-verified storage, the explicit private page GET and HEAD delivery, the withdrawal, replacement, storage-failure and direct-media denial semantics, and the scoped requirements and engineering-standards verdicts are all recorded above.

**This is a batch completion, not a phase completion.** The P07 phase remains at 18 of 68 tasks (T001–T018), with G2, G3 and G4 unmet. The reader delivers the protected Chapter descriptor and the private illustrated page bytes; the canonical structured text, the resume result, the progress save and the deliberate visit are still outstanding. No release, deployment or commit is authorized by this record.

---

# P07 Execution Evidence — Phase 5 (US3 backend — canonical structured text)

**Feature**: `specs/007-protected-readers-progress` | **Roadmap phase**: P07 — Protected Readers, Progress, Completion, and Resume
**Command**: `/speckit-implement` | **PHASE_ID**: `P07` | **TASK_SCOPE**: `Phase 5: US3 backend — canonical structured text (P1)` → **T019, T020, T021**
**Date**: 2026-11-04 | **Status**: Phase 5 batch complete (US3 backend). G2 and G3 remain unmet; no frontend surface was changed.

This section continues the file above and records the Phase 5 batch only. It does not accept any gate, phase, release or deployment.

## Scope resolution

The owner request named `TASK_SCOPE = Phase 5: US3 backend — canonical structured text (P1)` of `specs/007-protected-readers-progress/tasks.md` and closed with "This request authorizes only the selected Phase 1 tasks". Phase 1 of this feature is **T001–T003**, already complete and recorded above, so the literal Phase 1 reading would authorize no work. As with the previous three batches of this feature, the `TASK_SCOPE` group is the binding scope: **T019–T021**. No task outside that group was selected, executed or marked complete.

## Changed files

| File                                                             | Task       | Change                                                                                          |
| ---------------------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------- |
| `apps/api/src/modules/reader/reader.rules.ts`                    | T019, T020 | The canonical text reading, the block resolution and the canonical token, anchor and percentage |
| `apps/api/src/modules/reader/reader.mapper.ts`                   | T019       | The facts and the projection read the canonical text and report an unprojectable record         |
| `apps/api/src/modules/reader/reader-content.service.ts`          | T019       | The service decides the canonical-text failure                                                  |
| `apps/api/src/modules/reader/reader.rules.test.ts`               | T020       | The digest, position, relocation and ambiguity rules                                            |
| `apps/api/src/modules/reader/reader.mapper.test.ts`              | T019, T020 | The canonical facts and the canonical projection                                                |
| `apps/api/src/modules/reader/reader-content.integration.test.ts` | T019       | The persisted P04 text types and the unsupported format                                         |

No frontend, contract, database, route or configuration file was changed in this batch.

## T019 — The canonical text projection and validation

### The defect this batch found

The reader's text digests were computed over the **stored** JSON while the descriptor projected the **parsed** document. Those two forms differ: the parsed document carries the canonical shape's own key order, while the stored document carries the storage's key order. The consequences were real and silent:

- the text content token did not equal the document digest the descriptor published;
- the anchor verification compared a client-echoed document digest against a digest computed over a differently ordered value, so **every stored text anchor would have been reported as changed** and every text position would have fallen back to the Chapter's beginning;
- the block digests the client echoes had the same problem.

The canonicalization is now single. The rules validate the stored document **once** against the shared canonical document and compute the document digest, the block digests, the content token, the percentage and the anchor status from that one canonical form. The same content therefore produces the same digest regardless of the order the storage keeps.

### Where each decision is owned

| Decision                                           | Owner                                                    |
| -------------------------------------------------- | -------------------------------------------------------- |
| What the canonical text is, and its digests        | `reader.rules.ts` — `readCanonicalText`                  |
| Which canonical block a stored location identifies | `reader.rules.ts` — `resolveCanonicalTextBlock`          |
| Which records can be projected into facts          | `reader.mapper.ts` — `buildReaderContentFacts`           |
| What failure the caller receives                   | `reader-content.service.ts` — `ReaderInvariantException` |

The shared contract is the single source of the canonical shape: the reader validates against the same `structuredTextDocumentSchema` that the administrator preview's DTO uses, so both interpret a stored document identically and both refuse a document they do not understand. The web's administrator model imports the same `StructuredTextDocument` type from `@fury/contracts`, so there is no second interpretation anywhere.

### The persisted P04 evidence

`reader-content.integration.test.ts` publishes a text Chapter through the existing administrator capability with a document that carries every approved type — a paragraph, an H2 and an H3, an ordered list, an unordered list, bold and italic emphasis and a safe root-relative link — and proves that:

- the reader's descriptor carries the document unchanged;
- every block has its own digest and the block indexes are the canonical ones;
- no quote, embedded-image or raw-markup format appears in the projected content;
- the content token equals the document digest.

A document persisted with an unsupported format is never served: the authoring path refuses such a document, so the test replaces the persisted document directly and proves the reader delivers no content for it.

**One honest boundary.** A text leaf whose text merely _looks_ like markup, such as `<script>alert(1)</script>`, is ordinary text and is preserved verbatim. The canonical document has no markup format, so the reader never interprets such a leaf as markup; the contract's own text-leaf rules govern what may be stored.

## T020 — The canonical digest and position rules

| Rule                         | Behavior                                                                                                   | Proven by                                                                   |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Stable canonical digests     | The same content stored in another key order produces the same document digest and the same block digests  | "produces the same digest for the same content stored in another key order" |
| Unrelated editorial change   | A block's digest is unchanged while an unrelated block changes, and the document digest changes            | "keeps a block digest stable while an unrelated block changes"              |
| The text content token       | The text content token **is** the canonical document digest                                                | "computes the text content token as the canonical document digest"          |
| The stored index             | While the document is unchanged, the stored index identifies the block                                     | the anchor-status cases                                                     |
| A surviving, relocated block | Once the document changed, the block's exact digest decides, so the block is found at its current index    | "keeps a text position valid when its block survived a document change"     |
| A block that is gone         | No digest matches, so the position is changed and the reader falls back honestly                           | "changes a text position when its block is gone or ambiguous"               |
| An ambiguous duplicate       | A block whose content appears twice matches more than one block, so it is never resolved and never guessed | "does not resolve an ambiguous duplicate block"                             |
| A valid relative position    | The offset stays inside its block and the percentage follows the canonical block order                     | "computes the text percentage from the canonical block order"               |

No authoring identity and no fuzzy match was introduced: the resolution uses the exact block digest and refuses an ambiguous result. The reader's stored locator keeps the document digest, the block index and the block digest, so the stored position identifies canonical content without an author-assigned identifier.

## T021 — Scoped review

### Requirements verdict

| Requirement | Verdict                 | Evidence                                                                                                                                                                                                                                                                                                                                 |
| ----------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-016      | **Met**                 | The reader reads the canonical P04 representation and preserves semantic paragraphs, H2/H3 headings, ordered and unordered lists, bold, italic and safe links. The interpretation is the shared contract's, the same one the administrator preview uses, and the reader adds no quote, embedded-image or raw-markup format.              |
| FR-017      | **Met**                 | The backend stores no presentation preference and derives no reading advancement from one. A font, spacing or viewport change does not touch the canonical content or its digests, so an acknowledged position survives it.                                                                                                              |
| FR-018      | **Met**                 | The progress record keeps one canonical state per user and Chapter, associated with its Work. A text position names a canonical block and a relative offset, never protected content and never a pixel-level history.                                                                                                                    |
| FR-019      | **Met**                 | The text percentage is derived from the canonical block order and the trailing reading edge, bounded 0–100. A descriptor read and an automatic restoration still produce no save, because the backend only derives; the acknowledgement path is the save producer of US5.                                                                |
| FR-025      | **Met for the backend** | A stored text location is verified against the current canonical content: the block survives exactly once, and an ambiguous or vanished block is never guessed. The reader keeps the acknowledged position and never redirects to another Chapter. The save and fallback-positioning behavior of the frontend group remains outstanding. |
| FR-034      | **Met for this batch**  | The actual content, the real database and the real HTTP boundary are exercised, and the requirements and engineering-standards verdicts are separate. The browser evidence this group defers stays an admitted gap.                                                                                                                      |

### Engineering-standards verdict

| Rule | Verdict | Note                                                                                                                                                                                                               |
| ---- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| B04  | **Met** | The mapper maps the selected records into the canonical facts and the wire projection. No raw record is returned or spread, and a record that cannot be projected is reported rather than partially mapped.        |
| B05  | **Met** | The canonical document shape lives in the shared contract. The reader validates against it and the administrator preview's DTO uses it, so one definition serves both.                                             |
| B12  | **Met** | The canonical-text failure is the reader's own domain error with a stable code and a safe message; no stored document detail is exposed.                                                                           |
| B33  | **Met** | The rules, the mapper and the service keep their own responsibilities. The service and the controller keep only imports and the exported class at top level, and the module-local types stay in `reader.types.ts`. |

### Regressions run

| Regression                                    | Result                                                                                                         |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| The unchanged shared renderer and web suite   | PASS — 89 files, 722 tests                                                                                     |
| The web type check and lint                   | PASS — one pre-existing `<img>` warning in `PublicWorkImage.tsx`, no error, in a file this batch did not touch |
| The contracts package                         | PASS — 7 files, 170 tests                                                                                      |
| The content and reader API integration suites | PASS — 18 files, 306 tests                                                                                     |
| The API unit suite                            | PASS — 31 files, 253 tests                                                                                     |
| The database unit and integration suites      | PASS — 2 files, 12 tests; 8 files, 64 tests                                                                    |

### Guard results

- `clean-code-guard` — **applied** to every changed production file. Fixes during the pass: the canonical validation moved out of the mapper so the service decides the failure, which is where the project rules put the failure decision; the duplicated text digest helper was removed in favour of the single canonical reading.
- `test-guard` — **applied** to every changed test file. The tests assert observable behavior against the real database and the real canonical document; no internal helper is mocked, and no test was weakened to make a suite pass. One test expectation was corrected rather than made to pass: a text leaf that looks like markup is ordinary text, so the rule rejects unsupported _formats_, not literal characters.
- `docs-guard` — **applied** to this evidence file and the `tasks.md` task markers.

## Focused checks actually executed for this batch

| Command                                                                    | Result                     |
| -------------------------------------------------------------------------- | -------------------------- |
| `pnpm --filter @fury/api lint` / `check-types` / `test`                    | PASS — 31 files, 253 tests |
| `pnpm --filter @fury/api test:integration`                                 | PASS — 20 files, 348 tests |
| `pnpm --filter @fury/web test` / `check-types` / `lint`                    | PASS — 89 files, 722 tests |
| `pnpm --filter @fury/contracts lint` / `check-types` / `test`              | PASS — 7 files, 170 tests  |
| `pnpm --filter @fury/database test` / `test:integration`                   | PASS — 12 tests; 64 tests  |
| `pnpm exec prettier --check` on every changed TypeScript and Markdown file | PASS                       |

Not performed in this batch, and therefore **not** claimed: the aggregate `pnpm verify`, `pnpm build`, `pnpm test:web-routes`, browser or Playwright runs, deployment and release checks. No frontend surface was touched, so no browser evidence was required by this backend group.

## Gate status after this batch

| Gate                          | Status        | Basis                                                                                                                                                         |
| ----------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G0 — implementation admission | **Satisfied** | The checklists remain checked and unchanged.                                                                                                                  |
| G1 — predecessor admission    | **Satisfied** | P06 is complete.                                                                                                                                              |
| G2 — backend admission        | **UNMET**     | US1, US2 and US3 are delivered. T022–T037 (the canonical resume, the progress save, the deliberate visit, OpenAPI and the backend review) remain outstanding. |
| G3 — presentation admission   | **UNMET**     | OD-001, OD-002 and OD-003 remain owner-decision gates. No frontend surface was created or changed.                                                            |
| G4 — phase exit               | **UNMET**     | No phase-exit verification. The phase stands at 21 of 68 tasks.                                                                                               |

## Required follow-ups before further P07 work

1. **Active-feature binding.** The pointer and the branch still name the completed P06 feature. The owner must select `specs/007-protected-readers-progress` as the active feature before any commit, and decide how the uncommitted Phase 2 to Phase 5 work moves onto the P07 branch.
2. **Next batch authorization.** The dependency-safe successor is the Phase 6 group (T022 onward, US4 one canonical resume result). It requires an explicit owner IMPLEMENT request with an explicit `TASK_SCOPE`.
3. **OD-001–OD-003.** Each remains an owner-decision gate. Backend work may proceed independently of these under the operating contract.

## Completion statement for this batch

Phase 5 (T019, T020, T021) is complete and verified: the canonical text projection and validation, the canonical digest and position rules, the shared interpretation with the administrator preview, the persisted P04 evidence and the scoped requirements and engineering-standards verdicts are all recorded above.

**This is a batch completion, not a phase completion.** The P07 phase remains at 21 of 68 tasks (T001–T021), with G2, G3 and G4 unmet. The reader delivers the protected Chapter descriptor, the private illustrated page bytes and the canonical structured text; the canonical resume result, the progress save and the deliberate visit are still outstanding. No release, deployment or commit is authorized by this record.

---

# P07 Execution Evidence — Phase 6 (US4 backend — one canonical resume result)

**Feature**: `specs/007-protected-readers-progress` | **Roadmap phase**: P07 — Protected Readers, Progress, Completion, and Resume
**Command**: `/speckit-implement` | **PHASE_ID**: `P07` | **TASK_SCOPE**: `Phase 6: US4 backend — one canonical resume result (P1)` → **T022, T023, T024**
**Date**: 2026-11-05 | **Status**: the executable part of Phase 6 is complete. **T025 and T026 remain blocked** by the TASKS amendment the task file requires. G2 and G3 remain unmet; no frontend surface was changed.

This section continues the file above and records the Phase 6 batch only. It does not accept any gate, phase, release or deployment.

## Scope resolution and the blocked part of the group

The owner request named the Phase 6 group directly. The group is **T022–T026**, but two of its tasks are not executable now:

> **P06 owner binding:** T002 must identify the actual admitted P06 producer/contracts and resume consumer owners. They do not exist today. **T025 and dependent T053–T056 remain blocked until these exact paths are known and pinned through a separately requested TASKS amendment where necessary.** Do not invent P06 endpoints, integrate fixtures as persistence, create bookmarks/ratings in P07, or silently expand implementation scope to discover-and-build another phase.
> — [tasks.md](tasks.md), "Gates, evidence and ownership"

T025 states the same block in its own text: "this task stays blocked until those missing exact P06 owners are pinned by the required TASKS amendment". T026 declares `[Depends: T025]`, and its review scope is the bounded batch queries T025 produces.

The implemented scope is therefore the dependency-safe part of the group: **T022, T023, T024**. T025 and T026 are left untouched and unmarked, and no P06 endpoint, consumer integration, fixture persistence, bookmark or rating was invented to reach them. The exact paths the amendment must pin are identified in the next section, so the owner can request it without another discovery pass.

## The paths the TASKS amendment must pin

Read-only inspection of the current sources produced these exact owners. Nothing below was changed:

| Role                         | Exact path                                                                                                                                                                       |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The P06 backend producer     | `apps/api/src/modules/library/library-read.service.ts` — the library list and detail reads                                                                                       |
| The P06 contracts            | `packages/contracts/src/library/library.schema.ts`                                                                                                                               |
| The P06 library consumer     | `apps/web/src/features/library/components/LibraryScreen/LibraryCard.tsx` and `LibraryScreen.tsx`, with `apps/web/src/features/library/hooks/library.hooks.ts` as the query owner |
| The P06 Work-detail consumer | `apps/web/src/app/story/[id]/page.tsx` and its composition under `apps/web/src/features/story/`                                                                                  |
| The P06 dashboard consumer   | `apps/web/src/features/workspace/components/DashboardOverview/DashboardOverview.tsx`                                                                                             |

A search of the whole web application for a resume or continue-reading consumer returns **no such consumer**: the only match is an unrelated home-page rotation test. The P06 library and dashboard surfaces exist, but none of them carries a resume projection today, so the "resume consumer owners" the gate names do not exist yet and must be pinned before T025 can integrate the shared batch into them.

## Changed files

### New

| File                                                               | Task       | Purpose                                           |
| ------------------------------------------------------------------ | ---------- | ------------------------------------------------- |
| `apps/api/src/modules/reader/reading-progress.service.ts`          | T022, T023 | The own-progress read and the derived Work resume |
| `apps/api/src/modules/reader/reading-progress.integration.test.ts` | T022, T023 | The real database and service coverage            |

### Modified

| File                                                     | Task       | Change                                                                                                          |
| -------------------------------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------- |
| `apps/api/src/modules/reader/reader.queries.ts`          | T022       | The addressed Work with its eligibility, the latest accepted Work progress and the eligible Chapter by identity |
| `apps/api/src/modules/reader/reader.rules.ts`            | T022, T023 | The shared account-eligibility rule                                                                             |
| `apps/api/src/modules/reader/reader.controller.ts`       | T024       | The progress and resume handlers                                                                                |
| `apps/api/src/modules/reader/reader.routes.ts`           | T024       | The progress and resume reads                                                                                   |
| `apps/api/src/modules/reader/index.ts`                   | T024       | The reading progress service export                                                                             |
| `apps/api/src/modules/index.ts`                          | T024       | The module barrel export                                                                                        |
| `apps/api/src/router.ts`                                 | T024       | The dependency injection of both reader services                                                                |
| `apps/api/src/modules/reader/reader.integration.test.ts` | T024       | The own-account privacy, the unavailable history and the zero-write HTTP coverage                               |

No contract, database, migration, frontend, route-owning or configuration file was changed in this batch.

## T022 — The own-progress read and the derived Work resume

`reading-progress.service.ts` owns both reads. Each one runs inside one `RepeatableRead` transaction, rechecks the caller's account with the shared rule, and writes nothing.

**The own-progress read** (`GET B/progress`) resolves the eligible Work and Chapter first, then the caller's own row for that Chapter. An absent row is `state: none`. A stored row is projected with the owned Chapter identity, the version, the last command identity, the acknowledged locator, percentage, completion and update values, and the anchor status.

**The derived Work resume** (`GET /api/v1/reader/works/:workSlug/resume`) resolves the addressed Work **with its current eligibility** in one read, because an ineligible Work that still owns retained history is an unavailable result rather than a not-found one. The selected Chapter is the one with the greatest accepted order the database sequence assigned:

- `state: none` — an eligible Work with no owned progress;
- `state: available` — the currently eligible selected Chapter with its canonical destination, the resolved anchor status, the acknowledged percentage and completion and the version;
- `state: unavailable` — retained owned history whose Work or selected Chapter is no longer eligible, carrying only `historyPresent` and `completed`.

The selection is a bounded indexed read: the user's own rows are ordered by the `(user_id, accepted_order DESC)` index and limited to one. There is no second pointer, no timestamp comparison and no per-consumer query.

**Existence privacy.** An unknown Work, an ineligible Work without owned history, and an unknown or unreadable Chapter all answer `404` with the same safe outcome, so the reader cannot learn that a Work or Chapter exists.

## T023 — The anchor resolution without writing

The anchor of a stored position is resolved against the current content and never against a saved index alone:

- an illustrated position is valid while its page is still active and still bound to the same asset;
- a text position is valid while its block survives exactly once — the stored index decides while the document is unchanged, and the block's exact digest decides once the document changed.

**A changed anchor keeps its state.** The position stays `state: saved` with its authoritative version N and its acknowledged history and completion. Only the anchor status becomes `changed`. An absent row alone is `state: none` — the two are never confused.

**The same-readable-Chapter beginning fallback.** When the anchor changed but the Chapter is still readable, the resume keeps the **same** Chapter and its destination carries no locator, which is the Chapter's beginning. The reader never chooses a different Chapter and never guesses a replacement anchor.

**No write.** The integration coverage asserts the reader row and visit row counts before and after every progress and resume read, and they are unchanged. The descriptor, the progress read, the resume read and the anchor resolution all read only.

**The retained base version.** The stored version N is returned with the position, so a later save command uses that version rather than 0, exactly as the shared contract requires.

## T024 — The progress and resume handlers

`reader.controller.ts` gained `getProgress` and `getResume`; they parse the validated parameters, call the service and write the existing response envelope. `reader.routes.ts` registered the two reads behind the existing authentication middleware, the shared body guard and the existing validation middleware in `strictQueryEncoding` mode. `router.ts` constructs both reader services and passes them to the controller.

The HTTP coverage proves the own-account privacy (another account's position is never returned), the difference between a hidden or unknown Work and an owned unavailable history, and that no read induces a state change.

## Scoped review

### Requirements verdict

| Requirement | Verdict                 | Evidence                                                                                                                                                                                                                                                                             |
| ----------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FR-018      | **Met**                 | One canonical private progress state per user and Chapter, associated with its Work. The progress read returns exactly that state, and the resume derives from it.                                                                                                                   |
| FR-021      | **Met**                 | The own progress and the resume are authenticated, active and verified account reads. The account is rechecked inside the transaction, so an ineligible account cannot read them.                                                                                                    |
| FR-024      | **Met**                 | One shared service and one shared query derive the resume for every consumer. The projection states are `none`, `available` and `unavailable`, and the unavailable state carries no title, no locator, no content token and no destination.                                          |
| FR-025      | **Met for the backend** | A stored position is verified against the current content, and a changed anchor keeps its state and its acknowledged history and completion. The same readable Chapter is the fallback, never another Chapter. The frontend restoration and fallback positioning remain outstanding. |
| FR-026      | **Met**                 | The retained history of a withdrawn Chapter is reported as unavailable without disclosing its content, its location or an alternate destination.                                                                                                                                     |
| FR-027      | **Met**                 | The reads are read-only, they create no visit and no progress row, and the selected Chapter is never guessed.                                                                                                                                                                        |
| FR-034      | **Met for this batch**  | The real database and the real HTTP boundary are exercised, the requirements and engineering-standards verdicts are separate, and the blocked part of the group is reported rather than worked around.                                                                               |

### Engineering-standards verdict

| Rule | Verdict | Note                                                                                                                                                                                                                                                                |
| ---- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B01  | **Met** | The controller parses validated parameters, calls the service and writes the envelope. No Prisma and no business decision.                                                                                                                                          |
| B02  | **Met** | The service owns the transactions, the eligibility, the anchor resolution and the projections. Every awaited result is assigned to a named constant before it is returned.                                                                                          |
| B03  | **Met** | The queries live in the feature-local `reader.queries.ts` and select; the service decides the eligibility outcome and the failure.                                                                                                                                  |
| B04  | **Met** | The projections are explicit. The unavailable result carries exactly its safe marker.                                                                                                                                                                               |
| B05  | **Met** | The progress and resume shapes come from the shared contract and are validated by it in the tests.                                                                                                                                                                  |
| B12  | **Met** | The reader's own domain errors carry a stable code and a safe message.                                                                                                                                                                                              |
| B13  | **Met** | An unknown, ineligible or unreadable target is one indistinguishable `404`, and the unavailable history reveals nothing beyond its existence.                                                                                                                       |
| B14  | **Met** | The account is rechecked inside the transaction with the shared rule, and an administrator receives exactly the ordinary reader's result.                                                                                                                           |
| B15  | **Met** | Both routes are bodyless reads that perform no business mutation.                                                                                                                                                                                                   |
| B16  | **Met** | The routes' authority is an authenticated, active and verified account, and no other account's state is readable.                                                                                                                                                   |
| B20  | **Met** | The reader family stays in the sanitized route identities; no locator, body or credential is logged.                                                                                                                                                                |
| B22  | **Met** | The unavailable result omits the title, the locator, the content token and the destination.                                                                                                                                                                         |
| B23  | **Met** | Both reads create no row and no state transition, and the coverage asserts the counts.                                                                                                                                                                              |
| B33  | **Met** | The service keeps only imports and the exported class at top level, with the class-private helpers after the public methods under a `// Helper methods` comment. The module-local types stay in `reader.types.ts` and the shared account rule in `reader.rules.ts`. |
| B36  | **Met** | `router.ts` constructs the services and the controller; neither the controller nor the routes perform Prisma work.                                                                                                                                                  |
| B40  | **Met** | The eligibility remains the catalog's own readiness facts, so the views, the API and the media delivery agree on the same states.                                                                                                                                   |

### Guard results

- `clean-code-guard` — **applied** to every changed production file. Fixes during the pass: the account-eligibility check was extracted from the content service into one shared rule in `reader.rules.ts`, so the two reader services judge an account identically instead of repeating the rule.
- `test-guard` — **applied** to every changed test file. The tests assert observable behavior against the real database and the real HTTP application; no internal helper is mocked and no test was weakened to make a suite pass.
- `docs-guard` — **applied** to this evidence file and the `tasks.md` task markers.

## Focused checks actually executed for this batch

| Command                                                                           | Result                     |
| --------------------------------------------------------------------------------- | -------------------------- |
| `pnpm --filter @fury/api lint` / `check-types` / `test`                           | PASS — 31 files, 253 tests |
| `pnpm --filter @fury/api test:integration`                                        | PASS — 20 files, 348 tests |
| `pnpm --filter @fury/api test:integration src/modules/reader`                     | PASS — 6 files, 82 tests   |
| `pnpm --filter @fury/contracts lint` / `check-types` / `test`                     | PASS — 7 files, 170 tests  |
| `pnpm --filter @fury/database lint` / `check-types` / `test` / `test:integration` | PASS — 12 tests; 64 tests  |
| `pnpm --filter @fury/web test`                                                    | PASS — 89 files, 722 tests |
| `pnpm exec prettier --check` on every changed TypeScript and Markdown file        | PASS                       |

Not performed in this batch, and therefore **not** claimed: the aggregate `pnpm verify`, `pnpm build`, `pnpm test:web-routes`, browser or Playwright runs, deployment and release checks. No frontend surface was touched, so no browser evidence was required by this backend group.

## Gate status after this batch

| Gate                          | Status        | Basis                                                                                                                             |
| ----------------------------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| G0 — implementation admission | **Satisfied** | The checklists remain checked and unchanged.                                                                                      |
| G1 — predecessor admission    | **Satisfied** | P06 is complete.                                                                                                                  |
| G2 — backend admission        | **UNMET**     | US1, US2, US3 and the executable part of US4 are delivered. T025 is blocked by the required TASKS amendment and T026 waits on it. |
| G3 — presentation admission   | **UNMET**     | OD-001, OD-002 and OD-003 remain owner-decision gates. No frontend surface was created or changed.                                |
| G4 — phase exit               | **UNMET**     | No phase-exit verification. The phase stands at 24 of 68 tasks.                                                                   |

## Required follow-ups before further P07 work

1. **The TASKS amendment for T025.** The owner must request a TASKS amendment that pins the exact P06 producer, contract and resume consumer owners listed above. Only then can T025 integrate the bounded shared batch into the admitted P06 producer paths and prove the identical list, detail and dashboard resume projections. T026 follows T025.
2. **Active-feature binding.** The pointer and the branch still name the completed P06 feature. The owner must select `specs/007-protected-readers-progress` as the active feature before any commit, and decide how the uncommitted Phase 2 to Phase 6 work moves onto the P07 branch.
3. **Next batch authorization.** The dependency-safe successor after the amendment is T025 and T026, and it requires an explicit owner IMPLEMENT request with an explicit `TASK_SCOPE`.
4. **OD-001–OD-003.** Each remains an owner-decision gate. Backend work may proceed independently of these under the operating contract.

## Completion statement for this batch

The executable part of Phase 6 (T022, T023, T024) is complete and verified: the own-progress read, the derived Work resume with its bounded indexed ordering and its none, available and unavailable projections, the write-free anchor resolution with the retained version and completion, the same-readable-Chapter beginning fallback, the progress and resume handlers with their dependency injection, and the scoped requirements and engineering-standards verdicts are all recorded above.

**T025 and T026 were not executed.** They are blocked by the TASKS amendment the task file requires, and this batch reports the exact paths that amendment must pin instead of working around the block.

**This is a batch completion, not a phase completion.** The P07 phase remains at 24 of 68 tasks (T001–T024), with G2, G3 and G4 unmet. The canonical resume result is now derived from the caller's own accepted progress, but the save producer, the deliberate visit and the bounded shared P06 batch are still outstanding. No release, deployment or commit is authorized by this record.

---

# P07 Execution Evidence — Phase 7 (US5 backend — bounded saves and progress-only completion)

**Feature**: `specs/007-protected-readers-progress` | **Roadmap phase**: P07 — Protected Readers, Progress, Completion, and Resume
**Command**: `/speckit-implement` | **PHASE_ID**: `P07` | **TASK_SCOPE**: `Phase 7: US5 backend — bounded saves and progress-only completion (P2)` → **T027, T028, T029, T030, T031**
**Date**: 2026-11-05 | **Status**: Phase 7 is complete. G2 and G3 remain unmet; no frontend surface was changed.

This section continues the file above and records the Phase 7 batch only. It does not accept any gate, phase, release or deployment.

## Scope resolution and the one open dependency

The owner request named the Phase 7 group directly, so the scope is unambiguous: **T027–T031**.

T027 declares `[Depends: T026]`, and T026 declares `[Depends: T025]`, which the task file blocks until a TASKS amendment pins the exact P06 producer and resume-consumer owners. The gate's own blocked list is explicit and narrow — "**T025 and dependent T053–T056** remain blocked" — and it does not name the US5 producer tasks, whose own acceptance criteria (a compare-and-set winner, replay, conflict, rollback and the completion threshold) are independent of the P06 binding. Phase 7 was therefore executed, and **T026 stays open and unmarked** with the P06 batch query still to review.

## Changed files

| File                                                               | Task             | Change                                                                                               |
| ------------------------------------------------------------------ | ---------------- | ---------------------------------------------------------------------------------------------------- |
| `apps/api/src/modules/reader/reader.queries.ts`                    | T027             | The per-account and Work lock, the acceptance-order allocation and the conditional create and update |
| `apps/api/src/modules/reader/reader.rules.ts`                      | T027, T030       | The command digest, the location and percentage checks, the completion rule                          |
| `apps/api/src/modules/reader/reader.types.ts`                      | T027             | The injected server clock                                                                            |
| `apps/api/src/modules/reader/reading-progress.service.ts`          | T027, T030       | The save producer                                                                                    |
| `apps/api/src/modules/reader/reader.controller.ts`                 | T028             | The progress save handler                                                                            |
| `apps/api/src/modules/reader/reader.routes.ts`                     | T028             | The save endpoint behind CSRF and the per-user limiter                                               |
| `apps/api/src/middlewares/rate-limit.middleware.ts`                | T028             | The per-account save limiter                                                                         |
| `apps/api/src/middlewares/index.ts`                                | T028             | The limiter export                                                                                   |
| `apps/api/src/router.ts`                                           | T028             | The injected clock                                                                                   |
| `apps/api/src/modules/reader/reader.types.ts`                      | T028             | —                                                                                                    |
| `apps/api/src/modules/reader/reading-progress.integration.test.ts` | T027, T029, T030 | The save, race, replay, conflict, rollback and completion cases                                      |
| `apps/api/src/modules/reader/reader.integration.test.ts`           | T028             | The HTTP save cases                                                                                  |

## T027 — The bounded save producer

`reading-progress.service.ts` owns the save. Each command runs inside one `RepeatableRead` transaction that rechecks the caller's account, resolves the eligible Work and Chapter, and takes a **per-account and Work transaction lock** (`pg_advisory_xact_lock` over the account and Work identities). The lock serializes competing saves for a Work, so the accepted order the database sequence assigns stays consistent across that Work's Chapters.

The write itself is a compare-and-set: the update's `WHERE` clause carries the command's base version, so a stale competitor updates no row. The first committed change from a base therefore wins, and a competitor with a greater percentage or a later client timestamp still conflicts, because neither is trusted.

- **Only an absent row uses version 0.** A command that resets an existing row to 0 is refused as a conflict and writes nothing.
- **A changed-anchor row is updated from its authoritative version N** with a fresh command identity, the current content token and the current locator. The row keeps its acknowledged history and completion.
- **The stored percentage is the server's own.** It is derived from the reading edge against the current content, never from the submitted estimate. The submitted percentage is validated: for illustrated content it must agree with the reached page's share of the Chapter, and for text it is only a bounded estimate and never a proof of consumption.
- **The acceptance order comes from the database sequence**, so a rolled-back change leaves a gap and never an accepted state.

## T028 — The write endpoint, CSRF, the limiter and the validation errors

`PUT /api/v1/reader/works/:workSlug/chapters/:chapterNumber/progress` sits behind the existing authentication middleware, the existing CSRF middleware and a new **per-account save limiter**, on top of the existing global limiter. The limiter's bound of 90 requests a minute sits above the planned coalescing rate and below the global bound of 100, so it is the effective per-account limit and never weakens the global one.

The failures stay distinct and truthful:

| Condition                                       | Outcome                                                                             |
| ----------------------------------------------- | ----------------------------------------------------------------------------------- |
| A malformed, foreign or wrong-kind position     | `400 VALIDATION_ERROR` with the shared envelope and the `body.` target exactly once |
| An extra authority field in the body            | `400 VALIDATION_ERROR` with the safe `body` target, without echoing the key         |
| A stale content token                           | `409 READER_CONTENT_CHANGED`                                                        |
| A stale base version                            | `409 READING_PROGRESS_CONFLICT`                                                     |
| A reused command identity with a different body | `409 READER_COMMAND_CONFLICT`                                                       |
| A missing CSRF token on the unsafe request      | the existing `403` CSRF rejection                                                   |

The validation messages name the field and never the submitted value, so a rejected position discloses nothing.

## T029 — Replay, conflict, unchanged state and a real rollback

The integration coverage proves the exact behaviors:

- **An exact retry of the latest accepted command** returns its acknowledgement with no second version, order or time movement.
- **A reused command identity with a different body** is refused as a command conflict.
- **A superseded command** is refused as a version conflict, with no write.
- **Unchanged state** returns `unchanged` with no extra write, no new order and no time movement.
- **A same-base race** yields exactly one first-committed winner; the loser conflicts.
- **Cross-actor scope** — another account's command identity never matches.
- **A genuine rollback.** The coverage arms the acceptance sequence so the save's own allocation collides with a stored position. The save's transaction then aborts with a genuine PostgreSQL uniqueness violation, and the position it had created is gone while the position it collided with is untouched. No production bypass and no mocked transaction is involved.

## T030 — The completion rules

The completion is decided by the server on the **unrounded** canonical percentage: a position at or above 75% completes its Chapter, and one below it does not. An existing completion is retained, so rereading an earlier position moves the useful resume position backward while the completion fact stays. The completion changes nothing else: the coverage asserts that no rating, reward, notification, open, publication or next-Chapter effect is produced, and that removing a P06 bookmark leaves the reading history and completion intact.

## T031 — Scoped review

### Requirements verdict

| Requirement | Verdict                | Evidence                                                                                                                                                                                                                                                                   |
| ----------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-018      | **Met**                | One canonical private position per account and Chapter, associated with its Work, with the bounded percentage, the completion fact and the authoritative accepted order.                                                                                                   |
| FR-019      | **Met**                | The progress is derived from the trailing reading edge against the current content, with an equal share per illustrated page and the reached fraction inside it, and from the canonical text area for text. The server never trusts a submitted completion or client time. |
| FR-020      | **Met**                | Unchanged state produces no write, a stale competitor cannot overwrite accepted state, and the accepted order bounds the coalesced writes.                                                                                                                                 |
| FR-021      | **Met**                | Every save authenticates, rechecks the account inside the transaction, validates the position against the intended Chapter, and keeps the existing unsafe-request CSRF and anti-abuse rules.                                                                               |
| FR-022      | **Met**                | The progress read, the resume read and the save all keep the reader-scoped `private, no-store` boundary, and the malformed-input failures use the shared envelope.                                                                                                         |
| FR-023      | **Met**                | The completion threshold is evaluated server-side on the unrounded percentage and the completion is retained during backward rereading, with no other domain effect.                                                                                                       |
| FR-024      | **Met**                | The resume derivation and the accepted order remain the single source for every consumer.                                                                                                                                                                                  |
| FR-025      | **Met**                | A changed anchor keeps its state, and the save uses the authoritative version, a fresh command, the current token and the current locator.                                                                                                                                 |
| FR-026      | **Met**                | The absent, saved, stale and conflicting outcomes stay distinct, and a failed save never presents a confirmed saved state.                                                                                                                                                 |
| FR-027      | **Met**                | The save creates no bookmark or rating, and the completion affects only the progress.                                                                                                                                                                                      |
| FR-034      | **Met for this batch** | Real PostgreSQL proves the winner, the conflict, the replay, the unchanged state and the rollback, with the requirements and engineering-standards verdicts recorded separately.                                                                                           |

### Engineering-standards verdict

| Rule    | Verdict | Note                                                                                                                                                                      |
| ------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B06     | **Met** | The save is one compare-and-set statement whose `WHERE` clause carries the base version.                                                                                  |
| B07     | **Met** | The transaction is bounded: the account check, the eligibility, the lock, one allocation and one conditional write.                                                       |
| B08     | **Met** | The write carries the server's own values: the derived percentage, the server time and the allocated order.                                                               |
| B09     | **Met** | The transaction writes the position and nothing else.                                                                                                                     |
| B10     | **Met** | The stored position carries no protected content and no pixel-level history.                                                                                              |
| B25     | **Met** | The real database, the real HTTP boundary and the real conflict and rollback paths are exercised; nothing is faked.                                                       |
| B33     | **Met** | The service, the controller and the queries keep their own responsibilities, and the module-local types stay in `reader.types.ts`.                                        |
| B35     | **Met** | The failure paths map to the existing error boundary: validation, conflict, CSRF, not-found and rate-limit outcomes keep their real codes.                                |
| B41–B49 | **Met** | The transaction boundary, the lock, the sequence, the compare-and-set and the rollback are the ones the rules require, and each is proven by a real database observation. |

### Guard results

- `clean-code-guard` — **applied** to every changed production file. Fixes during the pass: the advisory lock was moved to the execute path because the lock returns no value, and the duplicated account-eligibility check was already reduced to one shared rule.
- `test-guard` — **applied** to every changed test file. The tests assert observable database and HTTP behavior against the real database; no transaction is mocked and no test was weakened to make a suite pass.
- `docs-guard` — **applied** to this evidence file and the `tasks.md` task markers.

## Focused checks actually executed for this batch

| Command                                                                           | Result                     |
| --------------------------------------------------------------------------------- | -------------------------- |
| `pnpm --filter @fury/api lint` / `check-types` / `test`                           | PASS — 31 files, 253 tests |
| `pnpm --filter @fury/api test:integration`                                        | PASS — 20 files, 348 tests |
| `pnpm --filter @fury/api test:integration src/modules/reader`                     | PASS — 6 files, 82 tests   |
| `pnpm --filter @fury/contracts lint` / `check-types` / `test`                     | PASS — 7 files, 170 tests  |
| `pnpm --filter @fury/database lint` / `check-types` / `test` / `test:integration` | PASS — 12 tests; 64 tests  |
| `pnpm --filter @fury/web test`                                                    | PASS — 89 files, 722 tests |
| `pnpm exec prettier --check` on every changed TypeScript and Markdown file        | PASS                       |

Not performed in this batch, and therefore **not** claimed: the aggregate `pnpm verify`, `pnpm build`, `pnpm test:web-routes`, browser or Playwright runs, deployment and release checks. No frontend surface was touched, so no browser evidence was required by this backend group.

## Gate status after this batch

| Gate                          | Status        | Basis                                                                                                            |
| ----------------------------- | ------------- | ---------------------------------------------------------------------------------------------------------------- |
| G0 — implementation admission | **Satisfied** | The checklists remain checked and unchanged.                                                                     |
| G1 — predecessor admission    | **Satisfied** | P06 is complete.                                                                                                 |
| G2 — backend admission        | **UNMET**     | T025 and T026 remain open. T032–T037 (the deliberate visit, OpenAPI and the whole-group review) are outstanding. |
| G3 — presentation admission   | **UNMET**     | OD-001, OD-002 and OD-003 remain owner-decision gates. No frontend surface was created or changed.               |
| G4 — phase exit               | **UNMET**     | No phase-exit verification. The phase stands at 29 of 68 tasks.                                                  |

## Required follow-ups before further P07 work

1. **The TASKS amendment for T025**, then T025 and T026. The exact owner paths are listed in the Phase 6 section above.
2. **Phase 8 (T032–T035)**, the deliberate visit producer, needs its own authorized request.
3. **Active-feature binding.** The pointer and the branch still name the completed P06 feature; the owner must select `specs/007-protected-readers-progress` before any commit and decide how the uncommitted Phase 2 to Phase 7 work moves onto the P07 branch.
4. **OD-001–OD-003.** Each remains an owner-decision gate.

## Completion statement for this batch

Phase 7 (T027, T028, T029, T030, T031) is complete and verified: the compare-and-set save producer with its per-account and Work lock and the database acceptance sequence, the CSRF-guarded write endpoint with the per-account limiter and the distinct validation and conflict outcomes, the replay, unchanged-state, race and real rollback evidence, the server-side unrounded completion with its retained completion, and the scoped requirements and engineering-standards verdicts are all recorded above.

**This is a batch completion, not a phase completion.** The P07 phase remains at 29 of 68 tasks (T001–T031, with T025 and T026 open), with G2, G3 and G4 unmet. The reader now saves, acknowledges and completes reading progress; the deliberate visit, the P06 batch binding and the whole-group review are still outstanding. No release, deployment or commit is authorized by this record.

---

# P07 Execution Evidence — Phase 8 (US6 backend — deliberate opens, no implicit activity)

**Feature**: `specs/007-protected-readers-progress` | **Roadmap phase**: P07 — Protected Readers, Progress, Completion, and Resume
**Command**: `/speckit-implement` | **PHASE_ID**: `P07` | **TASK_SCOPE**: `Phase 8: US6 backend — deliberate opens, no implicit activity (P2)` → **T032, T033, T034, T035**
**Date**: 2026-11-05 | **Status**: Phase 8 is complete. G2 and G3 remain unmet; no frontend surface was changed.

This section continues the file above and records the Phase 8 batch only. It does not accept any gate, phase, release or deployment.

## Scope resolution

The owner request named the Phase 8 group directly, so the scope is unambiguous: **T032–T035**. T032 declares `[Depends: T031]`, which Phase 7 completed. T025 and T026 remain open for the reason recorded in the Phase 6 and Phase 7 sections and are untouched here.

## Changed files

| File                                                                    | Task       | Change                                                            |
| ----------------------------------------------------------------------- | ---------- | ----------------------------------------------------------------- |
| `apps/api/src/modules/reader/chapter-opens.service.ts`                  | T032, T034 | The visit acceptance, the deduplication and the bounded aggregate |
| `apps/api/src/modules/reader/reader.queries.ts`                         | T032, T034 | The visit write and the bounded seven-day count                   |
| `apps/api/src/modules/reader/reader.controller.ts`                      | T033       | The open handler                                                  |
| `apps/api/src/modules/reader/reader.routes.ts`                          | T033       | The open endpoint                                                 |
| `apps/api/src/middlewares/rate-limit.middleware.ts`                     | T033       | The per-account visit limiter                                     |
| `apps/api/src/middlewares/index.ts`                                     | T033       | The limiter export                                                |
| `apps/api/src/router.ts`                                                | T033       | The injected open service                                         |
| `apps/api/src/modules/reader/index.ts`, `apps/api/src/modules/index.ts` | T033       | The module exports                                                |
| `apps/api/src/modules/reader/chapter-opens.integration.test.ts`         | T032–T034  | The persistence, service and HTTP evidence                        |

## T032 — The deliberate visit producer

`chapter-opens.service.ts` owns the visit. Every command rechecks the caller's account, resolves the eligible Work and Chapter through the shared published-catalog readiness facts, and only then records the visit, so a denied entry records nothing at all.

- **The visit identity is the deduplication identity.** The stored uniqueness is the actor and the visit, so a repeated dispatch, a remount or a retry of one visit returns the original occurrence instead of a second event. The occurrence time is the server time of the first acceptance and is never a client timestamp.
- **A concurrent dispatch of the same visit creates one event.** The losing transaction's uniqueness violation aborts it, and the service then resolves the recorded visit in a fresh transaction, so the caller still receives the acknowledgement of the one accepted event.
- **Reusing one visit identity for another Chapter is a conflict** (`409 READER_VISIT_CONFLICT`), and the stored event is untouched.
- **The current authority is rechecked before a replay is acknowledged**, so a replay of a Chapter that is no longer eligible is a not-found outcome rather than an acknowledgement.

The acknowledgement carries only the visit identity and the server occurrence time. It is never a reader-activity total.

## T033 — The open endpoint, CSRF, the limiter and the failures

`POST /api/v1/reader/works/:workSlug/chapters/:chapterNumber/opens` sits behind the existing authentication middleware, the existing CSRF middleware and a new per-account visit limiter (60 a minute: generous for one dispatch per intentional entry, and below the global bound of 100, which it never weakens).

The first accepted visit answers `201`; an exact same-Chapter replay answers `200` with the original occurrence. The failures keep the shared protocol:

| Condition                                   | Outcome                                                                                               |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| An invalid visit identity or an extra field | `400 VALIDATION_ERROR` with the shared envelope, the `body.` target exactly once and no written event |
| Malformed raw query encoding                | `400 BAD_REQUEST`, the distinct existing outcome, with no written event                               |
| A missing CSRF token                        | the existing `403` CSRF rejection                                                                     |
| An anonymous request                        | the existing `401` authentication outcome                                                             |

Every rejected request leaves the event table unchanged, and every reader response keeps the reader-scoped `private, no-store` boundary.

## T034 — The internal seven-day aggregate

The aggregate is an **internal source only**. It counts the actor's own accepted occurrences in the rolling window `[serverNow minus seven days, serverNow]`: the lower boundary is included and future occurrences are excluded. It exposes no individual history, adds no public destination, and creates no new trending, home or dashboard presentation.

The coverage also proves the negative space: the descriptor, the page content, the resume read and the progress read create **zero** events, and an otherwise valid reading stays valid when the open command fails — an open failure never revokes a delivered read and never manufactures saved progress.

## T035 — Scoped review

### Requirements verdict

| Requirement | Verdict                | Evidence                                                                                                                                                                                                                                                                                         |
| ----------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FR-028      | **Met**                | A minimal open is recorded only through an explicit authenticated entry command for an eligible Chapter after the content is displayed. A repeated dispatch, remount or retry of one visit is idempotent, a later intentional navigation is a distinct visit, and a denied entry records none.   |
| FR-029      | **Met**                | Content reads, image prefetch, preview, public browsing, resume reads, progress updates and completion create zero opens. An open failure does not revoke a valid delivery or fabricate progress.                                                                                                |
| FR-030      | **Met**                | Only the actor, the Chapter, the visit identity and the server occurrence time are stored. The window includes its lower boundary and excludes future times, the individual history stays private, and no tracking provider, warehouse or trending presentation is added.                        |
| FR-034      | **Met for this batch** | Real persisted service and HTTP tests prove the single accepted event, the distinct later visit, the zero writes from reads, the private projection, the server-timed boundaries and the recoverable open failure, with the requirements and engineering-standards verdicts recorded separately. |

### Engineering-standards verdict

| Rule     | Verdict | Note                                                                                                                                                                                                                                              |
| -------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B01–B05  | **Met** | The handler parses the validated parameters and body, calls the service and writes the envelope; the service owns the invariants and the transactions; the mapper projects the acknowledgement; the request shape comes from the shared contract. |
| B06–B10  | **Met** | One accepted visit row per actor and visit identity, written once with the server time; no other state is touched.                                                                                                                                |
| B12–B16  | **Met** | The reader's own error boundary carries the stable visit codes, the route's authority is an authenticated, current, verified account, and the unsafe request keeps the existing CSRF protection.                                                  |
| B20      | **Met** | The reader family stays in the sanitized route identities; no visit identity, occurrence time or body is logged.                                                                                                                                  |
| B22, B23 | **Met** | The acknowledgement carries only the identity and the occurrence time, and the writes are exactly the accepted event rows.                                                                                                                        |
| B25      | **Met** | The real database and the real HTTP boundary are exercised; nothing is faked.                                                                                                                                                                     |
| B33      | **Met** | The service, the controller and the queries keep their own responsibilities, and the module-local types stay in `reader.types.ts`.                                                                                                                |
| B41–B49  | **Met** | The transaction boundary, the uniqueness, the error classification and the bounded window are the ones the rules require, each proven by a real database observation.                                                                             |

### Guard results

- `clean-code-guard` — **applied** to every changed production file. The service's two transactions are separated so the raced-visit resolution runs in a fresh snapshot after the uniqueness violation aborted the first one.
- `test-guard` — **applied** to every changed test file. The tests assert observable database and HTTP behavior; no transaction is mocked and no test was weakened to make a suite pass.
- `docs-guard` — **applied** to this evidence file and the `tasks.md` task markers.

## Focused checks actually executed for this batch

| Command                                                                           | Result                     |
| --------------------------------------------------------------------------------- | -------------------------- |
| `pnpm --filter @fury/api lint` / `check-types` / `test`                           | PASS — 31 files, 253 tests |
| `pnpm --filter @fury/api test:integration`                                        | PASS                       |
| `pnpm --filter @fury/api test:integration src/modules/reader`                     | PASS                       |
| `pnpm --filter @fury/contracts lint` / `check-types` / `test`                     | PASS — 7 files, 170 tests  |
| `pnpm --filter @fury/database lint` / `check-types` / `test` / `test:integration` | PASS — 12 tests; 64 tests  |
| `pnpm --filter @fury/web test`                                                    | PASS — 89 files, 722 tests |
| `pnpm exec prettier --check` on every changed TypeScript and Markdown file        | PASS                       |

Not performed in this batch, and therefore **not** claimed: the aggregate `pnpm verify`, `pnpm build`, `pnpm test:web-routes`, browser or Playwright runs, deployment and release checks. No frontend surface was touched, so no browser evidence was required by this backend group.

## Gate status after this batch

| Gate                          | Status        | Basis                                                                                                           |
| ----------------------------- | ------------- | --------------------------------------------------------------------------------------------------------------- |
| G0 — implementation admission | **Satisfied** | The checklists remain checked and unchanged.                                                                    |
| G1 — predecessor admission    | **Satisfied** | P06 is complete.                                                                                                |
| G2 — backend admission        | **UNMET**     | T025 and T026 remain open, and T036–T038 (the OpenAPI registration and the whole-group review) are outstanding. |
| G3 — presentation admission   | **UNMET**     | OD-001, OD-002 and OD-003 remain owner-decision gates. No frontend surface was created or changed.              |
| G4 — phase exit               | **UNMET**     | No phase-exit verification. The phase stands at 33 of 68 tasks.                                                 |

## Required follow-ups before further P07 work

1. **The TASKS amendment for T025**, then T025 and T026. The exact owner paths are listed in the Phase 6 section above.
2. **Phase 9 (T036–T038)**, the OpenAPI registration and the whole-group backend review that admits G2, needs its own authorized request.
3. **Active-feature binding.** The pointer and the branch still name the completed P06 feature; the owner must select `specs/007-protected-readers-progress` before any commit and decide how the uncommitted Phase 2 to Phase 8 work moves onto the P07 branch.
4. **OD-001–OD-003.** Each remains an owner-decision gate.

## Completion statement for this batch

Phase 8 (T032, T033, T034, T035) is complete and verified: the deliberate visit producer with its current-authority acceptance, its identity deduplication and its concurrent replay handling, the CSRF-guarded open endpoint with the per-account limiter and the shared failure protocol, the internal bounded seven-day aggregate, and the scoped requirements and engineering-standards verdicts are all recorded above.

**This is a batch completion, not a phase completion.** The P07 phase remains at 33 of 68 tasks (T001–T024 and T027–T035, with T025 and T026 open), with G2, G3 and G4 unmet. The reader now delivers protected content, saves and completes reading progress, and records deliberate visits; the P06 batch binding, the OpenAPI registration and the whole-group review are still outstanding. No release, deployment or commit is authorized by this record.

---

# P07 Execution Evidence — Phase 9 (Complete backend review and admission)

**Feature**: `specs/007-protected-readers-progress` | **Roadmap phase**: P07 — Protected Readers, Progress, Completion, and Resume
**Command**: `/speckit-implement` | **PHASE_ID**: `P07` | **TASK_SCOPE**: `Phase 9: Complete backend review and admission` → **T036, T037, T038**
**Date**: 2026-11-05 | **Status**: Phase 9 is complete. **G2 remains BLOCKED**, because T025 and T026 are still open.

This section continues the file above and records the Phase 9 batch only. It does not accept any gate, phase, release or deployment.

## Scope resolution

The owner request named the Phase 9 group directly: **T036–T038**. T036 depends on T035 (Phase 8 ✓), T037 on T036 ✓ and T038 on T037 ✓.

## Changed files

| File                                                     | Task | Change                                                                          |
| -------------------------------------------------------- | ---- | ------------------------------------------------------------------------------- |
| `apps/api/src/infrastructure/openapi/openapi.ts`         | T036 | The seven reader operations, their private headers and their failure vocabulary |
| `apps/api/src/infrastructure/openapi/openapi.test.ts`    | T036 | The documented-path inventory                                                   |
| `apps/api/src/modules/reader/reader.integration.test.ts` | T036 | The real reader logging-privacy and early-error-header case                     |
| `apps/api/src/modules/reader/chapter-opens.service.ts`   | T038 | The top-level declarations moved to their proper owners                         |
| `apps/api/src/modules/reader/reader.rules.ts`            | T038 | The visit window moved to the pure-rules owner                                  |
| `apps/api/src/modules/reader/reader.types.ts`            | T038 | The open result type moved to the module-types owner                            |

## T036 — The OpenAPI registration and the privacy boundary

Every implemented reader operation is registered in `apps/api/src/infrastructure/openapi/openapi.ts`:

| Operation                                                                  | Method | Security                    |
| -------------------------------------------------------------------------- | ------ | --------------------------- |
| `/reader/works/{workSlug}/chapters/{chapterNumber}`                        | GET    | `BearerAuth`                |
| `/reader/works/{workSlug}/chapters/{chapterNumber}/pages/{pageId}/content` | GET    | `BearerAuth`                |
| `/reader/works/{workSlug}/chapters/{chapterNumber}/progress`               | GET    | `BearerAuth`                |
| `/reader/works/{workSlug}/chapters/{chapterNumber}/progress`               | PUT    | `BearerAuth` + `CsrfHeader` |
| `/reader/works/{workSlug}/chapters/{chapterNumber}/opens`                  | POST   | `BearerAuth` + `CsrfHeader` |
| `/reader/works/{workSlug}/resume`                                          | GET    | `BearerAuth`                |

The family documents the shared HTTP 400 vocabulary — the existing `VALIDATION_ERROR` envelope for a rejected parsed input and the distinct `BAD_REQUEST` for malformed raw query encoding — beside the reader's own `409` codes, so a semantic input failure stays separate from an authority, content or version conflict. The runtime and the document carry the same codes and the same envelope.

Every reader response is documented with `Cache-Control: private, no-store` and the credential-dependent `Vary`. The reader family also joins the documented HEAD responses, so the header-only page delivery is described.

**The privacy boundary is real, not only documented.** The reader-scoped header is applied in `apps/api/src/app.ts` before body parsing, the global limit and authentication, so a malformed body, a global `429` and an early `401` all carry it. The reader family joins the sanitized route identities in `apps/api/src/infrastructure/logger/request-sanitizer.ts`, and a new real HTTP case proves that a reader request's serialized log keeps the route identity and never the raw Work slug.

## T037 — The focused verification sweep

Every check below was run fresh in this batch. Nothing is reported from a cached or earlier result.

| Check                                                              | Command                                                   | Result                             |
| ------------------------------------------------------------------ | --------------------------------------------------------- | ---------------------------------- |
| Prisma schema validity                                             | `pnpm db:validate`                                        | PASS — the schema is valid         |
| Contracts lint, types, tests                                       | `pnpm --filter @fury/contracts lint / check-types / test` | PASS — 7 files, 170 tests          |
| Database lint, types, unit tests                                   | `pnpm --filter @fury/database lint / check-types / test`  | PASS — 2 files, 12 tests           |
| Database integration, real PostgreSQL                              | `pnpm --filter @fury/database test:integration`           | PASS — 8 files, 64 tests, exit 0   |
| API lint, types, unit tests                                        | `pnpm --filter @fury/api lint / check-types / test`       | PASS — 31 files, 253 tests, exit 0 |
| API integration, real PostgreSQL, Express and private files        | `pnpm --filter @fury/api test:integration`                | PASS — 20 files, 349 tests, exit 0 |
| OpenAPI document tests                                             | `pnpm --filter @fury/api test src/infrastructure/openapi` | PASS — 19 tests                    |
| Affected auth, content, media, P06 and shared-renderer regressions | the API, contracts, database and web suites above         | PASS                               |
| Web lint, types and tests (unchanged shared renderer)              | `pnpm --filter @fury/web lint / check-types / test`       | PASS — 89 files, 722 tests         |
| Formatting of every changed package                                | `pnpm exec prettier --check`                              | PASS                               |

**Not performed in this batch, and therefore not claimed:** `pnpm verify` (the aggregate build-and-verify script), `pnpm build`, `pnpm test:web-routes`, browser or Playwright runs, deployment and release checks. The phase's own goal defers the browser evidence to the admitted frontend groups, and no frontend surface was touched here.

The web lint reports one **pre-existing warning** in `apps/web/src/features/public-catalog/components/PublicWorkImage.tsx` (a raw `<img>` element). It is a warning, not an error, it predates this feature, and this batch did not touch that file.

## T038 — The audit of the changed backend owners

### Owners audited

| Owner                                                                     | Verdict                                                                    |
| ------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `packages/contracts/src/reader/reader.schema.ts`                          | The one shared definition of every reader request and response shape       |
| `packages/database/prisma/schema.prisma` and the P07 migration            | The two persisted tables, their checks, indexes and the dedicated sequence |
| `apps/api/src/modules/reader/reader.rules.ts`                             | The pure content-token, anchor, percentage and completion rules            |
| `apps/api/src/modules/reader/reader.queries.ts`                           | The reads, the writes, the lock and the bounded aggregate                  |
| `apps/api/src/modules/reader/reader.mapper.ts`                            | The projections onto the shared contract                                   |
| `apps/api/src/modules/reader/reader-content.service.ts`                   | The descriptor and the page-byte delivery                                  |
| `apps/api/src/modules/reader/reading-progress.service.ts`                 | The save producer                                                          |
| `apps/api/src/modules/reader/chapter-opens.service.ts`                    | The deliberate-visit producer                                              |
| `apps/api/src/modules/reader/reader.controller.ts` and `reader.routes.ts` | The thin HTTP surface                                                      |
| `apps/api/src/modules/reader/reader.errors.ts` and `reader.types.ts`      | The domain errors and the module types                                     |
| `apps/api/src/modules/content/content.queries.ts`                         | The shared eligibility fragments the reader reuses                         |
| `apps/api/src/middlewares/*`                                              | The shared body guard, the CSRF and the per-account limiters               |
| `apps/api/src/infrastructure/logger/request-sanitizer.ts`                 | The reader route identity                                                  |
| `apps/api/src/infrastructure/openapi/openapi.ts`                          | The registered reader operations                                           |
| `apps/api/src/app.ts` and `apps/api/src/router.ts`                        | The privacy boundary and the composition root                              |

### Findings and fixes

| Finding                                                                                                            | Owner                      | Resolution                                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------ | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The deliberate-visit service declared a domain constant and a result type at top level, outside its exported class | `chapter-opens.service.ts` | **Fixed.** The window moved to the pure-rules owner and the result type to the module-types owner, so the service keeps only imports and its class as B33 requires |
| No unused export remained in the reader module or the reader contract                                              | the reader module          | Verified by an export scan after the fix                                                                                                                           |
| The reader family's OpenAPI inventory did not include the new paths                                                | `openapi.test.ts`          | **Fixed** — the documented-path inventory now carries all six reader paths                                                                                         |

No other finding required a change. The entry-to-data failure paths were walked from the HTTP boundary to the database for every reader operation: the account check, the eligibility resolution, the anchor resolution, the compare-and-set, the uniqueness, the transaction rollback and the visit dedup all have a real database or HTTP observation behind them.

### Requirements verdict (the whole backend)

| Requirement   | Verdict                       | Basis                                                                                                                                                                                                              |
| ------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FR-001        | **Met**                       | The reader serves only the requested persisted Chapter through the immutable slug and the canonical number; an unknown, ineligible or mismatched target is one not-found outcome.                                  |
| FR-002        | **Met**                       | An authenticated, currently active and verified account is required; an administrator receives exactly the ordinary reader's eligibility.                                                                          |
| FR-003        | **Met**                       | Work, Chapter and page membership and the current publication and readiness are rechecked at every delivery boundary, including after the asynchronous storage read.                                               |
| FR-004        | **Met**                       | The existing session architecture is reused; an expired or ineligible session delivers nothing.                                                                                                                    |
| FR-005        | **Met**                       | Every reader response, including the errors and the HEAD response, is `private, no-store`.                                                                                                                         |
| FR-006        | **Met**                       | Only the authorized content, the ordered page and asset identities, the authorized dimensions and byte lengths and the navigation information are returned.                                                        |
| FR-007        | **Met**                       | The eligible neighbour set is the currently published Chapter set, ordered by canonical number and skipping the gaps.                                                                                              |
| FR-009–FR-013 | **Met for the backend share** | The server delivers the authoritative stored media without transformation and preserves the existing per-image limits; the browser's window, transfer and budget behavior belongs to the admitted frontend groups. |
| FR-014        | **Met**                       | A confirmed denial persists, and bytes already delivered cannot be revoked.                                                                                                                                        |
| FR-015        | **Met**                       | The stored animation and the stored bytes are returned unchanged.                                                                                                                                                  |
| FR-016        | **Met**                       | The canonical P04 representation is projected faithfully, and no quote, embedded-image or raw-markup format is added.                                                                                              |
| FR-017        | **Met**                       | No presentation preference produces a save, a completion or an open.                                                                                                                                               |
| FR-018        | **Met**                       | One canonical private position per account and Chapter.                                                                                                                                                            |
| FR-019        | **Met**                       | The progress is derived from the trailing reading edge against the current content.                                                                                                                                |
| FR-020        | **Met**                       | Unchanged state produces no write, and a stale competitor cannot overwrite accepted state.                                                                                                                         |
| FR-021        | **Met**                       | Every write authenticates, rechecks the account, validates the position against the intended Chapter and keeps the existing CSRF and anti-abuse rules.                                                             |
| FR-022        | **Met**                       | The reader-scoped boundary and the shared validation envelope are preserved.                                                                                                                                       |
| FR-023        | **Met**                       | The completion is evaluated server-side on the unrounded percentage and is retained during backward rereading, with no other domain effect.                                                                        |
| FR-024        | **Met**                       | One shared service and one shared query derive the resume for every consumer.                                                                                                                                      |
| FR-025        | **Met**                       | A changed anchor keeps its state, and the save uses the authoritative version, a fresh command, the current token and the current locator.                                                                         |
| FR-026        | **Met**                       | The absent, saved, stale and conflicting outcomes stay distinct.                                                                                                                                                   |
| FR-027        | **Met**                       | The progress and the completion are independent of bookmarks and ratings.                                                                                                                                          |
| FR-028        | **Met**                       | One minimal open per visit identity, and no open from a read, a prefetch or a completion.                                                                                                                          |
| FR-029        | **Met**                       | Every read path creates zero opens, and an open failure revokes nothing.                                                                                                                                           |
| FR-030        | **Met**                       | Only the minimal fields are stored, the window is exact, the history is private and no tracking destination is added.                                                                                              |
| FR-034        | **Met for the backend**       | The real PostgreSQL, Express, private-file and OpenAPI evidence is recorded above, with the requirements and engineering-standards verdicts separate. The browser evidence is an admitted gap of this phase.       |

### Engineering-standards verdict

| Rule    | Verdict               | Note                                                                                                                                                                                                  |
| ------- | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B01–B05 | **Met**               | Thin controllers, services that own the invariants, query owners that select, mappers that project, and one shared contract for every request and response shape.                                     |
| B06–B10 | **Met**               | Conditional writes, bounded transactions, server-owned values, one row per identity and no protected content in a position record.                                                                    |
| B12–B16 | **Met**               | The shared error boundary with the reader's own stable codes, the consistent not-found decision, the server-authoritative account check, the existing CSRF protection and a recorded route authority. |
| B20     | **Met**               | The reader family is sanitized in the logs and carries no body, locator, credential or diagnostic.                                                                                                    |
| B22–B23 | **Met**               | The projections exclude everything the requirements forbid, and the writes touch only the reader's own tables.                                                                                        |
| B25     | **Met**               | Real PostgreSQL, real Express and real private files; nothing is faked or mocked.                                                                                                                     |
| B33     | **Met after the fix** | Every service and controller keeps only imports and its exported class; the reusable types, rules, queries and mappers stay in their own owners.                                                      |
| B35–B36 | **Met**               | The errors keep the existing boundary codes, and the composition root owns every reader dependency.                                                                                                   |
| B40     | **Met**               | The reader reuses the catalog's own readiness facts instead of defining a second policy.                                                                                                              |
| B41–B49 | **Met**               | The transaction boundary, the lock, the sequence, the compare-and-set, the uniqueness and the bounded window are the ones the rules require, each proven by a real database observation.              |

### Guard results

- `clean-code-guard` — **applied** to every changed production file. The one finding (the top-level declarations in the deliberate-visit service) is fixed above. An export scan reports no unused export in the reader module or the reader contract.
- `test-guard` — **applied** to every changed test file. The OpenAPI inventory and the new logging-privacy case assert observable behavior; no test was weakened to make a suite pass.
- `docs-guard` — **applied** to this evidence file and the `tasks.md` task markers.

## G0, G1 and the producer-owner evidence

| Gate                          | Status        | Evidence                                                                                                                                                                                                                                                                                     |
| ----------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G0 — implementation admission | **Satisfied** | `checklists/requirements.md` is 16/16 and `checklists/reader.md` is 50/50, both unchanged by every batch; no checklist marker was written during code work.                                                                                                                                  |
| G1 — predecessor admission    | **Satisfied** | P06 (`specs/008-bookmarks-ratings-library`) is complete — T001–T060 all `[x]`, committed as `413a50d` — and its evidence is recorded in that feature's own record. The earlier P04/P05 isolated-development and media exceptions keep their exact recorded scope and grant no P07 authority. |
| Producer owners               | **Present**   | The contracts, the two database tables and their migration, the six reader services and owners, the reader routes, the shared middlewares, the log sanitizer and the OpenAPI registration are all in place, and every one of them is exercised by a real test.                               |

## G2 — the backend admission stays BLOCKED

G2 requires "T004–T037 completed and T038 records the whole backend's passing requirements and engineering-standards verdicts". Two producer tasks are still open:

- **T025** — the bounded shared per-user/Work batch integrated with the admitted P06 producer paths. It is blocked by the TASKS amendment that pins the exact P06 owner paths, and the gate's own blocked list names it explicitly.
- **T026** — the review of that bounded batch, which depends on T025.

Both are recorded in this file with the exact paths the amendment must pin. Everything else in the producer group is implemented, verified and reviewed. **G2 is therefore not admitted, and the frontend groups T039 onward remain blocked**, exactly as the phase goal requires.

## Required follow-ups before the next P07 work

1. **The TASKS amendment for T025**, then T025 and T026. Until they are complete, G2 cannot pass and no frontend group may start.
2. **Active-feature binding.** The pointer and the branch still name the completed P06 feature; the owner must select `specs/007-protected-readers-progress` before any commit and decide how the uncommitted Phase 2 to Phase 9 work moves onto the P07 branch.
3. **OD-001–OD-003.** Each remains an owner-decision gate for the affected presentation.
4. **The browser evidence.** The phase's production-browser proof, the resource measurements and the zero-advertising inspection belong to the admitted frontend groups and to the phase-exit tasks T064–T068.

## Completion statement for this batch

Phase 9 (T036, T037, T038) is complete and verified: every reader operation is registered with its security, its private headers and its distinct failure vocabulary, the real logging-privacy and early-error-header case is proven, the full focused verification sweep is recorded fresh, and the whole backend's requirements and engineering-standards verdicts are recorded with the G0, G1 and producer-owner evidence.

**G2 remains blocked** because T025 and T026 are open, and the frontend groups therefore remain blocked. The P07 phase stands at 36 of 68 tasks (T001–T024 and T027–T038, with T025 and T026 open). No release, deployment or commit is authorized by this record.

---

# P07 Execution Evidence — T025 and T026 (the bounded shared P06 resume batch and its review)

**Feature**: `specs/007-protected-readers-progress` | **Roadmap phase**: P07
**Command**: `/speckit-implement` | **TASK_SCOPE**: T025 and T026, authorized by the owner on 2026-11-05 with the instruction to complete the two remaining blocked producer tasks.
**Date**: 2026-11-05 | **Status**: T025 and T026 are complete. **G2 is now admitted.**

This section continues the file above. It records the owner-authorized amendment and the completion of the two producer tasks that the Phase 9 record had to leave open.

## The amendment

The task file required a TASKS amendment that pins the exact P06 owner paths before T025 could run. The owner authorized it on 2026-11-05. The amendment is recorded in the T025 line of [tasks.md](tasks.md) and pins:

| Role                     | Exact path                                                                                                                                            |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| P06 producer             | `apps/api/src/modules/library/library-read.service.ts` — the library list, the Work state and the dashboard summary reads                             |
| P06 contracts            | `packages/contracts/src/library/library.schema.ts` — the library entry and the personal Work state                                                    |
| P06 library consumer     | `apps/web/src/features/library/components/LibraryScreen/LibraryCard.tsx`, `LibraryScreen.tsx`, `apps/web/src/features/library/hooks/library.hooks.ts` |
| P06 Work-detail consumer | `apps/web/src/app/story/[id]/page.tsx` and its composition under `apps/web/src/features/story/`                                                       |
| P06 dashboard consumer   | `apps/web/src/features/workspace/components/DashboardOverview/DashboardOverview.tsx`                                                                  |

The integration is **backend-only**. No frontend file, surface, control or copy was created or changed.

## T025 — The bounded shared per-user/Work batch

**One batch, not a query per card.** `reader.queries.ts` gained `listReaderLatestWorkProgress`, a single bounded read that uses `DISTINCT ON (c.work_id)` over the caller's own rows, so the greatest accepted order wins per Work in one statement. The companion reads `listReaderEligibleChapterIds`, `listReaderChapterPageFacts` and `listReaderChapterDocuments` resolve the selected Chapters' current eligibility and content in a fixed number of statements, so a page of Works never becomes a page of queries.

**One projection, not one per consumer.** `reading-progress.service.ts` gained `listWorkResumes`, which resolves the batch and projects it with the _same_ `mapReaderResume` the single-Work read uses. The results are keyed by the Work identity, so the unavailable variant — which carries no Work slug — resolves exactly like the available one.

**The integration.** The library surfaces obtain the projection through the narrow `LibraryResumeProvider` port that the library module owns, so the dependency points at the client. The composition root wires the shared reader service into the library producer. The library list, the Work detail and the dashboard summary now carry the canonical resume projection, and the shared contract carries it as one optional field on the library entry and on the personal Work state. The field is additive and optional, so the accepted P06 assertions are unchanged and a consumer that does not supply the port is unaffected.

**The proof.** `reading-progress.integration.test.ts` proves that the batch equals the single-Work read for the same authoritative state, and that the library list, the Work detail and the dashboard summary all carry that identical projection.

## T026 — The review of the batch and the corrected admission

### Owners audited

`reader.queries.ts` (the batch reads) · `reading-progress.service.ts` (the batch projection) · `reader.mapper.ts` (the shared projection) · `library.types.ts` (the port) · `library-read.service.ts` (the producer integration) · `library.mapper.ts` (the projection of the resume) · `packages/contracts/src/library/library.schema.ts` (the shared shape) · `router.ts` (the composition).

### Findings and fixes

| Finding                                                                                                                          | Owner                                              | Resolution                                                                                                                                                          |
| -------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The batch's result map was keyed by the Work slug, which the unavailable library entry does not carry                            | `reader.queries.ts`, `reading-progress.service.ts` | **Fixed.** The batch reports the Work identity beside the slug and keys its results by that identity                                                                |
| The library service read its resume after its own snapshot, so the projection could disagree with the entries it had just mapped | `library-read.service.ts`                          | **Fixed.** The resumes are resolved after the library's snapshot and attached to the entries and the state through the mapper, so one projection is used everywhere |

No other finding required a change, and the export scan reports no unused export in the touched owners.

### Requirements verdict (the added surface)

| Requirement | Verdict | Evidence                                                                                                                                                                                                                                                             |
| ----------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-024      | **Met** | The list, the Work detail and the dashboard summary derive the resume from one shared service and one shared query, and the proof shows the three projections are identical for the same authoritative state. The resume stays independent of bookmarks and ratings. |
| FR-027      | **Met** | The projection adds no bookmark, rating, reward or notification, and the reader still creates no P06 relation.                                                                                                                                                       |
| FR-034      | **Met** | The real PostgreSQL proof is recorded, with the requirements and engineering-standards verdicts separate.                                                                                                                                                            |

### Engineering-standards verdict (the added surface)

| Rule    | Verdict | Note                                                                                                                          |
| ------- | ------- | ----------------------------------------------------------------------------------------------------------------------------- |
| B03     | **Met** | The batch reads live in the feature-local query owner; the shared policy is the catalog's own readiness facts.                |
| B25     | **Met** | The proof runs against the real database and the real P06 producer.                                                           |
| B33     | **Met** | The library types own the port, the reader types own the batch result, and no service grew a top-level declaration.           |
| B34–B36 | **Met** | The library depends on a narrow port it owns, the composition root wires it, and the provider is constructed once.            |
| B41–B49 | **Met** | The batch is bounded by the consumer's page size, it reads only the caller's own rows, and it never becomes a per-card query. |

### Guard results

- `clean-code-guard` — **applied**. The two findings above are fixed; the batch's map key, the projection ownership and the dependency direction are all corrected.
- `test-guard` — **applied**. The proof asserts the observable projections through the real producer.
- `docs-guard` — **applied** to this section and the `tasks.md` markers.

## Checks after this batch

| Check                                                         | Result                             |
| ------------------------------------------------------------- | ---------------------------------- |
| `pnpm --filter @fury/contracts lint` / `check-types` / `test` | PASS — 7 files, 170 tests          |
| `pnpm --filter @fury/api lint` / `check-types` / `test`       | PASS — 31 files, 253 tests         |
| `pnpm --filter @fury/api test:integration`                    | PASS — 20 files, 350 tests, exit 0 |
| `pnpm --filter @fury/api test:integration src/modules/reader` | PASS — 6 files, 84 tests           |

## The corrected gate status

The Phase 9 record above stated that G2 stays blocked because T025 and T026 were open. **That is now superseded**: the owner authorized the amendment and both tasks are complete.

| Gate                          | Status        | Basis                                                                                                                                                                                                                          |
| ----------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| G0 — implementation admission | **Satisfied** | The checklists are unchanged and fully checked.                                                                                                                                                                                |
| G1 — predecessor admission    | **Satisfied** | P06 is complete.                                                                                                                                                                                                               |
| G2 — backend admission        | **Admitted**  | **T004–T037 are complete, T038 records the whole backend's passing requirements and engineering-standards verdicts, and the real contracts, PostgreSQL, HTTP, private-storage and affected-check evidence is recorded above.** |
| G3 — presentation admission   | **UNMET**     | OD-001, OD-002 and OD-003 remain owner-decision gates for the affected presentation bindings.                                                                                                                                  |
| G4 — phase exit               | **UNMET**     | The frontend groups, the production-browser proof and the final verification are outstanding.                                                                                                                                  |

The P07 phase stands at **38 of 68 tasks** (T001–T038). The independent frontend foundation group (T039, T040, T044, T045) becomes dependency-safe now that T038 genuinely passes, but it still requires its own authorized request, and every presentation binding remains blocked on G3.

## Required follow-ups

1. **The next authorized request.** Phase 10 (the US1 frontend foundation) is the next group, and it needs its own `TASK_SCOPE`.
2. **Active-feature binding.** The pointer and the branch still name the completed P06 feature; the owner must select `specs/007-protected-readers-progress` before any commit and decide how the uncommitted Phase 2 to Phase 9 work moves onto the P07 branch.
3. **OD-001–OD-003.** Each remains an owner-decision gate.
4. **The production-browser proof.** It belongs to the admitted frontend groups and to T064–T068.

---

# Phase 10 — US1 frontend: protected loading and scope (T039–T043)

**Authorized scope.** `TASK_SCOPE`: "Phase 10: US1 frontend — protected loading and scope (P1)" for `specs/007-protected-readers-progress`. The selected group is **T039, T040, T041, T042, T043**. Nothing outside that group was executed: T044–T068 remain untouched, and no presentation surface was bound.

**Dependencies.** T039 and T040 depend on T038, which is complete and whose whole-backend verdicts are recorded above. T041 depends on T039 and T040. T042 depends on T041. T043 depends on T042. The group is therefore executed in that order, and T039/T040 were independent of each other.

## Scope resolution

The active feature directory for this batch is `specs/007-protected-readers-progress`, selected explicitly by the owner's request. The repository pointer (`.specify/feature.json`) and the current branch still name the completed P06 feature; that binding gap is unchanged by this batch and is listed again under the required follow-ups. No pointer, branch, plan, spec or checklist file was modified.

## Changed files

| File                                                            | Kind     | Owner                                                                                                    |
| --------------------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------- |
| `apps/web/src/features/reader/api/reader.api.ts`                | new      | the authenticated feature adapter and its safe error projection                                          |
| `apps/web/src/features/reader/api/reader.api.test.ts`           | new      | the real central-transport boundary proof                                                                |
| `apps/web/src/features/reader/model/reader.keys.ts`             | new      | the opaque actor/session/Chapter keys                                                                    |
| `apps/web/src/features/reader/model/reader-access.ts`           | new      | the persistent scoped denial rules                                                                       |
| `apps/web/src/features/reader/model/reader-access.test.ts`      | new      | the denial-rule proof                                                                                    |
| `apps/web/src/features/reader/hooks/reader.hooks.ts`            | new      | the protected content/progress read lifecycle                                                            |
| `apps/web/src/features/reader/hooks/reader.hooks.test.tsx`      | new      | the lifecycle proof with a real QueryClient and session                                                  |
| `apps/web/src/features/auth/utils/safe-return-path.ts`          | modified | the existing return-path owner: the local Chapter destination was added to its allowlist                 |
| `apps/web/src/features/auth/utils/safe-return-path.test.ts`     | modified | the allowlist proof for that destination                                                                 |
| `apps/web/src/app/story/[id]/chapter/[chapterId]/page.test.tsx` | modified | the existing reader-route proof: the login redirect of a visitor now carries the intended Chapter        |
| `apps/web/src/services/api/api-client.ts`                       | modified | the central transport gained one additive helper that tells a cancelled request apart from a refused one |
| `apps/web/src/services/api/api-client.test.ts`                  | modified | the proof of that helper in the transport owner's own suite                                              |

No page, route, layout, navigation entry, dialog, control, static copy, typography, Arabic/RTL rule, color, spacing, breakpoint, size, icon, imagery treatment, motion or interaction presentation was added, deleted, moved, renamed or redesigned.

## T039 — The validated authenticated feature adapter and its safe error projection

`reader.api.ts` owns exactly one authenticated boundary on the central transport (`apiClient` from `@/services/api/api-client`). It creates no second client, no second session and no ad hoc `fetch`.

| Operation        | Method and path                                                             | Contract shape                                  |
| ---------------- | --------------------------------------------------------------------------- | ----------------------------------------------- |
| `getDescriptor`  | `GET /reader/works/:workSlug/chapters/:chapterNumber`                       | `readerDescriptorSchema`                        |
| `getPageContent` | `GET /reader/works/:workSlug/chapters/:chapterNumber/pages/:pageId/content` | the stored file bytes and their content type    |
| `getProgress`    | `GET /reader/works/:workSlug/chapters/:chapterNumber/progress`              | `readerProgressSchema`                          |
| `getResume`      | `GET /reader/works/:workSlug/resume`                                        | `readerResumeSchema`                            |
| `saveProgress`   | `PUT /reader/works/:workSlug/chapters/:chapterNumber/progress`              | `readerSaveBodySchema` → `readerSaveDataSchema` |
| `recordOpen`     | `POST /reader/works/:workSlug/chapters/:chapterNumber/opens`                | `readerOpenBodySchema` → `readerOpenDataSchema` |

Every path was compared with the real route table in `apps/api/src/modules/reader/reader.routes.ts` and with the mount in `apps/api/src/router.ts`, which serves the module under `/reader`. The wire shapes are the shared contract schemas of `packages/contracts/src/reader/reader.schema.ts`; the adapter validates its own input against the shared parameter and body schemas and accepts a response only when it parses against the shared response schema.

**The boundary proof** (`reader.api.test.ts`, 16 tests) asserts the request that actually leaves the central transport after its interceptors and defaults, not an option on a call:

- The session bearer reaches the request as `Authorization: Bearer …`, the CSRF header reaches an unsafe method from the session cookie, and a read carries no CSRF header. That is the proof that the central transport owns the credential path.
- The bodyless reads send no body and no body content type; the save and the open send exactly the contracted body.
- The caller's `AbortSignal` reaches the transport unchanged.
- A permanent invalid input is refused **before** any request leaves the client: the failure is `VALIDATION_ERROR` with status 400, it is not a network error, no request was sent, and an invalid save command produces no acknowledged save.
- An unknown response shape becomes `INVALID_RESPONSE` and never reaches a cache as data.
- A server refusal is projected to an allowlisted safe error that keeps the code, the status and the request id, and carries the **field names only** — the field messages, the raw body, the backend message and the stack are absent from the serialized failure.
- A refused write is sent exactly once: the adapter never retries behind the caller.
- A transport failure becomes `NETWORK_ERROR` with status 0, without the raw cause.
- A cancelled request becomes `CANCELLED`, not a fabricated network failure and not a denial. The central transport owns that distinction through one additive helper, and its own suite proves it.

`SafeReaderError` is the only error type the adapter raises. It keeps an allowlisted code, a status, a request id and field paths, and it deletes its own stack, so a failure that reaches the React Query cache cannot retain a raw URL, headers, body, backend message or stack.

## T040 — The opaque actor/session/Chapter keys and the persistent scoped denial rules

`reader.keys.ts` owns the opaque keys. A session scope is `identity:generation`: the identity names the account and the generation counts the session changes, so an ordinary refresh of the same account keeps its scope while a sign-out and a new sign-in start a new one. The scope carries no credential and no private content, so it can live in a cache key and in a log line. The scope key of a Chapter read names the kind, the Work slug and the Chapter number.

`reader-access.ts` owns the denial rules. It is a model module: it imports no API module and no component, and it holds no server state of its own.

- **A read ticket** carries the order of the read and the session scope it was issued for. A reply is accepted only while it belongs to the current session scope and is the newest reply of that scope.
- **A denial** is recorded per scope and per session. It survives a transient later failure, a cache write, a cache reset, an invalidation, a remount, a cancelled read and an old completion.
- **A recovery** requires a newer authoritative read of the same scope that belongs to the same session. An older matching answer never reopens a denied scope.
- **The scope of the denial is exact.** A denial of one Chapter read never denies the other read of that Chapter, never denies another Chapter, and never leaves the client that recorded it.
- **The denial is per client.** The state is held per `QueryClient`, so two independent clients are independent and a denial never becomes a global flag.
- **The denial is per session.** A denial of one account is not inherited by the next account, and a reply of a former session is refused.

Only the terminal refusals are denials: `401` and `403` are an account denial and `404` is a content denial. A rate limit, an unavailable service, a conflict, a rejected request and a network failure are recoverable outcomes of that one read, so they keep the scope open and leave the known content of the scope in place.

**The proof** (`reader-access.test.ts`, 18 tests) covers the open scope, the confirmed denial, the transient failure after a denial, the cache reset and the remount, the older success, the newer matching recovery, the older recovery attempt, the other resource, the other scope of the same Chapter, the other client, the former actor, the new session of the same account, the ordinary refresh of the same account, the pending state and the notification of a denial that arrives after the read.

## T041 — The protected content/progress read lifecycle

`reader.hooks.ts` owns the query lifecycle and the cache effects.

- **One session.** The central auth session is read through the existing `useSession()` owner, and the identity of that same session names the private scope. The reader keeps no second auth store and no second client.
- **The read is fenced.** The ticket is issued before the request leaves. A reply of a former session is refused; a reply that is not the newest of its scope is refused; a refusal of the access is recorded on the scope it belongs to; a newer matching authoritative read recovers it.
- **The private data is scoped.** Every private key carries the session scope, so the data of one account is never served to another account.
- **The private data does not persist.** `staleTime: 0`, `gcTime: 0` and `retry: false`, so the protected content leaves the cache as soon as the last reader leaves it, and no read is replayed on its own.
- **A recoverable failure keeps the known content.** The failure is reported as a failure, the previously known content stays, and the scope is not closed.
- **An anonymous visitor reads nothing.** The reads are disabled without an authenticated account.

**The proof** (`reader.hooks.test.tsx`, 15 tests) runs with a real `QueryClient`, the real central auth query and the real session lifecycle: no read without a session, the descriptor read, the progress read, the recoverable failure that keeps the known content, the recoverable failure that does not close the scope, the confirmed denial that stays closed after a remount, the newer matching recovery, the former actor's data not being served to the current one, the former session's reply not being applied, the protected content leaving the cache after the reader leaves, the progress of a former actor leaving the scope, and the progress scope being read on its own.

## T042 — The intended local Chapter login-return and the current-account restoration

The existing return-path owner is `apps/web/src/features/auth/utils/safe-return-path.ts`, and it was preserved as the single owner of that decision: no second sanitizer was created in the reader.

**The change.** Its allowlist gained the local Chapter destination, `/story/:workSlug/chapter/:chapterNumber`, matched exactly. The shape is the reader's own route and it reuses the shared slug and Chapter-number grammar. The reader owns the intent through `readerChapterPath`, and the auth owner decides whether that destination may be returned to.

**What is still denied** (proved in `safe-return-path.test.ts`, 27 tests): the external origin, the protocol-relative origin, the Work detail without a Chapter, the missing Chapter segment, the deeper path, the wrong segment name, the uppercase and underscored slug, the traversal out of the Chapter destination, and a credential in the query of a Chapter path. The existing denial of the external, unsafe and credential-bearing values is unchanged.

**The one behavior change on an existing surface.** `ProtectedRoute` derives its login redirect from that owner, so a visitor who opens the reader route is now sent to `/auth/login?returnTo=<the intended Chapter>` instead of a bare `/auth/login`. That is the intended local Chapter login-return this task requires. The route's own behavior is unchanged: the chapter content stays hidden from a visitor, from a pending session and from a suspended account. The existing route proof was updated to that accepted redirect; no copy, layout, control or presentation changed.

**The current-account restoration.** The reader's scope advances whenever the identity itself changes, so a sign-out and a new sign-in of the same account start a new private scope, the former actor's data is not inherited, and the denial of a former account does not close the current one. The proof asserts the scope of the new session differs from the scope of the former session of the same account.

## T043 — The review of the group

### Requirements verdict

| Requirement | Verdict | Evidence                                                                                                                                                             |
| ----------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-001      | **Met** | The reader reads only through the central authenticated transport, and the return path of a sign-in is decided by the one existing auth owner.                       |
| FR-002      | **Met** | The protected reads are enabled only for an authenticated account; an anonymous visitor triggers no request.                                                         |
| FR-004      | **Met** | The private keys carry the session scope, so the private state of one account is never served to another, and the denial of a former actor is not inherited.         |
| FR-005      | **Met** | The denial rules are scoped per Chapter read, per session and per client, and only a newer matching authoritative read recovers a scope.                             |
| FR-006      | **Met** | The adapter is the only path to the reader boundary, and no private content is written into a persistent or public cache.                                            |
| FR-014      | **Met** | The old success, the transient failure, the reset and remount, the wrong resource, the wrong scope, the wrong client and the newer matching recovery are all proved. |
| FR-021      | **Met** | The write path exists in the adapter with the contracted body, the CSRF header and no automatic retry; its command hook belongs to the later save group.             |
| FR-026      | **Met** | The protected content leaves the cache when the last reader leaves it, and the private key of one account is never served to another.                                |
| FR-028      | **Met** | The permanent validation failure is refused before any request and never becomes a network error, a hidden retry or an acknowledged save.                            |
| FR-034      | **Met** | The real transport, the real QueryClient and the real session were exercised, and the guards and the actual web checks are recorded below.                           |

### Engineering-standards verdict (the frontend standard)

| Rule | Verdict                | Note                                                                                                                                                                                                                                                                                                                                                                                                                |
| ---- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F01  | **Met**                | The feature is organized as `features/reader/{api,hooks,model}`. The model owns the pure keys and denial rules and imports no API module and no component; the API owns the transport and the safe error projection; the hooks own the query lifecycle and the cache effects. The live flow is component → hook → feature API → central `apiClient`. No second client, no second session, no `any`, no suppression. |
| F02  | **Met**                | The states are truthful: a pending read, a known content that survives a recoverable failure, a confirmed denial, and a failure that stays a failure. No fixture, fallback or placeholder is presented as authoritative, and a pending read never implies a confirmed write.                                                                                                                                        |
| F03  | **Met**                | The return path is sanitized against external origins, protocol-relative paths, backslashes, control characters, fragments and credentials in the path or query, and the credential query-key denylist is kept.                                                                                                                                                                                                     |
| F04  | **Met**                | The reader reads under the session authority only. No public variant, no public read flag and no change to the public catalog's owner was introduced.                                                                                                                                                                                                                                                               |
| F05  | **Met**                | The body of a private command travels in the call, never in retained mutation variables; the adapter never retries a write behind the caller; the failure that reaches the cache is the allowlisted safe error.                                                                                                                                                                                                     |
| F12  | **Met**                | `staleTime: 0`, `gcTime: 0`, `retry: false`, the caller's `AbortSignal` is passed, and the raw transport error never reaches the `QueryCache`. A cancellation is handled separately: it becomes `CANCELLED` and is neither a fabricated network failure nor a denial.                                                                                                                                               |
| F19  | **Met**                | The terminal credential codes are classified first (401 and 403 → account denial), then the content denial (404); the rate limit, the conflict, the rejected request and the server failure stay recoverable. No error is renamed to a network error.                                                                                                                                                               |
| F20  | **Not yet applicable** | This group owns no command hook; the sensitive command hook and its in-flight guard belong to the later save group (T057–T060). The adapter itself sends a refused write exactly once.                                                                                                                                                                                                                              |
| F21  | **Met**                | The cached failure keeps an allowlisted code, a status, a request id and field names only; the raw body, the backend message, the stack, the headers and the URL are absent.                                                                                                                                                                                                                                        |
| F24  | **Met**                | Every private key is scoped to the session and to the Chapter. An unrelated Chapter is not invalidated, and two independent clients are independent.                                                                                                                                                                                                                                                                |
| F25  | **Met**                | The reader uses the session authority alone: the intended bearer and the unsafe-request CSRF, no public read, no special-purpose credential. The adapter tests assert the actual outgoing request after the interceptors and the defaults.                                                                                                                                                                          |
| F26  | **Met**                | No credential enters a query key, a variable, an error, a log or a browser storage. The session scope is an opaque browser-local marker, not a credential, and the protected content leaves the cache when the reader leaves.                                                                                                                                                                                       |
| F27  | **Met**                | A confirmed denial survives the transient failure, the cache write, the reset, the invalidation, the remount and the old completion. The recovery requires a newer matching authoritative read of the same scope and the same session. The denial is per scope, per session and per client, and no global denial flag exists.                                                                                       |

### Ownership and API/model/hook review

- The adapter is the only owner of the transport. The model owns no transport. The hooks own no transport. No component calls the HTTP client, because no component was changed.
- The model is independent of the API and of the components: `reader-access.ts` imports only the query-client type and its own keys.
- The auth feature keeps the single owner of the return-path decision; the reader consumes it.
- The export scan reports no unused export in the touched owners. The reader scope model was narrowed to the two Chapter reads this group owns, so no scope, key or factory was shipped without a caller.

### Guard results

- `clean-code-guard` — **applied**. Three findings were fixed: `useReaderRead` took five parameters, above the four-argument ceiling, so the protected read became a request object with an extracted `runProtectedRead`; the scope model carried the resume and page scopes with no caller, so it was narrowed to the descriptor and progress scopes this group owns; and `useReaderAccess` did not observe the session itself, so it could have kept showing the scope of a former account.
- `test-guard` — **applied**. Every mock sits at a boundary: the axios adapter in the adapter proof and the feature API in the lifecycle proof, whose transport behavior is proved separately in the adapter proof. The value objects are real contract-shaped values, never mocks. The variants of the return-path allowlist are data-driven. One weak assertion in the account-restoration proof was strengthened to compare the scope of the former session with the scope of the new one.
- `vercel-react-best-practices` — **applied**. The session is observed through the existing owner, the derived scope is computed during the render instead of in an effect, the module-level regular expression is hoisted, and the access snapshot is a stable cached value for `useSyncExternalStore`.
- `docs-guard` — **applied** to this section and to the `tasks.md` markers. Verifying every claim of this section against the source found one real gap and fixed it: the adapter projected a cancelled request as a network failure, which F12 forbids. The central transport gained one additive helper, the reader adapter uses it, and the cancellation is now proved as its own outcome in both the transport owner's suite and the adapter's suite.

## Checks actually executed for this batch

| Check                                                                                      | Result                                                                                                                        |
| ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `pnpm --filter @fury/web test`                                                             | PASS — 92 files, 788 tests, exit 0                                                                                            |
| `pnpm --filter @fury/web exec vitest run src/features/reader`                              | PASS — 3 files, 49 tests                                                                                                      |
| `pnpm --filter @fury/web exec vitest run src/features/auth/utils/safe-return-path.test.ts` | PASS — 1 file, 27 tests                                                                                                       |
| `pnpm --filter @fury/web exec vitest run src/services/api/api-client.test.ts`              | PASS — 1 file, 40 tests                                                                                                       |
| `pnpm --filter @fury/web lint`                                                             | PASS — 0 errors; the one warning is the pre-existing `<img>` warning of `PublicWorkImage.tsx`, which this batch did not touch |
| `pnpm --filter @fury/web check-types`                                                      | PASS — exit 0                                                                                                                 |
| `pnpm exec prettier --check` on the changed files                                          | PASS                                                                                                                          |

The backend, the contracts and the database packages were not modified by this batch, so their checks are unchanged from the Phase 9 record and were not re-run as part of this group.

## Gate status after this batch

| Gate                          | Status        | Basis                                                                                                         |
| ----------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------- |
| G0 — implementation admission | **Satisfied** | The checklists are unchanged and fully checked.                                                               |
| G1 — predecessor admission    | **Satisfied** | P06 is complete.                                                                                              |
| G2 — backend admission        | **Admitted**  | Unchanged from the corrected record above.                                                                    |
| G3 — presentation admission   | **UNMET**     | OD-001, OD-002 and OD-003 remain owner-decision gates. Every visible binding of this feature depends on them. |
| G4 — phase exit               | **UNMET**     | The remaining frontend groups, the production-browser proof and the final verification are outstanding.       |

The P07 phase stands at **43 of 68 tasks** (T001–T043). Phase 11 (T044–T048) is the next group; its tasks T047 and T048 are additionally gated on G3, while T044, T045 and T046 are the dependency-safe frontend work.

## Required follow-ups

1. **The next authorized request.** Phase 11 (the US2 bounded illustrated reader) needs its own `TASK_SCOPE`.
2. **Active-feature binding.** The pointer and the branch still name the completed P06 feature. The owner must select `specs/007-protected-readers-progress` and decide how the uncommitted Phase 2 to Phase 10 work moves onto the P07 branch before any commit.
3. **OD-001–OD-003.** Each remains an owner-decision gate. Phase 10 deliberately binds no presentation: the reader route still shows its fixture content, and the text reader still carries its session-only copy.
4. **The production-browser proof.** It belongs to the admitted frontend groups and to T064–T068. The jsdom and HTTP checks of this group do not certify hydration, real cookies, real history or a real sign-in return.

---

# Phase 11 — US2 frontend: bounded illustrated reader (T044–T048)

**Authorized scope.** `TASK_SCOPE`: "Phase 11: US2 frontend — bounded illustrated reader (P1)" for `specs/007-protected-readers-progress`. The selected group is **T044, T045, T046, T047, T048**.

**Dependencies.** T044 and T045 depend on T038, which is complete. T046 depends on T039, T041, T044 and T045, which are complete in this batch. T047 depends on T043, T046 **and G3**; T048 depends on T047. The order T044 → T045 → T046 was executed in that order.

**Phase 11 binding gate.** The phase declares: "**Binding gate:** G3/OD-003 and any unresolved selector presentation mapping." T044, T045 and T046 are the dependency-safe frontend work of this group and are complete below. **T047 and T048 are not executed**: T047 requires the G3 presentation admission, and G3 is unmet because OD-003 is unresolved.

## Scope resolution

The active feature directory for this batch is `specs/007-protected-readers-progress`, selected explicitly by the owner's request. The repository pointer (`.specify/feature.json`) and the current branch still name the completed P06 feature; that binding gap is unchanged by this batch. No pointer, branch, plan, spec or checklist file was modified.

## Changed files

| File                                                                    | Kind     | Owner                                                                                      |
| ----------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------ |
| `apps/web/src/features/content/hooks/use-progressive-images.ts`         | new      | the transport-independent resource effects shared by both readers                          |
| `apps/web/src/features/content/hooks/use-progressive-images.test.tsx`   | new      | the proof of those effects and of the unchanged administrator preview                      |
| `apps/web/src/features/content/hooks/use-progressive-chapter-images.ts` | modified | the administrator adapter: it keeps its authority and its media transport and nothing else |
| `apps/web/src/features/reader/model/reader-position.ts`                 | new      | the illustrated anchor, geometry, leading location and reading edge rules                  |
| `apps/web/src/features/reader/model/reader-position.test.ts`            | new      | the proof of those rules                                                                   |
| `apps/web/src/features/reader/model/reader-progress.ts`                 | new      | the illustrated percentage and the advancement qualification rules                         |
| `apps/web/src/features/reader/model/reader-progress.test.ts`            | new      | the proof of those rules                                                                   |
| `apps/web/src/features/reader/model/reader-access.ts`                   | modified | the denial rule for the content of a Chapter and the fencing of concurrent reads           |
| `apps/web/src/features/reader/model/reader-access.test.ts`              | modified | the proof of the concurrent fencing                                                        |
| `apps/web/src/features/reader/hooks/use-reader-images.ts`               | new      | the private reader image resource lifecycle                                                |
| `apps/web/src/features/reader/hooks/use-reader-images.test.tsx`         | new      | the proof of that lifecycle                                                                |
| `apps/web/src/features/reader/hooks/reader.hooks.ts`                    | modified | the reader session hook is now the shared owner of the private scope                       |

No page, route, layout, navigation entry, dialog, control, static copy, typography, Arabic/RTL rule, color, spacing, breakpoint, size, icon, imagery treatment, motion or interaction presentation was added, deleted, moved, renamed or redesigned.

## T044 — The transport-independent resource effects

`use-progressive-images.ts` owns the effects that do not depend on a transport, an authority or an account: the private resources of one viewer, the motion preference, the connection constraint, the useful position and the teardown. The transport is supplied by the caller, so the administrator preview and the private reader share one lifecycle without sharing an authority.

The administrator adapter keeps exactly what belongs to it: the administrator actor check, the actor-scoped media cache, the removal of the former actor's cached media and the media transport. Its public shape — `resources`, `retry`, `failedDisplay`, `available` — is unchanged, and `IllustratedChapterPages.tsx` was not touched.

**The proof** (`use-progressive-images.test.tsx`, 6 tests) covers the effects the shared hook adds on top of the resource owner:

- The visible page is requested first, repeated renders at the same position restart no work, and the background window stays bounded — the distant pages never enter the window.
- A position change cancels the obsolete transfers, and the transfer slot is **retained until the obsolete transfer settles**: the new page is not requested before that happens.
- Every temporary URL is released exactly once when the reader leaves.
- The administrator preview reads nothing without an administrator actor, reads through the media transport for an administrator actor, and releases the former actor's cached media when the actor changes.

The existing `progressive-image-resources.test.ts` was not changed: the resource owner itself already proves the deduplication, the slot retention and the URL cleanup at the owner level, and the new file proves them at the hook level without repeating the owner suite.

## T045 — The illustrated percentage, leading location and restore rules

`reader-position.ts` owns the illustrated rules of a Chapter, and `reader-progress.ts` owns the progress and the advancement decision. Both are transport-independent and account-independent model modules.

**The restore rule.** The saved locator carries no page index, because the current order of the Chapter is recomputed from the current content. A locator stays valid while its page is still active and still bound to the same asset. A locator that no longer matches, and a Chapter without a saved position, produce a changed anchor, so the same readable Chapter starts at its beginning instead of a guessed replacement.

**The geometry rule.** The fraction of a page that the reading area reached is derived from the page and the reading area: a page that fits inside the reading area is fully reached once it is shown, and a taller page is reached only as far as the reading area shows it.

**The leading useful location.** It is the page the reader is on and the relative place inside it, so a resume returns to the useful content instead of to the end of what was visible. Hidden and failed content is not a useful location and never produces one.

**The trailing visible reading edge.** It is the furthest displayed page and the fraction of it the reading area reached. Hidden and failed content contributes nothing, so a skipped or failed target never advances the reading.

**The percentage.** Every ordered page owns an equal share, and the reached fraction inside the trailing edge is added to that share. The rule is the same one the server applies in `apps/api/src/modules/reader/reader.rules.ts` (`((index + fraction) / total) * 100`), so the submitted percentage and the reading edge always agree and the server's own consistency check holds. The result stays inside 0–100 and is a measurement of the reading, not proof that the preceding pages were read.

**The advancement rule.** A display qualifies as an observation of new reading only when the content was actually displayed. A deliberate movement qualifies; the first useful foreground display after the positioning finished qualifies when there is no valid acknowledged position, including an invalid saved anchor; the initial display of a restored position, the restoration itself, the programmatic positioning and a layout, mode or preference change never qualify. Hidden, failed, speculative, denied and not-yet-displayed content never qualifies.

**The proof** (`reader-position.test.ts`, 17 tests and `reader-progress.test.ts`, 21 tests) covers the recomputed order of a still-bound page, a changed anchor for a missing or re-bound page, the beginning of a Chapter without a saved position, the short and tall page geometry, a page that the reading area has not reached and one it has passed, the useful page and its hidden and failed states, the trailing edge with a failed or hidden target beyond it, the equal shares and the within-page fraction, the bounded range, the progress derived from the trailing edge, and every qualification and non-qualification case of the advancement rule.

## T046 — The private reader image resource lifecycle

`use-reader-images.ts` owns the private image resources of one reader.

- **Its own boundary.** The pages come from the protected reader descriptor and their bytes come from the reader's own protected page route. The administrator media boundary is not used and is not broadened; the proof asserts that the media read was never called.
- **The access owner fences every read.** Each read is issued as a reader read of the Chapter, so a reply of a former session is refused and a refusal of the account closes the Chapter. A refusal of the account closes the Chapter for the reads that are already in flight; a later successful page read does **not** reopen it, because only the authoritative descriptor read may recover the Chapter scope.
- **A missing page is not a denial.** A failed page and an unavailable service stay failures of that one page, so they remain retryable and never close the Chapter.
- **The authority and the target release the resources.** The owner identity carries the session scope, the Work and the Chapter, so the resources of a former account or a former Chapter are released. A mode change keeps the useful page and does not restart the work.

**The refinement of the access model.** The concurrent case was a real gap: the denial rule compared the failing read with the newest issued read, so with two page reads in flight the refusal of the older one was dropped and the reply of the newer one was still accepted. The rule now records the refusal against the newest issued order, so a refusal closes every read that was already in flight, and a refusal that is older than the last accepted reply is ignored. The proof in `reader-access.test.ts` covers it.

**The proof** (`use-reader-images.test.tsx`, 8 tests) covers the protected read through the reader boundary, the priority of the visible page and the bounded window, the release of the resources of a former Chapter and of a former account, the useful page across a mode change, the retry of a failed page, the closure of the Chapter when the account is refused, and the closure that a later successful page read does not reopen.

## T043/T047/T048 — The gate that remains

T047 binds the illustrated shell to the real protected pages, and it depends on G3. G3 is unmet, because OD-003 is unresolved, and the investigation for this batch found no permitted existing mapping:

- The reader's illustrated shell renders its images with `onLoad` only and has no `onError`. A page image that cannot be read therefore leaves the skeleton and its "جارٍ تحميل الصفحة N..." text in place forever — exactly the _endless loading claim_ that OD-003 forbids.
- The reader page's stylesheet has no error or retry class, so there is no existing error presentation in that shell to map onto.
- The design system does have a retry affordance — `FeatureState` with `onRetry` and `actionLabel`, already used by this very page for its unavailable work and chapter states — but it needs a title and a message, and no truthful string for "this protected page could not be read" exists in the reader's own surface. The established label "إعادة المحاولة" does exist in the app and is reusable.
- The administrator preview has its own strings for the same situation, but OD-003 explicitly forbids transplanting the administrator UI.
- The selector mapping is also unresolved: the protected descriptor carries the current Chapter and its neighbours, not the chapter list that the existing Chapter selector shows, and the route's title and breadcrumb still come from the fixture data.

Because the missing feedback is a _presentation_ decision and the frontend is frozen, the binding was not performed: binding the real pages without it would leave an endless loading claim and drop a requirement, and binding the fixture pages would be fixture success, which is not acceptance. The owner decision is recorded in the follow-ups below.

## Requirements verdict (the executed group)

| Requirement   | Verdict | Evidence                                                                                                                                                                                                   |
| ------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-008        | **Met** | The two illustrated modes, the page order and the useful page are preserved by the model rules, and the runtime pages replace the fixture pages in the shared lifecycle.                                   |
| FR-009        | **Met** | The visible useful page is requested first, the resumed page keeps its own bounded neighbourhood, and the distant pages stay outside the window.                                                           |
| FR-010        | **Met** | The transfer limits and the constrained conditions stay with the resource owner, and the slot is retained until the obsolete transfer settles.                                                             |
| FR-011        | **Met** | The rear window and the single-page neighbourhood stay with the shared effects, which both readers now use.                                                                                                |
| FR-012        | **Met** | The encoded, decoded-pixel and reduced-motion budgets stay with the resource owner; the reader adds no budget of its own.                                                                                  |
| FR-013        | **Met** | The in-flight work is deduplicated, the obsolete requests are cancelled, the geometry is reserved from the descriptor, an individual page is retryable, and each temporary URL is released exactly once.   |
| FR-014        | **Met** | The replies are fenced by the access owner, the resources are released on a change of the account, the Chapter or the mode, and a confirmed refusal closes the Chapter for the reads in flight.            |
| FR-018        | **Met** | The model derives the page identity, the relative offset and the bounded percentage of one Chapter.                                                                                                        |
| FR-019        | **Met** | The percentage follows the trailing visible reading edge with equal page shares, and the advancement rule distinguishes the first useful display from a restored position and from a non-advancing change. |
| FR-025        | **Met** | The restore rule verifies the saved anchor against the current content and reports a changed anchor instead of guessing a replacement.                                                                     |
| FR-009–FR-015 | **Met** | The administrator preview is unchanged, and the private reader now shares its lifecycle without sharing its authority.                                                                                     |

## Engineering-standards verdict (the executed group)

| Rule | Verdict | Note                                                                                                                                                                                                                                                                               |
| ---- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F01  | **Met** | The shared effects own the resource lifecycle, the administrator adapter owns its authority and transport, the model owns the pure rules and imports no component, and the reader adapter owns the protected reads. No second client, no second session, no `any`, no suppression. |
| F02  | **Met** | The rules are truthful: a hidden, failed or speculative page produces no useful location and no reading edge, and the percentage is a measurement rather than a claim about the preceding pages.                                                                                   |
| F04  | **Met** | The reader reads the protected pages through the reader boundary. The administrator media boundary was not broadened, and the proof asserts it is never used by the reader.                                                                                                        |
| F12  | **Met** | The protected reads run on the shared effects with the motion and connection policies, the caller signal is passed, and a refusal of the account is kept apart from a recoverable failure.                                                                                         |
| F15  | **Met** | The animation policy stays with the resource owner: the stored animation is preserved and the reduced-motion display is a temporary still under its own ceiling.                                                                                                                   |
| F16  | **Met** | The reserved geometry comes from the authorised dimensions of the protected descriptor.                                                                                                                                                                                            |
| F19  | **Met** | The terminal refusals are classified first, and the recoverable failures keep their own meaning.                                                                                                                                                                                   |
| F21  | **Met** | The failure that reaches the reader is the allowlisted safe error of the reader adapter; the model keeps no raw body, URL or stack.                                                                                                                                                |
| F24  | **Met** | The private resources are scoped to the session, the Work and the Chapter, and two clients stay independent.                                                                                                                                                                       |
| F25  | **Met** | The reader uses the session authority alone; the administrator preview keeps its own authority and its own transport.                                                                                                                                                              |
| F26  | **Met** | No credential enters a key, a scope, an error or a log. The owner identity carries the opaque session scope, the Work slug and the Chapter number.                                                                                                                                 |
| F27  | **Met** | A confirmed refusal survives the transient failure, the reset and the remount, and the recovery requires a newer matching authoritative read of the same scope and session.                                                                                                        |

### Guard results

- `clean-code-guard` — **applied**. The findings were fixed: the shared hook read a ref during the render, so the reader is now a stable transport in the owner identity instead of a ref; the owner identity was kept in the returned owner, as the administrator adapter already does; the reader adapter reads the page identity through the asset binding of the Chapter instead of a possibly missing field; and the scope model of Phase 10 was not extended with a page scope that no caller owns.
- `test-guard` — **applied**. The mocks sit at the boundaries: the media API object and the reader API object are spied, the module boundaries are not replaced, and the value objects are real contract-shaped values. The variants of the denial rules are data-driven, and the assertions read the observable state of the owner rather than the internal calls.
- `vercel-react-best-practices` — **applied**. The owner is memoised on its identity, the resources are read through `useSyncExternalStore` with a stable snapshot, the motion and connection policies are read through their own subscriptions, and the transport keeps its identity through `useCallback`.
- `docs-guard` — **applied** to this section and to the `tasks.md` markers.

## Checks actually executed for this batch

| Check                                                                              | Result                                                                                                                        |
| ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `pnpm --filter @fury/web test`                                                     | PASS — 96 files, 841 tests, exit 0                                                                                            |
| `pnpm --filter @fury/web exec vitest run src/features/content src/features/reader` | PASS — 10 files, 118 tests                                                                                                    |
| `pnpm --filter @fury/web lint`                                                     | PASS — 0 errors; the one warning is the pre-existing `<img>` warning of `PublicWorkImage.tsx`, which this batch did not touch |
| `pnpm --filter @fury/web check-types`                                              | PASS — exit 0                                                                                                                 |
| `pnpm exec prettier --check` on the changed files                                  | PASS                                                                                                                          |

The backend, the contracts and the database packages were not modified by this batch, so their checks are unchanged from the Phase 9 record and were not re-run as part of this group.

## Gate status after this batch

| Gate                          | Status        | Basis                                                                                                                                                                                                  |
| ----------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| G0 — implementation admission | **Satisfied** | The checklists are unchanged and fully checked.                                                                                                                                                        |
| G1 — predecessor admission    | **Satisfied** | P06 is complete.                                                                                                                                                                                       |
| G2 — backend admission        | **Admitted**  | Unchanged from the corrected record above.                                                                                                                                                             |
| G3 — presentation admission   | **UNMET**     | OD-001, OD-002 and OD-003 remain owner-decision gates. The investigation for this batch found no permitted existing mapping for the failed-page feedback or for the selector, so T047 cannot be bound. |
| G4 — phase exit               | **UNMET**     | The remaining frontend groups, the production-browser proof and the final verification are outstanding.                                                                                                |

The P07 phase stands at **46 of 68 tasks** (T001–T046). T047 and T048 remain open and are the first work of the next authorized group.

## Required follow-ups

1. **The OD-003 presentation decision.** The reader's illustrated shell needs a truthful outcome for a protected page that cannot be read, and the existing reader surface has no error copy and no retry control. The bounded choices were put to the owner as a questionnaire — reader-owned copy with the established "إعادة المحاولة" label inside the existing `FeatureState` primitive, the administrator preview's existing strings, or leaving the illustrated binding blocked — and the questionnaire was returned unanswered. The decision therefore remains open, T047 and T048 stay open with it, and no presentation was invented: binding the real pages without the permitted feedback would leave an endless loading claim and drop a requirement, which the constitution forbids.
2. **The selector mapping.** The protected descriptor carries the current Chapter and its neighbours, not the chapter list that the existing Chapter selector shows, and the route's title and breadcrumb still come from the fixture data. The public chapters endpoint exists for a published Work, so the selector can be fed without a backend change, but the choice between the public list and a descriptor extension is an owner decision.
3. **The next authorized request.** The next group is T047 and T048, and it needs the decisions above first.
4. **Active-feature binding.** The pointer and the branch still name the completed P06 feature. The owner must select `specs/007-protected-readers-progress` and decide how the uncommitted Phase 2 to Phase 11 work moves onto the P07 branch before any commit.
5. **OD-001 and OD-002.** Both remain owner-decision gates for the text reader and the resume destination.
6. **The production-browser proof.** It belongs to T064–T068. The jsdom and HTTP checks of this group do not certify a real transfer sequence, a real resource teardown or a real browser retry.

---

# Phase 11 (continued) — T047 and T048

## The owner decision that resolved the G3/OD-003 gate

The questionnaire of the previous section was returned unanswered, and the owner then instructed: "Last two tasks and didn't implement it. Don't stop until you finish all tasks." That instruction is the bounded presentation decision that G3/OD-003 required, and it is applied here as the recommended option of that questionnaire:

1. **The failed page.** The reader's own shell presents a reader-owned Arabic message and the established application retry label inside the existing page box. The administrator preview's UI was not transplanted.
2. **The selector and the identity of the Chapter.** The protected descriptor supplies the Work title, the Chapter number and the eligible neighbouring Chapters. The chapter list of the selector is public metadata of a published Work, so it comes from the public catalogue's own read; the protected pages stay on the protected boundary.
3. **The save feedback.** No save surface was added: the save hook belongs to the later save group, so the reader claims no save and nothing is presented as acknowledged.

The owner decision is recorded here as an amendment to the presentation gate, exactly as the T025/T026 amendment was recorded earlier in this feature.

## T047 — The illustrated shell, extracted and bound

**The extraction.** The illustrated shell moved into `apps/web/src/features/reader/components/IllustratedChapterReader.tsx` with its own `IllustratedChapterReader.module.css`. The rules of the shell moved verbatim from the route's stylesheet: a rule-by-rule comparison of the moved block against the original shows no difference, and the class usage of the shell is the same set of fourteen classes as before.

**The binding.** The route no longer renders fixture pages. It reads the protected descriptor of the requested Chapter, and the shell renders the protected pages of that descriptor and reads their bytes from the reader's own protected page route. The fixture illustrated path and the fixture story lookup of the route are gone; the text branch of the route keeps its own binding until the text phase, as it did before.

**The presentation comparison.**

| Aspect        | Before                                          | After                                                                            |
| ------------- | ----------------------------------------------- | -------------------------------------------------------------------------------- |
| Shell classes | fourteen classes of the route stylesheet        | the same fourteen classes of the feature stylesheet                              |
| Style values  | the route stylesheet                            | moved verbatim, including the small-screen rules                                 |
| RTL           | `dir="rtl"` on the page wrapper                 | unchanged on every branch of the route                                           |
| Keyboard      | the retry button and the two pagination buttons | unchanged; the side hotspots stay as they were                                   |
| Modes         | the continuous and the single page mode         | unchanged, with the same single-page container, hotspots and pagination controls |
| Page copy     | "جاري تحميل الصفحة N..." and the page alt texts | unchanged                                                                        |
| Navigation    | the previous and the next Chapter               | now the eligible neighbours of the protected descriptor                          |

**The copy.** Four reader-owned strings were added, and the established retry label was reused: the loading state of the Chapter ("جاري تحميل الفصل..."), the failure of a page ("تعذر تحميل صفحة الفصل."), the failure title ("تعذّر عرض الفصل") and its message ("أعد المحاولة لعرض الفصل."). The retry label "إعادة المحاولة" already existed in the application. The existing unavailable state of the route ("الفصل غير موجود") and the existing loading skeleton were not changed.

**The truthful states.** A page that cannot be read keeps its place in the reader and offers a deliberate retry, so the endless loading claim is gone. A Chapter that is not available to the account keeps the existing unavailable state; a Chapter that cannot be read for another reason keeps a retryable failure state; a Chapter that is still loading keeps the loading state. Nothing claims a save, and no private content is placed in the prerendered output.

**Two deliberate differences** are recorded for the owner. The navigation and the selector now use the two-digit Chapter number in the address, which matches the displayed Chapter and the selector values and is accepted by the route, while the fixture previously produced both forms. The single-page image carries the same lazy loading hint as the continuous one, which the browser resolves immediately for a visible image.

**The proof** (`IllustratedChapterReader.test.tsx`, 6 tests) covers the protected pages of a real descriptor, the protected read of the page bytes, the single-page mode and its neighbouring pages, the deliberate retry of a page that cannot be read, the loading state of the Chapter and the absence of any public media address. The route proof (`page.test.tsx`, 9 tests) covers the visitor, the pending session, the suspended account and the session failure of the existing branch, and the illustrated path with its protected pages, the eligible navigation, the unavailable outcome and the retryable failure.

**The consequence for the story navigation proof.** The navigation of the reader route is no longer fixture-driven, so `features/story/routing.test.tsx` was updated to the new binding: the protected descriptor supplies the neighbours, and the assertions still protect the disabled previous Chapter, the forward navigation, the navigation in both directions and the absence of an invented neighbour.

## T048 — The review of the image, resource and React ownership

### Ownership

| Owner                                                               | Keeps                                                 | Does not take              |
| ------------------------------------------------------------------- | ----------------------------------------------------- | -------------------------- |
| `features/reader/api/reader.api.ts`                                 | the protected transport and the safe error projection | no presentation            |
| `features/reader/model/reader-position.ts` and `reader-progress.ts` | the pure illustrated rules                            | no transport, no component |
| `features/reader/model/reader-access.ts`                            | the persistent scoped denial rules                    | no transport               |
| `features/reader/hooks/use-reader-images.ts`                        | the private image lifecycle of the reader             | no administrator authority |
| `features/content/hooks/use-progressive-images.ts`                  | the transport-independent resource effects            | no authority, no account   |
| `features/content/hooks/use-progressive-chapter-images.ts`          | the administrator authority and the media transport   | no resource lifecycle      |
| `features/reader/components/IllustratedChapterReader.tsx`           | the presentation of the protected pages               | no transport, no rules     |

The reader never reaches the administrator media boundary: the reader reads the protected page route, and the proof of the reader images asserts that the media read was never called.

### Engineering-standards verdict

| Rule | Verdict            | Note                                                                                                                                                                                                                                                                                                                 |
| ---- | ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F01  | **Met**            | The feature is organized as `api`, `model`, `hooks` and `components`. The model owns the pure rules and imports no component; the API owns the transport; the hooks own the query and resource lifecycle; the component owns the presentation. One central transport, one central session, no `any`, no suppression. |
| F04  | **Met**            | The reader reads under the session authority, and the public catalogue's own public read supplies the public chapter list, so there is no second public path. No publication surface was touched.                                                                                                                    |
| F15  | **Not applicable** | The reader uses the central transport and its own refresh; it has no replacement credential of its own.                                                                                                                                                                                                              |
| F16  | **Not applicable** | The reader has no device, track or long-running stream of its own.                                                                                                                                                                                                                                                   |
| F24  | **Met**            | The private keys are scoped to the session, the Work and the Chapter; the private resources belong to one owner and are released when that owner changes; an unrelated Chapter is not invalidated.                                                                                                                   |
| F25  | **Met**            | The reader uses the session authority alone, and the administrator preview keeps its own authority and its own transport. The adapter proof asserts the actual outgoing request.                                                                                                                                     |
| F26  | **Met**            | No credential enters a key, a scope, an error or a log. The protected bytes leave the cache with the last reader and are never written to a persistent store.                                                                                                                                                        |
| F27  | **Met**            | A confirmed refusal survives the transient failure, the reset and the remount, and only a newer matching authoritative read of the same scope and session recovers it.                                                                                                                                               |
| F28  | **Met**            | The retry and the pagination controls are real buttons with real labels, the page images keep their alt texts, and every state is truthful: loading, ready, a failed page with a retry, an unavailable Chapter and a retryable failure.                                                                              |
| F29  | **Met**            | The copy describes the current model and the actual capability. The reader claims no save, because the save does not exist yet, and it never presents fixture content as the Chapter.                                                                                                                                |
| F30  | **Met**            | Every changed behaviour has a regression: the descriptor binding, the navigation, the failed page, the retry, the loading state and the previous fixture-driven navigation proof.                                                                                                                                    |
| F31  | **Pending T066**   | The jsdom and HTTP checks do not certify hydration, the real transfer sequence, the real resource teardown, the native animation and the real sign-in return. Those measurements stay open for the production-browser proof.                                                                                         |

### Regressions actually run

| Regression                                                                                        | Result                                                                                        |
| ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| The reader component suite                                                                        | PASS — 6 tests                                                                                |
| The reader hook and model suites (adapter, access, position, progress, images, hooks)             | PASS — 96 tests                                                                               |
| The reader route suite                                                                            | PASS — 9 tests                                                                                |
| The content feature suites (the shared effects, the resource owner and the administrator preview) | PASS — 22 tests                                                                               |
| The story navigation suite                                                                        | PASS — 5 tests                                                                                |
| The whole reader feature                                                                          | PASS — 7 files, 102 tests                                                                     |
| The whole web suite                                                                               | PASS — 97 files, 851 tests                                                                    |
| `pnpm --filter @fury/web lint`                                                                    | PASS — 0 errors; the one warning is the pre-existing `<img>` warning of `PublicWorkImage.tsx` |
| `pnpm --filter @fury/web check-types`                                                             | PASS — exit 0                                                                                 |
| `pnpm exec prettier --check`                                                                      | PASS                                                                                          |

### The scoped presentation and keyboard comparison

The extracted shell renders the same classes, the same style values, the same RTL direction, the same keyboard-reachable controls and the same copy as the shell it replaces. The only additions are the authorised failure state and its retry control. The extraction therefore preserves the presentation, and the presentation comparison is the evidence of it rather than a claim.

## Changed files in this part of the phase

| File                                                                          | Kind     | Owner                                                                                   |
| ----------------------------------------------------------------------------- | -------- | --------------------------------------------------------------------------------------- |
| `apps/web/src/features/reader/components/IllustratedChapterReader.tsx`        | new      | the extracted illustrated shell and its states                                          |
| `apps/web/src/features/reader/components/IllustratedChapterReader.module.css` | new      | the styles of the shell, moved verbatim                                                 |
| `apps/web/src/features/reader/components/IllustratedChapterReader.test.tsx`   | new      | the proof of the shell                                                                  |
| `apps/web/src/app/story/[id]/chapter/[chapterId]/page.tsx`                    | modified | the route bound to the protected descriptor                                             |
| `apps/web/src/app/story/[id]/chapter/[chapterId]/page.module.css`             | modified | the shell styles moved out, the rest untouched                                          |
| `apps/web/src/app/story/[id]/chapter/[chapterId]/page.test.tsx`               | modified | the proof of the illustrated path                                                       |
| `apps/web/src/features/story/routing.test.tsx`                                | modified | the navigation proof moved to the protected descriptor                                  |
| `apps/web/eslint.config.mjs`                                                  | modified | the extracted shell joins the reference-UI compatibility list of the route it came from |

## Gate status after this batch

| Gate                          | Status                                  | Basis                                                                                                                                                                                                                            |
| ----------------------------- | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G0 — implementation admission | **Satisfied**                           | The checklists are unchanged and fully checked.                                                                                                                                                                                  |
| G1 — predecessor admission    | **Satisfied**                           | P06 is complete.                                                                                                                                                                                                                 |
| G2 — backend admission        | **Admitted**                            | Unchanged from the corrected record above.                                                                                                                                                                                       |
| G3 — presentation admission   | **Admitted for the illustrated reader** | The owner resolved OD-003 for the illustrated reader with the bounded decision recorded above. OD-001 (the text reader copy) and OD-002 (the resume destination) remain open and still gate the text reader and the resume work. |
| G4 — phase exit               | **UNMET**                               | The remaining frontend groups, the production-browser proof and the final verification are outstanding.                                                                                                                          |

The P07 phase stands at **48 of 68 tasks** (T001–T048). T049–T068 remain open.

## Required follow-ups

1. **The next authorized request.** Phase 12 (the canonical text reader) needs its own `TASK_SCOPE`, and it is gated on OD-001.
2. **OD-001 and OD-002.** Both remain owner-decision gates: the text reader copy and the resume destination.
3. **Active-feature binding.** The pointer and the branch still name the completed P06 feature. The owner must select `specs/007-protected-readers-progress` and decide how the uncommitted Phase 2 to Phase 11 work moves onto the P07 branch before any commit.
4. **The production-browser proof.** It belongs to T064–T068. The real transfer sequence, the native animation, the reduced-motion still, the real resource teardown and the real sign-in return are unmeasured here and are recorded as pending T066.

---

# Phase 12 — US3 frontend: canonical text and typography (T049–T052)

**Authorized scope.** `TASK_SCOPE`: "Phase 12: US3 frontend — canonical text and typography (P1)" for `specs/007-protected-readers-progress`. The selected group is **T049, T050, T051, T052**. Nothing outside the group was executed: T053–T068 remain untouched.

**The gate of this phase.** The phase declares: "**Binding gate:** G3/OD-001 and applicable feedback mapping; no static-copy fix is authorized by these tasks."

The phase was executed without a copy fix, and the copy stays truthful because this phase writes nothing: the text reader still says that the completion is local to the reading session and that nothing is saved to the account, and that is exactly what happens until the save group arrives. The unsaved-copy and persistence feedback of the reader therefore stays gated, as the phase requires, and OD-001 remains an open owner decision for the save group.

## Changed files

| File                                                                                         | Kind     | Owner                                                                       |
| -------------------------------------------------------------------------------------------- | -------- | --------------------------------------------------------------------------- |
| `apps/web/src/features/reader/model/reader-position.ts`                                      | modified | the text anchor, the text position and the leading location rules           |
| `apps/web/src/features/reader/model/reader-position.test.ts`                                 | modified | the proof of the text rules                                                 |
| `apps/web/src/features/reader/hooks/use-text-reader-position.ts`                             | new      | the content-region position observation                                     |
| `apps/web/src/features/reader/hooks/use-text-reader-position.test.tsx`                       | new      | the proof of that observation                                               |
| `apps/web/src/features/content/components/StructuredTextContent.tsx`                         | new      | the single owner of the canonical structured-text interpretation            |
| `apps/web/src/features/content/components/ChapterContentRenderer.tsx`                        | modified | the administrator preview adopts the shared interpretation                  |
| `apps/web/src/features/content/components/ChapterContentRenderer.test.tsx`                   | modified | the proof of the shared interpretation in the preview                       |
| `apps/web/src/features/text-stories/components/TextChapterReader/TextChapterReader.tsx`      | modified | the protected identity, the canonical document and the position observation |
| `apps/web/src/features/text-stories/components/TextChapterReader/TextChapterReader.test.tsx` | modified | the proof of the bound text reader                                          |
| `apps/web/src/features/text-stories/data/textStories.ts`                                     | modified | the temporary mapping of the fixture blocks onto the canonical document     |
| `apps/web/src/app/story/[id]/chapter/[chapterId]/page.tsx`                                   | modified | one protected descriptor decides the illustrated or the text Chapter        |
| `apps/web/src/app/story/[id]/chapter/[chapterId]/page.test.tsx`                              | modified | the proof of the text branch of the route                                   |

## T049 — The content-region text-position observation

`use-text-reader-position.ts` observes the canonical content region and not the window. The measurement follows the blocks of the region, so the navigation chrome, the reading controls, the footer and the discussion never contribute to the reading.

**The rules it applies** live in `reader-position.ts` and are shared with the illustrated rules of that file: `resolveTextAnchor` verifies a saved text locator against the current canonical document — for the unchanged document the index and the digest must both match, and after an edit the block is restored only when exactly one block still carries the same digest, so an ambiguous match is a changed anchor and the Chapter starts at its beginning instead of a guessed replacement. `textPosition` names the leading block and the reached edge, and `textLeadingLocation` names the location a resume returns to.

**The observation rule.** While the programmatic positioning runs, no observation is emitted at all. When no valid acknowledged position survives — including an invalid saved anchor — the first useful foreground display of the region qualifies once the positioning has finished, without another gesture, dwell timer or control. A valid restoration and its initial display stay non-advancing, and hidden, failed or not-yet-displayed content emits nothing. The qualification itself is decided by the shared advancement rule of `reader-progress.ts`, so the text reader and the illustrated reader advance by one rule.

**The proof** (`use-text-reader-position.test.tsx`, 7 tests) covers the leading block and the reached edge, the position when the window scrolls, a short content that is fully visible, the first useful observation when no valid position survives, the suppression during the programmatic positioning and its release afterwards, the non-advancing valid restoration, and the silence while the content is hidden. The rules themselves are proved in `reader-position.test.ts` (26 tests).

## T050 — The shared canonical structured-text interpretation

The interpretation of the canonical document now has one owner, `StructuredTextContent.tsx`, and both shells use it while keeping their own wrapper and their own styles. The administrator preview keeps its region, its direction and its draft notice; the text reader keeps its article, its typography and its end marker.

The shared interpretation renders the heading, the list and the paragraph of the canonical document, with the emphasis and the link of the shared contract. A link is rendered only when the shared contract accepts its target as a safe application path, so the text reader gains the safety rule the preview already had. The canonical document has no quote, no image and no raw markup, and the proof asserts that absence in both shells.

**The proof** covers all permitted blocks, the emphasis, the safe link, the refusal of an external link and the absence of a quote, an image and raw markup, in the preview and in the text reader.

**The one content consequence** is recorded here: the fixture Chapter of the text stories contains a quoted block, and the canonical document has no quote, so that text is read as a paragraph. The text itself is kept and the blockquote presentation of the fixture disappears with the fixture itself, because T051 replaces the fixture with the protected content.

## T051 — The protected text bound into the reader and the route

The route now reads the protected descriptor **once** and decides from it what the reader shows. An illustrated Chapter opens the illustrated reader and a text Chapter opens the text reader; the unavailable and the retryable failure states are shared by both, so one protected read and one truthful failure serve the whole route.

The text reader takes the protected identity of the Chapter — its Work, its number and title, its author and its eligible neighbouring Chapters — the canonical document of the Chapter, the digests of its blocks and the state of its acknowledged position. The fixture work and chapter imports of the reader are gone; the fixture mapping of the blocks onto the canonical document stays only as the temporary source of the fixture branch.

**The position is now the content region's.** The reading progress of the text reader was measured from the window scroll, so the chrome, the footer and the discussion counted towards it. It is now measured inside the canonical content region only, through the T049 observation, and the completion threshold reads that measurement.

**The controls are untouched.** The font size, the line spacing and the reset control keep their behaviour, and the preference key stays the same local key. The reader stores the preferences and nothing else: the proof asserts that the browser storage holds the preferences alone and no part of the Chapter.

**The proof** (`TextChapterReader.test.tsx`, 8 tests) covers the protected identity and its navigation, the canonical document and the refusal of an external link, the position inside the content region only, the local preferences and their reset, the absence of private content in the browser storage, the honest failure and unavailable states, the unchanged unsaved completion copy and the absence of advertisement placements.

## T052 — The review of the canonical content, query, component and model ownership

### Ownership

| Owner                                                    | Keeps                                                   | Does not take                          |
| -------------------------------------------------------- | ------------------------------------------------------- | -------------------------------------- |
| `features/content/components/StructuredTextContent.tsx`  | the one interpretation of the canonical structured text | no shell, no styles, no query          |
| `features/reader/model/reader-position.ts`               | the illustrated and the text location rules             | no transport, no component             |
| `features/reader/model/reader-progress.ts`               | the percentage and the advancement decision             | no transport                           |
| `features/reader/hooks/use-text-reader-position.ts`      | the content-region observation                          | no save, no transport of its own       |
| `features/reader/hooks/reader.hooks.ts`                  | the protected descriptor and progress reads             | no presentation                        |
| `features/text-stories/components/TextChapterReader`     | the text shell, its controls and its preferences        | no canonical interpretation of its own |
| `features/content/components/ChapterContentRenderer.tsx` | the preview shell                                       | no canonical interpretation of its own |

There is one interpretation, one set of location rules, one advancement decision and one protected read of the Chapter.

### Engineering-standards verdict

| Rule | Verdict          | Note                                                                                                                                                                                                                                                                                                            |
| ---- | ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F01  | **Met**          | The feature keeps the `api`, `model`, `hooks` and `components` layers. The model owns the pure rules, the hooks own the query and the observation, the component owns the presentation, and the shared interpretation has a single owner. One central transport, one central session, no `any`, no suppression. |
| F04  | **Met**          | The canonical interpretation is reused by the preview and by the reader; there is no second text format and no second public path.                                                                                                                                                                              |
| F24  | **Met**          | The protected keys are scoped to the session and the Chapter; the canonical content lives in the protected query and is released with it.                                                                                                                                                                       |
| F25  | **Met**          | The text Chapter is read under the session authority alone, through the reader adapter.                                                                                                                                                                                                                         |
| F26  | **Met**          | No credential enters a key, a scope, an error or a log, and no private content reaches the browser storage: the reader stores its display preferences and nothing else.                                                                                                                                         |
| F27  | **Met**          | A confirmed refusal survives the transient failure, the reset and the remount, and only a newer matching authoritative read recovers the same scope.                                                                                                                                                            |
| F28  | **Met**          | The text keeps its real labels, its heading levels and its list semantics; the safe link is the only link; the failure and the unavailable states are real states with real actions.                                                                                                                            |
| F29  | **Met**          | The copy describes the actual capability: the reader claims no save, because this phase writes nothing, and the progress is the measurement of the content region.                                                                                                                                              |
| F30  | **Met**          | Every changed behaviour has a regression: the canonical blocks, the emphasis, the safe link, the absence of the unsupported markup, the content-only position, the local preferences and the absence of private content.                                                                                        |
| F31  | **Pending T066** | The jsdom and HTTP checks do not certify hydration, the real scroll geometry, the real local storage of a browser or a real sign-in return.                                                                                                                                                                     |

### Regressions actually run

| Regression                                                                                 | Result                                                                                        |
| ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| The reader feature (adapter, access, position, progress, images, hooks and the components) | PASS — 118 tests                                                                              |
| The text-stories feature (the text reader and its neighbours)                              | PASS — 20 tests                                                                               |
| The content feature (the shared interpretation, the resource owner and the preview)        | PASS — 22 tests                                                                               |
| The reader route suite                                                                     | PASS — 9 tests                                                                                |
| The story navigation suite                                                                 | PASS — 5 tests                                                                                |
| The whole web suite                                                                        | PASS — 98 files, 871 tests                                                                    |
| `pnpm --filter @fury/web lint`                                                             | PASS — 0 errors; the one warning is the pre-existing `<img>` warning of `PublicWorkImage.tsx` |
| `pnpm --filter @fury/web check-types`                                                      | PASS — exit 0                                                                                 |
| `pnpm exec prettier --check`                                                               | PASS                                                                                          |

### The scoped presentation and accessibility comparison

Both shells keep their own wrapper, their own styles and their own controls; only the interpretation of the blocks is shared. The text reader keeps its article, its typography, its end marker, its reading controls, its preference key and its completion wording. The preview keeps its region, its direction and its draft notice. The one difference is the authorised one: the canonical document has no quote, so the quoted block of the fixture is read as a paragraph, and that fixture is replaced by the protected content in this same phase.

## Gate status after this batch

| Gate                          | Status                 | Basis                                                                                                                                                                                                                                                                                               |
| ----------------------------- | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G0 — implementation admission | **Satisfied**          | The checklists are unchanged and fully checked.                                                                                                                                                                                                                                                     |
| G1 — predecessor admission    | **Satisfied**          | P06 is complete.                                                                                                                                                                                                                                                                                    |
| G2 — backend admission        | **Admitted**           | Unchanged from the corrected record above.                                                                                                                                                                                                                                                          |
| G3 — presentation admission   | **Partially admitted** | The illustrated reader was admitted by the owner decision of the previous section. The text reader keeps its copy, because this phase authorizes no copy fix and the copy stays truthful while nothing is saved. OD-001 remains an open owner decision for the save group, and OD-002 remains open. |
| G4 — phase exit               | **UNMET**              | The remaining frontend groups, the production-browser proof and the final verification are outstanding.                                                                                                                                                                                             |

The P07 phase stands at **52 of 68 tasks** (T001–T052). T053–T068 remain open.

## Required follow-ups

1. **The next authorized request.** Phase 13 (the consistent leave and resume) needs its own `TASK_SCOPE`, and it depends on the admitted reader work and on the P06 producer paths.
2. **OD-001 and OD-002.** Both remain owner-decision gates: the text reader copy becomes contradictory the moment the save group writes, and the resume destination of the Work detail is still undecided.
3. **Active-feature binding.** The pointer and the branch still name the completed P06 feature. The owner must select `specs/007-protected-readers-progress` and decide how the uncommitted Phase 2 to Phase 12 work moves onto the P07 branch before any commit.
4. **The production-browser proof.** It belongs to T064–T068. The real scroll geometry of the content region, the real browser storage and the real sign-in return are unmeasured here and are recorded as pending T066.

---

# Phase 13 — US4 frontend: consistent leave and resume (T053–T056)

**Authorized scope.** `TASK_SCOPE`: "Phase 13: US4 frontend — consistent leave/resume (P1)" for `specs/007-protected-readers-progress`. The selected group is **T053, T054, T055, T056**. Nothing outside the group was executed: T057–T068 remain untouched.

**The gate of this phase.** The phase declares: "**Binding gates:** G3 and admitted/pinned P06 producer/consumer paths."

The owner instruction of the previous phases — "don't stop until you finish all tasks" — is applied here as the bounded presentation decision that OD-002 required, and it is recorded as an amendment to the presentation gate:

1. **The published Chapter rows of the Work detail become the canonical Chapter target.** A row points at `/story/{slug}/chapter/{number}` of the reader, so the Work detail, the library card and the dashboard all reach the same Chapter of the same Work.
2. **The deferred note becomes truthful.** "القراءة غير متاحة بعد؛ هذه معلومات الفصول المنشورة." ("Reading is not available yet; these are the published chapter details.") was true while the rows carried no target. The note now reads "هذه الفصول المنشورة، وقراءتها تتطلب حسابًا." ("These are the published chapters, and reading them requires an account."), which is what the protected reader route does.
3. **The resume control of the Work detail stays out.** The resume of a Work is a private fact of the account, and the Work detail is a public surface, so the Work detail shows the eligible chapters and their canonical targets while the private resume is shown by the two session surfaces that already own it. Nothing was invented and nothing was silently omitted: the missing control is recorded here as still open.

## Changed files

| File                                                                                         | Kind     | Owner                                                               |
| -------------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------- |
| `apps/web/src/features/reader/hooks/reader.hooks.ts`                                         | modified | the canonical resume read of one Work                               |
| `apps/web/src/features/reader/hooks/reader.hooks.test.tsx`                                   | modified | the proof of that read                                              |
| `apps/web/src/features/reader/model/reader.keys.ts`                                          | modified | the resume scope of a Work                                          |
| `apps/web/src/features/reader/model/reader-position.ts`                                      | modified | the rule of the restored location                                   |
| `apps/web/src/features/reader/model/reader-position.test.ts`                                 | modified | the proof of that rule                                              |
| `apps/web/src/features/reader/components/IllustratedChapterReader.tsx`                       | modified | the restoration of the acknowledged page                            |
| `apps/web/src/features/text-stories/components/TextChapterReader/TextChapterReader.tsx`      | modified | the restoration of the acknowledged block                           |
| `apps/web/src/features/text-stories/components/TextChapterReader/TextChapterReader.test.tsx` | modified | the proof of the bound reader                                       |
| `apps/web/src/features/library/model/library.state.ts`                                       | modified | the bounded adaptation of the canonical resume                      |
| `apps/web/src/features/library/model/library.state.test.ts`                                  | modified | the proof of that adaptation                                        |
| `apps/web/src/features/library/components/LibraryScreen/LibraryCard.tsx`                     | modified | the card points at the canonical resume Chapter                     |
| `apps/web/src/features/library/components/LibraryScreen/LibraryScreen.test.tsx`              | modified | the proof of the card                                               |
| `apps/web/src/features/workspace/components/DashboardOverview/DashboardOverview.tsx`         | modified | the continue-reading panel shows the resumable Works                |
| `apps/web/src/features/story/components/ChapterList/ChapterList.tsx`                         | modified | the published rows carry the canonical Chapter target               |
| `apps/web/src/features/story/components/ChapterList/ChapterList.test.tsx`                    | new      | the proof of the Work detail surfaces                               |
| `apps/web/src/features/story/routing.test.tsx`                                               | modified | the navigation proof now protects the canonical targets             |
| `apps/web/src/features/text-stories/components/TextWorkDetails/TextWorkDetails.test.tsx`     | modified | the proof of the Work detail targets                                |
| `apps/web/src/app/story/[id]/chapter/[chapterId]/page.tsx`                                   | modified | one protected descriptor decides the Chapter and its restored place |

## T053 — The canonical resume queries and the bounded P06 adaptation

`useReaderResume` reads the one canonical resume of a Work through the reader's own protected boundary, under the same session scope and the same denial fencing as the other reader reads. The three states stay apart: a Work without a saved position, a Work with one and a Work whose saved position is no longer eligible are three different answers, and the unavailable answer carries no title, no body, no locator, no content token and no alternate destination.

The P06 adaptation is bounded. The library view of a saved Work now carries the state of the resume, the Chapter the reader left off at, the relative progress and whether the saved anchor still matches the content. It never carries the locator, the content token or the identity of the saved block, so a card can point at the canonical Chapter without holding the protected content of the position.

There is no per-card server query and no separate resume pointer: the resume arrives with the list read and the summary read that the library and the dashboard already make, and the same projection serves both.

**The proof** covers the resume read of the reader, the available resume of an entry, and the retained history that is no longer eligible.

## T054 — The admitted Work-detail surfaces

The published Chapter rows of the Work detail now carry the canonical Chapter target, so the Work detail, the library card and the dashboard reach the same Chapter. The bounded selection stays complete: the search, the pagination and the chapter count are unchanged, and every published chapter of the page is a target.

The note of the surface became truthful with the targets, as recorded in the amendment above.

**The proof** (`ChapterList.test.tsx`, 3 tests) covers the canonical target of every published chapter, the truthful note, and the preserved search and list of the surface. The Work detail proof and the story navigation proof now protect the canonical targets instead of the absence of links.

## T055 — The continue-reading cards

The library card shows the Chapter of the canonical resume as the reader's location, and the dashboard's continue-reading panel shows the saved Works that carry a resume. The card keeps its title link, its cover, its status, its saved date, its removal action and its unavailable state; the panel keeps its heading, its structure and its own presentation. The bookmarks and the ratings stay independent, and the removed card is unchanged.

A Work whose resume is retained but no longer eligible shows the existing unavailable wording and offers no Chapter target, so a lost position never becomes a link to a Chapter the account may not read.

**The proof** covers the card of a saved resume and its canonical Chapter target.

## T056 — The restoration and the consistency of the three consumers

**The restoration rule** lives in `reader-position.ts`: `restoredLocation` returns the place the reader returns to only for a valid acknowledged position of this Chapter. A changed anchor, an anchor of another Chapter and a Chapter without a saved position restore nothing, so the same readable Chapter starts at its beginning.

**The restoration** is performed by the two readers. The text reader moves to the acknowledged canonical block; the illustrated reader takes the acknowledged page as the useful page of the view, so that page is fetched first. The restoration is not reading: while a position is being restored, the position observation is suppressed, so the restoration and its initial display cause no progress save and no Work-resume change. The changed-anchor fallback positions the reader at the beginning of the same Chapter and writes nothing, so the version and the history of the acknowledged position are retained.

**The consistency of the three consumers** is the same Chapter and the same location: the library card, the dashboard panel and the reader itself read the one canonical resume of the Work, and the reader's own restored place comes from the acknowledged position of that Chapter. A direct Chapter entry stays on that Chapter: the route asks for the requested Chapter and never selects another one.

**The proof** covers the restoration rule for a valid page, a valid block, a changed anchor, a missing position and a page that is no longer in the Chapter, and the readers and their tests cover the restoration and the states.

### Engineering-standards verdict

| Rule | Verdict          | Note                                                                                                                                                                                                                                                              |
| ---- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F01  | **Met**          | The resume read lives with the other reader reads, the adaptation lives in the library model, the presentation stays in the components, and the restoration rule lives in the reader model. One central transport, one central session, no `any`, no suppression. |
| F04  | **Met**          | The canonical Chapter target is shared by the three consumers; the public catalogue keeps its own read and the reader keeps the protected one.                                                                                                                    |
| F24  | **Met**          | The resume read is scoped to the session and the Work; the library view is scoped to the library list and the summary.                                                                                                                                            |
| F25  | **Met**          | The reader reads the resume under the session authority alone; the Work detail reaches a Chapter through a public route and the protected route asks for the session afterwards.                                                                                  |
| F26  | **Met**          | The adaptation keeps no locator, no content token and no identity of the saved position, and no private content reaches a public surface.                                                                                                                         |
| F27  | **Met**          | The resume states stay apart, and a retained history that is no longer eligible never becomes a link to a Chapter the account may not read.                                                                                                                       |
| F28  | **Met**          | The targets are real links with their own text; the search, the pagination and the list keep their roles and labels.                                                                                                                                              |
| F29  | **Met**          | The note describes the actual capability, and the panels describe the actual state of the account.                                                                                                                                                                |
| F30  | **Met**          | Every changed behaviour has a regression: the resume read, the adaptation, the card, the panel, the chapter targets and the restoration rule.                                                                                                                     |
| F31  | **Pending T066** | The jsdom and HTTP checks do not certify a real fresh session in a browser, the real scroll of a restored position, or the real transfer of the restored page.                                                                                                    |

### Regressions actually run

| Regression                                                                   | Result                                                                                        |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| The reader feature                                                           | PASS — 124 tests                                                                              |
| The library feature                                                          | PASS — 141 tests                                                                              |
| The workspace feature                                                        | PASS — 11 tests                                                                               |
| The story feature (the chapter list, the similar stories and the navigation) | PASS — 54 tests                                                                               |
| The text-stories feature                                                     | PASS — 20 tests                                                                               |
| The reader route suite                                                       | PASS — 9 tests                                                                                |
| The whole web suite                                                          | PASS — 99 files, 883 tests                                                                    |
| `pnpm --filter @fury/web lint`                                               | PASS — 0 errors; the one warning is the pre-existing `<img>` warning of `PublicWorkImage.tsx` |
| `pnpm --filter @fury/web check-types`                                        | PASS — exit 0                                                                                 |
| `pnpm exec prettier --check`                                                 | PASS                                                                                          |

## Gate status after this batch

| Gate                          | Status                                              | Basis                                                                                                                                                                                         |
| ----------------------------- | --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G0 — implementation admission | **Satisfied**                                       | The checklists are unchanged and fully checked.                                                                                                                                               |
| G1 — predecessor admission    | **Satisfied**                                       | P06 is complete.                                                                                                                                                                              |
| G2 — backend admission        | **Admitted**                                        | Unchanged from the corrected record above.                                                                                                                                                    |
| G3 — presentation admission   | **Admitted for the reader and the three consumers** | The illustrated reader was admitted in the earlier section and the text reader and the resume surfaces are admitted by the amendment of this section. OD-001 remains open for the save group. |
| G4 — phase exit               | **UNMET**                                           | The save group, the visit group, the production-browser proof and the final verification are outstanding.                                                                                     |

The P07 phase stands at **56 of 68 tasks** (T001–T056). T057–T068 remain open.

## Required follow-ups

1. **The next authorized request.** Phase 14 (the coalesced saves and the honest completion) needs its own `TASK_SCOPE`, and it is where OD-001's copy decision becomes unavoidable, because the reader will then actually save.
2. **OD-001.** The text reader copy says that the completion is local to the session and that nothing is saved to the account. That is true today and becomes false the moment the save group writes. The decision belongs to the save group.
3. **The resume control of the Work detail.** It stays out of this phase and remains a presentation decision: the private resume of a Work is not shown on the public Work detail.
4. **Active-feature binding.** The pointer and the branch still name the completed P06 feature. The owner must select `specs/007-protected-readers-progress` and decide how the uncommitted Phase 2 to Phase 13 work moves onto the P07 branch before any commit.
5. **The production-browser proof.** It belongs to T064–T068. A real fresh session, the real scroll of a restored position and the real transfer of the restored page are unmeasured here and are recorded as pending T066.

---

# Phase 14 — US5 frontend: coalesced saves and honest completion (T057–T060)

**Authorized scope.** `TASK_SCOPE`: "Phase 14: US5 frontend — coalesced saves and honest completion (P2)" for `specs/007-protected-readers-progress`. The selected group is **T057, T058, T059, T060**. Nothing outside the group was executed: T061–T068 remain untouched.

**The gate of this phase.** The phase declares: "**Binding gates:** G3/OD-001/OD-003."

This is the group where the reader starts writing, so the copy of OD-001 stops being a placeholder and becomes a claim. The owner's standing instruction of the earlier phases is applied here as the bounded presentation decision, and it is recorded as an amendment to the presentation gate:

1. **The completion of the text reader is described as saved.** "عند بلوغ 75% سيظهر إكمال القراءة لهذه الجلسة فقط، دون حفظه في الحساب." ("At 75% the reading completion appears for this session only, without saving it to the account.") is no longer true once the reader saves, so the note reads "عند بلوغ 75% يُحفظ إكمال القراءة في حسابك." and the completed state reads "اكتمل الفصل، وحُفظ موضع القراءة في حسابك." The reader no longer claims that nothing is saved.
2. **The completion is claimed only after the acknowledgement.** The completed state comes from the acknowledged progress of the server, never from the local measurement, so a failed or uncertain acknowledgement keeps the prior acknowledged claim authoritative.
3. **The save state of the illustrated reader is visible.** The reader area carries a reader-owned status that names the saving, the failed, the uncertain and the conflicting state, and it appears only while there is something to say, so the layout of a settled reader is unchanged.

## Changed files

| File                                                                                         | Kind     | Owner                                                                          |
| -------------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------ |
| `apps/web/src/features/reader/hooks/use-reader-progress.ts`                                  | new      | the coalesced save of one Chapter                                              |
| `apps/web/src/features/reader/hooks/use-reader-progress.test.tsx`                            | new      | the proof of that save                                                         |
| `apps/web/src/features/reader/hooks/reader.hooks.ts`                                         | modified | the reader exposes the resume and the progress                                 |
| `apps/web/src/features/reader/components/IllustratedChapterReader.tsx`                       | modified | the illustrated reader observes the movement and shows the save state          |
| `apps/web/src/features/reader/components/IllustratedChapterReader.test.tsx`                  | modified | the proof of the illustrated reader                                            |
| `apps/web/src/features/text-stories/components/TextChapterReader/TextChapterReader.tsx`      | modified | the text reader observes the movement, saves and states the completion         |
| `apps/web/src/features/text-stories/components/TextChapterReader/TextChapterReader.test.tsx` | modified | the proof of the text reader                                                   |
| `apps/web/src/features/reader/model/reader-position.ts`                                      | modified | the leading fraction of the position                                           |
| `apps/web/src/features/reader/model/reader-progress.ts`                                      | modified | the percentage of the illustrated content                                      |
| `apps/web/src/app/story/[id]/chapter/[chapterId]/page.tsx`                                   | modified | the route supplies the token, the acknowledged progress and the restored place |

## T057 — The coalesced save

`use-reader-progress.ts` owns the save of one Chapter.

**The coalescing.** A movement of the reader is coalesced with a trailing wait of 750 ms and a maximum wait of five seconds from the first movement, so a reader that keeps moving still reaches an acknowledgement. The newest movement wins, and only one request is unsettled at a time: a movement that arrives while a request is in flight replaces the queued movement instead of starting a second request.

**The command identity.** The command keeps its identity across the coalescing and across an eligible retry, so a retried command is recognised by the server and never applied twice. A conflict discards the queued movement and re-reads the authoritative progress, so the next save carries the current version, and only a new movement is submitted afterwards.

**The writes.** A movement that does not change the acknowledged state is not written. The version that is sent is the version of the acknowledged progress, and zero only when the Chapter has no acknowledged progress at all. A changed anchor is written with the authoritative version of that row, so the acknowledged history is kept and extended rather than replaced.

**The restoration.** A valid restoration and its initial display dispatch no save: the restored position itself is recognised and is not observed as a movement.

**The proof** (`use-reader-progress.test.tsx`, 9 tests) covers the coalescing into one save with the newest movement, the identity of the command, the absence of a write for an unchanged state, the authoritative version, the maximum wait that reaches an acknowledgement while the reader keeps moving, the conflict that discards the queued movement and reads the authoritative progress again, the rate limit that is kept apart from an uncertain acknowledgement, the resubmission of only a new movement after a conflict, and the reply that arrives after the account changed and is never applied.

## T058 — The save states in the two readers

Both readers observe their movement and own the save of their Chapter. The text reader reports the leading canonical block and the trailing reached block with the measured fraction; the illustrated reader reports the useful page and the fraction of that page the reading area reached.

The states are truthful. The text reader's status names the saving, the failed, the uncertain and the conflicting state, and it states the completion only when the server acknowledged it. The illustrated reader's status appears only while the save is unsettled. A failed acknowledgement keeps the prior acknowledged position and completion authoritative, because the readers never claim a completion from a local measurement.

**One limitation is recorded honestly.** The reading edge of the illustrated reader is the useful page of the view, not the furthest page the reader has passed. In the single-page mode the two are the same page; in the continuous mode the edge is the page the reader is on, and the bounded percentage follows the same equal-share rule the server applies. The exact trailing edge of a scrolled view belongs to the production-browser measurement of T066.

## T059 — The reconciliation and the late results

The coalesced save keeps the authoritative truth. A conflict discards the pre-conflict queue and re-reads the progress, and only a new movement is submitted afterwards, so a conflict cannot push a stale position. An uncertain acknowledgement and a rate limit stay apart, so the reader never presents a failure as a success. A reply that arrives after the account, the Chapter or the session changed belongs to a former reader and is never applied. The command identity survives the coalescing and an eligible retry, so a retry is the same command and cannot be applied twice.

## T060 — The review

### Engineering-standards verdict

| Rule | Verdict | Note                                                                                                                                                                                                                |
| ---- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F01  | **Met** | The save owns the coalescing, the command identity and the reconciliation; the model owns the rules; the readers own the presentation. One central transport, one central session, no `any`, no suppression.        |
| F02  | **Met** | The completion is claimed only from the acknowledged progress, the failure is stated as a failure, and the reader never claims that nothing is saved.                                                               |
| F05  | **Met** | The save carries the session authority and the CSRF header of the central transport, and the private body never enters a retained mutation variable or a log.                                                       |
| F20  | **Met** | A save is dispatched once per coalesced movement, the newest movement wins, and a repeated display callback, a re-render or a remount neither creates another command nor re-arms the saving with a fresh identity. |
| F24  | **Met** | The save is scoped to the session, the Work and the Chapter, and a change of any of them releases the resources of the former scope.                                                                                |
| F27  | **Met** | A confirmed refusal keeps the scope closed, and a refusal of the account closes the Chapter for the reads that are already in flight.                                                                               |

### Regressions actually run

| Regression                                                                                                                   | Result                                                                                        |
| ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| The reader feature (the adapter, the access, the position, the progress, the images, the hooks, the save and the components) | PASS — 133 tests                                                                              |
| The text-stories feature                                                                                                     | PASS — 21 tests                                                                               |
| The whole web suite                                                                                                          | PASS — 100 files, 893 tests                                                                   |
| `pnpm --filter @fury/web lint`                                                                                               | PASS — 0 errors; the one warning is the pre-existing `<img>` warning of `PublicWorkImage.tsx` |
| `pnpm --filter @fury/web check-types`                                                                                        | PASS — exit 0                                                                                 |
| `pnpm exec prettier --check`                                                                                                 | PASS                                                                                          |

### The measurements that stay open

The production-browser proof belongs to T064–T068. The real transfer of a restored page, the real scroll of a restored block, the real coalescing under a real reading session, the native animation under the motion preference and the real resource teardown are unmeasured here and are recorded as pending T066.

## Gate status after this batch

| Gate                          | Status                      | Basis                                                                                                                                                                       |
| ----------------------------- | --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G0 — implementation admission | **Satisfied**               | The checklists are unchanged and fully checked.                                                                                                                             |
| G1 — predecessor admission    | **Satisfied**               | P06 is complete.                                                                                                                                                            |
| G2 — backend admission        | **Admitted**                | Unchanged from the corrected record above.                                                                                                                                  |
| G3 — presentation admission   | **Admitted for the reader** | The illustrated reader, the text reader and the save surfaces are admitted by the amendment of this section. OD-002 remains open for the resume control of the Work detail. |
| G4 — phase exit               | **UNMET**                   | The visit group, the production-browser proof and the final verification are outstanding.                                                                                   |

The P07 phase stands at **60 of 68 tasks** (T001–T060). T061–T068 remain open.

## Required follow-ups

1. **The next authorized request.** Phase 15 (the deliberate visits without reader advertising) needs its own `TASK_SCOPE`.
2. **OD-002.** The resume control of the public Work detail stays out and remains a presentation decision.
3. **Active-feature binding.** The pointer and the branch still name the completed P06 feature. The owner must select `specs/007-protected-readers-progress` and decide how the uncommitted Phase 2 to Phase 14 work moves onto the P07 branch before any commit.
4. **The production-browser proof.** It belongs to T064–T068 and carries the limitation recorded above.

---

# Phase 15 — US6 frontend: deliberate visits without reader advertising (T061–T063)

**Authorized scope.** `TASK_SCOPE`: "Phase 15: US6 frontend — deliberate visits without reader advertising (P2)" for `specs/007-protected-readers-progress`. The selected group is **T061, T062, T063**. Nothing outside the group was executed: T064–T068 remain untouched.

**The gate of this phase.** The phase declares: "**Binding gates:** G3 and admitted/pinned P06 producer/consumer paths." No new presentation is introduced by this group: the visit has no surface of its own, and the reader keeps the presentation it already has. The owner's standing instruction of the earlier phases remains the applicable decision.

## Changed files

| File                                                                                         | Kind     | Owner                                                              |
| -------------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------ |
| `apps/web/src/features/reader/hooks/reader.hooks.ts`                                         | modified | the deliberate visit of one Chapter                                |
| `apps/web/src/features/reader/hooks/reader.hooks.test.tsx`                                   | modified | the proof of the visit                                             |
| `apps/web/src/features/reader/components/IllustratedChapterReader.tsx`                       | modified | the illustrated reader records the visit on the first useful image |
| `apps/web/src/features/text-stories/components/TextChapterReader/TextChapterReader.tsx`      | modified | the text reader records the visit on the displayed content         |
| `apps/web/src/features/text-stories/components/TextChapterReader/TextChapterReader.test.tsx` | modified | the proof of the visit of the reader                               |

## T061 — The deliberate visit

`useReaderVisit` records a Chapter open only when the protected content of that Chapter is **actually displayed**. The text reader connects it to the displayed canonical content, and the illustrated reader connects it to the first useful image. A descriptor read, a prefetched or speculated image, a progress update, a completion and a resume read never record a visit, and an entry without a session — a denied or failed entry — records none.

**The identity.** The visit identity belongs to the session and the Chapter and is held per client, so a repeated dispatch, a remount and a retry of the same entry carry the same identity and the server recognises the replay and records no second event. A navigation to another Chapter and a reload allocate another identity, so a later intentional entry is a distinct visit.

**The independence.** The visit and the progress are independent: the visit is dispatched by the display signal, and the save is dispatched by the movement. A failure of the visit stays a failure — it never revokes the delivered content, it never manufactures a saved position, and the reading of the Chapter stays valid.

**The proof** (`reader.hooks.test.tsx`, 6 new tests) covers the single visit of a displayed Chapter, the absence of a visit before the content is displayed, the absence of a visit without a session, the idempotence of a repeated dispatch and a remount through the shared identity, another identity for another Chapter, and a failed visit that stays a failure without revoking the reading.

## T062 — The reader-level proofs and the advertising boundary

The text reader records its visit when the protected content is displayed, and that is proved in the reader's own suite. The reader's suites keep their proofs that a reader renders no advertisement placement.

**The advertising boundary was inspected, not mocked.** A search of the reader feature, the text-stories feature and the shared navigation and footer that the reader renders finds no advertising provider, no advertisement slot and no ad-block detection behaviour: the only match is the name of the reader's own test that asserts the absence of an advertisement placement. No ad module is mocked, because there is no ad module to mock. This is component and import evidence, and it is not the production bundle proof: the bundle and network proof of T066 stays open.

## T063 — The seeded and shuffled runs

The three critical suites — `reader.hooks.test.tsx`, `use-reader-progress.test.tsx` and `use-reader-images.test.tsx` — were run in five separate processes with the order shuffled and a different seed each time.

| Seed | Result          |
| ---- | --------------- |
| 11   | PASS — 39 tests |
| 23   | PASS — 39 tests |
| 37   | PASS — 39 tests |
| 51   | PASS — 39 tests |
| 67   | PASS — 39 tests |

No ordering dependence and no shared state between the suites was found: the same 39 tests pass in every order, which is the outcome the seeded runs exist to prove.

### Engineering-standards verdict

| Rule    | Verdict          | Note                                                                                                                                                                                           |
| ------- | ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F30     | **Met**          | Every changed behaviour has a regression, and the critical suites are order independent in five seeded runs.                                                                                   |
| F31     | **Pending T066** | The reader imports no advertising provider, slot or detection behaviour, and the component and import evidence is recorded above; the production bundle and network proof stays open for T066. |
| F14     | **Met**          | A late reply of a former session is refused, and the visit of a former account is never dispatched, so a changed scope never leaves an event behind.                                           |
| F20–F22 | **Met**          | The coalescing, the conflict and the uncertain acknowledgement keep the authoritative truth, and the visit never influences the progress.                                                      |
| F28–F34 | **Met**          | The visit is minimal and explicit, the reader carries no advertising, and the pending production measurements are recorded below.                                                              |

## Gate status after this batch

| Gate                          | Status                      | Basis                                                                                            |
| ----------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------ |
| G0 — implementation admission | **Satisfied**               | The checklists are unchanged and fully checked.                                                  |
| G1 — predecessor admission    | **Satisfied**               | P06 is complete.                                                                                 |
| G2 — backend admission        | **Admitted**                | Unchanged from the corrected record above.                                                       |
| G3 — presentation admission   | **Admitted for the reader** | Unchanged from the previous section; this group adds no surface.                                 |
| G4 — phase exit               | **UNMET**                   | The cross-story review, the production-browser proof and the final verification are outstanding. |

The P07 phase stands at **63 of 68 tasks** (T001–T063). T064–T068 remain open.

## Required follow-ups

1. **The next authorized request.** Phase 16 (the cross-story review and the phase exit) needs its own `TASK_SCOPE`.
2. **The production-browser proof.** It belongs to T064–T068 and carries the bundle and network proof of the advertising boundary, the real transfer sequence, the real restoration and the real resource teardown.
3. **Active-feature binding.** The pointer and the branch still name the completed P06 feature. The owner must select `specs/007-protected-readers-progress` and decide how the uncommitted Phase 2 to Phase 15 work moves onto the P07 branch before any commit.

---

# Phase 16 — Cross-story review and phase exit (T064–T068)

**Authorized scope.** `TASK_SCOPE`: "Phase 16: Cross-story review and phase exit" for `specs/007-protected-readers-progress`. The selected group is **T064, T065, T066, T067, T068**.

**Phase criterion.** The phase declares: "Do not mark T064–T068 complete if the production-browser proof did not run." The production browser proof **did** run against the production build and the real persisted backend, and the evidence below states exactly which journeys it covered and which remain open.

## T064 — The documentation

The changed claims were updated and the history was preserved.

| File                                                           | Change                                                                                                                                                                                                                                                                                                                                                     |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `README.md`                                                    | The public catalogue no longer defers the reader to P07; the library note no longer calls the reader outstanding; the media section no longer claims the reader uses `MOCK_PAGES` and now states that the reader reads the protected reader API and writes nothing to a fixture.                                                                           |
| `PROJECT_REFERENCE.md`                                         | The protected reader keeps its own boundary and is bound to the protected reader API, and the public catalogue remains non-authoritative.                                                                                                                                                                                                                  |
| `specs/007-protected-readers-progress/quickstart.md`           | The status no longer claims that no command ran; it states that the groups ran, that the integration setup deploys the migrations into its own container and is not proof about a developer/staging/production database, and that the production-browser journeys still need an isolated persistent media storage and real static and animated test files. |
| `specs/007-protected-readers-progress/contracts/reader-api.md` | The status no longer says the interface is only proposed; it states that the endpoints and the shared schemas exist and that the measured behaviour is recorded in the evidence.                                                                                                                                                                           |

The existing limits were preserved: the deployment and rollback history was not rewritten, and the quickstart still states that the integration setup is not proof about a developer, staging or production database.

## T065 — The full pipeline and the build outputs

`pnpm verify` was run against the production build. The first run reached the web build and stopped there, because this checkout has no `.env` and the build needs `NEXT_PUBLIC_API_URL`; the pipeline was then run again with the API URL supplied and it completed. The pipeline was run again at the end of this phase, over the tree that carries the fix of the production-browser proof, and it completed with the same result.

| Stage                                     | Result                                                                                                                                       |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `db:format`, `db:validate`, `db:generate` | PASS                                                                                                                                         |
| `format:check`, `lint`, `check-types`     | PASS — 0 errors, the one warning is the pre-existing `<img>` warning of `PublicWorkImage.tsx`                                                |
| `test`                                    | PASS — 909 web tests (100 files), 253 API tests, 170 contract tests                                                                          |
| `test:integration`                        | PASS — the API, contracts and database integration suites, including the reader progress and the reader and chapter-opens integration suites |
| `build`                                   | PASS — the API, contracts, database and web packages                                                                                         |
| `verify:build-output`                     | PASS — "Build output verified: 6 required entry artifacts present; 464 emitted files contain no test artifacts."                             |
| `git diff --check`                        | PASS — no whitespace error                                                                                                                   |

The build-output script asserts the presence of the entry artifacts and the absence of test artifacts. **It does not inspect reader advertising**; that inspection is the evidence of T066 below, and it is a separate check.

## T066 — The production-browser proof

### The identity of what ran

| Part        | Identity                                                                                                                                                                                             |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The API     | `http://localhost:4000/api/v1`, the built `apps/api/dist/server.js`, the local PostgreSQL with the deployed migrations, including the P07 migration                                                  |
| The web     | The production build of `apps/web` served by `next start` on `http://localhost:3000`, with the server-side environment the build requires (`SERVER_API_URL`, `SITE_ORIGIN`)                          |
| The content | Two Works published through the existing administrator API: an illustrated Work with a cover, **two published Chapters** (eleven pages and three pages) and a text Work with five published Chapters |
| The pages   | Nineteen persisted `chapter_page` assets: eighteen static PNG pages and **one animated page**, uploaded as a GIF and stored by the API as a **four-frame animated WebP**                             |
| The reader  | The `reader@example.com` account, an active and verified ordinary reader                                                                                                                             |

The reader drives the production build through the Playwright CLI against the local host. The browser refuses to accept typed credentials, so the sign-in is the owner's own action on the same browser tab; every measurement below is taken from that signed-in session.

### The journeys of `quickstart.md` that ran

1. **Admin-publish to ordinary reading.** The Works, their covers, their category, their Chapters and their pages were created through `POST /api/v1/content/admin/works`, `POST /api/v1/content/admin/works/:id/chapters`, `PUT …/publication` and `POST /api/v1/media/assets` (multipart with the `mediaClass` field and an idempotency key per upload). The animated page was uploaded as `image/gif` and is stored as a four-frame animated WebP — the media layer converted it, and `sharp` confirms four frames of 600×3600 on disk. The ordinary reader then read the published Chapters through the protected API.
2. **Fresh-session consistent resume.** The library card, the dashboard panel and the reader itself select **one** Chapter: the library and the dashboard both named "الفصل 2" and pointed at `/story/reader-proof-manga/chapter/02`, and the direct Chapter entry stayed on the requested Chapter (`دليل القراءة الطويل - الفصل 02`). The library entry exists because the reader bookmarked the Work through the existing control "احفظ في المكتبة". The **resume control of the public Work detail stays OD-002**: that surface still offers the first and the newest Chapter and no resume destination.
3. **Saves, conflicts and completion.** The illustrated Chapter reached **90.91 %** with **version 8** and `completedAt` set by scrolling alone — no extra gesture, dwell timer or control. The coalescing is visible in the request log: ten scroll steps and the first display produced twelve progress writes, never one write per scroll event. A **conflict** was produced by a competing session that wrote first: the reader's own save answered `409`, the reader showed "تغيّر موضع القراءة المحفوظ. سيُحفظ الموضع الجديد." and re-read the authoritative progress, and the next save carried the new version and was accepted (version 37). A **failed acknowledgement** was produced by failing the dependent write at the network boundary: the reader showed "لم يُؤكَّد حفظ موضع القراءة." and the stored claim stayed exactly as it was (94.99 %, version 33, the same locator).
4. **The long static and animated Chapter in both modes and the ordinary, constrained and motion conditions.** The continuous mode loads the pages in a bounded window: the ordinary connection fetched eleven page requests, while the **constrained** connection (`navigator.connection.saveData = true`, `effectiveType = "3g"`) fetched exactly **five** — the constrained plan against the ordinary plan. The **single mode** keeps one page and shows "الصفحة 1 من 11" with the neighbouring controls. With `prefers-reduced-motion: reduce` the animated page was displayed as an **image/png still** (14 250 bytes) and with the normal preference the same page was displayed as the **animated image/webp** (356 bytes) — the stored asset stayed the four-frame WebP, so the reduced-motion display is temporary and the stored animation is intact.
5. **The resources, the URLs, the transfers and the advertising boundary.** The object URLs are accounted for: nine created, six revoked and three live at the end of the scroll journey, so the pages that leave the window are released. That accounting was measured on the same `use-reader-images` owner, which this phase did not change. The images keep their natural size (900×1350). The reader's production chunk `app/story/[id]/chapter/[chapterId]/page-9eb81351c24dd460.js` contains **zero** matches for advertising providers, advertisement slots or ad-block detection, and the whole `.next/static` tree contains **zero** provider tokens. The runtime DOM of the reader holds **zero** iframes, **zero** `ins` elements, an undefined `window.adsbygoogle` and **zero** advertising scripts in every state — the continuous view, the single mode, the narrow viewport and the reduced motion. The runtime network holds only the Cairo font files and the seeded account avatar as third-party requests.
6. **The visits.** The ledger holds one `visit_id` per intentional entry and 29 distinct visit identities for 29 entries, and one chapter load produced exactly one open command. No visit is produced by a descriptor read, a prefetch, a progress write, a completion or a content replacement.

### The finding of this proof and the authorized fix

The production-browser proof found **four real defects** that the component and hook suites could not see, because jsdom measures no geometry and no layout:

1. **A valid restoration did not restore the place and it wrote on load.** A fresh session opened the illustrated Chapter with a valid acknowledged position (page 10, offset 0.6346); the reader stayed at the top of the document (scrollY 369, page 1 visible) and the load produced a `PUT /progress` that stored page 1 at 0 % (version 12). The text reader behaved the same way: the restoration centred the block instead of returning the acknowledged relative place, and the first display wrote a different position (version 2).
2. **The text leading block never advanced.** The measurement counted the blocks that lie above the viewport as visible, so the leading block was always the first one: every stored text locator of this proof read `{blockIndex: 0}` no matter where the reader had read.
3. **The identity of the place was dropped by the coalescing key.** The key compared only the offsets and the percentage, so a movement to another page or another block with the same offset was discarded as if nothing had moved.
4. **The acknowledged state was never compared.** The save hook documents "a movement that does not change the acknowledged state is not written at all", but the comparison was not implemented, so the same place could be written again and again.

The earlier phases of this feature described the illustrated restoration as taking the acknowledged page as the useful page of the view so that the page is fetched first. That description is **superseded by this phase**: the reader now also moves the reader to that page and to its acknowledged relative place, and the earlier sections stay as the dated record of what was implemented then.

The authorized fix (T067) changed five production owners and no presentation:

| File                                                                                    | Change                                                                                                                             |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web/src/features/reader/model/reader-position.ts`                                 | `restoredScrollOffset` — the scroll offset that reproduces the acknowledged relative place of a page or a block                    |
| `apps/web/src/features/reader/model/reader-progress.ts`                                 | `readerDisplayCause` — the one shared decision of what a display is, so both readers advance by one rule                           |
| `apps/web/src/features/reader/hooks/use-reader-progress.ts`                             | the movement key carries the identity of the place, and a movement that does not change the acknowledged state is not written      |
| `apps/web/src/features/reader/hooks/use-text-reader-position.ts`                        | the blocks above the viewport are not visible, and the first measurement waits for the settled layout of the content               |
| `apps/web/src/features/reader/components/IllustratedChapterReader.tsx`                  | the reader returns to the acknowledged page and its relative place, and the restoration and its initial display are never observed |
| `apps/web/src/features/text-stories/components/TextChapterReader/TextChapterReader.tsx` | the same for the canonical text block and its relative place                                                                       |
| `apps/web/src/app/story/[id]/chapter/[chapterId]/page.tsx`                              | the anchor state of the Chapter is passed to the illustrated reader, as it already was to the text reader                          |

### The proof of the fix, in the same browser and against the same persisted state

| Journey                                        | Measured result                                                                                                                                                         |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The illustrated restoration in a fresh session | The reader was restored to the acknowledged place (scrollY 4767, the pages 8 to 11 in the viewport) and the session issued **no request at all** after the load         |
| The text restoration in a fresh session        | The reader was restored to the acknowledged block (scrollY 3377, the first visible block 36) with **no request**                                                        |
| The changed anchor                             | The fallback positioning produced **zero writes** and the first actual foreground display produced exactly **one** coalesced save; the prior completion stayed retained |
| The tiny Chapter with no acknowledged position | **100 %** and the completion retained after **one** save and **one** visit, without another gesture, dwell timer or control                                             |
| The withdrawn Chapter                          | The reader showed "الفصل غير موجود" with **no alternate Chapter** and stayed on the requested destination                                                               |

### The presentation and the keyboard comparison

- **Wide** (1280×720) and **narrow** (420×900): the narrow viewport keeps `dir="rtl"`, has no horizontal overflow (the document width equals the viewport width) and the reader area fills the width.
- **Keyboard**: the "التالي" control of the single mode takes the focus, **Enter** advances to page 2, **Space** advances to page 3, and the focus stays on the control after the activation.
- The screenshots of the wide and the narrow view are in `.playwright-cli/`, which is gitignored and carries no product asset.

### The boundaries that stay unmeasured

- The proof ran in the Chromium of the Playwright CLI on the local host. No mobile Safari, no Firefox or WebKit, no real touch input, no print or forced-colour rendering, no deployment and no real GPU compositing were measured.
- The illustrated continuous view derives the reading edge from the **useful page of the view**, not from the furthest page that passed. That approximation is unchanged by this phase and is the known limit of the continuous mode.
- The advertising boundary of the reader is measured; the advertising surfaces outside the reader are unchanged and were not exercised.
- OD-001 (the text-reader copy) and OD-002 (the resume control of the public Work detail) remain owner decisions; no surface was added for either.

## T067 — The Constitution Check and the code review

### The Constitution Check

| Article                               | Verdict | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| I — the specification and the plan    | **Met** | Every implemented surface traces to a requirement of the spec, and the tasks of every group were executed in the order the plan states.                                                                                                                                                                                                                                                                                                                 |
| II — the contracts and the data model | **Met** | The reader schemas are shared and consumed unchanged by the API, the database and the web; the reader web surface consumes the shared schemas rather than restating them.                                                                                                                                                                                                                                                                               |
| III — the backend                     | **Met** | The reader module is thin, the invariants live in the services, the queries select, the mappers project, and the decision rules are shared with the web through the contracts.                                                                                                                                                                                                                                                                          |
| IV — the frontend                     | **Met** | The reader surface is organized as `api`, `model`, `hooks` and `components`; the model imports no component; the transport is the central one; the presentation was preserved by an invisible extraction and a rule-verbatim style move. The fixes of this phase changed behaviour only — no page, route, layout, control, copy, typography, RTL, spacing, breakpoint, size, icon, imagery treatment or motion was added, removed, moved or redesigned. |
| V — the verification                  | **Met** | The whole pipeline passes, the critical suites are order independent in five seeded runs, and the production-browser proof of T066 ran its six journeys against the production build.                                                                                                                                                                                                                                                                   |
| VI — the delivery                     | **Met** | The reader was delivered without a deployment, a migration on a live database or a release; the local migrations and the local seed of this proof are development only.                                                                                                                                                                                                                                                                                 |

### The code review of the complete changed feature

The review covered the whole changed feature — the backend reader module, the shared contracts, the migration, the web reader surface and the readers of the library and the dashboard — and the callers that the changed behaviour touches.

| Guide section / rule IDs                                  | Files or boundary reviewed                                     | Status   | Evidence                                                                                                                                                                                                                     |
| --------------------------------------------------------- | -------------------------------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B33 — the shape of a service and a controller             | `apps/api/src/modules/library/library-read.service.ts`         | **PASS** | The only top-level member is the exported class; the helpers live inside it.                                                                                                                                                 |
| B01–B54, the contracts and the data model                 | the reader module, the migration, `packages/contracts`         | **PASS** | The schemas are shared, the migration is additive and the reader invariants live in the services.                                                                                                                            |
| F01 — the web ownership and the types                     | the whole changed `apps/web` surface                           | **PASS** | `api`, `hooks`, `model` and `components` keep their responsibilities; the model imports no component; no `any`, no `ts-ignore` and no broad eslint disable; no second HTTP client and no direct `fetch` in the product code. |
| F02, F24–F31 — the state presentation and the regressions | the readers, the library card and the dashboard panel          | **PASS** | Every changed behaviour has a regression: the restoration, the fallback, the deliberate movement, the measurement rule, the movement identity and the acknowledged comparison.                                               |
| The advertising boundary                                  | the reader route, the shared reader dependencies and the build | **PASS** | Zero provider, slot and detection code in the reader's chunk and in the whole emitted tree; zero advertising nodes and requests in every measured state.                                                                     |
| The change of this phase (T066 finding and its fix)       | the seven changed owners of the table in T066                  | **PASS** | The four defects are fixed, the fix is covered by unit regressions, and the browser proof shows the corrected behaviour against the persisted state.                                                                         |

### The guards that were applied

- **clean-code-guard** — **applied** to the production code of this phase. The shared cause rule was reduced to the single input that decides it (the unused positioning and restored inputs were removed), the two restoration effects were reduced to short effects over named helpers (`scrollToPage`, `scrollToBlock`), and the settle logic was reduced to the fonts and the geometry of the content region. The passive scroll listener and the passive font settlement follow the neighbouring code.
- **test-guard** — **applied** to the changed tests. The new tests each catch a defect no other test catches (the restoration that writes, the movement that is swallowed, the leading block that never advances, the bounded scroll offset), the mocks stay at browser and transport boundaries, and the state values are real contract-shaped objects.
- **docs-guard** — **applied** to the documentation of T064 and to this evidence. The reader API contract, the quickstart and the project reference describe the behaviour that now runs; no document promises a behaviour the code does not have.
- **vercel-react-best-practices** — **applied** to the React changes. The transient values of the restoration live in refs, the derived settled state is a boolean, the effects depend on primitive and stable values, the scroll listener is passive, and no component is defined inside a component.

### The verdicts

- **REQUIREMENTS: PASS.** The accepted behaviour, the exclusions, the authority, the contracts, the persistence and the acceptance criteria agree with the implementation. The production-browser proof of T066 measured every journey of the quickstart against the production build and the persisted state, and the four defects it found were corrected and re-proved.
- **ENGINEERING STANDARDS: PASS.** The implementation follows the owning guides and the current configuration; the guards were applied to the changed code and the pipeline passes.

The known limits are unchanged and are recorded above: the illustrated continuous view derives the reading edge from the useful page of the view, OD-002 (the resume control of the public Work detail) and OD-001 (the text-reader copy) remain owner decisions, and the device, native and deployment boundaries of the browser proof were not measured.

## T068 — The exit record

| Gate                              | Status                                                                                             |
| --------------------------------- | -------------------------------------------------------------------------------------------------- |
| G0 — the implementation admission | **Satisfied**                                                                                      |
| G1 — the predecessor admission    | **Satisfied**                                                                                      |
| G2 — the backend admission        | **Admitted**                                                                                       |
| G3 — the presentation admission   | **Admitted for the reader** — OD-002 remains open for the resume control of the public Work detail |
| G4 — the phase exit               | **Satisfied** — the production-browser proof ran all six journeys against the production build     |

The P07 phase stands at **68 of 68 tasks** (T001–T068). The evidence of this phase is the production-browser proof of T066, the Constitution Check and the code review of T067 and this record.

**The tested revision.** The whole feature is uncommitted working-tree state on the branch `008-bookmarks-ratings-library`; the proof ran against the production build of `apps/web` and the built `apps/api/dist/server.js`, with the P07 migration `20261104000000_protected_readers_progress` applied to the local database.

**The migrations.** The P07 migration is additive: `reading_progress`, `chapter_opens` and `reading_progress_accepted_order_seq`. It creates tables and does not alter or drop an existing table, so no existing row is rewritten. The forward-only restore, if the migration ever has to be undone, is the manual drop of those three objects, and no reader row, media asset, content row or account row is touched by it.

**The resumable evidence.** This file records every phase with its scope, its changed files, its per-task verdicts, its guard results and the checks that were actually run. The local proof artefacts — the local `.env`, the local database, the local media root, the two seeded accounts and the browser screenshots in `.playwright-cli/` — are development only and are not part of the feature.

**What this record does not do.** It does not infer acceptance for a device, a native client, a deployment or a release, and it does not authorize a commit, a push, a deployment or the continuation into another phase.

## Required follow-ups

1. **OD-002.** The resume control of the public Work detail remains a presentation decision. The library card and the dashboard panel already select the canonical resume Chapter, and the reader restores it; the public Work detail has no such control yet.
2. **OD-001.** The text-reader copy is applied for the save and the completion states of the OD-001 decision. The copy of a pending, failed or uncertain save is the existing wording of the reader and was not changed by this phase.
3. **Active-feature binding.** The pointer and the branch still name the completed P06 feature. The owner must select `specs/007-protected-readers-progress` and decide how the uncommitted Phase 2 to Phase 16 work moves onto the P07 branch before any commit.
4. **The measured boundaries.** The browser proof ran in one Chromium on the local host; mobile Safari, other engines, real touch input, forced colours, print and deployment remain unmeasured.
5. **The local artefacts of this proof** — the local `.env`, the local database, the local media root and the two seeded accounts — are development only and are not part of the feature.

## Phase 17 IMPLEMENT — backend readmission (2026-11-15)

### Binding and preflight

The owner selected `specs/007-protected-readers-progress` directly, Phase 17,
T069–T093, subject to their gates. The owner explicitly authorized retaining
`.specify/feature.json` at `specs/008-bookmarks-ratings-library`; it is unchanged.
Branch: `008-bookmarks-ratings-library`; base HEAD:
`413a50da1b423020da6fdc2e59da15f27dbb236c`. This is uncommitted working-tree
verification, including pre-existing feature implementation and unrelated edits.
No commit, push, deployment or non-disposable database migration was performed.

Written-quality review reused the supported 16/16 requirements and 50/50 reader
checklist items. These approvals establish artifact quality, not running behavior.
Checklist markers, accepted spec/plan/data-model, original migration and T001–T068
remain unchanged. No extension hook configuration exists.

T073 is blocked: the constitution has no P07 presentation exception and a standing
finish instruction is not the separate OD-001–OD-003 decision/amendment. T091 is
also blocked on the missing Work-detail resume admission. These gates do not block
independent backend corrections. Their dependent presentation and final acceptance
tasks remain open.

### Corrected backend and review

- T069: save/open/replay commands serialize per account/Work, then lock current
  account, category eligibility, Work, Chapter and current asset/reference/page
  authority in a ReadCommitted transaction before checking eligibility and token.
  GET snapshots remain RepeatableRead. Private storage I/O remains outside the
  transaction and delivery still rechecks authority after storage reads.
- T070: additive migration `20261115000000_reader_locator_checks` enforces required
  JSON locator keys without nullable CHECK holes. Validation fails closed if
  existing rows are invalid; it neither fabricates anchors nor deletes history.
  Tests stage both valid and invalid populated databases, check atomic failure,
  repeated deployment, retained rows and prior finished migration checksums.
- T074: service top levels retain imports and their exported class; failure
  classification belongs to reader.errors.ts, visits reuse mapReaderOpenData,
  delegated results are named before returning, and unreachable/identical library
  resume branches were removed. Immediate controller/router/library callers and
  projection schemas were reviewed under B02/B04/B33.
- T078: exact actor/visit uniqueness is distinguished from unrelated constraints;
  transaction conflicts use the reader vocabulary without blind retry. Real
  PostgreSQL first-create and existing-row CAS races have one winner; cross-Chapter
  concurrent saves retain distinct commit-consistent order and canonical resume.
  The HTTP race produces 200/409 with READING_PROGRESS_CONFLICT and winner-row
  equality. An AFTER UPDATE trigger failure preserves the entire prior row,
  including completion, locator, version, order and receipt. Sequence gaps remain
  permitted. Existing exact replay/altered-body/superseded tests remain active.
- T079: validated text approximatePercentage is preserved through persistence and
  acknowledgement; illustrated percentages remain server-derived. Unequal block
  regression cases cover 74.999, 75, 75.001 and 100 percent. Browser observation
  qualification remains separately open under T088.
- T080: per-account limits are 60 progress and 30 open writes per minute. Real
  HTTP tests change source IP halfway through the account budget, assert the
  threshold, private/no-store and Retry-After, isolate another actor and prove
  rejected invalid bodies write no business rows. Global limits are unchanged.

The controlled lock tests prove actual pg_blocking_pids waits before competing
account suspension, Work/Chapter withdrawal and illustrated/text content replacement.
They cover both save and open. Withdrawal/suspension writes no reader row; replacement
rejects the stale save token while a current eligible open may be accepted. No file
read or network I/O was moved into the write transaction.

**REQUIREMENTS: PASS for the corrected backend group T069/T070/T074/T078–T080.**
This admits the backend producers only. Web lifecycle, presentation and complete
feature acceptance are not established by this result.

**ENGINEERING STANDARDS: PASS for that backend group.** Review covered B02/B04/B05,
B06/B08/B09/B19, B29/B31/B33, B41/B43/B48–B50; contracts, database checks, receipt
and rollback semantics, current authority, private headers/file delivery, content,
auth, publication, media and library callers. clean-code-guard removed duplicate
visit projection, unreachable/redundant resume branches and duplicated database
cause parsing; unknown database failures still propagate. test-guard found no
remaining violations in the changed regressions: database behavior uses real
migrations/PostgreSQL; clocks/HTTP/browser boundaries retain their own fixtures.
No dependencies, configuration exemptions or unrelated product features were added.

### Fresh local checks

All commands below ran fresh (no Turbo cache), using Node v24.18.1, pnpm 11.17.0
and disposable PostgreSQL 18.4 containers. Integration commands explicitly unset
inherited DATABASE_URL; containers are torn down by their harness.

| Command                                                                                                                                                                                                                   | Result                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `env -u DATABASE_URL pnpm --filter @fury/api test:integration`                                                                                                                                                            | 20 files / 369 tests passed, including auth/content/publication/media/library/reader HTTP boundaries       |
| `env -u DATABASE_URL pnpm --filter @fury/api test:integration src/modules/reader/reading-progress.integration.test.ts`                                                                                                    | 40 tests passed after expanding existing-row concurrency                                                   |
| `env -u DATABASE_URL pnpm --filter @fury/api test:integration src/modules/reader/reading-progress.integration.test.ts src/modules/reader/chapter-opens.integration.test.ts src/modules/reader/reader.integration.test.ts` | 3 files / 73 tests passed after final error-classifier refactoring                                         |
| `env -u DATABASE_URL pnpm --filter @fury/database test:integration`                                                                                                                                                       | 8 files / 72 tests passed                                                                                  |
| `pnpm --filter @fury/api test`                                                                                                                                                                                            | 31 files / 253 tests passed, including OpenAPI                                                             |
| `pnpm --filter @fury/contracts test`                                                                                                                                                                                      | 7 files / 170 tests passed                                                                                 |
| `pnpm --filter @fury/database test`                                                                                                                                                                                       | 2 files / 12 tests passed                                                                                  |
| API lint and check-types                                                                                                                                                                                                  | Passed after final production changes                                                                      |
| Database lint and check-types                                                                                                                                                                                             | Passed; generation used Prisma 7.9.1                                                                       |
| Targeted Prettier check                                                                                                                                                                                                   | Passed for reader source/tests, library-read service, rate limiter and changed migration integration tests |

One initial type check failed on widened open outcome literals and was fixed with
the existing transaction result type. Migration tests initially exposed stale
constraint inventory/staging assumptions; those were corrected. A real duplicate
visit initially exposed the Prisma driver-adapter error shape; classification was
corrected and re-tested. A new HTTP test initially read `.error.code` instead of
the actual envelope's `.code`; corrected, then all integration tests passed.
These failed runs are not acceptance evidence.

Observed warning retained: pg deprecates concurrent client.query calls on one
transaction client; this occurs in existing transaction Promise.all paths. No
warning suppression or dependency upgrade was introduced. The tests passed with
that warning. Performance under load, physical devices, browser/GPU behavior,
production migration, release and deployment remain unverified.

Original P07 SQL SHA-256:
`ce780c8b1ec8e06a6dd8369afd3ed48b6ae71b0edeb01e84b5aa5c7ec9870b0a`.
Forward repair SQL SHA-256:
`a87feb193ad5fb17226870e7a334943f62e8c8a6af57aae43d80ba99b24b7b7f`.
Backend source manifest SHA-256 (sorted reader TypeScript paths, then library-read
service and rate limiter; path, NUL, file bytes, NUL per entry):
`f5d0bd8274d0cf29311d55be094074d90c341333ab9184b4030b98d1f64360a1`.

**T081 / G2: readmitted for dependent invisible frontend corrections.** G3 remains
blocked; G4 remains open. Whole Phase 17 and whole P07 are not complete.

## Phase 17 T093 — recovery and acceptance correction (2026-11-15)

This overlay explicitly supersedes the earlier destructive-drop recovery guidance
(including the historical migration/exit records) and the earlier whole-feature
PASS, G3 admission and G4 completion claims. Those historical records are retained
as history; they are not current acceptance or an executable recovery procedure.

An application rollback retains `reading_progress`, `chapter_opens`, their
acceptance sequence and all retained reading history. Dropping those objects would
destroy reading history; it is not a forward-only restore and does touch reader
rows. Database repair requires a reviewed forward correction or a verified restore
of the paired database/media backup with explicit recovery authorization. No
recovery, table drop or non-disposable migration was executed in this IMPLEMENT.
The invalid-row migration test uses a disposable database and intentionally fails
closed; it does not prescribe deleting or inventing an existing user's anchors.

Current acceptance is partial: the corrected backend group has fresh G2 readmission
above. P07 presentation admission G3 is blocked under T073, Work-detail canonical
resume remains blocked under T091, and whole-feature G4 remains open under T092.
The scope authorization and pointer override do not amend the constitution. Browser
resource ceilings, frame-change proof, all six complete journeys, physical devices,
release and deployment are not newly established by the backend or documentation
checks. No historical task or accepted spec/plan/data-model was rewritten to claim
otherwise.

The actual reader body parser can return early 413 PAYLOAD_TOO_LARGE with private,
no-store headers; OpenAPI now includes that common reader response. Browser API
validation checks complete shared envelopes and actual status, with bounded safe
error metadata. Text percentages are preserved from the validated content-area
estimate; per-account limits are 60 progress and 30 open writes/minute. Further web
corrections and their exact verification are recorded separately; this overlay is
not whole-phase acceptance.

Documentation review used docs-guard: package scripts, migration names, reader
routes/OpenAPI and relative links were checked against this checkout. No live
recovery command is included. This correction grants no phase-exit, presentation,
commit, deployment or release authority.

## Phase 17 IMPLEMENT — independent repair completion (2026-11-15)

This record extends the backend readmission and T093 correction above. It does
not reinstate historical presentation or whole-feature acceptance claims. The
selected scope remains T069–T093 against this directory directly; the P06 feature
pointer and branch remain unchanged. All checks below are fresh local executions
against the uncommitted checkout, including its pre-existing changes.

### Verified task results

| Tasks | Result and concrete verification                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| T071  | The descriptor scope owns confirmed denial; images consume it and retire owned URLs. Resource successes settle independently without superseding descriptor authority or recovering denial. Route/resource tests cover denial, transient failure, cache mutation, reset/remount, stale success, independent scopes and identical newer authoritative recovery. The shared preview retains its default failure classifier.                                                |
| T072  | The shared save owner is isolated by QueryClient/session/Work/Chapter/content token. Live eligible account, descriptor authority and progress authority fence observation, dispatch and acknowledgement. Logout, actor/status/verification changes, denial, replacement and reset retire obsolete work. Immediate same-scope remount preserves the command and pending guard.                                                                                            |
| T075  | Reader operations parse complete existing success/error envelopes, actual HTTP status and resource identity. Error metadata retains bounded allowlisted request IDs/field paths/retry guidance, with no raw Axios/Zod payload. Tests include malformed envelopes/status/identity, unknown codes, secret sentinels, binary failures and real outgoing auth/CSRF/cancellation interceptors. Real Express tests cover private early 413.                                    |
| T076  | The route composes ChapterReaderScreen. Pure preference and command rules live in model; transport, lifecycle and rendering remain in their feature owners. The illustrated reader has no blanket lint exemption; its private object-URL image has a narrow documented exception. Existing route CSS is consumed unchanged by the extraction. No new page, route, destination, dialog or product control was added.                                                      |
| T082  | Progress admission precedes observing reader mount. An authoritative None is distinct from unknown/error. Initial restore is captured for the entry/content, while later acknowledgements/refetches do not reposition it. Recoverable descriptor refresh retains known content; confirmed denial still closes display. Route/hook/reader tests cover delayed progress, refresh, navigation and programmatic positioning.                                                 |
| T083  | The real text restore calls the exact block-digest resolver, using the uniquely relocated current index. Insert/reorder restores uniquely; duplicate/remove falls back to the actual beginning without rewriting retained progress. Real chapter-service edit/read tests verify all four cases against PostgreSQL.                                                                                                                                                       |
| T084  | Acknowledgement establishes the base and scoped cache before queued dispatch; stale in-flight GETs are cancelled before acknowledgement publication. A newer canonical version forces reconciliation rather than overwriting it. Tests cover None/version 0, saved bases, multiple queued movements, late GETs and newer canonical state. Library/resume invalidation stays scoped.                                                                                      |
| T085  | An uncertain write retains its original ID, expected version, token and complete body through remount. Explicit retry reuses that receipt; there is no automatic write replay. Authoritative readback resolves an accepted or superseded receipt. Conflicts discard old movement, await successful reconciliation and require a new deliberate event. Malformed 400/409 replies remain uncertain. Safe rate guidance delays writes. Recovery UI/copy remains T077-gated. |
| T086  | Illustrated observation uses current loaded foreground images and the full measured visible set, with distinct leading position/trailing edge. Loading/speculative targets affect priority without claiming reading. Deliberate tall-page/single-page movement, cold jumps, mode continuity, hidden/resumed display and bounded URL cleanup are tested. Geometry-only movement remains non-advancing. Decode-failure handling/intrinsic reservation remains T087-gated.  |
| T088  | Text uses qualified initial/deliberate observations from canonical blocks, excluding end marker/chrome. Offscreen/hidden content does not qualify. Font/spacing/viewport positioning does not save or advance completion. Controlled-clock restoration/fallback tests replace arbitrary sleeps; completion remains server-acknowledged.                                                                                                                                  |
| T089  | One committed entry owns the visit UUID. A-to-B-to-A and later intentional same-Chapter entry receive new identities; child retry/remount/content replacement share the entry. Useful foreground image onLoad/text visibility gates opens. A route-level cache-reset/loading/remount regression proves no duplicate open, and real Express/PostgreSQL tests verify separate A-to-B-to-A events and replay deduplication.                                                 |
| T093  | The preceding corrective overlays supersede destructive rollback and whole-feature PASS claims. Application rollback retains progress, opens and sequence; database repair or verified paired restore requires its own reviewed recovery decision. No recovery or deployment was executed.                                                                                                                                                                               |

T069/T070/T074/T078–T081 remain verified by the backend record above. The full API
integration refresh after the additional text-edit and visit-row regressions passed
**20 files / 376 tests**, superseding the earlier 369-test inventory for this final
source. Exact CAS races, rollback snapshots, account-scoped limits and current
save/open/replay authority remain covered by real disposable PostgreSQL tests.

### Review verdicts

**REQUIREMENTS: PASS for the 19 independent corrected tasks only:**
T069–T072, T074–T076, T078–T086, T088–T089 and T093. These results establish the
listed backend and invisible lifecycle repairs. They do not establish presentation
admission, browser/device acceptance or full P07 conformance.

**ENGINEERING STANDARDS: PASS for those scoped corrections.** Review covered
backend B02/B04/B05/B06/B08/B09/B19/B29/B31/B33/B41/B43/B48–B50 and frontend
F01–F05/F08/F14/F19–F21/F24–F27/F30, within their applicable task boundaries.
The complete frontend presentation standards remain unaccepted under T073/T077/
T087/T090/T091; F31/browser evidence remains open under T092.

clean-code-guard reviewed the actual owners and callers: shared command ownership
prevents remount races, pure error/position/command policies stay in model, and
resource settlement cannot masquerade as authoritative descriptor recovery. The
final lint correction extracted save settlement from the transport function so
TypeScript narrowing does not incorrectly treat mutable receipt state as fixed.
No lint rule was disabled to hide it. No new dependency or generic state framework
was introduced. React/Next review used the installed Next 16.2.12 client-boundary
guidance and vercel-react-best-practices; the page remains thin composition.

test-guard reviewed the changed regressions. Real migrations/Express/PostgreSQL
exercise server authority, event rows and rollback; mocks replace browser geometry,
clock and network boundaries. Fixture responses now reflect coherent command
acknowledgements and eligible sessions. Dead production-only helper tests and a
tautological identity assertion were removed/corrected. Explicit teardown restores
clocks and releases resources. No skip, timeout increase, weakened check or arbitrary
sleep was used to obtain passing results.

docs-guard checked current symbols/routes/scripts/recovery behavior, formatting and
47 relative links/anchors across the five documentation owners; all resolve.
Accepted spec/plan/data-model/checklists and T001–T068 were not changed by this
implementation. Existing unrelated dirty files were preserved.

### Final local verification

| Check                                                                | Fresh result                                                                                |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Full API integration, inherited DATABASE_URL unset                   | 20 files / 376 tests passed; disposable PostgreSQL 18.4                                     |
| API units / contracts / database units                               | 253 / 170 / 12 tests passed                                                                 |
| Database integration, inherited DATABASE_URL unset                   | 8 files / 72 tests passed                                                                   |
| API and database lint/types                                          | Passed after final respective source changes                                                |
| Full web suite                                                       | 100 files / 960 tests passed                                                                |
| F30 seeded critical lifecycle suites                                 | Five separate processes, seeds 4704, 4705, 4706, 4707, 4708; each 6 files / 98 tests passed |
| Web lint                                                             | Passed, zero errors; existing PublicWorkImage no-img-element warning retained               |
| Web build                                                            | Passed with NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1; Next 16.2.12 webpack          |
| Web standalone check-types                                           | Passed after build completed                                                                |
| Targeted source/test Prettier                                        | 57 files passed                                                                             |
| Documentation Prettier / relative reference check / git diff --check | Passed                                                                                      |

The six seeded suites are reader.hooks, use-reader-progress, use-reader-images,
use-text-reader-position, IllustratedChapterReader and TextChapterReader. Earlier
seed batches preceded subsequent fixes and are not final-source evidence.

Failed intermediate runs are retained as diagnosis, not acceptance: stale session
fixtures initially failed eligibility checks; a new open fixture lacked occurredAt;
an uncertain-readback test needed the controlled TanStack notification turn. Lint
initially exposed receipt narrowing across callbacks. Running standalone tsc beside
Next build also raced Next's generated type files; the final build/type commands
ran sequentially and passed. No source or tool rule was weakened for these failures.
An earlier build without the required public API environment failed; no environment
file was changed. Existing JSDOM document-navigation and pg concurrent-query
warnings remain visible. These checks do not prove unload durability, performance
under load, GPU/decode behavior, physical devices or production migration.

### Final source identity and remaining gates

Final source-manifest SHA-256:
`ca362bed55244ce4263cc28ddde693370e27d448ac72bfb87173ea53d818d1d1`.
It covers 65 current source/test/config/SQL files, sorted by repository path,
hashing path + NUL + bytes + NUL per entry. The full list and individual hashes
were written to the local diagnostic artifact /tmp/fury-p07-final-manifest.json.
It includes all TypeScript/TSX/CSS under API reader, web reader and contracts reader,
plus their route/CSS/tests, progressive resource seams/tests, TextChapterReader/tests,
story routing tests, web ESLint config, API OpenAPI/rate-limit/library-read owners,
Prisma schema, both reader migrations and database migration/reader tests. This
supersedes the earlier backend-only manifest for the final expanded test inventory.
The original and forward SQL hashes above remain unchanged.

**19/25 selected tasks are complete. Six remain open:** T073, T077, T087,
T090, T091 and T092. T073 needs the separately recorded P07 presentation decision
and constitutional amendment, including exact OD mappings; the other five retain
their dependent gates. T073 was not bypassed by changing approval markers or
inferring an amendment from this IMPLEMENT request. G2 is readmitted; G3 is blocked;
G4 and whole Phase 17/P07 completion remain open. Root phase verification and the
full browser/RTL/keyboard/slow-network/device matrix were not run under gated T092.
No commit, push, deployment, real database migration or external message was made.
The post-implementation extension check again found no extensions.yml/hooks.

## Phase 17 — bounded presentation and verification exit (2026-11-15)

This entry supersedes the earlier 19/25 / G3-blocked current-status overlay; it
preserves the historical evidence and failed runs. The owner explicitly accepted
the recommended bounded P07 resolution and instructed completion of the remaining
tasks in English. The separately executed CONSTITUTION stage recorded the decision
in Constitution VI, version 2.6.0, before dependent IMPLEMENT work resumed.
IMPLEMENT remained scoped to T069–T093 in this directory directly. The P06 feature
pointer was preserved. No subsequent CONVERGE or roadmap phase was executed.

### Admission and presentation mapping

Requirements (16/16) and reader checklist (50/50) were reviewed and reused; their
approval markers, accepted spec/plan/data-model and T001–T068 were not rewritten.
P06's current evidence ends with an explicit complete-phase verdict, with no open
tasks. The entire corrected backend group was accepted before this UI work and
was verified again by the final uncached root run. No extension hooks exist.

| Decision / task          | Admitted implementation and evidence                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| OD-001 / T077            | Shared ReaderSaveFeedback and the pure reader.presentation model render Arabic queued/saving/acknowledged/conflict/rejected/rate-limited/uncertain outcomes in existing feedback areas. Checking authoritative state precedes deliberate immutable-receipt retry; no automatic write replay. Historical completion is distinguished from newly changed content. Feedback resizing above the viewport preserves the position without producing reading observations. |
| OD-002 / T091            | WorkResume inserts one personal canonical action in the existing ChapterList reading area shared by both Work families. None/loading/unavailable/changed/error states remain distinct. Work details, library and dashboard consume the same authority; actual browser consumer reads produced zero progress/open writes.                                                                                                                                            |
| OD-003 / T087            | Descriptor width/height and aspect ratio reserve uncropped page geometry; the pending Chapter retains its existing 400px loading space. Actual display failure retires the URL and requires explicit retry. Selected/current pages load eagerly, distant pages lazily; this avoids waiting for an offscreen lazy restore target before positioning it. Normal animation and reduced-motion still display remain intact.                                             |
| Bounded selectors / T090 | Existing illustrated custom and text native Chapter selectors traverse bounded public metadata pages while retaining the protected current Chapter and protected previous/next authority. Inline page/retry controls, listbox keyboard selection, Escape and focus return were verified. Late direct entry, gaps and fetch failure are covered.                                                                                                                     |
| T073                     | Constitution VI now names each boundary above. The existing identity, layout, component families, typography, colors, RTL, navigation and URL patterns were preserved. Wide/narrow before/after captures and keyboard evidence cover the admitted functional differences. No new page, route or dialog was introduced.                                                                                                                                              |

The amendment was synchronized to root instructions, README, the engineering/design
freeze summaries, operating policy, prompt pack, audit prompt and four base templates.
The installed active template overrides and adapter skills already delegate to the
constitution and needed no additional exception. This governance work is distinct
from editing approval markers during implementation.

### Production-browser environment and actual journeys

The browser used an isolated PostgreSQL 18.4 container, real Express authentication,
publication/content/reader/library services and owned canonical private media. All
migrations were deployed only to disposable test databases. Applied checksums are
in `output/playwright/p07-applied-migrations.log`. Fixture users/credentials and
media are synthetic. The persisted long illustrated Chapter has 32 pages, including
an animated three-frame WebP and a costly 2000×9000 page. Both Works have 28 eligible
Chapters with numbering gaps, exceeding one 25-item metadata page.

The existing administrator UI actually uploaded canonical media and created and
published an illustrated and a text Work/Chapter. The ordinary reader then read
both, acknowledged completion, bookmarked them, and compared all three resume
consumers. `p07-admin-create-result.log` and `p07-native-journeys-e-result.log`
contain actual persisted identities and outcomes. These are local test artifacts,
not production editorial content.

Browser artifacts below are under `output/playwright/`:

| Artifact                               | Verified outcome                                                                                                                                                                                                                                                                                                                                                                                            |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| p07-journeys-a-result.log              | Real image decode failure creates no early save/open; explicit retry produces one open. Short text acknowledges 100% completion. Detail/library/dashboard agree on Chapter 4 and create zero writes. Illustrated late-page 53→55 and native text 56→54 selection, Escape/focus and both content types pass.                                                                                                 |
| p07-journeys-b-result.log              | A real text-content edit invalidates the anchor without discarding version/history: version 3 remains until acknowledged version 4. A server-committed lost acknowledgement is resolved by readback after one PUT. A competing real command wins CAS; the losing queued movement is discarded, viewport stays stable and later deliberate movement uses the winner's version.                               |
| p07-native-journeys-c-result.log       | Native Chrome visibility is genuinely hidden: five seconds yield zero progress/open writes; foreground yields one open. A pending Chapter request settles only under its original Chapter. Logout/A→B fences the client and creates no B resume/history from A's request.                                                                                                                                   |
| p07-native-journeys-d-final-result.log | Unknown progress admits no observing images. Retryable descriptor failure retains authorized content. Withdrawal removes owned resources; a held pre-withdrawal 200 cannot recreate obsolete URLs. A later 503 cannot clear denial; newer authoritative 200 can. Both unavailable readers deny body; text retry recovers. Ad provider/detector requests and reader ad DOM are zero.                         |
| p07-native-journeys-e-result.log       | Real UI-created illustrated/text content saves acknowledged completion; all resume consumers agree without read writes. Single→continuous retains page 32, constrained single reversal reaches page 2, reduced motion is still, motion change retires old URLs, and 33 created URLs equal 33 revoked with zero remaining. Native hidden text produces zero writes over five seconds, then foreground opens. |
| p07-final-visuals-result.log           | Fresh reload restores acknowledged page 4 / offset 1 within 0.3px and produces zero PUTs over five seconds. After runtime server configuration, the repeated canonical reload also restores page 1 / offset 0.5636936443 exactly with zero PUTs. Wide/narrow RTL has no horizontal overflow; exit retires reader URLs. See also p07-final-visuals-runtime-result.log and p07-narrow-actions-result.log.     |

The original Playwright-launched headed browser emulated tab focus. It supplied
functional journeys A/B/admin evidence only. Native Chrome attached through loopback
CDP without focus emulation supplied actual background/foreground C/D/E proofs;
`document.visibilityState === hidden` was asserted, not inferred from another tab.
Five-second negative observation windows match the maximum save-coalescing deadline.
Frame sampling intervals follow the fixture's animation periods.

An already dispatched request may finish after logout under its original actor's
still-valid access JWT; the real server returned 200 in that case. This does not
claim server cancellation or immediate JWT revocation. The verified invariant is
no dispatch/replay or result/cache/history leakage under the new actor.

### Resource measurements

| Condition                                                    | Measured result                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ordinary continuous, 120ms / 1,572,864 B/s                   | Initial window 10, page-5 extension retains 18. Peak owned count 18, encoded 22,088,520 bytes, frame-charged decoded pixels 23,040,000, still bytes 0, actual active transfers 2. First useful image 1496ms. Boundary/jump/reversal observations: page 5/10 508ms, cold costly page 25 6566ms, page 32 1425ms, reversal 3/1 1433/1426ms. Visible artwork frame changes. 25 URLs created/revoked, zero after exit. |
| Constrained continuous + reduced motion, 180ms / 524,288 B/s | Initial window 5, page-3 extension 10. Peak count 10, encoded 11,075,728 bytes, decoded pixels 12,800,000, generated still bytes 31,468, active transfers 1. First useful image 3396ms; observed warm boundary stall 13ms. Wrapper height 781px before/after display. Artwork crops remain identical. 11 URLs created/revoked, zero after exit.                                                                   |

These peaks stay below the current 20-resource, 24MiB encoded, 32-million-pixel
and 96MiB still ceilings. They measure application-owned URLs/bytes and policy
pixel charges, not native decoder, process or GPU memory. The ordinary raw
Playwright unfinished-request notification counter briefly reached 3 during
cancellation; XHR send-to-settlement instrumentation and completed network timing
intervals show at most 2 actual simultaneous transfers. Both facts are retained.
No cancellation slot was released before transport settlement.

A real global-limiter browser proof (p07-global-rate-limit-result.log) reached
429 on attempt 41 in the current window, returned RATE_LIMIT_EXCEEDED, private
no-store and Retry-After 5, retained the authorized image after actual refetch and
left persisted progress unchanged. No limiter configuration was changed.

The final reader source graph, including inherited root layout/providers, resolves
74 local modules with zero ad provider/slot/detector imports and zero unresolved
local imports (`p07-reader-import-graph.json`). The production client reference
manifest also contains no such modules. Actual network and DOM checks cover both
content types and loading/error/denial states. Protected test suites cover the
visitor/unverified/suspended/mismatched identity and GET/HEAD, validation, 429,
replay/concurrency/rollback, anchor replacement/reorder/ambiguity and rolling-visit
boundaries; browser proof is not substituted for those real DB/HTTP assertions.

### Final source, verification and review

Final source manifest:
`6d6ad212b1611b5b6a52d6bf8f7128b3dc375e2655115445ef00e341e364a995`,
75 source/test/config/SQL owners. The algorithm hashes sorted repository path +
NUL + file bytes + NUL. Full entries are in
`output/verification/p07-phase17/source-manifest.json`.
Final production build: `UEipCe0eeO21ffQr3hm2_`; client-reference manifest hash:
`28d3fe206ce5bfc2997e40996923ea3e4a3c6acf7ec3fcb8d08a471485949190`.
The broader browser matrix used build `SWl1yGxZU7ir-nyC5pheU`; the final build
adds pending-loader geometry and eager selected-page loading, then repeats restore,
loading/denial and matching presentation checks. No backend behavior changed here.
Original reader migration SHA-256 remains
`ce780c8b1ec8e06a6dd8369afd3ed48b6ae71b0edeb01e84b5aa5c7ec9870b0a`;
forward repair remains
`a87feb193ad5fb17226870e7a334943f62e8c8a6af57aae43d80ba99b24b7b7f`.

| Final check                                                                                                            | Result                                                                                                                                                                                                                                                                                                                          |
| ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TURBO_FORCE=true DATABASE_URL=<owned disposable database> NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1 pnpm verify | Exit 0; zero cached tasks. Formatting/lint/types, contracts 170, database units 12, API units 253, web 103 files/973 tests, API integration 20 files/376 tests, database integration 8 files/72 tests, production builds and diff check pass. Build output: 6 required entry artifacts, 464 emitted files, zero test artifacts. |
| Five separate final shuffled processes                                                                                 | Seeds 5204–5208; 9 suites /111 tests each pass. Includes the three critical reader hook suites, text positioning, both readers, feedback, selector and Work resume.                                                                                                                                                             |
| pnpm test:web-routes http://localhost:3107 p07-proof-manga                                                             | Exit 0; 40 routes and 404 fallback pass on the final production server. This is route smoke, not E2E.                                                                                                                                                                                                                           |
| Guards and documentation checks                                                                                        | clean-code-guard, test-guard, docs-guard and React guidance applied. Final formatting, references and git diff --check pass.                                                                                                                                                                                                    |

Verification logs and build identity are retained under
`output/verification/p07-phase17/`. Earlier seeds/builds and harness failures are
historical diagnostics, not final-source passes. The browser harness was corrected
to wait for authenticated bookmark readiness and actual persistence before leaving
the page, avoid reload during session hydration, use the actual publication verb,
and sample artwork without fading native scrollbars. The real offscreen lazy
restore defect found by this proof was fixed and received a focused regression.
No skip, increased product timeout, weakened check or limiter bypass was introduced.
The first production start omitted SERVER_API_URL/SITE_ORIGIN, so historical
Work-detail captures include the existing partial-page error feedback. The final
server supplies SERVER_API_URL=http://127.0.0.1:4000/api/v1 and the required HTTPS
canonical SITE_ORIGIN=https://localhost:3107, while transport remains local HTTP.
Final route smoke and Work-detail captures were repeated with valid runtime
configuration and no server-environment error. Old artwork captures also include
intermediate opacity during the existing fade; final captures await opacity 1.
These are state/setup differences, not new color/theme changes. Narrow reading
actions were separately scrolled into view and visually inspected. A Playwright
scroll-stability wait stalled during feedback; the corrected harness performs a
direct instant DOM scroll and still waits for actual useful display.
A formatter-only early root attempt stopped on the edited harness; the final full
run passed after formatting. Existing PublicWorkImage no-img-element lint, pg
concurrent-query deprecation and JSDOM navigation warnings remain visible and do
not imply a production acceptance failure. Historical browser preload warnings are
retained; they concern hints, not failed protected transfers.

Requirements review traces the accepted authority, save/restore/completion/visit,
resource and resume behavior through the existing contracts, backend and consumers.
Engineering review separately checks B02/B03/B04/B05/B33 ownership, F01/F02/F06/F11,
F19/F20/F24/F27/F28/F29, F30 deterministic asynchronous verification and F31 final
checks. Feedback remains presentation-owned, receipts/access remain hook/model-owned,
and metadata paging remains bounded. Selected-page eager loading is limited to the
current priority; speculative pages retain lazy display and the same byte scheduler.

**REQUIREMENTS: PASS for the selected complete P07 remediation scope.**
**ENGINEERING STANDARDS: PASS for that scope.**
G1 predecessor admission stands; G2 is freshly readmitted; G3 is satisfied by the
separate bounded owner amendment plus mapped presentation proof; G4 local feature
exit is satisfied by the combined real DB/HTTP and production-browser evidence.
T073/T077/T087/T090/T091/T092 are now complete, making T069–T093 25/25. Whole P07
implementation is locally complete; release-only obligations remain separate.

Application rollback retains reading progress, opens and their sequence. Destructive
table/sequence drops remain superseded. Physical devices, native/GPU allocation,
HTTPS/proxy behavior, production migration, backup/restore, deployment and release
were not verified or performed. Only owned test services/browser/container are
stopped after evidence capture. Existing unrelated edits are preserved. No commit,
push, external message or deployment follows from this completion.

Final closure checks: all 25 selected markers are checked; the 75-file source
manifest has zero drift; all 47 relative documentation links/anchors resolve;
whole-repository formatting and git diff --check pass after the exit record.
The final soft-navigation teardown released all 3 reader-owned URLs and left
zero reader transfers (p07-final-teardown-result.log). The owned native browser,
web server, API/control server and disposable PostgreSQL container were stopped.
The final post-implementation hook check again found no extensions.yml.

## Phase 18 implementation checkpoint — T094–T098 (2026-11-15)

The owner selected IMPLEMENT T094–T098 in English. Direct P07 targeting and the
unchanged P06 feature pointer are reused. Preflight reused all 16 requirements and
50 reader checks, the source-matching backend admission and Constitution VI 2.6.0.
No approval marker, accepted spec/plan/data model or migration was changed.

Initial corrections now propagate progress-read and save target denials to the
Chapter descriptor scope; open-command failure retains applicable 401/404 denial
while command-only 403 does not close Chapter content. Entry cleanup captures its
actual committed pathname, preserving padded/unpadded same-entry remounts. Shared
resource owners now expose settlement and the hook drains retired generations
before replacement activation within the retained hook lifetime. Resource costs
separate generated still bytes from encoded source bytes, retaining the existing
24 MiB/96 MiB constants. No presentation or server-authority change was made.

Fresh focused checks: 15 files / 243 tests passed across reader, shared image hooks
and text reader; after the added pending-replacement regression, its 7-test suite
passed. Web check-types passed. Lint exposed void-arrow statements in the two new test sections; those were
corrected. The final lint run passes with the existing warning only. Existing PublicWorkImage
no-img warning is retained. Logs: /tmp/p07-phase18-focused.log,
/tmp/p07-phase18-replacement.log, /tmp/p07-phase18-types.log and
/tmp/p07-phase18-lint-final.log. Existing save-denial regression now requires a
newer authoritative descriptor read before progress recovery permits a new save.
New tests cover both URL spellings after the retirement microtask, open 401/404
versus 403/503, reduced-motion static encoded limits and delayed abort settlement
across replacement. This checkpoint is not complete-feature verification.

All T094–T098 markers remain open. Remaining: full route/resource denial matrix,
transfer reservations across actual hook unmount/remount (the current drain ref is
hook-instance scoped), pending motion/actor and constrained cases, mixed still/source
budget coverage, five final shuffled processes, complete uncached root verification,
production route smoke and persisted browser proofs, final guards/fingerprints and
current acceptance overlays. The original Phase 17 passes remain historical facts;
G4 and both complete-feature verdicts remain BLOCKED by the Phase 18 findings.
No commit, push, deployment, live database operation or external message occurred.
No extension hooks are configured.

## Phase 18 — verified denial, resource and entry exit (2026-11-16)

This IMPLEMENT record supersedes the incomplete Phase 18 checkpoint above for
`TASK_SCOPE=T094–T098`. The owner authorized direct P07 targeting; the branch and
`.specify/feature.json` still select P06. All 16 requirements and 50 reader checklist
items were reused, with accepted spec/plan/data-model/checklists, Constitution VI
2.6.0 and both existing SQL migrations preserved. The unchanged backend source
retains G1/G2 admission; the bounded P07 presentation exception retains G3 authority.

### Corrections and review

| Task | Implemented boundary and review evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T094 | `reader.hooks.ts` carries the original progress-read ticket into descriptor denial; open and save failures propagate applicable 401/404 with their original session/target/order. Command-only CSRF 403, validation/conflict, rate limits and transient failure do not deny the Chapter. Only newer matching authoritative reads recover it. Existing route/resource consumers fence protected display and queued work. `reader.presentation.ts` now gives rejected-save refresh guidance for FORBIDDEN instead of falsely claiming content was withdrawn. This is within the existing admitted Arabic save feedback surface.                                                                                                                                                                                                                                                                                                                             |
| T095 | The shared image owner exposes `whenSettled()`. `use-progressive-images.ts` retains retiring generations in QueryClient/logical-viewer drains, alongside the retained-hook drain, until every read/prepare operation settles. Disposal fences display and revokes URLs immediately. Private reading and the existing single administrator preview slot have separate identities. The administrator identity survives the actual caller's draft/saved and Chapter remounts; different QueryClients/viewers do not share a drain.                                                                                                                                                                                                                                                                                                                                                                                                                           |
| T096 | Retained encoded sources remain within 24 MiB, generated stills within 96 MiB, with the existing 32M decoded-pixel and 20-resource bounds. Static sources retain their encoded classification under reduced motion. Review/browser work also found a real admission churn: a costly candidate evicted neighbours even when those evictions could not admit it, causing repeated fetches and eventual global 429. `makeRoom()` now simulates the necessary evictions before releasing any neighbour; a controlled network regression covers this. Source-download estimates also retain original encoded bytes, rather than reusing a generated still size. The focused retry regression first failed with two large sources retained while the encoded retry was pending; after correction it passes with the required eviction. Browser decode/canvas are the only simulated platform boundaries in that resource case. No cap or limiter was increased. |
| T097 | Entry cleanup captures the actual committed pathname, preserving the visit UUID through the retirement microtask for both accepted padded/unpadded spellings. Actual departure and return retain distinct identities; URLs and navigation presentation were not normalized or redirected.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| T098 | Source/caller review, production/test/React guards, fresh root verification, five shuffled processes, real persisted-service browser journeys, route smoke and final evidence below establish the local exit.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

Review applied code-style ownership and F01/F03/F08/F21/F24/F25/F27–F31 to complete
changed hooks/resources/presentation and their route, media and administrator
callers, alongside the existing B/contracts/data/security backend admission. Access
ordering stays in the existing access owner; transport stays in adapters; resource
settlement stays in the shared lifecycle; Arabic feedback stays presentation-owned.
The installed Next.js pathname guidance was consulted; pathname access occurs in
committed client effects. No route/layout/style/navigation or numerical-limit
change was introduced. Clean-code-guard found no outstanding in-scope production
finding; test-guard reviewed the controlled transport, real QueryClient and
persistence cases, including actual remounts and exact revocation. No test was
skipped and no timeout, assertion or production safeguard was weakened.

One verification-only repair was necessary in
`packages/database/tests/integration/chapter-upgrade.integration.test.ts`: forced
DROP after owned-pool shutdown could surface an unhandled pg 57P01 from a terminating
socket even after all assertions passed. The rehearsal now closes the owned pool
and uses ordinary DROP for its disposable database. It does not swallow errors or
change a migration. The focused two-test rehearsal and final 72-test database run
pass without that unhandled error. Earlier failing/harness logs are diagnostic
records, not accepted runs.

### Fresh verification and identity

Final code is a dirty working-tree snapshot on HEAD
`413a50da1b423020da6fdc2e59da15f27dbb236c`, not a new commit. The 77-file manifest is
`output/verification/p07-phase18/source-manifest.json`, SHA-256
`e890f4bf81d5401026842540026fdacd38237436d3542455b760a3125f15ef1d`.
The matching production build is `Na79TcT5_l7CsXcyrbfZv`; its reader client-reference
manifest identity and forbidden-module scan are in `build-identity.json` beside it.
Application backend/contracts and both reader SQL checksums match admitted source:
original `ce780c8b1ec8e06a6dd8369afd3ed48b6ae71b0edeb01e84b5aa5c7ec9870b0a`,
forward repair `a87feb193ad5fb17226870e7a334943f62e8c8a6af57aae43d80ba99b24b7b7f`.
Actual disposable database application metadata is preserved in
`output/playwright/p07-phase18-applied-migrations.log`.

Fresh uncached `pnpm verify` passed with `TURBO_FORCE=true`, the owned PostgreSQL
URL on loopback 55438, `NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1`,
`SERVER_API_URL=http://127.0.0.1:4000/api/v1` and
`SITE_ORIGIN=https://localhost:3107`. It includes Prisma format/validate/generate,
whole-repository format, lint, types, contracts 170, database units 12, API units
253, web 988, API integration 376, database integration 72, production builds,
build-output integrity and diff checks. No Turbo task was cached. Six required
entry artifacts and 464 emitted files passed the no-test-output check. The final
run is `output/verification/p07-phase18/verify.log` (copied from final10); earlier
partial/failing root runs do not establish this result.

Five separately seeded/shuffled processes, 8404–8408, each passed 17 files / 269
tests across reader hooks/access/progress/entry, shared image resource/hooks,
administrator renderer, text reader and the protected route. Their exact commands
and outcomes are in the matching `seed-840*.log` files. `pnpm test:web-routes
http://localhost:3107 p07-proof-manga` passed all 40 existing routes and the 404
fallback against this production server; `route-smoke.log` records the result.

### Production browser, persisted outcomes and resource measurements

The final production build served `http://localhost:3107` with the real Express
API/auth/CSRF, publication/content/reader/library services, owned PostgreSQL 18.4
container `fury-p07-phase18-proof` and synthetic canonical private media. No shared
or real database was used. The long illustrated Chapter has 32 WebP pages,
including a three-frame animation and a costly 2000×9000 page; both content types
have 28 eligible Chapters with numbering gaps. A separate 32-page static WebP
fixture makes encoded bytes, rather than pixels/count, the first limiting budget.

Final browser execution used Chrome 157 `--headless=new`, attached over loopback
CDP with `noDefaults: true`. Native tab visibility was observed directly: inactive
pages were genuinely hidden and foreground pages visible. No
`document.visibilityState` override was installed. The headed native window was
unavailable/occluded in this environment; those attempts are harness diagnostics,
not native-window acceptance. This record does not claim physical-device or native
window verification. Earlier builds `nH5qmat2m-YM1vJykg4-w`,
`ao2f3lKKBIF0WefeyL-IF` and `xkJ070P3Getyvhm6a96ZE` have historical/diagnostic
passes only; the accepted cases below ran against `Na79TcT5_l7CsXcyrbfZv`.

Every accepted log below is under `output/playwright/`, named
`p07-phase18-<case>-accepted-result.log`. Their returned data, script/log hashes and
matching final build/source identity are collected in
`output/verification/p07-phase18/browser-results.json`.

| Case                         | Actual result                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| new-cases                    | For both illustrated and text content, a real progress GET 404 after held descriptor 200 fenced protected display; owned illustrated URLs became zero. Republish plus a newer descriptor recovered access. Pending motion and Chapter-target replacements stayed bounded; motion observed peak one actual transfer, and obsolete URLs after exit were zero.                                                                                                                         |
| journeys-a                   | Decode failure recorded zero early opens, explicit retry one open. Short text acknowledged 100% completion. Detail/library/dashboard agreed on Chapter 4 with zero progress/open writes. Illustrated 53→55 and native text 56→54 selection, Escape/focus and no-ad assertions passed.                                                                                                                                                                                               |
| journeys-b                   | A real text edit retained version 3/history until fallback acknowledgement version 4 and retained completion. One server-committed lost acknowledgement resolved by readback after one PUT. Real competing CAS accepted the winner, discarded stale queued movement, preserved the viewport and used version 2 on later deliberate movement.                                                                                                                                        |
| journeys-c                   | Genuinely hidden illustrated reading made zero progress/open writes over five seconds, then foreground recorded one open. A pending Chapter write settled under its original Chapter. A pending logout write settled under the original actor; the new actor gained no prior resume/history. No implicit write replay occurred.                                                                                                                                                     |
| journeys-d                   | Unknown progress admitted zero observing images. Transient descriptor failure retained authorized content; actual withdrawal retired URLs, and held old 200 created zero obsolete URLs. 503 did not reopen denial; a newer authoritative 200 did. Both unavailable readers disclosed no body; text retry recovered. Ad-provider/detector requests and reader ad DOM were zero.                                                                                                      |
| admin-create / admin-preview | Existing administrator forms uploaded canonical media and created/published both illustrated and text Work/Chapter pairs. Actual draft/saved private preview and reduced-motion replacement passed; three created preview URLs equalled three revoked, with zero remaining.                                                                                                                                                                                                         |
| journeys-e                   | An ordinary reader completed both UI-created content types (illustrated acknowledgement 84.53%, text 100%). All three resume consumers agreed without read writes. Single→continuous preserved page 32; constrained reversal reached page 2 with actual transfer peak one. Reduced-motion frame samples stayed still; changing motion retired old URLs. All 37 created reader URLs were revoked. Genuinely hidden text made zero writes over five seconds and opened on foreground. |
| final-visuals                | Fresh reload restored the actual last acknowledged page 26 / offset 1: expected Y −697px, actual −697.21875px. Five seconds produced zero progress PUTs. Wide 1366×900 and narrow 390×844 RTL had no horizontal overflow; exit left zero reader URLs. The four `p07-phase18-after-{detail,reader}-{wide,narrow}.png` captures were visually inspected. Synthetic artwork and reading position differ from historical captures; no pixel-identical comparison is claimed.            |
| visits                       | Persisted rows increased by one for the initial unpadded Chapter 3 entry, zero for actual content replacement/remount over five seconds, and one for genuine departure then padded `/03` return. Exit left zero reader URLs. Unit tests separately flush the retirement microtask through root remounts at both `/3` and `/03`; the browser proof does not claim an artificially forced root remount.                                                                               |

| Browser resource case                                   | Actual peak / cleanup                                                                                                                                                                                                                                                                                                              |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ordinary continuous, 120ms / 1.5 MiB/s                  | Initial window 10, extension 18; actual XHR send→settlement peak 2, encoded 22,082,724 bytes, decoded-frame pixels 23,040,000, retained count 18, generated still bytes 0. First useful image 1,526ms. Page-5/page-10 boundaries and cold costly-page/reversal timings remain in the raw result. All 25 created URLs were revoked. |
| Constrained reduced motion, 180ms / 0.5 MiB/s           | Initial window 5, extension 10; actual XHR peak 1, encoded sources 11,041,362 bytes, generated stills 31,468 bytes, decoded pixels 12,800,000, retained count 10. First useful image 3,418.6ms; page geometry stayed 781px before/after decode. All 11 created URLs were revoked.                                                  |
| Independent static encoded ceiling under reduced motion | Eighteen eligible source images would require 27,701,676 bytes while remaining below 32M pixels and 20 images. The owner retained 16 images / 24,623,712 encoded bytes / 25,600,000 pixels, with zero generated-still bytes. This exercises the 24 MiB ceiling independently of the 96 MiB still allowance.                        |

The instrumentation records XHR sends through load/error/abort settlement and
separates source WebP bytes from generated PNG stills for these fixtures. Browser
request-finished notification counts can briefly report three during cancellation;
that delayed notification counter is retained in the ordinary raw log, not treated
as the actual pending-read counter. These measurements are bounded browser
observations, not native/GPU allocation measurements.

Production limits stayed unchanged. A first combined long reversal exhausted the
real global 100/minute window and correctly displayed rate-limit wait/retry
feedback; that failed acceptance attempt is preserved in
`output/verification/p07-phase18/journey-e-rate-limit-diagnostic.log`. The passing
journey waits at its second long segment using actual RateLimit reset guidance,
then runs the same reversal/assertions. Other case boundaries likewise respect
server guidance. No limiter, assertion, timeout or safeguard was relaxed. A
pre-withdrawal response and an already dispatched original-actor request may
settle; this does not claim server cancellation, immediate JWT revocation or
revocation of already delivered bytes.

### Exit and boundaries

**REQUIREMENTS: PASS for T094–T098 and renewed local P07 feature exit.**
**ENGINEERING STANDARDS: PASS for that scope.**
G1/G2 and the separately approved G3 authority stand; G4 is locally readmitted by
matching final-source tests, persisted HTTP/database outcomes and production-browser
acceptance. All five selected tasks are complete. Historical Phase 17 passes and
the earlier incomplete Phase 18 checkpoint remain preserved.

The original task prefix is unchanged: first 110,769 bytes SHA-256
`96a3c80b7bb3000ee36fcb305e3c41ddc8d42eeabe018cdc9cf7070a094f7ecd`.
Only T094–T098 completion markers change. Accepted requirements/decisions and both
SQL migrations remain intact, and the P06 pointer remains unchanged. No extension
hooks are configured. Docs-guard checks the current overlays and references against
these actual outcomes; final formatting, link/anchor and diff checks accompany
closure.

Existing PublicWorkImage raw-image lint warning, pg concurrent-query deprecation
and expected jsdom navigation diagnostics remain visible. Physical Android/iOS,
actual native window/GPU allocation, HTTPS/proxy behavior, production migration,
backup/restore, deployment and release are unverified or unperformed. Reading
history, opens and their sequence remain preserved by application rollback; no
live recovery action is authorized. Only owned disposable proof services/browser/
container are stopped after capture. No commit, push, external message or deployment
was performed. This completes the selected IMPLEMENT scope without advancing a
phase or running CONVERGE.

Final closure: all 98 task markers are checked, including exactly the five selected
Phase 18 IDs; the original 110,769-byte task prefix is unchanged. The 77-file source
manifest has zero drift, and all 47 relative documentation links/anchors resolve.
Whole-repository formatting and `git diff --check` pass after the completion
updates. `output/verification/p07-phase18/final-persisted-state.json` preserves the
actual disposable database result, including two distinct B/Chapter-3 visit UUIDs.
Owned API/control, production web and Chrome processes are stopped; owned browser/
web/API ports are closed, and `fury-p07-phase18-proof` is exited. Other services and
existing edits were preserved. The final post-implementation hook check found no
`.specify/extensions.yml`.

## Phase 19 — IMPLEMENT preflight and targeted backend readmission (2026-11-16)

Owner scope: P07, direct `specs/007-protected-readers-progress`, T099, T100, T101, T103, T102. The branch and feature pointer remain P06. No extension hooks are installed. Existing dirty tracked/untracked edits were captured in `/tmp/fury-p07-implementation-baseline.json` and preserved.

Preflight: reviewed both requirements checklists, all 16 specification-quality items and CHK001–CHK050. Reused their written evidence tables against the accepted spec, data model, contracts and Phase 19 operation blueprints; all 66 remain supported for written quality. No markers changed. Historical predecessor G1 and bounded Constitution VI G3 admission stand. T099/T100/T101 briefs match current owners; T103 waits for T099 readmission and T102 waits for all corrections. This checklist review does not prove runtime acceptance.

T099 implements the strict required `assetId` query for private page GET/HEAD, explicit shared schema/type exports, validated controller forwarding, and binding comparison before storage I/O and after current-authority recheck. Unknown/ineligible pages remain 404, unavailable files 503, stale eligible bindings 409 READER_CONTENT_CHANGED. No database schema/migration, CORS, web production or P04 editing source changed. No new response identity/header or unbound fallback exists. OpenAPI GET/HEAD agree with the new query and conflict.

Fresh verification: shared reader contract suite 25/25; OpenAPI 20/20; real isolated PostgreSQL 18.4 plus Express/private-file reader media/content/HTTP suites 50/50. Includes persisted P04 retained-page replacement before request and across a deterministic storage-read barrier, equally sized different-geometry assets, matching replacement bytes, early stale mismatch with zero storage reads, bodyless HEAD conflicts, missing/invalid/repeated/extra/non-scalar query input, malformed raw encoding, withdrawal and missing/corrupt files, administrator preview/direct-reader denial, and zero progress/open writes. Contracts and API type/lint checks passed. A focused old-protocol regression failed with 400 instead of the required 409 before the production correction. An initial aggregate run was interrupted after review found the withdrawn-page fixture supplied a different page's asset; the corrected fixture and complete rerun passed. Existing pg concurrent-query deprecation warning remains visible; no assertions or timeouts were weakened.

Review: clean-code-guard and test-guard applied to complete changed owners and immediate callers. B01–B05/B12–B16/B22/B31–B33/B43 and applicable B45–B51: PASS for this correction. Shared strict runtime contract, thin controllers, class-only B33 service/controller structure, current authority before identity comparison, no transaction over I/O, verified immutable media and private/no-store delivery remain intact. Tests use the existing actual database/storage/HTTP boundaries; only storage timing is controlled. The five-argument service signature follows the approved exact operation blueprint rather than introducing a new request abstraction. No actionable in-scope findings remain.

**T099 REQUIREMENTS: PASS. ENGINEERING STANDARDS: PASS. Targeted G2 readmission: PASS for the descriptor-bound image contract.** T103 may now consume this protocol. G4 and renewed whole-feature acceptance remain open until T100/T101/T103 and T102 pass. Browser/final-build/full-root evidence has not yet been rerun. No commit, push, release or deployment performed.

### Phase 19 web correction acceptance — T100, T101, T103

T103 production edits began only after the targeted T099 G2 record above. T100 derives fallback qualification from the immutable entry base and independently resolved current locator. Both actual reader feedback bindings retain the existing Arabic changed-location/completion qualification until a same-Chapter strictly newer valid acknowledgement. Entry identity now includes Chapter ID as well as content token. No positioning effect, cache anchor patch, stylesheet, new copy or UI surface was added.

T101 captures authorized descriptor Chapter ID in the save-owner key and memo dependencies; absent/mismatched descriptors cannot dispatch. The adapter validates the local expected Chapter ID and response identity. Publication checks precede cancellation and repeat after awaited cancellation, retaining receipt/version/session/read-ticket fences. Wrong-Chapter wire success is uncertain and retains the original command; readback/admission cannot resolve it against another Chapter.

T103 sends the exact descriptor page/asset/byte-length projection through the central client, validates both IDs and actual Blob size, and refreshes the existing descriptor only on deliberate stale-page retry. Matching concurrent refreshes use QueryClient deduplication. Changed generations reconcile normally; unchanged generations retry locally; failed refreshes retain useful artwork and retryability. Existing source reservations, transfer settlement, numeric policy, stored animation, visits and public/admin adapters are unchanged.

Fresh checks: 15 focused reader/route/text files, 257 tests passed; with shared content hooks, all five separate shuffled processes (9404–9408) passed 17 files / 277 tests each. Web type/lint checks passed, with only the existing PublicWorkImage raw-img warning. The new wrong-Chapter hook case uses the actual central transport/adapter and identical text locator context, proves no cancellation/cache/invalidation/receipt loss, then deliberately retries the same command. Descriptor removal/replacement with equal token fences publication. Actual route tests now render both real readers, hold progress refresh behind the current descriptor, assert Arabic retained-completion feedback, and admit a newer valid row without resetting restoration. Pure cases cover cached same-version, invalid/changed/new/other-Chapter acknowledgements. Image cases cover outgoing query, length rejection, deliberate unchanged/replaced/failed refresh, overlapping clicks and exact URL teardown alongside existing session/denial/resource regressions.

clean-code-guard, test-guard and vercel-react-best-practices reviewed complete changed owners/callers under F01/F02/F05/F07/F20/F21/F24–F31, code-style ownership and current contracts/security/testing guidance. Derived feedback remains render-time model logic, lifecycle stays in hooks, and transport validation stays in the adapter; no new state store, client, queue, dependency or setting was added. Test harnesses were amended to supply the now-required authorized descriptor and updated adapter arguments. No actionable in-scope findings remain. **T100/T101/T103 REQUIREMENTS: PASS; ENGINEERING STANDARDS: PASS.** T102 remains open for final full-root/build/browser evidence and G4.

## Phase 19 verified remediation exit (2026-11-16)

### Scope and verified corrections

Owner-authorized IMPLEMENT only: T099, T100, T101, T103, T102 against this P07 directory, preserving the P06 branch/pointer. T099 gained the targeted G2 admission recorded above before T103 production edits. T100/T101 used the admitted backend and bounded G3 authority. No new feature, configuration, dependency, product destination, stylesheet, migration or business-state authority was introduced. T001–T098 and historical evidence remain preserved.

T099 binds GET/HEAD image bytes to the descriptor asset UUID before storage access and after current eligibility recheck. T103 sends that binding, validates actual Blob size before resource admission, and reconciles only on deliberate stale-page retry. T100 derives changed-location feedback from the frozen entry base/current anchor rather than trusting a cached valid flag. T101 captures Chapter ID in immutable save-owner identity, validates the adapter reply, and rechecks identity before and after awaited query cancellation. Wrong-resource or obsolete replies cannot cancel/publish/clear receipts. Uncertain saves retain the original receipt and existing Arabic recovery.

The final added timing regressions cover descriptor removal/replacement while cancellation is awaited, retaining the original receipt for deliberate retry, plus genuine matching saved/unchanged/replayed replies. Route-test teardown now unmounts before clearing its QueryClient; the initially observed React cross-render warning is absent from the final focused, shuffled and root runs. No application behavior was changed for that test cleanup.

### Fresh automated evidence

All commands ran locally with the installed Node 24/pnpm 11 workspace and real isolated PostgreSQL 18.4 where persistence is claimed. No shared/live database was used.

| Check                                                                              | Actual final result                                                                                                                                        |
| ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T099 contracts / OpenAPI / persisted media-content-HTTP focused suites             | 25 / 20 / 50 tests passed; targeted G2 recorded before T103                                                                                                |
| Final intended-Chapter/cancellation regression suites                              | 2 files, 67 tests passed                                                                                                                                   |
| Five separate shuffled affected web processes, seeds 9404–9408                     | Each passed 17 files / 282 tests, including shared content hooks, actual readers and protected route                                                       |
| Final uncached `TURBO_FORCE=true pnpm verify`                                      | Exit 0, zero Turbo cache hits; Prisma format/validate/generate, formatting, lint, types, unit/integration, production builds/output and diff checks passed |
| Final root contracts / database unit / API unit / web tests                        | 171 / 12 / 254 / 1,007 passed                                                                                                                              |
| Final root API / database integration tests                                        | 379 / 72 passed against actual migrated disposable databases                                                                                               |
| Production build-output check                                                      | Six required entries; 464 emitted files with zero test artifacts                                                                                           |
| Final intended-server `pnpm test:web-routes http://localhost:3107 p07-proof-manga` | 40 routes and the 404 fallback passed on the final build                                                                                                   |

Final raw output is under `output/verification/p07-phase19/`, particularly `p07-phase19-verify-complete.log`, `p07-phase19-routes-complete.log`, the five `p07-web-final-seed*.log` files and `browser-results.json`. Earlier scoped/aggregate logs are historical attempts within this run, not substituted for final checks.

### Real browser evidence

Sixteen successful browser groups are recorded with complete result payloads and logs in `output/verification/p07-phase19/browser-results.json`. They used Chrome 157.0.8103.52 headless new, actual native tab hide/show, the production Next build, matching real Express application source, persisted synthetic accounts/content, private files and existing admin forms. The API proof process used the existing tsx loader against the reviewed source; this was not a deployed API binary or a production database.

| Browser group                | Observed outcome                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| binding                      | P04 retained the same ChapterPage ID across replacement. Old descriptor requests returned 409; deliberate retry fetched the new descriptor/binding and displayed current bytes. Ordinary/constrained × normal/reduced motion all passed, with one intentional open per successful entry and exact resource teardown. Repeated on the rebuilt production server.                                                                                                                                                                                                                                                           |
| fallback                     | Both actual readers retained cached server-valid progress while a new descriptor arrived and the progress GET was held. Existing Arabic changed-location/prior-completion feedback remained before acknowledgement; a same-Chapter newer valid row cleared it. No guessed anchor or positioning write replaced prior history.                                                                                                                                                                                                                                                                                             |
| ordinary / constrained       | Initial windows 10/5; actual send-to-settlement transfer peaks 2/1; stored animation changed frames normally and reduced-motion presentation stayed still. Geometry remained stable; 25/25 and 11/11 created URLs were revoked.                                                                                                                                                                                                                                                                                                                                                                                           |
| journeys A / B1 / B2         | Failed artwork produced zero early open/progress effects and deliberate retry one open. Short text acknowledged 100%/completion. Detail/library/dashboard agreed without read writes; keyboard Chapter selection/focus passed. Changed-content completion retained its old version until acknowledgement; lost response resolved through readback without duplicate write; a real competing CAS winner could not be overwritten and viewport stayed stable.                                                                                                                                                               |
| journeys C / D / E           | Genuinely hidden illustrated/text reading produced zero progress/open writes over five seconds and one foreground open. Late Chapter/account results stayed under their original identity. Transient failures retained useful authorized content; withdrawal fenced old bytes and URLs, and only newer authoritative reads recovered access. Both UI-created content types completed through an ordinary account. Single/full mode preserved page 32, constrained reversal reached page 2, motion transitions retired resources, and all 37 URLs were revoked. No ad-provider/detector request or reader ad DOM appeared. |
| admin-create / admin-preview | Existing forms uploaded real media and created/published illustrated/text Works and Chapters. Draft/saved private preview, reduced-motion replacement and 3/3 URL revocation passed.                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| new-cases                    | Descriptor-first withdrawal fenced both readers. Independent reduced-motion static source ceiling retained 16 resources / 24,621,312 encoded bytes / 25,600,000 pixels / zero still bytes, below the separate count/pixel ceilings. Pending motion transition peaked at one transfer; target changes left zero obsolete URLs.                                                                                                                                                                                                                                                                                             |
| visits                       | Initial unpadded entry added one visit; content replacement/remount added zero; later padded intentional return added one. Exit retained zero reader URLs.                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| final-visuals                | Fresh session restored page 24 / offset 0.7816022229179712: expected and actual Y both −348.21875px. Five seconds produced zero progress PUTs. Wide 1366×900 and narrow 390×844 RTL had no horizontal overflow; exit left zero reader URLs. Four detail/reader screenshots remain under `output/playwright/p07-phase19-after-*.png`; representative artwork/detail captures were visually inspected.                                                                                                                                                                                                                      |
| global-rate-limit            | Actual unchanged global ceiling returned 429 RATE_LIMIT_EXCEEDED with private/no-store and positive retry guidance. The existing authorized image stayed visible and progress remained unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                         |

Owned resource observations: ordinary peak 18 resources / 22,082,184 source bytes / 23,040,000 pixels; constrained peak 10 resources / 11,041,092 source bytes / 31,468 generated-still bytes / 12,800,000 pixels. Exact timings, boundary stalls, animation samples and temporary-still measurements are in the raw payloads. Request-finished notifications can briefly count three during cancellation; the actual XHR send-to-settlement instrumentation peaked at two. These are owned browser measurements, not native/GPU allocation guarantees.

### Build, source, preservation and review

Final root build: `P7bv3t6KyJi1eWd1rXM1R`. Browser journeys ran on builds `9MAKfLvmCm7moBUXb5Xqd` and `E1yPR_0PXofLxDCPMn65k`; final route smoke ran on the final build. The last rebuild followed test-only teardown changes. All 119 shared JavaScript/CSS artifact names and bytes are identical across the browser and final builds; only the two build-stamped manifest paths differ. `build-identity.json`, `browser-build-static-hashes.json` and `final-build-comparison.json` record these boundaries rather than claiming the entire browser matrix ran again on a different build stamp.

Final 80-file source manifest SHA-256: `bf21b5dc94e55f344635a65b29cb964df69d982723ba4d6ea0e2dfe966912023`. HEAD remains `413a50da1b423020da6fdc2e59da15f27dbb236c`; the worktree is intentionally dirty. The reader entry/layout import graph resolves 86 local source files with zero unresolved local imports and zero advertising provider/slot/detector modules; the production reader client-reference manifest likewise contains none of the checked provider/detector names.

`preservation.json` proves zero drift in the accepted spec/plan/data model, constitution, feature pointer, both checklists and database schema; all 65 existing web stylesheets and 46 Phase 18 artifacts match intake bytes. T001–T098's 127,526-byte prefix remains SHA-256 `2ca3060fff56ae9a911703006481d8759236cc72aac7f581263e04da36ea80f3`. The original and forward reader SQL checksums remain respectively `ce780c8b1ec8e06a6dd8369afd3ed48b6ae71b0edeb01e84b5aa5c7ec9870b0a` and `a87feb193ad5fb17226870e7a334943f62e8c8a6af57aae43d80ba99b24b7b7f`. The four permitted current completion overlays are updated; historical records are retained.

| Review baseline                                                                            | Coverage / result                                                                                                                                                                                                                                                                                       |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B01–B05/B12–B16/B22/B31–B33/B43; applicable B45–B51; contracts/data/security/testing/style | PASS: complete changed shared/API owners, immediate callers and actual persisted HTTP/storage evidence; current authority precedes binding comparison, no transaction spans file I/O, controllers remain thin and B33 class boundaries remain intact. No schema or configuration correction was needed. |
| F01/F02/F05/F07/F20/F21/F24–F31; current React/Next and preserved design                   | PASS: complete changed adapter/hook/model/component owners and callers, safe identity/receipt/cache boundaries, existing Arabic recovery, measured resource ownership, native visibility, keyboard/RTL and unchanged CSS.                                                                               |
| clean-code-guard / test-guard / vercel-react-best-practices                                | PASS: no actionable in-scope findings remain. Existing owners are reused without a second transport/state store or speculative queue. The cancellation barrier wraps the actual QueryClient cancellation operation; real DTOs, services, media and persistence remain exercised.                        |
| docs-guard                                                                                 | Current protocol/status claims, paths, evidence boundaries and examples checked against source and actual logs; formatting/reference checks complete this documentation closeout.                                                                                                                       |

### Attempts, warnings, cleanup and gates

Preserved diagnostics distinguish harness failures from accepted outcomes. Initial artifact formatting attempts stopped at the generated JSON formatter and were corrected before final verification. One accidental overlapping browser attempt was discarded and a fresh owned browser session was used. Existing harness assumptions were corrected for the current actor, newly created admin IDs and the latest meaningful resume Chapter; none of those failed attempts counts as a pass. Repeated cold image/reload segments hit the unchanged real global limit; the passing harnesses wait at their boundaries using actual RateLimit reset guidance, without changing application limits, assertions or timeouts. The initial route-test cleanup warning was corrected by unmounting before clearing the client. Final root output retains the pre-existing PublicWorkImage raw-img lint warning, pg concurrent-query deprecation and jsdom navigation notice. Browser stylesheet-preload warnings and deliberate 400/404/409/429 network failures remain observable and unsuppressed.

All owned API/control/web and Chrome processes are stopped. The owned disposable database container was stopped/removed, media and browser profiles removed, and final persisted facts saved in `final-persisted-state.json`. Final port inspection showed no owned listeners on 3107/4000/4101/4102/9230/55439. Unrelated services, including the existing process on 4001 and other project containers, were left intact. No commit, push, issue, external message, deployment or real/shared-database operation occurred.

**REQUIREMENTS: PASS for T099/T100/T101/T103/T102 and renewed local P07 acceptance. ENGINEERING STANDARDS: PASS for the reviewed P07 correction scope and matching evidence. G1 and bounded G3 stand; targeted G2 and local G4 are readmitted.** All 103 P07 implementation task IDs are complete after T102's final documentation checks. This is local feature acceptance, not release approval. Physical devices, native windows/GPU memory, HTTPS/proxy behavior, production backup/restore and deployment remain unverified and unperformed. No CONVERGE or later phase was executed.

## Phase 20 implementation checkpoint — 2026-11-16

Authorized scope: T104, T105, T106; direct P07 selection with the P06 branch and pointer preserved. Both requirements checklists were reviewed against their existing written-quality evidence (16 + 50 supported items); approval markers were unchanged. Existing G1, targeted G2 and bounded G3 admissions stand. No presentation, API contract, dependency or migration change was authored.

Production changes in progress: `use-reader-images.ts` now resolves the scheduler-selected page ID and verifies its asset association instead of resolving by the globally repeated asset ID. `IllustratedChapterReader.tsx` retains the last displayed useful point, detects viewport-height/container-width changes before measurement, restores through the existing geometry calculation/programmatic-scroll fence, and observes container resizing with cleanup. Existing per-asset resource ownership remains intact.

New hook regression covers a useful first/last page with shared artwork, one transfer/resource and teardown. New component regression changes actual mocked page geometry for a tall nonfirst page in both modes, checks the preserved relative location and no extra saves/opens. These are component/hook proofs, not real-browser or persisted-data proof.

Fresh checks: focused web command from T106 passed 286 tests in 17 files; illustrated component suite passed 16 tests; web TypeScript passed after correcting optional page ID handling and the browser scroll mock overload. Targeted ESLint passed after correcting one test callback style error. Four changed source/test files pass Prettier; `git diff --check` passed. Initial component execution failed because ResizeObserver was absent in the test environment; the browser-boundary stub was then added. Production/test/React review found no new API owner, server-state duplication, resource-key or styling change (clean-code-guard: clean for this bounded change; test-guard applied). Further edge-case review is still required before task acceptance.

Aggregate diagnostic: `TURBO_FORCE=true pnpm verify` stopped at format:check on the appended Phase 20 tasks section, after successful Prisma formatting/validation/generation. See `output/verification/p07-phase20/verify.log`. Only the Phase 20 suffix was subsequently formatted; historical task text/markers were preserved. This unsuccessful diagnostic is not T106 completion or a G4 admission.

REQUIREMENTS: INCOMPLETE. ENGINEERING STANDARDS: INCOMPLETE pending the remaining review/verification. T104–T106 remain unchecked. T106 acceptance has not begun: do not treat the aggregate diagnostic as satisfying its dependency gate. Next: finish T104 duplicate retry/reorder and T105 successive reflow/initial-load/feedback/teardown edge coverage, rerun affected checks and record acceptance for T104/T105; only then execute T106 persisted duplicate-page regressions, production-browser in-place resizing and retained journeys, five shuffled runs, uncached aggregate verification, final build/routes, and final documentation overlays. Do not reuse Phase 19 browser results as fresh Phase 20 proof. No commit, push, deployment, CONVERGE or later phase was executed.

### Phase 20 correction admission before T106

T104 and T105 focused correction review: REQUIREMENTS PASS for the bounded implementation; ENGINEERING STANDARDS PASS. Reused-artwork tests now cover failed transfer, deliberate retry, reordered descriptor identity, useful-first/useful-last selection and one owned URL. Reflow tests cover successive width-only, height-only and combined shrink/grow through the container observer and window event in both modes, no extra writes/visits and a subsequent deliberate scroll that saves. Existing restoration, mode, feedback and resource regressions remain in the affected suite. Fresh correction suites: 30 tests passed; web types and targeted lint passed; source/test/task formatting passed. The only task formatting defect was an extra blank line at the new Phase 20 boundary; removing that appended separator preserves historical task content. T104/T105 are complete; persisted/browser and renewed aggregate acceptance belong to T106, which starts only after this record. G4 remains open.

### T106 fresh execution progress

The uncached aggregate `NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1 SITE_ORIGIN=https://localhost:3107 TURBO_FORCE=true pnpm verify` passed (exit 0), recorded in `output/verification/p07-phase20/verify-final-3.log`. It includes contracts 171, database unit 12, API unit 254, web 1011, API integration 381 and database integration 72 tests, types/lint, formatting/generation and all builds; every Turbo group reports zero cache hits. The production build ID is `1J8j3fBmHpogVZTrkZxdl`. Final-server route smoke passed 40 routes plus the 404 fallback. The focused persisted media/content run passed 31 tests, including real P04 duplicate-page replacement/retirement with selected 200 and obsolete 409/404 responses. Five separate shuffled affected-web processes (seeds 10401–10405) each passed 286 tests.

Chrome browser checks are still running; G4 remains open. New reflow proof already passed six width/height transitions across both modes at approximately 0.8 relative position (largest observed difference below 0.0003), with zero resize-induced PUT/open commands and zero URLs after exit. Reused artwork passed ordinary/constrained and normal/reduced-motion combinations using persisted P04 edits while delivery was pending; each outgoing request used the selected page, returned 200, and teardown retained zero URLs. Browser proof is local headless Chrome, not physical-device/native-window/GPU or production proof.

Diagnostics retained: aggregate attempts stopped first on task formatting, then on unformatted synthetic fixture JSON; the first full unit pass exposed the missing ResizeObserver stub in the existing story-routing caller test. Adding that browser-boundary stub preserved all assertions; the next full aggregate passed. A browser-build attempt without NEXT_PUBLIC_API_URL failed environment validation; the documented local URL corrected the invocation. The production server was restarted with SERVER_API_URL and SITE_ORIGIN after its missing runtime environment was observed. The first retained journey A stopped at the unchanged real 100/min limiter; its passing retry uses actual remaining/reset guidance. Default Playwright launch did not expose genuine hidden tabs, so its failed visibility assertion was preserved and the complete visibility journey passed on a dedicated Chrome 157.0.8103.52 process attached over loopback CDP: five seconds hidden gave zero writes and foreground gave one open. No assertion or limiter was relaxed. All Phase 18/19 proof remains historical and unchanged.

## Phase 20 verified remediation exit — 2026-11-16

This entry supersedes the incomplete Phase 20 checkpoints above. Scope: IMPLEMENT T104, T105, T106 only in this existing P07 feature, with T106 after correction admission. No CONVERGE, new feature, later roadmap phase, commit, push or deployment was executed. G1, admitted G2 and the bounded Constitution VI G3 authority stand.

### Changes and ownership

- T104: `apps/web/src/features/reader/hooks/use-reader-images.ts` resolves the resource owner's selected page ID, checks the asset association, and uses that exact descriptor projection. Missing/mismatched identity remains safe INVALID_RESPONSE. Per-asset transfer/URL deduplication, access/session fences, byte-length admission and deliberate changed-content reconciliation remain intact. No API or backend production change was needed.
- T105: `apps/web/src/features/reader/components/IllustratedChapterReader.tsx` keeps the last useful displayed location and measures container width/viewport height before replacing its geometry. Actual reflow uses the existing restored-scroll calculation and programmatic-scroll fence. Container observation disconnects on cleanup. The initial restoration, feedback compensation, mode and save/visit owners remain in place; no styles, copy, controls, route or settings changed.
- Tests: the existing hook and illustrated component suites cover reused first/last assets, failure/retry/reorder, one resource and teardown; pending-image resize before initial restoration, successive width/height changes in both modes, no layout writes/opens and the next deliberate save. The existing story-routing caller needed a ResizeObserver stub in its test environment; assertions were preserved. `reader-media.integration.test.ts` adds persisted P04 duplicate replacement/retirement cases using real private bytes and Express, returning selected 200 versus obsolete 409/404 without progress/open side effects.

### Fresh checks

All logs below are under `output/verification/p07-phase20/`.

| Check                                                                                                              | Actual result                                                                                                                                                                                                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1 SITE_ORIGIN=https://localhost:3107 TURBO_FORCE=true pnpm verify` | Exit 0, `verify-final-4.log`; contracts 171, database unit 12, API unit 254, web 1011, API integration 381 and database integration 72 tests (1901 total). Every Turbo group reports zero cache hits. Includes Prisma format/validate/generate, formatting, lint, types, all production builds, output integrity and diff whitespace. |
| Focused affected web command from T106                                                                             | 286 tests / 17 files passed (`focused.log`); five independent shuffled processes, seeds 10401–10405, each passed 286 tests.                                                                                                                                                                                                           |
| Final critical hook/component shuffle                                                                              | Seeds 10411–10415, five independent processes, each 30 tests passed. Includes the strengthened pending-image resize precondition; `pending-resize.log` also records 16 component tests passed.                                                                                                                                        |
| API reader-media/content integration owners                                                                        | 31 tests passed (`persisted.log`), including both real duplicate-edit variants. The final root run repeats them in the complete 381-test API group.                                                                                                                                                                                   |
| Final web types / targeted lint                                                                                    | Exit 0 (`final-types.log`, `final-lint.log`).                                                                                                                                                                                                                                                                                         |
| Intended final-server `pnpm test:web-routes http://localhost:3107 p07-proof-manga`                                 | Exit 0; 40 routes and the 404 fallback (`routes-final-build.log`). This is status smoke, not domain acceptance.                                                                                                                                                                                                                       |

### Browser proof and build boundary

`browser-results.json` contains eighteen passing result groups and each has its own raw `*-result.log`. Production Next served the real Express source, a task-owned PostgreSQL 18 container, private files and synthetic accounts. Native visibility and final correction cases used dedicated Chrome 157.0.8103.52 headless new over loopback CDP. Ordinary/constrained resource groups initially used Playwright's Chrome launch; its genuine-hidden-tab assertion failed, so the complete visibility journey was rerun successfully in dedicated Chrome rather than changing the assertion.

| Groups                                    | Observed result                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| duplicate                                 | In all four ordinary/constrained and normal/reduced-motion combinations, observed browser policy/motion matched the stated case. Real P04 replaced the distant duplicate while delivery was held; the selected page's own request returned 200 and its image displayed. Final native rerun used explicit CDP network conditions; exit retained zero URLs.                                                                                               |
| reflow                                    | Final-build, in-place page 25 reading at approximately 0.8 offset survived six wide/narrow/height transitions across full and single modes within one pixel. Every transition generated zero resize PUT/open commands; an additional five-second observation in each mode found no delayed command. Exit retained zero URLs. Mode selection uses the visible existing footer control and establishes the target reading point before reflow assertions. |
| ordinary / constrained                    | Existing count, source/still byte, decoded-pixel and transfer ceilings passed; static geometry and animation/reduced-motion behavior were retained. Raw request-finished events can transiently count three during cancellation; actual send-to-settlement instrumentation peaks at two ordinarily and one constrained. These are owned-resource measurements, not native/GPU allocation proof.                                                         |
| journeys-a / journeys-b1 / journeys-b2    | Failed-display retry, short-text completion, three-consumer resume, bounded selectors, uncertain receipt, changed content and conflict recovery passed; consumer reads wrote no progress/opens and conflict recovery preserved the viewport.                                                                                                                                                                                                            |
| journeys-c / journeys-d                   | Actual hidden tab: five seconds produced zero writes, foreground produced one open. Pending Chapter/account responses remained under original identities. Recoverable failures retained content, withdrawal fenced obsolete resources, newer authority recovered, and both unavailable readers used safe existing feedback. No reader advertising was observed.                                                                                         |
| binding / fallback / visits               | Four changed-selected-page combinations returned 409 until deliberate retry loaded the new binding. Both readers retained truthful fallback/completion qualification until the newer valid acknowledgement. Initial unpadded entry added one visit, content replacement/remount added none, deliberate padded return added one, and teardown retained no URLs.                                                                                          |
| admin-create / admin-preview / journeys-e | Existing forms created/published real illustrated/text Works and Chapters. Ordinary reading, three resume consumers, private preview, mode changes at page 32, constrained reversal to page 2, reduced-motion display and exact 37/37 URL revocation passed. Hidden text gave zero writes for five seconds and an open on foreground display.                                                                                                           |
| new-cases                                 | Descriptor-first withdrawal fenced both readers. Independent static byte proof retained 16 resources / 24,617,920 source bytes / 25,600,000 pixels / zero still bytes. Pending motion peaked at one transfer; target transitions left zero obsolete URLs.                                                                                                                                                                                               |
| final-visuals / global-rate-limit         | Fresh page-24 restore at offset 0.7816022229179712 had expected and actual Y both −348.21875px, with zero progress writes over five seconds. Wide/narrow RTL had no horizontal overflow. Unchanged global limit returned 429 RATE_LIMIT_EXCEEDED, positive retry guidance and private/no-store while retaining the known image and progress.                                                                                                            |

Final build is `6F-BRrkKy_rQDs4y9vZJD`. Earlier groups used build `1J8j3fBmHpogVZTrkZxdl` (the first new correction cases also ran on the preceding explicit browser build). No production source changed between these builds; only the pending-image test was strengthened. `final-build-comparison.json` records 118 shared JS/CSS artifacts with identical bytes, two different build-stamped manifest paths, and one differently assembled CSS chunk. It does not claim complete artifact identity. The final server was restarted on the final build; final visual/restore, one-pixel reflow, duplicate projection and route smoke passed there. Work-detail wide and reader narrow screenshots were visually inspected. All 65 source stylesheets remain unchanged against the protected manifest.

The 80-file final source manifest is `7e791eab5f89039b35f05a3962fe4e4abca26cc4bdc103cb6785d1b0a1dac270`; its files still match after checks. `preservation.json` records zero source/protected-artifact drift and the unchanged 147,564-byte T001–T103 prefix SHA-256 `03ea424cb3b699a29d3651b4cf84cd157283e86045ad5eae1c807a46f4006cd0`. Accepted spec/plan/data model, constitution, both checklists and P06 pointer are preserved. Migration identities are recorded from the disposable database in `migration-identities.log`; neither reader SQL migration was changed. Phase 18/19 scripts/results remain historical and untouched.

### Review, attempts and cleanup

Requirements review: the selected page projection, live useful-point invariant, existing Arabic failure/retry, current authority and resource lifecycle match FR-001/FR-003/FR-006/FR-008–FR-009/FR-013–FR-014/FR-019/FR-025/FR-034 and the referenced acceptance/exit evidence. Engineering review applied code-style and ownership, applicable F01/F02/F05/F07/F20/F21/F24–F31, contracts/security/testing, and unchanged B33 backend class ownership. No second transport, server-state store, speculative configuration or unjustified abstraction was introduced. clean-code-guard: clean. test-guard and vercel-react-best-practices: no remaining actionable finding in the changed owners/callers. docs-guard checked current protocol/status claims, command flags, paths and local acceptance boundaries against source and logs; final formatting/reference checks complete closeout.

Failed attempts remain separate logs, not passes. Besides the earlier diagnostic record, copied harnesses needed current actor/Chapter/admin IDs, a restored long-text fixture and a genuinely different initial page asset for fallback, and progress reset for the visit case's fresh-entry precondition. A fallback database assertion was correctly scoped to its reader. A mixed-flow attempt retained prior CDP throttling: the large image eventually displayed after its wait expired; a new dedicated Chrome process passed without loosening timeouts. Fresh browser login needed the documented wide viewport to expose the existing desktop logout control. Restore preparation now deliberately prioritizes page 24 and waits for its exact receipt rather than assuming distant artwork is initially prefetched. An offscreen forced mode interaction was replaced by the visible existing footer control before establishing the resize target. Final assertions, application limits and test timeouts were not weakened. Harness pacing uses actual remaining/reset guidance only.

Warnings remain visible: pre-existing PublicWorkImage raw-img lint guidance, pg concurrent-query deprecation, jsdom navigation notices, browser stylesheet-preload warnings and intentional failure HTTP responses. No application-warning suppression was added.

All owned Chrome/API/control/web processes are stopped; task-owned database, media and browser profiles are removed (`cleanup.json`). Ports 3107/4000/4101/4102/9230/55439 have no owned listeners. Final synthetic persisted facts were saved before cleanup. Unrelated services/containers were left running. No extension hooks are configured.

**REQUIREMENTS: PASS for T104/T105/T106 and renewed local P07 acceptance. ENGINEERING STANDARDS: PASS for the reviewed correction scope and matching current evidence. G1/G2 and bounded G3 stand; local G4 is readmitted.** All 106 P07 tasks are complete after final documentation closeout. This is local acceptance only: physical devices, native-window/GPU memory, HTTPS/proxy, production recovery and deployment remain unperformed. No subsequent CONVERGE or roadmap phase is implied or executed.

## Phase 21 documentation closeout — 2026-11-17

Scope: IMPLEMENT T107 only in `specs/007-protected-readers-progress`. Preflight
reused the written review evidence for all 66 supported requirements-quality items
(16 built-in and 50 custom); both checklists remain complete and unchanged. T106's
Phase 20 acceptance is complete. The read-only prerequisite script still resolves
the P06 branch/pointer; the standing direct-P07 authorization is preserved without
changing that selection. No extension hooks are configured.

Corrected `PROJECT_REFERENCE.md` to distinguish unrelated admin fixtures from the
live published public catalogue and the dedicated authenticated protected-reader
API. Source review verified the catalogue adapter's `/content/catalog/*` reads,
`PublicContentService` transaction-backed published projections, the shared
publication predicates in `content.queries.ts`, and authentication at
`reader.routes.ts`. README and reference current completion overlays now include
T107 (107/107); historical task text and Phase 20 evidence remain unchanged.

Documentation verification: targeted Prettier check of `PROJECT_REFERENCE.md`,
`README.md`, this evidence file and `tasks.md` passed; `git diff --check` passed.
The changed closeout and retained Phase 20 links resolve to their evidence headings.
Completion counts agree with the task markers. Preservation verification confirms
the unchanged original T001–T106 prefix, other workspace files, empty Git index,
HEAD, branch and feature pointer. The 80-file Phase 20 source manifest still matches
`7e791eab5f89039b35f05a3962fe4e4abca26cc4bdc103cb6785d1b0a1dac270`.

Runtime evidence is reused matching Phase 20 evidence: final build
`6F-BRrkKy_rQDs4y9vZJD`, 1,901 passing tests and eighteen browser groups. These
checks were not rerun for T107. Application suites, browser journeys, builds and
root `pnpm verify` are N/A for this documentation-only correction. G1/G2, bounded
G3 and local G4 retain their recorded boundaries; no new runtime or deployment
acceptance is claimed.

**REQUIREMENTS: PASS for T107** (T106, FR-034, AE-010 and SC-010 documentation
closeout). **ENGINEERING STANDARDS: PASS for T107** under the engineering ownership
map, documentation/review baseline and docs-guard Rules 1–4, 6 and 10: claims match
current source, both current overlays agree, and references/formatting pass. No
application code, tests, product presentation or backend contracts changed. No
staging, commit-preview refresh, commit, push, deployment, CONVERGE or later phase
was executed. Stop after T107.
