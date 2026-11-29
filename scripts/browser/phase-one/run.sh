#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../../.."
mode=${1:-integrated}
case "$mode" in
  focused|integrated|admin) ;;
  *) echo "Usage: bash scripts/browser/phase-one/run.sh [focused|integrated|admin]" >&2; exit 2 ;;
esac
for port in 31819 41819 55819; do
  if lsof -tiTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; then
    echo "Disposable browser port $port is already in use." >&2
    exit 2
  fi
done

umask 077
browser_run=$(mktemp -d "${TMPDIR:-/tmp}/fury-phase-one-browser.XXXXXX")
browser_run=$(cd "$browser_run" && pwd -P)
session="fury-phase-one-${browser_run##*.}"
container="$session"
artifacts=output/playwright/phase-one-repair
mkdir -p "$browser_run/media" "$artifacts/phase-19"
if [[ -n "${FURY_PLAYWRIGHT_CLI:-}" ]]; then
  browser_cli=("$FURY_PLAYWRIGHT_CLI")
else
  browser_cli=(npx --yes --package=@playwright/cli@0.1.25 playwright-cli)
fi
api_pid=
web_pid=
lock_pid=
container_started=
session_started=
cleanup() {
  if [[ -n "$session_started" ]]; then "${browser_cli[@]}" -s="$session" close >/dev/null 2>&1 || true; fi
  if [[ -n "$web_pid" ]]; then kill "$web_pid" 2>/dev/null || true; fi
  if [[ -n "$api_pid" ]]; then kill "$api_pid" 2>/dev/null || true; fi
  if [[ -n "$lock_pid" ]]; then kill "$lock_pid" 2>/dev/null || true; wait "$lock_pid" 2>/dev/null || true; fi
  if [[ -n "$container_started" ]]; then docker stop "$container" >/dev/null || true; fi
  echo "Disposable server logs: $browser_run"
}
trap cleanup EXIT
trap 'exit 130' INT TERM

export POSTGRES_PASSWORD
POSTGRES_PASSWORD=$(node -p 'require("node:crypto").randomBytes(24).toString("hex")')
export DATABASE_URL="postgresql://fury_browser:$POSTGRES_PASSWORD@127.0.0.1:55819/fury_phase_one_browser?schema=public"
export API_HOST=127.0.0.1 API_PORT=41819 CORS_ORIGINS=http://localhost:31819 WEB_APP_URL=http://localhost:31819
export NEXT_PUBLIC_API_URL=http://localhost:41819/api/v1 SERVER_API_URL=http://127.0.0.1:41819/api/v1
export SITE_ORIGIN=https://fury-browser.example.test
export MEDIA_STORAGE_ROOT="$browser_run/media" EMAIL_PROVIDER=console LOG_LEVEL=silent API_RATE_LIMIT_MAX=10000
export AUTH_COOKIE_SAME_SITE=lax NEXT_TELEMETRY_DISABLED=1
for secret in AUTH_JWT_SECRET AUTH_REFRESH_JWT_SECRET AUTH_VERIFICATION_JWT_SECRET AUTH_RESET_JWT_SECRET; do
  export "$secret=$(node -p 'require("node:crypto").randomBytes(32).toString("hex")')"
done

docker run -d --rm --name "$container" -p 127.0.0.1:55819:5432 \
  -e POSTGRES_USER=fury_browser -e POSTGRES_DB=fury_phase_one_browser -e POSTGRES_PASSWORD postgres:18.4 >/dev/null
container_started=1
for attempt in {1..30}; do
  if docker exec "$container" pg_isready -h 127.0.0.1 -U fury_browser -d fury_phase_one_browser >/dev/null; then break; fi
  sleep 1
done
NODE_ENV=test pnpm db:migrate:deploy
NODE_ENV=test pnpm db:generate
NODE_ENV=test pnpm --filter @fury/api exec tsx --conditions=development src/test-support/phase-one-browser-seed.ts "$mode"
NODE_ENV=production pnpm exec turbo run build --filter=@fury/api --filter=@fury/web

NODE_ENV=test node apps/api/dist/server.js >"$browser_run/api.log" 2>&1 &
api_pid=$!
(
  cd apps/web
  NODE_ENV=production exec node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 31819
) >"$browser_run/web.log" 2>&1 &
web_pid=$!
for attempt in {1..40}; do
  if curl -fsS -o /dev/null http://localhost:41819/api/v1/content/catalog/works/p08-proof-manga &&
    curl -fsS -o /dev/null http://localhost:31819/; then break; fi
  sleep 1
done
curl -fsS -o /dev/null http://localhost:41819/api/v1/health/ready
journey=community
lock_origin=
if [[ "$mode" = admin ]]; then
  journey=admin
  node scripts/browser/phase-one/bulk-row-lock.mjs "$browser_run/lock-port" >"$browser_run/lock.log" 2>&1 &
  lock_pid=$!
  for attempt in {1..30}; do
    if [[ -s "$browser_run/lock-port" ]]; then break; fi
    if ! kill -0 "$lock_pid" 2>/dev/null; then break; fi
    sleep 0.2
  done
  [[ -s "$browser_run/lock-port" ]] || { echo "Could not start the disposable row-lock fixture." >&2; exit 1; }
  lock_origin="http://127.0.0.1:$(cat "$browser_run/lock-port")"
fi
node --input-type=module -e '
import { readFileSync, writeFileSync } from "node:fs";
import { communityWriteLimits } from "./apps/api/dist/core/config/rate-limit.config.js";
const [output, fixture, journey, lockOrigin] = process.argv.slice(1);
const source = readFileSync(`scripts/browser/phase-one/${journey}-journey.js`, "utf8");
writeFileSync(output, source.replace(`"__FURY_FIXTURE_DIRECTORY__"`, JSON.stringify(fixture)).replace(`"__FURY_LOCK_ORIGIN__"`, JSON.stringify(lockOrigin)).replace(`"__FURY_COMMUNITY_WRITE_LIMIT__"`, JSON.stringify(communityWriteLimits.user)).trim().replace(/;$/, "") + "\n");
' "$browser_run/journey.js" "$browser_run" "$journey" "$lock_origin"
"${browser_cli[@]}" -s="$session" open --browser=chrome "http://localhost:31819/?p08=$mode"
session_started=1
"${browser_cli[@]}" -s="$session" run-code --filename "$browser_run/journey.js" | tee "$artifacts/$mode.log"
node --input-type=module -e '
import { readFileSync } from "node:fs";
const [file, mode] = process.argv.slice(1);
const result = readFileSync(file, "utf8").match(/^### Result\r?\n([^\r\n]+)/m);
if (result === null) process.exit(1);
const report = JSON.parse(result[1]);
if (report.mode !== mode || !Array.isArray(report.results) || report.failures?.length > 0) process.exit(1);
' "$artifacts/$mode.log" "$mode"
