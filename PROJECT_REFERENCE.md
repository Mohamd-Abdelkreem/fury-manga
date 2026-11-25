# Project reference

This is the implemented architecture and operations reference for the
authentication foundation, P01 content domain, P02 private media, P03
category/work administration, and the current P04 admin Chapter checkpoint.
P04's staged synthetic enforcement and public title contract are implemented;
real-data deployment and reviewer acceptance remain pending. P06 adds the
persisted personal library, its ratings and the dashboard summary on that
content foundation.

## Boundaries

```text
Next.js UI
  -> @fury/contracts
  -> Axios API client
  -> Express routes / middleware / controllers / services
  -> Prisma
  -> PostgreSQL
```

- `@fury/contracts` owns account/content/media request and output schemas, canonical
  content enums, structured text, field errors, pagination, and envelopes.
- `@fury/database` owns Prisma schema, migrations, generated types, seed
  behavior, and the client factory.
- `@fury/api` owns HTTP security, account rules, delivery adapters, and
  persistence orchestration.
- `@fury/web` imports contracts but no API/database implementation.

All packages use ESM and emitted `.js` relative imports. TypeScript strictness
and exact optional property checking stay enabled.

## Web

`src/services/api/api-client.ts` is the only transport. It uses Axios with a
validated, trailing-slash-normalized base URL and `withCredentials: true`.
Access-token and refresh-promise state are discriminated module-memory values;
no token is written to local/session storage.

Request interception adds:

- `Authorization: Bearer ...` when memory contains a token
- `x-csrf-token` from the readable cookie for POST/PUT/PATCH/DELETE only

Response interception classifies exact public auth paths, coalesces concurrent
refresh, marks replayed requests with `_furyRetried`, and replays once.
Only exact refresh `400/BAD_REQUEST` and `401/UNAUTHORIZED` failures clear
memory and perform a safe full navigation without credential-bearing return
parameters. Network, CSRF, rate-limit, and server refresh failures remain
visible, and replay failures are reported separately from refresh failures.

`src/app/providers.tsx` contains only `QueryClientProvider`.
`AUTH_SESSION_QUERY_KEY` is the sole session cache. A missing access token
attempts refresh; only `400/BAD_REQUEST` and `401/UNAUTHORIZED` refresh
responses mean anonymous. Only those exact code/status pairs from the
current-user request are also normalized to anonymous after clearing the
in-memory token; unexpected `400`/`401` codes remain errors. Other failures are
rendered with retry and request ID. Logout and logout-all clear local session
state only after confirmed server success; failures stay visible and retryable,
and logout-all does not claim other-device revocation after a failure.

Pure guest/protected route-state functions cover pending, error, redirecting,
and authorized states. Protected accounts must be active, email-verified, and
match any requested generic `USER`/`ADMIN` role.

## API

`createApp` is the composition boundary. It constructs the selected
`EmailDelivery`, then `EmailService`; the router constructs
`AuthService(database, emailService)`, controllers, and authentication
middleware. Authentication modules do not import provider clients or
singletons.

Security infrastructure is in `src/infrastructure/security`:

- `password-hasher.ts`: Argon2id hash/verify
- `token-hasher.ts`: SHA-256 token fingerprint
- `jwt-tokens.ts`: issue/verify purpose-bound access, refresh, verification,
  and reset JWTs

Auth DTOs use file-per-DTO modules. Auth rate-limit configuration is separate
from CSRF configuration. All API password DTOs use the fixed 15-to-128-character
schemas from `@fury/contracts`; there is no API environment override. Role
authorization is a generic allowlist middleware.

Email verification consumes the normalized email, pending status, null
verification timestamp, token hash, and unexpired credential in one conditional
transaction. Exactly one concurrent request succeeds; reused tokens and tokens
replaced by resend fail, and the final response uses the safe-user projection.

Request validation uses `safeParseAsync`, aggregates body/query/params failures
with target-prefixed field paths, and stores parsed data on `req.validated`.
Only that boundary converts schema failures into operational 400 responses;
Zod errors raised by internal response or application schemas remain 500-class
server bugs.

The response helper uses `@fury/contracts` types directly. Success always
has `data`; valid nested pagination is promoted to `paginationMeta`. Error
envelopes never contain `data: null`.

