# P06 validation and rollout guide

This guide describes future verification after separately authorized implementation. **None of its application, migration, server or browser commands ran during PLAN.** The implementation must follow [plan](plan.md), [model](data-model.md) and [HTTP contract](contracts/library-http.md), with backend acceptance before frontend and OD-001–OD-003 before their dependent presentation work.

## Prerequisites and safe environment

- Use the repository's pinned Node 24/pnpm 11 toolchain and existing workspace dependencies. Do not install/upgrade incidental tooling.
- Real isolated PostgreSQL 18.4/Testcontainers and Docker are needed for API/database integration. Their existing global setups provision disposable databases and deploy actual migrations; do not point destructive fixture cleanup at a developer/production database.
- Use isolated owned media/configuration and real HTTP sessions for image/publication journeys. Keep credentials in the owner terminal; save sanitized evidence only. Existing media fixtures and `content-publication-fixture.test-helper.ts` may support service tests, but HTTP authorization claims must pass the real app/middleware stack.
- Before web integration, record the whole backend group's passing contract/migration/invariant/authority/failure results and separate review verdicts. Before affected browser acceptance, separately resolve the constitutional presentation gates. A 16/16 requirements-quality checklist is neither approval nor runtime evidence.

## Focused implementation verification

The following **proposed** test files do not exist at PLAN time. Commands become runnable only after those implementation/test owners exist. Do not create empty tests or reinterpret a no-matching-tests result as a pass.

```bash
pnpm --filter @fury/contracts exec vitest run --config vitest.config.ts src/library/library.schema.test.ts
pnpm --filter @fury/database exec vitest run --config vitest.integration.config.ts tests/integration/library-domain.integration.test.ts tests/integration/library-upgrade.integration.test.ts
pnpm --filter @fury/api exec vitest run --config vitest.integration.config.ts src/modules/library/library.service.integration.test.ts src/modules/library/library-read.integration.test.ts src/library.integration.test.ts
pnpm --filter @fury/web exec vitest run --config vitest.config.ts src/features/library/api/library.api.test.ts src/features/library/hooks/library.hooks.test.tsx src/features/library/model/library.state.test.ts
```

Run affected existing suites too: schema inventory and populated migration history; API `content.integration.test.ts`, `app.integration.test.ts`, `media.integration.test.ts`, public-content/publication services and OpenAPI; central transport/auth regressions; library/dashboard/public/text-detail component tests. Update isolated cleanup explicitly for the two new child tables; do not weaken FK checks or use broad cascade/reset workarounds.

For changed critical web lifecycle/race suites, run the following in **five separate fresh processes**, recording seed 4204 and each actual outcome. This is required stress verification of implemented async behavior, not a command to run on absent files during PLAN.

```bash
pnpm --filter @fury/web exec vitest run --config vitest.config.ts src/features/library/hooks/library.hooks.test.tsx --sequence.shuffle --sequence.seed=4204
```

Acceptance must inspect final rows and effects: duplicate bookmark preserves date; repeated remove is absent; undo is a real new save; same-score/different-score races leave one vote with correct count/mean. Use deterministic barriers and actual competing requests for both withdrawal orders and current-account suspension. Exercise a real commit failure after a personal write in the isolated database and inspect rollback. Derived aggregation has no dependent counter/audit write; do not invent one merely to claim multi-write rollback coverage.

## Minimum real browser journey after admission

Start API/web using existing scripts and safe local configuration, on owned ports, after generating Prisma as the API/database package requires. For production-build/browser claims, build first and use `pnpm --filter @fury/api start` and `pnpm --filter @fury/web start`; development-only rendering is not production evidence. Record base URLs/ports/environment and the actual tested revision; do not copy a historical server's results.

