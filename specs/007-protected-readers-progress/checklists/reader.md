# Reader Requirements Quality Checklist: Protected Readers, Progress, Completion, and Resume

**Purpose**: Assess completeness, clarity, consistency, measurability and coverage of P07's written requirements and proposed design
**Created**: 2026-11-02
**Feature**: P07 — Protected Readers, Progress, Completion, and Resume; [spec.md](../spec.md), [plan.md](../plan.md)
**Review Status**: Reviewed 2026-11-02 under the IMPLEMENT preflight; CHK001–CHK040 are written-quality reviewed and supported. This is requirements/design quality only, never implementation, backend, predecessor or presentation acceptance
**Depth**: Standard, prioritized by material reader/data/authority risks
**Audience / timing**: Requirements reviewer, before task authorization and implementation preflight
**Scope**: CHECKLIST only; P07 requirements across protected reading, progress/completion/resume, deliberate opens, media, preservation, dependencies and evidence

Apply the [constitution](../../../.specify/memory/constitution.md) and CHECKLIST section of the [command contract](../../../docs/workflow/speckit-prompts.txt). The existing P05/media exceptions retain only their stated P02/P04/P05 scope; no P07 presentation permission follows. Preserve the complete current frontend. P06, separate requirements acceptance and OD-001–OD-003 remain open gates, independent of checklist generation or a later written-quality review.

## Reference key