The Prisma mapper exposes stable generic account errors and allowlisted content
conflicts for named uniqueness, immutability, representation, and publication
constraints. Raw messages, SQL, constraint metadata, database URLs, and provider
secrets are never returned.

Request logging sanitizes credential values in `req.url`,
`req.originalUrl`, and query objects while retaining non-sensitive query
parameters. Header/body redaction continues to cover authorization, cookies,
the `x-csrf-token` header, passwords, tokens, SMTP/Resend credentials, database
URLs, and API keys. Email provider failure logs omit raw provider messages.
Tests exercise serialized Pino output and assert that credential fields contain
the redaction marker rather than their original values.

The development-only console email provider writes complete HTML previews to
the workspace-root, Git-ignored `.local-emails` directory, requesting owner-only
filesystem modes where supported, and logs only each preview path. Open the
newest `.html` file and click its verification or reset button. A failed
registration delivery triggers a guarded compensating delete of the newly
created pending user so the address can retry.

## Content module

`src/modules/content` owns feature-local rules, bounded queries, explicit
administrative/public mappers, focused Category/Work/Chapter/publication services,
a public read service,
thin controllers, and route wiring. `src/router.ts` constructs those owners with
the injected Prisma client. No browser/API implementation import or generic
repository crosses package boundaries.

The 20 existing metadata/ADMIN content operations remain documented in OpenAPI:

- public `GET`: `/content/works`, `/content/works/{workSlug}`,
  `/content/works/{workSlug}/chapters`, and
  `/content/works/{workSlug}/chapters/{chapterNumber}`;
- ADMIN Category: list/create at `/content/admin/categories`, read/update at
  `/content/admin/categories/{categoryId}`, and adjacent order move at
  `/content/admin/categories/{categoryId}/position`;
- ADMIN Work: list/create at `/content/admin/works`, read/update at
  `/content/admin/works/{workId}`, category replacement at
  `/content/admin/works/{workId}/categories`, and publication at
  `/content/admin/works/{workId}/publication`;
- ADMIN Chapter: list/create at `/content/admin/works/{workId}/chapters`,
  read/update at `/content/admin/works/{workId}/chapters/{chapterId}`, and
  publication at
  `/content/admin/works/{workId}/chapters/{chapterId}/publication`.

Public operations use shared validation and no auth/CSRF middleware. ADMIN
operations authenticate an active verified account and authorize `ADMIN` before
lookup; unsafe operations then enforce CSRF before shared validation. All routes
remain behind global request IDs, safe logging/errors, and rate limiting.

Shared content schemas normalize bounded titles/display names/slugs; cap list
limits at 100 and chapter/page integers at PostgreSQL `INTEGER` maximum; and
define canonical `comics`/`text-story` values. Structured text is a strict
version-1 document with at most 500 blocks, 200 inline nodes or list items,
4,000 characters per leaf, 2,048 characters per root-relative link, and 512 KiB
of serialized UTF-8 JSON. Raw HTML, quote/image/embed/script nodes, external or
protocol-relative links, controls, unknown fields, and malformed nesting fail
validation.

P03 adds category enablement, a database-backed global order and distinct work
usage counts. Work create/PATCH accepts bounded editorial fields, ordered tags,
category IDs, optional private cover/background asset IDs, featured preference,
and an optional atomic publish target. Old minimal P01 draft requests remain
accepted. Work list filtering, sorting and pagination run in PostgreSQL with
one consistent filtered total; admin output explicitly maps saved fields.
Publication and edits to published works require complete metadata, an enabled
category, and an available associated cover. Public reads expose only eligible
published metadata and return the same 404 for private and absent slugs. The
P05 additionally delivers narrowly scoped verified cover/background bytes as described below. See the
[P03 upgrade procedure](docs/operations/p03-content-upgrade.md) for migration
inventory, remediation, and recovery constraints.

Mutable content aggregates use integer expected-version compare-and-set writes.
Relationship/page replacements and publication transitions are transactional.
Every real transition to published appends one immutable publication event and
links it as the aggregate's current event; unpublish/archive clears only current
publication fields. Same-state retries reuse authoritative state, stale losers
cannot overwrite the winner, and failed dependent writes roll back fully.

