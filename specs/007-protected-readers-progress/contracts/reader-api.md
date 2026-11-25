# P07 Reader API Contract

**Status:** Implemented additive interface. The endpoints and the shared schemas
below exist; the measured behaviour is recorded in [evidence.md](../evidence.md).
[Spec](../spec.md), [data model](../data-model.md), [plan](../plan.md).

**Current implementation (2026-11-16):** The Phase 19 correction below is implemented
and verified. Private page GET/HEAD require the descriptor asset UUID as `assetId`;
stale eligible bindings return 409 without image bytes. Web delivery validates the
Blob length, save replies correlate Chapter identity, and fallback feedback remains
qualified until a newer valid current-content acknowledgement. The selected page projection is preserved even when artwork is reused by multiple
pages; unchanged selected-page delivery remains eligible when a different duplicate
is edited. This required no wire-contract or backend authority change. Live illustrated
reflow preserves the useful relative position without resize writes. See the current
[Phase 20 exit record](../evidence.md#phase-20-verified-remediation-exit--2026-11-16)
for local G4 and exact verification/build boundaries. Phase 18/19 results remain
historical; this contract alone is not deployment approval.

## Common authority, shape and privacy

Paths below include the default `/api/v1`; honor the existing configured prefix. Mount the new reader router through `apps/api/src/router.ts`, preserving existing content/media/auth routes. Use current bearer/session authentication, current active/verified account lookup, unsafe-request CSRF and existing response envelopes/request IDs. ADMIN reading uses exactly ordinary-user published eligibility; administrator preview remains separate.

All reader responses, including errors and HEAD, use `Cache-Control: private, no-store` and no shared/CDN cache. Apply the reader-scoped header in the existing app before body parsing/global limiting as well as before authentication; malformed bodies, global 429 and early 401 must not miss it. Images additionally set correct content type/length, inline disposition and `nosniff`; successful HEAD returns the same authorized representation headers and no bytes. Authenticate before object resolution; enforce Work/Chapter/page membership and current publication/readiness at each body/image delivery. After asynchronous storage reads, recheck eligibility before sending bytes. Already delivered bytes cannot be revoked.

Proposed shared definitions belong in `packages/contracts/src/reader/reader.schema.ts`; API DTOs alias them. Strict inputs reject extra user/role/Work authority, timestamps, completion flags, storage paths and arbitrary fields. Slugs/numbers reuse existing content parsers, positive integer/UUID semantics and limits. UUID command/visit IDs are identities, not credentials. Content/block digests are exactly 64 hex characters, offsets finite 0–1 and percentages finite 0–100; existing P04 bounds are at most 500 illustrated pages or 500 text blocks. Render content through the existing canonical sanitized representation.

Except image bytes/HEAD, successes use the existing envelope with `data`, message, status, request ID, timestamp and path. No raw database object, accepted-order bigint, storage/provider diagnostic, another account's state or protected content enters public metadata/logs. Do not log request bodies, locators or raw Axios errors. Sensitive errors are allowlisted before Query/Mutation cache storage.

## Endpoints

Let B mean `/api/v1/reader/works/:workSlug/chapters/:chapterNumber`.

| Method / proposed path                    | Input                                | Successful response                                       | Write effects                                |
| ----------------------------------------- | ------------------------------------ | --------------------------------------------------------- | -------------------------------------------- |
| GET B                                     | No body/query                        | 200: reader descriptor below                              | None                                         |
| GET B/pages/:pageId/content               | No body; required assetId UUID query | 200: integrity-verified image bytes                       | None                                         |
| HEAD B/pages/:pageId/content              | Same authority/query as GET; no body | 200: matching authorized headers, no body                 | None                                         |
| GET B/progress                            | No body/query                        | 200: own progress result or explicit none                 | None                                         |
| PUT B/progress                            | Strict save command below            | 200: saved, unchanged or replayed acknowledgement         | At most one meaningful progress change       |
| POST B/opens                              | Body contains only visitId UUID      | 201: first accepted visit; 200: exact same-Chapter replay | At most one ChapterOpen for that actor/visit |
| GET /api/v1/reader/works/:workSlug/resume | No body/query                        | 200: derived resume result below                          | None                                         |

### Reader descriptor

Return minimal Work/Chapter identity and displayed title/type/author data needed by the existing shell; canonical Work slug/Chapter number; a current contentToken; and nullable eligible previous/next Chapter summaries ordered by canonical number, skipping gaps. For illustrated content return ordered active pageId/assetId, dimensions and byte lengths, capped by P04's 500-page bound. Return no public private-page URLs. For text return the existing canonical structured document and server-computed document/block digests needed for locations, not a second text format.

Do not place every Chapter of an unbounded Work into this DTO. Reuse the existing paginated public `/api/v1/content/works/:workSlug/chapters` metadata source for selector data. Integrating full eligible traversal with the existing selector must preserve presentation and bounded fetching; if the existing control cannot express it, record the precise OD-002/OD-003 surface decision rather than add UI or silently omit Chapters.

### Progress read and save

A readable Chapter's progress GET returns `state: none` or `state: saved`. Saved data includes the owned Chapter identity, version, lastCommandId, acknowledged locator/percentage/completedAt/updatedAt and anchor status `valid` or `changed`. No row is created by reading. A valid anchor may resolve to a new page order or an unambiguous exact relocated text block without updating history. A changed result supplies the same-Chapter beginning fallback status, never a fabricated restored location. It remains `state: saved` with its authoritative version N; a later save must use expectedVersion N, not 0. An inaccessible Chapter returns 404; retained-history unavailable presentation belongs to resume/P06-owned views, not a privileged content read.

The save body contains only:

- commandId: UUID retained across retry of this immutable command.
- expectedVersion: nonnegative integer, 0 only for no previous progress; otherwise the last authoritative version.
- contentToken: current authorized Chapter content digest.
- position: strict illustrated/text leading locator from [data-model.md](../data-model.md).
- readingEdge: strict current illustrated page/fraction or text block/fraction identifying successfully displayed reached content.
- approximatePercentage: finite 0–100 browser measurement. Illustrated value must agree with page order/readingEdge; text is validated as a bounded estimate rather than proof of consumption.

The client emits saves only for qualifying foreground reading under FR-019. The server validates current actor/content and membership, never trusting submitted completion or client time. The exact first accepted change from a base wins. Evaluate completion at the unrounded accepted percentage >=75; retain the first completedAt during backward reading. Result `outcome` is saved/unchanged/replayed plus authoritative progress; acknowledgement alone does not certify a currently valid anchor after editorial changes.

Descriptor/anchor reads and programmatic positioning dispatch no save. If no valid acknowledged position survives for current content, including a saved row with a changed anchor, the first useful foreground display after positioning finishes qualifies for a normally coalesced save with current contentToken/locator and the authoritative base version. It needs no extra gesture, dwell timer or control. A fully displayed short Chapter may submit 100%, with completion claimed only after acknowledgement. Prior acknowledged position/completion remains authoritative until success. With a valid saved position, restoration and its initial display cause no save or Work-resume change; later deliberate displayed movement is required. Hidden, speculative, failed, denied or not-yet-displayed content qualifies for none of these initial saves.

Repeated observer callbacks, rerender and remount do not create duplicate initial commands. Failed/uncertain acknowledgement retains the immutable command ID for an eligible retry; it does not re-arm initial-display saving with a new ID. Conflict reconciliation still discards pre-conflict queued work and requires new meaningful reading as below.

Exact retry of the latest accepted immutable command returns its acknowledgement without another version/order/time change. A different payload reusing its commandId returns 409. Once superseded, an old immutable command's expected version is stale: return 409, perform no write and require current-state reconciliation. This bounds receipt storage while preventing old retries from becoming new reading. A command identity includes actor, Chapter, base version and commandId; no promise of a permanent arbitrary-command ledger is made.

If state is unchanged, return unchanged without extra writes/order/time movement. On conflict, refetch own current progress; do not automatically replay queued losing work with a new base. Preserve the viewport, discard pre-conflict queued changes, and require new meaningful reading before a fresh command. One unsettled request remains locked until actual settlement; reset/remount does not unlock it.

### Work resume

One shared service/query derives the greatest acceptedOrder across that user's Work Chapters. P06 list/dashboard integrations must use the same function in a bounded batch, not per-card database queries or a second pointer; exact P06 producer paths must be inspected when that missing prerequisite exists.

- `state: none`: eligible Work with no owned progress; no guessed Chapter/location.
- `state: available`: currently eligible selected Chapter and its canonical destination, resolved valid anchor or changed-location fallback status, acknowledged percentage/completion and version.
- `state: unavailable`: retained owned history whose Work/selected Chapter is no longer eligible; return only the safe unavailable/history-present/completion marker. Omit title/body, page/asset locators, contentToken and destination; never choose a different Chapter.
- Unknown/ineligible Work without owned retained history returns 404, rather than reveal existence.

Fetching this result and programmatic restoration/fallback positioning cause no save/open. A valid restoration and its initial display cause no progress save. After an invalid-anchor fallback finishes, a first actual useful foreground display may qualify for the explicit progress command described above; the lookup/positioning itself has no write effect. Deliberate opens retain their independent intentional-entry rule below, without a new visit ID solely because fallback/content replacement occurred within the same entry. A direct Chapter destination always selects that requested Chapter; it never redirects to the Work's last-read Chapter. All three admitted consumers reconcile with this same result through actual reads.

### Deliberate opens and aggregates

Generate visitId on intentional entry and retain it through remount/retry. Dispatch after eligible foreground text or the first useful image actually displays, never on descriptor/image prefetch. Return only the visit acknowledgement identity/server occurrence time, not total reader activity. Reusing the actor/visit for another Chapter is 409; same-Chapter replay retains original occurredAt. Current authority is rechecked before replay acknowledgement.

Open-command failure does not revoke an otherwise valid read, mark progress saved or fabricate counts. Reuse the same visitId for an eligible deliberate retry; later intentional navigation/reload creates a new visitId. No automatic retry loop, daily cap or per-scroll event is introduced. The existing global and proposed feature limits still apply.

Database-side aggregation uses accepted rows in `[serverNow minus seven days, serverNow]`, counting an inclusive lower boundary and excluding future timestamps. It is an internal source for later approved consumers, not a new public endpoint, home section, dashboard or analytics UI.

## Errors and recovery

| Status | Meaning / handling                                                                                                                                                                                                 |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 400    | Existing `VALIDATION_ERROR`: invalid parsed identity, extra fields, non-finite/out-of-bound location or wrong content kind; existing field-error envelope below; no write                                          |
| 400    | Existing `BAD_REQUEST` for malformed raw query encoding rejected by the existing strictQueryEncoding validation mode; no write. This is distinct from parsed-input validation                                      |
| 401    | Existing authentication outcome for absent/expired/inactive/unverified/suspended account; clear/fence the current scope and use existing safe login return                                                         |
| 403    | Existing CSRF rejection on unsafe requests; no write. No cross-owner existence signal                                                                                                                              |
| 404    | Existing safe not-found policy for unknown/mismatched/ineligible Work/Chapter/page or unauthorized owned resource; zero protected body/descriptors                                                                 |
| 409    | Proposed `READING_PROGRESS_CONFLICT`, `READER_CONTENT_CHANGED`, `READER_COMMAND_CONFLICT` or `READER_VISIT_CONFLICT`; no obsolete overwrite; refetch/reconcile through permitted feedback                          |
| 429    | Existing safe rate-limit envelope and server retry guidance; retain authorized known data/acknowledged progress, do not claim a save or spin retries                                                               |
| 503    | Proposed `READER_CONTENT_UNAVAILABLE` for otherwise eligible missing/corrupt file content or a retryable delivery failure; no success/empty substitution. Unexpected failures remain safe 500, not all renamed 503 |

Apply no-store and redaction on success/error paths, including 401 before routing. HEAD emits no response body, including errors. New schema/error names above are design proposals to implement/document/test together; existing auth/CSRF/validation error codes retain their real source values.

For parsed-input validation, use the existing `ValidationException` and shared `errorEnvelopeSchema`: `success: false`, `statusCode: 400`, `code: VALIDATION_ERROR`, safe `message`, `errors: [{ field, message }]`, `requestId`, `timestamp` and `path`. Each field uses the existing body/params/query prefix exactly once, including semantic content-kind/locator errors; use a safe target-level field for extra fields rather than echoing submitted keys/values. Reuse `fieldErrorSchema`; do not add a reader validation code or `fieldErrors` variant. Enable the current validation middleware's strictQueryEncoding mode for reader inputs. This does not remap unexpected body-parser failures or the distinct 401/403/404/409/429/503 outcomes.

GET/HEAD public metadata, private descriptors/images, resume, preview, progress and completion must create zero opens by themselves. Every unsafe effect has explicit authentication/CSRF, stable output, duplicate/concurrent/rollback evidence and OpenAPI registration. No userId/role or provider secret enters a new browser authority.

## Current implementation boundary (2026-11-16)

The shared OpenAPI reader responses include early 413 PAYLOAD_TOO_LARGE from the
body parser, with private, no-store headers. The browser validates full shared
success/error envelopes and the actual HTTP status before retaining results. It
keeps approved field paths, UUID request IDs and finite bounded Retry-After guidance,
without retaining raw bodies or diagnostics. Text saves retain the bounded submitted
content-area estimate. Per-account ceilings are 60 progress and 30 open writes per
minute; global ceilings are unchanged.

The [Phase 18 exit evidence](../evidence.md#phase-18--verified-denial-resource-and-entry-exit-2026-11-16)
records renewed local complete-feature acceptance against final source; prior
backend admission and bounded presentation authority stand. This contract alone
does not establish those gates. Application rollback
retains all reading history; destructive drops are superseded by the
[recovery correction](../evidence.md#phase-17-t093--recovery-and-acceptance-correction-2026-11-15).

## Phase 19 planned contract correction

**Implemented and verified in Phase 19.** The accepted algorithms, owners and acceptance
order remain in the [Phase 19 design](../plan.md#phase-19-remediation-design-2026-11-16).
No response envelope, progress body, public/admin media permission or schema
migration changes. Other endpoint query/body policies remain unchanged.

### Private page bytes and errors

GET and HEAD `B/pages/:pageId/content?assetId=<descriptor asset UUID>` require
`readerPageQuerySchema`, a shared strict object containing only
`assetId: contentIdSchema`. It is the expected binding of this page, not a direct
asset lookup, authorization token or the whole Chapter contentToken. Send no body.
The API DTO and OpenAPI must reuse that shared query definition. No new request or
exposed response header, CORS setting or per-image descriptor/HEAD probe is added.

| Input/current state                                                          | Required result                                                                                  |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Missing, invalid, repeated/non-scalar assetId or extra query field           | 400 VALIDATION_ERROR; safe query.assetId/target field; no image                                  |
| Malformed raw query encoding                                                 | Existing 400 BAD_REQUEST; no image                                                               |
| Unknown/ineligible Work/Chapter/page, including withdrawal after storage I/O | Existing safe 404; no protected content                                                          |
| Eligible page bound to another asset before or after storage I/O             | 409 READER_CONTENT_CHANGED; no image or replacement asset identity                               |
| Matching asset with unavailable/corrupt storage                              | Existing 503 READER_CONTENT_UNAVAILABLE; no empty success                                        |
| Matching asset/current authority and verified stored bytes                   | 200 unchanged image representation, existing type/length/inline/nosniff/private-no-store headers |

Resolve current page authority before comparing assetId. A mismatch before I/O
must perform no private file read. After I/O, recheck current authority and binding
before delivery. HEAD has no body on success or failure. GET/HEAD have zero
progress/open effects. Page reordering with the same surviving page/asset remains
readable. Matching byte length alone cannot identify equally sized replacements.

The web adapter must send descriptor assetId and verify Blob.size against that
descriptor's byteLength before resource/URL/still admission. A malformed successful
representation becomes safe client INVALID_RESPONSE. A 409 remains page failure,
not Chapter denial. The existing deliberate page retry refreshes the descriptor
through its existing protected QueryClient owner before any stale-generation retry;
a changed descriptor supplies a new binding. Retain other authorized artwork,
numerical budgets, settled-transfer accounting and the intentional visit ID.
Use the existing Arabic image error and retry control; no editable product field.

Compatibility is deliberately coordinated: old clients omitting assetId receive
safe 400. Update API/OpenAPI/shared schemas, web and all verification callers;
never support an unbound fallback request. A later independently authorized release
needs matching API/web artifacts or a paired rollback that retains reader history.

### Save reply correlation and fallback feedback

These are web admission/presentation corrections using the existing wire shapes.
The save adapter requires expectedChapterId as local correlation context,
captured from the authorized descriptor into the immutable save-owner target and never sent in the body. A different Chapter ID selects a different owner; an old receipt cannot be rebound even when token/locator matches. All saved,
unchanged and replayed replies must match that Chapter and the existing Work,
command/locator/outcome/version rules. Before cache cancellation/publication and
receipt clearing, and again after awaited cancellation, verify the live descriptor
still matches Chapter ID, content token and active session/target. Unverifiable
success is uncertain: preserve receipt/history and use authoritative readback;
never automatically retry, mark a rejection or infer access denial from it.

For a resolved changed-anchor entry, keep the existing fallback/prior-completion
qualification until a same-Chapter, strictly newer acknowledged version has a valid
anchor resolved against current content. A delayed read or same-version cached
valid row cannot hide the notice. Readback of a genuinely newer valid row may clear
it; pending/failed/uncertain saves cannot. Both readers keep the existing Arabic
feedback, restoration base, viewport and first-useful-display rules. The exact
pure projection and ordered publication algorithm are owned by the plan.
