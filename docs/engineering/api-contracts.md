# Shared HTTP contracts

Own the wire shape once in the shared browser-safe contracts package. Schema-derived
types serve API and web; API DTO modules alias/export them instead of maintaining
another copy. Database records and server framework types never become browser DTOs.

## Fury contract owners and integration

Use `@fury/contracts`, including the existing
`packages/contracts/src/content/content.schema.ts`; content DTO aliases live in
`apps/api/src/modules/content/dto/content.dto.ts`. Inspect current schemas/exports
for actual field names and behavior. Work, Chapter, Category, publication and media
operations must not acquire a competing browser schema or persistence-shaped output.

Complete the required backend contract/producer/authority/integration evidence before
connecting its frozen frontend. Shape accepted responses for existing controls
through feature adapters/model transforms; do not redesign presentation to fit an
invented API. Preserve private/public projection and current reader/media authority.
If correct behavior needs missing UI or changed copy, record the owner-decision gate.

## Define and wire an operation

In PLAN, fill the operation's interface ledger from actual source. Include full
method/path, authority/middleware order, input schemas, safe response shape, status
and error codes, and intended recovery. TASKS separates the shared contract,
producer, verification and consuming adapter work where dependencies require it.

| Boundary | Practical choice                                                                                                                                                                                                                                                                           |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Request  | Name the shared body, params and query schemas. Identify a bodyless operation explicitly. Use [validationMiddleware](../../apps/api/src/middlewares/validation.middleware.ts) and consume the parsed request context.                                                                      |
| Response | Use the shared [HTTP envelope](../../packages/contracts/src/http/http.schema.ts) plus the operation's owned data schema. Map allowed fields before serialization. Use the established [response helper](../../apps/api/src/core/responses/api-response.ts).                                |
| Consumer | The feature API calls the existing central transport and validates runtime data before returning it to hooks or components. Parse the envelope where the feature uses its metadata and verify its agreement with the HTTP result. Keep response mismatch distinct from an offline failure. |
| Evidence | Exercise real route registration and middleware, shared accepted/rejected values, safe output, malformed replies and the caller's error/recovery state.                                                                                                                                    |

The [library feature adapter](../../apps/web/src/features/library/api/library.api.ts)
validates returned `data` with `readLibraryResult` before caching. Its Axios envelope
type is compile-time only. For new or changed boundaries, record exactly which
envelope fields and payload shape the consumer verifies at runtime. A declared
Axios return type alone does not verify either.

## Field decisions

For every body/query/params/output field define type, required/optional presence,
nullability, normalization, bounds and allowed actor. Strict inputs reject unsupported
fields rather than silently accepting privileged data. Unknown external data is
validated at an intentional boundary; types alone do not execute validation.

Preserve omission versus null versus empty. A PATCH omission leaves a field alone;
null clears only if the contract allows it. Do not normalize passwords or significant
whitespace accidentally. Keep legacy credential-entry validation compatible with
existing accounts when new-password policy changes.

Lists define page/limit or cursor constraints, filters, stable sort and metadata.
Dates become ISO strings where appropriate; date-only and precision-sensitive money/
decimal values need explicit wire representations, not accidental Date/float coercion.

## Worked contract

The fictional Item example requires a bounded title and expected version. Its output
does not expose owner ID, internal notes or persistence-only fields.

```ts
// packages/contracts/src/items/item.schema.ts
import { z } from "zod";

export const itemParamsSchema = z
  .object({
    itemId: z.uuid(),
  })
  .strict();

export const updateItemBodySchema = z
  .object({
    title: z.string().trim().min(1).max(150),
    version: z.number().int().nonnegative(),
  })
  .strict();

export const itemSchema = z
  .object({
    id: z.uuid(),
    title: z.string().min(1).max(150),
    version: z.number().int().nonnegative(),
    updatedAt: z.iso.datetime(),
  })
  .strict();

export type ItemParams = z.infer<typeof itemParamsSchema>;
export type UpdateItemBody = z.infer<typeof updateItemBodySchema>;
export type UpdateItemInput = z.input<typeof updateItemBodySchema>;
export type ItemDto = z.infer<typeof itemSchema>;

// Reuse the real project's existing envelope factory if it already has one.
export const itemResponseSchema = z
  .object({
    success: z.literal(true),
    statusCode: z.literal(200),
    message: z.string(),
    data: itemSchema,
    requestId: z.string(),
    timestamp: z.iso.datetime(),
    path: z.string(),
  })
  .strict();
```

