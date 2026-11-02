# Requirements Readiness Checklist: Bookmarks, Ratings, Library, and Dashboard Basics

**Purpose**: Assess completeness, clarity, consistency, measurability and coverage of P06's written requirements/design before task preparation and separately authorized implementation review.
**Created**: 2026-11-02
**Feature**: P06 — Bookmarks, Ratings, Library, and Dashboard Basics; `specs/008-bookmarks-ratings-library`
**Review Status**: Generated; CHK001–CHK040 are unreviewed and unchecked.
**Depth / audience**: Standard, risk-focused cross-artifact review for the requirements reviewer before TASKS/IMPLEMENT; not a release or runtime acceptance checklist.

Apply the [constitution](../../../.specify/memory/constitution.md) and CHECKLIST section of the [operating contract](../../../docs/workflow/speckit-prompts.txt). Existing P05/media-foundation exceptions keep their exact scopes and grant P06 no presentation exception. Generation supplies no requirements approval, implementation permission or waiver of predecessor/backend/presentation gates.

Reference labels below identify the [Spec](../spec.md), [Plan](../plan.md), [Model](../data-model.md), [Contract](../contracts/library-http.md), [Research](../research.md) and [Quickstart](../quickstart.md). FR/SC/AE/OD identifiers refer to the Spec; named sections refer to the linked document. The [roadmap](../../../PLAN.md) owns phase scope/dependencies, and the [review procedure](../../../docs/engineering/code-review.md) owns separate requirements and engineering-standards verdicts. The existing built-in [SPECIFY quality checklist](requirements.md) is separate and unchanged.

## Scope, Frontend Freeze and Backend Gate

- [ ] CHK001 Is P06's roadmap title, selected feature and artifact binding explicit without equating roadmap phase, directory number, Git branch or an internal delivery group? [Clarity, Spec §Scope and Current Reality; Plan §Constitution Check]
- [ ] CHK002 Are the bookmark/rating/library/dashboard deliverables and all later-phase exclusions explicit, including no reader/progress/opens, notification delivery, gift ownership, rating deletion or new product destination? [Completeness, Spec §Scope and Current Reality; Spec §FR-008, FR-018–FR-019]
- [ ] CHK003 Are predecessor technical acceptance, inherited development exceptions and actual deployment/release obligations distinguished without extending an earlier exception to P06? [Dependency, Spec §Scope and Current Reality; Plan §Scope and preservation]
- [ ] CHK004 Is the entire required backend group and its acceptance boundary defined before dependent frontend integration, with partial services, fixtures and requirements checkmarks explicitly insufficient? [Completeness, Spec §FR-027; Plan §Backend Acceptance and Existing-UI Integration]
- [ ] CHK005 Are the existing frozen routes, surfaces, static copy and presentation boundaries identified, with runtime data binding distinguished from a presentation change? [Clarity, Spec §FR-019, FR-025; Plan §Scope and preservation]
- [ ] CHK006 Do OD-001–OD-003 identify the missing/conflicting surfaces, preserved outcomes and separate owner/amendment decision needed, while distinguishing blocked dependent UI/phase acceptance from independent permitted backend work? [Conflict, Spec §OD-001–OD-003; Plan §Constitution Check; Plan §Complexity and Unresolved Decisions]

## Applicable Behavior and Evidence Requirements

### Requirement Completeness

- [ ] CHK007 Are visitor, active verified, pending-verification, suspended and ADMIN-as-personal-user permissions defined consistently, including current account checks and exclusive ownership of personal state? [Completeness, Spec §FR-001–FR-003; Spec §Authority, Privacy, and State Truth]
- [ ] CHK008 Is eligible public Work availability defined through the accepted visibility rules, with non-disclosing unknown/hidden outcomes and an explicit exception allowing removal of an owned unavailable bookmark? [Clarity, Spec §FR-003, FR-016; Research §R3; Contract §Operations]
- [ ] CHK009 Are one-bookmark uniqueness, duplicate saved-date preservation, repeated removal, rating/history independence and the new saved date after a real undo/re-save specified? [Completeness, Spec §FR-004–FR-006; Model §Lifecycle and independence]
- [ ] CHK010 Are one editable integer 1–5 rating, same-score repetition, replacement rather than extra votes, arithmetic mean/count and the zero-vote unrated case fully defined? [Completeness, Spec §FR-008–FR-010; Spec §SC-002; Contract §Output shapes and privacy invariants]
- [ ] CHK011 Are retention and contribution rules explicit after Work withdrawal/archive, republication and account suspension, without implying rating moderation or deletion? [Completeness, Spec §FR-011; Model §Lifecycle and independence]

### Requirement Clarity