The content foundation and four P03 migrations are forward-only. Migration A
adds editorial/category fields without inventing missing legacy metadata;
migration B installs published-readiness guards only after an operator inventory
and remediation. Migrations C and D guard the 100 Category links per Work limit
and newly assigned disabled Categories at the database boundary. Existing web
fixtures are not migrated or seeded. Schema
correction requires a later forward migration or a verified coordinated backup
restore, never editing applied history.

The P04 expand migration adds nullable legacy Chapter titles and retained
Chapter-page rows. Admin Chapter create/update now requires a normalized title;
text and illustrated drafts save through versioned Chapter commands. The
illustrated command replaces the active ordered page set atomically, retaining
retired page/reference history. Chapter publication checks current text or
page/media readiness and appends an event only for a real transition. Public
Chapter list/detail/count share the eligibility predicate and expose the title
only after the separate enforcement migration. See the
[P04 upgrade procedure](docs/operations/p04-chapter-upgrade.md).

### P05 catalog producers and connected consumers

Seven additional anonymous GET operations are registered in `content.routes.ts`
and the shared OpenAPI owner: `/content/catalog/works`,
`/content/catalog/categories`, `/content/catalog/home`,
`/content/catalog/works/{workSlug}`, `/content/catalog/sitemap-works`, and
`/content/works/{workSlug}/cover` or `/background`. Shared strict catalog schemas
live in `@fury/contracts`; old metadata DTOs retain their identities. Queries use
one published-and-ready predicate, bounded selections, explicit public mappers,
and repeatable-read composite snapshots. Sitemap traversal uses internal batches
of 100 in one snapshot and returns the complete slug set or failure.

`apps/web/src/features/public-catalog/api` owns runtime-parsed browser/server
requests; `model` owns URL normalization, safe errors and public projections;
`hooks/public-catalog.access.ts` owns per-QueryClient subscriptions, cache effects,
asynchronous read ordering and denial fencing; `hooks/public-catalog.hooks.ts`
binds those policies to query lifecycle. Raw Axios/Blob/Fetch failure projection
lives in `api/public-catalog.transport.ts`; models contain pure rules and safe error types. Browser
public GET mode uses the existing central Axios instance with its Fetch adapter,
no-store and omitted credentials; public 401 does not clear private session state
or dispatch refresh. Server reads use native Fetch with no-store, omitted
credentials and redirect rejection, with validated `SERVER_API_URL` / `SITE_ORIGIN`
and optional HTTPS `COMMUNITY_URL` from the server-only config owner. Newer
validated Work 404 remains authoritative across reset/remount/cache writes and
older in-flight success until a later matching Work GET succeeds. A Chapter 404
refreshes parent-derived data without declaring the Work absent; image 503 is
independent of Work eligibility.

Express applies no-store to all public content methods before CORS, parsing, validation and rate-limit errors. GET and implicit HEAD share visibility/status/headers; HEAD has no body. Scoped public
logging excludes search values and malformed/unmatched dynamic paths, including raw
Referer/proxy URL headers. Public request headers are omitted; ADMIN/private
logging retains its established redaction. Metadata
eligibility follows committed state; image byte-integrity failure while status
remains `AVAILABLE` is 503, while committed cover withdrawal denies fresh reads.
Private media routes keep their existing ADMIN/owner authority.
Reusable media-domain errors live in `modules/media/media.errors.ts`.
The shared unavailable-read error lives in `infrastructure/media/media.errors.ts`;
the feature error owner retains its existing export for compatible callers.
Public and private reads reuse that definition without changing wire codes/messages.

The public `/`, `/discover`, `/stories`, `/categories` and `/story/[id]` pages use
live server seeds and public Query hooks. Presentation-only helpers live in
`model/public-catalog.presentation.ts`; `PublicWorkImage` owns Blob URL lifecycle
and viewport-triggered reads. `PublicCatalogState` and retry-focus hooks provide
truthful Arabic states. The protected reader keeps its own boundary: it reads the
protected reader API and the administrator preview keeps its own media transport.
Request-time SEO lives in `api/public-catalog.seo.ts`, `app/sitemap.ts` and
`app/robots.ts`. Scoped Work framework boundaries bridge actual server denial into
the client owner and reset a latched same-path 404 only after fresh server output.
Ship the compatible API before the web consumer; roll back the consumer before
removing its API dependencies. No deployment or rollback was executed.
P07 readers/progress, P08 community/moderation,
P09 notifications, P10 gifts/appearance, P11 support/legal, P12 admin users/metrics
and P13 advertising remain outside this closeout. See the
[P05 evidence](specs/006-public-catalog-discovery-seo/evidence.md) and
[legacy register](docs/product/legacy-closeout.md) for current gates.

