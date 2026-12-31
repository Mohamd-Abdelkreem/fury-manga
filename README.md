# Fury Turbo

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

A Next.js 16, Express 5, PostgreSQL, and Prisma 7 foundation with a complete
email/password account lifecycle, P01 content records, private P02 media, and
P03 saved category and work administration, and the P04 admin Chapter authoring
checkpoint. P06 adds the persisted personal library, its ratings and the dashboard
summary on that content foundation. Unrelated admin screens remain local
presentations. P04's synthetic staged migration and title-bearing public contract
are implemented; real-data upgrade and release review remain open.

## Engineering and phase workflow

The [constitution](.specify/memory/constitution.md) freezes the current frontend:
backend integration uses existing screens, controls and feedback without redesign,
route/layout changes or static-copy edits. Complete and test each required backend
group before connecting its frontend. Missing UI remains an explicit owner decision.

Read [AGENTS.md](AGENTS.md), the [engineering owner map](docs/engineering/README.md)
and [operating policy](docs/workflow/operating-policy.md). Use the
[code review procedure](docs/engineering/code-review.md) to assess the same coding
rules and module patterns used during implementation, with separate requirements
and engineering-standards verdicts. Use the
[English phase launchers](docs/workflow/prompts.md) and their
[selected-command contract](docs/workflow/speckit-prompts.txt) for one phase/command
at a time. No mandatory model/provider/profile or delegated role split is required.
These rules do not certify implementation, phase exits or release readiness.

## What is included

- React 19 and Next.js App Router
- Axios credentialed transport with an in-memory access token
- React Query as the only browser session-state owner
- Express, Zod validation, OpenAPI 3.1, and Pino
- Argon2id passwords and purpose-bound JWTs
- rotating, one-time refresh sessions
- HttpOnly refresh cookie plus readable double-submit CSRF cookie
- console, Resend, and SMTP email delivery
- request IDs, URL credential sanitization, rate limits, and safe errors
- shared Category, Work, Chapter, publication, and pagination contracts
- durable content records with ADMIN management and credential-free published metadata
- private persistent image assets, actor-scoped upload attempts, narrow P01 media references, and operator reconciliation
- saved admin categories and illustrated/text works with P03 editorial media references and publication readiness
- saved admin illustrated/text Chapters, Work-scoped management, private preview, and Chapter publication controls
- persisted personal bookmarks with their saved dates, one editable five-star rating per account and Work, and a truthful saved/rated dashboard summary
- unit tests and disposable PostgreSQL Testcontainers integration tests

## Local setup

Requirements: Node.js 24, pnpm 11, and Docker (or PostgreSQL 18).

Install dependencies and create both environment files.

Unix/macOS:

```bash
pnpm install --frozen-lockfile
cp .env.example .env
cp apps/web/.env.example apps/web/.env.local
```

PowerShell:

```powershell
pnpm install --frozen-lockfile
Copy-Item .env.example .env
Copy-Item apps/web/.env.example apps/web/.env.local
```

Replace every `AUTH_*_SECRET` placeholder in `.env` with an independent
random value of at least 32 characters. Development and tests default to
`EMAIL_PROVIDER=console`, which writes complete HTML previews beneath the
workspace-root, Git-ignored `.local-emails` directory, requesting owner-only
filesystem modes where the platform supports them, without making a provider
network call. Open the newest `.html` file and click its verification or reset
button. The API log reports the preview file path, not the link or token.

Create a private writable media directory outside this checkout and set its
absolute path as `MEDIA_STORAGE_ROOT` in `.env`. The API fails startup rather
than falling back to a release or public directory.

For a fresh empty local database, start PostgreSQL, deploy migrations, and run
both applications:

```bash
docker compose up -d postgres
pnpm db:generate
pnpm db:migrate:deploy
pnpm dev
```

Do not run the combined migration directory against an unremediated populated
P01–P03 database. Follow the staged [P04 Chapter upgrade](./docs/operations/p04-chapter-upgrade.md)
and its operator-reviewed title/media inventory first.

If port `5432` is already owned by a local PostgreSQL installation, choose a
free `POSTGRES_PORT` in `.env` and use the same port in `DATABASE_URL` before
starting Compose. A healthy container cannot make the API ready when the host
URL resolves to a different PostgreSQL server.