- [ ] CHK012 Are title search normalization/bounds, content-family and status filters, default/alternative sorts, deterministic ties and bounded traversal defined without imposing an unrelated total-library cap? [Clarity, Spec §FR-012; Contract §List query and deterministic results; Model §Library entries]
- [ ] CHK013 Are full saved totals, filtered-result counts, bounded previews and available-family/unclassified-unavailable subtotals distinguished, including their consistency relationship? [Clarity, Spec §FR-013, FR-017; Contract §Output shapes and privacy invariants]
- [ ] CHK014 Are saved-date meaning and latest eligible Chapter selection defined over the complete eligible Chapter set, with an explicit no-eligible-Chapter outcome and no protected-content implication? [Clarity, Spec §FR-014; Model §Read snapshots, aggregation and projections]
- [ ] CHK015 Are minimal unavailable library entries distinguished from private command-reconciliation state, with own retained scores, stable identity and empty unknown state justified without creating content authority or an existence leak? [Clarity, Spec §FR-002, FR-007, FR-015; Model §Stable private readback; Contract §Output shapes and privacy invariants]

### Requirement Consistency

- [ ] CHK016 Are the public aggregate and private personal-state boundaries consistent across spec and contract, including credential-free public browsing and exclusion of personal facts from public page data? [Consistency, Spec §FR-002, FR-010, FR-023; Contract §Shared owners and protocol; Plan §Responsibility and integration rules]
- [ ] CHK017 Do uncertainty requirements consistently distinguish acknowledgement, current matching readback, attribution to the original request, a different authoritative state and failed readback, while preserving normal session recovery and prohibiting automatic uncertain mutation replay? [Consistency, Spec §Clarifications; Spec §FR-007, FR-020; Contract §Failure and concurrency contract]
- [ ] CHK018 Are same-session reconciliation, other-session read-triggered freshness, local logout and subsequently observed remote denial consistent, without promising polling, instant remote detection or cross-browser updates? [Consistency, Spec §FR-017, FR-021; Spec §SC-005; Contract §Failure and concurrency contract]

### Scenario Coverage

- [ ] CHK019 Are both authoritative orders of withdrawal versus a new bookmark/rating change specified, with denied unapplied writes versus retained unavailable relations clearly distinguished? [Coverage, Spec §FR-016; Spec §User Story 4; Model §Mutation transaction protocol]
- [ ] CHK020 Are repeated and genuinely competing saves/removals/rating changes distinguished, including committed-order winners, independent accounts and the prohibition on client-time/highest-score conflict rules? [Coverage, Spec §FR-004–FR-009; Spec §Assumptions; Model §Mutation transaction protocol]
- [ ] CHK021 Are terminal denial and recovery requirements defined for old replies, transient failures, cache changes, reset/remount, wrong Work/query/session and newer matching authoritative recovery, including the same account signing in again? [Coverage, Spec §FR-016, FR-020–FR-021; Plan §Responsibility and integration rules; Spec §AE-006]
- [ ] CHK022 Are lost-response recovery requirements complete for committed/uncommitted outcomes, matching/different/readback-failed states, pending duplicate prevention and late completion after teardown? [Coverage, Spec §FR-007, FR-020; Spec §User Stories 1–2; Contract §Failure and concurrency contract]
- [ ] CHK023 Are empty, filtered-empty, out-of-range, absent latest Chapter, request failure, refresh and stale-known outcomes distinguished in the written requirements, including recovery after last-page removal? [Coverage, Spec §FR-012–FR-014, FR-020; Spec §User Story 3; Contract §List query and deterministic results]

### Edge Case Coverage

- [ ] CHK024 Are equal sort values, literal special-character title search, page/offset boundaries, all supported Work families/story statuses and unavailable-only selections addressed without hidden-metadata inference? [Edge Case, Spec §FR-012–FR-015; Spec §Edge Cases; Contract §List query and deterministic results]
- [ ] CHK025 Are honest deferred states defined for progress/resume, gifts/appearance and notifications, including the distinction between absent capability and an authoritative zero/empty personal result? [Edge Case, Spec §FR-018; Spec §User Story 5; Spec §OD-003]

### Non-Functional Requirements