The backend DTO in [backend standard](backend-standard.md) reuses these exports.
Expose them through the shared package's explicit index. The title-only example
does not need an optional-null transform; add one only for a nullable field's contract.

The envelope is representative. Reuse the actual project's established response
factory; coordinate changes instead of creating a second success/error protocol.
Here itemResponseSchema protects the frontend API boundary as well as shared tests.

## Errors and response boundaries

Operational errors have a stable code, HTTP status and safe message. Field errors
use the same target prefix/path shape across backend validation and form mapping.
Frontend presentation uses approved codes; raw backend text is not a localization
or authorization protocol. Unknown server failures remain failures.

Success mapping explicitly allowlists output. Inspect optional fields, nullability
and ISO conversion. Assert both the required fields and the absence of private data.
Call `ResponseHelper.ok(response, data, message, path, requestId)` for HTTP 200,
`ResponseHelper.created(response, data, message, path, requestId)` for HTTP 201,
or `ResponseHelper.success(response, data, message, statusCode, path, requestId)`
for an agreed JSON status. The helper emits the envelope and validates nested
pagination when present. Use the operation schema to verify its data payload.

## Plan the localized error boundary

For each material outcome, record the authoritative status/code, any safe known
field paths, what persisted or stayed unchanged, the existing Arabic feedback
surface, and the user's next action. Include safe approved copy or its feature
owner. Use the server response category and the operation contract to select
feedback, with an accurate Arabic fallback for unexpected outcomes. Characterize
a timed-out write as uncertain when commit status is unknown. Read back the
authoritative state first when needed, and avoid automatic repeats without an
accepted idempotency rule. Cancellation is its own outcome.

| Outcome                                                | UI decision to place in the blueprint                                                                                                                                                                                                                                                                                                                  |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Field rejection                                        | Map only recognized editable paths to localized guidance. Keep the draft and focus or announce the affected field through the approved controls. Current `fieldErrorSchema` has `field` and `message`; use safe field-level Arabic copy when no stable per-issue discriminator exists. A new discriminator needs a shared, compatible contract change. |
| Denial or unavailable target                           | Use the accepted auth/access behavior and safe recovery. Treat a rejected CSRF command separately from confirmed loss of resource authority when the contract distinguishes them.                                                                                                                                                                      |
| Recoverable conflict or rate limit                     | Say what happened and give the relevant next step, such as refreshing authoritative state before retrying or waiting according to an available retry policy.                                                                                                                                                                                           |
| Invalid response, network loss or unknown write result | Distinguish an invalid payload from connectivity. Preserve last confirmed state and show a bounded fallback with the correct retry or reconciliation action.                                                                                                                                                                                           |

The server owns safe diagnostics and stable codes. The feature model owns outcome
classification and Arabic text. The feature adapter keeps only allowlisted error
data before QueryClient retention. Components display it through existing approved
surfaces. Keep raw backend/Zod/Axios messages, payloads, headers, URLs and credential
values out of visible copy and cached errors. Use the request ID only where the
accepted support surface and approved ID format permit it.

The current central [`getApiError`](../../apps/web/src/services/api/api-client.ts)
may expose English server text and classifies an unrecognized non-Axios parser
failure as `NETWORK_ERROR`. A bare `.parse` followed by that fallback can
misreport an invalid response. The library's [`readLibraryResult` and
`SafeLibraryError`](../../apps/web/src/features/library/model/library.errors.ts)
demonstrate a distinct `INVALID_RESPONSE` outcome and safe projection. Its
[`libraryCopy`](../../apps/web/src/features/library/model/library.presentation.ts)
includes Arabic guidance for conflict, rate limits and uncertain commands.
Reuse existing localization owners and test that the user sees the approved
message and correct action while unrelated state stays intact. When the frontend
freeze leaves no approved feedback surface or copy, record the decision required
under the constitution before changing presentation.

## OpenAPI and route agreement

Every implemented endpoint has matching method/path/body/query/params/status/
authority documentation. Bodyless and explicit empty object are distinct. Only
document errors that the runtime can produce. Remove obsolete endpoints from
both wiring and OpenAPI; test the original method while satisfying preceding
guards so a middleware rejection cannot masquerade as a missing route.

## Compatibility and mocks

Change a public contract together with producer/consumer tests and a compatibility
plan where deployed clients are affected. Do not force every future live schema
into a mock-design phase. Mock view models may be adapted to a later accepted
transport contract, but completed live features must use authoritative responses.

Relevant rules: B04/B05/B12/B22/B31/B32, F01/F04/F05/F25.
