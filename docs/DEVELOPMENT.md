# Local development: 231Cloud

> Windows 10/11, macOS or Linux. **No Docker, no Redis** (X-08, X-09). Everything runs from pnpm scripts.

## 1. Requirements

| Tool | Version | Notes |
|---|---|---|
| Node.js | **26 LTS** recommended (`.nvmrc`); 22.12 or newer works | `node -v`. Node runs our TypeScript directly, so no build step for the API and worker |
| pnpm | any recent global pnpm (10+) | The repo pins **pnpm 12.30.1** in `package.json` (`packageManager`); your global pnpm downloads and uses it automatically |
| Git | any | Git Bash on Windows |

Nothing else: PostgreSQL 18 comes from the `embedded-postgres` npm package and lives in `.data/postgres`.

## 2. First run

```bash
cd ~/Desktop/libhost
cp .env.example .env
pnpm install
pnpm db:start      # first run: creates .data/postgres, a random password, the database, and fills DATABASE_URL in .env
pnpm db:migrate    # Drizzle migrations + pg-boss schema
pnpm db:seed       # optional: 3 sample accounts (Sample: Kollie's Cookshop, …) on example.com
pnpm dev           # API :4000, worker, web :3000
```

Open:

- http://localhost:3000: the 231Cloud placeholder page.
- http://localhost:3000/status: API health, fetched through the same origin (`/api/v1` is proxied to the API in development).
- http://localhost:4000/api/v1/health: the API directly.

Stop `pnpm dev` with Ctrl+C. PostgreSQL keeps running until `pnpm db:stop`.

Check the API from a terminal. In **Windows PowerShell** type `curl.exe`: plain `curl` there is an alias for `Invoke-WebRequest` and rejects `-i`. In Git Bash, `curl` works.

```powershell
curl.exe -i http://localhost:4000/api/v1/health                              # 200 + X-Request-Id header
curl.exe -i http://localhost:4000/api/v1/nope                                # 404 error envelope
curl.exe -i -H "X-Request-Id: test-12345678" http://localhost:4000/api/v1/health  # header echoed
```

Right after `pnpm dev` starts, or while the API restarts after a file change, `/status` can briefly log `Failed to proxy … ECONNREFUSED`. Wait for `api listening` and reload.

The API and worker restart when a file in their `src/` or in `packages/{config,contracts,db,jobs,providers}/src` is **edited** (`scripts/dev-watch.ts`). Plain `node --watch` isn't used: on Windows, reading a file updates its access time, `node --watch` took that for an edit, and the API restarted every time Next.js compiled a page.

## 3. Commands

| Command | What it does |
|---|---|
| `pnpm dev` | Starts PostgreSQL if needed, then the API, worker and web app together |
| `pnpm db:start` · `db:stop` · `db:status` | Local PostgreSQL on `127.0.0.1:5433` |
| `pnpm db:migrate` | Applies Drizzle migrations, then installs or updates the pg-boss schema |
| `pnpm db:generate` | Generates a migration from schema changes (`packages/db/src/schema`). Pass a name: `pnpm db:generate --name projects`. Read the SQL before applying it |
| `pnpm db:seed` | Adds 3 **sample** accounts with personal organizations and one sample team organization (`@example.com`, names start with "Sample:"). Safe to run twice; refuses non-local databases. Sample accounts have no password and can't sign in: register your own to try the API |
| `pnpm db:reset` | Deletes and recreates the **local** database `cloud231_dev` (refuses any non-local `DATABASE_URL`) |
| `pnpm openapi` | Regenerates `docs/api/openapi.json` from the API routes. Run it after changing a route or contract schema and commit the result (a test fails while it is stale). With `pnpm dev` running, the same document is at `http://localhost:4000/api/v1/openapi.json` |
| `pnpm test` | All tests. Starts its own throwaway PostgreSQL on a random port |
| `pnpm test:e2e` | Browser tests (Playwright, installed Microsoft Edge) against the running app: start `pnpm dev` first. `E2E_BASE_URL=http://localhost:3001` points them at another server, such as a production build |
| `pnpm test:e2e:run` | Browser tests against a **production build**, as CI runs them: starts the API (port 4100), worker and `next start` (port 3001), runs Playwright, stops them. Build first with `API_ORIGIN=http://127.0.0.1:4100` (§8). Works next to a running `pnpm dev` |
| `pnpm lint` · `pnpm typecheck` · `pnpm format` · `pnpm format:check` | As named |
| `pnpm build` | Production build of the web app (API and worker run from source) |

