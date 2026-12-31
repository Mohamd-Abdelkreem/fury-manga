# Feature Specification: [FEATURE NAME]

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

**Feature Branch**: `[###-feature-name]`

**Created**: [DATE]

**Status**: Draft

**Input**: User description: "$ARGUMENTS"

**PLAN.md Phase**: [exact selected phase ID and title]
**Feature Directory**: [exact generated/selected path; verify the existing pointer]

Apply the constitution and selected SPECIFY section of
`docs/workflow/speckit-prompts.txt`. Reuse accepted phase artifacts; generation is
not permission to execute tasks, change presentation or amend project policy.

## Scope and Current Reality _(mandatory)_

- **Dependencies and accepted gates**: [prior phases or N/A]
- **Executable baseline**: [what is implemented and verified now]
- **Behavior and user changes to preserve**: [specific current behavior/paths]
- **Fixture, local-only, or placeholder sources affected**: [paths and truthful status]
- **Explicit exclusions**: [requirements and later phases not included]
- **Phase exit gate**: [the applicable PLAN.md acceptance boundary]
- **Frozen frontend surfaces**: [existing routes/components/controls/feedback, or N/A]
- **Missing-surface/static-copy conflicts**: [required owner decision, or none]
- **Backend acceptance before UI integration**: [complete required group and observable gate]
- **Owner-recorded development exceptions**: [exact limits; not release/visual approval, or none]

The current frontend presentation is frozen, including pages/routes/layouts,
navigation/dialogs, controls/static copy and visual/interaction presentation.
Do not invent UI or drop a requirement to bypass a conflict. Future presentation
changes need a separate explicit owner decision and constitutional amendment.

## User Scenarios & Testing _(mandatory)_

<!--
  IMPORTANT: User stories should be PRIORITIZED as user journeys ordered by importance.
  Each journey must be testable within its declared prerequisites. Assign P1/P2/P3
  priorities by observable value, but do not claim all stories can deploy or execute
  independently. Preserve backend acceptance and phase gates. Deployment requires
  separate authorization. Replace sample stories with this phase's actual behavior.
-->

### User Story 1 - [Brief Title] (Priority: P1)

[Describe this user journey in plain language]

**Why this priority**: [Explain the value and why it has this priority level]

**Independent Test**: [Describe how this can be tested independently - e.g., "Can be fully tested by [specific action] and delivers [specific value]"]

**Acceptance Scenarios**:

1. **Given** [initial state], **When** [action], **Then** [expected outcome]
2. **Given** [initial state], **When** [action], **Then** [expected outcome]

---

### User Story 2 - [Brief Title] (Priority: P2)

[Describe this user journey in plain language]

**Why this priority**: [Explain the value and why it has this priority level]

**Independent Test**: [Describe how this can be tested independently]

**Acceptance Scenarios**:

1. **Given** [initial state], **When** [action], **Then** [expected outcome]

---

### User Story 3 - [Brief Title] (Priority: P3)

[Describe this user journey in plain language]

**Why this priority**: [Explain the value and why it has this priority level]

**Independent Test**: [Describe how this can be tested independently]

**Acceptance Scenarios**:

1. **Given** [initial state], **When** [action], **Then** [expected outcome]

---

[Add more user stories as needed, each with an assigned priority]

### Edge Cases

<!--
  ACTION REQUIRED: The content in this section represents placeholders.
  Fill them out with the right edge cases.
-->

- What happens when [boundary condition]?
- How does system handle [error scenario]?
- What happens for duplicate, stale, concurrent, denied, partial-failure, and retry
  outcomes where those capabilities apply?

## Requirements _(mandatory)_

<!--
  ACTION REQUIRED: The content in this section represents placeholders.
  Fill them out with the right functional requirements.
-->

### Functional Requirements

- **FR-001**: System MUST [specific capability, e.g., "allow users to create accounts"]
- **FR-002**: System MUST [specific capability, e.g., "validate email addresses"]
- **FR-003**: Users MUST be able to [key interaction, e.g., "reset their password"]
- **FR-004**: System MUST [data requirement, e.g., "persist user preferences"]
- **FR-005**: System MUST [behavior, e.g., "log all security events"]

_Example of marking unclear requirements:_

- **FR-006**: System MUST authenticate users via [NEEDS CLARIFICATION: auth method not specified - email/password, SSO, OAuth?]
- **FR-007**: System MUST retain user data for [NEEDS CLARIFICATION: retention period not specified]

### Key Entities _(include if feature involves data)_

- **[Entity 1]**: [What it represents, key attributes without implementation]
- **[Entity 2]**: [What it represents, relationships to other entities]

### Authority, Privacy, and State Truth _(mandatory when applicable)_

- **Actors and server authority**: [public/user/owner/admin/narrow credential; active and
  verified status; ownership/publication rules]
- **Sensitive data and public projection**: [allowlisted fields and prohibited data]
- **State semantics**: [loading/empty/error/pending/success/conflict/denied/stale and
  duplicate/retry/rollback/history behavior]

## Acceptance Evidence _(mandatory)_

Engineering conformity is inherited from the constitution and owning guides.
The plan identifies actual code owners/rules; `docs/engineering/code-review.md`
requires separate requirements and standards verdicts. Keep this specification
focused on accepted behavior rather than duplicating module layouts or rule bodies.

List meaningful automated evidence for every changed behavior. Cover positive,
negative, boundary, validation, authorization, privacy, state-transition, failure, and
regression behavior as applicable. Database/transaction claims require real PostgreSQL;
HTTP security requires the real Express middleware stack; browser-only claims require
real-browser evidence. Mark genuinely inapplicable evidence with a reason.

- **AE-001**: [requirement/risk -> evidence boundary and observable outcome]
- **AE-002**: [requirement/risk -> evidence boundary and observable outcome]
- **Unverified external/browser/device boundary**: [explicit limitation or N/A]

## Success Criteria _(mandatory)_

<!--
  ACTION REQUIRED: Define measurable success criteria.
  These must be technology-agnostic and measurable.
-->

### Measurable Outcomes

- **SC-001**: [observable accepted user outcome]
- **SC-002**: [observable denied/failure/boundary outcome where applicable]
- **SC-003**: [unchanged frontend presentation with real authoritative behavior]
- **SC-004**: [phase exit outcome and required evidence]

Do not invent workload/capacity promises, arbitrary coverage percentages or perfect
security guarantees. Use approved measurable constraints only.

## Assumptions

<!--
  ACTION REQUIRED: The content in this section represents placeholders.
  Fill them out with the right assumptions based on reasonable defaults
  chosen when the feature description did not specify certain details.
  Do not assume presentation approval, change settled product policy or bypass
  required backend/predecessor evidence. Material conflicts stay explicit gates.
-->

- [Assumption about target users, e.g., "Users have stable internet connectivity"]
- [Assumption about scope boundaries, e.g., "Mobile support is out of scope for v1"]
- [Assumption about data/environment, e.g., "Existing authentication system will be reused"]
- [Dependency on existing system/service, e.g., "Requires access to the existing user profile API"]
