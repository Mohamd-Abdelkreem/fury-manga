# Implementation handoff

Assume every implementation task will be handed to a model with limited reasoning
and context. Put the material decisions and verification criteria in the feature
artifacts before the task starts. The [operating policy](operating-policy.md) owns
scope, command boundaries, and Fury's predecessor, backend, and presentation gates.
Use the [engineering index](../engineering/README.md) to find the owning rules.

## Specify observable behavior

For each material operation, give it a stable name or requirement ID. Define the
actor, preconditions, allowed inputs and bounds, observable success, and applicable
missing, invalid, denied, conflict, stale, duplicate, or uncertain outcomes. Use
representative synthetic examples with a starting state, action, and expected
result. Include the persisted state, user-visible state, and draft retention after
failure where they matter. Keep unresolved product decisions visible and use
CLARIFY for their resolution.

For each applicable visible failure, name what failed, what the person may safely
know about the cause, what they can do next, and which existing surface displays
the feedback. Specify the Arabic copy or an exact existing Arabic message
reference. Distinguish a missing field from an invalid value and use the field
label and actual correction a user needs. For an unknown or sensitive cause,
describe the failed action and give a safe recovery step. Privacy and authorization
remain binding, including when a detailed message would disclose protected content
or account information. Report missing feedback surfaces or incompatible frozen
copy through the existing owner-decision gate. Examples express accepted behavior
in the spec and do not approve a change to the presentation.

## Plan the operation

Put a filled blueprint for each material operation in the feature plan or link the
exact section of an owning contract, data model, or design document. Identify
capability-specific N/A with its reason. Reuse accepted decisions and inspect the
current source before relying on existing paths, symbols, or dependency behavior.

| Decision                | Required detail when applicable                                                                                                                                                                                                                 |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Scope and owners        | Requirement IDs, exact existing or proposed paths, create/modify/reuse actions, preserved behavior, and applicable engineering rule IDs.                                                                                                        |
| Interfaces              | Exact exports, signatures, inputs/results, import and dependency owners. Identify which interface exists and which task will create a proposed one.                                                                                             |
| Execution and authority | Ordered algorithm and failures, server-derived actor, ownership and publication checks, write-time predicates, and deliberate branches for stale, denied, missing, or duplicate outcomes.                                                       |
| HTTP and data           | Method/path, middleware order, shared runtime schemas, status/code, safe projections, query bounds/order, constraints, transaction-client scope, conditional results, forward migration, existing-data handling, and retry or external effects. |
| Web and feedback        | Existing route/form/component, action-to-API wiring, query-key scopes and invalidation, draft/reset and late response handling, and approved state and feedback mapping.                                                                        |
| Verification            | Initial state, input, action, expected HTTP/DB/UI outcome, exact test owner, real or doubled boundary, required services, current manifest-backed checks and cleanup.                                                                           |

