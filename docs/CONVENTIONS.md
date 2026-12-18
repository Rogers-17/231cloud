# Code conventions: 231Cloud

> Finalized in increment 1.1 (2026-12-17). Change by pull request; record big changes in `DECISIONS.md`.

## 1. Repository layout

```text
apps/api        Express 5 API, mounted at /api/v1
apps/worker     pg-boss worker (deploy, ai, domains, payments, email, maintenance queues)
apps/web        Next.js 16 App Router (marketing, dashboard, editor, admin)
packages/config     environment parsing and validation (Zod), shared by api and worker
packages/contracts  Zod schemas + types for every request and response
packages/db         Drizzle client, schema, migrations, local PostgreSQL scripts
packages/jobs       pg-boss setup and queue names
packages/providers  adapters + mocks: storage, mail (later AI, payments, registrar, DNS, edge)
packages/ui         design tokens (tokens.css) and shared components
```

## 2. TypeScript

- `strict`, `noUncheckedIndexedAccess`, ESM everywhere (`"type": "module"`).
- **TypeScript runs directly on Node** (built-in type stripping, Node ≥ 22.18). The API, worker and scripts have no compile step: `node src/server.ts`. `tsc` only type-checks (`noEmit`).
  - So: **erasable syntax only** (`erasableSyntaxOnly`): no `enum`, no `namespace`, no constructor parameter properties. Use `as const` objects or Zod enums.
  - Relative imports end in **`.ts`**: `import { x } from './config.ts'`.
  - Type-only imports use `import type` (`verbatimModuleSyntax`).
- Workspace packages export their source by subpath, with no barrel files: `@231cloud/db/client` → `packages/db/src/client.ts` (`"exports": { "./*": "./src/*.ts" }`).
- No `any` without a comment saying why. Named exports only (Next.js pages and config files are the exception, because Next requires default exports).

## 3. API (`apps/api`)

- Module layout: `src/modules/<domain>/{router.ts, service.ts, repo.ts}`. Routers do HTTP only, services hold business rules, repos hold Drizzle queries. Schemas live in `packages/contracts`.
- Paths: plural kebab-case under `/api/v1` (`/api/v1/domain-orders`). JSON: camelCase.
- Envelope: success `{ data, meta? }`; error `{ error: { code, message, details?, requestId } }`. Codes are the `errorCodeSchema` enum in `packages/contracts/src/envelope.ts`.
- Throw `AppError(status, code, message, details?)` for errors the caller may see. Anything else becomes `500 INTERNAL` with details in the log only.
- Every response carries `X-Request-Id`. Validate input **and** output with the contract schemas.
- **Routes are added only with `api.route()`** (`apps/api/src/http/define-route.ts`). It validates params, query and body; validates and strips the response, so a field the schema doesn't list never leaves the server; wraps it in the envelope; and adds the route to the OpenAPI document. Request bodies must be `z.strictObject` (unknown fields are a 400). Handlers get the parsed values as arguments: don't read `req.body` or `req.query` directly.

  ```ts
  api.route({
    method: 'get',
    path: '/organizations/:orgId/projects',
    summary: 'List projects',
    auth: 'required',
    org: { permission: 'projects.read' },
    request: { params: orgParams, query: paginationQuery },
    response: { schema: z.array(projectSchema), statuses: { 200: 'Projects' } },
    handler: async ({ org, query }) => {
      const { items, total } = await listProjects(db, org.scope, query);
      return { data: items, meta: { page: query.page, pageSize: query.pageSize, total } };
    },
  });
  ```