The local topology uses `localhost` consistently:

| Service | URL                            |
| ------- | ------------------------------ |
| Web     | `http://localhost:3000`        |
| API     | `http://localhost:4000/api/v1` |

`NEXT_PUBLIC_API_URL` is validated at module load and has no silent fallback.
If `apps/web/.env.local` changes, restart the Next.js development server.

The API defaults to 150 requests per minute per visitor IP, 240 per signed-in
reader, and 400 per administrator. Set `API_RATE_LIMIT_MAX`,
`API_RATE_LIMIT_USER_MAX`, `API_RATE_LIMIT_ADMIN_MAX`, and
`API_RATE_LIMIT_WINDOW_MS` to tune those quotas. Requests with a valid access
token count toward the same quota across sessions for that account. Protected
routes still validate the current account and its permissions.

Uploads have their own 15-minute limits of 30 per reader and 60 per
administrator. Community writes have separate one-minute limits of 45 and 90,
respectively. Reading progress allows 60 saves per minute and Chapter entry
allows 30 opens per minute per account. The authentication and support form
limits also apply.

## Authentication model

Registration normalizes email, stores an Argon2id password hash, stores only a
SHA-256 fingerprint of the verification token, and awaits email delivery. The
account becomes active only after the one-time verification link is consumed.
Consumption is conditional and atomic: exactly one concurrent request can
activate the pending account, while reused tokens and tokens replaced by resend
fail.
If delivery fails, the API removes only the pending account created by that
request before returning the failure, so the same address can be retried.

Password length is a fixed shared contract: 15 through 128 characters. The Web,
API DTOs, and optional seed validation consume those contract constants; there
is no environment override that can make their policies drift.

Login returns only an access token in JSON and sets:

- `refreshToken`: HttpOnly, `SameSite=Lax` by default, path
  `/api/v1/auth`
- `csrfToken`: readable by the web app, same policy, path `/`

Both are session cookies unless `rememberMe=true`; remembered lifetimes match
the configured refresh-session TTL. Cookie domain is omitted.

The browser stores the access token only in module memory. Axios attaches the
bearer token and sends the CSRF header only for unsafe methods. One
single-flight refresh handles concurrent protected `401` responses and each
request is replayed at most once. Public authentication failures never trigger
refresh. Only exact refresh responses `400/BAD_REQUEST` and
`401/UNAUTHORIZED` clear the token and replace the page with login. Network,
CSRF, rate-limit, and server refresh failures remain visible; a replay failure
is reported separately from the refresh that enabled the replay. React Query
owns the current safe-user session. During restoration, only those same exact
anonymous code/status pairs become `null`; unexpected `400` or `401` codes and
all other restore failures remain visible and retryable.

Logout revokes the current refresh record. Logout-all, password change, and
password reset revoke every refresh record. Refresh and reset tokens are
single-use. These operations cannot immediately revoke an already issued,
stateless access JWT: it remains usable until its short configured expiry (15
minutes by default). Fury Turbo intentionally has no token blacklist.
Browser session state is cleared only after the server confirms logout.
Failures stay visible and retryable, and a failed logout-all never claims that
sessions on other devices were revoked.

## Email delivery

- `console`: development/test only; no provider network call
- `resend`: requires a non-placeholder `RESEND_API_KEY`
- `smtp`: production requires host, user, and password

Production rejects `EMAIL_PROVIDER=console` and requires an HTTPS
`WEB_APP_URL`. Registration does not report success if verification email
delivery fails. Provider failure logs contain only safe classifications such as
provider, attempt, error name, and status code; raw provider messages are not
logged.

## Content and admin editing

P01 persists Categories, Works, Work–Category associations, Chapters, ordered
illustrated page metadata, and immutable publication events. P03 adds category
enablement and global order, work editorial fields and tags, featured preference,
and private cover/background references through P02. P04 adds saved admin Chapter
authoring and Chapter-page media association. Reader output and personalization remain outside the admin editing workflow.

The API exposes four credential-free metadata reads beneath
`/api/v1/content/works`. Public Work and Chapter visibility requires the Work
and Chapter to be published. Public Chapter responses include title and exclude
structured text and page metadata. A populated deployment requires the staged
legacy title/media gate in the P04 upgrade procedure.
Missing, draft, and archived direct reads use the same
safe `404 NOT_FOUND` result.

