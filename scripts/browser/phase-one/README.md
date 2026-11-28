# Phase 1 browser regressions

Install the workspace dependencies with `pnpm install --frozen-lockfile`. The runners require Node 24, Docker, and Google Chrome. The default runner uses the pinned Playwright CLI. Set `FURY_PLAYWRIGHT_CLI` to the path of an installed `@playwright/cli` 0.1.25 binary if it is already available locally.

```bash
bash scripts/browser/phase-one/run.sh focused
bash scripts/browser/phase-one/run.sh integrated
bash scripts/browser/phase-one/run.sh admin
```

Each invocation requires loopback ports 31819, 41819 and 55819. It creates a fresh PostgreSQL container, applies the tracked migrations and runs `pnpm db:generate` with the disposable database environment before seeding. It seeds synthetic accounts and published content and starts a production Web and API build. It closes its own browser and stops its disposable services on exit. Diagnostic logs are written to the temporary directory named at the end.

- `focused` runs the recovered same-Work report case in isolation.
- `integrated` runs the historical community and moderation journey, including its sequence before the same-Work report case.
- `admin` exercises independent admin draft edits, individual grant recovery across revocation and removed choices, and bulk receipt recovery after reload and an interrupted receipt read. A loopback fixture holds the synthetic administrator row and observes the PostgreSQL lock chain while Chrome leaves and reopens the form through dashboard history. Manual Resume must finish the original recipient set with one grant and notification per recipient. The suite also checks private note replay after a lost reply, reason validation and stale-version recovery in the existing suspension controls, renewed access after reactivation, support retry, and ordered Chapter assets after an interrupted upload. Each of the nine non-ad sections must render fixture content or a persisted count on navigation and reload at both desktop and mobile RTL widths.

The seed command checks the disposable database identity and media directory. Test account names use the reserved `p08.example.test` domain. Screenshots and browser results go to `output/playwright/phase-one-repair/`.
