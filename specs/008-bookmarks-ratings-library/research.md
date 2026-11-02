# P06 design decisions and source evidence

**Date**: 2026-11-02 | **Scope**: PLAN only, [clarified P06](spec.md).

These decisions resolve technical choices without changing product requirements or the three presentation gates. Existing repository/framework sources were inspected; no benchmark, migration, database/HTTP/browser check or production claim was executed. Research was performed directly under the project's no-delegation rule.

## R1 — Separate relations and derived ratings

**Decision**: Bookmark and WorkRating each have a composite user/Work key. Remove/re-add affects only Bookmark. Compute count and average from current WorkRating rows; retain votes across publication changes and suspension as the clarified spec requires.

**Rationale**: There is no P06 aggregate implementation to preserve. Existing PostgreSQL/Prisma query ownership supports bounded selects and aggregates; a single aggregate statement observes count and mean together. Two authoritative personal tables avoid counter drift, a history subsystem or notification work.

**Alternatives**: A combined personal-state row couples removal to rating retention. Materialized sums/counters require extra dependent writes and repair logic without an accepted scale requirement. Neither is justified.

**Source**: `packages/database/prisma/schema.prisma`, `apps/api/src/modules/content/public-content.service.ts`, spec FR-004–FR-011/FR-024.

## R2 — Use the existing publication serialization point

**Decision**: Personal mutations use Read Committed interactive transactions: lock/recheck the authenticated User with `FOR SHARE`, then lock the one target Work with `FOR UPDATE`, then re-read public eligibility. Existing `PublicationManagementService` already locks that Work row. Bookmark removal does not require public availability, but still orders its current-state command for that Work. Return known transaction aborts as a safe conflict; do not automatically replay them.

**Rationale**: The lock sequence makes the two clarified withdrawal orders testable using existing infrastructure. Current account checks are protected against a concurrent status update. Read Committed lets the eligibility read after a waited-for lock see committed state. This is the selected design inferred from current repository code; tests must establish its actual behavior.

