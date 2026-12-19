# AGENTS.md

Guidance for AI coding agents and contributors working in this repository.

## Project summary

URL Shortener is a React 19 single-page application (Vite + React Router) served by
an Express 5 JSON API written in TypeScript, styled with a custom light/dark/system
theme, and validated with Zod. The React client builds to `dist/client`; the Express
server builds to `dist/bin/www.js`. Signing in is required to shorten or manage URLs:
unauthenticated `/shorten` visits redirect to `/login`, and protected API routes return
`401`. Data is stored in Turso/libSQL when `TURSO_DATABASE_URL` is set, otherwise
PostgreSQL when `POSTGRES_URL` is set, otherwise SQLite locally/tests.

## Branch and collaboration rules

- The `dev` integration branch is permanent and must never be deleted, locally or on
  `origin` (never run `git branch -d/-D dev` or `git push origin --delete dev`).
- The `master` production branch is also permanent and must never be deleted locally or on
  `origin`.
- Never commit directly to `dev` or `master`. Create feature/fix branches from `dev` and open
  every pull request against `dev`.
- Promote tested integration work to production only with a `dev` -> `master` pull request.
- Do not force-push, rewrite shared history, or push/update a pull request unless the user
  explicitly asks for it. Commit locally first and summarize the result.
- Keep commits focused and describe the change in the imperative mood.
- Do not commit `.env`, `database.sqlite3`, `coverage/`, `dist/`, or `node_modules/`.
- Before finishing a change, run `pnpm check` (typecheck + 100% coverage tests + production
  build). Report the exact commands and results.

## Toolchain

- **Node.js:** `>=22.12.0`; use the version in `.node-version` (24.24.0) for local
  development and CI. The Docker image tracks Node 25 (`node:25-trixie-slim`).
- **Package manager:** pnpm only. The pinned version is `pnpm@12.30.1` in `package.json`
  (`packageManager`). Do not use `npm install` or create a `package-lock.json`.
- **TypeScript:** strict ESM (`"type": "module"`, `module`/`moduleResolution: NodeNext`).
  Relative imports in `src/` and `tests/` must include the `.js` extension. Use
  `import type` for type-only imports (`verbatimModuleSyntax` is enabled).
- **Build:** `vite.config.ts` builds the React client to `dist/client`;
  `vite.server.config.ts` bundles the Express server to `dist/bin/www.js`. `tsc` is used
  for typechecking only (`noEmit: true`) and includes tests and config files.
- **Supply chain:** security overrides and `allowBuilds` live in `pnpm-workspace.yaml`
  (pnpm 12 ignores a `pnpm` field in `package.json`). Keep `minimumReleaseAgeExclude`
  entries for the TypeScript 7 native packages if TS 7.1.2 is used. Run `pnpm audit` when
  changing dependencies.
- Do not import test globals implicitly: tests use `types: ["node"]`, so import
  `describe`, `it`, `expect`, `vi`, etc. from `vitest`.

## Common commands

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Start Vite with HMR on `PORT` (default 3000) and the Express API watcher on `PORT + 1` together |
| `pnpm typecheck` | Run `tsc --noEmit` across `src/`, `tests/`, and config files |
| `pnpm test` | Run Vitest once |
| `pnpm test:coverage` | Run Vitest with the 100% per-file coverage gate |
| `pnpm build` | Build the React client (`dist/client`) and Express server bundle (`dist/bin/www.js`) |
| `pnpm check` | Run typecheck, coverage tests, and build (required before commit) |
| `pnpm start` | Run the built server (`node dist/bin/www.js`) |

## Application architecture

```
index.html                  Vite HTML shell with inline pre-paint theme initialization
src/
  app.ts                    Express app, static client assets, API routes, health check, error handler
  server.ts                 Port parsing, HTTP server lifecycle, error/listening helpers
  bin/www.ts                CLI entrypoint + testable isMainModule/runCli guard
  db.ts                     Schema sync and idempotent admin seeding
  client/
    main.tsx                React entry point mounted into #root
    App.tsx                 BrowserRouter routes, RequireAuth on /shorten, unknown-path redirect
    auth.tsx                AuthProvider, /users/me lookup, useAuth, logout state
    api.ts                  Typed fetch helpers (shorten, login, register, current user, logout)
    theme.tsx               Theme utilities, persistence, ThemeSwitcher component
    styles.css              Theme tokens, layout, components, responsive styles
    components/             SiteLayout, RequireAuth, PasswordInput, and StatusAlert
    pages/                  HomePage, ShortenPage, LoginPage, RegisterPage
  config/database.ts        Sequelize factory (Turso/libSQL, PostgreSQL, or SQLite config)
  config/libsql.ts          sqlite3-compatible dialect adapter over @libsql/client
  config/env.ts             dotenv side-effect import
  models/                   Sequelize models + auth hooks
  controllers/              JSON route handlers (users, urls, stores)
  routes/                   Express routers + auth/validation wiring
  validation/schemas.ts     Zod schemas and inferred input types
  middleware/auth.ts        requireAuth session guard (401 JSON)
  middleware/validate.ts    Reusable Zod validation middleware
  utils/                    Path resolution, error/password helpers
  types/                    express.d.ts (session userId, req.validated) and assets.d.ts (CSS imports)
scripts/dev.mjs             Runs Vite on PORT and the Express API watcher on PORT + 1
vite.config.ts              Client build, dev server, and API/slug proxy
vite.server.config.ts       Express server bundle configuration
config/config.json          Development/test/production SQLite defaults
tests/                      Vitest suites (server + jsdom React), setup, and HTTP mock helpers
```

