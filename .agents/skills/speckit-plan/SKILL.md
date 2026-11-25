---
name: "speckit-plan"
description: "Execute the implementation planning workflow using the plan template to generate design artifacts."
compatibility: "Requires spec-kit project structure with .specify/ directory"
metadata:
  author: "github-spec-kit"
  source: "templates/commands/plan.md"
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

Record filled operation blueprints after design, including applicable localized
failure mappings and verification cases. Assess Constitution Check before
research and after design. TASKS produces the bounded task briefs.

Verify the existing pointer/spec/PHASE_ID before setup. Reuse existing accepted
plan artifacts: do not regenerate them unless regeneration is
explicitly authorized. Patch only requested owning sections on amendment runs.
Record actual code owners/B33/B/F rules, review skills, complete backend acceptance,
frozen surfaces and concrete real-test paths/services/commands. Only plan-owned
artifacts may change; no tasks/code or policy waiver through complexity justification.

## Pre-Execution Checks

**Check for extension hooks (before planning)**:

- Check if `.specify/extensions.yml` exists in the project root.
- If it exists, read it and look for entries under the `hooks.before_plan` key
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

1. Verify the feature mapping and read the accepted spec, existing plan, linked
   decisions and current source. If a plan already satisfies the request, report it.
   Amend an existing plan only in authorized sections.
2. For a genuinely new plan, run `.specify/scripts/bash/setup-plan.sh --json`
   after the selection check, with `SPECIFY_FEATURE_DIRECTORY` unset so the script uses the verified pointer. Read `FEATURE_SPEC`, `IMPL_PLAN` and `SPECS_DIR`.
   `BRANCH` identifies the feature context. Use Git for the actual branch.
3. Record pre-research Constitution Check against current facts. Research material
   technical unknowns with verified source and package guidance. Record results
   where design decisions are owned, using research.md only when useful.
4. Fill the applicable operation blueprints and link relevant contracts, data
   model and quickstart. Include exact authority, implementation order, failure
   behavior, preserved state and concrete checks. Report material product decisions
   for resolution from their owning stage.
5. Recheck the Constitution Check after design. TASKS will produce bounded task
   briefs. Record planned verification at this stage.

## Mandatory Post-Execution Hooks

**You MUST complete this section before reporting completion to the user.**

Check if `.specify/extensions.yml` exists in the project root.

- If it does not exist, or no hooks are registered under `hooks.after_plan`, skip to the Completion Report.
- If it exists, read it and look for entries under the `hooks.after_plan` key.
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

Report the selected feature, exact plan path, affected design links, the
Constitution Check results and any remaining material blockers.

## Done When

- [ ] Applicable operation blueprints, decisions and planned verification are traceable
- [ ] Extension hooks dispatched or skipped according to the rules in Mandatory Post-Execution Hooks above
- [ ] Plan path, scoped design results and remaining decisions reported
