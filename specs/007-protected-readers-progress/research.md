# P07 Technical Decisions

**Date**: 2026-11-02 | **Status**: Proposed design, not execution acceptance

This is local repository/framework research for [plan.md](plan.md). The [clarified spec](spec.md) owns product behavior. P06 and OD-001–OD-003 remain blocked; no technical choice below resolves or waives them. No external provider or new dependency is required.

## Protected delivery and ownership

**Decision:** Add a reader module at the existing Express composition root, using the current session middleware and dedicated Chapter/page routes. Use the same eligible Work/Chapter predicates as the public catalog, with current active/verified account and page association added. Extract focused query-policy helpers from their present owner where required.

**Evidence:** `apps/api/src/router.ts` already constructs content/media services and authentication. `modules/content/content.queries.ts` contains `PUBLIC_READY_WORK_SQL`, `PUBLIC_READY_CHAPTER_SQL` and canonical readiness checks. `modules/media/media.routes.ts` authenticates managed-media reads, and its service retains administrator/private-owner authority. `infrastructure/media/media-read-integrity.ts` verifies persisted bytes and digest.

**Rationale:** Reuse the actual authority/storage boundary while keeping ordinary-user reading separate from draft management. Recheck current eligibility after asynchronous file access before delivery; no DB transaction is held open across file I/O.

**Rejected:** Public Chapter-page URLs, client guards as security, expanding generic asset read permissions, a new Next proxy/authentication stack, and duplicate publication policy.

## Progress, concurrency and canonical resume

**Decision:** One current ReadingProgress per user/Chapter, version-conditional writes, a last-command receipt and a server acceptance order. Serialize meaningful saves for the same user/Work using a feature-namespaced transaction advisory lock, then allocate the next database sequence value. Resume selects the greatest accepted order through Chapter membership.

**Evidence:** Current content queries already use transaction-scoped PostgreSQL advisory locks; content writes use versions and explicit conflict classification. Database/data standards require CAS and real race/rollback proof. There is no reader persistence model today.

**Rationale:** Per-Chapter CAS chooses exactly one winner from the same base. Per-Work serialization ensures sequence order agrees with successful commit order for that user's Work, including different Chapters. Sequence gaps after rollback are harmless. No additional editable resume row, client clock, highest-percentage winner or event ledger is needed.

**Replay boundary:** A retry of the latest accepted immutable command returns its acknowledgement; a superseded command returns conflict and requires authoritative reconciliation. It never applies again as new movement. This bounded receipt avoids keeping scroll history; see the exact contract in [reader-api.md](contracts/reader-api.md).

**Rejected:** Timestamp-only ordering, blind upsert/last-arrival overwrite, automatically replaying a losing write against newer state, per-screen resume stores, a general lock service, or a durable offline queue.

## Useful anchors without changing authoring formats

**Decision:** Illustrated anchors retain page ID, asset identity and relative position. Text anchors retain document digest, block index, exact block digest and relative position; digests cover a deterministic canonical representation, not arbitrary JSON serialization order.

**Evidence:** Existing ChapterPage has a stable ID, ordering and retirement, while active MediaReference owns its asset. `packages/contracts/src/content/content.schema.ts` defines version-1 text blocks without block IDs. The current shared renderer uses block indices.

**Rationale:** A surviving illustrated page can move without losing its useful anchor; asset replacement cannot masquerade as identical content. An unchanged text document restores directly. For an edited document, relocate only a uniquely matching exact block; ambiguous or absent matches use the already clarified beginning fallback. Validate membership and bounds server-side, preserve completion/history, and do not write during restoration.

**Rejected:** ScrollY as persistence, assuming an in-range index still means the same content, fuzzy matching, storing protected text in progress, or changing P04's authoring format to add IDs.

## Existing image/rendering foundation

**Decision:** Reuse the pure window/budget and resource owners through a dedicated reader adapter. Preserve the existing administrator hook as a manager-only adapter. Extract shared effects only where a real pair of callers needs them; retain reader/preview shells.

**Evidence:** `features/content/model/progressive-images.ts` owns window/concurrency and 24 MiB/32M/96 MiB policies; the current `use-progressive-chapter-images.ts` explicitly admits active verified ADMIN and calls the media API. The root roadmap P07 handoff requires real reader adaptation and long persisted-Chapter evidence.