For visible failures, use a precise mapping from client validation, stable API status
and code with known editable field paths, or a transport failure to the selected Arabic
message, existing surface, and safe next action. Name where the mapping lives and
how a missing mapping or unexpected failure uses a localized fallback. Keep
diagnostic details internal and apply the current privacy rules to public codes
and optional support references. Use the [frontend](../engineering/frontend-standard.md#f29--product-consistent-copy),
[contracts](../engineering/api-contracts.md), and [security](../engineering/security.md)
owners. Plan retries only when safe for the operation. Preserve prior acceptance
and order backend evidence before dependent frontend wiring.

Use short pseudocode or a decision table for a nontrivial algorithm. A model must
be able to follow the order without having to choose retry, privacy, cache, or data
semantics itself. Local variable names and routine coding choices remain with the
implementer.

## Write bounded task briefs

Keep existing task IDs and concise checkbox lines. In the selected `tasks.md`, each
implementation task carries a brief or points to the exact existing section that
provides its decisions. For new briefs use a `Task Briefs` section in the task list.
Tasks with the same dependencies and owners may share a brief that names the allowed
work and done condition for each ID. One brief contains:

1. The task ID, requirement IDs, observable outcome, dependency IDs, and prerequisite
   evidence. Identify any backend or presentation gate required by this task.
2. Exact permitted paths and symbols to create, edit, test, or reuse. Record exclusions
   and the established Fury owners and surfaces the task must preserve.
3. The read-before-edit paths, symbols, source callers, test owners, applicable
   engineering sections, and exact plan, contract, or data decision references. Name
   legacy deviations at the boundary and the scoped correction or exclusion.
4. Numbered changes or the exact filled algorithm section. Include applicable authority,
   contract, migration, side-effect, error-message/surface, UI, and cache decisions.
5. Expected state on failure and preserved invariants, including relevant validation,
   retry, duplicate, stale, or late outcomes. Identify protected data or effects that
   must stay out of public responses and user-facing copy.
6. Actual test path and cases, representative inputs, expected results, relevant
   commands and services, cleanup, and evidence required before marking the ID done.

A brief can point to a shared decision or case in the feature artifacts. A generic
instruction to follow a guide or handle errors leaves the operation decisions open.
Use paths and symbol names so the implementer can reopen current source on resume.
Keep backend and dependent frontend work in separate ordered tasks. Documentation
and check-only tasks use the fields applicable to their scope.

## Readiness by stage

| Stage             | Expected evidence at this stage                                                                                                                                                                                           |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SPECIFY / CLARIFY | Requirements establish observable success and relevant failure outcomes, localized feedback and remaining owner decisions.                                                                                                |
| PLAN              | First assess authorized scope, available source, research, and prerequisites. After design, require filled blueprints and a route to produce later briefs and verification.                                               |
| CHECKLIST         | Evaluate requirements and available design for clarity, coverage, consistency, and testability. Later briefs and execution results become due at their owning stages.                                                     |
| TASKS             | Each affected implementation task links filled decisions, allowed paths, dependencies, and concrete checks. Preserve completed IDs and evidence.                                                                          |
| ANALYZE           | Compare each in-scope task with its current source, filled design, and requirements. Report missing decisions, stale assumptions, and localized failure gaps in the response without writing artifacts.                   |
| IMPLEMENT         | Before code edits, check selected briefs against current source and dependency evidence. Execute the fixed design, verify the actual boundary, then revisit expected predecessor changes before the next dependent batch. |
| CONVERGE          | Assess the same outcomes from current source and recorded evidence. Append actionable briefs only for traceable missing work in the selected tasks.                                                                       |

In ANALYZE report each reviewed ID or clearly identified group with its brief/design/
source references, `PASS`, `BLOCKED`, or `NOT REVIEWED`, and the concrete missing
decision or evidence. If a narrower review is requested, identify omitted IDs as
`NOT REVIEWED`. Planning and analysis assess readiness and do not record executed
tests or acceptance. Before IMPLEMENT, a missing material product decision, invalid
source assumption, or incomplete dependency blocks the affected tasks. Use the
owning planning command to amend affected artifacts when authorized and continue any
independent authorized work. A proposed dependency output can be designed and
reviewed before its code exists. Consumers wait for its actual completion evidence.

Apply this standard to new or affected operations and tasks. For existing accepted
work, reuse equivalent recorded details and evidence wherever they already live.
When a changed task needs further detail, identify the exact gap and its owner.
Keep earlier acceptance, historical evidence, stable IDs, and unrelated artifacts.

## Verify localized errors

Plan meaningful cases for required fields, invalid values, and the applicable
operation-specific failures. For a safe example, a missing email could show
“اكتب البريد الإلكتروني.” An invalid value could show “اكتب بريدًا إلكترونيًا
صحيحًا، مثل name@example.com.” An unexpected failure names the affected action
and a safe next step. If a write's outcome is uncertain, say it could not be
confirmed and specify how to check its state. In each test, trigger the actual failure
category and assert the expected Arabic feedback, correct existing surface,
field association where applicable, and the relevant draft/retry behavior. Exercise
the fallback with unmapped or unknown failures and verify that raw server text or
private diagnostics cannot appear on that path. Use a real component or hook for
web behavior and a browser when keyboard, focus, or RTL rendering is part of the
claim. Test stable API status/code and safe disclosure at the relevant HTTP boundary.
Record results under the selected implementation or verification scope using the
[testing guide](../engineering/testing.md).