- [ ] CHK026 Are allowlisted public/private outputs and prohibited fields specified for unavailable content, personal relations, errors, logs and retained client state, rather than relying on presentation alone for privacy? [Completeness, Spec §FR-002, FR-015, FR-022–FR-023; Contract §Output shapes and privacy invariants; Contract §Compatibility and acceptance]
- [ ] CHK027 Are existing session, current-account, ownership, CSRF, safe-return and abuse-limit requirements documented with their actual scope, without claiming distributed/per-user controls or adding unrelated security policy? [Clarity, Spec §FR-001, FR-022; Plan §Applicable authoring/review baseline; Contract §Shared owners and protocol]
- [ ] CHK028 Are strict input/output distinctions documented for invalid scores, identifiers, privileged fields, bodyless versus explicit empty input, missing/null values, malformed queries and unrecognized fields? [Completeness, Spec §FR-022; Contract §Operations; Contract §Output shapes and privacy invariants; Contract §Failure and concurrency contract]
- [ ] CHK029 Are pending, acknowledged success, conflict, denial, rate-limited/recoverable failure and uncertain outcome categories specified without false success, false absence, raw internal details or uncontrolled retry? [Consistency, Spec §FR-007, FR-020–FR-022; Contract §Failure and concurrency contract]
- [ ] CHK030 Are keyboard, labels/announcements, focus/recovery, Arabic RTL, narrow/wide layout and reduced-motion requirements bounded to permitted surfaces, with presentation-changing corrections retained as owner gates? [Coverage, Spec §FR-025–FR-026; Spec §SC-007; Plan §Scope and preservation]
- [ ] CHK031 Are Work identity, publication-aware cover delivery, withdrawal and existing Chapter/media access requirements consistent, without granting private content through a bookmark or expanding media/reader scope? [Consistency, Spec §FR-014–FR-016; Plan §Responsibility and integration rules; Spec §Scope and Current Reality]

### Acceptance Criteria Quality

- [ ] CHK032 Can the stated outcomes for uniqueness, persistence, aggregate arithmetic, list membership, private unavailable state and cross-surface agreement be objectively assessed without invented capacity, latency or perfect-security guarantees? [Measurability, Spec §SC-001–SC-008; Plan §Technical Context]
- [ ] CHK033 Are written evidence obligations matched to each material requirement and claim boundary, distinguishing persistence/concurrency, HTTP authority, client lifecycle and actual browser behavior from mocked or status-only evidence? [Traceability, Spec §AE-001–AE-009; Plan §Requirement-to-evidence map]
- [ ] CHK034 Are atomic failure, populated forward upgrade, repeated deployment, preservation and recovery requirements explicit, with no fixture backfill, rewritten migration history or invented dependent writes merely to claim rollback coverage? [Completeness, Spec §FR-024; Spec §AE-003, AE-008; Model §Forward migration, populated data and recovery; Quickstart §Focused implementation verification]
- [ ] CHK035 Does the plan document responsible owners and mandatory file-boundary rules including B33, applicable guide/B/F coverage, matching review skills and separate requirements/engineering verdicts using the same authoring baseline? [Traceability, Spec §FR-027; Plan §Project Structure and Code Ownership; Plan §Applicable authoring/review baseline]
- [ ] CHK036 Are requirements-quality approval, backend admission, phase exit and release distinguished, including fresh/cached/historical evidence and unperformed device, production-data, proxy and recovery boundaries? [Clarity, Spec §FR-027; Spec §AE-008–AE-010; Spec §SC-008; Plan §PLAN verification record and limits]

### Dependencies and Assumptions

- [ ] CHK037 Are the selected defaults for ordering, retained vote contribution, dashboard rated-Work count, undo and privacy-conservative unavailable projections recorded as explicit decisions/assumptions rather than hidden product policy? [Assumption, Spec §Clarifications; Spec §Assumptions; Research §R1–R7]
- [ ] CHK038 Are proposed versus currently implemented data, contracts, owners and surfaces distinguished, with affected existing-data/test-fixture compatibility and no new dependency or future-phase subsystem silently assumed? [Dependency, Spec §Scope and Current Reality; Plan §Technical Context; Plan §Project Structure and Code Ownership; Plan §Narrow compatibility work required by the new foreign keys]

### Ambiguities and Conflicts

- [ ] CHK039 Are the privacy meanings of stable identity, unknown personal state, unavailable entry and eligible new write consistent across spec/model/contract, with any unresolved interpretation explicitly recorded instead of inferred from a fixture or route guard? [Conflict, Spec §FR-002–FR-003, FR-007, FR-015–FR-016; Model §Stable private readback; Contract §Output shapes and privacy invariants]
- [ ] CHK040 Are outstanding decisions and conflicts tied to their owning requirement/artifact and narrow resolution path, without an implied presentation waiver, discarded requirement, automatic next command or fabricated approval? [Ambiguity, Spec §OD-001–OD-003; Plan §Constitution Check; Plan §Complexity and Unresolved Decisions; Contract §Compatibility and acceptance]

## Review Evidence

All 40 items remain unchecked. This command generates questions about the written requirements; it does not answer/approve them. Record concise cited evidence and any unresolved gap only during a separately authorized requirements review, preserving IDs/text. A checked item means its written requirement is complete, clear, consistent and testable, not that application behavior or a future acceptance check passed.

Requirements review cannot approve a constitutional presentation change. Backend execution, browser/physical-device proof, deployment-data/recovery and phase/release acceptance retain their own gates. Implementation acceptance work belongs in later tasks; no task file is generated here. During implementation, requirements approval markers remain read-only.
