# Fury MVP — Remaining Implementation Tasks

**Source baseline** · November 27, 2026 · `main` at `3bce291`  
**Delivery order** · Admin dashboard first, user dashboard second, then the public pages. Advertising is the final feature.  
**Execution** · Direct prompts against one numbered task range. The current dashboard layouts are the integration targets.

The admin produces the designs, accepted media, audited grants and gift notifications that the user dashboard consumes. This order allows the first reader-side tests to use a real admin-created catalog. The named owner receives four avatar frames and four comment decorations through the same audited grant operation. Other admins receive no automatic entitlement. Bulk grants continue to exclude admins.

## Phase and batch index

| Phase                                                      | Backend IDs       | Connect existing frontend and accept | Original roadmap      |
| ---------------------------------------------------------- | ----------------- | ------------------------------------ | --------------------- |
| [1 · Admin dashboard and shared gift operations](#phase-1) | `P1-001`–`P1-044` | `P1-045`–`P1-062`                    | P00–P04, P08, P09–P12 |
| [2 · User dashboard, settings and library](#phase-2)       | `P2-001`–`P2-024` | `P2-025`–`P2-040`                    | P02, P06–P10          |
| [3 · Home](#phase-3)                                       | `P3-001`–`P3-006` | `P3-007`–`P3-011`                    | P05, P07, P12         |
| [4 · Categories](#phase-4)                                 | `P4-001`–`P4-005` | `P4-006`–`P4-009`                    | P03, P05              |
| [5 · Manga list](#phase-5)                                 | `P5-001`–`P5-005` | `P5-006`–`P5-009`                    | P05                   |
| [6 · Novels and text stories](#phase-6)                    | `P6-001`–`P6-004` | `P6-005`–`P6-009`                    | P05                   |
| [7 · Individual Works and Chapters](#phase-7)              | `P7-001`–`P7-010` | `P7-011`–`P7-017`                    | P05–P08               |
| [8 · Advertising last](#phase-8)                           | `P8-001`–`P8-007` | `P8-008`–`P8-014`                    | P13                   |
| [Release verification](#release-checks)                    | After `P8-014`    | `REL-001`–`REL-008`                  | P14                   |

The table lists 171 feature tasks and 8 release checks. The original scope contains 146 checked items backed by local implementation or recorded evidence and 85 open or partial items at this review. A partial item remains open until its whole result is proven. A numbered range includes the small acceptance and test-writing subtasks nested under its parents. Visit [original coverage and implementation status](#original-coverage) for the 231 original build/exit items. The [original roadmap](PLAN.md) remains the requirements reference. Use the [batch instructions and copy-ready prompts](#working-from-a-batch) to select an ID range. Public phases 3–7 have concrete verification tasks against today’s implementation. Revisit their UI bindings with the owner when the revised public frontend is ready.

## Working from a batch

Use the IDs in this file for direct implementation prompts. A new batch may be ten tasks, fewer tasks, or a single ID. P1 means phase 1 of this remaining plan. Original roadmap identifiers such as P08 refer to the historical roadmap. Checked parent tasks carry evidence for their stated deliverable. The original-scope register separately marks inherited local behavior. An open acceptance task still requires its own context, data and evidence. Revalidate an inherited result if its owner or interface changes.

1. Select one phase and an inclusive ID range. Read its objective, owner links and referenced dependencies. Each task names its immediate prerequisites. A phase also inherits the previous phase's exit. Every frontend task additionally requires its own complete backend admission, even when the task names only one frontend dependency.
2. Work in ID order within the range. For a dependency outside the range, find its completed checkbox and reproducible evidence from the earlier batch. If it is missing, list it as a prerequisite and run only other independent selected tasks. Never silently expand the range, bypass backend admission or start the next phase.
3. For existing functionality, exercise the actual check first. A passing implementation needs evidence only. For a real gap, use the named module and current callers, keep each task’s patch focused, preserve unrelated changes and use the current Arabic RTL surfaces. Future public visual decisions are made at re-intake. If an approved screen cannot express a required outcome, identify the exact decision before expanding its UI.
4. Check an ID only after its verification passes. In the batch handoff record the ID, changed paths or observed existing behavior, exact command/manual steps, expected and actual outcomes, environment, and any open dependency. Include only evidence safe to share. A backend admission or phase exit requires evidence for **every earlier task in that group**. Board completion is distinct from approval to deploy or change a live database.
5. Reuse [engineering owners and standards](docs/engineering/README.md), [contract requirements](docs/engineering/api-contracts.md), [database rules](docs/engineering/data-patterns.md), [frontend rules](docs/engineering/frontend-standard.md) and [testing](docs/engineering/testing.md). Read [web instructions](apps/web/AGENTS.md) for web work. Reuse the current shell, role guards, request validation, bounded pagination, stable error mapping and safe feedback surfaces.

**Copy a batch prompt**

> Read REMAINING-PLAN.md. Implement only P1-001 through P1-010 in phase 1. Follow the named owners, prerequisites, database boundaries and verification under each checkbox. Preserve the existing dashboard UI. Keep the configured database read-only and use disposable databases for migration rehearsals. Mark only IDs with passing evidence. At the end report completed IDs, changed files, checks and outcomes, unresolved prerequisites and the next eligible ID. Write and run the automated tests assigned to the selected tasks, including nested test IDs. Report test paths, cases, command and actual result. Stop at P1-010.

> Continue phase 1 in REMAINING-PLAN.md. Select P1-011 through P1-020 only. Verify evidence for their listed dependencies. Write and run each selected task’s new or extended automated tests. Execute independent selected tasks if a prerequisite is missing, record the affected IDs, and stop at P1-020.

> After phase 1 has passed P1-062, implement only P2-001 through P2-010 from REMAINING-PLAN.md. Consume the real phase 1 gift catalog and grant history. Write the named test files, run them with each owning package and report their cases/results. Stop at P2-010.

### Test files to deliver with each implementation batch

The plan assigns 66 concrete test-writing subtasks to 58 test files across contracts, storage, services, HTTP, components and browser journeys. At this checkout 13 of those files already exist and 45 are proposed additions. The task names identify what to assert and when to extend a suite already created in an earlier batch.

Implement the selected behavior **and write its automated tests in the same batch**. A parent range such as `P1-001` through `P1-010` includes all its nested `.A` acceptance cases and `.T` test-writing tasks. Release scenario IDs use `.J`. Keep all existing parent numbers stable. When the parent is outside the range its children are outside too. A failed or unexecuted required test keeps that parent open.

| Boundary being changed            | File and actual verification                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pure rules and reusable functions | Use a focused `.test.ts` with the real function. Exercise valid input, boundary values, invalid input and a meaningful failure. For class-private helpers, test the branch through the narrowest public method that owns it. For async operations also test retry, cancellation or ordering when relevant. Compare observable values and effects.                                                                                                                                                                                                         |
| Shared schemas and contracts      | Use package-level Vitest against accepted/rejected request and response examples, allowed fields, enums, sizes and version conflicts. Run `pnpm --filter @fury/contracts test` with the relative test path when targeting one file.                                                                                                                                                                                                                                                                                                                       |
| Persistence and transactions      | Put migration and invariant tests in `packages/database/tests/integration`. Use disposable PostgreSQL, real uniqueness/foreign-key constraints and separate connections for races. Run `pnpm --filter @fury/database test:integration` with the relative path. Keep development accounts and media untouched by automated fixtures.                                                                                                                                                                                                                       |
| Service and HTTP behavior         | Use `apps/api/src` unit `.test.ts` files for pure rules, and `.integration.test.ts` for Express/real DB effects. Exercise the normal handler, shared schema, authorization, CSRF, status and readback. Run `pnpm --filter @fury/api test` or `pnpm --filter @fury/api test:integration` with its relative path. Follow the [API HTTP tests](apps/api/src/app.integration.test.ts).                                                                                                                                                                        |
| Web behavior                      | Use a colocated `.test.tsx` for the actual control or hook. Interact through labels and accessible roles, assert request values and Arabic loading/success/error/recovery behavior, and switch account during a pending response where applicable. Run `pnpm --filter @fury/web test` with the relative path.                                                                                                                                                                                                                                             |
| Cross-layer browser behavior      | For image timing, genuine authentication, account isolation, persistence after reload and provider-network exclusion, use real browser sessions against the web/API with a disposable dataset. The new browser file paths below are proposed. Reuse a checked-in browser runner when present at implementation time. Otherwise add a reproducible browser-test invocation for these files using the established browser evidence approach. Document the command and run it. The existing `test:web-routes` HTTP smoke alone cannot prove these behaviors. |

Each new or modified business function needs a named test or an explicit link to an existing assertion covering its success and failure paths. The named test tasks provide the minimum cases for their owners. Reuse and extend a matching suite when one already owns the behavior. When one suite spans several parents, add the specified cases in the respective batches. Name the behavior in each test, isolate fixture data, and make the test fail for the targeted regression. Keep deterministic clocks, separate sessions and real readback where required. At handoff list created/extended files, scenarios, exact commands, pass/fail counts and any unrun browser or database checks. Apply the repository’s test review guidance during implementation.

### Operation owners and proposed interfaces

The links below open existing implementations. Names marked proposed describe new operations. If the checkout already contains an equivalent with the same guarantees, adopt that owner and record the mapping in the batch handoff. All HTTP paths below are relative to the existing /api/v1 mount. The service determines actor and access from the session. Use the existing success/error envelopes and validation middleware. New wire schemas belong in [shared contracts](packages/contracts/src), new feature modules beside [existing API modules](apps/api/src/modules), with composition in [the router](apps/api/src/router.ts) and [OpenAPI](apps/api/src/infrastructure/openapi).

| Caller and owner                         | Interface or path                                                                                                                                                                                                                      | Decisions to carry across batches                                                                                                                                                                                                                                                                                                                                                          |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Existing file picker and uploader        | FileUploadControl → useAvatarMediaCandidate or useAdminMediaCandidate → mediaApi.upload(mediaClass, file, attemptId, options), POST /media/assets, GET /media/uploads/:attemptId                                                       | One attempt identity for the chosen file and retry. A different file starts another attempt. An acknowledged upload produces an accepted media ID. The account, Work, Chapter or gift owner then binds that ID under its own rules. [Media hooks](apps/web/src/features/media/hooks/media.hooks.ts) · [Transport](apps/web/src/features/media/api/media.api.ts)                            |
| Proposed appearance image service        | readDisplayRendition(authorizedBinding, purpose, sourceVersion) → bytes, content type, width, height                                                                                                                                   | The caller resolves and authorizes the binding at read time. The storage helper accepts an approved purpose/size. Never accept an arbitrary source URL or client-defined image transform. Own the implementation beside the [image processor](apps/api/src/infrastructure/media/image-processor.ts). Existing cover and Chapter reads retain their publication/access and animation rules. |
| Proposed gifts admin API                 | /admin/gifts/designs for list/create, /:id under that collection for read/versioned update. Under /admin/gifts/grants, support history, issue, revoke and the bulk preview/confirm commands.                                           | GET list/detail, POST create/issue/preview/confirm, PATCH versioned settings/lifecycle, target-state revoke. Allow a transaction-client grant operation to be shared by the individual, bulk and targeted starter paths. Return the grant identity and confirmed disposition. The provisioning command for the named admin is internal.                                                    |
| Proposed account appearance API          | GET /users/me/appearance, GET /users/me/appearance/inventory with kind and page, PUT /users/me/avatar, PUT /users/me/appearance/:kind                                                                                                  | The avatar command carries assetId or null plus expectedVersion. Each selection carries designId or null plus expectedVersion. Return that slot’s effective state and revision. Ordinary accounts and verified admins use identical current-user ownership checks. Domain services own eligibility, versioned changes and bounded read projections.                                        |
| Proposed notification API                | GET /users/me/notifications, GET /users/me/notifications/unread-count, PUT /users/me/notifications/:id/read and PUT /users/me/notifications/read-all                                                                                   | Use grant ID or PublicationEvent.id as the source identity, together with source type and recipient ID. Mark-all carries a server-issued cutoff. Grant and chapter producers use the same transactional insert. One read-query owner serves the two bells.                                                                                                                                 |
| Proposed shared admin reads and commands | GET /admin/users and /admin/users/:id. Separate note and status commands under the selected user. POST /support/contact or /support/issues. GET /admin/support and detail by ID, with scoped status/note updates. GET /admin/overview. | Enforce active-admin membership on every admin read/write. Public submissions receive bounded, non-enumerating acknowledgments. Derive metrics and the seven-day ranking from the authoritative records. Admin and public home share one ranking implementation.                                                                                                                           |
| Existing catalog, reader and community   | [Catalog handlers](apps/api/src/modules/content/content.routes.ts), [reader handlers](apps/api/src/modules/reader/reader.routes.ts), [discussion handlers](apps/api/src/modules/community/community.routes.ts)                         | Keep the catalog's public transport credential-free. Keep reader bytes private, and preserve Work versus Chapter discussion access. Map public image descriptors from a visible binding. Reuse the existing command/receipt logic for uncertain outcomes.                                                                                                                                  |

**Verification examples.** From the workspace root, `pnpm --filter @fury/contracts test` verifies shared schemas, `pnpm --filter @fury/api test:integration` runs the API integration configuration, and `pnpm --filter @fury/web test` exercises the web package. Narrow to the touched suite using its current manifest and runner. Use the [existing HTTP integration tests](apps/api/src/app.integration.test.ts) and [media integration tests](apps/api/src/media.integration.test.ts) as examples of the harness. Use two independent browser contexts when a task requires session isolation. Capture request counts, transfer sizes and response status without recording credentials.

### Recovery cases for the two dashboards

| Starting state and action                                               | Server decision                                                                                                                                                                                                                        | Existing UI and verification                                                                                                                                                                                 |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| An admin uploads a design, then the create response is lost             | The media attempt and design creation have separate identities. Read the original attempt, then resolve or replay the original create identity. Granting is a third operation.                                                         | Keep the dialog draft and its accepted candidate. Reopening the list shows one design with its correct art. Upload success by itself creates zero grants.                                                    |
| A grant is committed and the admin retries                              | In the same transaction, the active recipient/design constraint identifies the existing grant. Emit the gift notification only when inserting a new grant. A later intentional regrant after revocation has a new grant identity.      | Refresh both the history and recipient count after readback. A duplicate leaves both counts unchanged and the reader sees exactly one notification for that grant.                                           |
| Two fast clicks choose frame A, then B, while a decoration also changes | Each slot has its own version. Serialize same-slot intent in the client, recheck eligibility in the write and return the confirmed target and version. On an uncertain result, fetch current state before writing again.               | A slow response for A cannot redraw over B. After refresh B and the independently chosen decoration are both visible. If B was revoked meanwhile, show the confirmed fallback and an actionable explanation. |
| An anonymous reader opens a public Work with many decorated comments    | Resolve only the visible target and its authors in a bounded projection. Recheck current public visibility when serving a display rendition. Keep the private inventory and private candidate download behind their own access checks. | The public discussion shows the worn appearance. After hiding a comment or withdrawing the Work, replaying the previous image request returns no display bytes under the obsolete binding.                   |

### Image-loading acceptance

The observed master set is roughly 8 MiB for eight files. The current avatar picker already prepares a temporary local preview, and PublicWorkImage already waits for visibility in lazy mode. A CSS thumbnail or loading attribute alone cannot reduce the size of bytes fetched by the blob request. The phase 1 backend owns smaller renditions. The phase 2 client controls **when** each request begins and **which** rendition it asks for. The reader’s existing byte/pixel budgets and motion behavior have their own owner. [Media preview](apps/web/src/features/media/hooks/use-media-preview-source.ts) · [public image loading](apps/web/src/features/public-catalog/components/PublicWorkImage.tsx) · [reader image budgets](apps/web/src/features/content/model/progressive-images.ts

- Compare a fixed sample at the actual CSS box and device pixel ratio. For tiny picker options, choose the smallest allowlisted rendition covering the rendered size. Cap it at the original dimensions. Keep circular and wide formats distinct. Confirm alpha and edge detail by compositing over both light and dark backgrounds.
- For timings, use the same browser version, viewport, DPR, throttling and eight assets. Capture at least three cold runs and three repeat navigations and report the medians. Use request start, transferred bytes and first visible decoded avatar/frame. Record the actual fallback if a particular paint metric is unavailable. Before the real picker exists, use a disposable comparison at the same geometry fetching full masters and label it as a controlled reference. Keep that reference separate from the existing fixture-only UI.
- Check the initial viewport, scrolling to another row, two copies of the same authorized image, and an account switch during a slow read. Selected in-view art starts first, an offscreen choice does not download its full master, the same authorized in-flight rendition is shared, protected bytes are released on access changes, and surrounding text stays in place. If measured cold time regresses against the equivalent reference, use the trace to isolate transfer, decode or scheduling before accepting it.

## Current implementation and remaining gaps

`9c93b95` committed the community feature. `3bce291` refreshed the workspace and admin interfaces, shared buttons, inputs, selection/upload controls, branding and account email templates. It also removed the saved-avatar list. The project explicitly records profile-picture binding as unfinished. The contracts below refer to the current checkout. [Profile-picture issue](<Things Don't Work.md>) · [Current schema](packages/database/prisma/schema.prisma) · [API composition](apps/api/src/router.ts)

**How a change survives a reload.** Next.js renders the public catalog from credential-free catalog reads. In the signed-in workspace, an existing control calls its feature hook. React Query tracks the request and the feature API sends it to Express. The API validates the shared contract, checks the current account, then the owning service writes through Prisma to PostgreSQL. The client updates or reloads the affected query after the server confirms the change. Images take a second path. The media service stores validated bytes in private storage and records their metadata in PostgreSQL. The product record must refer to that accepted asset for an avatar, cover or gift to use it. The current color selections and admin demo actions stop in React state. [Shared contracts](packages/contracts/src) · [API modules](apps/api/src/modules) · [Media storage](apps/api/src/infrastructure/media/media-storage.ts)

| Surface                                                   | Current source of truth                                                                                                                                                              | Remaining work                                                                                                                                                                                                                                                                          |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/dashboard`, workspace header and sidebar                | Real account session, library totals, ratings and resume on eligible recent saved works. The dashboard selects resumable entries from its bounded summary.                           | Show the effective avatar/frame, real unread and owned-gift counts, actual recent items where offered, and an accurate empty reading state.                                                                                                                                             |
| `/library`                                                | Persisted bookmarks, filters, sorting, unavailable entries, independent ratings and resume.                                                                                          | Regression coverage with the updated workspace, including removal, reload and account switching.                                                                                                                                                                                        |
| `/settings` account and security                          | Name update, read-only email, password and session controls are connected. `AvatarPicker` uses the current shared file control and private media upload.                             | Bind a confirmed upload to this account, restore it on a new session, replace/remove it safely and refresh the visible avatar. The removed saved-upload gallery is outside the requested flow.                                                                                          |
| `/settings` appearance                                    | Local arrays of example frames and decorations, CSS colors/tones and component-local radio selection. The avatar preview is circular and the comment preview grows with its content. | Read the signed-in account’s grants from the server and save one effective choice per type immediately. Render the chosen image on its actual account/comment surfaces.                                                                                                                 |
| Public and workspace bells                                | Separate example items and local unread state.                                                                                                                                       | One recipient-scoped notification service, unread count and shared client state. Keep each bell’s existing layout.                                                                                                                                                                      |
| `/admin/categories`, `/admin/works` and their editors     | Persisted category, work, chapter, media and publication workflows.                                                                                                                  | Verify the refreshed controls against the existing APIs, including illustrated and text publication. Reuse the current media pipeline.                                                                                                                                                  |
| `/admin/comments`, `/admin/reports`                       | Persisted queues, likes/reports, decisions, history and command receipts. T103–T109 are checked. T110 remains open.                                                                  | Close the same-work remount case. A committed report can still display an unconfirmed result. The recorded integrated browser run stopped after 39 scenarios. [Task and reproduction](specs/009-community-moderation/tasks.md) · [Evidence](specs/009-community-moderation/evidence.md) |
| `/admin/gifts`, `/admin/gifts/grants`, user-detail grants | The dialog already has a media candidate picker. Its save payload uses colors and tone, and the admin provider holds gift designs and grants in React state.                         | Persist the **accepted asset ID** with the design. Add authoritative status, eligibility, individual/bulk grants, revocation, history and recipient counts.                                                                                                                             |
| `/admin/users` and user detail                            | Sample rows, in-memory suspension, notes and gift actions. Protected APIs already check actual account status.                                                                       | Persist management commands, read real account data and reuse the gift domain.                                                                                                                                                                                                          |
| `/admin/contact` and message detail                       | Local inbox fixtures, status and note changes. Public contact/issue forms currently show local previews.                                                                             | Connect both submission producers to one inbox, with stored notes, real statuses and an accurate unread count.                                                                                                                                                                          |
| `/admin` and `/admin/dashboard`                           | Existing guarded entry and dashboard. Admin context supplies a sample actor, metrics and activities. The moderation queue has its own backend.                                       | Use the authenticated actor, database counts and bounded activity. The actual report queue and its dashboard counter must agree.                                                                                                                                                        |
| `/admin/ads`                                              | Local preview settings. Public delivery disabled.                                                                                                                                    | Phase 8 owns this entire workflow.                                                                                                                                                                                                                                                      |

[Workspace dashboard](apps/web/src/features/workspace/components/DashboardOverview/DashboardOverview.tsx) · [Account settings](apps/web/src/features/account/components/SettingsScreen/SettingsScreen.tsx) · [Appearance choices](apps/web/src/features/account/components/AppearanceSettings/AppearanceSettings.tsx) · [Admin provider](apps/web/src/features/admin/context/admin-context.tsx) · [Gift dialog](apps/web/src/features/admin/components/AdminGifts/AdminGiftDialog.tsx)

### What to try on the development site now

Use a test account for edits. On November 27, the public manga list rendered, admin sign-in succeeded and the browser rendered the gift catalog and account settings in that session. The configured ordinary-reader login returned HTTP 401. Its authenticated library and reading journeys still need a fresh browser pass with a working reader account. The live catalog returned zero published titles. The reader flows below need a published Work with a published Chapter and an active verified reader. An empty local catalog can still exercise the public empty state.

| Starting point                                          | Action                                                                                                                                                                       | Expected result from the current source                                                                                                                                    |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reader, `/settings`                                     | Change your test display name, reload, then try the avatar upload and appearance selectors.                                                                                  | The account retains the name. An accepted image gives an upload preview. The site-wide avatar still uses the fallback and the appearance picker still uses local examples. |
| Admin, `/admin/categories` and `/admin/works`           | In disposable development data, create a category, a Work and a Chapter. Meet the editor’s publication requirements and publish. Open the public catalog in another session. | Reload the admin editors to see saved records. Eligible published material appears on the public listing and links to its detail page.                                     |
| Reader, published Work and its reader                   | Bookmark and rate the Work. Open a Chapter, record progress and return through the library or dashboard.                                                                     | The bookmark and rating survive reload. Eligible resume points to the recorded Chapter. Check Work and Chapter discussions independently.                                  |
| Admin, `/admin/gifts`, `/admin/users`, `/admin/contact` | Inspect sample designs, grant actions, accounts and inbox messages, then reload.                                                                                             | The current screens demonstrate the interaction. Their sample records and local actions do not establish a real grant, suspension or submitted support message.            |

### Development database finding

At inspection on November 27, the checkout had **14** versioned SQL migrations. A read-only query of the configured local database found **15** applied. The extra migration is `20261127000000_gifts_appearance_media` (checksum begins `629caf881cf6`). Its `gift_designs`, `gift_grants` and `user_appearance_selections` tables each contained zero rows at inspection. The Prisma schema at that revision had none of those models. The running API’s OpenAPI document advertised no gift, appearance or notification family. The public catalog API returned zero titles, and the old sample work URL returned 404 on its discussion read. Recheck the current dataset before reusing the earlier sample URLs. The directory with this migration name was empty when inspected. The full applied checksum was `629caf881cf69e84f4ac60e832dfff87ded9d904a69ef6b66c94064736b0d2ee`. No SQL file for it was tracked.

<details>
<summary>Development ledger evidence for P1-001</summary>

On November 27 at revision `3bce291`, a read-only database transaction compared the full SHA-256 of every tracked migration SQL file with the successfully applied ledger entries. Every row below matched. The unmatched fifteenth entry and its full checksum are identified above. All three gift tables contained zero rows.

| Matched migration                                 | SHA-256 on disk and in the ledger                                  |
| ------------------------------------------------- | ------------------------------------------------------------------ |
| `20260818000000_init_authentication`              | `7d7d6eacbf0fd2397cd7f1d614c2eea6df161ee07431e46ef92d64cce5f5fc59` |
| `20260922010000_content_domain_foundation`        | `e0696957c5999d0efe3e8820ac30d8da712df621d58564c1cca587604bd0bd2c` |
| `20260923000000_remove_obsolete_phone`            | `7ba182dd2c070246b0659ae4003ea6d384f9ecc6c5d8ed4b333353edabe8023c` |
| `20260923010000_persistent_vps_media`             | `bce9d8d5106d0dc6e32027d5fa01b0e2f9ac03216576cce92c369030235a0e84` |
| `20260925010000_p03_editorial_foundation`         | `4e8560e3263d4399bcb96f7a5fa9a60fd11def934d93efa867c93cbf1ba363d6` |
| `20260925020000_p03_published_readiness`          | `e427b586a3dccb58304a61d8e5469e7be0b9cbfce17455372d4f1cb4d0765056` |
| `20260926010000_p03_work_category_limit`          | `1f7b9a41abc7e79f96b3979aa0c1f95cf80dd99b17c77c75e1aa383bc03eccd4` |
| `20260926020000_p03_enabled_category_assignments` | `017c8e9a6d0524d45ac28385be4a2fec0e035ab18b17ee4ec369c217aee6c76b` |
| `20260926030000_p04_chapter_expand`               | `62af305a6392bbcf0d95e6bb60939c2a9b0036c14e441e49ce085b19859c46e7` |
| `20260926040000_p04_chapter_enforce`              | `8e82a41326d83f4743ec80f40fb987ccf902424388f29b4290029a935983a1bb` |
| `20261102000000_personal_library`                 | `aa62378e8b7f96d9a17edb994706429e5c9738e1092ac08110c9d9e53dacd395` |
| `20261104000000_protected_readers_progress`       | `ce780c8b1ec8e06a6dd8369afd3ed48b6ae71b0edeb01e84b5aa5c7ec9870b0a` |
| `20261115000000_reader_locator_checks`            | `a87feb193ad5fb17226870e7a334943f62e8c8a6af57aae43d80ba99b24b7b7f` |
| `20261125000000_community_moderation`             | `8d94005f27c6b4e3174a21439ee8bf422c0eecbee7623d3ba26efeecf2cbcc0b` |

</details>

**Reconciliation baseline.** Recover the exact applied SQL from its original source if available. Compare its complete checksum, columns, foreign keys, uniqueness rules, indexes and Prisma mappings with the live history. Rehearse both a fresh install and an upgrade from the 14-migration baseline on disposable PostgreSQL. Assess an already-upgraded copy as a third case. Preserve all existing accounts, progress, media and grants. If the original SQL cannot be recovered, record the discrepancy and prepare a reviewed forward reconciliation before touching that database. An empty gift table alone does not establish migration compatibility.

**Starter recipient.** A read-only lookup in the configured development database confirmed that `mohamedabdelkreem770@gmail.com` is the existing active, email-verified ADMIN described by the owner. The provisioning task must resolve that exact email again at execution time. The read-only lookup created no grant. The general seed administrator setting is not the recipient selector.

## Shared image pipeline and starter artwork

| Concern                                                                      | Existing owner to reuse                                                                                                                                                                                  | Binding owner                                                                                                                                                                                |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Choose file, show progress, cancel or retry                                  | [FileUploadControl](apps/web/src/components/ui/FileUpload/FileUpload.tsx), [media hooks](apps/web/src/features/media/hooks/media.hooks.ts) and [media API](apps/web/src/features/media/api/media.api.ts) | Account, work editor, chapter editor or gift dialog handles its own confirmed selection.                                                                                                     |
| Authorize upload, validate decoded content, persist bytes and track attempts | [Media service](apps/api/src/modules/media/media.service.ts), [validation](apps/api/src/infrastructure/media/image-validation.ts) and [class contract](packages/contracts/src/media/media.schema.ts)     | Users upload their own avatars. Admins upload cover, background, chapter page, frame and decoration.                                                                                         |
| Use or replace accepted media                                                | Existing domain transactions, reference checks and [backup/restore procedure](docs/operations/media-backup-restore.md)                                                                                   | Account avatar, gift design, Work cover/background and ordered Chapter page each validate the intended relationship. A successful upload by itself proves only that the bytes were accepted. |

Keep one low-level uploader with class-specific policy. Share image decode, storage, recovery and HTTP behavior. Keep grant authorization, work publication rules and avatar ownership in their own services. Use the current shared picker in the gift dialog and connect its accepted ID to the save transaction. This gives future admin uploads exactly the same storage behavior as the starter designs.

**Asset handoff.** The four pairs are original static PNG overlays with alpha, intended for import through the existing media classes. The avatar preview uses a circular 6.5 rem box and smaller thumbnails. The comment preview has variable width and height. Preserve each master’s aspect ratio and test edge treatment on the actual component. The design files below are source artwork. Account ownership and runtime delivery come from PostgreSQL and media storage.

| Collection                                         | Avatar frame                                                         | Comment decoration                                                       |
| -------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Solar Drake · flame dragon, copper and ember       | [Circular PNG](docs/design/appearance-assets/avatar-solar-drake.png) | [Card-border PNG](docs/design/appearance-assets/comment-solar-drake.png) |
| Raijin · electric-blue samurai armor and lightning | [Circular PNG](docs/design/appearance-assets/avatar-raijin.png)      | [Card-border PNG](docs/design/appearance-assets/comment-raijin.png)      |
| Sakura · pink cherry blossoms on braided branches  | [Circular PNG](docs/design/appearance-assets/avatar-sakura.png)      | [Card-border PNG](docs/design/appearance-assets/comment-sakura.png)      |
| Violet Oni · horned mask and braided cord          | [Circular PNG](docs/design/appearance-assets/avatar-oni.png)         | [Card-border PNG](docs/design/appearance-assets/comment-oni.png)         |

[Preview all four pairs](docs/design/appearance-preview.webp). All eight masters passed the API’s actual class-specific PNG validator on November 27, including size, dimensions, decoding and transparency. Phase 2 verifies owned selection and its appearance in actual comments. Phase 1 owns import, authorized rendition delivery and the named starter grants.

<a id="phase-1"></a>

## Phase 1 — Admin dashboard and shared gift operations

Admin can upload art, publish a design, grant it once, see its history and operate every existing non-advertising admin section against persisted records. The phase delivers the grant/notification producers and image display infrastructure needed by the user dashboard.

**Entry** · Current checkout and the development database finding above.  
**Existing owners** · [Prisma schema](packages/database/prisma/schema.prisma) · [migrations](packages/database/prisma/migrations) · [media service](apps/api/src/modules/media/media.service.ts) · [media rules](apps/api/src/modules/media/media.rules.ts) · [image processor](apps/api/src/infrastructure/media/image-processor.ts) · [admin screens](apps/web/src/features/admin/components) · [admin context](apps/web/src/features/admin/context/admin-context.tsx) · [support forms](apps/web/src/features/support/components) · [T110](specs/009-community-moderation/tasks.md) · [moderation evidence](specs/009-community-moderation/evidence.md)

| Tasks   | Start in these owners                                                                                                                                                                                                                                                                                            |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 001–006 | [schema](packages/database/prisma/schema.prisma), [SQL history](packages/database/prisma/migrations) and the database package’s migration tests.                                                                                                                                                                 |
| 007–010 | [shared contracts](packages/contracts/src) and [media integrity/removal](apps/api/src/modules/media/media.service.ts). Put new gift operations in a gifts domain under apps/api/src/modules.                                                                                                                     |
| 011–013 | [image validation](apps/api/src/infrastructure/media/image-validation.ts), [processor](apps/api/src/infrastructure/media/image-processor.ts), [private storage](apps/api/src/infrastructure/media/media-storage.ts) and the artwork table above.                                                                 |
| 014–027 | The proposed gifts service, [router](apps/api/src/router.ts), [OpenAPI](apps/api/src/infrastructure/openapi), admin gift/grant inputs in [admin types](apps/web/src/features/admin/types/admin.types.ts). Notification storage and transactional insertion are shared with phase 2.                              |
| 028–033 | [users](apps/api/src/modules/users), [authentication](apps/api/src/modules/auth) and [admin user action inputs](apps/web/src/features/admin/hooks/use-admin-user-actions.ts).                                                                                                                                    |
| 034–038 | [existing public forms](apps/web/src/features/support/components) and [inbox actions](apps/web/src/features/admin/hooks/use-admin-contact-actions.ts). Place new backend operations in the support module beside other API domains.                                                                              |
| 039–044 | [chapter opens](apps/api/src/modules/reader/chapter-opens.service.ts), [content reads](apps/api/src/modules/content/public-content.service.ts), [moderation](apps/api/src/modules/community/moderation.service.ts) and [dashboard metrics](apps/web/src/features/admin/model/admin-metrics.ts).                  |
| 045–055 | [admin context](apps/web/src/features/admin/context/admin-context.tsx), [existing admin screens](apps/web/src/features/admin/components), [grant actions](apps/web/src/features/admin/hooks/use-admin-gift-actions.ts) and [gift dialog](apps/web/src/features/admin/components/AdminGifts/AdminGiftDialog.tsx). |
| 056–062 | [support forms](apps/web/src/features/support/components), [admin screens](apps/web/src/features/admin/components), [CommunityDiscussion](apps/web/src/features/community/components/CommunityDiscussion.tsx) and the original [T110 sequence](specs/009-community-moderation/evidence.md).                      |

### Backend · reconcile storage and define gift records

- [x] `P1-001` **Locate the drift on this checkout.** Read the versioned migrations and the configured database ledger in a read-only transaction. Record migration names and full checksums, the checkout revision and which database was examined using a non-sensitive environment label.
      **Depends on** phase entry. **Verify** Produce the exact matched and unmatched rows. The November 27 baseline was 14 tracked and 15 applied. **Evidence** A repeatable read-only transaction at `1e0c228f718dc1f79aea68f8e51920c0d6e74b8d` reproduced the original `3bce291` result against configured development PostgreSQL 18.4. All 14 tracked files matched by full SHA-256. The 15th applied row and the complete checksum comparison are in [the database finding](#development-database-finding).

- [x] `P1-002` **Recover the actual gift SQL.** Search repository history, other local branches and accessible project backups for the exact migration SQL missing from Git. Compare its byte checksum with the ledger. If absent, inventory the live gift tables, constraints, indexes and columns as evidence for a forward reconciliation.
      **Depends on** `P1-001`. **Verify** A checksum match or an explicit unrecovered result is recorded. Never substitute reconstructed SQL under an already-applied name. **Evidence** Original SQL unrecovered. Checked 3,880 local Git blobs by SHA-256, including objects outside refs, plus branches, reflogs, stashes, the alternate Fury worktree, local project artifacts and backups, and editor history. Time Machine reported no machine backup directory. A read-only schema-only PostgreSQL 18.4 extract captured all columns, constraints and indexes of the three empty legacy tables. The [disposable catalog fixture](packages/database/tests/integration/fixtures/legacy-gift-catalog.sql) records that schema and both catalog enum definitions.

- [x] `P1-003` **Rehearse the migration paths.** Use disposable PostgreSQL for a fresh install, the last tracked baseline with representative user/media records and an already-upgraded copy. For an exact recovery restore the original file. For unrecovered SQL prepare and rehearse a forward-only compatibility procedure with the documented Prisma history treatment.
      **Depends on** `P1-002`. **Verify** All three paths converge without changing previously applied checksums or losing rows. If that cannot be demonstrated, leave this task open and identify the missing evidence. **Evidence** Disposable PostgreSQL 18.4 converged on all three paths. The fresh path installed 16 tracked migrations. The populated baseline advanced from 14 to 16 and preserved users, media, Works, Chapters and reading progress. The legacy path advanced from 15 to 17 and also preserved representative designs, active and revoked grants, and legacy selections. A separate disposable restore of the full development schema and ledger matched the fresh schema after equivalent dump/restore normalization. All prior ledger entries were preserved and a second deploy was a no-op.

  - [x] `P1-003.T1` **Write automated tests.** Create `packages/database/tests/integration/gift-upgrade.integration.test.ts`. Rehearse the tracked baseline, a fresh DB and an already-upgraded disposable copy. Compare migration history and unrelated data before/after, including a second deploy.

  <details>
  <summary>Forward-only gift storage reconciliation</summary>

  The [compatibility migration](packages/database/prisma/migrations/20261127010000_reconcile_legacy_gift_storage/migration.sql) creates the inventoried storage shape on a clean or last-tracked database. It reuses the three tables when the successful legacy ledger entry has the exact documented checksum. The [additive migration](packages/database/prisma/migrations/20261127020000_gift_records_notifications/migration.sql) then applies the same design, grant and notification changes to each path. The legacy appearance table remains compatibility storage pending `P2-005`.

  1. For an authorized deployment, first verify the target in a read-only transaction. Compare the tracked ledger names and full checksums. If the legacy row exists, compare its checksum and a schema-only dump of the three tables with the [catalog fixture](packages/database/tests/integration/fixtures/legacy-gift-catalog.sql), including both enum definitions. An unexpected migration, checksum or schema requires investigation before deploy.
  2. Take and verify a restorable backup before any write. Rehearse the forward deploy and row checks against a disposable restore. On an approved target run `pnpm db:migrate:deploy` with the reviewed database configuration. The two migrations run in PostgreSQL transactions. After an interruption inspect the ledger and transaction outcome before retrying.
  3. Compare counts and representative rows, constraints and indexes, and the prior ledger entries. Run a second deploy and expect no pending migrations. Keep the legacy entry and its original checksum as historical evidence. Prisma 7.9.1 `migrate status` reported the database as up to date on all three paths, including the path with the extra historical row. Check the ledger directly for that difference. Generate later migrations from a clean-history development database. See [Prisma 7 migration deployment behavior](https://www.prisma.io/docs/orm/v7/prisma-migrate/workflows/development-and-production).

  </details>

- [x] `P1-004` **Map gift design records.** In the Prisma schema and forward migrations reuse compatible gift tables. Store type, display name, accepted asset relation, lifecycle state and edit version. A stable unique starter key may identify each of the eight supplied designs.
      **Depends on** `P1-003`. **Verify** A migrated database accepts one design per starter key. A duplicate key and a missing asset reference fail. **Evidence** PostgreSQL accepted frame and decoration rows, rejected the duplicate key and missing media foreign key, and rolled back the earlier insert in the failed design transaction.

  - [x] `P1-004.T1` **Write automated tests.** Create `packages/database/tests/integration/gift-domain.integration.test.ts`. Insert both kinds with valid media. Check unique starter keys, missing media foreign keys and rollback on a rejected row.

- [x] `P1-005` **Map historical grants.** Store recipient, design, granting actor, reason, grant time and revocation facts. Enforce one active grant per recipient/design in the database while preserving past revoked records.
      **Depends on** `P1-004`. **Verify** Two competing inserts leave one active grant. Revoke then issue a deliberate new grant and verify both periods survive. **Evidence** Two independent PostgreSQL connections raced on the same recipient and design. One active grant committed. Revocation and deliberate regrant preserved both periods with distinct IDs.

  - [x] `P1-005.T1` **Write automated tests.** Extend `packages/database/tests/integration/gift-domain.integration.test.ts` from `P1-004.T1`. Issue the same grant concurrently from independent connections. Assert one active row, stable history and a second distinct period only after an intentional revoke/regrant.

- [x] `P1-006` **Store recipient notifications.** Add a recipient-scoped record with source type and event identity, safe display payload, created/read times and a unique recipient/event constraint. Include an index for bounded recent/unread reads. Phase 2 will add reader routes.
      **Depends on** `P1-005`. **Verify** Duplicate delivery of one event to one user produces one row. Another recipient can receive that event independently. **Evidence** PostgreSQL rejected only duplicate recipient/source/event combinations and preserved independent deliveries. Verified bounded recent and unread ordering, the supporting indexes and read timestamps.

  - [x] `P1-006.T1` **Write automated tests.** Create `packages/database/tests/integration/notification-domain.integration.test.ts`. Insert two source events for one recipient and the same event for two recipients. Only a duplicate of the same recipient/type/event collides. Check unread/read timestamps.

- [x] `P1-007` **Specify gift design contracts.** In shared contracts define list, detail, create, edit and lifecycle inputs. Accept an accepted media ID, explicit gift type and bounded display fields. Use the existing pagination, version and error envelope conventions.
      **Depends on** `P1-004`. **Verify** Strict parsing rejects colors as an asset substitute, unknown lifecycle values and privileged input fields. **Evidence** Shared contract tests passed for both artwork classes, readback and the existing error envelope, and rejected unsupported lifecycle values, unbounded pagination, invalid versions and privileged input.

  - [x] `P1-007.A1` **Capture gift design metadata.** Use the current gift editor’s name, bounded description, type and accepted artwork. Preserve its classification where the existing UI supplies one. Grants have no automatic expiry. **Verify** After edit and reload the same design still resolves for its existing recipients. Uploaded media passes the class-specific validator. **Evidence** The admin editor supplies name, description, kind and decoration tone. The backend test used the real upload validator, persisted new decoration metadata and artwork, then reloaded the unchanged design identity for an active grant from 2001 through a new database client.
  - [x] `P1-007.T1` **Write automated tests.** Create `packages/contracts/src/gifts/gift-design.schema.test.ts`. Parse both image-backed kinds and a valid update. Reject a color-only design, wrong enum, extra properties, invalid version and unbounded page.

- [x] `P1-008` **Specify administrative grant contracts.** Define individual grant, bulk preview/confirm, revoke and paged history. Derive the actor on the server. Include the existing dialog’s note and notification copy where supported, and bound all free text.
      **Depends on** `P1-005`, `P1-006`. **Verify** Parse individual and bulk examples. Reject supplied actor identity, unbounded paging and a mismatched confirmation target. **Evidence** Shared tests passed for individual grants, revocation, bulk preview/confirmation and paged history. The strict parsers rejected caller-supplied actors, oversized inputs and differing preview and confirmation gift IDs.

  - [x] `P1-008.T1` **Write automated tests.** Create `packages/contracts/src/gifts/gift-grant.schema.test.ts`. Parse individual, revoke, bulk preview/confirm and paged history shapes. Reject caller-supplied grant actor and confirmation for another target.

- [x] `P1-009` **Check accepted media for a gift.** Extend the gift service with an internal accepted-asset lookup using the existing media rules. An active admin may bind an available admin asset of exactly avatar_frame or comment_decoration as required by the design kind. Check again in the write transaction.
      **Depends on** `P1-004`. **Verify** A swapped class, removed asset or user-avatar candidate yields a stable safe failure and no design change. **Evidence** Real service and PostgreSQL tests bound both accepted classes, rejected swapped, removed and user-owned assets with `NOT_FOUND`, and rejected unauthorized actors. Rejected writes left associations and readable accepted bytes intact.

  - [x] `P1-009.T1` **Write automated tests.** Create `apps/api/src/modules/gifts/gift-media.integration.test.ts`. Use the real upload and binding entry points with both classes, a swapped class and a removed/user-owned candidate. Assert rejected writes create no design association.
  - [x] `P1-009.T2` **Write automated tests.** Create `packages/contracts/src/gifts/gift-kind.test.ts`. Test the shared kind-to-media-class rule used by schema/service callers. Frame maps to avatar_frame and decoration maps to comment_decoration. A swap or unsupported input fails at the contract boundary.

- [x] `P1-010` **Protect bound media during cleanup.** Follow MediaService.removeAdminAsset and reconciliation. Include active and retained historical design references in the relevant integrity checks. Preserve existing Work/Chapter reference behavior.
      **Depends on** `P1-004`, `P1-009`. **Verify** A referenced design asset survives deletion/reconciliation. A disposable unreferenced candidate still follows the current cleanup policy. **Evidence** Real removal returned `MEDIA_IN_USE` for active and archived designs, including after waiting on a concurrent binding. Reconciliation preserved or restored verified bytes and completed removal for the unreferenced asset. Existing Work and Chapter media regressions passed.

  - [x] `P1-010.T1` **Write automated tests.** Create `apps/api/src/modules/media/gift-reference-cleanup.integration.test.ts`. Bind a design, attempt removal and run reconciliation. Its bytes remain readable. Check the existing cleanup path with an eligible unreferenced candidate.

### Backend · display images, grant commands and starter inventory

- [x] `P1-011` **Measure the artwork at actual display sizes.** Use the eight master PNGs, existing avatar/thumbnail CSS and comment widths at desktop/mobile. Record encoded bytes, dimensions, transparent center and intended CSS size × device pixel ratio. Compare original transfer with a resized alpha-preserving sample.
      **Depends on** `P1-009`. **Verify** Record a repeatable baseline for a picker thumbnail, a worn frame and a comment border using the same assets and viewport. **Evidence** Headless Chrome measured the existing layout styles at both viewports and both DPRs. The recorded source and rendition bytes cover all eight masters.

  <details>
  <summary>Desktop and mobile rendition measurements</summary>

  **Layout.** Headless Chrome measured the current workspace, settings and appearance CSS in an RTL fixture using the rendered class structure, 16 px root units and border-box sizing. Use 1440 × 900 and 390 × 844 viewports at browser-reported DPR 1 and 2. Read the `getBoundingClientRect()` dimensions of `.thumbnail`, `.avatarPreview` and `.commentPreview` from [AppearanceSettings CSS](apps/web/src/features/account/components/AppearanceSettings/AppearanceSettings.module.css). The 390 px viewport can be reproduced in a same-scale iframe when headless Chrome clamps its outer window. The fixture measures the current placeholders. The PNG overlays remain source artwork for the backend and the later frontend connection.

  | Surface                | Desktop CSS px     | Mobile CSS px      | Encoded widths at 1× and 2×              |
  | ---------------------- | ------------------ | ------------------ | ---------------------------------------- |
  | Settings frame picker  | 44.80 × 44.80      | 44 × 44            | 48 and 96 at both sizes                  |
  | Worn frame preview     | 104 × 104          | 104 × 104          | 104 and 208 at both sizes                |
  | Comment border preview | 768 × 165.02       | 316 × 165.02       | Desktop 768 and 1536. Mobile 320 and 640 |
  | Admin frame card       | 72 × 72 by CSS     | 72 × 72 by CSS     | 72 and 144                               |
  | Admin decoration card  | 85% up to 260 wide | 85% up to 260 wide | 260 and 520 at the cap                   |

  The sample comment height varies with text and DPR rounding. The [admin card CSS](apps/web/src/features/admin/components/AdminGifts/AdminGifts.module.css) supplies the last two slots. Encode with the same decoder and `ImageProcessor.resizeAppearance` verified in [appearance-rendition.test.ts](apps/api/src/infrastructure/media/appearance-rendition.test.ts). Run `pnpm --filter @fury/api test src/infrastructure/media/appearance-rendition.test.ts src/infrastructure/media/rendition-size.test.ts` to reproduce the dimensions, visible edges, transparency and size assertions. Each rendition uses the smaller lossless PNG or WebP encoding. The accepted-upload column is the untouched canonical master after the existing upload pipeline. All transfer measurements below are encoded payload bytes.

  | Asset                   | Dimensions  | Source PNG | Accepted upload | Picker/admin 1× / 2× | Worn/mobile 1× / 2× | Desktop comment 1× / 2× |
  | ----------------------- | ----------- | ---------: | --------------: | -------------------: | ------------------: | ----------------------: |
  | avatar-solar-drake.png  | 1254 × 1254 |  1,198,506 |       1,390,835 |       3,208 / 10,110 |     11,528 / 37,818 |                         |
  | avatar-raijin.png       | 1254 × 1254 |  1,144,199 |       1,295,404 |       3,326 / 10,258 |     11,736 / 38,638 |                         |
  | avatar-sakura.png       | 1254 × 1254 |  1,157,283 |       1,214,676 |        3,148 / 9,462 |     10,810 / 34,798 |                         |
  | avatar-oni.png          | 1254 × 1254 |  1,200,626 |       1,293,751 |       3,422 / 10,274 |     11,778 / 36,758 |                         |
  | comment-solar-drake.png | 1672 × 941  |    719,049 |         862,744 |      22,486 / 68,230 |     32,222 / 98,380 |       133,730 / 472,576 |
  | comment-raijin.png      | 1672 × 941  |  1,117,854 |       1,243,128 |      31,224 / 99,988 |    45,300 / 147,598 |       201,490 / 715,680 |
  | comment-sakura.png      | 1672 × 941  |  1,096,744 |       1,148,913 |      28,454 / 99,206 |    43,760 / 146,090 |       199,358 / 705,978 |
  | comment-oni.png         | 1774 × 887  |    801,308 |         929,967 |      22,334 / 65,476 |     32,630 / 94,308 |       129,382 / 459,964 |

  The avatar rows in the picker column use the 48/96 settings widths. Prepared 72/144 admin frame thumbnails measured Solar Drake 6,254/20,302 bytes, Raijin 6,454/20,636, Sakura 5,980/19,030 and Violet Oni 6,546/20,268. The decoded center pixel was fully transparent for all eight overlays, with visible artwork on both outside edges.

  </details>

- [x] `P1-012` **Generate bounded static display renditions.** In the existing media infrastructure use the installed image processor for the avatar, avatar_frame and comment_decoration classes. For each of thumbnail and display, record fixed output widths from the measured boxes at 1× and 2× DPR. Use the next sufficient approved width and cap at source width. Resize without enlargement, preserve aspect and alpha, and choose the smaller verified suitable encoding. Keep the accepted master intact.
      **Depends on** `P1-011`. **Verify** Validate the eight overlays and a representative avatar. Small thumbnails transfer fewer bytes than their masters and the center and edge artwork remain usable. **Evidence** The actual decoder and resizer verified all eight overlays and an accepted avatar. Every thumbnail was smaller, retained transparent centers and visible edges where applicable, and kept the measured aspect ratio.

  - [x] `P1-012.T1` **Write automated tests.** Create `apps/api/src/infrastructure/media/appearance-rendition.test.ts`. Run the actual decoder/resizer on all eight masters and a user avatar. Assert bounded dimensions, no enlargement, alpha at the center and visible edges, and smaller transferred thumbnail bytes.
  - [x] `P1-012.T2` **Write automated tests.** Create `apps/api/src/infrastructure/media/rendition-size.test.ts`. Test the rendition-width selection function using small picker, circular full size and wide comment box at 1x/2x DPR. Cover an exact fit, next suitable width and source smaller than every preset.

- [x] `P1-013` **Read a rendition through its authorized owner.** Key derived bytes by accepted source digest, fixed size/purpose and transform revision. Prepare picker thumbnails when a design is accepted and reuse them across authorized reads. For older assets or a missing size, allow one bounded generation per key on demand. Publish complete files atomically and rebuild missing derivatives from the accepted master. Handle concurrent requests, interrupted writes and source replacement. Authorize each read before returning bytes.
      **Depends on** `P1-009`, `P1-012`. **Verify** Two simultaneous reads produce one valid derived result. After source replacement the old version cannot masquerade as current. Private storage paths never appear in responses. **Evidence** Independent database connections raced a missing display key. One complete file replaced the partial stage, deleting it allowed a rebuild, and missing master bytes returned the safe unavailable error. Replacement gave a new version and suspension denied a cached read.

  - [x] `P1-013.T1` **Write automated tests.** Create `apps/api/src/modules/media/display-rendition.integration.test.ts`. Use temporary private storage and concurrent requests for one derived key. Assert a complete readable result after retry, source-version separation and a new permission check on subsequent reads.

- [x] `P1-014` **Create a gift design.** Implement create with admin authorization and a transaction that attaches the accepted matching media ID. Bind creation to a stable command identity so a lost HTTP acknowledgement can be read back or safely retried. Return the stored design and version through the shared schema.
      **Depends on** `P1-007`, `P1-009`, `P1-010`. **Verify** Create once from a real upload, restart/read back and compare the asset ID. A rejected asset leaves no design row. **Evidence** An accepted upload produced one stored design at version 0. Retrying the command recovered its ID, changing the same command gave a conflict, and a mismatched asset added no row.

  - [x] `P1-014.T1` **Write automated tests.** Create `apps/api/src/modules/gifts/gift-design.service.integration.test.ts`. Create a design through its service with an accepted asset. Retry the same command after a simulated lost acknowledgment. Read back one versioned design from a fresh connection.

- [x] `P1-015` **Edit a gift design.** Update name or replace its matching asset using the expected version. Invalidate the previous display version and keep grants attached to the same design identity.
      **Depends on** `P1-014`. **Verify** Two edits from the same version yield one committed result. A failed replacement keeps the old design visible. **Evidence** Two independent edit connections yielded one update and one version conflict. The original grant and its historical notification survived. A wrong-class replacement left the winning image readable.

  - [x] `P1-015.T1` **Write automated tests.** Extend `apps/api/src/modules/gifts/gift-design.service.integration.test.ts` from `P1-014.T1`. Race two edits from one version. Assert one accepted change, stale feedback for the other and unchanged grants. Failed asset replacement keeps the prior image.

- [x] `P1-016` **Implement gift lifecycle transitions.** Implement disable, reactivate and archive against the stored state/version. Preserve grants and history. Share a single eligibility predicate with grant issuance and later reader selection.
      **Depends on** `P1-014`. **Verify** Disable makes new grants unavailable, reactivation follows the permitted transition and archive keeps historical reads intact. **Evidence** Disable blocked issuance, reactivation restored issuance, and archive remained terminal. Historical grants and recipient counts remained readable.

  - [x] `P1-016.T1` **Write automated tests.** Create `apps/api/src/modules/gifts/gift-lifecycle.integration.test.ts`. Disable, reactivate and archive. Assert allowed transitions, history preservation, denied grants and the expected recipient counts.

- [x] `P1-017` **List designs with real counts.** Page/filter in the database, sort deterministically and project type, state, display thumbnail and active-recipient count. Admin previews use authorized rendition references.
      **Depends on** `P1-005`, `P1-007`, `P1-013`, `P1-014`. **Verify** With one active and one revoked grant, the list shows one recipient. A second page has no duplicate design. **Evidence** Filtered database pages returned distinct design IDs. The frame with one active and one revoked grant had a recipient count of one and a versioned private thumbnail reference.

- [x] `P1-018` **Write a notification inside the caller’s transaction.** Provide a proposed internal writeNotificationOnce(tx, recipient, source, display) operation. Build a safe internal destination from known event types. For gifts retain enough historical display information to show what was received after revocation.
      **Depends on** `P1-006`, `P1-008`. **Verify** Calling it twice for the same grant creates one notice. Rolling back the transaction leaves zero notices. **Evidence** PostgreSQL kept the first grant notice on duplicate insert. A rolled-back grant left neither a grant nor a notice. Chapter events used the typed internal destination without gift snapshot data.

  - [x] `P1-018.T1` **Write automated tests.** Create `apps/api/src/modules/notifications/notification-writer.integration.test.ts`. Call the shared event writer twice, then roll back another caller transaction. Assert one notice for the committed grant and zero orphan notices.
  - [x] `P1-018.T2` **Write automated tests.** Create `apps/api/src/modules/notifications/notification-destination.test.ts`. Test the pure source-to-destination mapping with synthetic grant and publication events. Assert only the correct local settings/Chapter destination and safe unavailable handling.

- [x] `P1-019` **Issue one individual grant.** Implement proposed grantDesign(tx, actor, recipient, design, reason). Recheck actor, recipient and current design. Create or identify the active grant, persist audit and notify on first creation in the same transaction. Keep the owner starter exception narrowly scoped to its provisioning operation.
      **Depends on** `P1-005`, `P1-008`, `P1-016`, `P1-018`. **Verify** Concurrent duplicate requests yield one active grant and one notification. An ineligible target leaves neither. **Evidence** Competing PostgreSQL connections produced the same grant ID, one notice and the authenticated actor ID. Suspended and administrator targets produced zero general grants.

  - [x] `P1-019.T1` **Write automated tests.** Create `apps/api/src/modules/gifts/gift-grant.service.integration.test.ts`. Issue a single grant twice in parallel. Assert exactly one active grant and one notice, correct actor/recipient, and zero writes for an ineligible target.

- [x] `P1-020` **Revoke one grant.** Use grant identity and current state. Record actor, time and reason where supported, then return confirmed status. Keep the historical event and prior notification. The later effective-selection read uses this status.
      **Depends on** `P1-005`, `P1-008`, `P1-019`. **Verify** Retry the same revocation. One grant period closes, its history remains and no second notification is created. **Evidence** Repeated revocation preserved the first actor, timestamp and reason, and the first notice. A deliberate regrant created a different period and a new notice.

  - [x] `P1-020.T1` **Write automated tests.** Extend `apps/api/src/modules/gifts/gift-grant.service.integration.test.ts` from `P1-019.T1`. Revoke twice then deliberately grant again. Assert one closure, retained original notice and distinct new grant identity.

- [x] `P1-021` **Preview bulk recipients.** Compute eligibility from existing active verified non-admin accounts and existing grants. Return bounded preview/counts and a confirmation token bound to this design and actor. A preview has no side effects.
      **Depends on** `P1-019`. **Verify** Include eligible, suspended, admin and already-granted fixtures. Verify counts and zero new grants/notifications. **Evidence** A six-account fixture returned one eligible, one already owned and four excluded. The eligible sample matched the database ID. Preview and another admin’s rejected confirmation left grant, notice and operation counts unchanged.

  - [x] `P1-021.T1` **Write automated tests.** Create `apps/api/src/modules/gifts/bulk-eligibility.integration.test.ts`. Preview a mixture of active, pending, suspended, admin and existing recipients. Assert exact IDs/counts and no writes on preview or cancellation.

- [x] `P1-022` **Confirm the bulk snapshot.** At confirmation, bind an immutable set of eligible recipients and a single durable operation identity. If the displayed set materially changed, return the corrected preview for reconfirmation. Accounts registered after confirmation cannot join.
      **Depends on** `P1-021`. **Verify** Change eligibility between preview and confirmation and register a new user after confirmation. Verify the stored target set and retry identity. **Evidence** Swapping eligible users without changing the count returned a corrected preview. The persisted operation retained its snapshot and identity across retries.

  - [x] `P1-022.T1` **Write automated tests.** Create `apps/api/src/modules/gifts/bulk-confirmation.test.ts`. Test the confirmation comparison rule with equal, reordered, removed and newly eligible IDs. Assert a changed set cannot execute under the old confirmed identity.

- [x] `P1-023` **Execute a bulk grant exactly once per recipient.** Process the confirmed set in bounded batches using the individual issuance rules. Recheck disqualifying suspension or disabled design, preserve recorded outcomes, and resume a partially completed operation without granting twice.
      **Depends on** `P1-019`, `P1-022`. **Verify** Interrupt after a batch. Retry and reconcile counts with actual active grants, skipped recipients and one notification per new grant. **Evidence** After one committed grant, a restarted caller resumed the three-target operation. It ended with two grants, two notices and one skipped recipient. A late registration stayed outside the snapshot. A separate resume skipped remaining targets when the design was disabled.

  - [x] `P1-023.T1` **Write automated tests.** Create `apps/api/src/modules/gifts/bulk-grant.integration.test.ts`. Freeze a confirmed set, interrupt after one batch, register a new reader and resume. Assert no late recipient, duplicate grant or duplicate notice, and per-recipient outcomes.

- [x] `P1-024` **Read grant history.** Implement bounded history by recipient/design with actor, time, status, reason and the existing notification fields. Use stable ordering with an ID tiebreaker. Restrict recipients’ private details to authorized admin output.
      **Depends on** `P1-020`, `P1-023`. **Verify** Grant, revoke and regrant. All events appear once in admin history and recipient counts agree. **Evidence** History returned both grant periods once across pages, ordered by ID when timestamps tied. Only the administrator received private recipient details. The catalog counted one current recipient.

- [x] `P1-025` **Expose administrative gift operations.** Mount design, history, individual grant, revoke and bulk handlers in the existing API composition. Reuse shared validation, admin middleware, CSRF conventions, safe errors and OpenAPI registration.
      **Depends on** `P1-014`, `P1-016`, `P1-017`, `P1-020`, `P1-023`, `P1-024`. **Verify** Exercise the advertised methods through Express for an active admin, ordinary user and guest. Confirm denial leaves storage unchanged. **Evidence** Express exercised the eleven advertised operations with strict shared responses. Guest, reader and invalid CSRF requests were denied. The OpenAPI inventory matched the registered methods.

  - [x] `P1-025.T1` **Write automated tests.** Create `apps/api/src/gifts.integration.test.ts`. Drive actual Express design, grant, revoke and history routes as admin, ordinary reader and guest, with valid/invalid CSRF where applicable. Assert database effects and strict responses.

- [x] `P1-026` **Import the four starter pairs.** Map the eight filenames in the artwork table to eight stable keys. Use existing upload attempts and the same create-design operation as the admin UI. Make import resumable across storage/DB interruption. A rerun must recognize an existing key before creating another candidate.
      **Depends on** `P1-013`, `P1-014`. **Verify** In disposable data, interrupt after three designs and rerun. Exactly four frame designs and four decorations exist with valid media and unique keys. **Evidence** The disposable import stopped at three designs and had a fourth reserved candidate. Rerun kept that candidate ID and returned four frames, four decorations, eight upload attempts and eight readable assets.

- [x] `P1-027` **Provision the named owner account.** Resolve the exact normalized email mohamedabdelkreem770@gmail.com at operation time. Require this existing active verified ADMIN, bind results to its immutable user ID and grant precisely the eight starter keys via the audited grant path. Keep target input outside general authorization logic. Track successful provisioning so reruns respect later intentional revocations.
      **Depends on** `P1-019`, `P1-026`. **Verify** Run twice on a disposable copy with that account plus a second admin and a reader. The target owns four plus four with eight original grant events. The others gain zero. Missing, renamed or ineligible target stops without granting or creating an account. **Evidence** The disposable target received eight audited grants and eight notices. A second admin and a reader received zero. Retry after revocation left seven active grants and eight original periods. Missing, renamed, reassigned and ineligible accounts produced no grants or new accounts.

  - [x] `P1-027.T1` **Write automated tests.** Create `apps/api/src/modules/gifts/starter-provisioning.integration.test.ts`. Run importer/provisioner twice against a disposable database with the exact target, a second admin and an ordinary reader. Assert four plus four only for the target, no duplicates, preserved deliberate revocation and safe failure when the target is absent.

### Backend · users, support, dashboard and admission

- [x] `P1-028` **Read the real admin user list.** Page users with stable ordering, status and gift-ownership filters. Derive registration time and last relevant recorded activity from owning records. Return only fields shown by the current admin list.
      **Depends on** `P1-005`. **Verify** An active reader with one gift and a suspended reader with none produce correct filter results and counts on both pages. **Evidence** Real account rows tied at registration time paged by ID, with two distinct pages and matching totals. Combined status, name, role and current grant filters selected the stored IDs. Registration and latest reader activity use persisted timestamps with an explicit null for no activity.

- [x] `P1-029` **Read user detail.** Load the selected user’s bounded bookmarks, progress, active grants and moderation history from their owning modules. Map absent history explicitly. Keep email visibility limited to the existing admin surface.
      **Depends on** `P1-024`, `P1-028`. **Verify** Open a populated and an empty account. Compare their returned totals with persisted rows and reject non-admin reads. **Evidence** The populated and empty reads matched the recorded bookmarks, Chapter positions, active grant and moderation histories. A reader and a guest received no admin detail.

- [x] `P1-030` **Persist internal user notes.** Add forward storage for the note shape supported by AdminUserDetail, with actor and timestamps. Validate length at the boundary and scope writes/reads to the selected user and an active admin.
      **Depends on** `P1-028`. **Verify** Save from admin A and read from admin B. The public account and discussion responses contain no internal note. **Evidence** Admin A appended a note with a server-derived actor and timestamp. Admin B read back the same note. The account and public Work discussion responses carried no note.

- [x] `P1-031` **Suspend an account.** Replace the local mutation with a confirmed command. Store actor, reason and time atomically with the transition. Preserve bookmarks, comments, media and gifts. Preserve existing restrictions on admin targets.
      **Depends on** `P1-028`. **Verify** A previously live session loses protected access. Check login, refresh and a protected read, then compare pre/post user-owned record counts. **Evidence** Competing sessions produced one suspension and one version conflict. The winning actor and reason persisted with the transition. The issued bearer lost profile and library access, the refresh cookie could no longer rotate and login was refused. User-owned records remained accessible to the admin and unchanged in PostgreSQL.

- [x] `P1-032` **Reactivate an account.** Allow an eligible suspended account to return to its permitted active state. Make repeats safe and retain the audit record. Verification and login requirements still apply.
      **Depends on** `P1-031`. **Verify** Two attempts leave one effective transition. A verified reader regains access to the same personal records after sign-in. **Evidence** Two reactivation requests returned the same version and left one reactivation audit entry. Sign-in regained the same bookmark and user records. The old bearer and refresh cookie remained invalid.

- [x] `P1-033` **Expose user-management operations.** Route exact list, detail, note and status contracts through admin-only handlers. Validate selectors and stale mutations. Ensure status changes and actor facts cannot be forged through user profile writes.
      **Depends on** `P1-028`, `P1-029`, `P1-030`, `P1-031`, `P1-032`. **Verify** Check OpenAPI against actual HTTP and exercise wrong-role, missing-user, invalid input and simultaneous status changes. **Evidence** Verified the four methods against Express and OpenAPI. The actual HTTP stack rejected role, CSRF, forged profile fields, missing or malformed IDs and excessive note length. Competing status commands verified the version conflict and persisted audit.

  - [x] `P1-033.T1` **Write automated tests.** Create `apps/api/src/admin-users.integration.test.ts`. Use two admin actors and a reader. Verify persisted private notes, suspension blocking login/refresh/protected reads, reactivation and no deletion of user records.

- [x] `P1-034` **Define support submissions and inbox storage.** Model contact versus issue, sender fields, optional authenticated association, issue kind/affected URL, message, status, internal note and timestamps. Use shared bounded input and admin output schemas. Apply the existing form’s required/optional distinctions.
      **Depends on** phase entry. **Verify** Migrate a disposable database. Parse valid guest contact and signed-in issue, reject invalid fields and keep private fields out of public replies. **Evidence** The forward migration installed the support shape, unique attempt and archive-state constraints. Shared parsers preserved both form shapes and the optional issue email. Invalid database shapes and private fields on the public acknowledgment were rejected.

- [x] `P1-035` **Persist public support submissions.** Wire validated contact and issue commands with public rate limits and optional server-derived identity. Use a per-submission attempt identity so a retry after a lost response cannot create another inbox row.
      **Depends on** `P1-034`. **Verify** Submit as guest and signed-in reader, retry the same attempt, then trigger invalid input and rate limiting. Verify stored count and private association. **Evidence** The guest contact committed before its socket reply was dropped. Retrying recovered acknowledgment with one persisted contact. Two concurrent submissions of the same signed-in issue created one record with the session association. Invalid identity, fields and missing CSRF were refused. The per-process source IP limiter shares ten submissions per 15 minutes across both forms.

  - [x] `P1-035.T1` **Write automated tests.** Create `apps/api/src/support-submission.integration.test.ts`. Submit a guest contact and authenticated issue, retry the same attempt, and trigger rate/field limits. Assert one stored row per intent and a private account association.

- [x] `P1-036` **Read the support inbox and detail.** Implement server filters for type, status, date and search, deterministic pagination and an authoritative unread count. Detail includes issue type and URL only when applicable.
      **Depends on** `P1-034`. **Verify** Two different filters and a page boundary return the expected rows. An empty inbox reports zero unread. **Evidence** Inbox reads included real contact and issue summaries, bounded ID-tied pages and global status totals. Empty data returned zero unread. Only issue detail carried the affected URL.

  - [x] `P1-036.A1` **Verify all inbox filters.** Exercise guest versus signed-in sender, submission kind, date and status using real rows. Contact carries name/email/subject/message. An issue carries kind, affected URL, description and optional contact email under the accepted schema. **Verify** Compare filtered IDs and total with the underlying rows. Render only the single private admin note and safe mailto action supported by the original inbox. **Evidence** Compared search, sender, submission kind, issue type, status, UTC date and page results and totals with stored IDs. The existing inbox detail fixture suite exercised its single note and reply link. The backend exercised an encoded mailto with subject controls removed and returned null for an issue without a reply address.

- [x] `P1-037` **Persist inbox decisions and notes.** Implement open/read, resolve, archive/restore and save internal note through actual admin commands. Use expected state/version for competing edits and preserve the previous status policy on restore.
      **Depends on** `P1-036`. **Verify** Two admins edit the same item. Reload the winner, verify the conflict outcome and reconcile the badge with the inbox count. **Evidence** Two admin note writes yielded one winner and one version conflict. The other admin reloaded the saved note. Read, resolve, archive and restore used the current version, restoring unread and resolved to their prior states. A repeat read preserved the version, and clearing the note and the unread total matched stored rows.

- [x] `P1-038` **Expose support operations.** Mount the public form routes and admin-only inbox/command routes with matching OpenAPI and contract tests. Use safe mail links and validate externally supplied URL schemes as display data.
      **Depends on** `P1-035`, `P1-036`, `P1-037`. **Verify** Guest and reader submissions reach one inbox. A guest cannot read back admin details, notes or sender associations. **Evidence** Express exercised both public forms and the four admin inbox operations. Shared strict response tests, OpenAPI checks, denied guest and reader detail reads, privacy and request redaction passed.

  - [x] `P1-038.T1` **Write automated tests.** Create `apps/api/src/admin-support.integration.test.ts`. Check search, sender/type/date/status filters, paging, notes and archive/restore. Race two edits and compare unread count with actual rows. Deny non-admin reads.

- [x] `P1-039` **Read seven-day trending once.** At the content/read boundary add a reusable bounded ranking over ChapterOpen.occurredAt, joined to eligible published Chapters and Works. Use the same server reference instant for a seven-day window from the inclusive start to the exclusive end. Order by open count descending, then by stable Work ID ascending. Both admin and public consumers call this ranking function.
      **Depends on** phase entry. **Verify** With a fixed clock test both time boundaries, tied works, repeated visit identity and an unpublished work. Each downstream caller gets the same ranking. **Evidence** The public catalog ranking and overview called the same database read. On a fixed clock the start counted, the end and earlier events were excluded, and equal counts sorted by Work ID. Replayed visits kept their original time. Withdrawn Chapters and Works dropped out.

  - [x] `P1-039.T1` **Write automated tests.** Create `apps/api/src/modules/content/trending.integration.test.ts`. Use a fixed clock, both seven-day boundaries, tied counts, withdrawn works and retried visit IDs. Assert deterministic public/admin ranking from the same events.

- [x] `P1-040` **Calculate dashboard metrics.** Aggregate current published/draft works, published chapters, active users, open reports and unread support from authoritative domains. Project only requested totals with the intended counting unit. Remove synthetic offsets at integration.
      **Depends on** `P1-028`, `P1-036`, `P1-039`. **Verify** Compare the response to independent DB counts before/after publication, suspension and support changes. Compare open-report counting with the moderation queue’s counting unit. **Evidence** Independent database queries agreed after publication, moderation, support read and suspension. Published Chapter totals count published Chapters under published Works. Open report totals count unresolved filings, including those under review, in the same unit as the moderation queue.

  - [x] `P1-040.T1` **Write automated tests.** Create `apps/api/src/modules/admin/admin-overview-mapper.test.ts`. Test the dashboard projection with empty, populated and zero-count inputs returned by the owning reads. Assert the real counts, the expected counting unit and an explicit allowlist of output fields.

- [x] `P1-041` **Read recent administrative activity.** Produce a bounded time-ordered feed from actual registrations, publication, support and moderation records where shown by the dashboard. Add an event only for a displayed fact with no existing source.
      **Depends on** `P1-024`, `P1-033`, `P1-038`. **Verify** Seed two events at the same time, verify stable order, actor privacy and no invented activity on an empty database. **Evidence** An empty database emitted zero events. Equal timestamps resolved deterministically by event type and ID. Registration, publication, support and moderation activity used recorded facts and omitted private sender and comment details.

- [x] `P1-042` **Expose dashboard overview.** Serve the validated admin summary, ranking and activity projections through the existing admin authority model. Use the current session for the displayed admin identity.
      **Depends on** `P1-040`, `P1-041`. **Verify** A second admin reads the same counts after an action. A reader gets the existing forbidden response and no dashboard data. **Evidence** Two real admin sessions saw matching counts after state changes and distinct current session identities. The reader and guest were denied and the strict response projection excluded private credentials.

  - [x] `P1-042.T1` **Write automated tests.** Create `apps/api/src/admin-overview.integration.test.ts`. Change publication, report and inbox state. Assert each stored fact changes only the relevant aggregate, the actor is session-derived and the response carries no private credentials.

- [x] `P1-043` **Reproduce moderation T110 at its server boundary.** Follow the original same-Work remount sequence in the P08 evidence. Check the exact command receipt, committed report and viewer flags. Change backend code only if the persisted truth or response is actually wrong.
      **Depends on** phase entry. **Verify** A repeated read of the original command returns its original confirmed outcome and one filing. Record the matching setup for the existing browser regression. **Evidence** The [HTTP regression](apps/api/src/community.integration.test.ts) uses a published Work, a visible comment by another account and the same eligible reader and command UUID throughout. It drops the successful report reply at the socket, rereads that Work with the original reader and checks the original receipt and its exact acknowledgment twice. One filing and one committed receipt remained, the comment version stayed unchanged, and the viewer returned `hasActiveReport: true`. For `P1-058`, use the [recorded same-Work sequence](specs/009-community-moderation/evidence.md#t107t109--chapter-withdrawal-navigation-and-queue-recovery), force the Work remount before recovering the original receipt, and check visible confirmation plus preservation of the unrelated composer draft.

- [x] `P1-044` **Admit the complete admin backend.** Run relevant contract/API tests with real PostgreSQL, the migration cases, grant races, unknown results, actor/CSRF checks and image authorization. Review changed routes against OpenAPI. Include starter import and the exact-account proof from tasks 026–027.
      **Depends on** all preceding backend tasks. **Verify** Record revision, DB baseline, exact suites and results for all backend tasks in this phase. Only a passing complete group admits frontend task 045 onward. **Evidence** Backend admission passed at checkout revision `1e0c228f718dc1f79aea68f8e51920c0d6e74b8d` with this working tree on disposable PostgreSQL 18.4 and temporary private media. Development was outside the write tests. The review accounted for all 52 previously checked entries in `P1-001`–`P1-027`. The admission reran migrations, grant races and uncertain outcomes, actor and CSRF checks, authorized rendition reads and interrupted starter import. The seed test granted four frames and four decorations to the designated fixture account, with zero grants to the other admin and reader.

  <details>
  <summary>Phase 1 backend admission evidence</summary>

  The [migration suite](packages/database/tests/integration/gift-upgrade.integration.test.ts) verified fresh install (18 tracked), populated last-tracked history (14 → 18), populated legacy gift history (15 → 19 ledger rows with the original extra entry), and populated reconciled gift commands (17 → 18). All paths converged, retained their prior checksums and representative rows, and completed a second deploy with zero pending migrations.

  - `pnpm --filter @fury/contracts --filter @fury/database --filter @fury/api test` passed 527 tests (239 contracts, 12 database and 276 API). The OpenAPI suite checked the exact gift, admin user, support, overview and public ranking methods and contract schemas against the Express behavior exercised in integration.
  - `pnpm --filter @fury/database test:integration` passed 103 tests. `pnpm --filter @fury/api test:integration` passed 471 tests. Both had zero failures or skips. The existing PostgreSQL driver warning about overlapping client queries appeared during API integration.
  - `pnpm --filter @fury/web test src/features/admin/components/AdminContactDetail/AdminContactDetail.test.tsx` passed four existing component tests with zero failures or skips. This exercised the frozen inbox fixture.
  - Prisma format, validate and generate, owning-package lint and types, API production build, repository format check and `git diff --check` passed.

  **Requirements PASS.** Backend operations reconciled with stored data through the named shared contracts and real database and HTTP tests. Integrated T110 browser recovery remains a separate acceptance case.

  **Engineering standards PASS.** B01–B05, B12–B16, B20, B22, B23 and B31–B36 apply to the checked controller, query, mapper, parsing, authority and composition boundaries. B06–B11, B25, B27–B29, B38 and B40–B49 apply to forward storage, real role and state checks, deterministic bounds, atomic audit and replay behavior. B50–B54 apply to isolated test data, cleanup, fresh results and recorded warnings.

  </details>

### Connect existing frontend · admin screens

- [x] `P1-045` **Connect admin identity and overview transport.** Replace the fixture actor and metrics query in admin context/dashboard with the real actor and parsed overview. Scope React Query data by authenticated admin session and clear on sign-out.
      **Depends on** `P1-044`. **Verify** Switch admins in one browser. The name changes, no prior user data flashes and a failed query yields the existing retry state.

- [x] `P1-046` **Render real dashboard activity and counters.** Feed the existing metric cards, activity list and sidebar badges from confirmed responses. Invalidate the affected data after the relevant mutation.
      **Depends on** `P1-045`. **Verify** Open dashboard and queue after a report or support transition. Both views agree after reload, including genuine zeros.

- [x] `P1-047` **Load the gift catalog.** Replace local gift arrays on AdminGifts with the paged design query, stable IDs and server status. Keep current search/filters and preview surface.
      **Depends on** `P1-044`. **Verify** An empty catalog stays empty. Filter the eight starter records, navigate/reload and obtain the same rows from the API.

- [x] `P1-048` **Wire the existing design file picker.** Keep AdminMediaCandidatePicker and FileUploadControl. Supply the chosen gift class, retain the accepted ID through the dialog, and disable submission while the candidate is pending or rejected.
      **Depends on** `P1-047`. **Verify** Select an invalid then valid file. Only the accepted asset ID reaches save, and choosing a file by itself creates zero designs.

- [x] `P1-049` **Connect design create/edit.** Submit the accepted media ID, name/type and expected version to the design mutation. Keep unsaved fields on validation or conflict and reconcile an uncertain response before resubmission.
      **Depends on** `P1-048`. **Verify** Create a ninth design, reload and replace its image. Existing grants keep the same design identity and see the confirmed asset version.

  - [x] `P1-049.T1` **Write automated tests.** Extend `apps/web/src/features/admin/components/AdminGifts/AdminGifts.test.tsx`. Drive the real dialog with a pending, rejected and accepted candidate. Assert exact saved media ID, retained draft after failure and recovery from an unknown create outcome.

- [x] `P1-050` **Connect design preview and lifecycle.** Render the lightweight transparent rendition in the existing preview modal. Wire disable/reactivate/archive to confirmed commands and refresh counts on success.
      **Depends on** `P1-047`, `P1-049`. **Verify** Keyboard-preview an image, disable it, then reload from a second admin session. The new status and availability agree.

- [x] `P1-051` **Connect individual grant and revoke.** Use the same grant mutations in the gift UI and AdminUserDetail. Handle a duplicate as an existing outcome, allow the permitted reason/copy inputs and refresh recipient history.
      **Depends on** `P1-047`. **Verify** Grant the ninth design to a reader. Verify exactly one persisted grant/notice, then revoke and confirm the history on both admin surfaces.

- [x] `P1-052` **Connect the bulk confirmation dialog.** Show the server preview, retain confirmation identity through retries and reconcile expired or changed previews. Surface real granted/skipped outcomes through current feedback.
      **Depends on** `P1-051`. **Verify** Cancel produces zero changes. Confirm once, refresh during execution and recover the same result without duplicate recipients.

  - [x] `P1-052.T1` **Write automated tests.** Extend `apps/web/src/features/admin/components/AdminGiftGrants/AdminGiftGrants.test.tsx`. Drive preview, cancel, reconfirm a changed set, confirm and reload the receipt. Assert server recipient counts and a single logical grant operation across retries.

- [x] `P1-053` **Connect grant history.** Replace local grant records with server pagination and filters. Show actual recipient, state, reason and date. Use the authorized thumbnail rendition when the existing history screen shows art.
      **Depends on** `P1-051`, `P1-052`. **Verify** Read the same grant/revoke sequence in two admin sessions. Records, counts and ordering match.

- [x] `P1-054` **Connect user search and detail.** Move the existing users list, gift/status filters and user-detail panels onto authenticated queries. Reuse grant history access and keep loading, empty and unavailable feedback distinct.
      **Depends on** `P1-044`. **Verify** Filter by a ninth-design owner, open that user, then return to the list. Page/filters persist as currently designed and counts match.

- [x] `P1-055` **Connect user notes and suspension actions.** Attach note save and existing suspension/reactivation confirmations to the server commands. On failure keep the note/reason editable and refetch after a stale response.
      **Depends on** `P1-054`. **Verify** Save a note in one admin session and read it in another. Check a test reader loses and regains access across the two status transitions.

- [x] `P1-056` **Connect contact and issue producers.** Bind ContactForm and IssueReportForm to the real submission API through their current feedback surfaces. Keep draft and attempt identity after timeout. Integrate only these two public submission points in the admin phase.
      **Depends on** `P1-044`. **Verify** Submit each form, including one interrupted reply. A second admin finds one row per intended submission and the form only confirms an acknowledged outcome.

  - [x] `P1-056.T1` **Write automated tests.** Extend `apps/web/src/features/support/components/support-forms.test.tsx`. Exercise actual contact and issue form controls, field feedback, timeout with retained draft/attempt and acknowledged success. Assert the intended typed request.

- [x] `P1-057` **Connect inbox and message detail.** Use persisted search, filters, notes, statuses, archive/restore and safe reply links in the existing admin screens. Refresh sidebar counts after a confirmed decision.
      **Depends on** `P1-056`. **Verify** Resolve an issue, save a note and restore an archived item. A separate admin session sees the same state and private note.

- [x] `P1-058` **Fix same-Work remount report feedback.** At the existing CommunityDiscussion and moderation caller owning T110, recover the original receipt after remount and bind feedback to that command/target. Preserve the current Arabic feedback and focus affordances.
      **Depends on** `P1-043`, `P1-044`. **Verify** Repeat the original T110 browser sequence, including lost response and remount. One report exists and a committed result no longer appears unconfirmed.

  - [x] `P1-058.T1` **Write automated tests.** Create `apps/web/src/features/community/components/community-report-remount.test.tsx`. Reproduce T110 through the actual discussion component, lost acknowledgement and same-Work remount. A matching receipt must confirm the original report once. Also run its existing real-browser sequence.

- [x] `P1-059` **Regression-check category and Work administration.** Exercise the refreshed category ordering/enablement and illustrated/text Work editors with real persisted media. Repair only an observed integration regression in these existing admin surfaces.
      **Depends on** `P1-044`. **Verify** Reopen saved editors in another session. Compare category order, cover/background selection and publication state to API reads.

  - [x] `P1-059.A1` **Exercise the complete Work editor field set.** Create an illustrated and a text Work with primary/alternative title, immutable slug, type, story/publication status, synopsis, author, optional artist, enabled categories, tags, cover, optional background, featured flag/order and timestamps. Use the saved slug in the SEO preview. **Verify** Reload each Work and compare data. Reject duplicate slugs, unsafe transitions and publication without required media. Verify category usage count, order and in-use protection.

- [x] `P1-060` **Regression-check Chapter and moderation administration.** Exercise both Chapter editors, publish/withdraw paths, grouped moderation decisions and history. Use the existing tested admin routes and a disposable dataset.
      **Depends on** `P1-044`. **Verify** Correct chapter type/content persists after reload, moderation queues/history agree, and the published state controls visibility.

  - [x] `P1-060.A1` **Compare real Chapter preview to the reader.** Use the shared renderer for multi-file illustrated upload/retry/reorder/replace/remove and the text format with paragraphs, H2/H3, bold, italic, lists and safe links. Cover Work-derived Chapter kind, positive integral numbering, publication/withdrawal/archive/restore and deduplicated publication event. **Verify** Read back stable page positions and the saved canonical text. Reject duplicate positions, fractional numbers, quotes and embedded images. Compare approved preview output to the reader display.
  - [x] `P1-060.A2` **Exercise moderation reason and outcome history.** Search by author/content and filter by Work, Chapter, visibility and report state. Exercise supported reason values abuse, inappropriate, spoiler, spam and other. Check open, under_review, resolved and dismissed plus comment_hidden, no_violation, duplicate and user_reviewed outcomes according to allowed transitions. **Verify** An admin can hide/restore with recorded history. Non-admin mutations are denied. Soft-deleted/hidden content is absent from ordinary reads and remains available to authorized moderation.

- [x] `P1-061` **Verify the owner’s starter inventory handoff.** On a disposable environment, run the owner provisioning path with the eight masters. Compare the exact account’s grant-history rows, thumbnail reads and selection eligibility by type. After the disposable proof, use the dedicated importer and grant command in the intended development environment when that execution is in scope. Read back the named existing account by ID. A disposable receipt alone leaves delivery to that account pending.
      **Depends on** `P1-050`, `P1-051`, `P1-053`, `P1-054`. **Verify** Prove exactly four starter frames and four starter decorations on the named account and no automatic grants to a second admin/new registration. Record the intended development account’s readback and the environment label separately from the disposable test result.

- [x] `P1-062` **Accept the admin dashboard.** Exercise desktop/mobile RTL, keyboard and second-session reload on each non-ad admin section. Compare persisted grants, history, canned-data removal, counts and moderation outcomes with the API. Preserve advertising scope for phase 8.
      **Depends on** all preceding phase tasks. **Verify** Record per-section pass/fail, remaining owner inputs and backend evidence. Phase 2 starts after this exit.

<details>
<summary>Initial Phase 1 admin integration review evidence</summary>

Verified at revision `1e0c228f718dc1f79aea68f8e51920c0d6e74b8d` with the uncommitted Phase 1 backend and frontend changes. Before and after captures used real Chrome with disposable PostgreSQL 18.4 and private temporary media. The owner approved changing Arabic strings that explicitly contradicted live behavior. The existing advertising preview remains deferred.

| Tasks        | Verified screen behavior and code owners                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 045–046      | The existing layout and dashboard read the authenticated actor and parsed overview. A real logout and second-admin login in the same Chrome session showed the second identity, recovered an intentionally failed overview read, and matched the dashboard to the inbox and report badges after reload. The empty fixture showed genuine zero report and support counts. [Layout](apps/web/src/features/admin/components/AdminLayout/AdminLayout.tsx) · [Dashboard](apps/web/src/features/admin/components/AdminDashboard/AdminDashboard.tsx) · [Session boundary](apps/web/src/features/admin/hooks/admin-session.hooks.ts)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 047–050      | An empty catalog stayed empty. Eight starter designs were filterable and survived reload. The existing picker rejected invalid artwork and accepted the correct class. Upload alone left eight designs. A lost create acknowledgement was replayed with the exact original body and command ID and left one ninth design. A real image replacement advanced its version while retaining the design and grant IDs. Keyboard preview loaded authorized bytes. The second session read the disabled state. [Gift catalog and dialogs](apps/web/src/features/admin/components/AdminGifts) · [Gift API](apps/web/src/features/admin/api/admin-gifts.api.ts)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 051–054      | The ninth design was granted to the test reader and revoked in user detail. Independent SQL readback found one historical grant, one revocation and one notification. The second administrator read the same revoked grant. The users list restored the search and gift-ownership filter on back navigation. The existing catalog and directory links can select eligible targets beyond the first 100 options in the direct selectors. The real bulk preview was cancelled without a persisted operation. An independent grant changed eligibility, the dialog presented the corrected count, and a lost accepted confirmation was read from the same operation after refresh without another confirmation. The second administrator was denied access to that operation receipt. [Grant controls and history](apps/web/src/features/admin/components/AdminGiftGrants) · [User directory](apps/web/src/features/admin/components/AdminUsers/AdminUsers.tsx) · [User detail](apps/web/src/features/admin/components/AdminUserDetail/AdminUserDetail.tsx)                                                                                                                                                                                      |
| 055          | The existing suspend/reactivate actions use current versions and preserve persisted status, grant and note history. The real API suite exercises note privacy and account access loss/recovery. User detail has a read-only notes timeline and the suspension dialog has no editable reason field. The approved interface offers no place to enter and save an account note or edit the reason. This acceptance stays open. [User detail](apps/web/src/features/admin/components/AdminUserDetail/AdminUserDetail.tsx) · [User API regression](apps/api/src/admin-users.integration.test.ts)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 056–057      | The public forms acknowledged only confirmed submissions. Dropping a successful contact reply retained the draft and attempt ID. Replaying it and sending one issue produced exactly two rows. A separate session searched the inbox, saved a private note, resolved and archived the issue, and restored it to resolved. The first admin then read the saved note and status. Guest issue submissions without an email offer no reply link. [Support producers](apps/web/src/features/support/components) · [Inbox](apps/web/src/features/admin/components/AdminContact) · [Message detail](apps/web/src/features/admin/components/AdminContactDetail)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 058          | The component regression confirmed the original command and target after remount and kept the unrelated draft. A rebuilt Chrome journey exercised the real Work retry and delayed Next.js refresh after the successful filing reply was lost. The final three runs showed the Arabic confirmation with keyboard focus after refresh. Independent SQL found one filing and one committed receipt for each run. The original P08 runner and preceding 39 journeys are absent from this checkout, so that historical integrated run remains open. [Regression](apps/web/src/features/community/components/community-report-remount.test.tsx) · [Work focus](apps/web/src/features/public-catalog/components/PublicWorkDetails.tsx) · [Chrome confirmation](output/playwright/p1-admin-t110-work-retry.png) · [Browser and SQL results](output/playwright/p1-admin-evidence/browser-t110-work-retry.log)                                                                                                                                                                                                                                                                                                                                          |
| 059 / 059.A1 | The browser created and reordered categories, saved illustrated and text Works with both media slots and the full editorial field set, reopened each in an independent mobile admin session, confirmed the immutable slug and SEO preview, and published each using the existing editor. Real PostgreSQL regressions covered count/order, in-use category protection, duplicate slug, unsafe transitions and missing required media. [Work tests](apps/api/src/modules/content/work-management.integration.test.ts) · [Category tests](apps/api/src/modules/content/category-management.integration.test.ts) · [Chrome results](output/playwright/p1-admin-evidence/browser-editors-final.log)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 060 / 060.A2 | Both Chapter kinds saved and reopened in independent sessions. In Chrome, an invalid illustrated upload was rejected before a successful retry. Three separately accepted assets were reduced to two, reordered and read back in positions 1 and 2. Both editors rejected fractional numbers. Saved previews and published readers displayed the artwork and canonical text, and repeating publication preserved the version. Withdrawal, archive and restore each persisted. The existing illustrated picker processes one file per selection, so batch selection remains open under 060.A1. PostgreSQL tests exercised replacement of an existing page identity and invalid content. Moderation HTTP regressions persisted all five reasons, checked authorized filters and queue/history, and exercised every supported outcome, hide/restore, and the non-admin boundary. [Chrome results](output/playwright/p1-admin-evidence/browser-chapter-lifecycle.log) · [Chapter tests](apps/api/src/modules/content/content-management.integration.test.ts) · [Moderation HTTP tests](apps/api/src/community-moderation.integration.test.ts) · [Moderation outcome tests](apps/api/src/modules/community/moderation.service.integration.test.ts) |
| 061          | **Disposable proof.** The importer and exact-account provisioner ran twice for fixture account `fd67b3cd-5d23-48a6-ad52-ba0061ae4b50`. The immutable ID had four frames, four decorations and eight authorized alpha-preserving thumbnail reads. The readback found zero other grants before later deliberate browser actions. **Development read-only.** The exact verified active administrator is `baebf053-8640-47ce-b1af-e87d778b14a5`. The 15 applied migrations end at legacy `20261127000000_gifts_appearance_media`. The starter receipt and bulk operation tables are absent. Development import and provisioning are pending the forward schema. [Provisioner](apps/api/src/modules/gifts/starter-gift.service.ts) · [Disposable result](output/playwright/p1-admin-evidence/starter.log)                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 062          | **BLOCKED.** The nine non-ad index screens were opened in independent desktop (1440 × 960) and mobile (390 × 844) RTL sessions. The existing mobile menu was opened by keyboard and closed with Escape. Before and after captures showed the same layout and controls with persisted values and the approved copy. The unresolved task checkboxes still gate phase exit. [Mobile dashboard before](output/playwright/p1-admin-before-mobile-dashboard.png) · [Mobile dashboard after](output/playwright/p1-admin-after-mobile-dashboard.png) · [Desktop gift catalog](output/playwright/p1-admin-after-desktop-gifts.png)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

Backend gaps closed in the owning modules. Gift designs round-trip the existing color control with their accepted asset, and the same versioned edit can apply a lifecycle change atomically. The list provides global kind and active grant counts and searches name or description. The bulk preview exposes an operation ID and expires after 15 minutes when unused. Bearer-authorized `GET /admin/gifts/grants/bulk/{operationId}` reads the originating admin's receipt. CSRF-protected `POST /admin/gifts/grants/bulk/{operationId}/resume` advances the existing operation. Support status commands now cover mark-unread and reopen alongside read, resolve, archive and restore. Support detail provides stable neighboring records for the existing previous/next controls. The Work/Chapter webpack build also needed the repository's existing TypeScript import convention in two shared contract modules. [Gift routes](apps/api/src/modules/gifts/gift.routes.ts) · [Gift OpenAPI](apps/api/src/infrastructure/openapi/gifts.openapi.ts) · [Support routes](apps/api/src/modules/support/support.routes.ts) · [Gift editor migration](packages/database/prisma/migrations/20261127050000_admin_gift_editor_color/migration.sql)

Migration rehearsals passed for fresh install (19 tracked), populated last-tracked baseline (14 → 19), populated legacy gift history (15 → 20 total ledger rows), and populated gift commands baseline (17 → 19). All four converged, retained their previously applied checksums and representative rows, and completed a second deploy with zero pending migrations. The new color defaults to null for preserved designs. These were disposable rehearsals. [Migration suite](packages/database/tests/integration/gift-upgrade.integration.test.ts)

Verification used the package scripts below. Pass counts represent fresh executions with zero failures and skips unless stated.

- `pnpm --filter @fury/contracts --filter @fury/database --filter @fury/api test` passed 527 (239 contracts, 12 database, 276 API).
- `pnpm --filter @fury/database test:integration` passed 103. `pnpm --filter @fury/api test:integration` passed 472. The focused rerun `pnpm --filter @fury/api test:integration src/community-moderation.integration.test.ts` passed 6 after the lint correction. The existing PostgreSQL driver warning about overlapping client queries appeared.
- `pnpm --filter @fury/contracts --filter @fury/database --filter @fury/api --filter @fury/web check-types` and the same filters with `lint` passed. Lint reported the existing public Work image warning.
- `pnpm db:format`, `pnpm db:validate`, `pnpm db:generate`, `pnpm format:check` and `git diff --check` passed.
- `TURBO_FORCE=true NEXT_TELEMETRY_DISABLED=1 SITE_ORIGIN=https://fury.example.test SERVER_API_URL=http://127.0.0.1:4419/api/v1 NEXT_PUBLIC_API_URL=http://localhost:4419/api/v1 pnpm exec turbo run build --filter=@fury/api --filter=@fury/web` passed with four fresh tasks. `pnpm verify:build-output` verified six entry artifacts and 666 emitted files. `pnpm test:web-routes http://localhost:3419 p1-remount-work` passed 40 routes and the 404 fallback.
- `pnpm --filter @fury/web test --maxWorkers=1` passed 1,177. `pnpm --filter @fury/web test src/features/public-catalog/components/PublicWorkDetails.test.tsx src/features/community/components/community-report-remount.test.tsx src/features/community/hooks/community.hooks.test.tsx --maxWorkers=1` passed 34. A separate two-worker attempt timed out in the existing 101-selection moderation case (1,175 pass, 1 fail, 0 skip). The full serial rerun passed.
- Five isolated runs using `pnpm --filter @fury/web test src/features/admin/components/AdminGifts/AdminGifts.test.tsx src/features/admin/components/AdminGiftGrants/AdminGiftGrants.test.tsx src/features/admin/components/AdminLayout/AdminLayout.test.tsx src/features/support/components/support-forms.test.tsx src/features/community/components/community-report-remount.test.tsx --sequence.shuffle --sequence.seed=<seed> --maxWorkers=1` passed 9 each, with seeds 42041 through 42045.
- Chrome used `node output/playwright/p1-admin-evidence/before.cjs`, `node output/playwright/p1-admin-evidence/screens.cjs` with the `initial`, `switch`, `integrated` and `t110` modes, and `node output/playwright/p1-admin-evidence/editors.cjs` with the `bulk` and `editors` modes. `node output/playwright/p1-admin-evidence/chapter-lifecycle.cjs editors` passed the three extended Work and Chapter journeys. An initial run reached a disposable rate limit. `node output/playwright/p1-admin-evidence/t110-work-retry.cjs t110` passed three final runs using fresh `FURY_REPORT_FIXTURE` values. Earlier runs reproduced the focus loss before the correction. The runners use the installed Playwright module through `FURY_PLAYWRIGHT`. The loopback API was on 4419 and the isolated Next.js copy was on 3419. Starter and T110 fixtures used `fixture.mjs` from the same [local evidence directory](output/playwright/p1-admin-evidence). The isolated Web and API listeners and disposable PostgreSQL container were stopped after verification.

**Requirements BLOCKED.** Refer to the open task checkboxes and their evidence. **Engineering standards PASS for the reviewed changes.** F01/F02/F03/F05/F06/F20/F21/F23–F28 apply to the parsed feature adapters, session-scoped queries, draft-only local state, confirmed writes, localized feedback and keyboard affordances. B03–B05/B12/B33/B35/B40–B49 apply to additive persistence, HTTP/OpenAPI agreement, actor-bound receipt reads and versioned transactions.

</details>

<details>
<summary>Phase 1 repair and acceptance review</summary>

The repair was made on `1e0c228f718dc1f79aea68f8e51920c0d6e74b8d` with the pre-existing working changes. The [browser invocation](scripts/browser/phase-one/README.md) creates a separate PostgreSQL database, synthetic accounts and published Works for each run.

| Finding                               | Repair and evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 · Gift and support drafts           | The draft keeps its opening record and version through an unrelated refetch. A stale write is rejected. The existing notice shows the committed version and requires review before another write. Gift review adopts fields the editor left untouched. See [gift dialog](apps/web/src/features/admin/components/AdminGifts/AdminGiftDialog.tsx), [gift API regression](apps/api/src/gifts.integration.test.ts) and [support detail](apps/web/src/features/admin/components/AdminContactDetail/AdminContactDetail.tsx).                                                                                                                                                                                              |
| 2 · Delayed support acknowledgement   | The existing note input locks for the write, and success corresponds to the confirmed revision. Typing after the reply begins a new unsaved draft. See [detail regressions](apps/web/src/features/admin/components/AdminContactDetail/AdminContactDetail.test.tsx).                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 3 · Grant reachability                | The existing selectors page through bounded catalog and directory requests and keep deep-linked choices. Exact ownership uses active history for the recipient/design pair. The user detail pages active history 20 at a time, with the existing revoke confirmation for each grant. See [grant screen](apps/web/src/features/admin/components/AdminGiftGrants/AdminGiftGrants.tsx) and [owned gifts](apps/web/src/features/admin/components/AdminUserDetail/AdminUserDetail.tsx).                                                                                                                                                                                                                                  |
| 4 · Inbox status                      | Archived rows disable mark-unread. The detail selector uses a dedicated restore command for the saved pre-archive state. Automatic read recovery checks current status/version and clears its error after a confirmed result. The second admin's overview count is checked against persisted rows. See [inbox](apps/web/src/features/admin/components/AdminContact/AdminContact.tsx), [support actions](apps/web/src/features/admin/hooks/use-admin-contact-actions.ts) and [HTTP regression](apps/api/src/admin-support.integration.test.ts).                                                                                                                                                                      |
| 5 · Gift outcomes                     | Create accepts active or disabled designs. Edit retains archive. Bulk receipts display only for their operation ID, and a definitive ineligibility response releases the individual recovery attempt. See [shared gift contracts](packages/contracts/src/gifts), [bulk recovery](apps/web/src/features/admin/hooks/use-bulk-gift-grant.ts) and [individual recovery](apps/web/src/features/admin/hooks/use-admin-gift-actions.ts).                                                                                                                                                                                                                                                                                  |
| 6 · Account note and suspension input | **Owner decision pending.** Approve a private note field and Save action inside the existing account notes panel, plus a required reason field inside the existing suspend confirmation. The confirmation now stays disabled without a supplied reason. The API tests exercise private note access for two admins and verify a reader loses access on suspension and can sign back in after reactivation. See [account detail](apps/web/src/features/admin/components/AdminUserDetail/AdminUserDetail.tsx) and [authority tests](apps/api/src/admin-users.integration.test.ts).                                                                                                                                     |
| 7 · Historical moderation             | The recovered runner and deterministic fixture are versioned. The focused Chrome run passed its original receipt, single filing, unrelated draft and Arabic keyboard-focus checks. The first integrated attempts reconstructed the related-Work fixture and reproduced the recovery failure after 39 preceding scenarios. The deliberate receipt read now settles the same actor, command and target even if its caller remounts again. The focus handoff follows that confirmed report. The complete historical rerun passed. See [journey](scripts/browser/phase-one/community-journey.js) and [fixture](apps/api/src/test-support/phase-one-browser-seed.ts).                                                    |
| 8 · Illustrated batch selection       | The existing Chapter picker uses its upload-attempt flow for every file in order. A failed middle file pauses the batch until it can be retried or replaced, then proceeds with the remaining files. Avatar, cover and gift picks are single-file. See [picker regression](apps/web/src/features/media/components/AdminMediaCandidatePicker.test.tsx).                                                                                                                                                                                                                                                                                                                                                              |
| 9 · Starter readiness                 | The configured development database has 15 applied entries ending at legacy `20261127000000_gifts_appearance_media`. It lacks the support table, starter receipts and `users.status_version`. The local preview has 20 ledger entries and zero active starter grants for the exact verified owner ID `baebf053-8640-47ce-b1af-e87d778b14a5`. Both were inspected read-only. The disposable migration rehearsal and documented CLI are distinct from delivery. Development migration and provisioning require explicit authorization for that target. See [operator procedure](docs/operations/phase-one-starter-gifts.md) and [operator test](apps/api/src/modules/gifts/starter-provisioning.integration.test.ts). |

### Repair verification

- `pnpm --filter @fury/contracts --filter @fury/database --filter @fury/api test` passed 528 tests (240 contracts, 12 database, 276 API). `pnpm --filter @fury/api test:integration` passed 473 tests.
- `pnpm --filter @fury/database test:integration gift-upgrade.integration.test.ts` passed its four-path rehearsal covering fresh, populated tracked-baseline, populated legacy-history, and populated gift-command schema. Each retained the earlier ledger and representative rows and had zero migrations pending on the second deploy.
- `pnpm --filter @fury/database test:integration` passed 103. `pnpm --filter @fury/api test:integration src/modules/gifts/starter-provisioning.integration.test.ts` passed 3. The CLI verification read all eight thumbnails and preserved the original grant ID and revocation after reprovisioning.
- `pnpm --filter @fury/web test --maxWorkers=1` passed 1,181. The focused Work discussion and report suite `pnpm --filter @fury/web test src/features/community/components/community-report-remount.test.tsx src/features/community/hooks/community.hooks.test.tsx src/features/public-catalog/components/PublicWorkDetails.test.tsx --maxWorkers=1` passed 34.
- `pnpm --filter @fury/web test src/features/admin/components/AdminGifts/AdminGifts.test.tsx src/features/admin/components/AdminGiftGrants/AdminGiftGrants.test.tsx src/features/admin/components/AdminContactDetail/AdminContactDetail.test.tsx src/features/admin/components/AdminContact/AdminContact.test.tsx src/features/admin/components/AdminUserDetail/AdminUserDetail.test.tsx src/features/community/components/community-report-remount.test.tsx src/features/media/components/AdminMediaCandidatePicker.test.tsx --sequence.shuffle --sequence.seed=<seed> --maxWorkers=1` passed 21 tests in each of five fresh processes using seeds 42061–42065. The reported passing test runs had zero failures or skips.
- `pnpm db:validate`, the owning `check-types` and `lint` scripts (`pnpm --filter @fury/contracts --filter @fury/database --filter @fury/api --filter @fury/web <script>`), `pnpm format:check`, and `git diff --check` passed. The pre-existing public Work image lint warning and PostgreSQL driver deprecation remain visible.
- The browser runner uses `NODE_ENV=production pnpm exec turbo run build --filter=@fury/api --filter=@fury/web`. `pnpm verify:build-output` checked six entry artifacts and 670 emitted files.
- `bash scripts/browser/phase-one/run.sh focused` passed one same-Work report journey with the original command ID, one persisted filing, Arabic confirmation focus, and the unrelated composer draft intact. Browser logs are in [the repair evidence directory](output/playwright/phase-one-repair).
- `bash scripts/browser/phase-one/run.sh integrated` passed all 62 historical journeys with zero failures. T110 passed at scenario 40 after its 39 original predecessors. The run verified the matching command and comment IDs, one persisted filing, the closed recovery control, the unrelated draft and keyboard focus. [Integrated result](output/playwright/phase-one-repair/integrated-result.json)
- `bash scripts/browser/phase-one/run.sh admin` passed eight journeys with zero failures. It checked all nine non-ad sections in separate desktop and mobile RTL sessions, keyboard operation and reload. In a single Chapter multi-selection, the first file was accepted, the middle file was rejected and replaced, and the final file resumed. Reorder/removal persisted positions 1 and 2 under the accepted asset IDs. Saved preview and protected reader showed the same two decoded images. The full API suite also exercised saved-page replacement, duplicate positions, and publication-event deduplication.

**Requirements BLOCKED.** The account-input decision and the intended development database authorization remain open under `P1-055` and `P1-061`. `P1-062` remains open.

**Engineering standards PASS for the implemented repairs.** F03, F06, F20, F24, and F28–F31 cover explicit draft review, bounded server reads, honest feedback and browser isolation. B04, B12, B25, B33, and B45–B52 cover shared parsing, version enforcement, actor-bound receipts, disposable migration replay, and persisted outcomes.

### Admin dashboard follow-up

| Task                  | Change and evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `P1-051`              | Individual commands retain a grant ID across ambiguous acknowledgement. The history read checks the original grant, recipient, design and admin and can recover a revoked grant. Another admin's record displays the existing-ownership outcome. The PostgreSQL HTTP test verifies that exact replay after revocation preserves the historical grant and a single notification. [Grant contract](packages/contracts/src/gifts/gift-grant.schema.ts), [transaction](apps/api/src/modules/gifts/gift-grant.service.ts), [HTTP test](apps/api/src/gifts.integration.test.ts), [admin action](apps/web/src/features/admin/hooks/use-admin-gift-actions.ts).                                                                                        |
| `P1-052`, `P1-052.T1` | An unavailable receipt preserves the original confirmation and copy. A definitive ineligibility response from confirmation releases the snapshot and enables cancellation and a fresh preview. A committed operation continues under its own receipt. [Bulk action](apps/web/src/features/admin/hooks/use-bulk-gift-grant.ts), [dialog and focused regressions](apps/web/src/features/admin/components/AdminGiftGrants).                                                                                                                                                                                                                                                                                                                       |
| `P1-055`              | The user list and detail both confirm reactivation through the existing dialog using the version displayed when it opened. Cancel sends zero writes. Suspension requires a real reason, so the shared presentation has no active confirmation for suspension yet. The owner decision covers a private note field and Save action in the existing notes panel and a required reason field in the existing suspension confirmation. The existing HTTP tests cover note privacy, two-session readback and reader access across status changes. [User detail](apps/web/src/features/admin/components/AdminUserDetail), [user list](apps/web/src/features/admin/components/AdminUsers), [HTTP tests](apps/api/src/admin-users.integration.test.ts). |
| `P1-060`, `P1-060.A1` | Save and publication wait for the illustrated batch. The Chapter keeps accepted pages and the remaining queue during replacement. Explicit cancellation discards the rest and identifies the retained pages in the existing upload feedback. Single-file picker coverage remains in the owning package. [Chapter form](apps/web/src/features/admin/components/AdminChapterForm), [picker and regressions](apps/web/src/features/media/components/AdminMediaCandidatePicker.test.tsx).                                                                                                                                                                                                                                                          |
| `P1-061`              | A fresh read-only PostgreSQL inspection confirmed 15 completed entries on configured development, ending at `20261127000000_gifts_appearance_media`, with support, starter receipts and `users.status_version` absent. The isolated preview has 20 completed entries and zero active starter grants for the same verified owner `baebf053-8640-47ce-b1af-e87d778b14a5`. Disposable integration coverage verifies the eight master designs and thumbnail reads. Development delivery awaits explicit target authorization and the backup/restore rehearsal. [Operator procedure](docs/operations/phase-one-starter-gifts.md).                                                                                                                   |
| `P1-062`              | The isolated runner checks fixture content or persisted counts inside all nine non-ad sections across desktop and mobile RTL, after navigation and reload. Acceptance remains open for the inputs and delivery above. [Browser runner and invocation](scripts/browser/phase-one/README.md).                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

The focused UI regressions reproduced the failures before the production repairs. The final package commands passed with zero failures or skips.

- `pnpm --filter @fury/web test --maxWorkers=1` passed 1,188 tests. The owning gift, Chapter, user list, user detail and picker suites passed 38 tests per run across shuffle seeds 46001–46005.
- `pnpm --filter @fury/contracts --filter @fury/database --filter @fury/api test` passed 528 tests. `pnpm --filter @fury/api test:integration` passed 474. `pnpm --filter @fury/database test:integration` passed 103. Integration runs used disposable PostgreSQL.
- `pnpm --filter @fury/api test:integration src/modules/gifts/starter-provisioning.integration.test.ts` passed 3 tests. `pnpm --filter @fury/database test:integration gift-upgrade.integration.test.ts` passed the single four-path synthetic rehearsal. It covered fresh, tracked-baseline, retained legacy and earlier gift-command databases. Existing rows and checksums survived, and each second deploy reported zero pending migrations.
- `pnpm db:validate`, `pnpm --filter @fury/contracts --filter @fury/database --filter @fury/api --filter @fury/web check-types`, the same package filters with `lint`, `pnpm format:check`, and `git diff --check` passed. The existing public Work image lint warning remains. `NODE_ENV=production pnpm exec turbo run build --filter=@fury/api --filter=@fury/web` and `pnpm verify:build-output` passed.
- `bash scripts/browser/phase-one/run.sh admin` passed 14 scenarios. Individual cases covered loss before arrival, loss after commit, and revocation before recovery. Bulk cases covered an unavailable receipt, an independent disable, definitive rejection, and a fresh eligible operation on the same form. After delayed Chapter upload, a second session read all three accepted asset IDs in their chosen order. Opening and cancelling status dialogs sent zero writes, and the confirmed reactivation sent one. All nine sections rendered fixture data or persisted counts after navigation and reload at 1440×960 and 390×844. [Admin result](output/playwright/phase-one-repair/admin-follow-up-result.json)
- `bash scripts/browser/phase-one/run.sh focused` passed the same-Work report journey in isolation. [Focused result](output/playwright/phase-one-repair/focused-follow-up-result.json)
- `bash scripts/browser/phase-one/run.sh integrated` passed all 62 historical scenarios with zero failures. T110 ran at scenario 40, after the original 39 predecessors, and recovered the single persisted report and its Arabic confirmation focus. [Integrated result](output/playwright/phase-one-repair/integrated-follow-up-result.json)

</details>

<details>
<summary>Admin gift recovery review</summary>

### Admin gift recovery

- `P1-051` records individual command receipts atomically with each grant outcome, including when another admin already issued the grant. Replay preserves the original grant ID, grantor, revocation and notification. A new command ID can deliberately regrant. Stored grants from before the migration can still be replayed by their existing IDs. [Grant service](apps/api/src/modules/gifts/gift-grant.service.ts) · [Receipt migration](packages/database/prisma/migrations/20261128000000_gift_individual_command_receipts/migration.sql)
- The grant form reconciles the frozen original pair before sending an explicitly selected different pair. An unavailable reconciliation preserves the attempt. When the API finds the original design or recipient ineligible, it records the terminal result for that command and the form can issue the new pair. [Grant hook](apps/web/src/features/admin/hooks/use-admin-gift-actions.ts) · [HTTP tests](apps/api/src/gifts.integration.test.ts)
- `P1-052` and `P1-052.T1` restore the stored bulk operation ID on remount and block replacement while the receipt is unresolved or the operation is pending. The existing notice can retry recovery, then the existing dialog resumes the original snapshot. After a missing receipt, the server must close the original confirmation before the form allows a new one. The browser stores only the operation ID for the admin session. [Bulk hook](apps/web/src/features/admin/hooks/use-bulk-gift-grant.ts) · [Form regressions](apps/web/src/features/admin/components/AdminGiftGrants/AdminGiftGrants.test.tsx)
- `P1-055` remains open for the private note field with Save and the required suspension reason field in the existing dialog. `P1-061` remains open for explicit authorization of the intended development target, backup/restore rehearsal, migration and the named owner's starter inventory delivery. `P1-062` remains open pending both. [Starter operator procedure](docs/operations/phase-one-starter-gifts.md)

The following checks ran against the scoped worktree at `1e0c228f718dc1f79aea68f8e51920c0d6e74b8d`. The local production build and persistence checks used disposable environments.

| Command                                                                                                                                    | Result                                                                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm --filter @fury/contracts --filter @fury/database --filter @fury/api test`                                                            | 528 passed across 51 files.                                                                                                                                                                                          |
| `pnpm --filter @fury/web test --maxWorkers=1`                                                                                              | 1,189 passed across 115 files.                                                                                                                                                                                       |
| `pnpm --filter @fury/web test AdminGiftGrants.test.tsx AdminChapterForm.test.tsx AdminUsers.test.tsx AdminUserDetail.test.tsx`             | 34 passed across four files.                                                                                                                                                                                         |
| `pnpm --filter @fury/api test:integration gifts.integration.test.ts bulk-grant.integration.test.ts gift-grant.service.integration.test.ts` | Seven passed across three files.                                                                                                                                                                                     |
| `pnpm --filter @fury/api test:integration`                                                                                                 | 475 passed across 41 files.                                                                                                                                                                                          |
| `pnpm --filter @fury/database test:integration`                                                                                            | 103 passed across 13 files.                                                                                                                                                                                          |
| `pnpm --filter @fury/database test:integration gift-upgrade.integration.test.ts`                                                           | Passed fresh, populated tracked baseline, populated legacy ledger and populated gift-command upgrade. Existing rows and ledger entries survived. A second deployment on each database found zero pending migrations. |
| `pnpm db:validate`, `pnpm check-types`, `pnpm lint`, `pnpm format:check`, `git diff --check`                                               | Passed. The existing public Work image lint warning remains.                                                                                                                                                         |
| `NODE_ENV=production pnpm exec turbo run build --filter=@fury/api --filter=@fury/web`, `pnpm verify:build-output`                          | Passed. Six required entry artifacts and 674 emitted files verified.                                                                                                                                                 |
| `pnpm test:web-routes http://localhost:31819 p08-proof-manga`                                                                              | 40 routes and the 404 fallback passed against the seeded browser preview.                                                                                                                                            |

- `bash scripts/browser/phase-one/run.sh integrated` passed all 62 historical scenarios with T110 at scenario 40. `bash scripts/browser/phase-one/run.sh focused` passed the isolated T110 journey. [Historical result](output/playwright/phase-one-repair/integrated-gift-recovery-result.json) · [Focused result](output/playwright/phase-one-repair/focused-gift-recovery-result.json)
- In a fresh temporary source copy, `pnpm install --frozen-lockfile` completed with no generated Prisma client or build output present. `bash scripts/browser/phase-one/run.sh admin` generated the client before seeding and passed 18 scenarios, including the 14 baseline admin journeys. The recovered bulk operation resumed from 20 grants and finished its 116-recipient snapshot. A separate session verified 116 grants and notices for each of the two distinct operation IDs. Both illustrated Chapter journeys, account reactivation and navigation and reload across the nine non-ad sections passed. [Admin result](output/playwright/phase-one-repair/admin-gift-recovery-result.json) · [Runner instructions](scripts/browser/phase-one/README.md)

**Requirements.** The gift recovery cases pass. Phase 1 acceptance stays open under `P1-062`.

**Engineering standards PASS for the scoped repairs.** B05/B07–B09/B14–B16/B25/B31–B33/B43/B45–B49 cover the strict contract, server-derived actor, atomic receipt and forward migration. F01/F05/F20/F27–F31 cover actor-scoped command recovery, the existing Arabic feedback and browser verification.

</details>

<details>
<summary>Bulk confirmation and dashboard history race</summary>

### P1-052 and P1-052.T1 follow-up

- Confirmation acquires the actor-scoped operation lock before it waits for the administrator row. A receipt read waits for that lock. A missing receipt keeps the original operation ID and the existing retry action. Retry returns the original progress or records a terminal decision for the same actor and confirmation ID. A delayed original confirmation cannot start after closure. [Bulk service](apps/api/src/modules/gifts/bulk-grant.service.ts) · [Bulk hook](apps/web/src/features/admin/hooks/use-bulk-gift-grant.ts)
- The forward migration backfills the confirmation key from each existing operation ID and keeps its original target rows. Started and closed confirmations compete for the same actor-scoped unique key. Four disposable database paths converged. Populated upgrade checks preserved the original operation, target, copy and ledger, and each second deploy had zero pending migrations. [Migration](packages/database/prisma/migrations/20261128010000_bulk_gift_confirmation_closure/migration.sql) · [Migration rehearsal](packages/database/tests/integration/gift-upgrade.integration.test.ts)
- The real integration test reproduced the premature missing receipt on the original checkout. The repair passed both lock orderings. HTTP tests checked closure retries, actor isolation, request and CSRF validation, and delayed replay with zero grants and notices. [Lock-order test](apps/api/src/modules/gifts/bulk-grant.integration.test.ts) · [HTTP test](apps/api/src/gifts.integration.test.ts)
- `bash scripts/browser/phase-one/run.sh admin` passed 19 scenarios. Chrome used client-side dashboard history while PostgreSQL showed A waiting on the admin row and the restored receipt waiting behind A. B stayed blocked. A resumed from 20 grants and finished with 116 grants and 116 notices. An independent session verified A's original actor and copy and B's separate operation with 116 grants and 116 notices. The dropped-request, unavailable-receipt and committed-first-batch cases also passed. [Admin result](output/playwright/phase-one-repair/admin-bulk-row-lock-result.json)
- `bash scripts/browser/phase-one/run.sh integrated` passed all 62 historical moderation scenarios, with T110 at scenario 40. The disposable runners released their locks and freed their ports at teardown. [Historical moderation result](output/playwright/phase-one-repair/integrated-bulk-row-lock-result.json)

| Command                                                                                                                                                                         | Result                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `pnpm --filter @fury/api test:integration gifts.integration.test.ts bulk-grant.integration.test.ts bulk-eligibility.integration.test.ts gift-grant.service.integration.test.ts` | 11 passed across four files.                                 |
| `pnpm --filter @fury/api test:integration`                                                                                                                                      | 478 passed across 41 files.                                  |
| `pnpm --filter @fury/database test:integration`                                                                                                                                 | 103 passed across 13 files.                                  |
| `pnpm --filter @fury/database test:integration gift-upgrade.integration.test.ts`                                                                                                | One test passed across four migration paths.                 |
| `pnpm --filter @fury/web test AdminGiftGrants.test.tsx`                                                                                                                         | 10 passed.                                                   |
| `pnpm --filter @fury/api test openapi.test.ts`                                                                                                                                  | 24 passed.                                                   |
| `pnpm --filter @fury/contracts test` and `pnpm --filter @fury/database test`                                                                                                    | 240 and 12 passed respectively.                              |
| `pnpm db:validate`, `pnpm lint`, `pnpm check-types`, `pnpm format:check`, `git diff --check`                                                                                    | Passed. The existing public Work image lint warning remains. |

The production build ran through `NODE_ENV=production pnpm exec turbo run build --filter=@fury/api --filter=@fury/web`. `pnpm verify:build-output` passed with six required entry artifacts and 674 emitted files.

**Requirements PASS for `P1-052` and `P1-052.T1`.** `P1-055` and `P1-061` remain separate owner decisions. Overall `P1-062` acceptance remains open.

**Engineering standards PASS for the scoped repair.** B05–B09/B14–B16/B31–B33/B43/B45–B49 cover the strict contract, actor-bound transaction ordering, storage uniqueness and real database evidence. F01/F05/F20/F24/F27–F31 cover scoped recovery, command prevention and the existing Arabic feedback surfaces.

</details>

### Phase 1 verification on November 28

**P1-055 account management.** Constitution VI records the owner decision.
The note command returns the original immutable note on the same attempt,
including after a lost reply. PostgreSQL HTTP tests covered concurrent identical
requests, a conflicting payload or actor, note privacy, and protected access
across status transitions. Both suspension entry points use the reviewed
version and require a nonblank reason. Chrome checked zero writes on cancel,
one on confirmation, reason retention and an explicit second confirmation
after conflict, followed by renewed reader access after reactivation. A second
admin loaded the saved note after reload and the reader was denied access.
[Admin Chrome results](output/playwright/phase-one-repair/admin-phase-one-acceptance.json) ·
[Desktop review](output/playwright/phase-one-repair/desktop-account-suspension-conflict.png) ·
[Mobile confirmation](output/playwright/phase-one-repair/mobile-account-suspension.png)

**P1-061 development delivery.** The effective target was PostgreSQL 18.4,
`localhost:5432/fury_turbo`, with the configured development media directory
`~/.fury-media`. The baseline held two accounts, three media asset rows,
zero gift designs, grants, revocations and appearance selections, and 15
applied ledger entries. All tracked checksums and the known legacy checksum
matched. The email `mohamedabdelkreem770@gmail.com` and ID
`baebf053-8640-47ce-b1af-e87d778b14a5` resolved to the same active,
email-verified administrator before the target write.

- **Isolated rehearsal.** Restored a private PostgreSQL custom-format backup
  into `fury_p1_restore` with separate media storage and matched the baseline
  catalog and row digests. Seven forward migrations preserved all 15 original
  migration records and account, grant, revocation, appearance and media rows.
  The second deploy had zero pending migrations. Two starter runs produced the
  same eight grants and one notification per grant in the isolated restore.
- **Authorized development.** Applied the same seven migrations, retaining the
  original 15 rows for 22 applied entries. The second deploy had zero pending
  migrations and Prisma reported the schema up to date. Two import, provision
  and verify runs produced the same eight grant IDs, eight readable thumbnails,
  and eight notifications. Unrelated grant and revocation snapshots stayed
  identical. All eight owner grants are active. A fresh Chrome session using
  the configured development admin loaded all eight designs and thumbnails
  and matched the eight owner grant IDs across both history pages after reload.
  [Chrome readback](output/playwright/phase-one-repair/development-owner-inventory-result.json)
- **Inventory keys.** `avatar-solar-drake`, `avatar-raijin`, `avatar-sakura`,
  `avatar-oni`, `comment-solar-drake`, `comment-raijin`, `comment-sakura`,
  and `comment-oni`. Personal appearance selection stays in Phase 2.

**P1-062 dashboard acceptance.** Chrome passed 20 admin and 62 integrated
scenarios on disposable PostgreSQL with a production build. Dashboard, gift
designs, grants, users, contact, Works, categories, comments and reports each
loaded persisted content or counts across two sessions at 1440×960 and
390×844 RTL, with keyboard interaction and reload. For the bulk regression,
the confirmation reached PostgreSQL and waited before the first batch. The
original operation survived leaving and reopening the page. A second preview
could not replace it. The first batch recorded 20 grants, then the existing
manual Resume action completed the exact original 116 recipients with one
grant and one notification each.
[Admin Chrome results](output/playwright/phase-one-repair/admin-phase-one-acceptance.json) ·
[Integrated Chrome results](output/playwright/phase-one-repair/integrated-phase-one-acceptance.json)

- **Fresh checks.** Unit tests passed 1,720 (240 contracts, 12 database, 276
  API, 1,192 Web). Disposable PostgreSQL integration passed 581 (478 API,
  103 database). Prisma validation, types, lint, formatting, production
  build, and build-output checks passed. The existing public Work image lint
  warning and PostgreSQL driver deprecation were still reported.
- **Requirements PASS** for `P1-055`, `P1-061`, and `P1-062`.
- **Engineering standards PASS** for the selected scope. The account HTTP
  tests cover shared contracts, admin authority, CSRF, replay and version
  predicates (B05–B09, B14–B16, B31, B41, B45–B49). Applied history and restore
  evidence cover B43. The existing admin feedback and Chrome runs cover
  draft retention, scoped mutations, keyboard, RTL and reload (F03, F05,
  F20–F24, F28–F31).

#### Admin user-detail regression verification

Production-build Chrome reproduced both failures against disposable PostgreSQL
at `127.0.0.1:55819/fury_phase_one_browser`. After a committed note lost its
reply, a failed background read and a successful Retry left the editor empty.
With 23 saved notes, the moderation badge displayed 20.

- **Private note.** The fixed build recovered after three failed background
  reads. Retry restored the draft on the same page. Saving it reused the
  original attempt ID and returned the original note ID. A second administrator
  read exactly one note after reload. The draft cleared after acknowledgement. Focused
  tests also verified reset on admin or target change and that a denied
  detail read hides the editor and the timeline.
- **Moderation history.** With 23 notes and no other events, the badge showed
  **23** and the timeline showed the latest **20** notes. With the same
  23 notes, two account status events and one discussion moderation event,
  the badge showed **26** and the timeline showed 20 notes plus the three
  events. The existing per-source history limits still apply.
- **Acceptance.** All 21 Chrome admin scenarios passed on a fresh production
  build. The 13 focused Web tests passed in five separate shuffled runs
  (63101–63105). The initial full Web run timed out in the existing report
  selection test. The serial run passed all 1,197 Web tests, and both
  PostgreSQL account HTTP tests passed. Web lint and types, repository
  formatting and build-output verification passed. Requirements and
  engineering standards passed for the reopened `P1-055` and `P1-062`
  checks. Database verification for this follow-up used disposable instances.

[Before-and-after Chrome evidence](output/playwright/phase-one-repair/admin-user-detail-regression-result.json)

<a id="phase-2"></a>

## Phase 2 — User dashboard, settings and library

A verified account, including the named admin in their personal workspace, can upload its avatar, choose owned artwork with immediate save, wear it on actual comments, read notifications and resume reading. Use the real phase 1 catalog, grants, renditions and event writer.

**Entry** · Completed `P1-062`.  
**Existing owners** · [account settings](apps/web/src/features/account/components/SettingsScreen/SettingsScreen.tsx) · [avatar picker](apps/web/src/features/account/components/AvatarPicker/AvatarPicker.tsx) · [appearance controls](apps/web/src/features/account/components/AppearanceSettings/AppearanceSettings.tsx) · [workspace components](apps/web/src/components/workspace) · [navbar](apps/web/src/features/home/components/Navbar/AccessibleNavbar.tsx) · [summary](apps/web/src/features/workspace/components/DashboardOverview/DashboardOverview.tsx) · [publication service](apps/api/src/modules/content/publication-management.service.ts) · [discussion mappers](apps/api/src/modules/community/community.mapper.ts) · [discussion component](apps/web/src/features/community/components/CommunityDiscussion.tsx)

| Tasks   | Start in these owners                                                                                                                                                                                                                                                                                                                                                                                         |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 001–012 | [current-user service](apps/api/src/modules/users/users.service.ts), [user routes](apps/api/src/modules/users/users.routes.ts), [media removal](apps/api/src/modules/media/media.service.ts), [Prisma schema](packages/database/prisma/schema.prisma) and phase 1 gift/media services.                                                                                                                        |
| 013–015 | [community contract](packages/contracts/src/community/community.schema.ts), [read service](apps/api/src/modules/community/community-read.service.ts), [projection](apps/api/src/modules/community/community.mapper.ts) and its public/viewer routes.                                                                                                                                                          |
| 016–024 | [publication transaction](apps/api/src/modules/content/publication-management.service.ts), phase 1 notification writer, [library read service](apps/api/src/modules/library/library-read.service.ts) and [OpenAPI](apps/api/src/infrastructure/openapi).                                                                                                                                                      |
| 025–034 | [AvatarPicker](apps/web/src/features/account/components/AvatarPicker/AvatarPicker.tsx), [media hooks](apps/web/src/features/media/hooks/media.hooks.ts), [AppearanceSettings](apps/web/src/features/account/components/AppearanceSettings/AppearanceSettings.tsx), [workspace identity](apps/web/src/components/workspace), [discussion](apps/web/src/features/community/components/CommunityDiscussion.tsx). |
| 035–040 | [workspace bell](apps/web/src/components/workspace/workspace-notifications.tsx), [public bell](apps/web/src/features/home/components/Navbar/AccessibleNavbar.tsx), [dashboard](apps/web/src/features/workspace/components/DashboardOverview/DashboardOverview.tsx) and [library](apps/web/src/features/library).                                                                                              |

### Backend · account bindings, effective appearance and notifications

- [x] `P2-001` **Map the account avatar binding.** Add a forward migration and Prisma relation from the account to its optional accepted user_avatar. Include a version for replacement/clear and preserve accounts with no avatar.
      **Depends on** phase entry. **Verify** Migrate existing users. The default read still works, and an unknown asset ID cannot be bound.

- [x] `P2-002` **Specify the account-avatar command.** Add a strict shared target-state request with accepted asset ID or null and expected version, plus the confirmed safe response. Discover authenticated account ID from the session. Reuse the project’s stale and unavailable error conventions.
      **Depends on** `P2-001`. **Verify** Parse set/clear/readback examples. Reject target user ID in the payload, invalid versions and extra fields.

- [x] `P2-003` **Bind a confirmed upload.** In the account service lock or conditionally update the viewer’s binding, checking active account, ownership, accepted state and correct media class within the operation. Leave upload attempts under MediaService.
      **Depends on** `P2-002`. **Verify** A binds their own accepted file. B cannot bind A’s candidate, a frame or a rejected upload. No failure changes B’s avatar.

  - [x] `P2-003.T1` **Write automated tests.** Create `apps/api/src/modules/users/account-avatar.integration.test.ts`. Set an owned accepted avatar, reject another user’s candidate and wrong class, then reload through a new session. Assert failed writes leave the prior binding intact.

- [x] `P2-004` **Replace or remove the current avatar.** Implement replacement and clear using a versioned target-state write. Check bound-avatar use in media cleanup/removeOwnAvatar. Release old unreferenced bytes only under existing media lifecycle rules.
      **Depends on** `P2-003`. **Verify** Race replace against clear. One version wins and a rejected replacement leaves the prior confirmed avatar readable. Deleting a candidate cannot break an effective binding.

  - [x] `P2-004.T1` **Write automated tests.** Extend `apps/api/src/modules/users/account-avatar.integration.test.ts` from `P2-003.T1`. Race clear and replace using the same version, then test deletion of a bound candidate. Assert one confirmed version and no broken visible reference.

- [x] `P2-005` **Map independent appearance slots.** Reconcile the phase 1 gift migration with a per-user, per-kind selection and revision. Enforce one slot per type. Model the default/null state, including its version, so two first-time selections cannot both win.
      **Depends on** phase entry. **Verify** Run a forward migration with existing grants and no selections. Concurrent first writes to one slot leave one winning version.

- [x] `P2-006` **Define owned inventory and selection contracts.** Specify a paged current-user list grouped/filterable by type, selected ID and slot version independent of the current page. Include authorized display reference, size/version, label and availability. Specify target selection or default plus expected version.
      **Depends on** `P2-005`. **Verify** An owned selection outside page one still resolves. Reject unrecognized type, malformed design ID and cross-user input.

  - [x] `P2-006.T1` **Write automated tests.** Create `packages/contracts/src/account/appearance.schema.test.ts`. Parse empty and paged inventories, independent slot revisions and the default target. Reject wrong-kind, foreign actor or malformed selection input.

- [x] `P2-007` **Read effective appearance in bulk.** Implement proposed resolveAppearanceForUsers(tx, userIds). Deduplicate bounded input and join current avatar, selections, active grants, design and asset availability. Missing/revoked/disabled assets return defaults even when a stale selection row remains. Define invalidation so a deliberate default is never overwritten by a stale result.
      **Depends on** `P2-005`, `P2-006`. **Verify** One account with both slots, one with none and one with a revoked frame return correct independent results with a bounded number of queries.

  - [x] `P2-007.T1` **Write automated tests.** Create `apps/api/src/modules/appearance/effective-appearance.test.ts`. Exercise the effective appearance decision with no slot, an active grant, wrong kind, removed asset, archived design and revoked grant. Assert independent frame/decoration results and the default for each ineligible slot.

- [x] `P2-008` **List only the viewer’s owned designs.** Read the phase 1 grant/design tables for the authenticated subject, ordered and paginated in the database. Return current effective IDs, metadata and thumbnail references. Keep general admin catalog responses separate.
      **Depends on** `P2-006`, `P2-007`. **Verify** The target admin sees the eight starter entries. A reader with one grant sees one entry and a new reader sees only the default choice plus an empty owned list.

- [x] `P2-009` **Save one chosen slot.** Implement proposed setAppearanceSelection(actorId, kind, designIdOrNull, expectedVersion). Check the specific active grant, class, design state and version in the transaction. A repeat of the already-confirmed state is idempotent. Return the confirmed version and effective choice.
      **Depends on** `P2-005`, `P2-006`, `P2-007`. **Verify** A forbidden, stale, swapped-type or revoked choice changes neither slot. Concurrent frame and decoration writes both survive.

  - [x] `P2-009.T1` **Write automated tests.** Create `apps/api/src/modules/appearance/selection.integration.test.ts`. Use competing frame choices, an independent decoration write and an idempotent repeat. Check persisted slot versions and absence of cross-slot loss.

- [x] `P2-010` **Reconcile revocation during a selection.** Coordinate selection writes with the phase 1 disable/revoke path using DB predicates/locking. Decide from authoritative current eligibility and return default on subsequent reads even if a write raced with revocation.
      **Depends on** `P2-007`, `P2-009`. **Verify** Race selecting a frame against disabling/revoking it. After both commit, all effective projections show the fallback and retain the separate decoration.

  - [x] `P2-010.T1` **Write automated tests.** Extend `apps/api/src/modules/appearance/selection.integration.test.ts` from `P2-009.T1`. Race selection with revoke/disable. A read after both commits returns the fallback for that slot and the unchanged other selection.

<details>
<summary>First Phase 2 backend batch handoff · November 28, 2026</summary>

The owner approved Phase 2 entry with two deferred Phase 1 admin issues. A private note can duplicate when a lost acknowledgment coincides with a temporary session-check failure. A suspension reason can disappear after a failed account-detail refresh. Both issues remain deferred.

| Completed tasks                             | Verified behavior and changed owners                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `P2-001`–`P2-004`, `P2-003.T1`, `P2-004.T1` | Existing accounts started at avatar version 0 and an unknown asset failed the foreign key. The strict contract rejected extra fields, foreign actor fields and invalid versions. A signed-in owner bound a real accepted upload. Foreign, wrong-class, rejected and unknown candidates left the prior avatar and bytes readable through a fresh sign-in. Replace and clear produced one winner. Removal and reconciliation protected bound bytes, and a replaced asset became eligible for the existing removal flow. [Avatar migration](packages/database/prisma/migrations/20261128020000_account_avatar_binding/migration.sql) · [Contract](packages/contracts/src/account/account-avatar.schema.ts) · [Account service, authority, errors and queries](apps/api/src/modules/users) · [Removal and lookup](apps/api/src/modules/media) · [Reconciliation and reference checks](apps/api/src/infrastructure/media) · [Avatar tests](apps/api/src/modules/users/account-avatar.integration.test.ts) |
| `P2-005`–`P2-006`, `P2-006.T1`              | The forward migration retained the original selection rows and grant history. A valid legacy frame migrated with the original revision, an ineligible legacy choice became a default with the same revision, and an account with a grant and no legacy selection started at defaults. The contracts validated independent revisions, empty and paged inventory, off-page selections, thumbnail identity and version, and rejected invalid kinds, IDs and actor fields. [Slot migration](packages/database/prisma/migrations/20261128030000_account_appearance_slots/migration.sql) · [Prisma schema](packages/database/prisma/schema.prisma) · [Contract](packages/contracts/src/account/appearance.schema.ts) · [Exports](packages/contracts/src/index.ts) · [Contract tests](packages/contracts/src/account/appearance.schema.test.ts) · [Upgrade rehearsal](packages/database/tests/integration/gift-upgrade.integration.test.ts)                                                                 |
| `P2-007`–`P2-008`, `P2-007.T1`              | Bulk resolution deduplicated IDs, returned default only for ineligible slots, and kept database query count constant in a Prisma query-event probe with 1 and 100 accounts. Inventory used database ordering, kind filtering and pagination. The disposable starter owner saw four frames and four decorations, a reader saw one grant, and a new reader saw an empty inventory and both defaults. All eight thumbnail references matched Phase 1 rendition metadata. [Resolver, inventory queries, rules and mapper](apps/api/src/modules/appearance) · [Resolver tests](apps/api/src/modules/appearance/effective-appearance.test.ts) · [Inventory tests](apps/api/src/modules/appearance/selection.integration.test.ts)                                                                                                                                                                                                                                                                           |
| `P2-009`–`P2-010`, `P2-009.T1`, `P2-010.T1` | Concurrent first frame writes produced one winner while the decoration write committed. Replaying the confirmed target preserved its revision. Unowned, stale, wrong-kind and revoked choices left stored choices intact. Both the selection and the competing admin revoke or disable waited on the database row and committed in the controlled race. A fresh sign-in recovered the frame default and kept the decoration in both the account and inventory projections. [Selection service](apps/api/src/modules/appearance/appearance.service.ts) · [Selection and race tests](apps/api/src/modules/appearance/selection.integration.test.ts) · [Session and media fixtures](apps/api/src/test-support)                                                                                                                                                                                                                                                                                          |

Avatar replacement and clear commit the binding before the old unreferenced asset can be removed through the existing media lifecycle. Appearance reads compute eligibility from the current grant, design status and recorded media availability. They preserve the stored slot revision when a design falls back. A fresh read can resolve that stored design again if it becomes eligible. A deliberate default stores a null choice and advances the revision when it replaces a design, so regrant cannot restore that cleared choice. Inventory exposes unavailable designs under active grants with a null thumbnail and omits revoked grants. Thumbnail references carry a design ID and version for the authorized delivery work in `P2-012`.

Additional changed files include the media removal queries and service, the shared asset reference queries and reconciler, and the sign-in and gift/media test fixtures. Explicit resets in the API community, content, library, media and reader integration suites and the database content, library and reader-progress suites include both new FK tables. The exact model and table inventory assertions include both tables. [Media service](apps/api/src/modules/media/media.service.ts) · [Media queries](apps/api/src/modules/media/media.queries.ts) · [Asset reference queries](apps/api/src/infrastructure/media/media-asset.queries.ts) · [Reconciler](apps/api/src/infrastructure/media/media-reconcile.ts) · [Sign-in fixture](apps/api/src/test-support/account-session.test-helper.ts) · [Gift and media fixture](apps/api/src/test-support/gift-media.test-helper.ts) · [Migration inventory](packages/database/tests/integration/migration.integration.test.ts) · [Model inventory](packages/database/tests/schema-contract.test.ts)

| Verification command                                                                                                                                                                             | Result                                                                                                                                                                                                                              |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm --filter @fury/api test:integration src/modules/users/account-avatar.integration.test.ts`                                                                                                  | 4 passed                                                                                                                                                                                                                            |
| `pnpm --filter @fury/api test:integration src/modules/appearance/selection.integration.test.ts`                                                                                                  | 6 passed                                                                                                                                                                                                                            |
| `pnpm --filter @fury/api test:integration src/modules/users/account-avatar.integration.test.ts src/modules/appearance/selection.integration.test.ts --sequence.shuffle --sequence.seed=20261128` | 10 passed                                                                                                                                                                                                                           |
| `pnpm --filter @fury/contracts test src/account/appearance.schema.test.ts`                                                                                                                       | 15 passed                                                                                                                                                                                                                           |
| `pnpm --filter @fury/api test src/modules/appearance/effective-appearance.test.ts`                                                                                                               | 10 passed                                                                                                                                                                                                                           |
| `pnpm --filter @fury/api test:integration`                                                                                                                                                       | 488 passed, including gift, starter provisioning, media and cleanup regressions                                                                                                                                                     |
| `pnpm --filter @fury/database test:integration`                                                                                                                                                  | 103 passed. The migration rehearsal deployed to fresh and populated PostgreSQL databases including the final Phase 1 baseline, compared preserved rows and migration checksums, and confirmed migration status and repeated deploy. |
| `pnpm --filter @fury/api test`, `pnpm --filter @fury/contracts test`, `pnpm --filter @fury/database test`                                                                                        | 286, 255 and 12 passed respectively. The API suite ran with loopback access.                                                                                                                                                        |
| `pnpm db:format`, `pnpm db:validate`, `pnpm db:generate`, `pnpm check-types --force`                                                                                                             | Passed                                                                                                                                                                                                                              |
| `pnpm --filter @fury/api test:integration src/modules/appearance/appearance-query-count.integration.test.ts`                                                                                     | A temporary probe passed against disposable PostgreSQL and was removed after measuring both batch sizes.                                                                                                                            |

All database and media exercises used disposable PostgreSQL and isolated media storage. Integration emitted a Prisma PostgreSQL adapter deprecation warning about overlapping queries on one client. The suite passed. Requirements review passed for all selected IDs. The engineering review covered service and query ownership and shared contracts (B03–B05, B12, B33–B34), account authority and bounded reads (B13–B14, B27–B28, B40), and history, lifecycle, concurrency, migrations and test cleanup (B25, B38, B41–B45, B47, B49–B52). HTTP composition, OpenAPI, display-byte authorization and frontend behavior belong to later tasks. The batch is ready for review.

</details>

- [x] `P2-011` **Expose the account appearance read and mutations.** Mount user-scoped avatar and selection commands and account/owned-inventory reads on the current authenticated API. Apply shared contracts, active-user checks, CSRF policy, private/no-store headers, pagination and OpenAPI.
      **Depends on** `P2-004`, `P2-008`, `P2-009`, `P2-010`. **Verify** Use two live sessions. Each reads only its own grants, and a stale write can be resolved with a new read without changing another user.

- [x] `P2-012` **Serve account display images.** Reuse the phase 1 thumbnail/display rendition reader. Resolve from the current viewer’s legitimate avatar or entitled design on every byte request. Expose fixed geometry, purpose and a version in account metadata, so the picker does not fetch each original just to discover its dimensions.
      **Depends on** `P2-007`, `P2-008`. **Verify** With one revoked grant, an old display reference no longer serves the protected item. A valid thumbnail returns the correct size and alpha.

  - [x] `P2-012.T1` **Write automated tests.** Create `apps/api/src/appearance-media.integration.test.ts`. Read an owned thumbnail then revoke the grant and switch account. Assert denied replay, private headers and an authorized display-size rendition on the original successful read.

- [x] `P2-013` **Extend discussion display contracts.** Extend the existing strict public/viewer community projections to include safe optional avatar, frame and decoration display descriptors. Preserve existing public authorName and viewer-only state. Coordinate consumer compatibility for the former literal-null decoration field.
      **Depends on** `P2-007`. **Verify** Parse default and decorated responses for both public and viewer schemas. Unknown fields, inventories and source storage paths stay out.

- [x] `P2-014` **Resolve appearance for one discussion page.** Extend community read queries/mappers using the bulk resolver for distinct visible authors in the current page. Respect existing Work versus Chapter discussion access. Never add a per-comment database/media lookup during JSON serialization.
      **Depends on** `P2-013`. **Verify** With repeated authors on a full page, count queries and validate identical author appearances while viewer flags, pagination and moderation remain correct.

  - [x] `P2-014.T1` **Write automated tests.** Extend `apps/api/src/modules/community/community-read.integration.test.ts`. Read a page with repeating authors and one default appearance. Assert a bounded query count and correct public/viewer projections for Work and Chapter targets.

- [x] `P2-015` **Deliver comment-bound display bytes.** Use a display reference scoped to the permitted comment/target and effective asset version. Recheck the target’s publication, comment visibility, reader access where required, and current author appearance at byte-read time. Reuse authorized rendition storage and the established public versus authenticated transport policies.
      **Depends on** `P2-012`, `P2-014`. **Verify** Read successfully, then hide the comment, change the selection or withdraw the Work. Replayed old references no longer return the former display bytes. A private candidate endpoint remains private.

  - [x] `P2-015.T1` **Write automated tests.** Extend `apps/api/src/appearance-media.integration.test.ts` from `P2-012.T1`. Read a visible comment rendition, hide the comment or withdraw the Work, then request the old reference. Assert no bytes and no access to private candidates.

- [x] `P2-016` **Produce chapter-publication notifications.** Use PublicationManagementService and the accepted Chapter publication event identity. Use the same transaction that persists the eligible publication event. Insert notifications from the eligible bookmark rows in one set-based write, keyed by recipient and event. Use database conflict handling for duplicate delivery. Never send after commit from an in-memory list of current bookmarks. Reuse phase 1 writeNotificationOnce.
      **Depends on** phase entry. **Verify** Retry the same publication and change bookmarks after it. Exactly the eligible recipients at publication receive one notification, including after interrupted processing.

  - [x] `P2-016.T1` **Write automated tests.** Create `apps/api/src/modules/notifications/chapter-notification.integration.test.ts`. Publish with a bookmark-time fixture, retry publication, then change bookmarks. Assert one notice per eligible reader/event. Roll back the transaction and assert zero side effects.

- [x] `P2-017` **List the viewer’s notifications.** Read grant and chapter notices from the same recipient store. Expose bounded pages, safe internal destinations and current destination availability. History remains readable after a design is revoked or a Chapter withdrawn.
      **Depends on** `P2-016`. **Verify** Compare a reader with both notice types to an empty account. No recipient can see another user’s messages by changing a query.

- [x] `P2-018` **Persist mark-one-read.** Scope the mutation by actor and notification identity, set the read timestamp once and return the confirmed result across retries.
      **Depends on** `P2-017`. **Verify** Open the same notice concurrently on two devices. One read time is stored and the unread count falls by one.

- [x] `P2-019` **Persist mark-all-read.** Apply the operation to the user’s bounded logical cutoff, using the server’s list high-water mark so later notices remain unread. Count from the same recipient records.
      **Depends on** `P2-017`. **Verify** Insert a notice after the cutoff while marking all. The new one stays unread and repeated mark-all does not erase it.

- [x] `P2-020` **Expose notification APIs.** Wire list, unread count, mark-one and mark-all through the existing authenticated transport and OpenAPI. Use private/no-store reads, stable failure codes and safe internal navigation descriptors.
      **Depends on** `P2-017`, `P2-018`, `P2-019`. **Verify** Drive all four operations through Express. Verify unauthorized reads, writes from the wrong account and CSRF failures leave counts unchanged.

  - [x] `P2-020.T1` **Write automated tests.** Create `apps/api/src/notifications.integration.test.ts`. Drive list/count/mark-one/mark-all through Express for two readers. Insert a later notice after the cutoff and assert it stays unread. Repeat in a new session.

- [x] `P2-021` **Extend the dashboard summary.** Reuse the current library summary for bookmark/rating totals and canonical resume. Add owned-gift and unread counts from their respective domains. Use a bounded read if the current cards show recent gifts. Keep default counts separate from transport failures.
      **Depends on** `P2-007`, `P2-008`, `P2-020`. **Verify** Compare the four cards with authoritative records before and after grant, revoke, mark-read and bookmark changes. An empty eligible library yields zero and no resume.

  - [x] `P2-021.T1` **Write automated tests.** Extend `apps/api/src/modules/library/library-read.integration.test.ts`. Compare summary after bookmark, rating, gift, revoke and mark-read actions. Assert honest zeros, canonical resume and recipient scoping.

- [x] `P2-022` **Test the cross-account lifecycle.** On disposable PostgreSQL use the provisioned owner, reader A, reader B and guest. Exercise avatar replacement, selection/revocation races, both discussion kinds and both notification sources through real routes.
      **Depends on** `P2-011`, `P2-012`, `P2-015`, `P2-020`, `P2-021`. **Verify** Verify persisted state in a fresh API session, private headers, approved public fields, and denial for pending/suspended actors. Include byte access after access changes.

- [x] `P2-023` **Benchmark authorized rendition delivery.** Run the same input, viewport, cache state and network profile as the phase 1 baseline. Record encoded bytes, processing time and repeated authorized reads. Check concurrency and bounded working memory with repeated authors.
      **Depends on** `P2-012`, `P2-015`. **Verify** A thumbnail transfers less than its corresponding full master. Identical simultaneous requests reuse generated bytes. Each byte request still performs the appropriate visibility check.

- [x] `P2-024` **Admit the complete reader backend.** Verify all reader-phase backend IDs, OpenAPI, contract tests, Express/PostgreSQL integration and new image endpoints together. Record exact commands/results and any failed case.
      **Depends on** all preceding backend tasks. **Verify** Allow frontend work only when ownership, cross-session durability, data projection and rendition delivery have been demonstrated.

<details>
<summary>Complete Phase 2 backend handoff · November 28, 2026</summary>

The first handoff’s two admin issues remain deferred under the owner’s entry approval. Verification used isolated PostgreSQL containers and temporary media roots.

| Tasks                                       | Evidence and changed owners                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `P2-001`–`P2-010` and six test tasks        | Re-ran the avatar, selection, gift and media suites from the current checkout. The full current API suite also exercised ownership, version conflicts, independent slots and bound-asset cleanup. [Foundation services](apps/api/src/modules/appearance) · [Avatar tests](apps/api/src/modules/users/account-avatar.integration.test.ts) · [Selection tests](apps/api/src/modules/appearance/selection.integration.test.ts)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `P2-011`–`P2-012`, `P2-012.T1`              | Mounted authenticated account GETs and CSRF-protected writes. Tests parsed the actual response contracts, read through fresh sign-in, rejected stale writes and enforced owner access to both avatar and design renditions. A warmed thumbnail failed immediately after revoke or account switch. Metadata matched decoded dimensions and alpha. [Routes](apps/api/src/modules/appearance/appearance.routes.ts) · [Authorized media](apps/api/src/modules/appearance/appearance-media.service.ts) · [Shared schemas](packages/contracts/src/account/appearance-transport.schema.ts) · [Express tests](apps/api/src/appearance-media.integration.test.ts)                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `P2-013`–`P2-015`, `P2-014.T1`, `P2-015.T1` | Work and Chapter pages projected avatar, frame and decoration with author names, pagination and viewer-only fields. SQL query events showed the same number of reads for one decorated author and a full page with repeated authors and one default author. Public Work images and authenticated Chapter images rechecked target readiness, comment visibility and the effective selection. Old references failed after hiding, withdrawal, suspension or a selection change. [Projection](apps/api/src/modules/community/community-read.service.ts) · [Descriptor](packages/contracts/src/account/comment-artwork.schema.ts) · [Discussion tests](apps/api/src/modules/community/community-read.integration.test.ts) · [Image tests](apps/api/src/appearance-media.integration.test.ts)                                                                                                                                                                                                                                                                                                                   |
| `P2-016`–`P2-020`, `P2-016.T1`, `P2-020.T1` | Publication inserted one notice per eligible bookmark in the same transaction and shared the Phase 1 conflict key. Retry, rollback and later bookmark changes preserved event history. Authenticated list, unread count, mark-one and mark-all enforced recipient scope. Concurrent mark-one calls returned the original timestamp. A signed, viewer-bound snapshot cutoff skipped later inserts and inserts that were uncommitted when the list snapshot was taken. Revoked or withdrawn destinations became null and the notice remained in history. [Publication](apps/api/src/modules/content/publication-management.service.ts) · [Shared writer](apps/api/src/modules/notifications/notification-writer.ts) · [Delivery snapshot migration](packages/database/prisma/migrations/20261128040000_notification_delivery_snapshot/migration.sql) · [Notification routes](apps/api/src/modules/notifications/notification.routes.ts) · [Publication tests](apps/api/src/modules/notifications/chapter-notification.integration.test.ts) · [Express tests](apps/api/src/notifications.integration.test.ts) |
| `P2-021`, `P2-021.T1`                       | Dashboard summary included owned designs and unread notices from the same snapshot as bookmark and rating counts, and reused canonical resume. Tests covered grant, revoke, mark-read, empty accounts, owner scope and the existing failure path. OpenAPI requires both counts. The shared reader schema accepts the previous summary during mixed-version rollout. [Summary](apps/api/src/modules/library/library-read.service.ts) · [Contracts](packages/contracts/src/library/library.schema.ts) · [Summary tests](apps/api/src/modules/library/library-read.integration.test.ts)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `P2-022`                                    | The starter owner, two readers and a guest exercised appearance through Express and verified authorization at the media boundary. Tests used authenticated admin grant, revoke and publication routes and checked both notice sources, the public author allowlist, fresh sessions, active account policy and private headers. [Lifecycle tests](apps/api/src/appearance-media.integration.test.ts) · [Notification HTTP tests](apps/api/src/notifications.integration.test.ts)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `P2-023`                                    | The authorized image benchmark is recorded below. Repeated requests reused stored derived bytes, concurrent identical requests matched bytes, and revoked or suspended callers were denied after the cache was warm. [Benchmark driver](scripts/browser/phase-two/measure-renditions.js) · [Benchmark fixture](apps/api/src/test-support/appearance-benchmark.test-helper.ts)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `P2-024`                                    | The OpenAPI document listed all twelve added routes with unique operation IDs. Contract and Express tests verified the request modes, response shapes, PNG/WebP output, private cache headers and authorization. [OpenAPI](apps/api/src/infrastructure/openapi/account-backend.openapi.ts) · [OpenAPI tests](apps/api/src/infrastructure/openapi/account-backend.openapi.test.ts) · [Router](apps/api/src/router.ts)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |

Work comment images remain readable by guests while the associated Work and comment are public. Chapter images require an active reader even when the existing public discussion page exposes the comment metadata. The artwork URL carries an opaque revision scoped to the comment and slot. Byte delivery checks current eligibility before accessing the stored derived file.

The notification cutoff records database visibility at list time. The forward migration makes pre-existing notices visible to cutoffs issued after migration, and the existing recipient and unread indexes continue to narrow the update. Unavailable active-grant designs stay in owned counts and inventory, matching the first batch’s inventory policy. A revoked grant leaves its historical notice in place.

**Rendition benchmark.** Chrome 158.0.8127.89 on unthrottled loopback, back-to-back requests in pairs, using all eight Phase 1 accepted masters. Frame boxes measured 44.8 px on desktop and 44 px on mobile. Decoration thumbnails used the Phase 1 260 px card box. Browser HTTP caching was disabled. Each of the four profiles used three master, cold rendition and repeat rendition reads. Cold runs started with the derived files cleared. The comparison renders at identical box sizes and records the first decoded and drawn image. The timings are medians in milliseconds.

| Viewport   | DPR | Master bytes | Thumbnail bytes | First image, master / cold / repeat (ms) | All eight, master / cold / repeat (ms) | Total encoder time (ms) |
| ---------- | --: | -----------: | --------------: | ---------------------------------------: | -------------------------------------: | ----------------------: |
| 1440 × 900 |   1 |    9,379,418 |         117,602 |                        21.9 / 55.2 / 5.6 |                    76.6 / 248.8 / 24.7 |                   305.1 |
| 1440 × 900 |   2 |    9,379,418 |         373,004 |                        16.7 / 52.1 / 6.6 |                    62.5 / 451.5 / 27.2 |                   699.3 |
| 390 × 844  |   1 |    9,379,418 |         117,602 |                        16.3 / 57.7 / 7.8 |                    68.7 / 255.2 / 29.3 |                   310.8 |
| 390 × 844  |   2 |    9,379,418 |         373,004 |                        15.8 / 55.8 / 7.4 |                    68.5 / 476.2 / 31.9 |                   753.2 |

The encoder ran eight times per cold series and zero times on its repeat. Summed encoder time overlaps when two jobs run together. Cold encoding explains the added loopback time. The API test process sampled at 10 ms intervals went from 226.8 MiB to a 508.2 MiB peak across the Chrome run. The processor permits two active jobs. Parallel HTTP reads for one cold key stored one derived file, and repeated-author Work and Chapter references returned identical bytes through separate authority checks. The Chrome run used a benchmark-only limit of 1,000 requests per minute for the twelve series. Functional checks ran with the default limit.

| Verification command                                                                                                                                                                                                                                                                                       | Result                                                                                                                                                                                                                                      |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm --filter @fury/api test:integration src/modules/users/account-avatar.integration.test.ts src/modules/appearance/selection.integration.test.ts src/modules/gifts src/modules/media`                                                                                                                   | 52 passed during foundation verification                                                                                                                                                                                                    |
| `pnpm --filter @fury/api test:integration`                                                                                                                                                                                                                                                                 | 497 passed across 46 files, including gift, media, discussion, notification and library regressions                                                                                                                                         |
| `pnpm --filter @fury/api test:integration src/appearance-media.integration.test.ts src/notifications.integration.test.ts src/modules/notifications/chapter-notification.integration.test.ts src/modules/community/community-read.integration.test.ts src/modules/library/library-read.integration.test.ts` | 43 passed in the final focused route and domain run                                                                                                                                                                                         |
| `pnpm --filter @fury/api test:integration src/modules/notifications/chapter-notification.integration.test.ts`                                                                                                                                                                                              | 2 passed after adding an insert failure that verified the publication write, event and notices rolled back together                                                                                                                         |
| `pnpm --filter @fury/database test:integration`                                                                                                                                                                                                                                                            | 103 passed after assigning the OrbStack socket to `DOCKER_HOST` for the process. Fresh and populated upgrades, migration checksums and repeated deploy were verified. The retry corrected a Docker CLI and Testcontainers context mismatch. |
| `pnpm --filter @fury/api test` and `pnpm --filter @fury/contracts test`                                                                                                                                                                                                                                    | 287 API and 256 contract tests passed                                                                                                                                                                                                       |
| `pnpm --filter @fury/database test` and `pnpm --filter @fury/web test src/features/community/api/community.api.test.ts src/features/library`                                                                                                                                                               | 12 database and 156 web compatibility tests passed                                                                                                                                                                                          |
| `API_RATE_LIMIT_MAX=1000 FURY_PHASE_TWO_BROWSER_BENCHMARK=1 pnpm --filter @fury/api test:integration src/appearance-media.integration.test.ts -t 'coalesces concurrent'`                                                                                                                                   | Browser and concurrent HTTP probes passed. The run used `FURY_PLAYWRIGHT_CLI` pointing to the installed Playwright CLI 0.1.25.                                                                                                              |
| `pnpm db:format`, `pnpm db:generate`, `pnpm db:validate`, `pnpm lint --force`, `pnpm check-types --force`, `pnpm format:check`, `git diff --check`                                                                                                                                                         | Passed                                                                                                                                                                                                                                      |
| `pnpm exec turbo run build --filter=@fury/api --filter=@fury/web` and `pnpm test:web-routes http://localhost:31819 p08-proof-manga`                                                                                                                                                                        | API, web and workspace dependencies built successfully. The disposable web smoke verified 40 existing routes and the 404 fallback.                                                                                                          |

Integration emitted the pinned Prisma PostgreSQL driver warning about overlapping queries on one client. Lint emitted the existing `@next/next/no-img-element` warning in the public catalog. Both checks passed.

The backend review covered shared contracts and safe projections (B03–B05, B12–B16, B22), current eligibility and database bounds (B25, B27–B28, B38, B40–B44), mounted transport and constructor ownership (B31–B36), and real PostgreSQL, Express, concurrency and cleanup evidence (B45–B54).

The Phase 2 backend is ready for frontend integration. `P2-025` is the first frontend task.

</details>

### Connect existing frontend · settings, notifications and discussions

- [x] `P2-025` **Add account-scoped transport and query keys.** Extend feature API/hooks for account appearance and owned inventory. Use authenticated apiClient, shared runtime schemas and current session generation for cache keys and cancellation. Use a paged metadata request per needed kind.
      **Depends on** `P2-024`. **Verify** Switch identities during a slow response. No late inventory or current selection from A appears for B. An error cannot render as zero owned items.

- [x] `P2-026` **Bind the avatar picker to the account.** Use AvatarPicker and useAvatarMediaCandidate. Keep the immediate temporary preview from the selected file, send the accepted asset ID once upload succeeds, then show confirmed state only when account binding succeeds.
      **Depends on** `P2-025`. **Verify** Throttle upload and then fail the binding. The picker distinguishes each outcome and the previously confirmed site avatar survives reload.

  - [x] `P2-026.T1` **Write automated tests.** Extend `apps/web/src/features/account/components/AvatarPicker/AvatarPicker.test.tsx`. Show local preview immediately, fail after upload but before binding, then recover. Assert the shared identity updates only after confirmed binding and no second upload after lost acknowledgement.

- [x] `P2-027` **Wire avatar recovery and clear.** Reuse upload-attempt readback for uncertain uploads and the new account readback for uncertain bindings. Clear the account binding through the versioned action. Clean temporary object URLs on replacement, account change and unmount.
      **Depends on** `P2-026`. **Verify** Drop a response after a successful bind. Readback restores the right avatar with zero second upload. Clearing on one device is reflected by a fresh session on another.

- [x] `P2-028` **Render inventory inside the existing appearance selectors.** Replace local fixture arrays in AppearanceSettings with owned records and a default choice per kind. Keep the existing radio controls, labels and preview positions. Use the returned current selection even if it lies on another page.
      **Depends on** `P2-025`. **Verify** Open settings as the target admin, a reader with one design and an empty reader. Counts, selected radios and available options are correct for each.

- [x] `P2-029` **Autosave the selected slot.** Use a single in-flight write and latest queued intent per slot. On confirmation advance that slot’s version and submit only the most recent pending choice. On stale/uncertain outcomes read back, reconcile and retry only a still-current explicit choice. Cancel on session change.
      **Depends on** `P2-028`. **Verify** Choose F1 then F2 quickly, change decoration independently, and delay/reorder responses. Final selections persist after reload with no extra Save click.

  - [x] `P2-029.T1` **Write automated tests.** Create `apps/web/src/features/account/components/AppearanceSettings/appearance-autosave.test.tsx`. Drive actual radio choices for two rapid frames plus one independent decoration. Resolve responses out of order and switch account mid-request. Assert the latest authorized intent wins.
  - [x] `P2-029.T2` **Write automated tests.** Create `apps/web/src/features/account/model/selection-intent.test.ts`. Exercise the selection-intent sequence used by the real hook. Given A in flight, B queued and late A acknowledgment, retain B. A decoration action uses its own slot. Logout clears pending intent.

- [x] `P2-030` **Handle expired grants and save failures in place.** On denial or revocation refetch the effective selection and inventory, roll back the optimistic overlay and show a localized, actionable message in the existing feedback surface. Keep a retry for a recoverable network failure.
      **Depends on** `P2-028`, `P2-029`. **Verify** Revoke a displayed selection from admin before click. The reader sees the server-confirmed fallback. A failed frame update keeps the confirmed decoration visible.

- [x] `P2-031` **Load visible appearance images first.** Use metadata geometry to reserve space, start the currently worn avatar/frame requests as soon as scope is known, then fetch visible option thumbnails. Reuse the existing visibility-driven image pattern and abort work that scrolls out or belongs to a former session. Use protected blob transport where authorization requires it.
      **Depends on** `P2-025`, `P2-028`. **Verify** Under slow network, the worn avatar starts before off-screen thumbnails. No original-size file is fetched for a thumbnail and the picker remains operable while artwork loads.

- [x] `P2-032` **Reuse in-flight display resources.** Share one in-flight read per authority scope, target visibility context, rendition, asset version and session generation across eligible simultaneous consumers. Release/revoke object URLs after the final consumer and invalidate on access changes. Keep protected bytes out of persistent browser storage and shared optimizers.
      **Depends on** `P2-031`. **Verify** Mount two authorized instances then unmount one. One transfer serves both, the remaining image survives, and logout releases the resources without leaking them to the next account.

  - [x] `P2-032.T1` **Write automated tests.** Create `apps/web/src/features/media/hooks/appearance-resources.test.tsx`. Mount two consumers under one authority, remove one, then sign out. Assert one in-flight read, remaining consumer still displays the image, request cancellation and final object-URL release.

- [x] `P2-033` **Apply identity and frame to the existing workspace.** Compose initials/photo and alpha frame in settings, dashboard and current header/sidebar identity presentations. Preserve circular crop, current sizes and accessible identity label. A decorative overlay is non-interactive.
      **Depends on** `P2-026`, `P2-029`, `P2-031`. **Verify** At thumbnail and full size, keyboard focus remains usable, the photo shows through the center and a missing rendition falls back in place without moving surrounding content.

- [x] `P2-034` **Apply decoration to actual comments.** Use the same display contract in CommunityDiscussion for Work and Chapter comments. Fit artwork to the perimeter with responsive edge treatment so a long comment does not stretch a mask or cover text/actions. Use the author’s resolved appearance.
      **Depends on** `P2-014`, `P2-029`, `P2-031`. **Verify** Inspect a one-line RTL comment, long multi-paragraph comment, mobile width and a second author without a grant. Existing like, edit and report controls remain usable where eligible.

  - [x] `P2-034.T1` **Write automated tests.** Create `apps/web/src/features/community/components/comment-appearance.test.tsx`. Render a short and a long comment belonging to different users. Assert correct decorative asset, accessible actions and fallback on image failure. Add narrow-screen assertions to the real browser journey.

- [x] `P2-035` **Share the two bells’ notification queries.** Connect AccessibleNavbar and workspace-notifications to the same recipient-keyed list/count hooks. Preserve each layout. Refresh on open/navigation and suppress signed-out requests and fixture counts.
      **Depends on** `P2-020`, `P2-025`. **Verify** Open both bells in one session. They show the same unread count, one paged source and no data from the previous login.

  - [x] `P2-035.A1` **Keep notifications in-site and recipient-scoped.** Share the authenticated bells, refresh on menu open/navigation/refresh and deliver grant/chapter notices through normal real reads. Preserve email for account workflows. Keep background polling, WebSocket and push delivery outside the agreed MVP. **Verify** As guest the personal bell does not expose fixture data. A revoked gift retains historical name/image and leads to the corresponding settings section with its current availability.

- [x] `P2-036` **Wire read actions and safe destinations.** Connect mark-one/mark-all to confirmed mutations, preserve unread state on uncertain failures, then resolve chapter/settings destinations. Show current unavailability for a withdrawn chapter or revoked gift while retaining its history.
      **Depends on** `P2-035`. **Verify** Mark one in the public bell, read the workspace bell, then reload. Both agree. A later incoming message remains unread after an earlier mark-all.

  - [x] `P2-036.T1` **Write automated tests.** Create `apps/web/src/components/workspace/notification-sync.test.tsx`. Mount both actual bell consumers with one query owner. Read one, then mark all while a new notice arrives. Verify both counts, the historical gift link, the disabled withdrawn Chapter link and absence of stale data on account change.

- [x] `P2-037` **Connect personal dashboard cards.** Render actual unread and gift counts and the existing recent/resume panels from confirmed queries. Replace the inaccurate empty reading text in the current feedback position. Keep library navigation and unavailable saved Work behavior.
      **Depends on** `P2-021`, `P2-033`, `P2-035`. **Verify** Compare fresh values with the API before/after a grant, mark-read, bookmark and resume. Library failure yields recoverable feedback.

- [x] `P2-038` **Regression-check account and library flows.** Reopen account settings, change display name, and exercise password and session controls on disposable users. Verify bookmark removal, rating replacement and resume, including that removing a bookmark preserves the rating and reading progress. Remove production imports of the superseded gift and bell fixtures only after checking all callers.
      **Depends on** `P2-026`, `P2-027`, `P2-029`, `P2-034`, `P2-036`, `P2-037`. **Verify** An account switch, hard refresh and second browser session show the correct identity, library and appearance. No fixture item reappears.

  - [x] `P2-038.A1` **Exercise phone-free account recovery.** On disposable accounts cover registration, verification/resend, login, forgotten/reset password, password change, safe return to the requested Chapter, logout and logout-all. Check that email is read-only in profile, email is unique, and readers may share a display name. **Verify** A pending user can verify/resend, an active verified user returns to the requested Chapter, and suspension blocks current sessions. No phone field, Google sign-in or exposed verification/reset URL is needed.
  - [x] `P2-038.A2` **Verify the library’s independent records.** Bookmark twice, rate twice with integers from one to five, record progress, then remove the bookmark. Check search/filter/sort, saved date, latest published Chapter, cover, resume and an unavailable saved Work. **Verify** One bookmark and one editable rating per user/Work. Removing the bookmark preserves the rating and progress. A withdrawn saved Work stays identifiable as unavailable without exposing protected content.

- [x] `P2-039` **Measure first visible pixels on the integrated UI.** Use a browser performance trace with fixed device, network and viewport, cold and repeat navigation. Record median time from opening settings to first visible worn image, bytes for visible options, fetch count, duplicate reads, shift and desktop/mobile screenshots. Compare identical seeded assets/settings to the baseline. Keep actual numbers with the result.
      **Depends on** `P2-031`, `P2-032`, `P2-033`, `P2-034`. **Verify** Requests show early visible-image start, zero off-screen full masters and bounded lifetime. The warm repeat reuses only eligible resources. Investigate regressions before marking complete.

- [x] `P2-040` **Accept the user dashboard.** Sign in to the named owner’s workspace and separately as two readers with different grants. Select a frame and a decoration, reload, verify Work/Chapter appearance, revoke one and recheck the remaining slot. Exercise a publication notice, grant notice and library resume on a second device.
      **Depends on** all preceding phase tasks. **Verify** Record per-account results, DB/API agreement and Arabic desktop/mobile/keyboard evidence. Both dashboards have now reached their own exits. Refresh the public frontend brief before phase 3.

<details>
<summary>Phase 2 frontend handoff and verification</summary>

The existing settings, workspace identity and notification surfaces now use recipient-scoped API data. The avatar picker keeps its local preview, binds the accepted asset with a version, and reads back uncertain writes. Appearance settings keep one in-flight choice per slot, resolve a selected design on a later inventory page and reconcile each slot independently. Both bells share the recipient's paged list and authoritative count. The dashboard uses the server's unread, gift, bookmark and rating counts and its canonical resume data.

| Evidence                          | Result                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Account ownership and writes      | Slow inventory responses and writes from the previous account were retired. The autosave tests covered reordered replies, a stale version retry and a revoked frame while the decoration stayed confirmed. Chrome recovered an upload binding after its write response was interrupted and verified clearing the avatar across two sessions. [Inventory tests](apps/web/src/features/account/components/AppearanceSettings/AppearanceSettings.test.tsx) · [Autosave tests](apps/web/src/features/account/components/AppearanceSettings/appearance-autosave.test.tsx) · [Avatar picker tests](apps/web/src/features/account/components/AvatarPicker/AvatarPicker.test.tsx)                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Protected identity media          | Simultaneous consumers shared one transfer. Removing one consumer left the other active. Logout canceled the remaining pending request and released its object URL. Chrome loaded the settings avatar and frame from protected renditions. Work and Chapter comments used the author's photo and frame in the existing avatar slot. The discussion tests covered rendition failure, initials fallback and usable actions. [Resource tests](apps/web/src/features/media/hooks/appearance-resources.test.tsx) · [Discussion tests](apps/web/src/features/community/components/comment-appearance.test.tsx)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Notification reads                | In Chrome, reading a grant notice in the public bell opened its settings section. A Chapter notice appeared only for the reader who saved the Work and its destination became unavailable after withdrawal. The workspace bell agreed after reload, and Escape returned focus to its trigger. Automated tests exercised both actual bells, an incoming notice after the captured read-all cutoff, an unavailable destination and a recipient change. [Bell tests](apps/web/src/components/workspace/notification-sync.test.tsx)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Account and library               | Chrome exercised registration, duplicate email rejection, a repeated display name, verification and resend through local email previews, reset, password change, logout, logout-all, profile reload, read-only email, protected Chapter return and suspension. Password change and logout-all revoked the other sessions’ refresh tokens. The password-change probe observed an already-issued access token still accepted under the existing expiry policy. Suspension rejected the existing access token. The library journey saved the same Work twice, replaced its rating, wrote progress and resumed from a second context. Removing the bookmark preserved the rating and progress. The publication journey checked subscriber-only delivery, a disabled destination after Chapter withdrawal, and the unavailable saved Work in the library. The PostgreSQL suite covered saved dates, latest Chapters, cover access, search, filters and ordering. [Library regressions](apps/api/src/library.integration.test.ts) · [Library reads](apps/api/src/modules/library/library-read.integration.test.ts) |
| Build and regression verification | `pnpm --filter @fury/web test` passed 1,205 tests across 120 files. `pnpm lint --force` passed with the existing public-catalog image warning. `pnpm check-types --force`, `pnpm format:check`, `git diff --check` and `pnpm exec turbo run build --filter=@fury/api --filter=@fury/web` passed. `pnpm test:web-routes http://localhost:31819 p08-proof-manga` passed 40 existing routes and the 404 fallback.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| PostgreSQL API regression         | `pnpm --filter @fury/api test:integration src/modules/auth/auth.service.integration.test.ts src/library.integration.test.ts src/modules/library src/modules/reader/reading-progress.integration.test.ts src/notifications.integration.test.ts src/appearance-media.integration.test.ts` passed 155 tests across seven files. The process used the OrbStack Docker socket for disposable PostgreSQL and emitted the pinned PostgreSQL driver warning.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

**Visual and performance evidence.** Chrome captured RTL Settings, Dashboard and Work discussion at 1440 × 900 and 390 × 844. The archived frontend came from the pre-edit commit. Its recapture adapted the current summary and discussion responses to their pre-edit schemas. The comparison preserved the existing Settings, workspace and discussion placements. Chrome checked the photo through the transparent frame, keyboard focus restoration, and a long Arabic Chapter comment at mobile width.

| Viewport   | First page load (ms) | Repeat median (ms) | Visible option bytes | All rendition bytes | Rendition requests | Duplicate URLs | Layout shift, first / repeat median |
| ---------- | -------------------: | -----------------: | -------------------: | ------------------: | -----------------: | -------------: | ----------------------------------: |
| 1440 × 900 |                1,468 |              1,493 |               13,171 |              34,344 |                  7 |              0 |                     0.0005 / 0.0004 |
| 390 × 844  |                1,459 |              1,523 |                8,800 |              29,973 |                  6 |              0 |                     0.0034 / 0.0034 |

The first load and three repeats used Chrome at DPR 1 on unthrottled loopback with the HTTP cache disabled and the derived files already warm. Timings run from navigation to a decoded image in the scrolled, visible worn slot. Option bytes exclude the selected thumbnail shared with the sidebar. The two traces contained 28 desktop and 24 mobile rendition reads across four navigations each. They recorded zero full-master reads. The separate throttled mobile run used 80 ms latency, 256 KiB/s download and 128 KiB/s upload. The avatar and worn-frame reads started before the other frame options, and the picker remained operable.

The archived settings preview used initials and fixture choices. It had zero served image elements in the worn slot, leaving the same-asset Phase 1 first-pixel comparison open. The earlier backend rendition benchmark measured a different boundary.

**Requirements recorded before the follow-up review.** The current outcomes are in the [review handoff](#phase-2-review-handoff).

| Task                  | Remaining requirement                                                                                                                                                                                                                                                                                                                                                                                            |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `P2-031`              | `AppearanceSettings` has a frame thumbnail span, while each decoration radio contains its label, description, status and check icon. The decoration choice needs an approved thumbnail surface to display its image as an option.                                                                                                                                                                                |
| `P2-034`, `P2-034.T1` | `CommunityDiscussion` renders the author photo and frame in each existing avatar slot. The Work and Chapter cards need a responsive, non-interactive perimeter layer for the author's decoration. The settings comment preview needs the same capability. Its existing tone styles can reflect the selected design's palette. The decoration image and its short, long and narrow-screen assertions remain open. |
| `P2-035.A1`           | `AccessibleNavbar` and `WorkspaceNotifications` retain the grant's historical name and communicate its current unavailability. Both rows need an approved historical image slot and a safe destination for a revoked grant. The notification contract returns the historical label and kind with a null destination after revocation.                                                                            |
| `P2-037`              | `DashboardOverview` shows the real counts and uses the permitted empty-reading correction. The two metric descriptions and the gifts panel still say the data is unavailable. Those three existing strings need owner approval for factual copy changes.                                                                                                                                                         |
| `P2-038`              | The account and library checks ran independently. Full regression acceptance depends on the open discussion decoration and dashboard work. Bookmark removal and rating replacement passed. Rating deletion has no existing control or mounted personal API. The old gift and bell fixtures have zero production imports in these surfaces.                                                                       |
| `P2-039`              | The current image measurements cover the avatar, frame and visible frame options. Complete the integrated decoration measurements after approval for its image surfaces.                                                                                                                                                                                                                                         |
| `P2-040`              | The starter owner and two readers exercised real grants, selection, reload and revocation. Final acceptance depends on the open visual and behavioral requirements above.                                                                                                                                                                                                                                        |

Engineering review applied F05, F20–F21 and F24–F25 to versioned commands, stale responses, scoped caches and protected image transfers. F02 and F28–F31 covered the existing feedback surfaces, focus, artwork fallback, route smoke and Chrome evidence. The open requirements above keep product acceptance pending.

The frontend diff retains the existing stylesheets, route and navigation structure, control placement and inline style rules. The only static copy edit is the allowed empty-reading correction. The new images occupy existing identity and frame-thumbnail slots. The browser harness and evidence are under `/private/tmp/fury-phase-two-frontend.d8lLin`. The isolated run used `bash /private/tmp/fury-phase-two-frontend.d8lLin/run-integrated.sh focused` with the OrbStack Docker socket, a production web bundle, compiled API in the test environment and raised disposable login limits for repeated contexts.

</details>

<a id="phase-2-review-handoff"></a>

<details>
<summary>Phase 2 review repairs and development verification</summary>

**Development site.** The running development web uses `http://localhost:3000`, its API uses `http://localhost:4000/api/v1`, and the API uses `localhost:5432/fury_turbo` in schema `public`.

| Authenticated request on development                         | Before migration | After migration |
| ------------------------------------------------------------ | ---------------: | --------------: |
| `GET /users/me/appearance`                                   |              500 |             200 |
| `GET /users/me/appearance/inventory?kind=avatar_frame`       |              500 |             200 |
| `GET /users/me/appearance/inventory?kind=comment_decoration` |              500 |             200 |

Both selectors showed their load-error message before the migration. PostgreSQL lacked `account_avatar_bindings` and `account_appearance_slots`. The shared appearance read and both inventory reads depend on that schema. The before and after HTTP captures used the configured development seed account, which rendered its two empty states after the migration.

A private logical backup was restored into a separate PostgreSQL container. The rehearsal and development deployment ran the same three migrations, `20261128020000_account_avatar_binding`, `20261128030000_account_appearance_slots`, and `20261128040000_notification_delivery_snapshot`. The two ledgers matched their expected checksums, including the historical migration. Record fingerprints matched before and after for two users, eleven media assets, eight designs, eight grants and eight notices. Repeating the deploy reported zero pending migrations. The development appearance services returned four available frames and four available decorations for the named owner. All eight associated thumbnails decoded at nonzero dimensions. The authenticated owner browser check is pending sign-in. The service and asset checks establish the owner data on development. The disposable browser captures establish the Settings rendering.

**Disposable verification.**

| Finding                          | Passing evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Latest frame survives navigation | Chrome delayed the first response after the database committed it. The second radio choice stayed queued while Settings unmounted. After the response arrived, an independent signed-in context read and displayed the second frame. The app-level writer is scoped to the account and session generation. [Autosave tests](apps/web/src/features/account/components/AppearanceSettings/appearance-autosave.test.tsx)                                                                                                                                                                                                         |
| Comment and preview artwork      | Settings loaded design thumbnails and the preview perimeter. Chrome decoded the author artwork on short Work and long Chapter comments. A screenshot comparison with the border artwork disabled found 6,350 changed pixels on desktop Work, 3,094 on mobile Work and 3,851 on mobile Chapter along the borders and zero changed center pixels. The long mobile comment retained working like controls. Revocation removed the decoration and left the valid frame visible. The stylesheets and existing controls stayed in place. [Discussion tests](apps/web/src/features/community/components/comment-appearance.test.tsx) |
| Notification links and history   | Both bells scrolled to the selected Settings section and marked it active, including notices already read. Revoked notices retained their label, thumbnail and Settings link, with current availability shown alongside. Express refused guest and cross-account artwork reads. The recipient received the same recorded image bytes after revocation, and the equip command still rejected the revoked design. The withdrawn Chapter destination stayed unavailable. [Bell tests](apps/web/src/components/workspace/notification-sync.test.tsx) · [Express artwork tests](apps/api/src/appearance-media.integration.test.ts) |
| Dashboard copy and ring          | The three descriptions were corrected in their existing positions. Chrome matched the counts to the API for an empty account and an account with a grant. The existing frame-ring styling variables still derive from an eligible design's accent. [Dashboard tests](apps/web/src/features/workspace/components/DashboardOverview/DashboardOverview.test.tsx)                                                                                                                                                                                                                                                                 |
| Account and library              | The affected PostgreSQL suites passed. Bookmark removal retains the rating and progress. Editing a rating updates the existing rating. Rating deletion remains outside the current control and API surface. [Library HTTP tests](apps/api/src/library.integration.test.ts)                                                                                                                                                                                                                                                                                                                                                    |

**Decoration performance.** Each profile contains three first Settings navigations from fresh Chrome contexts and three repeat navigations in the same contexts. Chrome used DPR 1, unthrottled loopback and a disabled HTTP cache. The disk cache for generated renditions remained available. The fixture first displayed the worn avatar and frame, then scrolled to the decoration preview and a visible choice. The times include the scripted scroll and the relevant decode. Counts and bytes include the appearance-rendition requests captured through that sequence. Option bytes exclude the selected thumbnail shared with the workspace sidebar.

| Viewport   | Avatar median, cold / repeat (ms) | Decoration median, cold / repeat (ms) | Option bytes | All rendition bytes | Rendition requests | Duplicate URLs | Layout shift, cold / repeat median |
| ---------- | --------------------------------: | ------------------------------------: | -----------: | ------------------: | -----------------: | -------------: | ---------------------------------: |
| 1440 × 900 |                     1,427 / 1,407 |                         1,475 / 1,466 |       88,687 |             143,654 |                 11 |              0 |                    0.0004 / 0.0005 |
| 390 × 844  |                     1,380 / 1,391 |                         1,429 / 1,445 |       29,520 |              84,487 |                  8 |              0 |                    0.0026 / 0.0026 |

The previous frame-only trace used the same viewport and loopback settings. Its first and repeat avatar figures were 1,468 and 1,493 ms on desktop and 1,459 and 1,523 ms on mobile. The new sequence also visits the decoration preview and choice. The previous frontend produced no decoration paint timestamp. A separate throttled mobile check confirmed that both worn avatar and frame reads started before a visible decoration option, with the picker available. Trace URLs showed derived renditions only, and the shared-resource regression continues to verify cleanup on logout.

**Commands and results.**

| Command                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Result                                                                                                                          |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm db:migrate:deploy`                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Three migrations on the disposable restore, then the same three on development. A repeat on each found zero pending migrations. |
| `pnpm --filter @fury/web test`                                                                                                                                                                                                                                                                                                                                                                                                                                           | 1,208 passed across 120 files.                                                                                                  |
| `pnpm --filter @fury/api test:integration src/appearance-media.integration.test.ts src/notifications.integration.test.ts src/modules/appearance/selection.integration.test.ts src/modules/notifications/chapter-notification.integration.test.ts src/modules/community/community-read.integration.test.ts src/modules/auth/auth.service.integration.test.ts src/library.integration.test.ts src/modules/library src/modules/reader/reading-progress.integration.test.ts` | 169 passed across ten files. The PostgreSQL driver emitted its existing overlapping-query deprecation warning.                  |
| `pnpm --filter @fury/api test src/infrastructure/openapi` and `pnpm --filter @fury/contracts test`                                                                                                                                                                                                                                                                                                                                                                       | 25 OpenAPI tests and 256 contract tests passed.                                                                                 |
| `pnpm check-types --force`, `pnpm lint --force`, `pnpm format:check`, and `git diff --check`                                                                                                                                                                                                                                                                                                                                                                             | Passed. Lint emitted the existing public-catalog image warning.                                                                 |
| `pnpm exec turbo run build --filter=@fury/api --filter=@fury/web` and `pnpm test:web-routes http://localhost:31819 p08-proof-manga`                                                                                                                                                                                                                                                                                                                                      | Production build passed. The smoke test passed 40 existing routes and the 404 fallback against disposable PostgreSQL.           |

The private local evidence directory is `/private/tmp/fury-phase-two-review.BxD5n4`. It contains the backup and rehearsal ledger, status-only development captures, screenshots and traces, and the disposable runner invoked with `bash /private/tmp/fury-phase-two-review.BxD5n4/run-disposable.sh focused`. The browser stack used the OrbStack socket and fresh PostgreSQL.

**Rating scope.** `PLAN.md` specifies one editable rating per Work and account and independent bookmark removal. The accepted library specification explicitly excludes standalone rating deletion, and the Phase 2 review found no later owner decision superseding that exclusion. `P2-038.A2` covers replacement of the existing rating and preservation of both rating and progress after bookmark removal. [Phase plan](PLAN.md) · [Library specification](specs/008-bookmarks-ratings-library/spec.md)

</details>

<details>
<summary>Phase 2 review corrections and final verification</summary>

- **Gift history.** The API resolves each page’s current availability in one recipient-scoped grant lookup keyed by distinct design IDs and applies the same design and artwork eligibility rule as inventory. Two new HTTP tests reproduced the stale entry before the fix. They now pass for frames and decorations from first grant through final revocation, including an independent reader holding the same design and a different one. The original record retains its ID, title, creation and read timestamps, thumbnail bytes and Settings link. Chrome confirmed both entries in both bells after regrant and after final revocation, including their historical images and keyboard navigation to the correct Settings section. [Notifications queries](apps/api/src/modules/notifications/notification.queries.ts) · [HTTP regressions](apps/api/src/appearance-media.integration.test.ts)
- **Reader quotas.** The accepted limits are 60 progress saves and 30 Chapter opens per account per minute. At the prior higher values, requests 61 and 31 reached the write handlers and returned `200` and `201`. Both now return `429` with a positive `Retry-After` and no database write. The same valid command from a second account on the same IP succeeds. The general, upload, community and authentication quotas retain their separate settings. [Accepted reader evidence](specs/007-protected-readers-progress/evidence.md) · [HTTP boundary tests](apps/api/src/modules/reader/reader.integration.test.ts)
- **Appearance.** In Chrome at 1440 × 900 and 390 × 844, a persisted purple accent drove the frame border and the stylesheet supplied its original red ring. The default preview had its existing neutral border and no colored ring. The decoded overlay, circular geometry and RTL layout were verified on both viewports. Delaying the first confirmed selection response, choosing a second frame and leaving Settings still persisted the second frame in an independent signed-in mobile context. Decoration rendered on Work and Chapter comment perimeters. Revocation cleared the decoration while retaining the valid frame. [Appearance Settings regression](apps/web/src/features/account/components/AppearanceSettings/AppearanceSettings.test.tsx)
- **`P2-038` complete.** The prior disposable Chrome run covered the profile and account recovery/session journeys above. The current full integration suite reverified account and library behavior. The fresh disposable Chrome run replaced a score of two with four, retained one rating after bookmark removal, and read the same saved progress from an independent mobile context. The subscriber received a Chapter notice and the bookmarked Work showed an unavailable state after withdrawal. A source search found no production imports of the superseded gift or bell fixtures. [Library regressions](apps/api/src/library.integration.test.ts)
- **Earlier `P2-040` run.** Disposable Chrome covered two readers with different grants, saved appearance, Work and Chapter artwork, independent revocation, publication and grant notices, and resume in a separate mobile browser context. The development API readiness and Settings route returned HTTP `200`. That run used disposable accounts for every mutation and had no access to the named owner’s existing session. The owner’s earlier review and the current first-load results are recorded below.

| Check                               | Observed result                                                                                                                                                              |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Affected API and web tests          | 83 API tests across 7 files and 11 web tests across 4 files passed. The four new or strengthened HTTP cases reproduced both findings before the fix.                         |
| Full API integration and web suites | 501 API tests across 46 files and 1,209 web tests across 120 files passed. The existing PostgreSQL driver deprecation and jsdom navigation messages remained.                |
| Type, lint, format and diff         | `pnpm check-types --force`, `pnpm lint --force`, `pnpm format:check` and `git diff --check` passed. Lint retained the existing public catalog `<img>` warning.               |
| Build and browser                   | The API and web production build and `pnpm verify:build-output` passed. Route smoke passed 40 existing routes and the 404 fallback. Eight disposable Chrome journeys passed. |

The current logs, screenshots and disposable runner are under `/private/tmp/fury-phase-two-final.K8fqN2`.

</details>

<details>
<summary>Phase 2 first-load appearance and dashboard acceptance</summary>

**Reproduction and repair.** The previous DPR 2 probe, rerun against a build from the current checkout with fresh disposable storage, reproduced three real `503 MEDIA_PROCESSING_BUSY` replies. Two decoration thumbnails and the Sakura preview were blank until reload. `ImageProcessor` rejects work beyond its two active jobs. The rendition route sends the standard JSON error envelope, and the web binary adapter preserves `503` and `MEDIA_PROCESSING_BUSY` from the Blob. The old shared loader settled on the empty fallback after that first response. It now keeps the resource pending and retries that exact error up to four times, at 250, 500, 1,000 and 2,000 ms plus a 0–119 ms stagger. Each scoped resource shares one live request or timer and releases its request, timer and object URL when its last consumer leaves or the session changes. Other errors and a spent retry budget use the existing fallback. The visibility and worn-image priority gates stay in their existing presentation owners. [Image processor](apps/api/src/infrastructure/media/image-processor.ts) · [Binary adapter](apps/web/src/features/media/api/media.api.ts) · [Shared loader](apps/web/src/features/media/hooks/use-appearance-resource.ts) · [Regression tests](apps/web/src/features/media/hooks/appearance-resources.test.tsx)

**First Settings visit.** Chrome used a compiled checkout, disposable PostgreSQL and separate disposable media storage per run. The runner removed only derived starter files from each new storage root and asserted zero cached renditions immediately before browser sign-in. The disposable reader had four frames, four decorations and both Sakura selections. All eight images decoded with nonzero dimensions after scrolling during one Settings visit in every run. The Sakura preview decoded to 640 × 360. Pixel comparisons found artwork on the perimeter and zero changed pixels in the readable center. Each `503` shown below was followed by `200` for the same URL and rendition parameters.

| Chrome at DPR 2                                    | Busy responses recovered | Sakura preview pixels changed at perimeter / center |
| -------------------------------------------------- | -----------------------: | --------------------------------------------------: |
| Desktop 1440 × 1000, real contention               |                        4 |                                          27,569 / 0 |
| Mobile 390 × 844, real contention                  |                        3 |                                          17,657 / 0 |
| Desktop 1440 × 1000, one injected preview response |  5, including 1 injected |                                          27,569 / 0 |
| Mobile 390 × 844, one injected preview response    |  4, including 1 injected |                                          17,657 / 0 |

The real desktop Sakura preview returned `503` at 1,411 ms in the trace. Its retry began at 1,671 ms and returned `200` at 1,719 ms. The deterministic runs returned the same JSON envelope once for that preview and let its retry reach the compiled API. The injected preview recovered in 501 ms on desktop and 508 ms on mobile. The screenshots, request sequences and scripts are under `/private/tmp/fury-phase2-first-load.sr9CVI/after/`. Each viewport and mode has `*-requests.json`, `*-results.json` and screenshots for the two groups and preview.

| Command                                                                                                                     | Observed result                                                                                                                                                                                                                                                                          |
| --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm --filter @fury/web test src/features/media/hooks/appearance-resources.test.tsx`                                       | 11 passed. Before the repair, five cases failed while the transport assertion confirmed the safe status and code. The passing cases cover automatic recovery, staggered retry exhaustion, permanent failures, a shared surviving consumer, and unmount or session change during backoff. |
| `pnpm --filter @fury/web test`                                                                                              | 1,219 passed across 120 files. The existing jsdom navigation message remained.                                                                                                                                                                                                           |
| `pnpm check-types --force`, `pnpm lint --force`, `pnpm format:check`, `git diff --check`                                    | Passed. Lint retained the existing public catalog `<img>` warning. The source comparison confirmed the scope of the repair was the appearance hook, its tests and this evidence.                                                                                                         |
| `pnpm exec turbo run build --filter=@fury/api --filter=@fury/web --force` and `pnpm verify:build-output`                    | All four production build tasks passed in the isolated checkout. The output check found all six required artifacts and zero test artifacts. The API and its capacity limit were unchanged for this repair.                                                                               |
| `bash after/run-cold.sh focused` with `FURY_BROWSER_PROFILE=desktop` or `mobile` and `FURY_BROWSER_MODE=cold` or `injected` | Four first-visit runs passed, each with its own database and media root. The earlier reproduction is in `before/browser.log`.                                                                                                                                                            |
| `bash after/integrated/run.sh focused`                                                                                      | Eight disposable Chrome journeys passed on the fixed build, covering the two readers, current appearance, delayed selection, Work and Chapter comments, revocation, both bells, publication and library resume in an independent mobile context.                                         |

**`P2-040` complete.** The previous review verified on the named owner’s development account that all four frame and four decoration images loaded and the saved Sakura choices survived refresh. This run reused that owner evidence and left the development database, media and account untouched. Current disposable browser results cover the remaining first-load issue and corroborate the other dashboard journeys. The admin dashboard accepted under `P1-062` and the user dashboard have both reached their exits. Public layout and data acceptance remains the separate [Phase 3 entry brief](#phase-3).

</details>

<a id="phase-3"></a>

## Phase 3 — Home

Serve the approved home layout with real featured Works, categories, releases, suggestions, seven-day ranking and the maintained community destination. Reconfirm the public UI with the owner after both dashboards finish.

**Entry** · Completed `P2-040`.  
**Existing owners** · [home entry](apps/web/src/app/page.tsx) · [PublicHome](apps/web/src/features/home/components/PublicHome.tsx) · [catalog service](apps/api/src/modules/content/public-content.service.ts) · [public Work image](apps/web/src/features/public-catalog/components/PublicWorkImage.tsx)

### Backend · home data

- [x] `P3-001` **Match the revised home brief to current data.** At public-page re-intake, compare the owner’s latest home with PublicHome and getCatalogHome. List each approved section, response field, link destination and empty-state behavior. Capture existing desktop/mobile views before edits.
      **Depends on** phase entry. **Verify** Every approved section maps to a known field or one named gap. An undecided new section stays pending for owner input.

- [x] `P3-002` **Verify featured Works and shortcuts.** Reuse featured positions and the enabled-category query already used by getCatalogHome. Keep server order deterministic and respect current publication predicates.
      **Depends on** `P3-001`. **Verify** Reorder two eligible featured Works and disable a category in disposable data. Home returns the new order and excludes that category.

- [x] `P3-003` **Verify releases and suggestions.** Trace latest releases to actual published Chapters and suggestions to eligible Works in enabled categories. Retain bounded reads. If the accepted screen needs more rows, change the owning bound once and test it.
      **Depends on** `P3-001`. **Verify** Withdraw a Chapter and disable a populated category. The corresponding release/group disappears without hiding other valid groups.

- [x] `P3-004` **Expose the shared trending result.** Add the phase 1 seven-day ranking to the public home contract/mapper. Apply the public Work projection without exposing admin counts or viewer identity. Use the same clock window, eligibility and tie rules.
      **Depends on** `P3-001`. **Verify** A fixed-clock public response returns the eligible ranked IDs in the same order as admin. Excluded titles and zero-data placeholders stay out.

  - [x] `P3-004.T1` **Write automated tests.** Create `apps/api/src/modules/content/home-trending.integration.test.ts`. Serve a mixed published/withdrawn ranking and a genuine empty window through the home read. Assert shared order, bounded output and public-only fields.

- [x] `P3-005` **Verify the community destination.** Trace the existing server-owned COMMUNITY_URL into the home input. Validate the accepted external destination and the current absent-link fallback. Obtain the owner’s final URL when required for launch.
      **Depends on** `P3-001`. **Verify** Test configured and absent values. Neither state fabricates membership counts or renders an unusable join action.

- [x] `P3-006` **Admit the home backend.** Exercise the home response through the credential-free catalog boundary with populated, empty and withdrawn cases. Verify strict schemas, bounded results and no personalized fields.
      **Depends on** all preceding backend tasks. **Verify** Record the real API responses and tests for each home section, including an empty trending list. Frontend integration can start.

### Connect existing frontend · home

- [x] `P3-007` **Connect the revised hero and shortcuts.** Read the validated server home response for the approved hero and category links. Preserve the selected design, editorial order, canonical slugs and keyboard navigation.
      **Depends on** `P3-006`. **Verify** The first eligible title uses its actual cover and destination. Category shortcuts lead to the matching filtered list after reload.

- [x] `P3-008` **Connect releases and suggestions.** Bind approved home sections to the existing response groups. Keep recoverable transport failure separate from empty sections and maintain the current publication-linked destinations.
      **Depends on** `P3-006`. **Verify** Open a release and a suggested title. Each links to its intended Work/Chapter surface. With an empty group the remaining page is usable.

- [x] `P3-009` **Connect trending and community.** Render ranked public Works in the approved placement and connect the validated community link. Keep ad loading deferred until phase 8.
      **Depends on** `P3-006`. **Verify** Create eligible opens in disposable data and refresh. Ranking changes as expected. Remove the community URL and check the existing fallback.

  - [x] `P3-009.T1` **Write automated tests.** Extend `apps/web/src/features/home/components/public-home.test.tsx`. Render real response shapes for ranked/empty sections and present/absent community URL. Assert correct destinations, editorial order and no simulated engagement.

- [x] `P3-010` **Prioritize the first visible home artwork.** Use PublicWorkImage’s existing eager mode selectively for the measured above-fold image. Leave offscreen covers under its visibility-driven loader and preserve focus, retry and reduced motion. Avoid preloading every carousel slide.
      **Depends on** `P3-007`, `P3-008`, `P3-009`. **Verify** On a throttled mobile trace the visible hero starts early and offscreen cards do not request all originals at mount. Compare candidate counts and first-image time on the same viewport.

  - [x] `P3-010.A1` **Decide whether catalog cover renditions are required.** Record bytes and useful first image for actual home/catalog covers on the approved viewport, with the existing visibility scheduling. If measurement demonstrates a need, produce a bounded cover rendition using the existing protected/publication-aware image owner. Preserve stored animation and reduced motion. **Verify** Record the measurement and decision. Where a variant is justified, prove lower measured transfer at the required size, stable layout and immediate publication denial on a new read.

- [x] `P3-011` **Accept home.** Check RTL at narrow/wide sizes, keyboard, empty data, recoverable failure, metadata and links from all real sections. Compare with the agreed visual baseline.
      **Depends on** all preceding phase tasks. **Verify** Record one populated and one empty browser journey, ranking agreement and an image trace. Proceed to categories.

<a id="phase-4"></a>

## Phase 4 — Categories

Keep the approved directory’s ordering, search, pagination and category-filtered destinations aligned with persisted category visibility.

**Entry** · Completed `P3-011`.  
**Existing owners** · [categories entry](apps/web/src/app/categories/page.tsx) · [CategoriesDirectory](apps/web/src/features/categories/components/CategoriesDirectory/CategoriesDirectory.tsx) · [catalog queries](apps/api/src/modules/content/content.queries.ts) · [URL normalization](apps/web/src/features/public-catalog/model/catalog-query.ts)

### Backend · categories

- [ ] `P4-001` **Map the updated directory.** Compare the owner-approved category page with listCatalogCategories, CategoriesDirectory and the q/page contract. Identify exact card fields and whether the approved layout displays a published-Work count.
      **Depends on** phase entry. **Verify** Record mappings for label, destination, order, pagination, optional count and empty state before changing a contract.

- [ ] `P4-002` **Verify enabled ordering and search.** Reuse the category predicates in the content module. Apply search before paging and ensure deterministic position/ID ordering across pages. Align the row and total predicates.
      **Depends on** `P4-001`. **Verify** With disabled categories, tied positions where legal and a search spanning two pages, compare page rows and total to the same eligible dataset.

- [ ] `P4-003` **Verify category counts where displayed.** Follow the existing category projection. If a count is displayed, derive it from current eligible published Works without one query per card. If the revised page omits it, preserve the accepted DTO and document the existing behavior.
      **Depends on** `P4-001`. **Verify** A draft and a withdrawn Work do not contribute to a visible public count. A category without published Works follows the existing directory eligibility rule.

- [ ] `P4-004` **Verify category-to-catalog filtering.** Pass a selected category’s public slug to the canonical catalog predicate. Retain accepted behavior for an unknown or disabled category. Keep internal administrative IDs out of links.
      **Depends on** `P4-002`. **Verify** Pick two categories sharing one Work. Each filter returns only eligible assignments and a disabled category does not expose hidden content.

- [ ] `P4-005` **Admit the directory backend.** Run the actual categories and filtered works reads on empty, populated and boundary pages. Reuse the existing shared pagination and OpenAPI declarations.
      **Depends on** all preceding backend tasks. **Verify** Record the tested request/response examples and evidence that ordering, totals and category destinations agree.

### Connect existing frontend · categories

- [ ] `P4-006` **Bind directory cards and links.** Use the existing server seed and the approved card slots. Build links with the canonical public category helper and preserve Arabic labels and RTL order.
      **Depends on** `P4-005`. **Verify** Open a category on mobile and reload the destination. Its URL and results identify the same category.

- [ ] `P4-007` **Wire search and paging to the URL.** Use normalizeCategorySearch and the existing pagination component. Reset page on a new search and preserve back/forward and direct-entry behavior.
      **Depends on** `P4-005`. **Verify** Search, visit page two, navigate back and paste the URL into a new tab. Query and result state agree each time.

  - [ ] `P4-007.T1` **Write automated tests.** Extend `apps/web/src/features/categories/components/CategoriesDirectory/CategoriesDirectory.test.tsx`. Exercise q/page updates, reload, browser-history restoration and a newly disabled category. Assert canonical link and UI state.

- [ ] `P4-008` **Handle empty and failed categories.** Reuse approved loading/error feedback and retry focus. An empty successful response has its own display and no sample cards. Preserve any accepted stale-data behavior while refreshing.
      **Depends on** `P4-005`. **Verify** Return an empty page, then fail and retry a populated request. The user can distinguish these states and still navigate.

- [ ] `P4-009` **Accept categories.** Change category visibility/order in the admin interface and verify the public page and linked list from a second session. Check canonical metadata and mobile keyboard access.
      **Depends on** all preceding phase tasks. **Verify** Record before/after public results. An enabled category remains navigable, and the changed/disabled category no longer appears incorrectly.

<a id="phase-5"></a>

## Phase 5 — Manga list

Integrate the approved all-work /discover catalog with actual published results and shareable filters. Preserve its six Work types when the public frontend is revised.

**Entry** · Completed `P4-009`.  
**Existing owners** · [discover entry](apps/web/src/app/discover/page.tsx) · [listing](apps/web/src/features/public-catalog/components/PublicCatalogListing.tsx) · [server page loader](apps/web/src/features/public-catalog/api/public-catalog.pages.ts) · [public content schemas](packages/contracts/src/content/content.schema.ts)

### Backend · manga list

- [x] `P5-001` **Preserve the approved catalog scope.** Keep /discover as the canonical searchable catalog with view=all. Include MANGA, MANHWA, MANHUA, COMICS, NOVEL and TEXT_STORY. The dedicated /stories route restricts the same catalog to the two text types. Only a subsequent explicit product decision changes this behavior.
      **Depends on** phase entry. **Verify** The Work-family matrix applies to both result items and totals. The manga label alone cannot change search behavior. **Evidence** The owner requested preservation of the original product scope. Original P05 L371, the all-work contract and the /discover route resolve the scope for all six work types.

- [ ] `P5-002` **Verify the eligibility predicate.** In listCatalogWorks/content queries verify the all-work family predicate. Share the publication/category conditions with the count. Keep the accepted /stories text behavior intact.
      **Depends on** `P5-001`. **Verify** Seed one eligible title per type and one withdrawn title. Compare all returned IDs and totals with the six-type matrix.

- [x] `P5-003` **Verify query normalization.** Check q, category, type, status, sort and page in the shared catalog contract and URL helper. Use accepted bounds and defaults for malformed, repeated or incompatible values.
      **Depends on** `P5-002`. **Verify** Run valid, empty, duplicate and invalid query examples. The normalized URL and actual API params express exactly one accepted selection per field. **Evidence** The shared contracts and four focused web suites were run on the current revision. The catalog URL suite covers valid, repeated, malformed, unsupported, empty and restored query state. See [the tests](apps/web/src/features/public-catalog/model/catalog-query.test.ts).

- [ ] `P5-004` **Verify sorting and pagination.** Reuse the accepted sorting modes, stable ID tie ordering and repeatable-read page/total semantics. Preserve the canonical behavior of empty/out-of-range pages.
      **Depends on** `P5-002`. **Verify** Use tied sort values across two pages. Each eligible Work appears once and the page metadata agrees after withdrawal.

- [ ] `P5-005` **Admit the manga-list backend.** Test the actual catalog API for both default and combined-filter requests in the agreed family scope. Compare its strict parsed response with the expected dataset.
      **Depends on** all preceding backend tasks. **Verify** Archive evidence for the published, filtered, empty and invalid-input cases. Remaining frontend tasks consume this contract.

### Connect existing frontend · manga list

- [ ] `P5-006` **Connect the revised controls.** In the existing /discover page and PublicCatalogListing bind approved controls to the canonical URL query. Reset page when an effective filter changes and preserve shared links and browser history.
      **Depends on** `P5-005`. **Verify** Combine a category, status and sort. Reload and use Back. Selected controls and results match the URL.

- [ ] `P5-007` **Connect cards and canonical destinations.** Use the public listing response, PublicWorkImage and established Work links. Keep responsive image geometry, accessible alt text and visible-first fetching. No per-card detail request is needed for list data.
      **Depends on** `P5-005`. **Verify** Inspect a page of cards on a slow viewport. Offscreen images wait, no per-card detail waterfall occurs and each visible card opens its matching slug.

  - [ ] `P5-007.T1` **Write automated tests.** Extend `apps/web/src/features/public-catalog/components/PublicCatalogListing.test.tsx`. Render mixed eligible work types with combined filters on discover. Assert URL behavior and canonical links, and no per-card detail request merely to display a card.

- [ ] `P5-008` **Connect paging, empty and retry states.** Bind the existing pager to response pagination. Preserve focus after navigation/retry and distinct invalid, empty and transport-error behavior.
      **Depends on** `P5-006`, `P5-007`. **Verify** Clear filters from a zero-result search and visit a boundary page. Reload/retry returns to the intended URL and recoverable position.

- [ ] `P5-009` **Accept the manga list.** Check navigation from navbar/search and categories, SEO behavior on filtered URLs, RTL and keyboard/mobile operation against the revised design.
      **Depends on** all preceding phase tasks. **Verify** Compare type membership and totals with the backend fixture and verify the previous category links still work.

<a id="phase-6"></a>

## Phase 6 — Novels and text stories

Use the same catalog service for the text-only listing, with independent route state, canonical navigation and no illustrated titles in its results.

**Entry** · Completed `P5-009`.  
**Existing owners** · [stories entry](apps/web/src/app/stories/page.tsx) · [public catalog page loader](apps/web/src/features/public-catalog/api/public-catalog.pages.ts) · [catalog URL model](apps/web/src/features/public-catalog/model/catalog-query.ts) · [public catalog service](apps/api/src/modules/content/public-content.service.ts)

### Backend · novels and text stories

- [ ] `P6-001` **Confirm the text-list contract.** Map the approved /stories controls and cards to the current text view of the canonical catalog. Preserve the two accepted text families and existing published-only predicate.
      **Depends on** phase entry. **Verify** An expected-results matrix includes NOVEL and TEXT_STORY, excludes the four illustrated types and names the existing query fields used by this page.

- [ ] `P6-002` **Verify family filtering in the database.** Apply the text-family restriction to both list and total before pagination. An explicit subtype can narrow the text result within its allowed family. Preserve accepted normalization for an incompatible supplied type.
      **Depends on** `P6-001`. **Verify** Mix illustrated and text titles and request each subtype, a conflict and an empty category. Returned items and counts match the same restriction.

- [ ] `P6-003` **Verify shared sorting and URL parsing.** Reuse the catalog parser, page sizes and deterministic sorting. Exercise queries that also work on /discover while keeping the route’s text view fixed.
      **Depends on** `P6-002`. **Verify** The same category/status filter on the two routes yields only text members here. Ties do not duplicate a title on the next page.

- [ ] `P6-004` **Admit the text-list backend.** Run real catalog endpoint checks for a novel, a text story, a withdrawn Work and an illustrated-only category. Update shared schemas/OpenAPI only for a confirmed gap.
      **Depends on** all preceding backend tasks. **Verify** Record the exact expected/actual IDs and total for each case, including successful zero results.

### Connect existing frontend · novels and text stories

- [ ] `P6-005` **Connect the text listing entry.** Use readCatalogPage with the existing text scope and feed the revised /stories page from the server result. Keep independent query identity for text and all-work lists.
      **Depends on** `P6-004`. **Verify** Navigate directly from /discover and back with matching query strings. The text page never flashes a cached illustrated list.

  - [ ] `P6-005.T1` **Write automated tests.** Extend `apps/web/src/features/public-catalog/components/PublicCatalogListing.test.tsx`. Navigate from all Works to the text view with the same query. Assert cache separation, novel and text-story membership, exclusion of illustrated types and correct empty state.

- [ ] `P6-006` **Connect filters and navigation.** Bind approved subtype, search, category, status and sorting controls through the common URL owner. Preserve page reset and browser back/forward behavior.
      **Depends on** `P6-004`. **Verify** Set novel only, change to text stories, share the URL and reload. The URL and visible items keep the selected subtype.

- [ ] `P6-007` **Connect text-work cards and imagery.** Use the public card/image projection and canonical Work slug. Prioritize only visible cover art and retain the fallback when a cover is unavailable.
      **Depends on** `P6-004`. **Verify** Open a novel and a text story from the listing. Their detail links resolve to the correct text works with no illustrated leakage.

- [ ] `P6-008` **Connect pagination and recovery.** Use the existing pager and Arabic feedback, protect keyboard focus and preserve recoverable filters on errors. Handle a genuine empty list when an admin withdraws its last matching title.
      **Depends on** `P6-005`, `P6-006`, `P6-007`. **Verify** Under a failed request, a retry returns to the same filters. A successful empty response offers the approved clearing/navigation behavior.

- [ ] `P6-009` **Accept the text list.** Verify both subtypes, history restoration, text-only empty results, metadata and responsive layout. Compare with the approved all-work scope of /discover.
      **Depends on** all preceding phase tasks. **Verify** Record two distinct text-work browser journeys and the cross-route type exclusion proof.

<a id="phase-7"></a>

## Phase 7 — Individual Works and Chapters

Integrate the updated illustrated and text Work details, protected readers and discussions. Preserve the working library, progress and moderation operations when their existing behavior already meets its check.

**Entry** · Completed `P6-009`.  
**Existing owners** · [Work routes](apps/web/src/app/story) · [public Work details](apps/web/src/features/public-catalog/components/PublicWorkDetails.tsx) · [reader components](apps/web/src/features/reader/components) · [reader API](apps/api/src/modules/reader) · [library API](apps/api/src/modules/library) · [community API](apps/api/src/modules/community) · [progressive window and budgets](apps/web/src/features/content/model/progressive-images.ts)

### Backend · individual Works and Chapters

- [ ] `P7-001` **Map the revised Work and reader surfaces.** Trace the illustrated and text designs separately to getCatalogDetail, chapter lists, reader content, library, progress and discussion APIs. Keep the public slug and the existing reader’s Chapter-number route distinct from database IDs.
      **Depends on** phase entry. **Verify** Produce one route/operation matrix for guests and verified readers, including the approved location of both discussions and the first/latest/resume controls.

- [ ] `P7-002` **Verify the public Work projection.** Use the existing publication predicate for detail, related Works, cover/background references and metadata. Expose published information only. Preserve the difference between an absent Work and an unavailable backend.
      **Depends on** `P7-001`. **Verify** Request a published, draft and withdrawn Work with and without media. Only the authorized projection and safe public images are returned.

- [ ] `P7-003` **Verify the public Chapter index.** Keep the bounded chapter list, stable numeric ordering, first/latest destinations and direct-entry number validation. Keep public metadata free of protected page bytes or text bodies.
      **Depends on** `P7-001`. **Verify** Use a title with more than one list page, then withdraw a Chapter. The list and first/latest targets agree with eligible records.

- [ ] `P7-004` **Verify protected illustrated delivery.** Follow ReaderContentService and the existing authorized binary path for each illustrated page. Retain class-specific limits, private/no-store behavior and intrinsic geometry. Recheck access before bytes are returned.
      **Depends on** `P7-001`. **Verify** Try the same page as guest, eligible reader and suspended reader. After withdrawal an old selector cannot fetch new protected bytes.

- [ ] `P7-005` **Verify protected text delivery.** Read structured text from the active published Chapter and use the accepted sanitization/structure contract. Preserve available reader settings and avoid embedding protected text into public detail or metadata.
      **Depends on** `P7-001`. **Verify** A text Chapter renders its accepted blocks only to an eligible reader. Wrong work/chapter pairs, withdrawn text and anonymous reads return safe outcomes.

- [ ] `P7-006` **Verify personal library actions.** Reuse existing bookmark and rating target-state commands scoped to the signed-in reader. Preserve availability semantics independently from progress and the public aggregate where supplied.
      **Depends on** `P7-001`. **Verify** Two readers choose different ratings and only one bookmarks. Reload each user’s list and verify independent values and the aggregate policy.

- [ ] `P7-007` **Verify resume and open identities.** Reuse ReadingProgressService and ChapterOpensService. Preserve server-generated ordering, canonical resume and one deliberate open per visit identity. Reader refresh or retry must not synthesize ranking events.
      **Depends on** `P7-001`. **Verify** Retry a visit and a progress write, then resume from a second browser. The same Chapter/position is returned and the repeated visit counts once.

  - [ ] `P7-007.A1` **Verify the 75 percent completion boundary.** Exercise saved page index for illustrated content and saved block/paragraph for text. Check 74 percent, exactly 75 percent, a retry and later resume. Keep completion in the progress model and maintain one canonical position across Work, library and dashboard. **Verify** The 75 percent transition persists only reading completion. Prefetch, retry and scrolling never grant a reward or trigger advertising. The separate deliberate open has one persisted identity.
  - [ ] `P7-007.T1` **Write automated tests.** Extend `apps/api/src/modules/reader/reading-progress.integration.test.ts`. Check positions just below and at 75 percent, repeated updates, and a retry of the same visit. Assert completion changes only progress, deduplicates repeated writes and creates no extra open or reward.

- [ ] `P7-008` **Verify Work versus Chapter discussions.** Recheck public/viewer reads, command receipts and appearance projections from phase 2 in both target contexts. Preserve the original per-target action and moderation rules.
      **Depends on** `P7-001`. **Verify** A comment posted to a Chapter is absent from the Work discussion. Withdraw/hide content and verify both list and decoration delivery follow visibility.

- [ ] `P7-009` **Verify public metadata and sitemap.** Use the existing SEO helpers and public-only sitemap. Preserve canonical slugs and omit protected content, draft and withdrawn Works as required by their current contracts.
      **Depends on** `P7-002`, `P7-003`. **Verify** Compare metadata and sitemap before/after withdrawing a Work. The protected reader body, individual account appearance and viewer state are absent.

  - [ ] `P7-009.A1` **Check the full public indexing contract.** Read unique titles/descriptions, canonical Work URL and Open Graph title/description/cover. Verify sitemap inclusion and actual robots rules. Filtered catalog URLs stay shareable and canonicalize to the unfiltered route. Include home, unfiltered discovery, stories, categories and each eligible canonical Work once, following the accepted P05 policy. Check the final legal copy separately under REL-002. **Verify** Compare public metadata, sitemap and robots after publishing and withdrawing a Work. Auth, workspace, admin, reader and private content stay excluded. Unavailable Work output contains no old preview/metadata.

- [ ] `P7-010` **Admit the Work and reader backend.** Run the existing content, library, reader and community contract/API/DB suites for the approved page mapping. Limit changes to observed requirement gaps identified at re-intake.
      **Depends on** all preceding backend tasks. **Verify** Record both media families, access matrix, progress and moderation readback evidence. Gate changes to the existing frontend on this result.

### Connect existing frontend · individual Works and Chapters

- [ ] `P7-011` **Connect the two Work-detail layouts.** Bind the approved illustrated and text presentations to PublicWorkDetails/their current consumers. Use actual cover/background, title and related items and retain safe public fallback and retry.
      **Depends on** `P7-010`. **Verify** Open both families, then an unavailable slug and a public failure. Correct data, layout and recoverable states appear.

- [ ] `P7-012` **Wire Chapter lists and reading entry points.** Wire first, latest, bounded Chapter selection and canonical resume to the existing URL helpers. Preserve library/dashboard resume destinations established in phase 2.
      **Depends on** `P7-010`. **Verify** Direct-link to a later Chapter, then resume from Work detail, library and dashboard. All three reach the server-selected Chapter/position.

- [ ] `P7-013` **Connect illustrated reader loading.** Preserve use-reader-images and the shared progressive window. Use stored page dimensions to reserve space, prioritize the current page, cancel out-of-window work and retain the established memory/concurrency budgets. Use the numeric limits and protected-browser scenarios in the [original media handoff](#protected-reader-media-handoff).
      **Depends on** `P7-010`. **Verify** Test continuous/single mode, limited bandwidth, retry and reduced motion. Offscreen pages do not start unbounded downloads and stored animation remains intact.

  - [ ] `P7-013.T1` **Write automated tests.** Extend `apps/web/src/features/reader/hooks/use-reader-images.test.tsx`. Exercise normal/constrained windows, cancellations, animated/still selection, visible-first priority and resource disposal. Pair these deterministic checks with real persisted-reader browser measurements.

- [ ] `P7-014` **Connect the structured text reader.** Use the existing text reader and position hooks for accessible reading settings and canonical progress. Preserve scroll/selection recovery on interrupted saves.
      **Depends on** `P7-010`. **Verify** Change a reading setting, save a later position, reopen the Chapter and test a slow response. Only confirmed reading progress is presented as saved.

  - [ ] `P7-014.T1` **Write automated tests.** Extend `apps/web/src/features/reader/hooks/use-reader-progress.test.tsx`. Use a controlled clock and several scroll events. Assert that a burst coalesces into a bounded save, the right page/block is retained and a late reply cannot overwrite the next Chapter.

- [ ] `P7-015` **Connect bookmark and rating controls.** Retain existing actions, actor-scoped hooks, optimistic/confirmed rules and Arabic feedback. Preserve the intended sign-in return path and return focus on retry.
      **Depends on** `P7-010`. **Verify** Guest follows the current sign-in path. Two signed-in readers see independent bookmarks/ratings after reload.

- [ ] `P7-016` **Connect both discussions on the revised pages.** Use CommunityDiscussion with the correct existing target and viewer access. Reuse author decoration and protected display refs from phase 2. Keep moderation, likes and report recovery behaviors intact.
      **Depends on** `P7-010`. **Verify** Use the same author in both contexts, hide one comment and remount the Work after reporting. Appearance and confirmed moderation state follow the right target.

  - [ ] `P7-016.A1` **Exercise the complete flat comment lifecycle.** Use visible Work and Chapter targets. Test 1,000 versus 1,001 characters, author edit, soft delete, like/unlike and a bounded sanitized report. Race duplicate likes and duplicate open reports per user/comment. **Verify** Each mutation respects role and ownership. One like/open report can be active per pair, expired/hidden content stays private, and the revised UI adds no reply, image or spoiler-mask control.
  - [ ] `P7-016.T1` **Write automated tests.** Extend `apps/web/src/features/community/components/community-report-remount.test.tsx` from `P1-058.T1`. Check Work/Chapter target isolation, author appearance, report receipt and recovery on the revised hosts. Keep one logical filing.

- [ ] `P7-017` **Accept Work detail and readers.** Walk illustrated and text journeys from each listing through detail, Chapter, rating/bookmark and return to resume. Check mobile RTL, selectors/focus, reduced motion, image recovery and safe missing/withdrawn states.
      **Depends on** all preceding phase tasks. **Verify** Record two-device resume, a publication change and the actual network trace for a long illustrated Chapter. Reconcile seven-day open counts with the admin/home read.

<a id="phase-8"></a>

## Phase 8 — Advertising last

The Phase 8 exception in Constitution VI (owner decision 2026-12-22)
permits backend-first local advertising preparation before release gates.
Limit changes to existing admin ad controls, feedback, accessibility and
development previews. Home and both catalogs allow one banner, those pages
and Work details allow in-page push, and only catalogs and Work details allow
arrival interstitials and explicit first-party Popunder tests. Exclude every
other surface. Preserve navigation and design. No live delivery is authorized.

This decision supersedes conflicting entry and format restrictions below for local preparation only. Historical release checks remain open.

### Local preparation · 2026-12-22

See the [placement matrix, verification and provider handoff](docs/advertising.md). The original P13 crosswalk is historical. Local preview acceptance does not close deployment tasks.

- [x] Persist all four switches, three banner placements and three intervals, retaining the old Home preference.
- [x] Exercise administrator saves, stale writes, private previews and independent sessions against disposable PostgreSQL.
- [x] Test local banners, floating dismissal, arrival dialog, explicit popup, shared cooldown and both readers on desktop and mobile.
- [x] Verify local production-build suppression with saved switches and development previews enabled on the API.
- [ ] Obtain domain approval and verify real Adsterra zones, Social Bar selection, Popunder behavior and frequency controls.
- [ ] Verify live production delivery, exclusion, provider failure recovery and emergency shutdown.
- [ ] Validate provider-reported impressions and revenue.

**Release entry** · Requires completion of `P7-017`.
**Existing owners** · [current ad configuration](apps/web/src/features/advertising/model/advertising.ts) · [public placements and notice](apps/web/src/features/advertising/components) · [AdminAds](apps/web/src/features/admin/components/AdminAds/AdminAds.tsx) · [admin advertising hook](apps/web/src/features/admin/hooks/use-admin-ad-actions.ts)

### Backend · advertising configuration

- [x] `P8-001` **Map only the approved placements.** Trace AdvertisementSlot, AdBlockNotice, AdminAds and their imports. Map home-banner to home and catalog-banner to /discover and /stories, including desktop/mobile position and current dismissal behavior.
      **Depends on** phase entry. **Verify** Record a placement matrix with zero for every other route family and one maximum on each eligible page.

- [x] `P8-002` **Store enablement with safe defaults.** Add forward DB storage for global/per-placement settings, version and last update. Seed a disabled global state without any active third-party script. Store Home, Manga and Stories switches independently.
      **Depends on** `P8-001`. **Verify** Fresh install and upgrade keep delivery disabled. An unknown placement cannot be created by a setting mutation.

- [ ] `P8-003` **Resolve deployment provider health.** Read approved Adsterra display configuration through the environment/config boundary. Return bounded provider/placement health and safe dimensions to admin. Treat arbitrary HTML/JavaScript as invalid config input.
      **Depends on** `P8-001`. **Verify** Missing config reports unavailable. Responses/logs do not expose private configuration values, tokens or editable script text.

- [x] `P8-004` **Define the admin configuration contract.** Publish strict read and versioned update schemas for the enabled toggles shown by AdminAds, last update and safe provider health. Keep display code/identifiers managed by deployment.
      **Depends on** `P8-002`, `P8-003`. **Verify** Try unknown keys, provider script text and stale version. Only approved switches, bounded minute intervals and confirmed state are accepted.

- [x] `P8-005` **Implement admin read and update.** Use an active-admin check, transaction, stale/conflict handling and CSRF controls. Persist one confirmed version and expose the authoritative change time.
      **Depends on** `P8-004`. **Verify** Two admins change from the same version. One succeeds, one receives the stale outcome, and neither arbitrary code nor partial settings are stored.

  - [x] `P8-005.T1` **Write automated tests.** Create `apps/api/src/advertising.integration.test.ts`. Check active-admin versus forbidden updates, CSRF, racing config versions and safe public/provider-health fields. Missing provider configuration must yield zero effective slots.

- [x] `P8-006` **Compute effective delivery eligibility.** Create one safe decision function over global flag, placement flag, allowed route and provider readiness. Project only required public display configuration. Define the disabled fallback for missing config or service failure.
      **Depends on** `P8-002`, `P8-003`. **Verify** Exercise the full flag matrix for both placements and one excluded route. Disabled or unavailable cases return zero eligible providers/slots.

  - [x] `P8-006.T1` **Write automated tests.** Create `apps/api/src/modules/advertising/delivery-eligibility.test.ts`. Table-test the shared delivery function on both placement keys, excluded routes, provider health and both enablement flags. Assert precisely zero or one eligible slot.

- [ ] `P8-007` **Expose and admit advertising APIs.** Wire the safe public decision and private admin operations to schemas/OpenAPI. Verify public/private field allowlists and role/CSRF cases through Express with real settings storage.
      **Depends on** all preceding backend tasks. **Verify** Record fresh/upgrade, toggles, conflicting update, zero-config fallback and safe responses before connecting any admin or public components.

### Connect existing frontend · admin settings and approved placements

- [x] `P8-008` **Connect AdminAds toggles.** Replace the fixture state in the existing admin hook with real read/update actions. Preserve confirmation, dirty fields and retry/refresh after a conflict.
      **Depends on** `P8-007`. **Verify** Change global and placement switches in admin A. Admin B reloads and sees the same committed state and change time.

- [ ] `P8-009` **Connect admin previews and provider state.** Project safe provider name, health, dimensions and last update in existing previews. Use local presentation for the message/slot preview. Admin preview does not fetch provider or detector scripts.
      **Depends on** `P8-007`. **Verify** Test absent and configured health. Inspect network while opening and dismissing both previews and confirm zero third-party requests.

- [x] `P8-010` **Integrate the home placement.** Only when the authoritative home decision permits, load the display integration at its approved location beside releases on desktop and inline on mobile. Load at most one slot on mount/re-navigation.
      **Depends on** `P8-007`. **Verify** Test home on/off plus missing provider config. Network shows one eligible placement or zero and content remains usable on provider failure.

- [x] `P8-011` **Integrate the catalog placement.** Use separate catalog-banner decisions on /discover and /stories after filters and before results. Keep filters and images functional during slow provider loading and on client navigation.
      **Depends on** `P8-007`. **Verify** Move between lists, change filters and use Back. No page gets duplicate containers or scripts per live placement.

- [ ] `P8-012` **Gate ad-block detection and recovery.** Load detection only after the same eligibility decision. Retain non-modal dismissal, retry and the current session behavior. Handle unknown/error and false positives without affecting access.
      **Depends on** `P8-010`, `P8-011`. **Verify** Simulate allowed, blocked, unknown and provider timeout states. In each one, reading and navigation controls remain usable.

  - [ ] `P8-012.T1` **Write automated tests.** Extend `apps/web/src/features/advertising/components/AdvertisementSlot/AdvertisementSlot.test.tsx`. Exercise globally disabled, placement disabled, allowed, blocked and unknown results. Assert session dismissal, retry and continued content access.

- [ ] `P8-013` **Verify script exclusion.** Inspect real browser network and relevant route bundle/output for the disabled and enabled matrices. Cover Work detail, categories, readers, auth, workspace, support, legal, admin, error and not-found. Check client transitions off an eligible page.
      **Depends on** `P8-008`, `P8-009`, `P8-010`, `P8-011`, `P8-012`. **Verify** Excluded or globally disabled pages execute/load zero provider/detection code. An enabled eligible route loads at most its one approved placement.

  - [ ] `P8-013.T1` **Write automated tests.** Add browser coverage in the proposed `tests/browser/ad-delivery.spec.ts`. Add a route/network regression to the release browser harness. Cover eligible, excluded and globally disabled routes plus navigation away. Count actual provider/detector requests and inspect emitted bundles.

- [ ] `P8-014` **Accept advertising as the final feature.** Exercise both placements, each disabled independently, global disable, malformed configuration and provider failure. Compare actual loaded resources with the stored version and admin state.
      **Depends on** all preceding phase tasks. **Verify** Record passing Arabic responsive/navigation and resource evidence. Advertising is the last implemented feature. Release verification follows as a separate decision.

  - [ ] `P8-014.A1` **Verify approved banner behavior and measurement.** Inspect the real eligible cover placements on desktop/mobile. No automatic refresh, stacking, overlay, popup, popunder, interstitial, reward, threshold or reader trigger. Check that any shown impression/revenue claim requires evidence from the provider. **Verify** Detection failure, dismissal and retry leave navigation, login and reading available. The provider is never called to populate a fake admin preview or vanity metric.

<a id="release-checks"></a>

## Release verification

After the phase 8 exit, verify the full deployed-shape candidate and present the outcome for release approval. This is the original P14 release gate.

**Entry** · Completed `P8-014`.  
**Existing owners** · [original release criteria](PLAN.md) · [backup and restore](docs/operations/media-backup-restore.md) · [Chapter upgrade rehearsal](docs/operations/p04-chapter-upgrade.md) · [testing guide](docs/engineering/testing.md) · [root scripts](package.json)

### Integrated release verification · after the phase 8 exit

- [ ] `REL-001` **Inventory release inputs.** Confirm the owner’s domain, mail configuration, final community destination, ad approval/zones, initial real catalog and artwork, private storage and backup destination. Reference their configuration locations without copying credentials.
      **Depends on** phase entry. **Verify** Record availability and owner for each missing input. Development samples do not count as release inputs.

- [ ] `REL-002` **Review the three legal pages.** At the existing privacy, terms and copyright routes match the published text to the owner-approved final versions, including contact and takedown destinations.
      **Depends on** phase entry. **Verify** Compare the three rendered versions to approved copy and follow their intended contact links.

- [ ] `REL-003` **Rehearse data upgrade and restore.** Use a production-like copy and the existing database/paired-media backup procedure. Rehearse the staged Chapter upgrade, gift drift resolution, rollback, restore and integrity/animation checks.
      **Depends on** phase entry. **Verify** Compare item counts, bindings, grants, history and representative media digests before and after restore. Record the recovery point.

- [ ] `REL-004` **Verify operational boundaries.** On the release candidate verify HTTPS/same-origin proxy, health, real email delivery to a permitted test mailbox, private media, request IDs, redaction, rate limits and cache isolation.
      **Depends on** phase entry. **Verify** Present observed outcomes, configuration version and safe diagnostics. Separate external steps that still require the owner.

- [ ] `REL-005` **Check the shipped interface and fixture imports.** Trace production imports on every shipped route. Check approved design inconsistencies, RTL/mobile, keyboard, focus, reduced motion, inaccessible feedback and broken links. Revisit remaining sample assets and font/image pipeline issues from the original roadmap.
      **Depends on** phase entry. **Verify** Record each material issue at its owning phase. Confirm legitimate test fixtures still work and real pages have no sample-only success.

  - [ ] `REL-005.A1` **Remove the last production fixture paths.** Trace obsolete production fixtures, reset-to-fixture actions, stale types, zero-byte/dead media, placeholder destinations and synthetic counts. Shrink AdminDataProvider as real feature queries take ownership and remove it when its last live consumer is gone. **Verify** Search production imports after a production build. Retain legitimate test assets. Re-run real empty-state journeys without seeded sample successes.
  - [ ] `REL-005.A2` **Audit typography, responsive layout and accessibility.** Recheck the historical design inconsistency report against actual shipped screens, including dark RTL, reader landmarks, contrast, target sizes, keyboard focus, reduced motion and horizontal overflow. Check Google CSS font imports/unmanaged images against the approved framework/design policy. **Verify** Record which historical findings are fixed, open or superseded and close verified material issues. Capture actual desktop/mobile evidence for changed surfaces.

- [ ] `REL-006` **Verify the exact revision.** Run the repository formatting, Prisma, type, lint, unit, disposable integration, build, build-output, route smoke and diff checks from the manifests. Review changed code/tests under the relevant engineering rules.
      **Depends on** phase entry. **Verify** Record exact commands, exit codes, revision, DB baseline and prerequisites. An old or unrelated green suite cannot close the current check.

- [ ] `REL-007` **Walk through cross-product acceptance.** Repeat the original roadmap’s cross-product journeys on the release candidate and close the list item by item. Include admin creation→grant→selection→comment display, support submission→inbox, publication→notice→reader→resume and advertising exclusion. Complete each of the eighteen scenario subtasks below using the same release candidate.
      **Depends on** `REL-001`, `REL-002`, `REL-003`, `REL-004`, `REL-005`, `REL-006`. **Verify** Provide environment-labelled evidence for the original acceptance journeys and known limitations. Update README, PROJECT_REFERENCE and release operations where their instructions have changed.

  - [ ] `REL-007.T1` **Write automated tests.** Add browser coverage in the proposed `tests/browser/cross-product-release.spec.ts`. Persist browser scenarios for the original eighteen journeys using separate guest, reader and admin contexts, real Express and a disposable persisted catalog. Reuse current harness/fixtures where present and record per-scenario outcomes on the release candidate.
  - [ ] `REL-007.J01` **Original journey 1 (L739).** A visitor browses home, searches all work types, filters, refreshes the URL, and opens the intended published work. **Verify** Capture the actual result for this scenario on the release candidate. Reuse setup and assertions from `P3-011`, `P4-009`, `P5-009`, `P6-009`.
  - [ ] `REL-007.J02` **Original journey 2 (L740).** A visitor opening a chapter is sent to login and returns to it after a valid verified login; the visitor never receives chapter content beforehand. **Verify** Capture the actual result for this scenario on the release candidate. Reuse setup and assertions from `P2-038`, `P7-004`, `P7-012`.
  - [ ] `REL-007.J03` **Original journey 3 (L741).** Registration, verification/resend, login, password recovery/change, logout, and logout-all work without phone or Google sign-in. **Verify** Capture the actual result for this scenario on the release candidate. Reuse setup and assertions from `P2-038`.
  - [ ] `REL-007.J04` **Original journey 4 (L742).** A user bookmarks a work, sees it in a new session, removes it independently of rating/progress, and receives new-chapter notifications only while eligible. **Verify** Capture the actual result for this scenario on the release candidate. Reuse setup and assertions from `P2-016`, `P2-038`, `P7-006`.
  - [ ] `REL-007.J05` **Original journey 5 (L743).** A user leaves and resumes illustrated and text chapters near the saved position. **Verify** Capture the actual result for this scenario on the release candidate. Reuse setup and assertions from `P7-012`, `P7-013`, `P7-014`.
  - [ ] `REL-007.J06` **Original journey 6 (L744).** A user creates, edits, soft-deletes, likes, and reports permitted comments; no reply feature exists. **Verify** Capture the actual result for this scenario on the release candidate. Reuse setup and assertions from `P1-058`, `P7-008`, `P7-016`.
  - [ ] `REL-007.J07` **Original journey 7 (L745).** A user creates and updates one integer five-star rating and aggregates remain correct. **Verify** Capture the actual result for this scenario on the release candidate. Reuse setup and assertions from `P7-006`, `P7-015`.
  - [ ] `REL-007.J08` **Original journey 8 (L746).** An admin creates/publishes illustrated and text works/chapters; public visibility follows state. **Verify** Capture the actual result for this scenario on the release candidate. Reuse setup and assertions from `P1-059`, `P1-060`.
  - [ ] `REL-007.J09` **Original journey 9 (L747).** An admin unpublishes, archives, and restores content without hard deletion or public leakage. **Verify** Capture the actual result for this scenario on the release candidate. Reuse setup and assertions from `P1-059`, `P1-060`, `P7-002`.
  - [ ] `REL-007.J10` **Original journey 10 (L748).** An admin suspends a user and login, refresh, and protected API actions stop while user records remain. **Verify** Capture the actual result for this scenario on the release candidate. Reuse setup and assertions from `P1-031`, `P1-032`, `P1-055`.
  - [ ] `REL-007.J11` **Original journey 11 (L749).** An admin creates both gift types, grants individually/in bulk, prevents duplicates, revokes a grant, and disables a design. **Verify** Capture the actual result for this scenario on the release candidate. Reuse setup and assertions from `P1-050`, `P1-051`, `P1-052`, `P1-053`.
  - [ ] `REL-007.J12` **Original journey 12 (L750).** A user receives a gift notification and can select only owned active appearance assets. **Verify** Capture the actual result for this scenario on the release candidate. Reuse setup and assertions from `P2-029`, `P2-034`, `P2-036`.
  - [ ] `REL-007.J13` **Original journey 13 (L751).** Visitor and signed-in contact/issue submissions reach the inbox and can be resolved/archived. **Verify** Capture the actual result for this scenario on the release candidate. Reuse setup and assertions from `P1-056`, `P1-057`.
  - [ ] `REL-007.J14` **Original journey 14 (L752).** An eligible page shows at most one configured banner; every excluded route loads none. **Verify** Capture the actual result for this scenario on the release candidate. Reuse setup and assertions from `P8-010`, `P8-011`, `P8-013`.
  - [ ] `REL-007.J15` **Original journey 15 (L753).** Ad blocking shows a non-modal request while browsing, login, and reading remain available. **Verify** Capture the actual result for this scenario on the release candidate. Reuse setup and assertions from `P8-012`.
  - [ ] `REL-007.J16` **Original journey 16 (L754).** No admin can edit arbitrary provider scripts or configure points, intrusive ads, or reader ads. **Verify** Capture the actual result for this scenario on the release candidate. Reuse setup and assertions from `P8-004`, `P8-009`.
  - [ ] `REL-007.J17` **Original journey 17 (L755).** Draft, archived, protected, private, token, hash, and secret data is absent from public responses and logs. **Verify** Capture the actual result for this scenario on the release candidate. Reuse setup and assertions from `P7-009`, `REL-004`.
  - [ ] `REL-007.J18` **Original journey 18 (L756).** Loading, empty, recoverable error, unavailable, forbidden, and not-found states work in Arabic RTL on keyboard and mobile. **Verify** Capture the actual result for this scenario on the release candidate. Reuse setup and assertions from `REL-005`.

- [ ] `REL-008` **Record the release decision.** Collect revision, migration versions, rollback point, restore evidence, owner inputs and unresolved limitations. Identify whether overall acceptance can be given by the owner.
      **Depends on** all preceding release checks. **Verify** A reviewer can reproduce the readiness assessment. Any live deployment remains a separately authorized action.

<a id="original-coverage"></a>

## Original roadmap coverage and implementation status

**Fresh checks for this review** · At revision `3bce291`, all nine contract suites passed (210 tests), plus four focused web suites (71 tests) covering URL normalization, reader progress, image scheduling and safe return paths. The development migration ledger was read without writes. Other checked entries use the linked source and prior local evidence. Full integration, fresh browser and deployment verification remain assigned to their gates.

This register covers every build and exit bullet in the fifteen original phase definitions. The line references identify the November 27 checkout of [PLAN.md](PLAN.md), revision `3bce291`. Each row gives the original requirement, its implementation status and the task that owns the remaining work or future regression. A checked original row records established local behavior or documented historical delivery. An open row records a missing part, an outstanding decision, or verification on the actual release environment. The dashboard work above also carries the owner’s newer art, grant and performance requirements.

Use the register for scope and the numbered phase tasks for execution. A previously delivered feature can have an open test on the revised interface. Keep acceptance of a future environment separate from existing local evidence.

| Original scope                                                                                                               | Checked | Open or partial | Current handoff                                                                                                           |
| ---------------------------------------------------------------------------------------------------------------------------- | ------: | --------------: | ------------------------------------------------------------------------------------------------------------------------- |
| [P00 · Repository and Product Alignment](#original-p00--repository-and-product-alignment)                                    |      20 |               0 | Historical alignment delivered.                                                                                           |
| [P01 · Content Domain and Contract Foundation](#original-p01--content-domain-and-contract-foundation)                        |      21 |               0 | Foundation delivered. T004 chronology superseded in the register.                                                         |
| [P02 · Persistent VPS Media Platform](#original-p02--persistent-vps-media-platform)                                          |      15 |               1 | Local private media delivered. Conditional catalog rendition measurement and production restore remain distinct.          |
| [P03 · Persistent Admin Categories and Works](#original-p03--persistent-admin-categories-and-works)                          |      14 |               0 | Category and Work workflows delivered. Recheck the refreshed editors.                                                     |
| [P04 · Persistent Chapter Authoring and Publishing](#original-p04--persistent-chapter-authoring-and-publishing)              |      16 |               0 | Chapter authoring delivered locally. Deployment-specific upgrade proof remains due.                                       |
| [P05 · Public Catalog, Discovery, Work Details, and SEO](#original-p05--public-catalog-discovery-work-details-and-seo)       |      15 |               1 | Seven-day ranking and home binding remain open.                                                                           |
| [P06 · Bookmarks, Ratings, Library, and Dashboard Basics](#original-p06--bookmarks-ratings-library-and-dashboard-basics)     |      12 |               0 | Personal library and baseline dashboard delivered. New cards and regression on the refreshed UI remain scheduled.         |
| [P07 · Protected Readers, Progress, Completion, and Resume](#original-p07--protected-readers-progress-completion-and-resume) |      17 |               0 | Protected readers and progress delivered locally. Recheck redesigned pages and the release environment.                   |
| [P08 · Community and Moderation](#original-p08--community-and-moderation)                                                    |      14 |               0 | One important defect remains outside the baseline bullet totals. P08 T110 and P1-058 own report feedback after a remount. |
| [P09 · In-Site Notifications](#original-p09--in-site-notifications)                                                          |       1 |              11 | Persistent recipient delivery and shared read state remain open.                                                          |
| [P10 · Gifts, Appearance, and Avatar Completion](#original-p10--gifts-appearance-and-avatar-completion)                      |       1 |              15 | Media classes and artwork available. Persisted design/grant/selection and owner provisioning remain open.                 |
| [P11 · Support Inbox and Legal Pages](#original-p11--support-inbox-and-legal-pages)                                          |       0 |              13 | Form persistence, admin inbox and final legal copy remain open.                                                           |
| [P12 · Admin Users, Suspension, Dashboard, and Activity](#original-p12--admin-users-suspension-dashboard-and-activity)       |       0 |              14 | Admin operations, real metrics and cross-domain integration remain open.                                                  |
| [P13 · Approved Display Advertising](#original-p13--approved-display-advertising)                                            |       0 |              14 | Live provider and release verification remain open. See Phase 8 for local status.                                         |
| [P14 · Launch Readiness and Release Approval](#original-p14--launch-readiness-and-release-approval)                          |       0 |              16 | Production-like candidate evidence and owner release decision remain open.                                                |

### Original P00 · Repository and Product Alignment

The historical alignment work is recorded as complete. Current authentication, phone removal and route guards are inherited behavior. [P00 implementation evidence](specs/003-repository-product-alignment/implementation-evidence.md) · [phone migration](packages/database/prisma/migrations/20260923000000_remove_obsolete_phone/migration.sql) · [local closeout](docs/product/legacy-closeout.md)

[Original definition and exit criteria](PLAN.md#p00--repository-and-product-alignment).

**Objective.** Remove contradictions that would pollute later specs and establish an honest, testable baseline.

**Preserve.** Existing auth behavior, transport security, account screens, route designs, client admin/workspace guards, approved ad UI design, and existing tests that still describe approved behavior.

**Out of scope.** New domain entities other than the phone-removal migration; real content APIs; visual redesign.

- [x] L178 · Ratify `.specify/memory/constitution.md` for this monorepo. Include product-source precedence, Arabic/RTL rules, API authorization, forward-only migrations, contract ownership, testing expectations, fixture replacement, and phase stop gates. `REL-005`.
- [x] L179 · Create the first Spec Kit feature using the repository's sequential numbering; do not hand-create conflicting numbers. The historical alignment artifacts exist. The owner now uses direct prompts for all new batches. `REL-005`.
- [x] L180 · Repair the broken references in root `AGENTS.md` or restore the intended referenced documents. Do not leave nonexistent guidance as mandatory instructions. `REL-005`.
- [x] L181 · Add a checked-in implementation-status inventory that maps each fixture/local-state source to its owning roadmap phase. `REL-005`.
- [x] L182 · Remove `phone` from `User`, the safe-user schema, registration/update schemas, API DTO/service/mapper code, seed/test fixtures, and documentation through a new forward Prisma migration. Do not edit the applied initial migration. `P2-038`.
- [x] L183 · Keep registration UI phone-free and update contract tests that currently require optional phone normalization. `P2-038`.
- [x] L184 · Change chapter-number UI to positive integers only; remove the `44.5` example and fractional input step. `P1-060`.
- [x] L185 · Prevent anonymous access to the existing fixture reader immediately by applying the current protected-route behavior to the chapter route. P07 will replace this with real API content authorization. P07 subsequently replaced the temporary fixture guard with authenticated API delivery. `P7-004`, `P7-007`.
- [x] L186 · Ensure no fixture reader claims that completion was persisted when it was only calculated locally. `P7-004`, `P7-007`.
- [x] L187 · Keep the admin layout's `ADMIN` client guard and document the API as the ultimate boundary for future admin mutations. `P1-044`.
- [x] L188 · Make current advertisement placeholders/detection explicitly non-production or disabled until P13 connects deployment configuration. Do not advertise fake provider delivery. `P8-001`.
- [x] L189 · Confirm obsolete product concepts remain absent: points, reward thresholds, intrusive ad types, Google sign-in, comment replies, role editing, and hard-delete content actions. `REL-005`.
- [x] L190 · Re-run the design inconsistency audit against current code and classify each historical item as fixed, still open, or superseded. Do not apply the September 11 report blindly because later commits already changed parts of the frontend. `REL-005`.
- [x] L196 · Spec Kit constitution contains no placeholders and its gates match the repository. `REL-005`.
- [x] L197 · Root instructions contain no broken mandatory documentation links. `REL-005`.
- [x] L198 · `phone` is absent from schema, contracts, API responses, UI form values, OpenAPI, tests, seed logic where applicable, and product documentation. `P2-038`.
- [x] L199 · Chapter fixture content is not available to an anonymous visitor. `P7-004`.
- [x] L200 · Chapter number controls accept only positive integers. `P1-060`.
- [x] L201 · No UI claims a local-only completion/submission/action was persisted. This is the recorded P00 truthfulness check. New dashboard flows must still pass their live integration tests. `REL-005`.
- [x] L202 · Current auth integration tests, contract tests, database tests, web tests, type checks, lint, and build pass after the cleanup. Recorded local checkpoint for that revision. The release revision is checked separately. `REL-006`.

### Original P01 · Content Domain and Contract Foundation

The content foundation is implemented. Historical T004 concerned execution chronology and is explicitly superseded in the closeout register. [Content contract](packages/contracts/src/content/content.schema.ts) · [database invariant tests](packages/database/tests/integration/content-domain.integration.test.ts) · [legacy disposition](docs/product/legacy-closeout.md)

[Original definition and exit criteria](PLAN.md#p01--content-domain-and-contract-foundation).

**Objective.** Add only the shared content foundation needed by the first real vertical slices, without creating empty speculative models for later features.

**Out of scope.** Media upload, bookmarks, ratings, progress, comments, notifications, gifts, support, ads, and full admin/public screen integration.

- [x] L212 · Add Work, Category, WorkCategory, Chapter, and ordered ChapterPage records. `P1-003`, `P1-059`, `P1-060`.
- [x] L213 · Define enums for work type, story status, publication status, and chapter content type. `P1-003`, `P1-059`, `P1-060`.
- [x] L214 · Store structured text chapter content in a validated representation chosen in the phase design. `P1-003`, `P1-059`, `P1-060`.
- [x] L215 · Enforce unique work slug, unique chapter number per work, unique work/category relation, and unique page position per illustrated chapter. `P1-003`, `P1-059`, `P1-060`.
- [x] L216 · Enforce positive integer chapter numbers and consistent publication timestamps/state. `P1-003`, `P1-059`, `P1-060`.
- [x] L217 · Define archive/unpublish/restore semantics without hard delete. `P1-003`, `P1-059`, `P1-060`.
- [x] L221 · Extend `@fury/contracts` with bounded content schemas and shared query primitives. `P1-044`.
- [x] L222 · Add content modules following the existing controller/service/DTO pattern. `P1-044`.
- [x] L223 · Reuse existing pagination, response, validation, error, logging, and OpenAPI infrastructure. `P1-044`.
- [x] L224 · Define reusable query policies so public reads cannot return draft/archived content. `P1-044`.
- [x] L225 · Require authenticated `ADMIN` authorization for management operations. `P1-044`.
- [x] L226 · Define idempotent publication transitions and a durable publication-event identity that P09 can consume. `P2-016`.
- [x] L230 · Replace duplicated frontend-only domain type names with contract-derived types at integration boundaries. `P1-059`, `P5-003`.
- [x] L231 · Resolve current naming drift such as `short-story` versus approved `text-story`, lowercase fixture roles versus contract roles, and URL-derived slugs versus persistent slugs. `P1-059`, `P5-003`.
- [x] L232 · Do not connect full screens yet; provide contract fixtures/test builders only where tests require them. Historical P01 sequencing. Later phases have since connected these screens. `P1-059`, `P5-003`.
- [x] L238 · Fresh migration and upgrade migration tests pass without rewriting authentication history. `P1-003`.
- [x] L239 · Constraints reject duplicate slugs, duplicate chapter numbers, duplicate page positions, fractional/non-positive chapter numbers, and invalid publication state. `P1-003`.
- [x] L240 · Public query services never expose draft or archived content. `P7-002`, `P7-003`.
- [x] L241 · Admin management service tests reject non-admin and suspended users. `P1-044`.
- [x] L242 · OpenAPI and shared schemas match implemented endpoints. `P1-044`.
- [x] L243 · Database inventory tests are updated from “auth only” to the exact approved P01 model inventory. `P1-003`.

### Original P02 · Persistent VPS Media Platform

The six media classes, private persistent storage, validation and existing reference operations have local implementation and restore evidence. The production host and paired restore have their own release checks. [Media record](specs/002-persistent-vps-media/implementation-evidence.md) · [image validation](apps/api/src/infrastructure/media/image-validation.ts) · [paired restore procedure](docs/operations/media-backup-restore.md)

[Original definition and exit criteria](PLAN.md#p02--persistent-vps-media-platform).

**Objective.** Replace URL/sample-image assumptions with one secure, persistent media pipeline.

**Media classes.** Work cover, work background, illustrated chapter page, user avatar, avatar frame, and comment decoration.

**Frontend reuse.** Preserve current cover/banner preview, chapter page order, avatar preview, and gift preview interactions. Replace random sample selection and object-URL-only success with real upload state, progress, validation errors, retry, and persisted identifiers.

**Out of scope.** ZIP imports, scraping, external media libraries, GIF gifts, and text-chapter embedded images.

- [x] L255 · Store files outside replaceable release directories on a configured persistent VPS path. Local persistent-path behavior is evidenced. The production volume remains an owner-provided launch input. `P1-009`, `REL-003`.
- [x] L256 · Validate declared MIME type and decoded content, formats, dimensions, size limits, and transparency where required. `P1-009`, `REL-003`.
- [x] L257 · Generate server-owned file names and stable relative identifiers; never trust original paths or names. `P1-009`, `REL-003`.
- [x] L258 · Block path traversal and executable/malformed content. `P1-009`, `REL-003`.
- [x] L259 · Serve correct content type, caching, content-disposition where applicable, and safe headers. `P1-009`, `REL-003`.
- [ ] L260 · Add optimized variants/thumbnails for catalog assets when the phase plan proves they are needed. Conditional. Measure public catalog covers. The new gift thumbnails do not satisfy this catalog-specific decision. `P3-010`.
- [x] L261 · Track media references before replacement or physical removal. `P1-009`, `P1-010`.
- [x] L262 · Add upload authorization by media class and intended owner/admin workflow. `P1-009`, `P1-010`.
- [x] L263 · Add media directory configuration to `.env.example` without exposing local or production secrets. `P1-009`, `P1-010`.
- [x] L264 · Add database/media backup and restore steps that keep identifiers and files consistent. `REL-003`.
- [x] L272 · Positive and negative upload tests cover every media class. `P1-009`.
- [x] L273 · MIME/extension mismatch, invalid decoded content, oversize/dimension violations, executable content, and path manipulation are rejected. `P1-009`.
- [x] L274 · Authorized files survive application restart and simulated release replacement. Covered in the recorded local rehearsal. Verify the actual deployment storage separately. `REL-003`.
- [x] L275 · Unauthorized upload/replacement/removal fails. `P1-010`.
- [x] L276 · Reference-aware replacement/removal cannot break an active record. `P1-010`.
- [x] L277 · A documented restore test recovers database references and physical media together. The original local rehearsal exists. Repeat on paired deployment data under REL-003. `REL-003`.

### Original P03 · Persistent Admin Categories and Works

Persisted category and Work administration is in the checkout. The refreshed dashboard has its own regression task. [Admin task record](specs/004-admin-categories-works/tasks.md) · [management services](apps/api/src/modules/content) · [local admin/browser evidence](specs/006-public-catalog-discovery-seo/evidence/ui-acceptance.md)

[Original definition and exit criteria](PLAN.md#p03--persistent-admin-categories-and-works).

**Routes.** `/admin/categories`, `/admin/works`, `/admin/works/new`, `/admin/works/[workId]/edit`.

**Objective.** Connect the existing admin visual workflows to real category/work APIs and remove their local sources of truth.

**Reuse.** Admin layout, headers, tables, filters, pagination, status badges, confirmation dialogs, form layout, media previews, and work/category tests where product behavior remains valid.

**Out of scope.** Chapter authoring, public catalog reads, personalized recommendations, and advanced SEO editing.

- [x] L291 · Replace `ADMIN_CATEGORY_FIXTURES` and relevant `AdminDataProvider` work state with React Query reads/mutations. `P1-059`.
- [x] L292 · Category create/edit/search/order/enable/disable and real usage counts. `P1-059`.
- [x] L293 · Prevent destructive deletion of an in-use category; support disable and an explicitly designed merge path only if included in the phase spec. `P1-059`.
- [x] L294 · Work list/search/filter/pagination and create/edit/preview/publish/unpublish/archive/restore. `P1-059`.
- [x] L295 · Persist title, optional alternative title, unique slug, work type, story status, publication state, synopsis, author, optional artist, categories, tags, cover, optional background, featured-home flag/order, and timestamps. `P1-059`.
- [x] L296 · Replace the current derived SEO-preview slug with the persisted slug. `P1-059`.
- [x] L297 · Replace fixed genre constants as the work-category source with real enabled categories. `P1-059`.
- [x] L298 · Validate required metadata and display media before publication. `P1-059`.
- [x] L299 · Remove replaced work/category fixture mutation paths and reset-to-fixtures behavior. `P1-059`.
- [x] L305 · Admin creates, reloads, edits, publishes, unpublishes, archives, and restores illustrated and text works using persisted data. `P1-059`.
- [x] L306 · Category order/enablement persists and in-use protection is enforced server-side. `P1-059`.
- [x] L307 · Duplicate slugs and invalid transitions fail consistently in contract, service, and HTTP integration tests. `P1-059`.
- [x] L308 · Non-admin/suspended callers cannot use management APIs. `P1-059`.
- [x] L309 · No hard-delete control or sample-image cycling remains in the connected workflow. `P1-059`.

### Original P04 · Persistent Chapter Authoring and Publishing

Persisted illustrated/text authoring, publication and saved preview were rehearsed with a representative disposable dataset. Deployment-data, editorial and rollback work remains under release verification. [Chapter evidence](specs/005-admin-chapter-publishing/evidence.md) · [shared renderer](apps/web/src/features/content/components/ChapterContentRenderer.tsx) · [upgrade rehearsal](docs/operations/p04-chapter-upgrade.md)

[Original definition and exit criteria](PLAN.md#p04--persistent-chapter-authoring-and-publishing).

**Routes.** `/admin/works/[workId]/chapters`, `/admin/works/[workId]/chapters/new`, `/admin/works/[workId]/chapters/[chapterId]/edit`.

**Objective.** Connect existing chapter-management designs to persistent, validated illustrated/text content.

**Reuse.** Chapter list/form layout, order controls, preview modal shell, state actions, and confirmation patterns.

- [x] L323 · Replace chapter fixtures and `useAdminWorkActions` chapter state with API queries/mutations. `P1-060`.
- [x] L324 · Derive content type from the parent work; do not allow incompatible manual switching. `P1-060`.
- [x] L325 · Illustrated upload through P02, stable ordering, reorder, replacement, removal, retry, and full preview. The initial UI accepted one file per selection. The Phase 1 repair queues an ordered multi-file selection in the existing Chapter picker. See `P1-060.A1` for end-to-end acceptance.
- [x] L326 · Replace “add random sample page” with actual upload. `P1-060`.
- [x] L327 · Define one structured text format for paragraphs, H2/H3 headings, bold, italic, lists, and sanitized links. `P1-060`.
- [x] L328 · Remove quote/image formats that are outside MVP scope. `P1-060`.
- [x] L329 · Replace the Markdown-like editor/preview split with an editor that writes the canonical structured format. `P1-060`.
- [x] L330 · Use the same core illustrated/text renderer for admin preview and P07 public reading. `P1-060`.
- [x] L331 · Save draft, preview, publish, unpublish, archive, and restore. `P1-060`.
- [x] L332 · Produce an idempotent durable publication event/identity for P09 without sending notifications yet. The durable event exists. Delivery to bookmark recipients belongs to P2-016. `P2-016`.
- [x] L336 · An admin creates and publishes one illustrated and one text chapter, reloads both, and previews exactly what the reader renderer will show. `P1-060`, `P7-005`.
- [x] L337 · Page ordering is stable and duplicate positions cannot commit. `P1-060`, `P7-005`.
- [x] L338 · Text links/content are sanitized and unsupported blocks are rejected. `P1-060`, `P7-005`.
- [x] L339 · Repeating publication does not create duplicate publication events. `P1-060`, `P7-005`.
- [x] L340 · Public query services expose only published chapters under a published work. `P1-060`, `P7-005`.
- [x] L341 · No fractional number, ZIP import, scraping, schedule, volume/season, or hard-delete path exists. `P1-060`, `P7-005`.

### Original P05 · Public Catalog, Discovery, Work Details, and SEO

Home, categories, discovery, stories, Work details and technical SEO have persisted catalog implementations. The seven-day home ranking still needs the admin/public shared query. Page redesign checks remain with their respective phases. [Public catalog evidence](specs/006-public-catalog-discovery-seo/evidence.md) · [catalog service](apps/api/src/modules/content/public-content.service.ts) · [SEO](apps/web/src/features/public-catalog/api/public-catalog.seo.ts)

[Original definition and exit criteria](PLAN.md#p05--public-catalog-discovery-work-details-and-seo).

**Routes.** `/`, `/discover`, `/stories`, `/categories`, `/story/[id]`, public not-found/unavailable states.

**Objective.** Replace all public content fixtures with one published catalog and preserve the approved visual experience.

**Reuse.** Home sections, catalog filters/grids, category directory, work-detail layouts, cards, URL parsers where compatible, navbar search, public loading/error primitives, and current Arabic RTL design.

- [x] L355 · Remove `heroData`, `trendingData`, `latestData`, `suggestionsData`, `discoverData`, `categories`, `storyData`, and `textStories` as production data sources when their route is connected. `P3-001`, `P5-009`, `P7-011`.
- [x] L356 · One catalog query model for all work types; `/stories` applies only the text-work restriction. `P5-003`, `P6-002`.
- [x] L357 · URL-backed query, category, work type, story status, sort, and stable pagination. `P5-003`, `P6-002`.
- [x] L358 · Safe fallback for invalid query values, retry, empty, unavailable, and not-found states. `P5-003`, `P6-002`.
- [ ] L359 · Admin-featured home ordering, enabled-category shortcuts, latest published chapters, category-based suggestions, and seven-day trending based on real chapter opens when available. Featured, categories, releases and suggestions are connected. The seven-day ranking still needs its shared read and home binding. `P1-039`, `P3-004`, `P3-009`.
- [x] L360 · Work detail metadata, published chapters, first/latest actions, similar works, aggregate rating display, and deliberate unavailable behavior. The original P05 detail projection is implemented. P06 supplies the rating aggregate and P07 supplies real reading actions. `P7-002`, `P7-006`, `P7-011`.
- [x] L361 · Hide or clearly defer interactive bookmark/rating/comment controls until their owning phases; never leave a fake active action. This was a staged deferral. P06 and P08 subsequently supplied the active persisted controls. `P7-015`, `P7-016`.
- [x] L362 · Unique metadata, canonical work URL, Open Graph cover data, sitemap, robots exclusions, and controlled catalog query indexing. `P7-009`.
- [x] L363 · Community link comes from maintained configuration, not placeholder copy. The configured link and absent-link fallback exist. Supplying the final community destination is a launch input. `P3-005`.
- [x] L364 · Keep only structural reserved locations for P13 ads; no provider claim is made here. `P8-001`.
- [x] L368 · All owned routes read the API and no connected route imports its former product fixture data. `P3-011`, `P4-009`, `P5-009`, `P6-009`, `P7-009`.
- [x] L369 · The same URL reproduces catalog query state after refresh. `P3-011`, `P4-009`, `P5-009`, `P6-009`, `P7-009`.
- [x] L370 · `/discover` searches all supported work types and `/stories` is only a restricted view. `P3-011`, `P4-009`, `P5-009`, `P6-009`, `P7-009`.
- [x] L371 · Draft/archived data and unpublished chapters do not leak through metadata, responses, sitemap, or similar results. Current binding keeps all six families on /discover and the two text families on /stories. `P3-011`, `P4-009`, `P5-009`, `P6-009`, `P7-009`.
- [x] L372 · Empty home sections are hidden or intentional. `P3-011`, `P4-009`, `P5-009`, `P6-009`, `P7-009`.
- [x] L373 · Public SEO outputs match the approved route inclusion/exclusion policy. `P3-011`, `P4-009`, `P5-009`, `P6-009`, `P7-009`.

### Original P06 · Bookmarks, Ratings, Library, and Dashboard Basics

Bookmarks, independent ratings, personal library and the basic dashboard summary have local evidence. The expanded gifts/unread cards have separate tasks. [Library evidence](specs/008-bookmarks-ratings-library/evidence.md) · [library API/DB tests](apps/api/src/library.integration.test.ts) · [schema](packages/contracts/src/library/library.schema.ts)

[Original definition and exit criteria](PLAN.md#p06--bookmarks-ratings-library-and-dashboard-basics).

**Routes/surfaces.** `/library`, personal sections on `/dashboard`, and bookmark/rating controls on `/story/[id]`.

**Objective.** Deliver the first persistent personal content slice.

**Data/contracts.** Add Bookmark and WorkRating through a forward migration. Enforce one bookmark and one rating per user/work. Ratings are integer 1–5. Bookmark removal must not remove ratings or later progress.

- [x] L387 · Replace `LIBRARY_WORKS` and local removal/undo behavior with server state and real confirmation/recovery behavior. `P2-038`, `P7-006`.
- [x] L388 · Idempotent bookmark creation and removal. `P2-038`, `P7-006`.
- [x] L389 · One editable five-star rating and transactionally correct aggregate/count reads. `P2-038`, `P7-006`.
- [x] L390 · Library search/filter/sort, saved date, latest published chapter, and unavailable saved-work state. `P2-038`, `P7-006`.
- [x] L391 · Preserve bookmarks for works later unpublished/archived without exposing their content. `P2-038`, `P7-006`.
- [x] L392 · Replace dashboard bookmark/rating summary fixtures with real values; progress, gifts, and notifications remain honest empty states until their phases. The basic counts are implemented. Gift and notification totals remain a later integration. `P2-038`, `P7-006`.
- [x] L393 · Keep visitor/pending/suspended restrictions consistent in UI and API. `P2-038`, `P7-006`.
- [x] L397 · Bookmark create/remove survives a new session and repeated creation is idempotent. `P2-038`, `P7-006`.
- [x] L398 · Rating create/update leaves one row and recalculates aggregate/count correctly under concurrency tests. `P2-038`, `P7-006`.
- [x] L399 · An unavailable saved work remains listed but cannot leak protected content. `P2-038`, `P7-006`.
- [x] L400 · Visitors and ineligible accounts cannot mutate bookmarks/ratings. `P2-038`, `P7-006`.
- [x] L401 · Connected library/dashboard sections no longer import their old fixture records. `P2-038`, `P7-006`.

### Original P07 · Protected Readers, Progress, Completion, and Resume

Both protected readers and canonical progress are implemented. See the recorded production-build browser runs against disposable data, including the later corrections and local exit. Verify the eventual redesigned pages and release candidate again. [Reader evidence](specs/007-protected-readers-progress/evidence.md) · [threshold rules](apps/api/src/modules/reader/reader.rules.ts) · [authorized content routes](apps/api/src/modules/reader/reader.routes.ts)

[Original definition and exit criteria](PLAN.md#p07--protected-readers-progress-completion-and-resume).

**Route/surfaces.** `/story/[id]/chapter/[chapterId]`, resume links on work details, library, and dashboard.

**Objective.** Replace both fixture readers with authenticated chapter-content delivery and one canonical resume model.

**Data/contracts.** Add ReadingProgress and the minimal chapter-open/activity record needed for seven-day trending. Decide and document whether progress is canonical per user/chapter with derived work resume; do not store pixel-level session history.

- [x] L415 · API returns chapter content/page identifiers only to active verified users. `P7-004`, `P7-007`, `P7-012`, `P7-013`, `P7-014`.
- [x] L416 · Safe login return to the requested chapter. `P7-004`, `P7-007`, `P7-012`, `P7-013`, `P7-014`.
- [x] L417 · Split the current combined route implementation into a thin route and reusable illustrated/text reader feature components while preserving approved visuals. `P7-004`, `P7-007`, `P7-012`, `P7-013`, `P7-014`.
- [x] L418 · Replace `MOCK_PAGES` and text fixtures with protected API data. `P7-004`, `P7-007`, `P7-012`, `P7-013`, `P7-014`.
- [x] L419 · Illustrated continuous-scroll and single-page modes, stable page index, approximate percentage, debounced updates, and image retry. `P7-004`, `P7-007`, `P7-012`, `P7-013`, `P7-014`.
- [x] L420 · Text block/paragraph position, approximate percentage, and existing font-size/line-spacing preferences. `P7-004`, `P7-007`, `P7-012`, `P7-013`, `P7-014`.
- [x] L421 · Completion at 75% for progress only. `P7-004`, `P7-007`, `P7-012`, `P7-013`, `P7-014`.
- [x] L422 · Same canonical resume destination from work details, dashboard, and library. `P7-004`, `P7-007`, `P7-012`, `P7-013`, `P7-014`.
- [x] L423 · Chapter selection, previous/next navigation, and deliberate unavailable state after publication changes. `P7-004`, `P7-007`, `P7-012`, `P7-013`, `P7-014`.
- [x] L424 · Record real opens for trending without creating one event per scroll update. `P7-004`, `P7-007`, `P7-012`, `P7-013`, `P7-014`.
- [x] L425 · Guarantee no ad provider or ad-block code is imported/executed in reader bundles. `P7-004`, `P7-007`, `P7-012`, `P7-013`, `P7-014`.
- [x] L429 · Anonymous callers cannot retrieve chapter text or page URLs through UI or API. `P7-004`, `P7-007`, `P7-017`, `P8-013`.
- [x] L430 · A verified user leaves and resumes illustrated and text chapters near the saved useful position. `P7-004`, `P7-007`, `P7-017`, `P8-013`.
- [x] L431 · Debouncing/idempotency prevents scroll-event write floods. `P7-004`, `P7-007`, `P7-017`, `P8-013`.
- [x] L432 · 75% changes only completion state. `P7-004`, `P7-007`, `P7-017`, `P8-013`.
- [x] L433 · Unpublished/archived transitions stop content access without leaking it from cached public responses. `P7-004`, `P7-007`, `P7-017`, `P8-013`.
- [x] L434 · Network/bundle verification proves zero advertising/detection behavior on the reader. `P7-004`, `P7-007`, `P7-017`, `P8-013`.

### Protected-reader media handoff

The November 1 handoff in PLAN.md lines 436–481 described a fixture reader at that point in history. The P07 reader now has its own authenticated transport and local execution evidence. The following conditions apply to P7-004, P7-007, P7-013 and P7-017 when those surfaces are revisited.

- [x] Work cover, Work background and illustrated Chapter pages support class-specific GIF/WebP animation with canonical animated WebP storage. Avatars and gift overlays retain their static format rules. The authorized admin Chapter preview and the user reader use their respective access boundaries. [Media closeout](docs/product/legacy-closeout.md)
- [x] Protected page descriptors include stable ordered page/asset identities, authorized dimensions and byte lengths. Content GET/HEAD rechecks active verified status and publication. Chapter bytes use private, no-store responses. [Reader HTTP methods](apps/api/src/modules/reader/reader.routes.ts) · [delivery tests](apps/api/src/modules/reader/reader-media.integration.test.ts)
- [x] In continuous mode prioritize the visible page. The nominal first window is pages 1–10, extending toward 11–20 near page five. Allow at most two transfers, only one while the visible image is unready, two rear pages and at most twenty retained images. Slow/2G/3G or save-data starts with five, extends near page three and uses one transfer. Single-page mode keeps the current page, one rear and up to three ahead, or one ahead on a constrained connection. The byte and pixel budgets can reduce lookahead. [Window policy](apps/web/src/features/content/model/progressive-images.ts) · [reader proof](specs/007-protected-readers-progress/evidence.md)
- [x] Budget encoded resources at 24 MiB and decoded pixels at 32 million, including animation frames. Reduced-motion temporary stills have a separate 96 MiB ceiling and preserve stored animation. Scope and deduplicate resource ownership, recompute priority, cancel obsolete requests, keep stable aspect geometry and retry individual pages. Clean object URLs on mode, Chapter, account or access changes. Subsequent reads respect denial. Prefetch creates zero progress/completion/open events. [Resource policy and evidence](specs/007-protected-readers-progress/evidence.md)
- [ ] P7-017 and REL-007 repeat the long persisted illustrated Chapter journey on the actual revised interface and production build. Cover static and animated content, cold and retained-warm navigation, wide/narrow and slow/save-data, useful first image, page-five lookahead, boundary stalls, jumps/reversals, mode change, display retry, logout/account/Chapter change, withdrawal and reduced motion. Record transfer order/bytes, actual frame changes versus still display, stable geometry and URL cleanup. Report browser JS/resource measurements separately from unmeasured native/GPU memory.

### Original P08 · Community and Moderation

The existing Work/Chapter community and admin moderation flows have implementation evidence. T110 remains open for a lost report acknowledgment followed by a same-Work remount. The new artwork integration is in phase 2. [Community evidence](specs/009-community-moderation/evidence.md) · [open T110](specs/009-community-moderation/tasks.md) · [discussion contracts](packages/contracts/src/community/community.schema.ts) · [moderation contracts](packages/contracts/src/community/moderation.schema.ts)

[Original definition and exit criteria](PLAN.md#p08--community-and-moderation).

**Routes/surfaces.** Work and chapter comment sections, `/admin/comments`, `/admin/reports`.

**Objective.** Replace duplicated local discussion behavior with one flat persistent community model and its moderation workflow.

**Data/contracts.** Add Comment, CommentLike, CommentReport, and moderation-history data needed for hide/restore/resolution audit. Enforce one like per user/comment and one open report per user/comment.

- [x] L495 · One comment component/query model for work and chapter targets. `P7-008`.
- [x] L496 · Visible public comment reads; active verified users create up to 1,000 characters. `P7-008`.
- [x] L497 · Owner edit and soft delete; like/unlike; bounded sanitized reports. `P7-008`.
- [x] L498 · Report reasons and statuses/outcomes exactly match `PLAN.md`. `P7-008`.
- [x] L499 · Replace `STORY_COMMENTS`, text fixture comments, local `Date.now()` IDs, local likes, and local report flags. `P7-016`.
- [x] L500 · Connect existing admin comment/report tables, filters, dialogs, hide/restore, status, and resolution UI to authorized APIs. `P1-060`.
- [x] L501 · Preserve hidden/deleted records for moderation and history. `P1-060`.
- [x] L502 · Leave decoration rendering contract ready for P10, with default appearance until then. The default null decoration extension point exists. Delivery of the actual selected overlay is open. `P2-013`, `P2-034`.
- [x] L506 · Ownership and admin authorization tests cover every mutation. `P1-060`, `P7-008`.
- [x] L507 · Work comments and chapter comments remain distinct targets using one model. `P1-060`, `P7-008`.
- [x] L508 · Duplicate likes/open reports fail safely under concurrency. `P1-060`, `P7-008`.
- [x] L509 · Hidden/soft-deleted content is absent from normal reads and available to authorized moderation. `P1-060`, `P7-008`.
- [x] L510 · No reply/thread/image/spoiler-mask path or dormant production fixture remains. `P1-060`, `P7-008`.
- [x] L511 · Rendered content is sanitized against script injection. `P1-060`, `P7-008`.

### Original P09 · In-Site Notifications

Two existing bells use local items. Publication-event storage exists. Persistent recipients, delivery and shared read state are scheduled. [Public bell](apps/web/src/features/home/components/Navbar/AccessibleNavbar.tsx) · [workspace bell](apps/web/src/components/workspace/workspace-notifications.tsx) · [publication service](apps/api/src/modules/content/publication-management.service.ts)

[Original definition and exit criteria](PLAN.md#p09--in-site-notifications).

**Surfaces.** Navbar bell, workspace bell, chapter destinations, and settings appearance destinations.

**Objective.** Replace two independent fixture notification stores with one persistent service and one shared UI state owner.

**Data/contracts.** Add Notification with type, title, concise message, safe destination, creation time, and optional read time. Add idempotency identity for chapter publication and gift grant notifications.

- [ ] L525 · Consolidate navbar and workspace notification implementations around shared queries/components without forcing identical layout. `P2-035`.
- [ ] L526 · New-chapter notifications for users with a bookmark at eligible publication time. `P2-016`.
- [ ] L527 · Consume P04 publication identity so repeated publish actions do not duplicate notifications. `P2-016`.
- [ ] L528 · Gift-notification creation service for P10, including gift name/image and the relevant settings section. `P1-018`, `P2-017`.
- [ ] L529 · Mark one/read all, persistent unread count, refresh/navigation/menu-open loading. `P2-018`, `P2-019`, `P2-035`, `P2-036`.
- [ ] L530 · Preserve historical notification when a gift is revoked/disabled and show current unavailability at destination. `P2-017`, `P2-030`, `P2-036`.
- [ ] L531 · No WebSocket, push, or background-polling architecture. `P2-035`.
- [ ] L535 · One eligible publication creates exactly one notification per eligible bookmark. `P2-016`.
- [ ] L536 · Mark-one/mark-all persists across sessions and both navigation surfaces agree. `P2-036`.
- [ ] L537 · Destinations are safe and resolve to the current chapter or settings state. `P2-017`, `P2-036`.
- [x] L538 · Anonymous users show no fixture count. Guest navbar behavior is gated by authentication. Recheck it when both bells switch to persisted data. `P2-035`.
- [ ] L539 · Old fixture notification files are removed from production imports. `P2-038`.

### Original P10 · Gifts, Appearance, and Avatar Completion

Static transparent PNG/WebP upload classes and the eight PNG masters exist. The saved design, grant, avatar binding and effective selection have their own tasks. The extra local migration alone does not deliver them. [Media class contract](packages/contracts/src/media/media.schema.ts) · [current gift dialog](apps/web/src/features/admin/components/AdminGifts/AdminGiftDialog.tsx) · [starter art](docs/design/appearance-assets)

[Original definition and exit criteria](PLAN.md#p10--gifts-appearance-and-avatar-completion).

**Routes/surfaces.** `/admin/gifts`, `/admin/gifts/grants`, user-detail gift actions, avatar/appearance sections of `/settings`, avatar/comment presentation.

**Objective.** Replace color/tone demo gifts and local selection with media-backed, admin-granted, persistent appearance.

**Data/contracts.** Add GiftDesign, GiftGrant, and UserAppearanceSelection. Preserve grant/revocation history and enforce one active grant per user/gift and one selection per gift type.

- [x] L553 · Transparent PNG/WebP gift asset upload through P02. Existing P02 supports both static formats and the picker accepts a candidate. Attaching its ID to a real saved gift design is still open. `P1-009`, `P1-048`.
- [ ] L554 · Gift create/edit/preview/enable/disable/reactivate/archive and recipient count. `P1-014`, `P1-015`, `P1-016`, `P1-017`, `P1-050`.
- [ ] L555 · Individual grant with optional reason. `P1-019`, `P1-051`.
- [ ] L556 · Bulk eligibility snapshot/preview/confirmation for active non-admin accounts existing at confirmation. `P1-021`, `P1-022`, `P1-023`.
- [ ] L557 · Exclude suspended users/admins; future registrations do not inherit prior bulk grants. `P1-021`, `P1-022`, `P1-023`.
- [ ] L558 · Idempotent duplicate prevention and one P09 notification per new grant. `P1-018`, `P1-019`, `P1-023`.
- [ ] L559 · Revoke a grant without deleting history. `P1-020`.
- [ ] L560 · Select default or one owned active frame/decoration; disabled/revoked items cannot remain effective. `P2-007`, `P2-009`, `P2-010`.
- [ ] L561 · Persist avatar upload through P02; decoded-content validation remains server-side even though current UI validates file type/size. Candidate upload exists. Binding that asset to the actual account is open. `P2-003`, `P2-026`.
- [ ] L562 · Apply selected frame/decoration to approved avatar and comment surfaces. `P2-033`, `P2-034`.
- [ ] L563 · Remove fixture gift data and local-only selection once connected. `P1-047`, `P2-028`, `P2-038`.
- [ ] L567 · Individual/bulk grants are idempotent and auditable. `P1-023`, `P1-024`.
- [ ] L568 · Bulk execution affects the confirmed eligible snapshot only. `P1-023`, `P1-024`.
- [ ] L569 · Selection rejects unowned, disabled, revoked, and wrong-type gifts. `P2-009`, `P2-010`, `P2-017`.
- [ ] L570 · Disable/revoke invalidates effective selection without erasing history/notification. `P2-009`, `P2-010`, `P2-017`.
- [ ] L571 · Avatar/gift uploads pass P02 validation and persist across sessions/deployments. The eight supplied PNG masters passed the media validator. Cross-session binding, grant-based delivery and deployment persistence still require evidence. `P1-061`, `P2-040`, `REL-003`.

### Original P11 · Support Inbox and Legal Pages

The forms, inbox screens and legal pages exist. Real submissions, admin persistence and owner-approved legal text are open. [Support forms](apps/web/src/features/support/components) · [local inbox actions](apps/web/src/features/admin/hooks/use-admin-contact-actions.ts) · [legal pages](apps/web/src/features/legal)

[Original definition and exit criteria](PLAN.md#p11--support-inbox-and-legal-pages).

**Routes.** `/contact`, `/report-issue`, `/admin/contact`, `/admin/contact/[messageId]`, `/privacy`, `/terms`, `/copyright`.

**Objective.** Connect public forms to one persistent inbox and replace draft legal content before launch.

**Data/contracts.** Add SupportSubmission with contact/issue type, sender facts, optional user relation, issue type, affected URL, message fields, status, one internal note, and timestamps.

- [ ] L585 · Replace 250 ms simulated form success with real submission mutations. `P1-034`, `P1-035`, `P1-056`.
- [ ] L586 · Reuse current client validation ergonomics while moving authoritative limits/schemas into `@fury/contracts` and the API. `P1-034`, `P1-035`, `P1-056`.
- [ ] L587 · Apply public-form rate limiting and safe non-enumerating responses. `P1-034`, `P1-035`, `P1-056`.
- [ ] L588 · Combine contact and issue reports in the admin inbox with real search/filter/date/status behavior. `P1-036`, `P1-057`.
- [ ] L589 · Include issue affected URL and type in detail view; current generic `AdminContactMessage` does not represent them fully. `P1-036`, `P1-057`.
- [ ] L590 · Persist unread/open, resolved, archived, internal note, archive/restore, and safe `mailto:` behavior. `P1-037`, `P1-057`.
- [ ] L591 · Remove support fixtures and local admin mutations after connection. `P1-037`, `P1-057`.
- [ ] L592 · Replace legal drafts with owner-approved text; do not invent legal advice. `REL-002`.
- [ ] L596 · Visitor and signed-in submissions appear exactly once in the admin inbox. `P1-035`, `P1-038`, `P1-056`.
- [ ] L597 · Signed-in association is private and public responses reveal no account data. `P1-035`, `P1-038`, `P1-056`.
- [ ] L598 · Invalid/unsafe input and rate limits produce clear recoverable behavior. `P1-035`, `P1-038`, `P1-056`.
- [ ] L599 · Admin status/note/archive changes persist and require `ADMIN`. `P1-037`, `P1-057`.
- [ ] L600 · Final legal text is owner-approved before P14 release approval. `REL-002`.

### Original P12 · Admin Users, Suspension, Dashboard, and Activity

Protected APIs already check current account status. Administrative operations, notes and the cross-domain metrics still need persistence and integration. [Auth middleware](apps/api/src/middlewares/auth.middleware.ts) · [admin context](apps/web/src/features/admin/context/admin-context.tsx) · [current metrics](apps/web/src/features/admin/model/admin-metrics.ts)

[Original definition and exit criteria](PLAN.md#p12--admin-users-suspension-dashboard-and-activity).

**Routes.** `/admin`, `/admin/dashboard`, `/admin/users`, `/admin/users/[userId]`.

**Objective.** Replace cross-domain admin fixtures and synthetic metrics after their authoritative domains exist.

**Data/contracts.** Add AdminModerationNote and only the lightweight activity records that cannot be derived reliably. Do not build an analytics warehouse.

- [ ] L614 · User search/filter by status and gift ownership; real registration/last-activity/gift counts. `P1-028`, `P1-029`, `P1-030`.
- [ ] L615 · User detail with bookmarks, progress, gifts, notes, and appropriate moderation history. `P1-028`, `P1-029`, `P1-030`.
- [ ] L616 · Suspend/reactivate with confirmation and immediate protected-API rejection. Preserve the existing middleware behavior that looks up current user state on every protected request. `P1-031`, `P1-032`, `P1-055`.
- [ ] L617 · Reuse P10 gift services rather than duplicating grant/revoke logic. `P1-019`, `P1-020`, `P1-051`.
- [ ] L618 · Dashboard authoritative counts for published/draft works, published chapters, active users, open reports, and unread support. `P1-040`, `P1-046`.
- [ ] L619 · Recent content changes, registrations, unresolved moderation items, and the same seven-day trending definition as public home. `P1-039`, `P1-041`.
- [ ] L620 · Remove `deriveAdminMetrics` hard-coded baseline deltas and relevant admin fixtures. `P1-045`, `P1-046`.
- [ ] L621 · Never expose password hashes, tokens, provider secrets, admin creation, role changes, impersonation, revenue forecasts, or point metrics. `P1-033`, `P1-042`.
- [ ] L625 · Dashboard values reconcile with authoritative database queries. `P1-040`, `P1-046`.
- [ ] L626 · Suspension blocks login, refresh, and protected API use without deleting user content. `P1-031`, `P1-032`.
- [ ] L627 · Reactivation restores eligible access without rebuilding records. `P1-031`, `P1-032`.
- [ ] L628 · User/admin lists have real filtering, pagination, empty, and retry behavior. `P1-054`.
- [ ] L629 · Consequential actions are confirmed and auditable. `P1-055`.
- [ ] L630 · No synthetic metric baseline or secret/role-management UI remains. `P1-046`, `P1-062`.

### Original P13 · Approved Display Advertising

Live delivery remains disabled. The Phase 8 local preparation record above supersedes the original display-only scope. [Advertising configuration](apps/web/src/features/advertising/model/advertising.ts) · [placement components](apps/web/src/features/advertising/components) · [admin settings](apps/web/src/features/admin/components/AdminAds)

[Original definition and exit criteria](PLAN.md#p13--approved-display-advertising).

**Objective.** Convert the existing placeholder slot/detector design into safe operational configuration for exactly the approved placements.

**Reuse.** `AdvertisementSlot`, `AdBlockNotice`, approved placement positions, admin preview UI, session dismissal, retry, and non-modal behavior where tests confirm them.

- [ ] L644 · One source of truth for global and per-placement enablement; eliminate the split between admin context state and public hard-coded constants. `P8-002`, `P8-008`.
- [ ] L645 · Deployment-configured Adsterra display-banner script/zone identifiers only; no stored arbitrary JavaScript. `P8-003`.
- [ ] L646 · `home-banner` remains beside/near Latest Releases on desktop and inline between sections on smaller screens. `P8-010`.
- [ ] L647 · `catalog-banner` remains after filters and before results on `/discover` and `/stories`. `P8-011`.
- [ ] L648 · Read-only provider name, zone configuration health, dimensions, last configuration update, safe preview, and support-message preview. `P8-009`.
- [ ] L649 · Load provider/detection only when global and current placement enablement both permit it. `P8-006`, `P8-012`, `P8-013`.
- [ ] L650 · Keep detection failure/false positive non-blocking and browsing available. `P8-006`, `P8-012`, `P8-013`.
- [ ] L651 · Do not claim impression/revenue events unless provider-reported. `P8-014`.
- [ ] L655 · Eligible pages render zero or one Fury placement. `P8-010`, `P8-011`, `P8-013`.
- [ ] L656 · Global disable removes slots, provider loading, and detection. `P8-010`, `P8-011`, `P8-013`.
- [ ] L657 · Per-placement disable affects only its approved routes. `P8-010`, `P8-011`, `P8-013`.
- [ ] L658 · Network/bundle tests prove zero provider/detection code on work details, categories, readers, auth, workspace, support, legal, admin, error, and not-found routes. `P8-013`.
- [ ] L659 · Admin cannot store/execute arbitrary scripts or view secrets. `P8-004`, `P8-009`.
- [ ] L660 · No points, thresholds, refresh, popup, popunder, interstitial, rewarded, reader, or forced-ad path exists. `P8-013`, `P8-014`.

### Original P14 · Launch Readiness and Release Approval

Previous local checks and rehearsals provide baselines. Every acceptance claim for a future release candidate is open. [Verification scripts](package.json) · [testing guide](docs/engineering/testing.md) · [operations](docs/operations)

[Original definition and exit criteria](PLAN.md#p14--launch-readiness-and-release-approval).

**Objective.** Prove all completed slices operate together on production-like infrastructure and remove development-only residue.

- [ ] L670 · Remove remaining production fixture imports, sample media, dead assets, zero-byte assets, fake counts, placeholder links, stale types, and superseded local mutation paths. `REL-005`.
- [ ] L671 · Re-run `DESIGN-SYSTEM-INCONSISTENCIES.md` against current code and close verified blocking/material issues relevant to shipped flows. `REL-005`.
- [ ] L672 · Verify Arabic/RTL copy, keyboard use, focus, touch targets, contrast, reduced motion, responsive boundaries, reader landmarks, error shells, and no ordinary horizontal overflow. `REL-005`.
- [ ] L673 · Replace Google CSS font imports and unmanaged raw images where the current Next.js pipeline/design decision requires it. `REL-005`.
- [ ] L674 · Validate current Next.js 16 behavior against installed framework documentation before framework-sensitive changes, as required by `apps/web/AGENTS.md`. `REL-005`.
- [ ] L675 · Supply owner-approved legal text, community links, production domain/email configuration, ad zones, initial content, gift assets, VPS storage, database, backup destination, and restore access. `REL-001`, `REL-002`.
- [ ] L676 · Verify health, request IDs, actionable logs, rate limits, email provider, HTTPS/same-origin routing, media persistence, and no secret leakage. `REL-004`.
- [ ] L677 · Demonstrate database and media backup/restore. `REL-003`.
- [ ] L678 · Update `README.md` and `PROJECT_REFERENCE.md` from generic auth-template documentation to the implemented Fury product architecture and operations. `REL-007`.
- [ ] L679 · Run repository formatting, Prisma format/validate/generate, lint, type check, unit tests, disposable-database integration tests, build, build-output verification, route smoke, browser journeys, security checks, and `git diff --check`. `REL-006`.
- [ ] L680 · Document deployment, forward migration, rollback, backup, restore, and operational provisioning. `REL-003`, `REL-004`.
- [ ] L684 · All cross-product journeys in Section 9 pass on production-like infrastructure. `REL-007`.
- [ ] L685 · No fixture/local-only behavior can masquerade as persisted production behavior. `REL-005`.
- [ ] L686 · Restore is demonstrated for database and media. `REL-003`.
- [ ] L687 · No public response, rendered page, build output, or log leaks protected data or secrets. `REL-004`, `REL-007`.
- [ ] L688 · Release evidence records tested revision, environment, migration version, owner inputs, rollback point, and known non-blocking limitations. `REL-008`.

### How the rest of the original roadmap transfers

| Original section                                     | Treatment in this plan                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| §§1–2 · authority and evidence                       | Preserve approved product scope, Arabic RTL design and repository engineering rules. Verify behavior against actual frontend, API, storage and tests. The original September 22 inspection covered workspace/Turbo/Caddy/Compose, all web routes, API middleware/OpenAPI, contracts, Prisma/seed, governance and design documents. Its 40 URLs plus a 404 smoke result measured reachability. The dated snapshot is historical evidence.                                                                                                                                                             |
| §3 · baseline and mismatches                         | The historical source counted 37 route files, 193 TSX, 61 TS, 65 CSS and 52 frontend tests, with auth/users/health and two Prisma models at that revision. The current implementation table and the P00–P14 checklists below give the subsequent dispositions. Preserve the email/password account lifecycle, refresh rotation, in-memory access token, HttpOnly refresh cookie, readable CSRF cookie, single-flight refresh/retry, safe return paths, health/readiness, request IDs, redaction, CORS, limits and safe errors. Use the November 27 implementation/status table for current behavior. |
| §§4–6 · workflow and phases                          | The original feature directories retain their slugs, IDs, specifications, models, contracts, test records and approvals. Direct prompts now carry independently demonstrable stories/exclusions, exact code owners, data flow, migration/rollback, authority, request/response/error contracts, a real verification journey and bounded tasks. Research remains appropriate for unresolved technical decisions. Backend admission precedes frontend integration.                                                                                                                                     |
| §5 · predecessor dependencies                        | P00–P08 infrastructure is reused at its recorded maturity. Original P09 consumes P04 publication identity and P06 bookmarks. P10 consumes media, eligibility and notification writes. P12 reads facts owned by the relevant content, moderation, gifts and support domains. In the new order the first admin phase also implements the required shared producers. The second phase connects their user consumers. Cross-dashboard journeys still run after both ends exist. Public advertising stays after the public pages and operational settings.                                                |
| §§7–9 · routes, shared rules, journeys               | Follow the route table, phase gates and eighteen release journeys below. Each route owner retains its portion of a cross-surface flow.                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| §§10–11 · readiness and completion                   | Apply the original engineering/readiness/exit conditions below to direct batches. P04 and P05 used explicit September 27 isolated-development decisions. Representative data, paired database/media backup and restore, staged migrations, zero-violation inventory and public browser evidence establish their local scope. Real deployment inventory, editorial choices, proxy/cache, restore, rollback and rollout remain under REL-003, REL-004 and REL-008.                                                                                                                                     |
| §§12–13 · owner inputs and historical starting point | REL-001/REL-002 own the launch inputs listed below. The original instruction to start P00 described the initial checkout. The current batch starts with phase 1 admin work, using the completed alignment/foundation evidence.                                                                                                                                                                                                                                                                                                                                                                       |

The original out-of-scope boundaries follow each requirement to its current owner. The product excludes points/rewards, paid stores, intrusive ads, Google sign-in, phone collection, nested replies or comment uploads, role editing, hard-delete content actions, scraping/ZIP imports, fractional Chapters, scheduled publishing and embedded images in text Chapters. Existing layout, navigation, Arabic feedback, keyboard behavior and access rules still apply.

### Original assessment and engineering evidence · §§1–5

The source priority at the original assessment was approved product decisions, executable behavior and database/API contracts, approved frontend/design system, rechecked historical design findings, then fixtures/local previews. Apply subsequent explicit owner decisions, the ratified constitution and accepted feature-specific refinements. Both dashboards keep their existing UI. The revised phase ordering and targeted starter grant are current owner decisions.

The historical assessment ran on September 22, 2026. It reported Node 24, pnpm 11/Turbo, Next.js 16.2.12, React 19.2.8, Express 5.2.1, Prisma 7.9.1 and PostgreSQL. Web used React Query, React Hook Form, Zod, Axios, CSS Modules, Lucide and Embla. The API used Zod/OpenAPI, Pino, JWT, Argon2id, CSRF, rate limiting and email adapters. Caddy used a single origin, routing API traffic separately from Next.js. Compose provisioned PostgreSQL. Those original inventory counts described that historical checkout.

**What the original assessment examined**

- L29 · Root workspace configuration, package manifests, Turbo tasks, Caddy routing, and PostgreSQL Compose configuration.
- L30 · The complete frontend route inventory and feature/component/data organization under `apps/web/src`.
- L31 · Frontend transport, session restoration, route guards, forms, local fixture stores, readers, public discovery, workspace, admin, support, gifts, notifications, and advertising implementation.
- L32 · The Express application composition, middleware, security infrastructure, auth/users/health modules, OpenAPI document, configuration, and existing tests under `apps/api/src`.
- L33 · Shared schemas under `packages/contracts/src`.
- L34 · Prisma schema, initial migration, client, optional seed flow, and database tests under `packages/database`.
- L35 · Current Spec Kit templates and configuration under `.specify`.
- L36 · `README.md`, `PROJECT_REFERENCE.md`, `DESIGN-SYSTEM.md`, `DESIGN-SYSTEM-INCONSISTENCIES.md`, and the available engineering guides.
- L37 · The repository route smoke script. During this assessment, `pnpm test:web-routes` completed successfully against the already running local web server and verified 40 concrete URLs plus the 404 fallback. That script verifies HTTP status after redirects; it does not prove authentication, persistence, or domain integration.

Historical assessment exclusions were credentials, private environment values, generated Prisma/dependency code, screenshots and aggregate generated code as implementation proof.

**Authentication and platform behavior carried forward**

- L60 · Registration with email/password and verification-email delivery.
- L61 · Verification-token consumption and verification resend.
- L62 · Login, rotating refresh sessions, logout, and logout-all.
- L63 · Forgot-password, reset-token validation, password reset, and password change.
- L64 · Current-user read and profile update.
- L65 · Active/verified-account checks on protected API requests.
- L66 · Suspended-account rejection during protected API authentication.
- L67 · In-memory browser access token, HttpOnly refresh cookie, readable CSRF cookie, single-flight refresh, request retry, and safe login return paths.
- L68 · Health liveness/readiness and generated OpenAPI JSON.
- L69 · Request IDs, safe error envelopes, input validation, logging redaction, CORS, CSRF, rate limiting, and email-provider abstraction.

**Foundation to preserve in every batch**

- L118 · Authentication/session/CSRF architecture and account lifecycle.
- L119 · `@fury/contracts` as the web/API contract owner.
- L120 · Express module/controller/service/DTO structure.
- L121 · Prisma forward migrations and database integration-test pattern.
- L122 · API response envelopes, request validation, request IDs, error handling, logging redaction, rate limiting, and OpenAPI generation.
- L123 · React Query for server state and the existing authenticated session query.
- L124 · Safe return-path handling and route-state tests.
- L125 · Current Arabic RTL visual design, route map, feature folder organization, error/empty state primitives, and tested interaction patterns.
- L126 · Existing admin confirmation, pagination, dialog-focus, and visual workflow components where their product behavior remains valid.

**Disposition of the original mismatch inventory**

| Source | Original approved requirement                                                 | Disposition and next regression or delivery owner            |
| ------ | ----------------------------------------------------------------------------- | ------------------------------------------------------------ |
| L90    | Phone is removed from the MVP                                                 | Delivered · P2-038                                           |
| L91    | Active verified account is required before chapter content is returned        | Delivered · P7-004                                           |
| L92    | Every admin endpoint must authorize `ADMIN`                                   | Per operation · P1-044, P8-007                               |
| L93    | Category management must be persistent                                        | Delivered · P1-059                                           |
| L94    | Admin behavior must survive sessions and be auditable                         | Partial · P1-045, P1-062, P8-008                             |
| L95    | Chapter number is a positive integer                                          | Delivered · P1-060                                           |
| L96    | Chapter pages must use validated VPS uploads                                  | Delivered · P1-060                                           |
| L97    | Approved text blocks are paragraphs, headings, bold, italic, lists, and links | Delivered · P1-060, P7-005                                   |
| L98    | One published catalog is the source of truth                                  | Delivered · P3-011 to P7-017 recheck revised pages           |
| L99    | Personal data must persist per user                                           | Partial · P2-021, P2-037                                     |
| L100   | Progress/completion must persist                                              | Delivered · P7-007                                           |
| L101   | Reader pages must come from protected chapter data                            | Delivered · P7-004, P7-013                                   |
| L102   | Work/chapter comments share one persistent community model                    | Delivered core · P1-058 still open                           |
| L103   | One notification source and read state are required                           | Open · P2-020, P2-035                                        |
| L104   | Gifts are static transparent PNG/WebP designs granted by admins               | Partial · P1-014, P2-029                                     |
| L105   | Submissions must reach a persistent admin inbox                               | Open · P1-035, P1-056                                        |
| L106   | Metrics must be derived from authoritative data                               | Open · P1-040, P1-046                                        |
| L107   | Operational enablement must control the two placements safely                 | Disabled now · P8-006, P8-013                                |
| L108   | Admin changes must control public behavior                                    | Open · P8-008                                                |
| L109   | MVP needs domain records                                                      | Delivered foundation · P1-003 updates the expanded inventory |
| L110   | Repository will become the Fury product                                       | Per changed claim · REL-007                                  |
| L111   | Repository instructions contain broken references                             | Delivered · P00 evidence                                     |
| L112   | The team intends to use Spec Kit for these phases                             | Delivered historically · direct batches now use this file    |

**How the old planning artifacts are used**

The original operating contract requested the following materials. Retain the requirement and evidence in existing records or in the direct prompt and batch handoff. The former automated feature-numbering workflow is historical.

- L134 · `spec.md` with prioritized, independently testable user stories and explicit exclusions.
- L135 · `plan.md` with exact repository paths, data flow, authorization, migration, rollout, and rollback decisions.
- L136 · `research.md` only for unresolved technical choices that require evidence.
- L137 · `data-model.md` when the phase adds or changes persistence.
- L138 · `contracts/` describing request, response, error, state-transition, pagination, and authorization behavior.
- L139 · `quickstart.md` with the smallest real end-to-end verification journey.
- L140 · `tasks.md` grouped by user story and ordered contracts → migration → service → route → frontend → tests → documentation.

**Original dependency map**

| Phase | Suggested feature slug         | Primary deliverable                                                           | Depends on       |
| ----- | ------------------------------ | ----------------------------------------------------------------------------- | ---------------- |
| P00   | `repository-product-alignment` | Trustworthy Spec Kit/repository baseline and removal of active contradictions | Current checkout |
| P01   | `content-domain-foundation`    | Canonical content schema, contracts, authorization, and state rules           | P00              |
| P02   | `persistent-vps-media`         | Secure persistent media storage and delivery                                  | P01              |
| P03   | `admin-categories-works`       | Persistent category and work administration                                   | P01, P02         |
| P04   | `admin-chapter-publishing`     | Persistent illustrated/text chapter authoring and publication                 | P02, P03         |
| P05   | `public-catalog-discovery-seo` | Live home, catalogs, categories, work details, and SEO                        | P03, P04         |
| P06   | `bookmarks-ratings-library`    | Persistent bookmarks, ratings, library, and dashboard basics                  | P05              |
| P07   | `protected-readers-progress`   | Secure readers, progress, completion, resume, and opens                       | P04, P06         |
| P08   | `community-moderation`         | Persistent comments, likes, reports, and moderation                           | P05, P07         |
| P09   | `in-site-notifications`        | One persistent notification system for new chapters and gifts                 | P04, P06         |
| P10   | `gifts-appearance-avatar`      | Media-backed gifts, grants, appearance selection, and avatar upload           | P02, P06, P09    |
| P11   | `support-inbox-legal`          | Persistent contact/issue flows, admin inbox, and final legal surfaces         | P01              |
| P12   | `admin-users-dashboard`        | User operations, suspension, notes, metrics, and activity                     | P06–P11          |
| P13   | `display-advertising`          | Safe operational advertising for only two approved placements                 | P05, P12         |
| P14   | `launch-readiness`             | Integrated release evidence, accessibility/security/operations hardening      | P00–P13          |

The original map allowed support work alongside P03–P10 once P01 existed and allowed P08 and P09 in parallel. The selected delivery order is now admin, user, then the public surfaces, while the consuming operation must have a real producer before integration.

### Original route ownership · §7

| Source | Route or surface                                                 | Execution owners                       |
| ------ | ---------------------------------------------------------------- | -------------------------------------- |
| L694   | `/`                                                              | `P3-011`, `P8-010`                     |
| L695   | `/discover`                                                      | `P5-009`, `P8-011`                     |
| L696   | `/stories`                                                       | `P6-009`, `P8-011`                     |
| L697   | `/categories`                                                    | `P4-009`                               |
| L698   | `/story/[id]`                                                    | `P7-011`, `P7-015`, `P7-016`           |
| L699   | `/story/[id]/chapter/[chapterId]`                                | `P7-012`, `P7-013`, `P7-014`, `P7-016` |
| L700   | `/contact`, `/report-issue`                                      | `P1-056`, `P1-057`                     |
| L701   | `/privacy`, `/terms`, `/copyright`                               | `REL-002`                              |
| L702   | `/auth/*`                                                        | `P2-038`                               |
| L703   | `/dashboard`                                                     | `P2-037`                               |
| L704   | `/library`                                                       | `P2-038`                               |
| L705   | `/settings`                                                      | `P2-026`, `P2-029`                     |
| L706   | `/admin`                                                         | `P1-045`, `P1-062`                     |
| L707   | `/admin/dashboard`                                               | `P1-046`                               |
| L708   | `/admin/categories`                                              | `P1-059`                               |
| L709   | `/admin/works`, `/admin/works/new`, `/admin/works/[workId]/edit` | `P1-059`                               |
| L710   | `/admin/works/[workId]/chapters*`                                | `P1-060`                               |
| L711   | `/admin/comments`, `/admin/reports`                              | `P1-058`, `P1-060`                     |
| L712   | `/admin/gifts`, `/admin/gifts/grants`                            | `P1-049`, `P1-052`, `P1-053`           |
| L713   | `/admin/contact`, `/admin/contact/[messageId]`                   | `P1-057`                               |
| L714   | `/admin/users`, `/admin/users/[userId]`                          | `P1-054`, `P1-055`                     |
| L715   | `/admin/ads`                                                     | `P8-008`, `P8-009`                     |
| L716   | Root loading/not-found/global-error                              | `REL-005`, `REL-007`                   |

### Shared engineering rules · §8

- L720 · Every schema change uses a new forward migration. Never rewrite `20260818000000_init_authentication`.
- L721 · A phase owns the database models it first needs; do not create the full future schema in P01 and leave unused tables.
- L722 · Every endpoint ships with shared schemas, OpenAPI documentation, service/controller tests, and HTTP integration coverage proportional to risk.
- L723 · Every admin mutation uses API `ADMIN` authorization. The existing client guard remains a user-experience layer only.
- L724 · Public APIs never return drafts/archives; reader APIs additionally require an active verified user.
- L725 · React Query replaces server-backed local state. Remove the old fixture path when the real query is connected.
- L726 · Do not keep `AdminDataProvider` as a second database. Shrink it phase by phase, then remove it when no connected admin feature depends on it.
- L727 · Preserve the existing API envelope, CSRF, cookie, access-token, refresh, logging, and error architecture unless a phase proves a required change.
- L728 · Keep route files thin and place query/mutation/mapping logic in feature modules.
- L729 · Public filter state remains in the URL. Personal transient UI preferences may remain local when the product plan does not require cross-device persistence.
- L730 · Use the approved Arabic UI and RTL design. Technical source identifiers remain English.
- L731 · Accessibility, responsive behavior, security, and operational needs are part of each phase, not deferred wholesale to P14.
- L732 · Update `README.md`, `PROJECT_REFERENCE.md`, OpenAPI, and applicable design/operation docs when their claims change.
- L733 · Stop after each phase acceptance gate unless the user explicitly authorizes batch continuation, matching root repository instructions.

### Readiness for a direct batch · §10

- L760 · All dependency phases passed their exit gates.
- L761 · The feature spec lists current components to preserve and fixture/local paths to remove.
- L762 · Product choices affecting behavior are decided or marked as explicit clarifications.
- L763 · The implementation plan names exact existing repository paths after re-inspection at phase start.
- L764 · Migration, compatibility, rollback, authorization, and caching effects are understood.
- L765 · User stories are prioritized and independently demonstrable.
- L766 · Required owner inputs are available or safely represented by non-production configuration.
- L767 · No story depends on pretending that a later phase already exists.

### Done for a phase · §11

- L771 · Approved behavior uses persistent real data where persistence is required.
- L772 · Browser behavior and API authorization agree.
- L773 · Contracts, OpenAPI, migrations, services, UI, and tests describe the same behavior.
- L774 · Relevant loading, empty, success, retry, forbidden, unavailable, and not-found states exist.
- L775 · Arabic, RTL, responsive, keyboard, focus, target-size, contrast, and reduced-motion behavior is verified for owned surfaces.
- L776 · Replaced fixtures/local mutation paths are no longer imported by production code.
- L777 · Security, logging, media, backup, or operational obligations introduced by the phase are verified.
- L778 · Relevant repository checks pass without weakening existing checks.
- L779 · Documentation claims are updated against implemented code.
- L780 · Acceptance evidence is saved in the feature record before the phase is declared complete.

### Owner launch inputs · §12

- [ ] Final privacy, terms and copyright/takedown copy · REL-002.
- [ ] Production domain and email-provider credentials · REL-001 and REL-004.
- [ ] Adsterra approval and both display placement zone identifiers · REL-001 and P8-003.
- [ ] Final maintained Discord/community destinations · P3-005 and REL-001.
- [ ] Initial real categories, Works, Chapters, covers and backgrounds · REL-001.
- [x] Four circular avatar frames and four matching comment decorations supplied as transparent PNG masters · [artwork](docs/design/appearance-assets). Registration, targeted grants and release-environment import are tracked separately by P1-026, P1-027, P1-061 and REL-001.
- [ ] VPS persistent media, PostgreSQL, backup target and restore access · REL-001 and REL-003.
