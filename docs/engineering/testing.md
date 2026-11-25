# Testing and verification

Tests prove agreed behavior at the claimed boundary. Codex may author and review
tests directly using current session settings; no model/provider/profile or separate
test owner is required. Delegate only when explicitly requested. Apply `test-guard`
to changed test code and the relevant production/docs skills to their own artifacts.
Never weaken valid assertions to pass.

Use the [code review procedure](code-review.md) to assess requirements and
engineering compliance separately. Verification results support their actual
boundary; they do not establish module placement, coding-style conformity or
complete review coverage. Record those observations against their owning guides.

PLAN specifies the actual test boundary, starting state, input, observable
result and expected unchanged state for applicable failures. TASKS ties those
cases to exact discovered test files, dependencies and batch checks. IMPLEMENT
verifies the current harness and selected brief before editing. Route design
gaps to their planning owner. See the
[implementation handoff](../workflow/implementation-handoff.md).

## Fury execution and acceptance

Use actual manifest scripts in the `@fury` workspace. Root `pnpm test` and
`pnpm test:integration` delegate through Turbo. Focused package/file runs establish
fresh scoped evidence; cached Turbo output must be identified as cached.
`pnpm test:web-routes` is a route smoke script, not proof of a browser journey.

The root `pnpm verify` gate includes Prisma formatting/validation/generation,
format/lint/types, unit/integration tests, build, build-output verification and
`git diff --check`. It writes schema/generated/build artifacts; it is not read-only.
Do not run it for documentation-only work or during ANALYZE/CONVERGE. Discover the
actual current scripts and inspect their effects before execution.

Every implementation phase creates/extends meaningful automated files for its
changed behavior. Complete and verify the required backend group before dependent
frontend integration. Record contracts, authority, data/failure/rollback evidence
and applicable actual storage boundaries; partial services or mocked success do
not pass. Run focused/affected shared checks per batch and required full current
checks at phase exit/before release. Missing services leave the relevant gate open.

Verify that authorized integration preserves the current frontend, using relevant
existing views, representative runtime data, keyboard/focus and responsive browser
checks. Preserve static copy/layout/styles/navigation/interaction presentation.
A required new surface or visual correction remains an owner-decision gate; tests
or snapshots cannot approve it. Requirement-quality checklist approval, task
completion, backend acceptance, phase acceptance and release are different claims.

## Configured discovery and focused checks

| Package           | Unit or component discovery                                  | Integration discovery                                 |
| ----------------- | ------------------------------------------------------------ | ----------------------------------------------------- |
| `@fury/contracts` | `src/**/*.test.ts`                                           | No integration script                                 |
| `@fury/database`  | `tests/**/*.test.ts`, excluding `tests/integration/**`       | `tests/integration/**/*.test.ts`                      |
| `@fury/api`       | `src/**/*.test.ts`, excluding `src/**/*.integration.test.ts` | `src/**/*.integration.test.ts`                        |
| `@fury/web`       | `src/**/*.test.ts` and `src/**/*.test.tsx` in jsdom          | Browser evidence uses a separate real browser session |

Verify discovery whenever a package config changes. The settings live in the
[contracts config](../../packages/contracts/vitest.config.ts),
[database unit config](../../packages/database/vitest.config.ts),
[database integration config](../../packages/database/vitest.integration.config.ts),
[API unit config](../../apps/api/vitest.config.ts),
[API integration config](../../apps/api/vitest.integration.config.ts) and
[web config](../../apps/web/vitest.config.ts).

The API and database integration harnesses start isolated PostgreSQL containers,
set the test database URL, deploy real migrations and clean up the container.
The configs run files serially. Competing-operation tests must still dispatch
independent operations and assert the final state. Use the disposable runtime
specified by the harness and report a blocked evidence gate if it is unavailable.
See [API setup](../../apps/api/tests/integration/global-setup.ts) and
[database setup](../../packages/database/tests/integration/global-setup.ts).

Run focused checks from the repository root after normal dependency and applicable
workspace build setup. These examples use verified package and test owners.

```sh
pnpm --filter @fury/contracts test src/auth/auth.schema.test.ts
pnpm --filter @fury/web test src/features/account/components/account-feedback.test.tsx
pnpm --filter @fury/api test:integration src/app.integration.test.ts
```

Direct package commands may need current workspace dependency output. Root test
tasks build their upstream dependencies through Turbo. Check the executed test
files and cases before recording a result. See [Turbo configuration](../../turbo.json).

## Choose evidence by behavior

| Claim/change             | Required kind of evidence                                                |
| ------------------------ | ------------------------------------------------------------------------ |
| Normalization/contract   | Accepted/rejected fields, bounds, omitted/null semantics and safe output |
| Pure ordering/state rule | Deterministic inputs, boundaries and meaningful invariants               |
| Service rule             | Real outcome and effects; focused doubles only for the intended boundary |
| Transaction/constraint   | Real isolated PostgreSQL, real migrations and final-state assertions     |
| HTTP authority           | Real application/middleware/auth/CSRF and correct response/state         |
| Form/cache               | Rendered interaction or real QueryClient; not a mocked hook under test   |
| Async denial/scope       | Late replies, reset/cancel/remount, wrong scope and independent clients  |
| Browser/device           | Actual navigation/cookies/history/focus/device behavior                  |
| Documentation/examples   | Format/links/portable scope and appropriate snippet checks               |

For bugs: reproduce, create a meaningful failing regression, make the smallest
adequate fix, then verify adjacent behavior. A missing import or broken harness
is not a reproduced behavior failure. Legitimately wrong tests are corrected
against requirements by their owner and reviewed independently.

