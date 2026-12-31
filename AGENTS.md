# Project engineering instructions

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

Use this Fury baseline for the existing TypeScript/Next.js/Express monorepo.
Read the [constitution](.specify/memory/constitution.md) and
[engineering map](docs/engineering/README.md) before planning, implementation or
review. At Spec Kit phase intake, read the full engineering guide set. For later
batches and ordinary changes, revisit the relevant guides and actual source/callers.

## Establish scope from this checkout

Read applicable nested AGENTS.md instructions, package manifests/configuration,
current source and the user's supplied plan/spec/design. Discover actual package
names, scripts, versions and paths; do not assume example aliases or phase numbers.
Preserve existing edits. When adopting this file in another repository, merge its
instructions with existing project guidance rather than overwrite it blindly.

Plans describe intent; code/check results establish current state. Ask about missing
product decisions when they block work; resolve routine implementation choices
within scope. An old source pattern does not override an explicit adopted standard.

For Spec Kit, use the [operating policy](docs/workflow/operating-policy.md), the
[command contract](docs/workflow/speckit-prompts.txt) and
[English launchers](docs/workflow/prompts.md). Resolve the user's `PLAN.md` phase,
selected feature and command scope. Verify the feature pointer where applicable.
Project-wide governance and documentation have their own scope.

Assume the implementation model has limited reasoning and context. Use the
[handoff guide](docs/workflow/implementation-handoff.md) for observable spec
behavior, operation blueprints in PLAN and bounded briefs in TASKS. IMPLEMENT
checks the selected briefs against current source before editing. Resolve missing
material decisions in their owning stage before dependent work.

## Frozen frontend and backend-first integration

The current Fury frontend is frozen: no additions, deletions, moves, renames or
redesigns of pages, routes, layouts, navigation, dialogs/popups, controls, static
copy, typography, Arabic/RTL, colors, spacing, breakpoints, sizes, icons, imagery
treatment, motion or interaction presentation. Integrate real backend behavior
through existing API/hooks, controls and feedback surfaces only. Invisible extraction
must preserve presentation. Missing UI or conflicting copy is an owner-decision
gate; do not invent a surface, hide an outcome or remove a requirement. Historical
roadmap/design/spec suggestions do not waive the freeze. Changing it requires a
separate explicit owner decision and constitutional amendment.

Complete, review and test the entire required backend group before dependent
frontend integration. Keep ordered backend/frontend groups in one selected feature
when appropriate; a partial group, fixture or mock success is not acceptance.

## Route the work

- All code: [style](docs/engineering/code-style.md) and the ownership map.
- Code review: [the review procedure](docs/engineering/code-review.md); apply the
  same guides used for authoring, record applicable rule/file evidence and report
  requirements and engineering-standards verdicts separately.
- Backend: [B01–B54](docs/engineering/backend-standard.md), relevant
  [contracts](docs/engineering/api-contracts.md), [data](docs/engineering/data-patterns.md)
  and [security](docs/engineering/security.md).
- Frontend: [F01–F31](docs/engineering/frontend-standard.md), relevant contracts,
  security and [design](docs/design/design-system.md). User-facing errors use the
  active interface language and give a safe cause and next step through the
  authorized feedback surfaces.
- Verification: [testing](docs/engineering/testing.md).
- Cross-layer reference: [integration walkthrough](docs/engineering/integration-walkthrough.md).

The rule IDs are stable review references. Embedded code examples illustrate the
pattern; their fictional entity/package names are not dependencies to install.
Never add an example feature merely because it appears in documentation.

Inspect the available skill catalog for each task. Read and apply the matching skill
instructions, including `clean-code-guard` after nontrivial production code,
`test-guard` after test changes, `docs-guard` after technical documentation, and
`vercel-react-best-practices` for React/Next.js work. Apply other installed skills
when their stated scope matches. For unavailable skills, follow the applicable
checked-in guide and report the unavailable tool.
For `*.service.ts` and `*.controller.ts`, B33 allows only imports and the exported
class at top level; put class-only helpers inside the class after public methods.
For Next.js work, follow [web instructions](apps/web/AGENTS.md) and consult the
relevant installed framework guidance. Write technical artifacts in English and
user-facing copy in the accepted interface language.

## Ownership and completion

Codex may plan, implement application code, author tests and review changes directly
using the current session settings. There is no required role split, provider,
profile, delegation loop or mandatory Spec Kit pipeline. Use delegation only when
explicitly requested for the current task. Follow the actual scope and permissions.

Stop after each phase unless the user explicitly authorizes batch continuation.
Preserve scoped design approval and consequential decisions. Save resumable evidence
on quota exhaustion; do not infer commit/push/deployment or external-message authority.

IMPLEMENT requires an explicit `TASK_SCOPE` resolved to exact task IDs or the selected
dependency-safe/all-active-phase scope from the prompt pack. Requirements checklist
review precedes implementation; approval markers are read-only during code work.
ANALYZE is read-only. CONVERGE appends remediation tasks only; it does not fix code,
rewrite old tasks, change the feature pointer or run artifact-writing checks.

Use actual repository checks appropriate to the change; never weaken them.
Documentation changes need formatting/reference/example checks, not unrelated
application suites. Report actual results and unverified boundaries honestly.