Admin content operations provide bounded list/create/read/update behavior,
adjacent category moves, whole-set Work–Category replacement, and target-state
Work/Chapter publication commands. They require an authenticated active, verified
`ADMIN`; unsafe operations additionally require the established CSRF cookie and
header pair. Updates use expected versions. Same-state publication retries and
identical category sets are idempotent; stale or incompatible changes return
stable conflicts without partial state.

The four Arabic RTL admin category/work routes use saved API results. Drafts may
be incomplete; publication and intentional published edits require synopsis,
author, an enabled category, and an available saved cover. Save-and-publish is
atomic. The work list searches, filters, sorts, and paginates saved records;
the dashboard omits fixture work totals and activity. The P03 browser acceptance
journey remains a separate check in the feature quickstart.

The three Arabic RTL admin Chapter routes now use saved API data. Illustrated
Chapters save a complete ordered page set with private P02 assets, retained
reference history, and version checks. Text Chapters store a strict version-1 JSON document containing only H2/H3
headings, paragraphs with bounded inline emphasis/internal links, and ordered
or unordered lists. Illustrated Chapters store ordered positive page positions
only. Chapter editor/preview and Work-scoped list use persisted Chapters; public
catalog pages consume eligible summaries. The protected reader reads the same
persisted Chapters through the P07 reader boundary and keeps the administrator
preview separate.

## Public catalog backend and integration boundary

P05 adds anonymous `GET` operations beneath `/api/v1/content`: `/catalog/works`,
`/catalog/categories`, `/catalog/home`, `/catalog/works/{workSlug}`,
`/catalog/sitemap-works`, and `/works/{workSlug}/cover` or `/background`.
Lists/search/order/counts run against eligible persisted records in PostgreSQL.
Detail carries editorial fields and eligible Chapter summaries, never Chapter
bodies/pages or private media IDs. The four older metadata operations retain
compatible responses. Express also supports HEAD with the same status/headers
and no body. All public content methods receive `Cache-Control: no-store` before
early middleware can fail; unknown paths/methods use safe route identities in
errors and logs. `/media` remains authenticated.

Work-scoped images verify stored length and SHA-256 before delivery. Missing or
corrupt bytes with saved asset status `AVAILABLE` yield image `503`, while
metadata remains eligible; committed cover `UNAVAILABLE` hides the Work with
`404`. An absent optional background is `404`. Operator reconciliation and
verified-byte repair restore eligibility without creating a publication event.
Do not treat transport failure as confirmed absence or repair it with invented data.

The public home, discovery, stories, category directory and Work-detail routes now
consume validated persisted data through `apps/web/src/features/public-catalog`.
Search, filters and pagination use normalized URL state and server totals. Real
Chapter summaries remain informational until P07. Fabricated engagement and
trending are removed from P05; existing bookmark controls are clearly deferred.
Optional community links require a validated owner-maintained `COMMUNITY_URL`.

Request-time metadata, dynamic sitemap and robots use trusted configured origins.
Filtered URLs are noindex with a base canonical. Public images use credential-free
Blob reads without a shared image optimizer. Newer Work denial fences stale client
reads; recovery requires a later matching Work GET. See [the closeout register](docs/product/legacy-closeout.md)
for technical acceptance and remaining owner/release gates.

For local adapter development, set `NEXT_PUBLIC_API_URL` to the browser-reachable
API prefix, and set `SERVER_API_URL` to its server-reachable equivalent (for example
`http://localhost:4000/api/v1`). Set `SITE_ORIGIN` to the trusted site origin only,
without path/query/hash; production requires HTTPS. Optional `COMMUNITY_URL` must
be an absolute HTTPS URL. These keys are documented in `apps/web/.env.example`;
server configuration rejects credential-bearing/malformed URLs and reports only
invalid key names. Restart/rebuild the web application after changing its public
build-time API URL. The server adapter uses per-request credential-free, no-store
reads; it does not import browser session state. It throws on safe upstream failure
rather than substituting fixtures. The connected public pages use this adapter for initial server rendering.

## Personal library, ratings and dashboard

