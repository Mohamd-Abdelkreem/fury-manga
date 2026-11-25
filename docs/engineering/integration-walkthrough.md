# Integration walkthrough for the current account display name

The settings screen already updates the current account through the real
Express and PostgreSQL path. Trace this narrow operation before designing
another authorized integration. The [frontend standard](frontend-standard.md)
owns presentation, [API contracts](api-contracts.md) owns the wire contract,
and [implementation handoff](../workflow/implementation-handoff.md) owns the
blueprint and task brief.

## 1. Identify the editable field and the safe response

`updateProfileBodySchema` accepts a strict object with `fullName` as its only
supported field and requires that field for a valid update. It rejects empty
objects, unknown fields, whitespace-only input and names longer than 150
characters. `UpdateProfileBody` derives from that schema. The user projection
inside `AuthUserData` includes account identity, display name, email, role,
status and timestamps. Email is visible and read-only on this form. The response
does not include phone, password or token fields. See
[request schema](../../packages/contracts/src/auth/auth.schema.ts),
[safe account schema](../../packages/contracts/src/account/account.schema.ts)
and [HTTP envelope](../../packages/contracts/src/http/http.schema.ts).

## 2. Locate the existing Arabic form and transport

The workspace SettingsScreen composes ProfileForm. The form reads the current
account through `useSession`, registers `fullName` through React Hook Form with
the shared schema and uses the existing FormField for the label and accessible
error association. The current draft derives from reactive `values`. Its submit
handler awaits `useUpdateProfile` and disables the button while submitting.
See [SettingsScreen](../../apps/web/src/features/account/components/SettingsScreen/SettingsScreen.tsx),
[ProfileForm](../../apps/web/src/features/users/components/profile-form.tsx) and
[FormField](../../apps/web/src/components/forms/form-field.tsx).

The feature API sends `PATCH /users/me` through the central Axios client. Under
the default API prefix this reaches `PATCH /api/v1/users/me`. The authenticated
client attaches the access token from module memory and the CSRF value from the
readable cookie for the unsafe request. Keep transport and refresh policy in this
owner. See [feature API](../../apps/web/src/features/users/api/users.api.ts),
[central client](../../apps/web/src/services/api/api-client.ts) and
[API configuration](../../apps/api/src/core/config/app.config.ts).

## 3. Trace authority and persistence

The API composes the users router at `/users`. The `/me` patch establishes
the actor with authentication, checks CSRF and parses the body using a DTO alias
of the shared schema. Express then invokes `UsersController.updateMe`.
The controller passes the parsed DTO and authenticated ID to
`UsersService.updateCurrentUser`. The service checks the current account and
updates only its trimmed display name. An unchanged value returns the current
projection. See [API composition](../../apps/api/src/router.ts),
[routes](../../apps/api/src/modules/users/users.routes.ts),
[DTO alias](../../apps/api/src/modules/users/dto/update-profile.dto.ts),
[controller](../../apps/api/src/modules/users/users.controller.ts) and
[service](../../apps/api/src/modules/users/users.service.ts).

`SAFE_USER_SELECT` and `mapSafeUser` define the explicit projection and date
serialization. `ResponseHelper.ok` sends the mapped user as `data.user` in
the success envelope with a request ID. The operation is recorded in OpenAPI.
See [mapper](../../apps/api/src/modules/users/users.mapper.ts),
[response helper](../../apps/api/src/core/responses/api-response.ts) and
[OpenAPI](../../apps/api/src/infrastructure/openapi/openapi.ts).

## 4. Follow confirmation and rejection back to the user

The feature API returns the unwrapped account payload. On success, the mutation
updates `AUTH_SESSION_QUERY_KEY` with that account. ProfileForm then shows its
existing Arabic saved notice. When the request rejects, the form maps recognized
field paths with `applyApiFormError` and passes its action message through
`localizeAuthMessage`. The display-name input has its own Arabic validation
feedback. A network failure uses the existing Arabic message asking the user to
check the connection and try again. See
[profile hook](../../apps/web/src/features/users/hooks/users.hooks.ts),
[session hook](../../apps/web/src/features/auth/hooks/auth.hooks.ts),
[form error helper](../../apps/web/src/shared/forms/form.ts) and
[auth messages](../../apps/web/src/features/auth/utils/auth-messages.ts).

Before reusing the pattern, record these limitations in the technical plan when
they affect the selected operation.

- The current account adapter uses an Axios response generic. New or changed
  adapters must parse the unknown envelope and domain payload at runtime.
  A parser failure needs its own safe error category and Arabic recovery
  message. See [API contracts](api-contracts.md).
- ProfileForm uses reactive server values without a dirty-draft protection
  option. A later account result can reset the local draft. Plan initialization,
  reconciliation and conflict behavior for an affected editor. See
  [F07](frontend-standard.md#f07--detail-forms-and-dirty-draft-preservation).
- The profile service checks the account and then updates by ID in separate
  persistence operations. Its current path has no stale-write version contract.
  Where authority or expected state can change before the write, specify and
  verify the required write-time predicate or transaction. See
  [data patterns](data-patterns.md).

## 5. Match the evidence to the boundary

The profile component test asserts the submitted display name, disabled email
field, absence of a phone control and visible Arabic save confirmation using a
mocked mutation. The account feedback test uses real components, hooks,
QueryClient and Axios interceptors with a replaced transport adapter. It checks
Arabic network feedback, preservation of the access token and absence of a false
saved notice. The latter suite also tests password field retention across server
rejection and rate limiting. See
[profile form tests](../../apps/web/src/features/users/components/profile-form.test.tsx)
and [account feedback tests](../../apps/web/src/features/account/components/account-feedback.test.tsx).

The API integration case exercises real registration, login, current-user read
and display-name update through the actual middleware stack with disposable,
migrated PostgreSQL. It checks missing and mismatched CSRF rejection and that
phone input is rejected and phone output is absent. These source references define
the coverage. Record executed results separately when validating a future change.
Browser focus, hydration, draft races and malformed success responses need their
own evidence where affected. See [API tests](../../apps/api/src/app.integration.test.ts)
and [testing](testing.md).