Run `pnpm lint && pnpm typecheck && pnpm test` before every commit.

## 4. Ports and folders

| What | Where |
|---|---|
| Web (Next.js) | http://localhost:3000 |
| API (Express) | http://localhost:4000/api/v1 (listens on 127.0.0.1 only) |
| PostgreSQL | 127.0.0.1:5433, database `cloud231_dev`, user `cloud231` |
| Database files, logs, generated password | `.data/postgres/`, `.data/postgres.log`, `.data/postgres-credentials.json` |
| Stored files (local storage driver) | `.data/storage/` |
| Emails (file mail driver: nothing is sent) | `.data/mail/*.eml` (open with any mail app) |
| Sign up, sign in, forgot password | http://localhost:3000/sign-up · /sign-in · /forgot-password |
| Dashboard (opens your last organization), account, sessions | http://localhost:3000/dashboard · /account · /account/sessions |
| Design preview (every token and component, both looks, light and dark; 404 in production) | http://localhost:3000/design |

`.data/` and `.env` are git-ignored. Deleting `.data/` resets everything; run `pnpm db:start` and `pnpm db:migrate` again.

## 5. Configuration

All settings are in `.env` (copied from `.env.example`). Development defaults use mocks and local drivers: `PAYMENT_MODE=mock`, `AI_PROVIDER=mock`, `STORAGE_DRIVER=local`, `MAIL_DRIVER=file`, `REGISTRAR_MODE=mock`. Production refuses all of these.

- **Gemini (AI builder, Phase 3):** to try the real model, set `AI_PROVIDER=gemini` and `GEMINI_API_KEY` from Google AI Studio. The free tier is fine for development with **made-up content only**: Google may use free-tier prompts to improve its products.
- **`TRUST_PROXY_HOPS`:** leave at `0` locally. In production it is the number of our own proxies in front of the API (CloudFront plus the load balancer), so rate limits see the real client IP.
- **WinAggregator (payments, Phase 4):** `PAYMENT_MODE=test` needs a `wk_test_…` key and the webhook secret. Never put a `wk_live_…` key in a development `.env`.

- **`SESSION_SECRET`:** the API refuses to start without one (≥ 32 characters). `pnpm db:start` (and so `pnpm dev`) writes a random one into `.env` the first time, replacing the placeholder; it never overwrites a real value. Changing it signs everyone out of CSRF (they sign in again).
- **`SITES_DOMAIN` / `NEXT_PUBLIC_SITES_DOMAIN`:** the domain under which project addresses are shown (`site.231cloud.online`). Nothing is served there yet (Phase 2).
- **Emails** are written as files to `.data/mail/*.eml` (`MAIL_DRIVER=file`); nothing is sent. Open the newest one to find a verification or reset link: the token is after `#token=`.

Restart `pnpm dev` after editing `.env`.

## 6. Trying the account API (curl)

With `pnpm dev` running, in a second **Windows PowerShell** window from the repository folder (`curl.exe`, not `curl`). The JSON body is piped into curl (`--data-binary "@-"` reads it from the pipe): Windows PowerShell 5.1 breaks JSON that is passed as an argument, splitting it at every space, whichever quotes you use.