### P06 personal library producers and connected consumers

P06 adds one API module and one web feature on the existing content foundation.
`apps/api/src/modules/library` owns feature types, deterministic rules, safe error
classification, bounded queries, explicit mappers, a write service, a read
service, a thin controller and route wiring. `src/router.ts` constructs those
owners with the injected Prisma client; the public rating read is registered
before the authenticated router so an ambient session never changes its
authority.

Seven private operations and one credential-free public read are registered under
`/api/v1/library`:

- authenticated `GET /library/bookmarks`, `/library/summary`,
  `/library/works/by-slug/:workSlug/state` and `/library/works/:workId/state`;
- authenticated and CSRF-protected `PUT`/`DELETE /library/bookmarks/:workId` and
  `PUT /library/ratings/:workId`;
- public `GET /library/works/:workSlug/rating-summary`.

The bookmark operations are bodyless. The API records the raw body length for
both parsers, so a declared but empty body still reads as no body while any body
the client actually sent is rejected. The client omits the content type and sends
no body.

`@fury/contracts` owns the strict wire schemas: a fixed 25-item library page, a
100-character bounded search term, the `all`/`illustrated`/`text` family and the
`all`/`ongoing`/`completed`/`hiatus`/`cancelled`/`unavailable` status selections,
the `default`/`title-asc`/`title-desc`/`status` sorts, a strict integer score
from 1 to 5, and the discriminated `available`/`unavailable` entry projection.
The available entry carries the Work identity, title, type, story status, public
cover path and latest eligible Chapter. The unavailable entry carries only the
Work identity and the saved date, so no hidden title, type, status, cover or link
can leak. Totals are self-checking: the family and unavailable subtotals sum to
the whole saved count. The personal state read answers `available`,
`unavailable` or `unknown`, where an unknown identity carries no owned relation
at all and an unavailable identity carries at least one.

`20261102000000_personal_library` is a forward-only additive migration. It
creates the empty `bookmarks` and `work_ratings` tables with composite primary
keys, the `ck_work_ratings_score` check constraint, restrictive user and Work
foreign keys, and the bookmark ordering and Work lookup indexes. It reads,
changes and backfills no existing row, so an application rollback retains the
new personal tables and their data and only disables the consumers.

Writes serialize on the current account and then on the Work, recheck
eligibility, and preserve committed-order semantics: a duplicate save keeps the
original date, a repeated removal leaves no row, and a real re-save records a new
date. Ratings are one composite-identity row per account and Work; the same score
is a no-op and a different score replaces the retained vote. The public count and
average are derived from the retained votes on every read, with a null average at
zero votes and no stored counter, rater identity or activity history.

`apps/web/src/features/library/api` owns runtime-parsed browser requests and safe
allowlisted transport errors; `model` owns query keys, pending/unknown/access
rules and presentation projections; `hooks` owns server lifecycle, per-QueryClient
session fencing and the save/remove/rating command lifecycle; `components` owns
presentation only.

The session of a client is observed once, through one subscription of the query
cache that reads the central auth session. Its epoch advances when the identity is
lost, changed or removed, and it survives an ordinary refresh of the same account,
so a read or a command of an earlier session is never applied to the current one.
The private query keys carry that scope, so the data of one account is never served
to another one. A denied scope is reopened only by a newer eligible read of the same
scope, and the two representations of one Work (its stable identity and its slug) are
that one scope, so an eligible read of either one reopens both; a changed relation
blocks a contrary write until such a read reconciles it, and an unknown outcome is
settled by an owned readback that never replays the write and never claims that the
request caused the state. The existing library screen, Work detail sidebar and dashboard
consume these owners without a new page, route, dialog or second store. The
replaced `features/library/data/libraryData.ts` and
`features/workspace/data/dashboardData.ts` production defaults were removed
rather than left beside the live bindings.

The error protocol of the family is bounded and documented per operation. A
malformed request, an oversized body, a rejected cross-origin request, a rate
limit, an unexpected failure and an unavailable service answer every operation;
an absent session answers every personal one; an unavailable Work answers the
operations that resolve one; and a write that lost a race answers a conflict. The
stable codes live in the shared vocabulary of the contracts, and the public
aggregate stays independent of the session.

