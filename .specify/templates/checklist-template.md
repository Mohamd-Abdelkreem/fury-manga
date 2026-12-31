# [CHECKLIST TYPE] Checklist: [FEATURE NAME]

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

**Purpose**: [Written requirements/design quality for the selected phase]
**Created**: [DATE]
**Feature**: [matching spec/plan link and exact PHASE_ID]
**Review Status**: Generated; new custom items are unreviewed

Apply the constitution and CHECKLIST section of `docs/workflow/speckit-prompts.txt`.
Replace these sample items with concrete evidence-linked questions. Preserve existing
IDs/content on append. Generation is not approval; leave new custom items unchecked.

## Scope, Frontend Freeze and Backend Gate

- [ ] CHK001 Are deliverables, exclusions, matching feature and predecessor gates explicit? [requirement/plan reference]
- [ ] CHK002 Are existing frozen surfaces and missing-surface/static-copy decisions specified without implied presentation approval? [reference]
- [ ] CHK003 Is complete backend acceptance required before dependent existing-UI integration? [reference]

## Applicable Behavior and Evidence Requirements

- [ ] CHK004 Are relevant actors, authority/publication/privacy, contracts and state/failure outcomes clear and consistent? [reference]
- [ ] CHK005 Are applicable data/media/concurrency/recovery requirements and boundaries measurable? [reference]
- [ ] CHK006 Are real test/review/boundary criteria, services, ownership and remaining decisions specified? [reference]
- [ ] CHK007 Does the plan map applicable engineering guide sections/defined B/F rules to code owners and require separate requirements/standards verdicts under docs/engineering/code-review.md? [plan reference]

## Review Evidence

Record concise evidence only during explicitly authorized requirements review.
A checked requirements-quality item means written requirements are complete, clear,
consistent and testable; it does not mean code exists or tests passed. Other checklist
kinds retain their own evidence criteria. Future implementation acceptance belongs
in tasks and must not be falsely pre-approved to unblock the implementation skill.
Approval markers remain read-only during implementation. Unresolved items remain
visible gates; no automatic proceed-anyway or fabricated approval.
