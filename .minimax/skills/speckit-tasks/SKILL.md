---
name: "speckit-tasks"
description: "Generate an actionable, dependency-ordered tasks.md for the feature based on available design artifacts."
compatibility: "Requires spec-kit project structure with .specify/ directory"
metadata:
  author: "github-spec-kit"
  source: "templates/commands/tasks.md"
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

Each implementation task needs a bounded execution brief or a precise reference
to its filled owner. Include exact files to read/edit, dependencies, ordered steps,
invariants and concrete verification. Cover the displayed language, field and
safe next action for affected user-visible failures.

Verify the existing pointer/spec/plan matches PHASE_ID. Preserve progressed tasks,
IDs and accepted content; do not regenerate them blindly. Every implementation
phase requires meaningful actual test-file work and concrete services/commands.
Use exact owners and dependency-safe batches, with the entire required backend
acceptance before dependent frontend tasks. Internal groups are not roadmap phases.
Do not execute tasks; IMPLEMENT receives its separately bound TASK_SCOPE later.

## Pre-Execution Checks

**Check for extension hooks (before tasks generation)**:

- Check if `.specify/extensions.yml` exists in the project root.
- If it exists, read it and look for entries under the `hooks.before_tasks` key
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

1. Verify the selection. Run `.specify/scripts/bash/setup-tasks.sh --json` from
   the root with `SPECIFY_FEATURE_DIRECTORY` unset so the script uses the verified pointer. Read `FEATURE_DIR`, `TASKS_TEMPLATE` and `AVAILABLE_DOCS`.
   Read the accepted spec, plan, filled operation designs and existing tasks.
2. Resolve applicable dependencies, actual code/test owners and backed acceptance
   gates from the artifacts and source. Report missing material design to PLAN
   and preserve approved task IDs and evidence.
3. Create or amend the selected `tasks.md` using the resolved template. Cover only
   selected behavior. Map requirements and decision owners to dependency-ordered
   task IDs, meaningful test files and bounded briefs. Place the entire required
   backend group and its acceptance before dependent UI tasks.
4. Verify that each implementation task is executable from its brief and early
   dependencies. Record exact source paths and commands, verification results
   expected at IMPLEMENT, and realistic acceptance criteria.

## Mandatory Post-Execution Hooks

**You MUST complete this section before reporting completion to the user.**

Check if `.specify/extensions.yml` exists in the project root.

- If it does not exist, or no hooks are registered under `hooks.after_tasks`, skip to the Completion Report.
- If it exists, read it and look for entries under the `hooks.after_tasks` key.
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

Report the selected task list, scope, exact dependency batches, handoff coverage,
and material gaps blocking any task.

## Task format

Keep stable IDs and checked states when amending accepted work. New tasks use one
checkbox line of the form `- [ ] T001 [P] [US1] Action in exact/path`, with `[P]`
only for genuinely independent work and the user story label when applicable.
Provide the brief below its line or in the linked bounded brief section. Use actual
selected foundations, owning files and evidence from the plan.

## Done When

- [ ] Selected scope has ordered task IDs, exact owners, briefs and checks
- [ ] Extension hooks dispatched or skipped according to the rules in Mandatory Post-Execution Hooks above
- [ ] Scope, readiness and any blocking decisions reported