The private reads and writes are fenced by the session of the client. The scope
of a session advances when the identity is lost, removed or replaced and when the
same account signs in again, and it stays on an ordinary refresh of the same
account. The private query keys carry that scope, so the data of one account is
never served to another one, and a reply or a denial of an earlier session is
never accepted. A denied scope is reopened only by a newer eligible read of the
same scope, and the two representations of one Work are that one scope, so an
eligible read of either one reopens both. The readback after an unknown write is
dispatched again and never replays the write.

A failed read and a rejected command publish their denial through one owner, so
the same account denial closes the same scopes in both paths, the stronger
authority of a scope survives a weaker later denial, and a scope that is opened
after an account denial is closed from its first snapshot. The ownership of a
command is captured before its first await and is checked again before any denial,
any refresh, any request, any outcome and any settlement, and it is held through
the awaits of every helper it enters, so the late answer of a former session never
denies, refreshes or releases anything of the account that holds the session now.
The guard of a Work is held until the reconciliation of a conflict is done, and
that reconciliation depends on an authoritative read that actually answered, so a
failed refresh never presents itself as a reconciliation: the Work stays closed,
the guard is released so the view never waits for an answer that never comes, and
the caller can read the state again explicitly. The reconciliation then waits for
the views that observe the affected domains: a cache that no view observes any
more never holds it, an observed view that failed, paused or is still loading
does, and the independent public read of a Work never holds the relation of the
account. The result of a write is a fact of its own: a known conflict keeps its
outcome and its message after any number of failed checks, and only the
authorship of a lost write stays unknown. The first recovery of a conflict and
every explicit check of the current state apply the same criterion, so one of
them releases the gate of a Work exactly when the other would release it as
well. The removal of a relation that the account owns stays possible while the
Work is not available, and a newer authoritative answer that proves that owned
relation retires the relation conflict for the removal alone: the creation of a
relation, a rating and a restore stay closed, and an account denial and a
public-parent denial keep their strength. The recovery of an unknown outcome
belongs to the operation that owns it
and
reconciles that operation's domains, and the offered check always performs the
read it promises while the readback of that operation is unresolved. A read that
was already in flight before a command is retired before the affected scopes are
refreshed, so it never answers for that command.

The library family, its ratings and the dashboard summary are implemented. P07
readers/progress, P08 community/moderation, P09 notifications, P10
gifts/appearance, P11 support/legal, P12 admin users/metrics and P13 advertising
remain outside P06. See the
[P06 evidence](specs/008-bookmarks-ratings-library/evidence.md) for the executed
verification and the remaining release obligations.

## Media module

`src/modules/media` owns actor and class authority, upload-attempt idempotency,
private asset projections, reference compare-and-set transitions, removal, and
thin HTTP handlers. `src/infrastructure/media` owns the validated filesystem
root, atomic staging and publish, image decoding and canonical re-encoding, and
bounded operator reconciliation. The storage adapter accepts server-owned UUID
keys only and never derives paths from source filenames.

The shared media contract exposes six classes. Five use ADMIN scope; a
`user_avatar` candidate is scoped to its active verified owner. ADMIN role does
not grant access to another user's avatar. All media JSON and binary routes are
authenticated, unsafe routes preserve CSRF, outputs omit owner/uploader/path/hash
data, and the binary response is private and no-store. React Query keys include
the real actor and resource scope; components do not call Axios directly.

`MediaReference` binds only existing P01 Work cover/background slots or an
existing illustrated ChapterPage to an available class-matching asset. One
active target slot is enforced by partial unique indexes. Replacement and
retirement use expected asset identity plus integer version, append immutable
events, and preserve retired history. A live reference prevents asset removal.

`20260923010000_persistent_vps_media` is a forward-only additive migration.
Recovery requires a coordinated PostgreSQL and private-filesystem snapshot.
The manual `media:reconcile` command accepts a bounded limit, settles provable
pending uploads or rejects incomplete ones, completes interrupted removal,
marks damaged assets unavailable, and restores availability only for exact
stored length/hash matches. See `docs/operations/media-backup-restore.md`.