Startup flow: `src/bin/www.ts` guards on `process.argv[1]`, calls `startServer()` in
`src/server.ts`, which parses `PORT`, runs `initializeDatabase()` (sync + optional admin
seed), and only then listens. `getProjectRoot()` walks up from the bundled file to find
`package.json`; keep using it instead of assumptions about `__dirname` because the built
entry lives under `dist/bin/`.

Serving flow: in production Express serves `dist/client` static assets and sends
`dist/client/index.html` for `/`, `/shorten`, `/login`, and `/register` (React Router handles
client-side navigation). Unauthenticated `/shorten` visits render `RequireAuth`, which checks
`/api/v1/users/me` and redirects to `/login`; public short-link redirects (`GET /:slug` and
`GET /api/v1/urls/:slug`) do not require a session. In development Vite serves the client on
`PORT` (default 3000) while proxying `/api`, `/health`, and single-segment slugs to the Express
watcher on `PORT + 1`. Keep the server's `clientRoutes` list in sync with routes in
`src/client/App.tsx`.

## Environment and database rules

Key variables are documented in `example.env`. Never commit real secrets.

- `NODE_ENV=production` requires a non-empty `SESSION_SECRET`; `src/app.ts` throws at
  startup otherwise. Tests cover this path.
- Database selection priority is Turso/libSQL (`TURSO_DATABASE_URL`, optional
  `TURSO_AUTH_TOKEN`), then PostgreSQL (`POSTGRES_URL`, with `PGSSL=true` enabling SSL
  with `rejectUnauthorized: false`), then SQLite via `config/config.json`; tests use
  `:memory:`, and the Turso integration suite uses a local `file:` libSQL URL.
- Turso uses the official `@libsql/client` behind `src/config/libsql.ts`, a
  sqlite3-compatible dialect module plugged into Sequelize's sqlite dialect. It maps
  `BEGIN`/`COMMIT`/`ROLLBACK` to `@libsql/client` transactions, queues operations per
  connection, and converts result rows/metadata for Sequelize. Keep `storage` set to the
  Turso URL and `dialectOptions.mode` set to `OPEN_READWRITE` so Sequelize does not call
  `mkdirSync` on a URL.
- Sessions store `req.session.userId`; login regenerates the session before setting it,
  logout destroys it and clears `connect.sid`, and `requireAuth` rejects missing session
  user IDs with `401` JSON. Public endpoints are `/health`, SPA shells, register, login,
  logout, and public slug redirects. All URL mutations, `/api/v1/users/me`, user
  list/profile/mutation routes, and store routes are protected by `requireAuth`.
- Session cookies are `httpOnly`, `sameSite: lax`, and `secure` in production behind
  Render's proxy (`trust proxy` is enabled).
- Admin seeding is idempotent. `ADMIN_USER` (JSON) takes precedence over individual
  `ADMIN_*` variables. Passwords must satisfy the strong-password policy: 8–255 chars with
  uppercase, lowercase, digit, and special character.
- Use a separate Turso database and token for local development; keep production database
  credentials in the Render service environment.
- `initializeDatabase()` runs `sequelize.sync({ logging: false })`; there are no migration
  files. Models and the session table are created from Sequelize definitions.

## Validation and security

- Every body, query, and route param that reaches a controller must pass through the Zod
  `validate` middleware. Controllers read inputs from `req.validated` and cast to the
  inferred types in `src/validation/schemas.ts`; do not read raw `req.body`/`req.query` for
  validated fields.
- API validation failures return JSON `{ success: false, msg, errors }` with HTTP 400.
- Protected routes must include `requireAuth` before validation/handlers and return
  `401` `{ success: false, msg: 'Please sign in to continue' }` when unauthenticated.
  Keep public register/login/logout and public short-link redirect routes accessible.
- Use parameterized Sequelize methods (`where`, `findByPk`, model updates/destroys). Never
  concatenate user input into SQL or use `sequelize.query` with interpolation.