- **Spec**: [requirements and stable FR identifiers](../spec.md#functional-requirements), [four clarification decisions](../spec.md#session-2026-11-02), [acceptance evidence](../spec.md#acceptance-evidence-mandatory), [success criteria](../spec.md#measurable-outcomes) and named OD gates.
- **Plan**: [scope and preservation](../plan.md#scope-and-preservation), [Constitution Check](../plan.md#constitution-check), [backend acceptance](../plan.md#backend-acceptance-and-existing-ui-integration), [ownership](../plan.md#project-structure-and-code-ownership), [verification and review](../plan.md#verification-and-review), and their named subsections.
- **Data**: [data-model.md](../data-model.md), especially Locator and content token, ChapterOpen — one deliberate visit fact, Save transaction, Derived Work resume and history, and Forward migration, compatibility and recovery.
- **API**: [reader-api.md](../contracts/reader-api.md), especially Common authority, shape and privacy; Reader descriptor; Progress read and save; Work resume; Deliberate opens and aggregates; and Errors and recovery. These are proposed contracts, not claims of implemented interfaces.
- **Guide**: [quickstart.md](../quickstart.md), which specifies future verification boundaries rather than recording executed acceptance.
- **Research**: [research.md](../research.md), especially the rationale, rejected alternatives and Remaining boundaries.

References identify the written evidence to review; their presence does not answer or approve an item. Ambiguity/Conflict/Gap tags identify questions requiring particular scrutiny, not established implementation findings.

## Requirement Completeness

- [x] CHK001 Are P07 deliverables, exclusions and fixture-replacement boundaries explicit, including the limits on bookmark/rating, community, notification, appearance, advertising and release work? [Completeness; Spec Scope and Current Reality, FR-033–FR-034; Plan Scope and preservation]
- [x] CHK002 Are all reader actors and current account, ownership, publication, readiness and page-association requirements specified separately from administrator preview authority? [Completeness; Spec FR-001–FR-006, FR-021; API Common authority, shape and privacy]
- [x] CHK003 Are required loading, no-progress, pending, acknowledged, failed, conflicting, denied and unavailable states documented with their permitted feedback surfaces or explicit missing-surface gates? [Completeness; Spec FR-026, FR-032, OD-001–OD-003; Plan Scope and preservation]
- [x] CHK004 Are request/output bounds, permitted personal projections, error distinctions and retry outcomes specified for each protected reading and state-changing operation? [Completeness; Spec FR-005–FR-006, FR-021, FR-026; API Endpoints, Errors and recovery]
- [x] CHK005 Is the canonical per-user/Chapter progress model and derived per-Work resume defined, including independence from bookmarks and ratings? [Completeness; Spec FR-018, FR-024, FR-027; Data Derived Work resume and history]

## Requirement Clarity

- [x] CHK006 Is approximate percentage defined from the readable foreground content area, with a clear distinction between the useful resume position and the reached reading edge? [Clarity; Spec FR-018–FR-019; Data Locator and content token]
- [x] CHK007 Is the authoritative winner for same-base competing progress changes explicit, including cross-Chapter resume ordering and rejection of client-clock or highest-percentage precedence? [Clarity; Spec FR-022, FR-024, SC-004; Data Save transaction]
- [x] CHK008 Are coalescing, unchanged-state handling, one unsettled save and acknowledgement uncertainty specified without promising durable saving during browser exit? [Clarity; Spec FR-020, FR-022, FR-026; Plan Technical Context, Reader lifecycle design]
- [x] CHK009 Are direct Chapter entry, automatic valid restoration, no saved position, changed-anchor fallback and unavailable-Chapter outcomes clearly distinguished? [Clarity; Spec FR-024–FR-025, SC-002; API Work resume]
- [x] CHK010 Is an intentional reading visit defined precisely enough to distinguish replay/remount/retry from a later deliberate entry and from speculative activity? [Clarity; Spec FR-028–FR-029; API Deliberate opens and aggregates]

## Requirement Consistency

- [x] CHK011 Are all four clarification answers reflected consistently in the scenarios, requirements, data model and proposed contract, without retaining contradictory alternatives? [Consistency; Spec Clarifications, FR-019, FR-022, FR-025; Data Save transaction; API Progress read and save]
- [x] CHK012 Are completion at the unrounded 75% threshold, retained completion during backward reading and zero unrelated business effects consistent throughout the artifacts? [Consistency; Spec FR-023, SC-003; Data ReadingProgress — one current position; API Progress read and save]
- [x] CHK013 Are current catalog eligibility and private-page authority consistent across reading, media and resume requirements without broadening public-image or administrator permissions? [Consistency; Spec FR-002–FR-006, FR-027; API Common authority, shape and privacy, Work resume]
- [x] CHK014 Are privacy, existence-disclosure and unavailable-history rules consistent for normal responses, metadata-only responses, early errors and retained personal state? [Consistency; Spec FR-005–FR-006, FR-027, FR-030; API Common authority, shape and privacy, Errors and recovery; Data Derived Work resume and history]
- [x] CHK015 Do preservation requirements and OD-001–OD-003 remain consistent with the exact constitutional exceptions, without implying that a specification, plan or checklist approves presentation changes? [Consistency; Spec FR-032–FR-034, OD-001–OD-003; Plan Scope and preservation, Constitution Check]

## Acceptance Criteria Quality

- [x] CHK016 Does every material requirement have identifiable acceptance evidence and measurable outcomes, with written-quality approval distinguished from executed acceptance? [Traceability; Spec FR-001–FR-034, AE-001–AE-010, SC-001–SC-010; Plan Verification and Review]
- [x] CHK017 Are image transfer, eligibility-window, retained-resource, encoded-byte, decoded-pixel and temporary-still limits stated with clear units and measurement boundaries? [Measurability; Spec FR-009–FR-015, SC-005–SC-006; Guide Long illustrated Chapter and presentation evidence]
- [x] CHK018 Are protected-data absence and zero reader advertising/detection specified as observable outcomes covering shared dependencies and failure states, rather than assumed from a flag or fixture? [Measurability; Spec FR-005–FR-006, FR-031, AE-001–AE-002, AE-008, SC-001, SC-008]
- [x] CHK019 Are the required real persistence, authority, rollback, client-lifecycle and browser evidence boundaries assigned to concrete future owners without substituting one kind of evidence for another? [Acceptance Criteria; Spec AE-001–AE-010; Plan Verification and Review; Guide Focused verification after implementation]

## Scenario Coverage

- [x] CHK020 Are primary and alternate reading journeys specified for both content types, both illustrated modes, direct Chapter entry, fresh-session resume and existing local typography preferences? [Coverage; Spec User Stories 1–4, FR-007–FR-008, FR-016–FR-017, FR-024–FR-025]
- [x] CHK021 Are anonymous/login-return, expired, unverified, suspended, account-change and publication-withdrawal scenarios defined, including which later authoritative result may recover denied access? [Coverage; Spec FR-002–FR-004, FR-014, FR-021; Plan Reader lifecycle design]
- [x] CHK022 Are failed/uncertain saves, duplicate or stale changes, concurrent sessions, pre-conflict queued movement and late results after scope changes covered by explicit recovery requirements? [Coverage; Spec FR-020–FR-022, FR-026, AE-003–AE-004; Data Save transaction]
- [x] CHK023 Are visible-image failure, individual retry, jump/reversal, motion-policy changes and resource teardown covered without borrowing unauthorized administrator feedback presentation? [Coverage; Spec FR-009–FR-015, OD-003, AE-006; Plan Reader lifecycle design]
- [x] CHK024 Are open-command failures and retries defined independently of successful content delivery, saved progress and completion, without fabricated counts or read-induced activity? [Coverage; Spec FR-028–FR-030, AE-007; API Deliberate opens and aggregates]

## Edge Case Coverage

- [x] CHK025 Are malformed/unknown/mismatched destinations, numbering gaps, first/last Chapter boundaries and empty/unready content specified without silent replacement content? [Edge Cases; Spec FR-001, FR-003, FR-007, Edge Cases; API Reader descriptor]
- [x] CHK026 Are one-page, very tall and fully visible short Chapters, deliberate jumps and below/exactly/above-75% positions addressed consistently with approximate rather than proven consumption? [Edge Cases; Spec FR-019, FR-023, User Story 5, SC-003; API Progress read and save]
- [x] CHK027 Are removed/replaced/reordered illustrated pages and changed, out-of-range or ambiguously duplicated text anchors addressed without guessing, discarding history or claiming successful restoration? [Edge Cases; Spec FR-025, FR-027, AE-005; Data Locator and content token]
- [x] CHK028 Are the rolling seven-day lower boundary, future timestamps, visit identity reuse and concurrent duplicate visits specified without exposing individual reading histories? [Edge Cases; Spec FR-028–FR-030, SC-007; Data ChapterOpen — one deliberate visit fact; API Deliberate opens and aggregates]

## Non-Functional Requirements

- [x] CHK029 Are performance/resource requirements limited to approved media bounds and clearly labelled technical defaults, without invented capacity, latency or native/GPU memory guarantees? [Clarity; Spec FR-009–FR-015, SC-005; Plan Technical Context; Guide Long illustrated Chapter and presentation evidence]
- [x] CHK030 Are Arabic/RTL, keyboard/focus, responsive, stable-geometry and reduced-motion requirements specified within the current design, with presentation-changing accessibility corrections retained as owner gates? [Coverage; Spec FR-013, FR-015, FR-032, AE-009; Plan Applicable rules and skills; Guide Long illustrated Chapter and presentation evidence]
- [x] CHK031 Are anti-abuse, sensitive-data redaction, transient cache/resource ownership and session isolation requirements stated for all protected and personal state? [Completeness; Spec FR-005–FR-006, FR-014, FR-021, FR-030; API Common authority, shape and privacy; Plan Technical Context]
- [x] CHK032 Are history retention, minimal visit data and any deferred retention-policy decisions stated explicitly without inventing a deletion, offline-history or analytics feature? [Assumption; Spec FR-018, FR-027, FR-030; Data ChapterOpen — one deliberate visit fact, Derived Work resume and history; Research Remaining boundaries]

## Dependencies and Assumptions

- [x] CHK033 Are P04/P06 prerequisite exits and inherited media/catalog dependencies identified separately from dated technical evidence and earlier isolated-development exceptions? [Dependency; Spec Scope and Current Reality; Plan Dependencies Accepted, Constitution Check]
- [x] CHK034 Is complete required backend review and real acceptance an explicit prerequisite for every dependent frontend binding, with both ordered groups retained in one selected feature? [Dependency; Spec FR-034; Plan Backend Acceptance and Existing-UI Integration]
- [x] CHK035 Are P06-owned producer/consumer mappings identified or explicitly deferred until that prerequisite exists, without treating personal fixtures as persistent contracts? [Dependency, Gap; Spec FR-024, FR-033–FR-034; Plan Project Structure and Code Ownership; API Work resume]
- [x] CHK036 Are requirements review, backend admission, phase exit, deployment and release distinguished with their own authority/evidence boundaries, including safe populated upgrade and recovery obligations? [Completeness; Spec FR-034, SC-010; Plan Constitution Check; Data Forward migration, compatibility and recovery; Guide Phase exit and recovery]

## Ambiguities and Conflicts

- [x] CHK037 Is the boundary between first useful unsaved foreground display and programmatic restoration/fallback precise enough to exclude unintended saves, especially after a changed-content fallback? [Ambiguity; Spec Clarifications, FR-019, FR-025; Plan Reader lifecycle design; API Progress read and save]
- [x] CHK038 Is the distinction between latest-command acknowledgement replay and a superseded retry's conflict consistent with the specification's one-accepted-result wording and safe uncertain-acknowledgement recovery? [Conflict; Spec FR-022, Authority, Privacy, and State Truth; Data Save transaction; API Progress read and save]
- [x] CHK039 Are complete eligible Chapter selection and bounded metadata requirements reconciled with the frozen existing selector, with any missing interaction retained as an owner gate rather than omitted behavior? [Conflict; Spec FR-007, FR-032, OD-002–OD-003; API Reader descriptor; Guide Long illustrated Chapter and presentation evidence]
- [x] CHK040 Are existing versus proposed owners and applicable guide/B/F obligations, including B33, clearly distinguished, with matching skill reviews and separate requirements/engineering-standards verdicts required? [Clarity; Spec FR-034, AE-009; Plan Project Structure and Code Ownership, Applicable rules and skills, Verification and Review]

## Review Evidence

This run creates CHK001–CHK040 only; it neither evaluates their answers nor approves them. The separate built-in [SPECIFY checklist](requirements.md), its existing markers and historical notes remain unchanged.

During a separately authorized requirements review, record concise written evidence for each item and preserve its ID/text. A checked item means the requirements/design are complete, clear, consistent and testable; it does not mean code exists, tests passed, P06 was accepted or presentation changes were approved. Future execution acceptance belongs in tasks and execution evidence. Approval markers remain read-only during implementation. Unresolved items/gates stay visible; no automatic proceed-anyway, inferred approval or continuation to another command.

### Review record — 2026-11-02, IMPLEMENT preflight (requirements quality only)

Scope of this record: evidence-based written-quality review of CHK001–CHK050 against the actual P07 written artifacts. Item text and IDs are preserved; only approval markers changed. This record does not accept P06 (G1), backend admission (G2), presentation admission (G3), phase exit (G4), any implementation, test or release outcome.

| Item   | Supporting written evidence                                                                                                                                                                                             |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CHK001 | spec Scope and Current Reality: Deliverables, Explicit exclusions (P06/P08/P09/P10/P13/P14), Fixture and local sources; FR-033 (remove only replaced reader/progress fixture paths)                                     |
| CHK002 | FR-002, FR-003; spec Authority/Privacy/State Truth "Actors"; API Common authority (ADMIN reading uses ordinary-user eligibility; preview separate)                                                                      |
| CHK003 | FR-026; spec "Truthful state"; OD-001–OD-003 gate table in spec Scope                                                                                                                                                   |
| CHK004 | API Endpoints table and Common-authority bounds; API Errors and recovery; data-model Save transaction steps 1–6                                                                                                         |
| CHK005 | data-model "ReadingProgress — one current position" and "Derived Work resume and history"; FR-018, FR-024, FR-027                                                                                                       |
| CHK006 | FR-019; data-model Locator and content token ("leading useful location" vs "trailing visible reading edge"); Clarification Q4                                                                                           |
| CHK007 | FR-022; data-model Save transaction steps 5–6; SC-004                                                                                                                                                                   |
| CHK008 | FR-020; data-model save-transaction closing paragraph; plan Reader lifecycle design (one unsettled command)                                                                                                             |
| CHK009 | FR-025; API Work resume states none/available/unavailable; User Story 1 scenario 5 and User Story 4 scenario 4                                                                                                          |
| CHK010 | FR-028, FR-029; plan Reader lifecycle design (one visit UUID per intentional entry); data-model ChapterOpen unique (userId, visitId)                                                                                    |
| CHK011 | Five clarification answers mapped to FR-019/FR-022/FR-025, data-model Locator/Save transaction and API progress sections; superseded alternatives removed in research "Rejected" lists                                  |
| CHK012 | FR-023; data-model percentage/completedAt rows; API Progress read and save; SC-003                                                                                                                                      |
| CHK013 | FR-003; plan Technical Context Media row; research "Rejected" (generic asset permissions); API Common authority                                                                                                         |
| CHK014 | FR-005, FR-006, FR-027, FR-030; API Common authority, Errors and recovery, Work resume unavailable state; plan reader-scoped no-store before parsing/auth                                                               |
| CHK015 | FR-032; spec exception-scoping paragraph; plan Constitution Check row 2 (BLOCKED); this checklist's Review Evidence note                                                                                                |
| CHK016 | AE-001–AE-010 covering FR-001–FR-034 (union verified item by item); SC-001–SC-010; AE-011 and "Unverified boundaries"                                                                                                   |
| CHK017 | FR-009–FR-012; plan Technical Context "Media bounds"; quickstart Long illustrated Chapter measurement list                                                                                                              |
| CHK018 | FR-031; AE-008; plan Reader lifecycle design advertising paragraph; SC-008                                                                                                                                              |
| CHK019 | plan Verification and Review table (per-requirement owner and required boundary); AE-001–AE-010 non-substitution clauses ("a mocked transaction is insufficient", "a disabled flag or unit mock alone is insufficient") |
| CHK020 | User Stories 1–4 scenarios, including both illustrated modes, typography preferences, direct Chapter entry and fresh-session resume                                                                                     |
| CHK021 | User Story 1 scenarios 1/3/4; FR-004, FR-014, FR-021; spec Edge Cases (scope change, denial then newer matching read)                                                                                                   |
| CHK022 | FR-020, FR-021, FR-022, FR-026; AE-003, AE-004; plan conflict/refetch rule                                                                                                                                              |
| CHK023 | FR-013, FR-014, FR-015; User Story 2 scenarios 3–5; OD-003 prohibition on transplanting administrator UI                                                                                                                |
| CHK024 | FR-029; API Deliberate opens and aggregates; User Story 6 scenarios 1–3                                                                                                                                                 |
| CHK025 | spec Edge Cases bullet 1; FR-001, FR-003, FR-007; API Reader descriptor (ordered summaries, skipping gaps)                                                                                                              |
| CHK026 | spec Edge Cases bullet 3; User Story 5 scenario 5; FR-019, FR-023                                                                                                                                                       |
| CHK027 | FR-025; data-model Locator and content token (unique exact block match, ambiguous → fallback); AE-005                                                                                                                   |
| CHK028 | FR-030; data-model ChapterOpen aggregation window and uniqueness; AE-007                                                                                                                                                |
| CHK029 | FR-012 (not a native/GPU guarantee); plan Technical Context save-timing and limits labels; SC-005                                                                                                                       |
| CHK030 | FR-013, FR-015, FR-017, FR-032; AE-009 (presentation-changing corrections remain owner decisions); quickstart RTL/keyboard evidence list                                                                                |
| CHK031 | FR-021 (anti-abuse/CSRF), FR-005, FR-014; API no-body/no-locator logging rule; spec Key Entities (transient resources end with their scope)                                                                             |
| CHK032 | FR-030; data-model ChapterOpen (no fingerprint/IP/user-agent/text/history; no automatic purge); research Remaining boundaries (retention policy deferred)                                                               |
| CHK033 | spec Scope "Dependencies and accepted gates"; plan Dependencies Accepted and Constitution Check; legacy closeout reuse stated as dated evidence                                                                         |
| CHK034 | spec Scope "Backend acceptance before dependent UI integration"; plan Backend Acceptance steps 1–5; FR-034                                                                                                              |
| CHK035 | plan Resume consumers row plus "Re-inspect the completed P06 library/dashboard before binding them"; API Work resume ("exact P06 producer paths must be inspected"); tasks.md "P06 owner binding"                       |
| CHK036 | tasks.md gates G0–G4; data-model Forward migration, compatibility and recovery; quickstart Phase exit and recovery; SC-010                                                                                              |
| CHK037 | FR-019, FR-025; plan Reader lifecycle design; API Progress read and save; research A1 section                                                                                                                           |
| CHK038 | data-model Save transaction step 3; API Progress read and save (latest-command replay vs superseded 409); research "Replay boundary"; spec "Duplicates and recovery"                                                    |
| CHK039 | API Reader descriptor selector paragraph; OD-002; quickstart selector owner-gate sentence                                                                                                                               |
| CHK040 | plan Project Structure and Code Ownership plus its B33 paragraph; plan Applicable rules and skills; AE-009; tasks.md review-after-every-batch rule                                                                      |
| CHK041 | Five clarification answers traced to spec FR-019/FR-025, plan Reader lifecycle design, data-model Locator and Save transaction, API Progress read and save, quickstart step 5                                           |
| CHK042 | plan Reader lifecycle design bullets 4–5; API Progress read and save second paragraph; data-model "programmatic restoration/fallback positioning never write"                                                           |
| CHK043 | FR-019, FR-023, FR-025; User Story 5 scenario 5; quickstart step 5                                                                                                                                                      |
| CHK044 | FR-017, FR-019; AE-004 exclusion list; quickstart step 5 (hidden/failed/denied/speculative/not-yet-displayed)                                                                                                           |
| CHK045 | data-model "A changed anchor is not a missing progress row" (version N, expectedVersion 0 only when absent); API "state: saved … version N, not 0"; FR-025                                                              |
| CHK046 | API Progress read and save (duplicate/uncertain acknowledgement paragraph); FR-020, FR-022; AE-004                                                                                                                      |
| CHK047 | plan Reader lifecycle design (fallback/content replacement keeps the visit UUID); API Work resume (no new visit ID from fallback); FR-028; quickstart step 6                                                            |
| CHK048 | plan Request validation protocol; API Errors and recovery (VALIDATION_ERROR envelope, exactly one body/params/query prefix, extra-field target, no reader validation code); research U1                                 |
| CHK049 | API 400 BAD_REQUEST row for strictQueryEncoding plus the "does not remap … 401/403/404/409/429/503" paragraph; research U1                                                                                              |
| CHK050 | AE-004, AE-005; quickstart steps 2 and 5; API contract rows; this checklist's amendment note; tasks.md gate table                                                                                                       |

Review result: all 50 items supported by written evidence; no item was marked without a named source, and no requirement, spec, plan, contract or task was changed to obtain this result. Remaining gates are unchanged by this review: G1 (P06 absent), G2 (backend admission), G3 (OD-001–OD-003), G4 (phase exit).

## Amendment: Fallback, Display and Validation Errors

**Amended**: 2026-11-02
**Focus / depth**: Standard; amended initial-display eligibility, acknowledgement, concurrency and validation-error requirements
**Audience / timing**: Requirements reviewer, after the P07 CLARIFY/PLAN amendments and before implementation admission
**Review Status**: Reviewed 2026-11-02 under the IMPLEMENT preflight; CHK041–CHK050 are written-quality reviewed and supported, consistent with CHK011 and CHK037 reviewed against the same five-clarification set

The original reference key and CHK011 describe the first four clarification decisions. The current [clarification session](../spec.md#session-2026-11-02) records five; review CHK011 against all five together with CHK041 below. The original generation notes, CHK001–CHK040 text and all review markers are preserved. CHK042–CHK044 refine CHK037's initial-display/fallback boundary without equating a changed-anchor saved row with an absent row.

### Consistency and Initial-Display Eligibility

- [x] CHK041 Are all five clarification decisions, including the A1 follow-up, reflected consistently in the spec, plan, data model, proposed contract and future verification criteria? [Consistency; Spec Clarifications, FR-019, FR-025, AE-004–AE-005, SC-002; Plan Reader lifecycle design; Data Locator and content token; API Progress read and save; Guide Smallest real reading journey]
- [x] CHK042 Is the distinction explicit between descriptor/anchor reads and programmatic positioning causing no save, first useful foreground display after positioning qualifying for normal coalesced saving when no valid acknowledged position survives, and valid restoration plus its initial display requiring later deliberate reading before any new progress save or Work-resume change? [Clarity; Spec FR-019, FR-025; Plan Reader lifecycle design; API Progress read and save, Work resume]
- [x] CHK043 Are fully visible short-Chapter criteria explicit about reaching 100% without another gesture, dwell timer or control after invalid-anchor fallback, claiming completion only on acknowledgement, and retaining prior acknowledged position/completion claims when acknowledgement fails? [Acceptance Criteria; Spec User Story 5, FR-019, FR-023, FR-025–FR-026, AE-004–AE-005, SC-002; API Progress read and save; Guide Smallest real reading journey]
- [x] CHK044 Are initial-observation exclusions specified for hidden, speculative, failed, denied and not-yet-displayed content, without treating positioning, layout, mode or preference changes alone as new reading? [Coverage; Spec FR-019, FR-025, AE-004; Plan Reader lifecycle design; Guide Smallest real reading journey]

### State, Retry and Visit Boundaries

- [x] CHK045 Is a changed-anchor saved row clearly distinguished from no progress, retaining its authoritative version N rather than resetting to 0, with a new eligible observation using a fresh command identity, current content token and valid current locator while prior acknowledged history remains authoritative until success? [Consistency; Spec FR-021–FR-022, FR-025–FR-026; Data Locator and content token, Save transaction; API Progress read and save]
- [x] CHK046 Are duplicate-observation and recovery requirements explicit for repeated callbacks, rerender, remount and uncertain acknowledgement, retaining one unsettled save and the same immutable command identity for an eligible retry, while conflict reconciliation still requires new meaningful reading before a fresh command? [Recovery; Spec FR-020–FR-022, AE-004; Plan Reader lifecycle design; API Progress read and save; Guide Smallest real reading journey]
- [x] CHK047 Are progress eligibility and deliberate-open requirements specified independently, so fallback/content replacement within the same intentional entry creates no new visit identity, while a later intentional entry remains distinct? [Clarity; Spec FR-028–FR-029; Plan Reader lifecycle design; API Work resume, Deliberate opens and aggregates; Guide Smallest real reading journey]

### Validation-Error Contract and Evidence

- [x] CHK048 Are parsed-input validation failures assigned exactly HTTP 400 `VALIDATION_ERROR` with the existing error envelope and safe `errors: [{ field, message }]`, exactly one body/params/query field prefix, and explicit coverage of extra fields, invalid identities, wrong content kind and non-finite/out-of-bound locations without a new reader validation code? [Completeness; Spec FR-005–FR-006, FR-021; Plan Request validation protocol; API Errors and recovery; Research U1: existing validation errors]
- [x] CHK049 Is malformed raw query encoding under strictQueryEncoding explicitly assigned the distinct existing HTTP 400 `BAD_REQUEST`, without relabelling unexpected parser failures or the separate authentication, CSRF, not-found, conflict, rate-limit and service-unavailable outcomes as parsed-input validation? [Clarity; Plan Request validation protocol; API Errors and recovery; Research U1: existing validation errors]
- [x] CHK050 Are the amended fallback/display and exact validation-error rules traceable to measurable future contract, hook/component and browser evidence at their appropriate boundaries, with checklist generation kept separate from requirements approval, P06/backend acceptance and OD-001–OD-003 resolution? [Traceability; Spec AE-001, AE-004–AE-005, SC-002; Plan Constitution Check, Verification and Review; Guide Smallest real reading journey; Tasks Gates, evidence and ownership]

This amendment appends ten requirements-quality questions only. It does not evaluate or approve any checklist item, amend spec/plan/tasks, accept an implementation gate or authorize another command. The built-in [SPECIFY checklist](requirements.md), its markers and historical notes remain unchanged.
