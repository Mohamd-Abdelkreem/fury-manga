# Security and authority boundaries

Security is enforced at the actual server/data/media boundary; client guards prevent
misleading display/actions but do not grant permission. Keep authority, access
policy and public projection explicit per endpoint. Apply additional controls
when the feature needs them, not by inventing unrelated security subsystems.

## Fury scope and current-UI boundary

Apply the actual phase's public metadata, current account/ADMIN, publication,
protected-reader and direct-media rules. Inspect current content/media/auth owners;
a well-formed identifier, visible control, published parent or browser route guard
is not a blanket permission. Do not copy Oscar financial, signing, OTP or calendar
requirements into Fury.

Required backend authorization, safe contracts, private/public storage and failure
checks must pass before dependent existing-UI integration. Preserve frontend
presentation under constitution VI. If secure behavior needs an absent confirmation,
authority/error surface or changed static copy, report the precise decision gate;
do not invent UI, silently omit security or hide an outcome to finish the phase.

## Authority table

| Kind                   | Contract                                                                            |
| ---------------------- | ----------------------------------------------------------------------------------- |
| Public credential-free | No ambient session cookies/bearer/CSRF/alternate headers or user refresh            |
| User session           | Existing authentication, current account policy, role/ownership and applicable CSRF |
| Narrow credential      | Only its declared authority; no fallback to a broader signed-in session             |
| Mixed authority        | Explicit protocol/priority and evidence for every accepted combination              |

Authentication establishes identity; services enforce object eligibility close to
the operation. Use current server-authoritative roles/status, not UI claims or a
submitted owner ID. Choose 404 versus 403 according to existence privacy and keep
the choice consistent across endpoints and direct media.

GET/read/copy/share must not perform business commands. Unsafe cookie-auth writes
retain applicable CSRF protection. Rate limits use bounded policies and safe keys;
verify actual store/process scope. Public anti-abuse forms may use honeypots only
under an accepted neutral-response/no-write contract.

## Prove each authority path

In the PLAN blueprint, name the exact route and policy owners, current actors, resource
predicates, expected denial status/code, existence-disclosure policy and observable
data that must stay unchanged. List the actual middleware order, trusted credential
source and cache isolation. TASKS names independent allowed, denied and cross-actor
cases with the relevant HTTP stack and final-state assertions.

Fury's [authentication middleware](../../apps/api/src/middlewares/auth.middleware.ts)
loads the current active, verified account from the server. Use
[role middleware](../../apps/api/src/middlewares/authorization.middleware.ts) where
appropriate and keep target-level authorization at the service/write boundary.
[Cookie configuration](../../apps/api/src/core/config/cookie.config.ts),
[CSRF middleware](../../apps/api/src/middlewares/csrf.middleware.ts) and the
[transport](../../apps/web/src/services/api/api-client.ts) own the existing protocol.
The CSRF middleware compares the readable cookie with the request header. Treat
that double-submit design and the configured origins as specific topology
assumptions. Follow [CORS configuration](../../apps/api/src/core/config/cors.config.ts)
and [proxy configuration](../../apps/api/src/core/config/app.config.ts) when changing
deployment boundaries. An absent Origin header provides no proof of authority.

For a genuinely public operation, verify the final request after client defaults and
interceptors. The accepted library rating-summary call uses `furyPublicRead: true`
through the central client. That path selects Axios's Fetch adapter with
`credentials: "omit"`, removes authority headers and bypasses automatic refresh.
Verify the actual browser request in the relevant topology, including the same-origin
case. `withCredentials: false` alone does not establish same-origin cookie omission. The public endpoint has the same
public contract regardless of ambient credentials. Use a separate accepted contract
when an operation depends on session authority.

## Secrets and cryptography

Passwords use the existing appropriate password-hash primitive; token hashing is
not a password-hashing substitute. Store high-entropy verification credentials as
hashes when recovery is unnecessary. Encrypt a recoverable copy only when approved
business behavior requires it.

If encryption is needed, use a maintained authenticated primitive, correct random
nonce, versioned format, validated key sizes and entity-bound associated data.
Mismatched context must fail. Never retry unrelated database uniqueness errors as
token collisions. Bound genuine collision retries and expose a stable safe failure.

Preserve the current session protocol. Do not store access tokens in browser storage
or create parallel refresh owners. Rotate/revoke according to the server contract.
Refresh revocation alone does not revoke every already-issued stateless access token;
do not promise stronger semantics without implementing them.

## Error and log privacy

Allowlist public output and errors. Never return raw persistence/provider objects,
stack traces or private fields. Redact credentials/cookies/CSRF/passwords, sensitive
bodies, ciphertext and secret-bearing paths in request/response logs and envelopes.
Unknown error objects can retain config, URL, headers or bodies even when their
display message looks safe.

Frontend errors must be sanitized before sensitive query/mutation caches receive
them. The [frontend safe-error example](frontend-standard.md) shows an allowlisted
projection. Test absence across keys/meta/variables/data/errors; gcTime/reset and
display-time normalization alone do not make raw storage safe.

Return paths reject external/protocol-relative/backslash/control/credential-bearing
values, including sensitive path segments/fragments. Secrets must not leak through
server-component props, analytics, DOM fields, storage, build artifacts or telemetry.
Legitimate password input/one-time presentation is transient and cleared according
to the operation, not copied into persistent caches.

For each denial or validation failure, agree on a safe transport outcome first and
map it to the approved actionable Arabic feedback in the feature model. Follow
[the localized error boundary](api-contracts.md#plan-the-localized-error-boundary)
for unknown errors, stable known field paths, retry/reconciliation and draft safety.
Use neutral copy consistent with the existence-disclosure policy. A visible error
must never expose private resource existence, credential-bearing URLs or raw
provider/transport messages. Review both the outgoing envelope and what reaches
browser caches, rendered text and telemetry.

## Async access and browser credential flows

Follow F08/F27's per-resource/session denial owner: transient errors/cache writes/
remounts/old responses cannot undo denial. Only a newer matching authoritative GET
may recover. Independent parent/child resources and clients remain independent.
Use actual handler checks after asynchronous validation, not only disabled UI.

For credential URLs, specify bootstrap, history and canonical sharing deliberately.
Set/verify appropriate no-store/no-referrer/noindex policies on all relevant
documents/redirects. URL cleanup cannot undo upstream logs already written.
Check actual adapter headers and browser Referer/cookies; an API option does not
prove interceptor-level authority isolation.

## Media and external integrations

Validate ownership/access, actual decoded format, byte/pixel/resource bounds and
path containment. Server generates storage paths. Separate public assets from
protected content; page props/API/direct media must agree. Define replacement,
partial failure and safe cleanup. Implement ranges only for supported streaming
requirements, with correct bounds.

Render rich text/comments through an explicit safe representation/sanitization
boundary. A shared access policy prevents API/media/view drift. External scripts/
provider handoffs do not prove delivery or business completion.

## Review evidence

Use sentinel credentials/private values and assert absence in public output, logs,
caches and artifacts where relevant. Exercise wrong owner/role/inactive account,
malformed redirects, direct protected media, stale/duplicate commands and alternate
authority headers. Real browser/provider/deployment claims need their own evidence.

Relevant rules: B12–B17/B19/B20/B22/B23/B29/B30/B40–B42,
F03–F05/F08/F12–F21/F25–F27/F31.