P06 adds a persisted personal library for each signed-in account. The API exposes
seven private operations beneath `/api/v1/library` and one credential-free public
read:

- `GET /library/bookmarks` — the account's saved Works with bounded search,
  content-family, story-status and sort selection, a fixed 25-item page, and the
  whole-set totals beside the page
- `GET /library/summary` — the account's saved and rated counts with at most three
  newest saved entries
- `GET /library/works/by-slug/:workSlug/state` and
  `GET /library/works/:workId/state` — that account's own saved date and score for
  one Work
- `PUT /library/bookmarks/:workId` and `DELETE /library/bookmarks/:workId` — save
  or remove one saved Work; both are bodyless and require the established CSRF pair
- `PUT /library/ratings/:workId` — set this account's integer score from 1 to 5
  for one Work
- `GET /library/works/:workSlug/rating-summary` — the public count and average for
  one published Work, readable without credentials

Saving an already saved Work keeps the original saved date, removing an absent
bookmark leaves no row, and saving again after a removal records a new date. Each
account holds at most one vote per Work; submitting the same score again changes
nothing, and submitting a different score replaces the previous one. A rating is
independent of the bookmark, so removing a saved Work keeps its score, and
restoring that Work does not restore the removed relation by itself.

The public count and average are derived from the retained votes on every read.
Zero votes produce a null average rather than a zero score, and no stored
counter, rater identity or activity history is kept.

A saved Work that is no longer published stays in the library as an opaque entry
that keeps only its saved date and its unavailable status. It exposes no title,
type, cover or link, and it neither matches nor sorts by any hidden Work
metadata. Removing that entry still works, while saving or rating it again fails
with the same safe `404 NOT_FOUND` the public catalog uses for a private or absent
Work.

The library screen, the Work detail sidebar and the dashboard read these
operations through the existing session, React Query and transport owners. The
dashboard reports the account's real saved and rated counts and marks every
deferred capability as absent instead of zero. Reading progress, notifications,
gifts, community and rating deletion remain outside P06; the protected reader is
the P07 obligation and is bound to the protected reader API.

The family answers a bounded set of failures, and every one of them is
documented per operation. A malformed request, an oversized body, a rejected
cross-origin request, a rate limit, an unexpected failure and an unavailable
service answer every operation; an absent session answers every personal one;
an unavailable Work answers the operations that resolve one; and a write that
lost a race answers a conflict. A rejected cross-origin request and a failed
CSRF check refuse one request without taking the authority of the account away.

The private data belongs to one account. The client observes the central auth
session once, and its session scope advances when the identity is lost, changed
or removed, so the reads and the writes of a session use the scope of that
session, the data of one account is never shown to another one and the data of
an ended session is never continued. A denied scope is reopened only by a newer
eligible read of the same scope, and the two representations of one Work (its
stable identity and its slug) are that one scope, so an eligible read of either
one reopens both; a changed relation blocks a contrary write until such a read
reconciles it, and an unknown write is never replayed: the caller is told that
the outcome is unknown and can check the current state instead.

Every read and write states its own outcome. A rejected request, an unavailable
Work, a conflict, a rate limit, a denied action and an unknown outcome each
carry their own message and none of them is presented as a success. A failed
read and a rejected command publish their denial through one owner, so the same
account denial closes the same scopes in both paths. The ownership of a command
is captured before its first await and is checked again before any denial, any
refresh, any request, any outcome and any settlement, so the late answer of a
former session never denies, refreshes or releases anything of the account that
holds the session now. The guard of the Work is held until the reconciliation of
a conflict is done, so a contrary write waits for the current state. The recovery
of a conflict depends on an authoritative read that actually answered, so a failed
refresh never presents itself as a reconciliation: the Work stays closed, the view
never waits for an answer that never comes, and the caller can read the state
again explicitly. The reconciliation then waits for the views that observe the
affected domains: a cache that no view observes any more never holds it, an
observed view that failed, paused or is still loading does, and the independent
public read of a Work never holds the relation of the account. The result of a
write is a fact of its own: a known conflict keeps its outcome and its message
after any number of failed checks, and only the authorship of a lost write stays
unknown. The first recovery of a conflict and every explicit check of the
current state apply the same criterion, so one of them releases the gate of a
Work exactly when the other would release it as well. The removal of a relation
that the account owns stays possible while the Work is not available, and a
newer authoritative answer that proves that owned relation retires the relation
conflict for the removal alone: the creation of a relation, a rating and a
restore stay closed, and an account denial and a public-parent denial keep
their strength. An unknown
outcome is settled by reading the current state instead of replaying the write,
the recovery belongs to the operation that owns the outcome, and the personal
scope keeps its own fence, so a reply of an earlier session never becomes the
current state. A read that was already in flight before a command never answers
for it, because the affected reads are retired before they are refreshed.