**Primary references checked**: PostgreSQL documents transaction-duration row locks and that `FOR SHARE` conflicts with row updates, while Read Committed locking reads can wait and return the updated row. See [PostgreSQL 18 locking](https://www.postgresql.org/docs/18/explicit-locking.html#LOCKING-ROWS) and [Read Committed](https://www.postgresql.org/docs/18/transaction-iso.html#XACT-READ-COMMITTED). Prisma 7 supports explicit isolation for interactive transactions; keep them short and free of network I/O. See [Prisma 7 transactions](https://www.prisma.io/docs/orm/v7/prisma-client/queries/transactions).

**Alternatives**: Serializable everywhere introduces avoidable aborted snapshots for these ordered current-state writes. Optimistic versions would change the accepted rating policy. A new advisory lock/event infrastructure is unnecessary. Existing content services need no publication-behavior change.

**Source**: `apps/api/src/modules/content/publication-management.service.ts`, `work-management.service.ts`, `apps/api/src/middlewares/auth.middleware.ts`. No database race was run in PLAN.

## R3 — Reuse public eligibility without copying it

**Decision**: Export the existing Work/Chapter visibility SQL fragments from `content.queries.ts` through the content module's explicit boundary. Library queries use those fragments under their existing aliases, and reuse existing browser-safe Work-type/status/Chapter summary schemas. Preserve the actual SQL predicates and all existing content endpoint contracts.

**Rationale**: Public eligibility currently includes publication plus required metadata, enabled categories and available cover references; Chapter eligibility also includes content readiness. Merely checking a published enum would weaken it. The library needs joins across its owned bookmarks, safe totals and latest eligible Chapter, so per-row public-service calls would create N+1 reads.

**Alternatives**: Copying readiness logic creates drift. Moving the whole content module or adding a universal repository is unnecessary. Exporting two existing query fragments is the bounded shared correction.

## R4 — Stable private state without operation history

**Decision**: Add separate private state reads by published slug and stable Work UUID. Slug lookup resolves the existing public identity for an eligible session without changing P05 public DTOs. UUID lookup returns only that user's bookmark date/rating and availability when an owned relation exists; with neither relation it returns an indistinguishable empty personal state for known/unknown IDs.

**Rationale**: A removed relation no longer has a bookmark-row ID to resolve, and a withdrawn public slug cannot be used as proof of absence. The stable Work UUID permits lost-response readback after removal/withdrawal without retaining tombstones or treating current matching state as proof of the original command's outcome.

**Alternatives**: A public Work-ID addition changes strict existing DTOs. An upload-style operation ledger or deleted-bookmark history would add persistence outside the simplest current-state requirement. A paginated list cannot prove absence by itself.

## R5 — New endpoint, existing HTTP stack

**Decision**: Expose public rating summary separately from personal endpoints, all within one library module. Keep existing catalog/detail output unchanged. Reuse API envelopes, middleware, current account/auth refresh, CSRF and the process-scoped global rate limiter. Extend existing no-store, route-identity logging/error sanitization and OpenAPI owners for this route family, including failures before its router.

**Rationale**: Existing catalog schemas are strict. An additive separate endpoint lets current P05 clients continue parsing unchanged shapes. Browser public requests already use the central client's credential-omitting fetch adapter through `furyPublicRead`; no new HTTP client is needed.

**Alternatives**: Injecting personal fields into public detail responses risks privacy/caching and compatibility. A second auth/query/client stack conflicts with the repository baseline. New per-user quota infrastructure is not required by the accepted product rules; the existing limiter remains a real, explicitly process-scoped bound.

**Source**: `apps/web/src/services/api/api-client.ts`, `apps/web/src/shared/query/query-client.ts`, `apps/api/src/app.ts`, `apps/api/src/infrastructure/logger/request-sanitizer.ts`, `packages/contracts/src/content/content.schema.ts`.

## R6 — Bounded pages, unchanged local view controls

**Decision**: Reuse page-based envelope metadata, fixed 25-row pages, 100-character literal title search, normalized filter keys and deterministic database order. Count first in one read snapshot; empty/out-of-range selections return no row query. Validate integer/offset overflow rather than imposing an arbitrary small total-library cap. Use the catalog's existing `COLLATE "C"` ordering with a Work-ID tie-breaker. Unavailable entries never contribute hidden title/type/status keys.

**Rationale**: The existing library has no traversal control, so its presentation remains OD-003. Page metadata supports existing pagination conventions without a cursor codec or a new preference store. Search/filter/sort/view mode remain the existing transient view state; changing query selection resets page one. No cross-device preference requirement is added.

## R7 — Client state belongs to existing session and QueryClient

**Decision**: Keep App Router pages thin and private state in existing authenticated client hooks. Public aggregate and eligible private state requests are independent. Use safe feature errors before cache storage; explicit no automatic mutation replay; scoped pending/unknown and denial/request-order state per QueryClient/session/Work. Reconcile affected local views after acknowledgement and refetch active views on entry/focus/explicit retry, without polling.

**Rationale**: Personal data must not enter public SSR seeds, metadata or a shared server cache. An epoch tied to the existing session's lifecycle fences late responses even when the same user signs in again; it is not another authentication store. Ordinary writes do not clear unrelated caches. Existing logout/password teardown clears the QueryClient; the library lifecycle must additionally ignore obsolete command continuations.

**Installed guidance consulted**: Next server/client composition, data-security HTTP-API guidance, and caching guidance for projects without `cacheComponents`; exact paths are in plan.md. The React skill's `async-parallel`, `server-serialization` and `server-no-shared-module-state` support independent reads/minimal DTOs. They do not authorize new rendering surfaces, SWR, Server Actions or a cache architecture change.

## R8 — Testing and migration compatibility

**Decision**: Use existing PostgreSQL 18.4 Testcontainers, real Express session/CSRF and owned storage for access claims, plus real QueryClient/component/browser evidence after admission. Update exact schema inventory and affected isolated test cleanup for the new foreign keys. Test fresh/populated/repeated migrations without touching live data or existing migration history.

**Rationale**: Existing HTTP tests explicitly truncate users/Works and related tables; adding referenced children can break teardown even when those children are empty. This is required compatibility work, not permission to weaken constraints or broadly reset developer data. The future browser gate must replace fixture-backed success with actual new-session persistence.

## Open gates after research

- OD-001–OD-003 still block affected UI/whole-feature acceptance. No technical recommendation grants a constitutional presentation exception.
- Backend runtime, migration, concurrency, rollback, HTTP, browser and release evidence is unperformed. Technical design choices are resolved; policy approval and execution are separate gates, not placeholders to fill with assumed success.
