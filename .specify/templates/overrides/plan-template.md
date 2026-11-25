# Implementation Plan: [FEATURE]

Apply principle VI of `.specify/memory/constitution.md` and only the recorded
frontend exceptions relevant to this feature. Use `docs/workflow/operating-policy.md`
for selected-phase and command boundaries and `docs/workflow/implementation-handoff.md`
for stage readiness. Preserve accepted artifacts and their IDs.

**Branch**: [verified current branch; no implicit branch creation] | **Date**: [DATE]
**Roadmap Phase**: [exact PHASE_ID and title from PLAN.md]
**Feature Directory**: [exact selected existing feature path]
**Spec**: [matching spec.md] | **Dependencies Accepted**: [evidence or explicit unmet gate]

Use the installed `$speckit-plan` skill and only the PLAN section of
`docs/workflow/speckit-prompts.txt`. Verify the pointer/spec/phase before writes.
Preserve accepted decisions and patch scoped amendments instead of regenerating
existing artifacts without authorization. Internal research/design steps are not
new roadmap phases or implementation permission.

## Summary

[Accepted outcome, current baseline, missing work and smallest adequate approach]

## Scope and preservation

- **Deliverables/exclusions**: [selected phase only; preserve completed foundations]
- **Existing frontend**: [actual frozen routes/components/controls/feedback to reuse, or N/A]
- **Presentation conflicts**: [missing UI/static-copy conflict and required owner decision, or none]
- **Backend group gate**: [whole required group and evidence before dependent UI integration]
- **Owner-recorded exceptions**: [exact existing scope/evidence limits, or none]

No ordinary spec/plan/task request authorizes changes to frozen frontend presentation.
Do not add screens/dialogs, change copy or drop behavior to bypass a conflict.

## Technical Context

- **Language/runtime**: [verify Node/TypeScript versions from owning manifests]
- **Existing packages**: [affected @fury/web, @fury/api, @fury/contracts, @fury/database]
- **Dependencies**: [installed relevant stack; justify/verify additions and lockfile changes]
- **Storage/boundaries**: [actual PostgreSQL/media/provider owners or justified N/A]
- **Test discovery/commands**: [actual manifests/configuration, concrete paths and required services]
- **Target runtime**: [affected existing web/API/process owner; deployment remains separate]
- **Performance/scale**: [only approved measurable requirements; do not invent capacity/coverage targets]
- **Constraints**: [freeze, current authority/contracts, migration/recovery, predecessor gates]

## Constitution Check

_GATE: complete before research and repeat after design. Record PASS with evidence,
N/A with a capability reason, or BLOCKED with the owning decision/correction.
Before research, record scope, current facts and how material questions will be
resolved. After design, check the applicable filled blueprints and the verification
plan. Bounded task briefs are due in TASKS._

1. **Scope/binding**: exact phase/spec/pointer, exclusions, prerequisites, current
   facts and preserved edits; no duplicate feature or repeated completed setup.
2. **Frozen frontend**: existing surfaces named; no route/layout/style/static-copy/
   interaction-presentation changes; missing-surface decisions remain gates.
3. **Backend first**: required complete backend group, realistic acceptance and
   task ordering before dependent frontend; internal groups remain one feature.
4. **Authority/privacy**: actual actor/account/role/ownership/publication/access,
   CSRF/limits, bounded inputs, safe output/error/log/cache/media and secret boundaries.
5. **Contracts**: shared @fury runtime schemas, DTO reuse and exact producer/consumer/
   HTTP/OpenAPI/status/error agreement with compatibility decisions where needed.
6. **Ownership/code quality**: existing composition/controller/service/query/mapper/
   error/type and web api/hooks/model/component owners, B33 class boundaries,
   names/functions/dependency direction, meaningful reuse and justified abstractions.
7. **Data/failure**: constraints, conditional writes/races, transactions, duplicate/
   stale/retry/rollback/history/side effects, safe forward migration/recovery as applicable.
