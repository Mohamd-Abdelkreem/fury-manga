# Local advertising and Adsterra handoff

## Local operation

Use Node 24, the workspace pnpm version and an isolated PostgreSQL database. With the project environment configured for that database, run `pnpm db:generate`, `pnpm db:migrate:deploy` and `NODE_ENV=development HOME_AD_PREVIEW_ENABLED=true pnpm dev`. Set the flag in the API environment if starting services separately. Restart the API after changing it. No account, provider identifier or ad script is required.

Open `/admin/ads` as an active administrator. The preview buttons ignore saved switches and public cooldowns. To see public simulations enable global delivery, the format and, for banners, the placement. Use a new browser context for independent cooldown tests. For an immediate Popunder test, turn off interstitial and push first. A permitted click opens a same-origin blank document populated locally and detached from its opener. It does not trigger an external navigation or force the tab into the background.

| Surface                           | Banner                     | Push | Interstitial on arrival | Explicit Popunder test |
| --------------------------------- | -------------------------- | ---- | ----------------------- | ---------------------- |
| Home                              | Before Latest Releases     | Yes  | No                      | No                     |
| Discover and Stories              | Independent, after filters | Yes  | Yes                     | Yes                    |
| Work detail                       | No                         | Yes  | Yes                     | Yes                    |
| All others including both readers | No                         | No   | No                      | No                     |

The API selects disabled or local delivery in `apps/api/src/core/config/advertising.config.ts`. Only the four page entry points consume `GET /api/v1/advertising/preview`. The server reads it concurrently with content, without credentials or caching, with a 300 ms timeout. Failures omit previews. The Home-only API remains compatible. Admin PATCH accepts one versioned switch or integer interval from 1 to 1440 minutes. The singleton retains the latest actor, time and version. Only the private response includes time and version.

The browser displays a single 728 × 90 responsive banner per eligible mount without refresh. In `apps/web/src/features/advertising`, `model/frequency.ts` applies push, interstitial and Popunder defaults of 10, 20 and 30 minutes. Every disruptive format also respects a shared five-minute minimum. Interstitial takes priority over push. Automatic displays use Web Locks when available. Storage is origin-local and a failed storage check suppresses delivery. Cross-tab exclusion is best effort for synchronous popup gestures and browsers without Web Locks. Invalid timestamps suppress attempts. After correcting the clock, clear only the local test key `fury:local-ad:v1` if necessary.

## Future production work requires separate approval

1. Obtain approved domains, exact placement sizes, deployment-managed zone identifiers and verified provider snippets. Keep secrets server-side. Validate approved origins and CSP, privacy requirements, failure handling and consent before loading anything. Never accept script source or HTML from admin settings.
2. Extend the config selector and `apps/api/src/modules/advertising/delivery-eligibility.ts` only after capability verification. Add a sibling to `components/local-provider.ts`. Load only after an affirmative surface decision, deduplicate initialization, provide teardown on navigation and leave browsing intact on failure. Keep disabled as the fallback. Never use the preview flag for live delivery.
3. Bind each approved banner to its existing AdvertisementSlot. Verify responsive sizes, actual render confirmation and no automatic refresh. Only allow independently approved placements.
4. Confirm with the account manager whether Social Bar offers separate zones or reliable selection for push and interstitial. If bundled, constrain delivery to the intersection of permitted surfaces and obtain approval for a truthful shared control before enabling it. Verify provider caps, retries, cleanup and actual display callbacks. Fury can limit opportunities and enforce spacing before requesting a format. Provider-internal impressions and frequency require provider controls or confirmed callbacks.
5. Verify Popunder availability, gesture requirements, popup blocking, click ownership and target preservation separately. Keep it off if ordinary navigation could be intercepted or format isolation cannot be confirmed.
6. After domain approval, repeat desktop and mobile network, bundle, layout and navigation checks with the approved provider, including failure, Back, Forward, two tabs and both readers. Require zero execution on excluded routes. Validate counts and revenue only against provider reporting.
7. For an immediate stop, disable the global switch and shut down the provider at deployment or provider level. Saved changes affect the next decision. Already open documents are not polled. Require an independently verified emergency stop for active live sessions before launch.

## Local evidence on 2026-12-22

The browser run used isolated PostgreSQL 18, the phase-one seed with 11 published Works and both Chapter types, Chrome and local API/Web ports 41822/31822. Development was served from an isolated copy of Web source to preserve an existing dev process. The production Web build used port 31823 against the preview-enabled API. API production suppression was separately tested through Express. The Playwright callback in [preview.js](../scripts/browser/advertising/preview.js) assumes this disposable development origin with all switches enabled. Local captures and filtered request logs are in `output/playwright/ads22/`.

| Warm reload load event, ms | 1440 × 900 before / after | 390 × 900 before / after |
| -------------------------- | ------------------------- | ------------------------ |
| Home                       | 538 / 307                 | 314 / 319                |
| Discover                   | 391 / 312                 | 365 / 500                |
| Stories                    | 309 / 364                 | 346 / 333                |

Single development samples measured the same content before changes and with previews enabled. Resource Timing transfer totals varied by less than 3 KB per comparison. Cross-origin sizes may be hidden. Results include development tooling and warm caches. The mobile Discover increase warrants repeated profiling before launch. These measurements do not establish production latency or CLS compliance.

Review covered B01–B05 and B33 in the controller, service, projection and shared contracts, active-admin authorization and version checks in Express, and F28–F31 in AdminAds, preview dismissal, browser and accessibility tests. The local scope excludes live provider-admission, revenue and release acceptance.
