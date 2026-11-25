# Code style and shared-code decisions

## Mechanical source of truth

Use the repository's formatter, TypeScript and ESLint configuration. This baseline
expects strict TypeScript, type-only imports, unknown catch values, exact optional
semantics and deliberate handling of unchecked indexes. Preserve checks rather
than weakening them to fit a generated solution.

Follow existing formatting; when bootstrapping compatible TypeScript work, the
baseline is two spaces, double quotes, semicolons and LF. A project config is the
executable owner; avoid a second competing config. Match each package's actual
runtime/bundler import-extension convention.

## Fury conventions and reference owners

Preserve the existing Node/pnpm/Turborepo workspace and `@fury` package names.
Match each actual package's module/runtime convention; inspect adjacent code and
configuration rather than guessing extensions or changing versions. Start from
[the inspected Fury owner map](README.md#fury-reference-owners).

Use semantic names such as work management, chapter publication, content access
and media storage for the responsibility actually owned. Phase/task IDs belong
in traceability documents, not new implementation/helper filenames. Legitimate
migration/protocol/framework names are not automatic rename work. Do not mass-rename
existing files or impose arbitrary line limits.

Services/controllers obey B33's imports-plus-exported-class boundary. Keep class-only
helpers private after public methods under `// Helper methods`; independently owned
errors/types/rules/queries/mappers remain in their feature owners. On web, preserve
existing component paths and presentation while moving only authorized invisible
logic into its api/hooks/model owner. A refactor never authorizes a frontend redesign.

## Names and responsibility

Use the same rules when authoring code and applying the
[code review procedure](code-review.md). Review requirements and engineering
compliance separately; neither current source nor a green suite waives an adopted
style or ownership rule.

- Names describe domain and operation; avoid handleData/processEverything/utils
  as containers for unrelated behavior.
- Files follow local conventions. Backend examples use domain.role.ts; web features
  use api/hooks/model/components. Do not mass-rename established UI folders.
- Controllers/services use the existing class/constructor-injection style.
  Routes, pure mappers, query helpers and rules may be functions.
- Split at a real responsibility, independent change or test boundary. No arbitrary
  line-count caps, empty interfaces or five-line file matrix.
- A module index exports its intended public surface, not every internal helper.
  Avoid cycles and service initialization during imports.
- Constants have meaningful owners; use canonical enum/action/reason members
  instead of repeated raw backend strings. No global constants dump.

## Module structure and pattern selection

Before adding code, map the operation to an existing feature and identify its
entry point, contract, state/rules, persistence/provider boundary and consumer.
Use the [Fury reference owners](README.md#fury-reference-owners) as inspected
examples, not automatic certificates of compliance. Record the chosen owners and
applicable rules in the plan or bounded work brief; review that same map afterwards.

PLAN records exact interfaces, dependency direction, the implementation steps and
response/failure decisions. TASKS narrows them to the files, source references and
checks for each bounded task. IMPLEMENT verifies the brief against current owners
before editing. Choose local names and control flow inside the recorded design.
Resolve a material contract or ownership gap in its authorized planning step.
See the [implementation handoff](../workflow/implementation-handoff.md).

| Responsibility            | Placement and pattern                                                                                                                                                                                         |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| API construction          | Existing composition root constructs and injects dependencies; route factories mount the module. B34/B36.                                                                                                     |
| Validated HTTP adaptation | Feature routes/middleware and thin exported controller class. B01/B05/B14–B16/B33.                                                                                                                            |
| Use-case sequencing       | Cohesive exported service class; transaction and failure ownership remain visible. B02/B07/B08/B33.                                                                                                           |
| Independent feature logic | Feature-local `*.rules.ts`, `*.types.ts` and `*.errors.ts`; complex selections in `*.queries.ts`, output projection in `*.mapper.ts`. B03/B04/B12/B33.                                                        |
| Wire and persistence      | Shared browser-safe schemas in `@fury/contracts`; API DTOs reuse them; Prisma schema/migrations stay in `@fury/database`. B05/B06/B43.                                                                        |
| Technical integrations    | Existing infrastructure adapter, supplied through composition; product authority stays with its use case. B34/B37/B38.                                                                                        |
| Web composition           | App Router page/layout composes existing feature owners with deliberate client/server boundaries. F01.                                                                                                        |
| Web behavior              | Feature `api` owns contract-aware transport, `hooks` own query/mutation/cache lifecycle, `model` owns pure form/state/error rules, `components` own rendering and transient interaction. F01/F05/F07/F24/F27. |
| Verification              | Reuse the owning feature's test/harness conventions and test actual outcomes at the required boundary. B45–B51/F30/F31.                                                                                       |

Extend the nearest suitable owner before adding a parallel stack. Follow the
owner's established filename/export/import convention for its responsibility;
existing UI component names are not a reason to rename unrelated files. A class
is required for the existing service/controller convention, not for every pure
function, hook or adapter. Small focused queries may remain in a service under B03.

When no existing pattern fits, explain the concrete need and dependency direction
before adding a new owner. Require a real use case for abstractions, injected
collaborators or shared helpers. Create needed files only; the table does not
require an empty repository/interface/base-class hierarchy. Keep independently
owned rules/errors out of private helper sections and keep model logic independent
of UI. Preserve current presentation during any authorized invisible extraction.

## Types and values

Use inferred locals and explicit public boundaries. Public HTTP types come from
shared schemas; database records remain server-owned. Use readonly values when
mutation is not part of the API. Narrow unknown input before reading it.

No any, fake double casts, non-null assertions that conceal missing data, ts-ignore,
ts-nocheck or broad lint disables. A necessary narrow framework integration assertion
must identify the already-validated boundary and have coverage. It must not fabricate
runtime validation or cast a DTO into a database model.

Preserve missing versus null versus empty values. Do not introduce default IDs or
zero counts to hide unavailable state. Use discriminated unions when alternatives
have different behavior; do not impose a universal ban on booleans/null/undefined.

## Functions, async work and comments

Prefer named steps and early returns over nested expressions. Controllers store
awaited service results in const before response helpers. Catch only to recover,
translate, compensate or deliberately report; never catch to return false success.

Await work whose completion/failure matters. Detached work needs an explicit failure
and lifecycle policy; a caught promise is not a durable background job. Inject
time/ID/provider seams when meaningful business behavior depends on them.

Comments explain why, security invariants, compatibility and concurrency conditions,
not obvious syntax. Keep them synchronized with the code.

Give each failure one owner for classification and one owner for presentation.
Use the shared HTTP vocabulary and a safe projection at the transport boundary.
Choose field and action messages in the owning feature model and apply F29 to
messages shown on Fury's Arabic/RTL surfaces. Preserve the distinction between a
rejected action and an action whose outcome still needs confirmation. Keep needed
diagnostics private and correlate safely by request ID. See
[frontend copy](frontend-standard.md#f29--product-consistent-copy) and
[API contracts](api-contracts.md).

## When a helper belongs in shared

Keep it feature-local unless at least two actual independent consumers share the
same stable responsibility. Shared code must not import a feature to make itself
work. Choose a name that exposes the contract and test its independent behavior.
A small amount of clear duplication can be preferable to coupling unrelated domains.

A shared helper is not a hiding place for business policy. This example is a pure
bounded conversion; the public schema still decides which field uses it.

```ts
export const toOptionalTrimmedText = (
  value: string | null | undefined,
): string | null | undefined => {
  if (value === undefined) return undefined; // Omitted: do not update.
  if (value === null) return null; // Explicit clear.
  const normalized = value.trim();
  return normalized.length === 0 ? null : normalized;
};
```

Do not silently apply this to passwords, whitespace-significant content or fields
whose contract rejects blank input. Reuse a schema transform instead where it
already owns normalization.

## Review questions

Can the next maintainer see the operation and failure boundary? Is each abstraction
justified by an actual responsibility? Did the change preserve configuration and
avoid unrelated refactors? Are optional/unknown values handled truthfully?

## Review gate for changed production code

The [review procedure](code-review.md) owns scope, rule coverage, findings and
verdicts. This section owns the code-quality questions used by that procedure.

Inspect the changed code and its immediate callers, not just formatter output.
Record a file and line for each actionable finding, its owning rule, the behavior
or maintenance cost, and the smallest correction. Check:

- **Placement:** each error, type, rule, query, mapper, adapter, hook and component
  behavior is in its responsible owner; dependencies point toward contracts and
  model rules, not from a model into UI components. Apply B12/B33 or F01 where
  relevant. A class-private helper is not an owner for a reusable domain error.
- **Clarity:** names describe intent; functions have one coherent job; parameters,
  nesting and branching stay understandable. Extract only at a real responsibility
  boundary, not to meet an arbitrary line count.
- **Clean code:** use SOLID, DRY, KISS and YAGNI to find mixed responsibilities,
  duplicated knowledge, unnecessary indirection, speculative options and dead code.
  Do not turn small, independent duplication into a shared cross-feature dependency.
- **Correctness:** preserve input/output and failure behavior during refactors;
  validate untrusted boundaries; keep null, missing and empty semantics distinct;
  await consequential work; do not swallow errors or report false success.
- **Verification:** check actual package type/lint/format results and behavior tests
  appropriate to the change. A passing tool is evidence for its own check, not a
  substitute for reviewing responsibility and failure paths. Do not weaken or skip
  checks to make a change appear complete.

Apply the installed `clean-code-guard` skill to nontrivial production-code changes
and `vercel-react-best-practices` to React/Next.js code. Use `test-guard` and
`docs-guard` when test code or technical documentation changes. Record concrete
findings and fixes; if there are none, record a clean pass. Do not create tasks
for style preferences without a specific risk or violated rule.