Admin Work screens use P03 UUIDs and bind accepted P02 cover/background
candidates only after a confirmed editorial save. Admin Chapter screens use
persisted Work-scoped Chapter identities, private candidate uploads and saved
preview. Chapter-page associations are written only by Chapter save; generic
`chapter_page` reference writes return `MEDIA_TARGET_CONFLICT` after ADMIN
authority. P02 does not bind profile avatars, expose public/reader media, or
implement automatic garbage collection.

## Generic utilities

- `core/pagination`: decimal-digit-only query parsing, defaults, maximum
  limit, safe integer checks, skip/take, and contract pagination metadata
- `core/date-only.ts`: real `YYYY-MM-DD` calendar validation and UTC-safe
  parsing/serialization
- `core/serialization/decimal.ts`: canonical Decimal strings without
  two-decimal money rounding; deep handling for arrays/plain objects while
  preserving Date, nullish, primitives, and unrelated class instances

## Local and production HTTP topology

Local values use only `localhost`:

```dotenv
CORS_ORIGINS=http://localhost:3000
WEB_APP_URL=http://localhost:3000
NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1
AUTH_COOKIE_SAME_SITE=lax
```

HTTP integration tests prove the exact allowed CORS origin, credentials,
preflight including requested authorization/content-type/CSRF headers, rejected
origins, refresh/CSRF cookies, missing/mismatched CSRF, missing refresh cookie,
request IDs, and real auth/profile/recovery flows.

Production uses the same origin with `/api/v1` routed to Express. Cookie
domain remains omitted. Unrelated registrable domains require a different
architecture and are intentionally unsupported.

The root Compose file provisions PostgreSQL only. The Caddyfile is a routing
template for separately deployed `api` and `web` services, not a complete or
verified one-command production stack.

## Tests

Unit suites cover contracts, transport/error parsing, single-flight refresh,
query retry policy (network and 500-504, at most twice), session restoration,
route guards, safe return paths/forms, security services, authorization, CSRF,
cookie options, delivery injection/failure propagation, logger sanitization,
Prisma mapping, seed behavior, and generic utilities.

Contracts production builds exclude test/spec TypeScript and TSX sources. The
root build-output assertion verifies required entry artifacts and rejects any
emitted test/spec JavaScript, declaration, or source-map artifact.

Database integration starts PostgreSQL 18, deploys the real migration chain,
tests account and content constraints with direct SQL, validates upgrade/schema
inventory and reconnect persistence, and deploys a second time.

API integration starts another disposable PostgreSQL 18 instance, deploys the
real migration, builds the actual Express app with fake email delivery, and
uses Supertest agents for cookies. Independent tests cover CORS, validation,
register/verify/login, safe JSON, refresh rotation/replay, CSRF failures,
users/me/profile, current-session logout, logout-all, password change, neutral
forgot-password, reset single-use, session revocation, and new-password login.
Verification coverage also proves that concurrent service and HTTP requests
produce exactly one success, reused/replaced tokens fail, and suspended users
remain suspended.

Content integration additionally uses the real Express middleware stack and
PostgreSQL for ADMIN authority/CSRF, strict contracts, duplicate and stale
outcomes, transaction rollback, concurrent publication, hidden-state privacy,
allowlisted public metadata, and the registration-to-public text-story journey.
The web Chapter feature uses shared contract types, a safe adapter, actor/Work/
Chapter-scoped React Query keys, and persistent access denial. The Chapter
editor, preview and list use saved server results. Unrelated admin fixtures remain
non-authoritative; the public catalogue reads live published data, and the
protected reader uses its dedicated authenticated API.

P06 adds contract, database, API and web coverage for the personal library. The
database suites assert the composite primary keys, the score check constraint,
the restrictive foreign keys and the populated upgrade against a disposable
PostgreSQL 18 instance. The API suites use the real Express stack for the seven
private operations and the public rating read, including deterministic
lock-ordered competing writes that force both withdrawal orders and both
account-suspension orders, a real commit failure after a personal write, account
suspension, the five derived HEAD routes, the query, body and parser boundaries,
the private credential variation, and the bodyless, CSRF, no-store and
sanitized-log boundaries. The web suites use real QueryClients and components
for the library, sidebar and dashboard lifecycle, including the session scope
fence, the recovery of a denied scope by a newer matching read, the shared
command guard across a remount, the authoritative readback after an unknown
outcome, the scoped invalidation of the domains a command changed, the
out-of-range traversal, and the two content families; only the intended HTTP
boundary is mocked.

