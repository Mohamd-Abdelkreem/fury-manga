# Fury Spec Kit launchers

Copy the requested command and replace `<phase>` with the selected Fury roadmap ID
from [PLAN.md](../../PLAN.md). For IMPLEMENT also replace `<scope>` with approved
task IDs, a named group, `NEXT_DEPENDENCY_SAFE_BATCH`, or `ALL_ACTIVE_PHASE_TASKS`.
Read the [prompt pack](speckit-prompts.txt), [operating policy](operating-policy.md),
and [implementation handoff](implementation-handoff.md) before executing.

## CONSTITUTION

```text
$speckit-constitution
Read docs/workflow/speckit-prompts.txt. Apply OPERATING CONTRACT and execute CONSTITUTION only for the approved governance change.
```

## SPECIFY

```text
$speckit-specify PHASE_ID=<phase>
Read docs/workflow/speckit-prompts.txt. Apply OPERATING CONTRACT and execute SPECIFY only.
```

## CLARIFY

```text
$speckit-clarify PHASE_ID=<phase>
Read docs/workflow/speckit-prompts.txt. Apply OPERATING CONTRACT and execute CLARIFY only.
```

## PLAN

```text
$speckit-plan PHASE_ID=<phase>
Read docs/workflow/speckit-prompts.txt. Apply OPERATING CONTRACT and execute PLAN only.
```

## CHECKLIST

```text
$speckit-checklist PHASE_ID=<phase>
Read docs/workflow/speckit-prompts.txt. Apply OPERATING CONTRACT and execute CHECKLIST only.
```

## TASKS

```text
$speckit-tasks PHASE_ID=<phase>
Read docs/workflow/speckit-prompts.txt. Apply OPERATING CONTRACT and execute TASKS only.
```

## ANALYZE

```text
$speckit-analyze PHASE_ID=<phase>
Read docs/workflow/speckit-prompts.txt. Apply OPERATING CONTRACT and execute ANALYZE only, strictly read-only.
```

## IMPLEMENT

```text
Speckit Implement PHASE_ID=<P08 — Community and Moderation>
TASK_SCOPE=<Intake and backend foundations>
Read docs/workflow/speckit-prompts.txt. Apply OPERATING CONTRACT and execute the IMPLEMENT section only. Invoke $speckit-implement after its stated preflight.
```

## CONVERGE

```text
$speckit-converge PHASE_ID=<phase>
Read docs/workflow/speckit-prompts.txt. Apply OPERATING CONTRACT and execute CONVERGE only.
```
