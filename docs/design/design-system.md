# Fury frontend preservation and integration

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

This guide applies the frozen current Fury frontend under
[constitution VI](../../.specify/memory/constitution.md). Root
[DESIGN-SYSTEM.md](../../DESIGN-SYSTEM.md) is the visual reference. Preserve the
actual existing presentation; historical inconsistencies, proposed extensions and
old roadmap recommendations are not permission to normalize or redesign it.

## Preserve the current frontend

Do not add/delete/move/rename/redesign pages, routes, layouts, navigation,
dialogs/popups, controls or static copy. Preserve typography, Arabic/RTL, colors,
spacing, breakpoints, sizes, icons, imagery treatment, motion and interaction
presentation. No new theme, component library or design-system regeneration is
part of ordinary integration. The freeze covers public, reader, account, workspace
and admin surfaces.

Inspect source and relevant rendered views to identify the actual current baseline;
a selector alone does not prove a component exists. A historical missing-surface
claim must be checked against current code. Record actual conflicts rather than
silently choosing a preferred pattern.

## Connect real behavior to existing surfaces

Complete and test the required backend group first. Then replace fixture/local
sources through existing API/hooks and validated DTOs. Wire existing controls,
validation, current access and query/mutation/feedback states without altering
presentation. Invisible logic extraction is bounded by the selected task scope.

Reuse current primitives and existing feedback/error/loading/confirmation surfaces.
A required absent surface or incompatible static copy is an owner-decision gate;
do not invent UI, hide failure/success or drop a requirement. A separate explicit
owner decision and constitutional amendment are required to change the freeze.
Accessibility and responsive findings must be reported and verified, but a correction
that changes frozen presentation cannot be adopted without that decision.

## What each reusable component defines

| Concern         | Decision                                                             |
| --------------- | -------------------------------------------------------------------- |
| Purpose         | When to use it, feature-specific versus shared ownership             |
| Visual variants | Primary/secondary/destructive and compact/regular as actually needed |
| Tokens          | Semantic color, typography, spacing, radius, border, elevation       |
| Interaction     | Hover, focus, pressed, loading, disabled, error and success          |
| Accessibility   | Labels, keyboard, dialog focus/Escape/restoration and announcements  |
| Layout          | Content length, RTL/LTR, narrow screen, portrait/landscape           |
| Motion          | Purpose, interruption and reduced-motion behavior                    |
| Data boundary   | Display props and events; no generic component-owned business API    |

Keep business labels/status mapping in the feature. Reuse current semantic tokens
without changing their values or presentation. Preserve the current Arabic-first
RTL behavior, static copy and approved mixed-direction content.

## Example: token-driven control

This snippet illustrates responsibility, not a control to add or a CSS change to
apply under the freeze. Resolve any real implementation from the existing owner
and preserve its values and presentation. Resolve token values
from the approved project theme. A React component may expose variants matching
the existing library rather than creating this class again.

```css
.action {
  min-block-size: var(--control-height);
  padding-inline: var(--control-padding-inline);
  border: var(--control-border-width) solid var(--action-border);
  border-radius: var(--control-radius);
  background: var(--action-background);
  color: var(--action-foreground);
}
.action:focus-visible {
  outline: var(--focus-width) solid var(--focus-color);
  outline-offset: var(--focus-offset);
}
.action:disabled {
  opacity: var(--disabled-opacity);
  cursor: not-allowed;
}
@media (prefers-reduced-motion: reduce) {
  .action {
    transition: none;
    animation: none;
  }
}
```

Logical properties support direction changes; they do not remove the need to inspect
icon direction and mixed-language content. Test 320px and meaningful larger sizes,
long real text and keyboard operation. Do not globally remove focus indicators or
list semantics needed by rich content.

## State truth and adoption

Loading is not zero/empty; background error is not confirmed absence. Errors use
appropriate alert presentation, status uses status presentation, and color alone
does not carry meaning. Relevant dirty drafts survive refetch/conflict as defined
in the frontend standard. Buttons and actual handlers both enforce pending/access.

When a mock feature goes live, reuse approved presentation and replace the data
adapter deliberately. Verify authoritative success/failure/access/cache behavior,
not just a screenshot match. Keep mock role/provider controls out of production.

Relevant rules: F02/F04/F07/F28/F29/F31.
