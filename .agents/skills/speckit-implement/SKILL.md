---
name: "speckit-implement"
description: "Execute only the explicitly selected Fury phase and task scope after requirements and dependency gates pass."
compatibility: "Requires spec-kit project structure with .specify/ directory"
metadata:
  author: "github-spec-kit"
  source: "templates/commands/implement.md"
---

## User Input

```text
$ARGUMENTS
```

You **MUST** consider the user input before proceeding (if not empty).

## Fury command contract (before hooks or scripts)

Read root `AGENTS.md`, `.specify/memory/constitution.md`,
`docs/engineering/README.md`, `docs/workflow/operating-policy.md` and the
matching section of `docs/workflow/speckit-prompts.txt`. Apply their intake,
scope and write boundaries before generic steps or hooks. Report any hook
outside the authorized boundary.

For a selected feature, use the exact `PLAN.md` phase and verify its mapping
and applicable feature pointer. Preserve accepted artifacts and existing edits.
Follow constitution VI and its recorded frontend exceptions for the selected
scope, and complete backend acceptance before dependent frontend integration.
Write technical artifacts in English and user-facing error copy in the active
interface language. Follow `docs/workflow/implementation-handoff.md` for the
artifacts and readiness checks due at this stage.

Assume implementation with limited reasoning and context. Before code edits,
verify the selected task briefs and source against the handoff guide. Check
resolved inputs and exact interfaces, allowed paths, dependencies, failure cases,
localized copy and recovery, and concrete verification. Report exact blocking task
IDs and missing decisions before dependent work.

Before loading/executing the generic implementation flow, bind the owner's PHASE_ID
and TASK_SCOPE and verify the unchanged pointer/spec/plan/tasks match. TASK_SCOPE
must be exact IDs, an explicitly selected dependency-safe batch,
NEXT_DEPENDENCY_SAFE_BATCH or ALL_ACTIVE_PHASE_TASKS. Resolve/report next-batch IDs;
all-active covers only this feature's remaining approved tasks, not the roadmap.
Missing/ambiguous scope never defaults to all tasks. Reuse supplied session values.

Perform the prompt pack's evidence-based checklist review preflight first. Review
all scanned items, mark only supported written-quality items with evidence, and
preserve other checklist kinds' actual criteria. This does not prove implementation.
If any checklist or analysis/predecessor/backend/UI gate required before the selected
IDs remains unmet, STOP. Building the authorized backend group is permitted before
its own final acceptance; that acceptance blocks dependent UI, not its backend tasks.
Do not offer the generic proceed-anyway bypass. During implementation all approval
markers and out-of-scope task lines remain read-only. Update permitted task completion
only after actual implementation/review/checks. Narrow every generic all-tasks,
phase progression and completion statement below to the selected TASK_SCOPE.

Verify existing foundations instead of reinitializing the project. Generic ignore/
config examples authorize only changes necessary for actual selected artifacts;
do not add unrelated boilerplate or alter UI. Complete backend acceptance before
its dependent frontend, including during ALL_ACTIVE_PHASE_TASKS. Report batch and
whole-phase status separately and stop without CONVERGE or another batch/phase.

## Pre-Execution Checks

**Check for extension hooks (before implementation)**:

- Check if `.specify/extensions.yml` exists in the project root.
- If it exists, read it and look for entries under the `hooks.before_implement` key
- If the YAML cannot be parsed or is invalid, skip hook checking silently and continue normally
- Filter out hooks where `enabled` is explicitly `false`. Treat hooks without an `enabled` field as enabled by default.
- For each remaining hook, do **not** attempt to interpret or evaluate hook `condition` expressions:
  - If the hook has no `condition` field, or it is null/empty, treat the hook as executable
  - If the hook defines a non-empty `condition`, skip the hook and leave condition evaluation to the HookExecutor implementation