**Rejected:** Treating administrator preview as reader acceptance, copying its feedback UI, a second image pipeline, loading a full Chapter eagerly, quality reduction, animation flattening, or claiming total native/GPU bounds.

## Client loading, saves and visits

**Decision:** Keep protected fetches in the authenticated client feature using the existing central transport/QueryClient. Retain local typography preferences only. Use 750 ms trailing debounce/5 s maximum wait, one pending save, conflict queue disposal and explicit foreground visit commands.

**Evidence:** Existing reader is client-side behind `ProtectedRoute`; bearer/session and CSRF are already owned centrally. Installed Next 16 documentation explains client effects and route prefetch, so shell prefetch must not dispatch progress/opens or serialize protected bodies into server props. Existing global API rate limits remain applicable.

**Rationale:** These timing values are bounded implementation defaults, not an SLA. A stable visit UUID survives remount/retry within the visit; later intentional entry gets a new UUID. First useful foreground content, not GET completion, qualifies the explicit open. Handle 429 with server guidance rather than hidden retry loops.

**Rejected:** Server-rendering private bodies into the route payload, browser content persistence, writes in GET, new polling/synchronization providers, progress per scroll event and opens from prefetch.

### A1: initial display after invalid-anchor fallback

**Decision:** After programmatic positioning ends, use the actual foreground-display observation defined by FR-019 to establish progress when no valid acknowledged position survives for current content. This includes an invalid saved anchor. Apply the same coalescing/acknowledgement path without an extra gesture, dwell timer or control. A valid saved-position restoration and its initial display remain write-free; later deliberate reading is required.

**Evidence:** The fifth clarification, FR-019/FR-025 and AE-004/AE-005 in [spec.md](spec.md) settle this distinction. Descriptor/anchor resolution and programmatic positioning are reads/placement, not observations. Existing progress with a changed anchor is still a saved row with its current version, not an absent row.

**Rationale:** A short Chapter can be fully displayed without another movement. Its first eligible observation can therefore save 100%, while prior acknowledged state remains authoritative until that save succeeds. Reuse one initial observation/immutable command through callbacks, remount and eligible retry. Fallback within the same intentional entry does not create another visit UUID; hidden, failed, speculative, denied or not-yet-displayed content never qualifies.

**Rejected:** Saving directly from descriptor/fallback positioning, treating valid restoration as new reading, resetting an invalid-anchor row to version 0, or requiring another gesture/control merely to save a fully displayed short Chapter.

## U1: existing validation errors

**Decision:** Invalid parsed reader input uses the existing HTTP 400 `VALIDATION_ERROR`, `ValidationException` and shared error envelope. Semantic wrong-kind/locator validation uses the same field-error contract. No reader-specific validation code or parallel envelope is introduced. Use the existing strictQueryEncoding mode, which separately rejects malformed raw query encoding as HTTP 400 `BAD_REQUEST`.

**Evidence:** `apps/api/src/core/errors/validation.error.ts` fixes the validation status/code. `apps/api/src/middlewares/validation.middleware.ts` formats target-prefixed fields exactly once and throws `ValidationException`; its strictQueryEncoding branch throws `BadRequestException`. `apps/api/src/middlewares/error-handler.middleware.ts` maps application errors into the existing envelope. `packages/contracts/src/http/http.schema.ts` defines `errorEnvelopeSchema`, `fieldErrorSchema` and both common error codes.

**Rationale:** Shared `errors: [{ field, message }]` with body/params/query prefixes lets reader callers reuse current safe error handling. Error messages must not echo protected locator values, submitted secrets or provider diagnostics. Preserve the existing distinct authority/conflict/service codes and actual parser handling rather than labelling every HTTP 400 or unexpected failure as request validation.

**Rejected:** An unnamed future reader validation code, a second field-error shape, or replacing every failure with `VALIDATION_ERROR`.

## Remaining boundaries

No technical unknown is disguised as a resolved product decision. Requirements approval, P06 exit, OD-001–OD-003, real backend/browser evidence and deployment-specific backup/rollout remain explicit gates. Raw open retention follows the existing required-history boundary for this feature; no automatic purge or new long-term analytics/retention product is introduced. Operational retention changes need their own approved policy rather than an invented deletion job.