1. Publish one persisted illustrated and one text Work with eligible covers/metadata and multiple Chapters through the existing authorized admin workflow. Include a latest eligible Chapter outside the initial summary page, hidden Chapters, all story statuses, unavailable saved Works and enough owned bookmarks for multiple result pages. Keep synthetic fixture evidence labelled synthetic/local.
2. As account A, use the admitted detail control to save and set a rating. Open library/dashboard, reload and create a new eligible session; confirm saved date, own score, full totals, preview, latest Chapter and exact public aggregate. Account B sees no A personal state, but may read the same public aggregate and contribute its independent vote.
3. Edit A's rating, repeat commands, remove the bookmark, reload, and use admitted undo. The rating survives removal; a restored bookmark has a new saved date. Scores 1 and 5 have count 2/mean 3; changing 1 to 3 keeps count 2/mean 4. No action creates progress, notifications or gifts.
4. Search/filter/sort and traverse full matching results in both existing grid/list modes. Distinguish total saved, available families, unavailable and filtered counts. Equal sort values remain stable; clearing filters/last-page removal recovers from current authoritative results. No hidden title/type/status participates in unavailable matching/order.
5. Withdraw/archive a saved rated Work. Library/summary retain only its allowed unavailable facts; detail/image/public aggregate reads deny it. Own removal still works; new save/rating/undo while unavailable fails honestly. Republish and verify retained rating/relation behavior. Never open an unrelated fixture reader.
6. Exercise slow/pending, recoverable error, lost write acknowledgement with committed and uncommitted outcomes, and readback failure. Confirm zero automatic mutation replay, no false success, safe explicit retry, local duplicate guard through reset/unmount, and no stale response after account/Work/query change. Use actual controlled request/network boundaries; a mocked success is not this journey.
7. Check a second session/visitor on entry, reload, focus and admitted explicit retry. Confirm updated personal/public state without continuous polling. Change the owned isolated account's status through the controlled test fixture, then verify subsequent authoritative requests deny it and older replies/cache writes/remount cannot restore denied data. This tests existing current-account middleware; it does not implement P12 user-administration controls. Logout clears local access immediately, including signing the same account in again with old work pending.
8. Capture before/after presentation, keyboard/focus/status/error announcements, Arabic RTL, 320px and wider grid/list/detail/dashboard, and reduced motion. Identify separately approved functional differences and any unintended layout/style changes. Future-feature metrics/controls must not masquerade as account truth. Leave unresolved OD outcomes blocked rather than manufacturing approval.

Use the installed `playwright` skill for actual browser execution. Record real local evidence in the feature's future `evidence.md`; do not create screenshots/logs or claim physical-device/HTTPS/proxy acceptance solely from this guide. Clean owned sessions/servers/DB fixtures/media on completion without disturbing pre-existing services.

## Full exit checks and truthful reporting

Root manifest scripts remain the authority. For fresh affected package execution, this explicit Turbo command bypasses its cache; do not label later cached output as another fresh run.

```bash
pnpm exec turbo run lint --force
pnpm exec turbo run check-types --force
pnpm exec turbo run test --force
pnpm exec turbo run test:integration --force
pnpm exec turbo run build --force
pnpm verify
pnpm test:web-routes
```

`pnpm verify` includes Prisma formatting/validation/generation, format/lint/types, unit/integration tests, build and build-output checks plus `git diff --check`. It writes artifacts and requires the actual isolated services. Route smoke needs the correctly configured running web server and proves statuses only; real browser journeys above remain required. Tests/builds may change generated files; inspect final diffs rather than reset unrelated work.

Run applicable `clean-code-guard`, `test-guard`, `docs-guard`, `vercel-react-best-practices` and the repository's same-rule review. Report REQUIREMENTS and ENGINEERING STANDARDS separately with concrete file/rule evidence, commands, fresh/cached distinction, warnings, blocked gates and unperformed deployment/device/data-specific checks. Only a complete backend record admits dependent frontend; only complete feature evidence and resolved presentation gates admit phase exit.

## Deployment/recovery boundary

No deployment command is provided or authorized by PLAN. Under later explicit authority, verify actual existing migration history/data and paired database/media backup/restore access, stage the additive migration, deploy compatible producers before enabling consumers, and re-run data/proxy/header/access checks. Application rollback retains new personal tables/data and disables consumers; never drop user relations or rewrite migration history to roll back code. Actual release-data/recovery/rollout evidence remains separate from local synthetic verification.