## Contract and mapper example

Assumes exports from the fictional Item example; this is a test pattern to adapt,
not a claim that the current application has this feature.

```ts
import { describe, expect, it } from "vitest";
import { itemSchema, updateItemBodySchema } from "@workspace/contracts";
import { mapItem } from "./items.mapper.js";

describe("item boundary", () => {
  it("rejects unsupported privileged input", () => {
    const result = updateItemBodySchema.safeParse({
      title: "A title",
      version: 0,
      ownerId: "another-account",
    });
    expect(result.success).toBe(false);
  });

  it("maps only public fields even if the input object has extra fields", () => {
    const record = {
      id: "b9dd09e7-2c8e-478c-9f3a-2b87a2e67cb8",
      title: "A title",
      version: 1,
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      ownerId: "private-owner",
      internalNote: "private-sentinel",
    };
    const output = mapItem(record);
    expect(itemSchema.parse(output)).toEqual({
      id: record.id,
      title: record.title,
      version: 1,
      updatedAt: "2026-01-01T00:00:00.000Z",
    });
    expect(output).not.toHaveProperty("ownerId");
    expect(output).not.toHaveProperty("internalNote");
  });
});
```

Structural typing allows a wider existing object into the mapper, making the
absence assertions meaningful. A TypeScript output type alone would not remove
fields at runtime.

## Real concurrent HTTP example

The host test harness must start the actual app with an isolated migrated PostgreSQL
database, create a real active account/login/CSRF session and owned Item fixture.
Only external delivery/provider boundaries are faked. These variables below come
from that harness; they are not mocks of Prisma, transactions or the endpoint.

```ts
const titles = ["First candidate", "Second candidate"];
const responses = await Promise.all(
  titles.map((title) =>
    request(app)
      .patch("/api/items/" + item.id)
      .set("Authorization", "Bearer " + session.accessToken)
      .set("Cookie", session.cookieHeader)
      .set("x-csrf-token", session.csrfToken)
      .send({ title, version: item.version }),
  ),
);

expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
const saved = await database.item.findUniqueOrThrow({ where: { id: item.id } });
expect(saved.version).toBe(item.version + 1);
expect(titles).toContain(saved.title);
expect(await database.item.count({ where: { id: item.id } })).toBe(1);
```

This is actual competing dispatch, unlike sequential replay. Assert the winning
response matches final state too in the real test; exercise wrong owner, stale
version, no bearer and missing CSRF separately. Use unique per-test fixtures or
transaction/database isolation rather than deleting unrelated developer data.

For genuinely dependent multi-write operations, cause a real failure after an
earlier write and assert all required state/audit rolled back. A mocked transaction
callback or a standalone test of Prisma itself does not prove service atomicity.

## Frontend state and cache evidence

For the editor model: first load, pristine sync, dirty unrelated update, dirty
editable conflict, accept-server, continue-draft and old/wrong-resource response.
Continuing the draft uses the latest accepted version; a further server race still
returns conflict.

For access state: confirmed denial, transient error afterwards, pre-denial in-flight
success, cache writes, reset/remount/cancellation, newly dispatched matching GET
with identical data, wrong parent/resource/session and independent QueryClients.
Test the query lifecycle owner and actual layout/handler, not only a pure reducer.

For sensitive commands inspect MutationCache/QueryCache keys, variables, meta,
data and errors using sentinel values. Assert duplicate calls cannot start a second
request, reset cannot unlock pending work, and settlement permits the next allowed
operation. Adapter tests verify final headers after all interceptors/defaults.

For affected user-facing errors, exercise the existing Arabic feedback surface
with the real component, hook and error mapping whenever those are the boundaries
under test. A transport-boundary double may supply the contracted code/status and
safe field paths, a network failure or an unrecognized result. Assert the visible
Arabic message, applicable field association, usable recovery action, retained
draft and absence of false success or sensitive details. A temporary read failure
and an unconfirmed write need separate assertions. Exercise RTL/focus in a real
browser when the claim depends on it. The account feedback tests already cover
localized network errors through the actual hook/transport and password rejection
or rate limiting with draft retention. See
[F29](frontend-standard.md#f29--product-consistent-copy) and
[account feedback tests](../../apps/web/src/features/account/components/account-feedback.test.tsx).

## Scope and execution discipline

Use the actual repository scripts/configuration. Discover unit/integration/build
and any aggregate gate; do not assume a route smoke check is browser E2E or part
of the aggregate. Relevant gates must pass or be reported blocked. Never copy old
test counts or cached results as fresh execution.

Changed critical async/race suites use shuffled order with a recorded seed and
five separate process runs where the frontend standard requires it. This stress
check is not repeated for documentation or unrelated trivial changes. Broaden
checks only for new changes, failures or unresolved concerns.

No .only/.skip/.todo, forced exits, arbitrary sleeps, timeout inflation, retries
hiding flakiness or mocks that remove the layer being tested. Cleanup servers,
database clients, containers, timers, listeners and owned pending work on both
success and failure. Report warnings and their actual impact; do not suppress
them or randomly upgrade dependencies.

## Browser and release evidence

jsdom/HTTP checks do not establish hydration, Referer, cookie isolation, browser
history, clipboard/share or physical camera behavior. Verify relevant narrow/RTL/
keyboard/focus/device cases for the requested feature and record unperformed checks.

Deployment readiness also depends on the actual staged build, HTTPS/proxies,
migration/key continuity, relevant backup/rollback plan and user authorization.
A green local suite is not release approval or a guarantee of no defects.

Relevant rules: B45–B54 and F30/F31; task acceptance uses
[operating policy](../workflow/operating-policy.md).