```
'{"name":"Test User","email":"test@example.com","password":"a long test password"}' | curl.exe -i -H "Content-Type: application/json" --data-binary "@-" http://localhost:4000/api/v1/auth/register
Get-ChildItem .data\mail | Sort-Object LastWriteTime | Select-Object -Last 1 | Get-Content
'{"token":"PASTE-TOKEN"}' | curl.exe -i -H "Content-Type: application/json" --data-binary "@-" http://localhost:4000/api/v1/auth/verify-email
'{"email":"test@example.com","password":"a long test password"}' | curl.exe -i -c jar.txt -H "Content-Type: application/json" --data-binary "@-" http://localhost:4000/api/v1/auth/login
curl.exe -i -b jar.txt http://localhost:4000/api/v1/me
curl.exe -i -b jar.txt -X DELETE -H "X-CSRF-Token: PASTE-CSRF-TOKEN" http://localhost:4000/api/v1/me/sessions
```

`PASTE-TOKEN` is the text after `#token=` in the email's link; `PASTE-CSRF-TOKEN` is `csrfToken` from the `GET /me` response. In Git Bash, put the JSON in single quotes after `--data` instead of piping it. Delete `jar.txt` afterwards: it holds a live session cookie.

Organizations (signed in with `jar.txt`, email confirmed):

```
'{"name":"Test Choir"}' | curl.exe -i -b jar.txt -H "Content-Type: application/json" -H "X-CSRF-Token: PASTE-CSRF-TOKEN" --data-binary "@-" http://localhost:4000/api/v1/organizations
curl.exe -i -b jar.txt http://localhost:4000/api/v1/organizations
curl.exe -i -b jar.txt http://localhost:4000/api/v1/organizations/PASTE-ORG-ID/members
```

Another account asking for `PASTE-ORG-ID` gets `404 Organization not found.`

Projects (signed in with `jar.txt`; an unconfirmed email is fine):

```
curl.exe -i -b jar.txt "http://localhost:4000/api/v1/organizations/PASTE-ORG-ID/project-slugs/availability?slug=admin"
'{"name":"Test Bakery","slug":"test-bakery"}' | curl.exe -i -b jar.txt -H "Content-Type: application/json" -H "X-CSRF-Token: PASTE-CSRF-TOKEN" --data-binary "@-" http://localhost:4000/api/v1/organizations/PASTE-ORG-ID/projects
curl.exe -i -b jar.txt http://localhost:4000/api/v1/organizations/PASTE-ORG-ID/projects
'{"name":"Test Bakery and Cafe"}' | curl.exe -i -b jar.txt -X PATCH -H "Content-Type: application/json" -H "X-CSRF-Token: PASTE-CSRF-TOKEN" --data-binary "@-" http://localhost:4000/api/v1/projects/PASTE-PROJECT-ID
curl.exe -i -b jar.txt -X DELETE -H "X-CSRF-Token: PASTE-CSRF-TOKEN" http://localhost:4000/api/v1/projects/PASTE-PROJECT-ID
```

The first call answers `available: false, reason: reserved`. After the delete, `test-bakery` is held 30 days: this organization can take it again, another one gets `409 SLUG_UNAVAILABLE`.

## 7. Troubleshooting

| Problem | Fix |
|---|---|
| `pnpm db:start` says the port is in use | Another PostgreSQL uses 5433. Stop it, or check `pnpm db:status` |
| Health shows `"database": "error"` | PostgreSQL isn't running: `pnpm db:start` |
| Health shows `"jobs": "error"` | The pg-boss schema is missing: `pnpm db:migrate` |
| First `pnpm db:start` is slow | `initdb` runs once; antivirus scanning `.data/` slows it down |
| `ERR_PNPM_UNSUPPORTED_ENGINE` | Node is older than 22.12: install Node 26 LTS |
| PostgreSQL won't start after a crash | `pnpm db:stop`, then `pnpm db:start`; the log is `.data/postgres.log` |
| Old Redis service on port 6379 | Not used by 231Cloud; leave it alone |
| `ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION` | pnpm 12 refuses packages less than a day old (supply-chain safety). Pin the previous version, or wait a day |
| "Access is denied" while reinstalling packages | PostgreSQL runs from `node_modules`: `pnpm db:stop` first |
| `curl : Cannot find drive. A drive with the name 'http'…` | You're in Windows PowerShell: use `curl.exe` |
| curl says `Could not resolve host`, or the API answers "The request body is not valid JSON." | Windows PowerShell split the JSON argument: pipe the body in, as in §6 |
| Ctrl+C left something on port 3000 or 4000 | Find it with `netstat -ano \| findstr :4000` and stop that PID |
| Sign-in says "Something went wrong" and the log shows `ECONNREFUSED` or the API keeps restarting | An older `pnpm dev` is still running in another terminal and holds port 4000. Stop it (Ctrl+C there), then start `pnpm dev` once |
| Browser tests time out on the first pages | `next dev` compiles each page on first visit. Run them again, or against a production build (`pnpm build`, `next start`, `E2E_BASE_URL`) |