8. **Frontend truth**: existing Arabic/RTL, real pending/error/access/cache/draft states,
   current-session/resource isolation, localized failure mapping and recovery actions,
   accessibility/browser and relevant installed Next docs.
9. **Evidence/skills**: all engineering guides read; applicable B/F IDs and matching
   skill timing; actual test-file work, services, focused/shared/full checks and review.
   Missing required execution cannot be passed through mocks or old counts.
10. **Change safety**: selected command/task scope, review/checklist boundaries, user
    edits, phase stops, English reports and separate external/publication authorization.
11. **Implementation readiness**: operation designs, current interfaces, concrete
    verification cases and planned bounded task briefs.

Complexity justification does not waive a constitutional rule. A required policy
change needs a separate explicit owner decision and constitutional amendment.

## Project Structure and Code Ownership

Use actual existing paths; narrow this map to the selected phase. Mark proposed
files as proposed and justify new owners. Do not create every pictured folder.

| Area                                        | Existing owner / proposed bounded change                                  |
| ------------------------------------------- | ------------------------------------------------------------------------- |
| Feature artifacts                           | [exact selected spec/plan/research/data-model/contracts/quickstart paths] |
| API composition/routes/middleware           | [actual apps/api/src owners]                                              |
| Rules/services/queries/mappers/errors/types | [actual owning domain files]                                              |
| Shared wire contracts                       | [packages/contracts/src owners]                                           |
| Persistence/migrations/integration          | [packages/database owners]                                                |
| Web API/hooks/model                         | [actual existing feature owners]                                          |
| Existing UI binding                         | [actual components/controls; unchanged presentation]                      |
| Tests and operations                        | [actual harnesses, test files and applicable docs]                        |

`tasks.md` is TASKS output, not PLAN output. Research/design documents are created
only where relevant decisions require them; no empty ceremonial artifacts.

## Operation Blueprints

Repeat for each material operation. Follow `docs/workflow/implementation-handoff.md`.
Link accepted requirements, exact owners and sources of truth for decisions.

### [Operation / requirement ID]

- **Existing behavior and intended result** — [actor, trigger, inputs, expected
  outcome, current source, predecessor evidence and preserved behavior]
- **Owners and interfaces** — [exact existing or proposed files, symbols, schemas,
  call sites and dependency direction]
- **Ordered implementation** — [validation, current authority, rules, reads,
  transaction/write predicate, mapping and output in order]
- **Contracts and failure behavior** — [method/path/status/fields/codes, omission/null,
  safe projections, distinct failure branches, write effects and recovery]
- **Data and concurrency** — [constraints, bounds/indexes, stale/retry/idempotency,
  external effects and forward-migration/non-destructive recovery, or reasoned N/A]
- **Existing UI** — [transport, query keys, cache effects, draft/late response,
  localized message/field/retry in admitted surface, or reasoned N/A]
- **Evidence** — [specific success/failure cases, actual tests/commands/services,
  expected assertions and before/after presentation checks where applicable]

## Backend Acceptance and Existing-UI Integration

[Required backend deliverables, observable checks and evidence owner. List dependent
frontend work that must wait, existing surfaces to reuse and blocking UI decisions.]

## Verification and Review

Apply `docs/engineering/code-review.md` to the same authoring baseline. Map the
selected guide sections/defined B/F IDs to actual file owners and required evidence.
Record separate requirements and engineering-standards verdicts before acceptance;
mandatory structural/style violations remain blockers even when behavior tests pass.

[Requirement/risk -> concrete test path -> real boundary/services -> actual command ->
expected observable outcome. Include applicable failure/access/race/rollback/privacy,
shared regressions, frozen-UI browser evidence and phase-exit checks. Name B/F rules
and skill reviews, plus unperformed deployment/device/data-specific boundaries.]

## Complexity and Unresolved Decisions

| Decision/conflict                        | Smallest adequate approach | Alternatives/reason and remaining gate |
| ---------------------------------------- | -------------------------- | -------------------------------------- |
| [concrete phase-relevant issue, or none] | [bounded approach]         | [evidence/owner decision]              |