- **Signed-in routes** add `auth: 'required'` (or `'optional'`) to `api.route()`: the handler gets a typed `auth` (`user`, `sessionId`, `csrfToken`), a missing session is `401 UNAUTHENTICATED`, and unsafe methods need the `X-CSRF-Token` header (`403 CSRF_FAILED` otherwise). Clients read `csrfToken` from `GET /me` or the sign-in response and send it on every POST, PUT, PATCH and DELETE. Queries for another user's rows answer `404`, never `403`.
- Status codes: `statuses` lists every status a route returns; the default is the **lowest** one (JavaScript orders numeric keys), so return `status` for the others. `204` sends no body.
- Validation errors are `400 VALIDATION_FAILED` with `details: [{ path: 'body.email', message }]`. Messages describe the expected shape and never repeat the submitted value.
- Unsafe requests with a body must be `application/json` (otherwise `415 UNSUPPORTED_MEDIA_TYPE`). No CORS: the web app and API share one origin.
- After changing a route or contract schema, run `pnpm openapi` and commit `docs/api/openapi.json`; a test fails while it is out of date.
- Lists take `paginationQuery` (`page` ≥ 1, `pageSize` 1–100, default 20) and return `meta: { page, pageSize, total }` (`packages/contracts/src/pagination.ts`).
- Rate limits: one API-wide per-IP ceiling (600/minute, health exempt). Sensitive routes add their own limit with `before: [rateLimit(factory, { name, points, durationSeconds, key })]`, keyed by account or email address rather than IP.
- **Organization routes** add `org: { permission }` (needs `auth: 'required'`). The organization comes from the `:orgId` path parameter, or from a resource with `org: { permission, resolve }` for flat paths like `/projects/:projectId` (the resolver returns the resource's `organization_id`, or null for an unknown or malformed id). The handler gets `org` (`scope`, `role`, `organization`); never read `req.params.orgId` yourself. Order of checks: 401 → CSRF 403 → membership 404 → permission 403 → suspended 403 (writes) → validation 400.
- Permissions come from `ROLE_PERMISSIONS` in `packages/contracts/src/organizations.ts`; add a permission there (and to its test) rather than checking role names in code.
- Tenant repository functions take `scope: TenantScope` as their **first** argument and filter by `scope.organizationId`. Don't import `tenantScope()` outside `apps/api/src/tenancy/`, the worker and tests (ESLint refuses it).
- Every organization route is covered automatically by `apps/api/test/cross-tenant.test.ts`; a new path parameter needs an entry in its `PARAM_FIXTURES`. A parameterized route that isn't an organization route must be listed, with the reason and its own cross-user test, in `USER_SCOPED_ROUTES` (`apps/api/test/route-coverage.test.ts`).
- Idempotency keys on checkout, domain orders, deployments and AI jobs.

## 4. Database

- snake_case tables and columns (Drizzle `casing: 'snake_case'`, camelCase in TypeScript), `timestamptz` in UTC, foreign keys and unique constraints declared in the schema. Name constraints explicitly (`users_email_key`, `users_phone_e164`).
- Primary keys: `primaryId()` from `packages/db/src/schema/types.ts` (`uuid default uuidv7()`, PostgreSQL 18).
- Statuses and roles: `text({ enum })` plus a `CHECK` constraint, never PostgreSQL `ENUM` types (adding a value stays a simple migration).
- `updated_at` is maintained by the `set_updated_at()` trigger: add one for every new mutable table.
- Tokens (sessions, email links, API keys) are stored only as SHA-256 hashes (`bytea`, 32 bytes).
- One file per table in `packages/db/src/schema/`; `schema/index.ts` is the **only** barrel file allowed (Drizzle needs one schema object).
- `audit_logs` is append-only: write entries, never update them.
- **Every table is classified** in `packages/db/src/tenant.ts`: `TENANT_TABLES` (with a `NOT NULL` `organization_id` and an index starting with it) or `GLOBAL_TABLES` (with the reason). A test fails for a table in neither list.
- Membership rules (at least one owner, personal organizations hold only their owner) are deferred constraint triggers checked at **commit**. Tests that roll back must run `set constraints all immediate` to see them.
- In `sql` template literals, escape regex backslashes twice (`'^\\+[1-9]'`): a single `\+` becomes `+`.
- Money: `bigint` minor units + `currency` code. Never floats.
- Migrations: generated by `pnpm db:generate` (Drizzle Kit), reviewed by hand, **forward-only** and backward-compatible with the running version (expand, then contract).
- Business writes and the jobs they trigger go in one Drizzle transaction: `db.transaction(async (tx) => { …; await boss.send(queue, data, { db: jobsDb(tx) }) })` (`packages/jobs/src/boss.ts`, built on pg-boss's `fromDrizzle`). Both commit or neither does.

## 5. Jobs

- Queue names live in `packages/jobs/src/queues.ts` as `<area>.<action>` (`deploy.publish`, `maintenance.heartbeat`).
- Handlers are idempotent; use singleton keys for "one at a time" work, bounded retries and a dead-letter queue.
- Scheduled jobs use the `Africa/Monrovia` time zone.

## 6. Web (`apps/web`)

- **Dashboard and admin follow the Vercel dashboard's layout and feel** (X-17): top bar with organization/project switcher, tabs below it, centred content, dense cards and lists, neutral monochrome surfaces with thin borders, command menu, toasts. Identity stays 231Cloud: never use Vercel's logo, marks, product names, illustrations, text or files. The marketing landing page follows `BRAND_GUIDELINES.md` instead.
- **Components come from shadcn/ui** (added with the `shadcn` CLI), never written from scratch when shadcn has one: Sidebar, Tabs, Command, Dialog/Sheet, Dropdown Menu, Data Table, Form (React Hook Form + the Zod schemas in `packages/contracts`), Chart, Sonner, Skeleton, blocks. A new component needs a reason in the increment plan. shadcn's CSS variables map to the tokens below; light and dark themes.
- **Adding a shadcn component:** from `packages/ui`, run `pnpm dlx shadcn@latest add <name>` (or from the repo root `pnpm dlx shadcn@latest add <name> -c apps/web` for blocks, whose app-specific parts go to `apps/web/src/components/`). Shared components land in `packages/ui/src/components/` and are imported as `@231cloud/ui/components/<name>`. Primitives are **Base UI** (`style: base-nova` in both `components.json` files). After adding: `pnpm lint --fix` and `pnpm format` (the CLI writes its own style), pin any new dependency to an exact version in `packages/ui`, and check that nothing was added to `apps/web/package.json` by mistake.
- `cn()` comes from shadcn's `cn` package (re-exported by `@231cloud/ui/lib/utils`).
- **Written by us** (shadcn has nothing close): `Logo`/`LogoMark`, `StatusDot` (always with a text label), `ThemeToggle`; in `apps/web` (1.8): `TabNav`, `SettingsNav`, the top bar (`AppFrame`) and the organization switcher (shadcn Popover + Command). Anything else new needs a reason in the increment plan.
- **Looks:** the app look is the default (dashboard, admin, sign-in). Wrap the landing page in `.brand` for the brand look. Dark mode is the `.dark` class on `<html>` (next-themes, default "system").
- **Providers:** the root layout only has the theme provider. `TooltipProvider` and `<Toaster />` belong in the layouts that use them (the dashboard layout), so the landing page doesn't load them.
- Colours, radii and fonts come from `packages/ui/src/tokens.css` only. Tailwind's default palette is switched off, so an off-palette colour class doesn't exist, and a test fails if a component or the shared CSS contains a raw colour value. Every text and control colour pair is contrast-checked by `packages/ui/test/contrast.test.ts` in all four looks (app/brand × light/dark): add new pairs there.
- `/design` (development only, 404 in production) shows every token and component; check new components there in both looks and both themes.
- WCAG 2.2 AA, mobile-first, touch targets ≥ 44 px, `prefers-reduced-motion` respected.
- Budgets: landing ≤ 100 KB JS gzip, dashboard initial ≤ 250 KB. Monaco lazy-loaded. Measured 17 Dec 2026: the Next.js + React runtime alone is about 174 KB gzip, so the landing budget can't be met by a Next.js page (open decision D-26). Measured 18 Dec 2026: the dashboard loads 361 KB gzip, over budget (open decision D-27).
- **Layout (1.8):** `src/app/(auth)/` sign-in, sign-up, forgot/reset password, verify email; `src/app/(app)/` the signed-in frame (`SessionProvider`, `AppFrame`, toasts) with `dashboard/`, `[orgId]/` and `account/`. Each page keeps its client form in a sibling file (`sign-in-form.tsx`); `page.tsx` stays a server component with the metadata.
- **Talking to the API:** the browser calls `/api/v1` on the same origin with `api(method, path, schema, { body })` from `src/lib/api.ts`. It sends the cookie and `X-CSRF-Token`, parses the response with the contract's Zod schema and throws `ApiError` (`status`, `code`, `fieldProblems`, `requestId`). Server components never call the API. Lists and pages load with `useApiResource(fetcher, handleAuthError)`; a `401` sends the person to sign-in with `next` set.
- **Forms:** React Hook Form + `zodResolver(<contract schema>)` + shadcn `Field`, through `TextField` / `PasswordField` in `src/components/form-fields.tsx`. Submit with `onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}`; map API errors with `applyApiError()` (field problems go next to the field, the rest into `FormAlert` with the request ID). Forms on pages that render before sign-in use `method="post"`.
- **Redirects:** `src/proxy.ts` checks only whether the session cookie exists (the API decides if it is valid). `next` parameters go through `safeNextPath()`.
- **Permissions in the UI:** show or disable actions with `can(role, permission)` from `packages/contracts`; the API enforces them anyway.
- **Accessibility:** a dialog's confirm button doesn't close a Base UI dialog by itself: control `open`. Lists of `Item`s need `role="listitem"` on each row; no `Separator` inside a list or a `Command` list (use a border).
- Fonts are self-hosted (no runtime requests to Google).
- UI writing follows `BRAND_GUIDELINES.md` §9: `L$1,500`, `17 Dec 2026`, `3:45 PM (Monrovia time)`, `+231 77 000 0000`.

## 7. Configuration and secrets

- Every variable is in `.env.example` with a placeholder. `.env` is git-ignored.
- Parsed with Zod at start-up (`packages/config`). Errors name the variable, never the value.
- Production refuses mocks (`PAYMENT_MODE`, `AI_PROVIDER`, `REGISTRAR_MODE`), local drivers (`STORAGE_DRIVER`, `MAIL_DRIVER`) and placeholder secrets.
- Only `NEXT_PUBLIC_*` variables reach the browser; none of them is a secret.

## 8. Logging

- Pino JSON with `requestId` (and `userId`, `orgId` once auth exists).
- Never log passwords, tokens, cookies, authorization headers, full payment payloads or personal prompts. Redaction paths are in `apps/api/src/logger.ts`.

## 9. Tests

- Vitest, one root config. Test files: `apps/*/test/**/*.test.ts`, `packages/*/test/**/*.test.ts`.
- Database tests use `rollbackRunner()` and `pgErrorCode()` from `packages/db/test/helpers.ts`: each test runs in a transaction that is rolled back, and each expected failure runs in a savepoint.
- Tests that need PostgreSQL call `inject('databaseUrl')`: a throwaway server started once by the global setup (`tests/setup/postgres.ts`) on a random port in a temporary folder, migrated, with pg-boss installed, and deleted afterwards. No Docker.
- Every feature needs authorization tests (including cross-tenant), validation errors and error paths. Payments also need duplicate, late, forged and mismatched webhook tests.
- **Browser tests (Playwright):** `tests/e2e/*.spec.ts`, run with `pnpm test:e2e` against a running app (`pnpm dev`, or a production build with `E2E_BASE_URL`). They use the installed Microsoft Edge (`E2E_BROWSER=chromium` for Playwright's own browser). `tests/e2e/support/` creates users straight in the local database (refuses other databases) and reads email links from `.data/mail`. Every test fails on a page error, a console error or a CSP violation; `accessibilityViolations()` runs axe with the WCAG 2.2 AA rules. Playwright writes its output to the system temp folder (`231cloud-playwright`), never into the repository.

## 10. Formatting and linting

- Prettier: single quotes, 90 columns, trailing commas. LF line endings (`.gitattributes`).
- ESLint flat config (`eslint.config.js`): typescript-eslint strict + type-checked rules for floating promises; Next.js and React Hooks rules for `apps/web`.
- `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm format:check` pass before every commit.