- Keep the password policy in sync between `src/validation/schemas.ts`, the Sequelize
  model validation, and the registration form pattern/hint in
  `src/client/pages/RegisterPage.tsx`.
- React escapes untrusted output by default; do not use `dangerouslySetInnerHTML` or inject
  untrusted HTML. Request bodies are limited to 10kb. Error stack/details are only exposed
  in JSON responses when Express `env` is `development`.

## UI and theme rules

- UI is React 19 + React Router in `src/client/`, with one CSS file
  (`src/client/styles.css`) and theme logic in `src/client/theme.tsx`.
- Themes are driven by CSS custom properties on `:root[data-theme="light"]` and
  `:root[data-theme="dark"]`, with a `prefers-color-scheme` fallback. Supported
  preferences are `light`, `dark`, and `system`, persisted in localStorage under
  `theme-preference`.
- The inline script in `index.html` sets the theme before paint to avoid flashing.
  `ThemeSwitcher` updates buttons' `aria-pressed` state and listens for OS color-scheme
  changes when the preference is `system`.
- Every page renders through `SiteLayout` with the shared header, navigation, theme
  switcher, and footer. Keep controls keyboard accessible and responsive. Use React
  `<Link>` for internal navigation and call JSON API helpers from `src/client/api.ts`.
- Auth UI lives in `src/client/auth.tsx` (`AuthProvider`, `useAuth`) and
  `src/client/components/RequireAuth.tsx`. Protected pages must stay inside
  `RequireAuth`; the header renders `Sign out` for signed-in users and
  `Sign in`/`Get started` otherwise. Login stores the returned user in auth context and
  navigates to `/shorten`.
- When UI changes, regenerate the real browser screenshots in `docs/screenshots/` and
  update references in `README.md` if screenshots are added or renamed.

## Testing requirements

- `vitest.config.ts` enforces **100% coverage for every `src/**/*.{ts,tsx}` file** (lines,
  functions, branches, statements; `src/types/**/*.d.ts` excluded). Do not lower
  thresholds, add broad excludes, or delete tests to make coverage pass — add focused
  tests and remove dead code instead.
- `vitest.config.ts` defaults to the `node` environment. React tests live in
  `tests/client.test.tsx` with `// @vitest-environment jsdom`, Testing Library, and
  `@testing-library/user-event`; stub `fetch` and `window.matchMedia` locally and restore
  globals after each test.
- `tests/setup.ts` sets `NODE_ENV=test` and blanks local env keys (including
  `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`) before modules load. Any test that mutates
  `process.env` must restore it, and tests using the shared Sequelize instance must close
  it in `afterAll` when the module is loaded fresh.
- `tests/app.test.ts` covers HTTP routes through Supertest with in-memory SQLite;
  `tests/app-production.test.ts` dynamically re-imports modules with a fresh module graph to
  test production branches. `tests/libsql-adapter.test.ts` unit-tests the libSQL adapter and
  `tests/turso-app.test.ts` runs full app integration against a temporary `file:` libSQL
  database (sync, seeding, sessions, constraints, restart persistence). `tests/controllers.test.ts`
  and others cover controller/model failures with spies. `tests/mockHttp.ts` provides
  lightweight request/response mocks.
- Tests run with `fileParallelism: false` so module-level DB state stays deterministic.
- The bcrypt hashing cost is real; use async tests and keep the suite reasonably fast.

## CI, containers, and deployment

- `.github/workflows/ci.yml` runs install, typecheck, 100% coverage (uploads report), and
  build on pushes to `dev` and `master` and on all pull requests.
- `.github/workflows/dependency-checks.yml` runs dependency review on PRs, `pnpm audit`
  on pushes/PRs/schedule, and an informational outdated-dependency summary. Dependabot
  updates npm, GitHub Actions, and Docker weekly.
- Use pinned latest action versions; check current releases before bumping.
- `Dockerfile` is multi-stage (`node:25-trixie-slim`, pnpm 12.30.1, production prune,
  non-root `node` user, writable `/app`). It copies `dist/` (React client + server bundle)
  and `config/`. Keep the Trixie base image because the `sqlite3` prebuilt binary requires
  glibc 2.38+ (Bookworm ships glibc 2.36). Smoke test changes with `docker build` and a
  container request to `/health` (set `SESSION_SECRET` for production mode).
- `render.yaml` is a Render Blueprint for a free Docker web service built from the
  repository `Dockerfile`, with health check `/health`, `SESSION_SECRET` generated,
  `NODE_ENV=production`, and automatic deploys from `master`. `TURSO_DATABASE_URL` and
  `TURSO_AUTH_TOKEN` are prompted via `sync: false`; optional admin credentials are also
  prompted. Turso is the primary production database, `POSTGRES_URL` is the fallback, and
  local SQLite is used when neither is configured. `example.env` documents both.
