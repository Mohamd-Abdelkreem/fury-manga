# Implementation Plan: [FEATURE]

The media-foundation exception in constitution VI (owner decision 2026-11-01)
also applies to existing P02 media and its current P04 illustrated-preview/P05
Work-image consumers: approved numerical limits, class-specific GIF/WebP animation,
bounded progressive loading, necessary image hints/retry and reduced-motion display.
Preserve design, authority/publication and stored animation; do not implement P07,
progress/resume/opens or another feature. Apply all explicit exceptions to general
freeze wording below. Reconciliation, backend acceptance and real verification remain.

The P05 functional exception in constitution VI (owner decision 2026-11-01)
applies only to `specs/006-public-catalog-discovery-seo`: persisted public data,
truthful states/minimal functional copy, deferred unsupported controls, technical
SEO and necessary accessibility within the existing design. It does not authorize
redesign, unrelated phases, new product destinations/dialogs or changes to protected
surfaces. Apply that exact exception to general freeze wording below; all other
gates remain.

The P06 personal-library exception in constitution VI (owner decision of 2026-11-02)
applies only to `specs/008-bookmarks-ratings-library`: the minimum necessary
existing frontend, control and copy changes for the persisted personal library,
its ratings, the truthful library list and the dashboard summary, resolved within
OD-001–OD-003. It preserves the existing visual identity, layout, styling,
Arabic/RTL and navigation, and does not authorize a redesign, a new page, route,
navigation destination, dialog or unrelated change, nor P07 or any later phase.
Apply that exact exception to general freeze wording below; all other gates remain.

The P07 protected-reader exception in constitution VI (owner decision 2026-11-15)
applies only to `specs/007-protected-readers-progress`: truthful Arabic reader
feedback/recovery, intrinsic image geometry/display retry, bounded accessible
existing Chapter selectors and canonical resume in the existing Work-detail,
library and dashboard surfaces, within OD-001–OD-003. Preserve the existing design,
Arabic/RTL and navigation; no new page, route, dialog, redesign or later feature.
Apply that exact exception to general freeze wording below. Backend admission,
scoped task execution, real verification and separate acceptance remain mandatory.

The P08 community and moderation exception in Constitution VI (owner decision 2026-11-25)
applies only to D3 in `specs/009-community-moderation`. Use its exact Work, Chapter and
admin moderation placements for persisted discussions, feedback, bounded selection and
accessibility. Preserve established design, navigation and unrelated previews. Backend
admission, before/after evidence and separate phase acceptance remain required.

The Phase 1 account-management exception in Constitution VI (owner decision
2026-11-28) applies only to `P1-055`. It admits a private note input and Save
action in the existing admin user-detail notes panel and a required reason
input in the existing user list and detail suspension confirmation. Reuse
the existing Arabic RTL design, keyboard behavior and feedback surfaces.

The Phase 8 exception in Constitution VI (owner decision 2026-12-22)
permits backend-first local advertising preparation before release gates.
Limit changes to existing admin ad controls, feedback, accessibility and
development previews. Home and both catalogs allow one banner, those pages
and Work details allow in-page push, and only catalogs and Work details allow
arrival interstitials and explicit first-party Popunder tests. Exclude every
other surface. Preserve navigation and design. No live delivery is authorized.

The Phase 3 Home exception in Constitution VI (owner decision 2026-11-29)
applies only to `P3-001` through `P3-011` in `REMAINING-PLAN.md`. Follow the
approved RTL Home reference at `/` and make the minimum existing Work-form
change for banner selection. Preserve shared navigation, footer, dashboards and
other public pages. Complete backend admission before frontend integration.
Advertising remains in Phase 8.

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
N/A with a capability reason, or BLOCKED with the owning decision/correction._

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
   current-session/resource isolation, accessibility/browser and relevant installed Next docs.
9. **Evidence/skills**: all engineering guides read; applicable B/F IDs and matching
   skill timing; actual test-file work, services, focused/shared/full checks and review.
   Missing required execution cannot be passed through mocks or old counts.
10. **Change safety**: selected command/task scope, review/checklist boundaries, user
    edits, phase stops, English reports and separate external/publication authorization.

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