- When constructing slash commands from hook command names, replace dots (`.`) with hyphens (`-`). For example, `speckit.git.commit` → `/speckit-git-commit`.
- For each executable hook within the selected command and write scope, use its `optional` flag:
  - **Optional hook** (`optional: true`):
    ```
    ## Extension Hooks

    **Optional Pre-Hook**: {extension}
    Command: `/{command}`
    Description: {description}

    Prompt: {prompt}
    To execute: `/{command}`
    ```
  - **Mandatory hook** (`optional: false`):
    ```
    ## Extension Hooks

    **Automatic Pre-Hook**: {extension}
    Executing: `/{command}`
    EXECUTE_COMMAND: {command}

    Wait for the result of the hook command before proceeding to the Outline.
    ```
    For an authorized hook, invoke it after emitting the block above and wait for it to finish before continuing. Run it the same way you would run the command yourself in this agent/session (the invocation may differ from the literal `{command}` id shown above, e.g. a skills-mode agent runs it as `/skill:speckit-...` or `$speckit-...`). Emitting the block alone does not run the hook.
- If no hooks are registered or `.specify/extensions.yml` does not exist, skip silently

## Outline

1. Resolve the selected feature using
   `.specify/scripts/bash/check-prerequisites.sh --json --paths-only`. Compare the
   result with the existing feature pointer, PHASE_ID and accepted requirements.
   Verify `spec.md`, `plan.md` and `tasks.md` exist. Keep the pointer unchanged.
2. Review all scanned checklists as authorized by the operating policy. Count
   supported items and record concise evidence before code work. If required
   evidence or decisions remain missing, report the blocking IDs and owner.
   Approval markers remain read-only after this review.
3. Resolve exact permitted task IDs, dependency evidence, applicable backend and
   presentation admissions, and each bounded brief. Inspect current source and
   verify the environments and checks required by the selected tasks. Missing
   design, interfaces or permitted paths block that dependent work.
4. Implement the unblocked selected tasks in dependency order using their
   verified files, interfaces and approved states. Create or extend the required
   tests and verify the actual affected boundaries. Finish backend acceptance
   before dependent frontend work. Verify Arabic feedback and safe recovery
   against accepted copy and the existing authorized surface where applicable.
5. Review changed code using the same engineering rules and separate requirements
   and engineering verdicts. Mark only verified in-scope task IDs complete.
   Report actual outcomes, missing evidence, and batch and whole-phase status.

## Mandatory Post-Execution Hooks

**You MUST complete this section before reporting completion to the user.**

Check if `.specify/extensions.yml` exists in the project root.

- If it does not exist, or no hooks are registered under `hooks.after_implement`, skip to the Completion Report.
- If it exists, read it and look for entries under the `hooks.after_implement` key.
- If the YAML cannot be parsed or is invalid, skip hook checking silently and continue to the Completion Report.
- Filter out hooks where `enabled` is explicitly `false`. Treat hooks without an `enabled` field as enabled by default.
- For each remaining hook, do **not** attempt to interpret or evaluate hook `condition` expressions:
  - If the hook has no `condition` field, or it is null/empty, treat the hook as executable
  - If the hook defines a non-empty `condition`, skip the hook and leave condition evaluation to the HookExecutor implementation
- When constructing slash commands from hook command names, replace dots (`.`) with hyphens (`-`). For example, `speckit.git.commit` → `/speckit-git-commit`.
- For each executable hook within the selected command and write scope, use its `optional` flag:
  - **Mandatory hook** (`optional: false`) — **You MUST emit `EXECUTE_COMMAND:` for each mandatory hook**:
    ```
    ## Extension Hooks

    **Automatic Hook**: {extension}
    Executing: `/{command}`
    EXECUTE_COMMAND: {command}
    ```
    For an authorized hook, invoke it after emitting the block above and wait for it to finish before continuing. Run it the same way you would run the command yourself in this agent/session (the invocation may differ from the literal `{command}` id shown above, e.g. a skills-mode agent runs it as `/skill:speckit-...` or `$speckit-...`). Emitting the block alone does not run the hook.
  - **Optional hook** (`optional: true`):
    ```
    ## Extension Hooks

    **Optional Hook**: {extension}
    Command: `/{command}`
    Description: {description}

    Prompt: {prompt}
    To execute: `/{command}`
    ```

## Completion Report

Report final status with summary of completed work.

## Done When

- [ ] All permitted tasks in the selected TASK_SCOPE completed and marked `[X]` after actual verification; whole-phase status reported separately
- [ ] Implementation validated against specification, plan, and test coverage
- [ ] Extension hooks dispatched or skipped according to the rules in Mandatory Post-Execution Hooks above
- [ ] Completion reported to user with summary of completed work