Logout, logout-all, password change, and password reset revoke refresh records,
not already-issued stateless access JWTs. An access JWT can therefore remain
usable until its short configured expiry (15 minutes by default); no blacklist
or other immediate-revocation store is included.

## Extension rules

1. Add cross-package contracts only when API and web both consume them.
2. Add each new migration after the latest released migration; do not rewrite
   applied production history.
3. Keep route/controller/service responsibilities within one API module.
4. Inject external services from the composition boundary.
5. Authorize close to protected data; browser guards are not security.
6. Add OpenAPI and tests with each endpoint.
7. Never store refresh tokens in JavaScript storage, expose Prisma users, log
   credentials or production links, or add domain-specific defaults to the
   template. Local console action links belong only in ignored preview files.

## Media and progressive-preview ownership — 2026-11-01

The current owner-approved P02 extension replaces the historical blanket
single-frame rule for `work_cover`, `work_background` and `chapter_page` only.
All six existing numerical limits are approved by the dated owner decision, not a
claimed review of generated artwork. Source policy is shared through
`packages/contracts/src/media/media.schema.ts`; stored/output MIME remains
JPEG/PNG/WebP, with GIF and animated WebP canonicalized to animated lossless WebP.
APNG is explicitly unsupported. Existing private authority, eligible Work-scoped
public images, immutable reference history, integrity and no-store rules remain.

`apps/api/src/infrastructure/media/image-container.ts` bounds frame/container
inspection; `image-validation.ts` validates logical canvas dimensions and decoded
work; composition-owned `image-processor.ts` bounds admitted native jobs. New
optional private admin Chapter-page width/height/byte length comes from existing
MediaAsset columns through the content mapper, without a migration or public page
exposure. OpenAPI documents the source/output distinction and busy503 outcome.

Current `ChapterContentRenderer` delegates illustrated pages to
`IllustratedChapterPages`; pure scheduling lives in `features/content/model/`,
with per-viewer private resources and authenticated effects in
`features/content/hooks/`. The existing ChapterPreviewModal actually consumes it.
Normal display preserves animation; temporary reduced-motion PNGs are released
with their owner. Public Work images and administrator candidate previews use
shared motion detection/display primitives without introducing another HTTP stack.

The fixture protected reader is still a P07 obligation. Its eventual adapter must
use user-reader publication authority, not administrator media authority. See
[the existing P07 handoff](PLAN.md#p07--protected-readers-progress-completion-and-resume)
and [current media evidence](specs/002-persistent-vps-media/evidence/media-foundation/README.md).

### P07 implementation and recovery correction (2026-11-16)

The working tree contains the protected reader API and frontend integration;
earlier fixture/future-only descriptions do not describe its current implementation.
The owner-approved bounded presentation exception is recorded in Constitution VI
2.6.0. Phase 17 T069–T093 retains its recorded completion (25/25). Phase 18
T094–T098 remains complete (5/5). Phase 19 T099/T100/T101/T103/T102 is now
complete (5/5), renewing local P07 acceptance after descriptor-bound image delivery,
truthful fallback feedback and Chapter-correlated save acknowledgement corrections.
Targeted G2 readmission preceded T103. Phase 20 T104–T106 is complete (3/3):
selected-page identity now survives reused artwork, and live illustrated reflow
preserves the useful relative point. All 107 P07 tasks are complete. G1/G2 and
bounded G3 stand; G4 retains its local readmission from Phase 20 verification and
eighteen passing browser groups. T107 closes the documentation correction only;
see the [Phase 21 documentation closeout](specs/007-protected-readers-progress/evidence.md#phase-21-documentation-closeout--2026-11-17).
See the [Phase 20 exit evidence](specs/007-protected-readers-progress/evidence.md#phase-20-verified-remediation-exit--2026-11-16)
for source/build identities, executed checks and release boundaries. Phase 18/19
records remain historical. The P06 feature pointer is unchanged; no deployment is implied.
Application rollback retains reading progress, opens and their acceptance sequence.
Dropping them destroys reading history; database recovery requires reviewed forward
repair or a verified paired database/media restore. No recovery or deployment is
implied by the local implementation evidence.