## 8. Tests

`pnpm test` runs Vitest across all packages. The global setup starts a temporary PostgreSQL (random port, folder in the system temp directory), applies migrations and installs pg-boss, then removes it after the run. Your development database is never touched.

`pnpm test:e2e` runs the browser tests in `tests/e2e/` with the Microsoft Edge already installed on Windows (no browser download). Start `pnpm dev` first: the tests create accounts in the development database (`e2e-…@example.com`, names starting with "Sample:"; they stay there until `pnpm db:reset`) and read their emails from `.data/mail`. They also run axe accessibility checks (WCAG 2.2 AA) in light and dark, and fail on any console error or CSP violation. Reports and failure screenshots go to the system temp folder (`%TEMP%\231cloud-playwright`); open the last report with `pnpm exec playwright show-report %TEMP%\231cloud-playwright\report`.

`pnpm test:e2e:run` (`scripts/e2e-run.ts`) runs the same tests against a production build without three terminals. Build with the API address it will use, then run:

```
$env:API_ORIGIN = 'http://127.0.0.1:4100'; pnpm build
pnpm test:e2e:run
```

(Git Bash: `API_ORIGIN=http://127.0.0.1:4100 pnpm build`.) It refuses to start if port 3001 or 4100 is taken (change them with `E2E_WEB_PORT`, `E2E_API_PORT`), stops everything it started when the tests end, and keeps the server logs in `%TEMP%\231cloud-e2e`. Extra arguments go to Playwright: `pnpm test:e2e:run tests/e2e/projects.spec.ts`. Only this way runs `tests/e2e/budgets.spec.ts`, which fails when the sign-in page or the dashboard loads more JavaScript than its ceiling (X-23); with `next dev` those tests are skipped.

### CI (GitHub Actions)

`.github/workflows/ci.yml` runs on every push to `main`, every pull request and on demand (**Actions → CI → Run workflow**). Three jobs on Linux, side by side:

| Job | Runs | Reproduce locally |
|---|---|---|
| Format, lint, types, audit | `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm audit --prod --audit-level high` | the same commands |
| Unit and integration tests | `pnpm test` (its own throwaway PostgreSQL, as locally) | `pnpm test` |
| Browser tests (production build) | `pnpm db:start`, `pnpm db:migrate`, the build above, `pnpm test:e2e:run` on Chromium | §8 above (Edge instead of Chromium) |

It needs no secrets: the run creates its own `.env` with a generated database password and session secret. When the browser job fails, the run page has an **e2e-report** download (Playwright report, traces, screenshots, server and PostgreSQL logs; kept 7 days). Open the report with `pnpm exec playwright show-report <unzipped folder>/231cloud-playwright/report`. CI runs Node from `.nvmrc`, so a failure that doesn't happen locally may be a Node version difference, or a file name whose upper/lower case differs from an import (Linux is case-sensitive, Windows isn't).

Dependabot (`.github/dependabot.yml`) opens pull requests for GitHub Actions updates weekly and npm updates monthly, grouped, for packages at least 3 days old.