The request boundary is exact as well. The reads carry no body, the writes carry
no query, and a body that the shared parsers cannot read is rejected rather than
treated as no body. The personal responses vary on the caller's credentials
besides the shared CORS variation, while the credential-free public aggregate
does not, and every library response is never stored. The library traverses its
pages with the pagination family the rest of the product already owns, and a page
beyond the last one is reported as out of range with the way back rather than as a
selection without matches.

This slice is verified against a local disposable stack only. The additive
migration has not been staged on a release database, and deployment, backup and
restore, physical-device, HTTPS and proxy checks remain separately authorized
release obligations. See the
[P06 evidence](specs/008-bookmarks-ratings-library/evidence.md) for what was
actually executed.

## Private media platform

P02 stores validated JPEG, PNG, and WebP assets beneath the configured private
media root. Five media classes require an active verified `ADMIN`; an active
verified user may upload and remove only their own unbound avatar candidates.
Every metadata and binary read under `/api/v1/media` is authenticated and binaries
use private no-store headers. P05's separate work-scoped image reads authorize
current public Work eligibility before returning bytes.

Uploads use an actor-scoped UUID idempotency key, bounded multipart parsing,
class-specific byte, dimension, and transparency checks, canonical re-encoding,
and atomic staging and publish. Work cover/background and illustrated
ChapterPage references use versioned compare-and-set replacement and
retirement. A live reference blocks physical removal with `MEDIA_IN_USE`.

Run reconciliation manually and in bounded batches:

```bash
pnpm --filter @fury/api media:reconcile --limit=100
```

The command settles interrupted uploads and removals, marks missing or corrupt
bytes unavailable, and accepts restored bytes only when the stored length and
SHA-256 match. Follow [the media backup and restore runbook](./docs/operations/media-backup-restore.md)
for coordinated database and filesystem recovery.

P02 assets can now be bound to saved P03 Works and, through Chapter save only,
to P04 illustrated pages. Generic media-reference writes to `chapter_page`
targets return `MEDIA_TARGET_CONFLICT` for an authorized ADMIN;
avatar profile binding, reader/public images, category media, personalization,
gifts/grants, and automatic garbage collection remain outside P03.

## Optional seed accounts

Both groups are disabled unless all three values in that group are present:

```dotenv
SEED_ADMIN_EMAIL=
SEED_ADMIN_NAME=
SEED_ADMIN_PASSWORD=

SEED_USER_EMAIL=
SEED_USER_NAME=
SEED_USER_PASSWORD=
```

Partial groups fail clearly and configured production seeding is refused.
Passwords use the fixed shared policy and Argon2id. Upserted accounts are forced
to the appropriate `ADMIN` or `USER` role, active/verified state, and have
stale verification/reset fields cleared. There are no default credentials.

## Production topology

The default security model expects the web app and API on one origin. The
included [Caddyfile](./Caddyfile) routes `/api/*` to Express and everything
else to Next.js:

```dotenv
APP_DOMAIN=example.com
CORS_ORIGINS=https://example.com
WEB_APP_URL=https://example.com
NEXT_PUBLIC_API_URL=https://example.com/api/v1
AUTH_COOKIE_SAME_SITE=lax
```

Deploying web and API on unrelated registrable domains is not supported by the
default cookie/CSRF design. `SameSite=None` alone cannot make frontend
JavaScript read an unrelated API-domain CSRF cookie.

`compose.yaml` provisions PostgreSQL only. The Caddyfile is a deployment routing
template for separately deployed services named `api` and `web`; this repository
does not provide or claim a verified one-command production Compose stack.

## Database invariants

The migration chain contains the initial account/session migration, the
additive `20260922010000_content_domain_foundation` migration, the
`20260923000000_remove_obsolete_phone` cleanup, the forward-only
`20260923010000_persistent_vps_media` migration, and four P03
migrations: editorial foundation, published readiness, Work Category limit,
and enabled Category assignment. The P04 expand migration
`20260926030000_p04_chapter_expand` adds Chapter title and retained-page storage;
its final populated enforcement migration is pending. The P06 migration
`20261102000000_personal_library` is additive: it creates the empty `bookmarks`
and `work_ratings` tables with the composite primary keys `bookmarks_pkey` and
`work_ratings_pkey`, the `ck_work_ratings_score` check constraint, restrictive
user and Work foreign keys, and the bookmark ordering and Work lookup indexes.
It reads, changes and backfills no existing row. The initial migration enforces:

- `ck_users_email_normalized`
- `ck_users_status_timestamps_consistent`

The content migration adds six entity types with normalized unique slugs,
positive/unique chapter and page positions, restrictive relationships,
publication-state consistency, derived chapter representation, immutable
identity/history, and deferred illustrated-publication readiness. Migration
integration tests cover fresh installation, populated account/session upgrade,
constraint failures, reconnect persistence, and idempotent redeployment against
disposable PostgreSQL 18.

## Verification

```bash
pnpm verify
```

The command formats/validates/generates Prisma artifacts, checks formatting,
lints, type-checks, runs unit and disposable-database integration suites,
builds every package, and runs `git diff --check`. Docker is required for the
integration stage. Contracts test/spec sources are excluded from production
output, and the root build-output assertion verifies required emitted artifacts
while rejecting emitted test/spec JavaScript, declarations, and source maps.

Individual commands:

```bash
pnpm db:format
pnpm db:validate
pnpm db:generate
pnpm format
pnpm format:check
pnpm lint
pnpm check-types
pnpm test
pnpm test:integration
pnpm build
pnpm verify:build-output
```

See [PROJECT_REFERENCE.md](./PROJECT_REFERENCE.md) for boundaries and extension
guidance.

## Media-foundation extension — 2026-11-01

The owner approved the existing numerical limits for all six classes. Work cover,
Work background and illustrated Chapter-page upload now accepts GIF and animated
WebP as well as static JPEG/PNG/WebP. GIF/animated WebP is canonically stored and
served as animated lossless WebP; avatar, frame and decoration remain static.
APNG receives safe unsupported-type rejection. No migration or public Chapter
payload was added.

Animation is bounded to 100 frames, 24M canvas pixels, 32M aggregate decoded pixels,
and two admitted processing jobs per API composition/process. Sharp's 10-second
native timeout applies per metadata/encoding stage, excluding its native queue;
it is not a hard HTTP wall-clock deadline. Excess processing capacity returns
503 `MEDIA_PROCESSING_BUSY`, leaving a terminal rejected attempt that may be
retried deliberately with a new key.

The current per-file limits are 16 MiB for Work covers and backgrounds, 24 MiB
for each illustrated Chapter page, 4 MiB for an account avatar, and 8 MiB for
avatar frames and comment decorations. These limits apply to uploaded and stored
image bytes. See the [media upload contract](specs/002-persistent-vps-media/contracts/media-http.md#upload).

The existing persisted administrator Chapter preview consumes the shared bounded
loader: visible first, initial ten, extension near page five, two transfers,
finite retained bytes/pixels and cleanup on scope/authority changes. Slow/save-data
uses a smaller one-transfer policy. Temporary reduced-motion still display leaves
the stored animation intact. Protected bytes stay in the current viewer's memory;
public Work images retain their separate publication-scoped transport.

The protected reader reads the protected reader API: the descriptor, the
protected page bytes, the saved progress, the canonical resume and the deliberate
visit. It keeps the real persisted pages, the real saved position and the real
completion, and it writes nothing to a fixture. Exact integration/acceptance
obligations are in [PLAN.md P07](PLAN.md#p07--protected-readers-progress-completion-and-resume).
See [current media evidence](specs/002-persistent-vps-media/evidence/media-foundation/README.md)
and [the legacy register](docs/product/legacy-closeout.md) for measured behavior,
failed-run history, final gates and current readiness. Generated technical samples
are not owner-reviewed artwork, and local verification is not deployment approval.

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
