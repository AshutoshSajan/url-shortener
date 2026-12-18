# AGENTS.md

Guidance for AI coding agents and contributors working in this repository.

## Project summary

URL Shortener is a server-rendered Express application written in TypeScript, bundled
with Vite for production, styled with a custom light/dark/system theme, and validated
with Zod. It stores data in SQLite by default and in PostgreSQL when `POSTGRES_URL` is
set. The UI is rendered with EJS; client-side JavaScript is intentionally minimal.

## Branch and collaboration rules

- Never commit directly to `master`. Create a new branch for every change unless you are
  already working on an appropriate feature/fix branch.
- Do not force-push, rewrite shared history, or push/update a pull request unless the user
  explicitly asks for it. Commit locally first and summarize the result.
- Keep commits focused and describe the change in the imperative mood.
- Do not commit `.env`, `database.sqlite3`, `coverage/`, `dist/`, or `node_modules/`.
- Before finishing a change, run `pnpm check` (typecheck + 100% coverage tests + production
  build). Report the exact commands and results.

## Toolchain

- **Node.js:** `>=22.12.0`; use the version in `.node-version` (24.24.0) and CI/Render.
- **Package manager:** pnpm only. The pinned version is `pnpm@12.30.1` in `package.json`
  (`packageManager`). Do not use `npm install` or create a `package-lock.json`.
- **TypeScript:** strict ESM (`"type": "module"`, `module`/`moduleResolution: NodeNext`).
  Relative imports in `src/` and `tests/` must include the `.js` extension. Use
  `import type` for type-only imports (`verbatimModuleSyntax` is enabled).
- **Build:** Vite SSR bundle (`vite.config.ts`) emits `dist/bin/www.js`. `tsc` is used for
  typechecking only (`noEmit: true`) and includes tests and config files.
- **Supply chain:** security overrides and `allowBuilds` live in `pnpm-workspace.yaml`
  (pnpm 12 ignores a `pnpm` field in `package.json`). Keep `minimumReleaseAgeExclude`
  entries for the TypeScript 7 native packages if TS 7.1.2 is used. Run `pnpm audit` when
  changing dependencies.
- Do not import test globals implicitly: tests use `types: ["node"]`, so import
  `describe`, `it`, `expect`, `vi`, etc. from `vitest`.

## Common commands

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Start the TypeScript server with `vite-node --watch` |
| `pnpm typecheck` | Run `tsc --noEmit` across `src/`, `tests/`, and config files |
| `pnpm test` | Run Vitest once |
| `pnpm test:coverage` | Run Vitest with the 100% per-file coverage gate |
| `pnpm build` | Build the production SSR bundle into `dist/` |
| `pnpm check` | Run typecheck, coverage tests, and build (required before commit) |
| `pnpm start` | Run the built server (`node dist/bin/www.js`) |

## Application architecture

```
src/
  app.ts                    Express app, middleware, routes, production secret check, error handler
  server.ts                 Port parsing, HTTP server lifecycle, error/listening helpers
  bin/www.ts                CLI entrypoint + testable isMainModule/runCli guard
  db.ts                     Schema sync and idempotent admin seeding
  config/database.ts        Sequelize factory (POSTGRES_URL or SQLite config)
  config/env.ts             dotenv side-effect import
  models/                   Sequelize models + auth hooks
  controllers/              Route handlers (users, urls, stores, auth helper)
  routes/                   Express routers + Zod validation wiring
  validation/schemas.ts     Zod schemas and inferred input types
  middleware/validate.ts    Reusable Zod validation middleware
  utils/                    Path resolution, error/password helpers
  types/express.d.ts        `req.validated` typing
views/                      EJS templates + `partials/` (header, footer, theme-init)
public/                     Static CSS and theme JavaScript
config/config.json          Development/test/production SQLite defaults
tests/                      Vitest suites, setup, and HTTP mock helpers
```

Startup flow: `src/bin/www.ts` guards on `process.argv[1]`, calls `startServer()` in
`src/server.ts`, which parses `PORT`, runs `initializeDatabase()` (sync + optional admin
seed), and only then listens. `getProjectRoot()` walks up from the bundled file to find
`package.json`; keep using it instead of assumptions about `__dirname` because the built
entry lives under `dist/bin/`.

## Environment and database rules

Key variables are documented in `example.env`. Never commit real secrets.

- `NODE_ENV=production` requires a non-empty `SESSION_SECRET`; `src/app.ts` throws at
  startup otherwise. Tests cover this path.
- `POSTGRES_URL` switches Sequelize to PostgreSQL (`PGSSL=true` enables SSL with
  `rejectUnauthorized: false`). Without it, SQLite is used via `config/config.json`;
  tests use `:memory:`.
- Session cookies are `httpOnly`, `sameSite: lax`, and `secure` in production behind
  Render's proxy (`trust proxy` is enabled).
- Admin seeding is idempotent. `ADMIN_USER` (JSON) takes precedence over individual
  `ADMIN_*` variables. Passwords must satisfy the strong-password policy: 8–255 chars with
  uppercase, lowercase, digit, and special character.
- `initializeDatabase()` runs `sequelize.sync({ logging: false })`; there are no migration
  files. Models and the session table are created from Sequelize definitions.

## Validation and security

- Every body, query, and route param that reaches a controller must pass through the Zod
  `validate` middleware. Controllers read inputs from `req.validated` and cast to the
  inferred types in `src/validation/schemas.ts`; do not read raw `req.body`/`req.query` for
  validated fields.
- HTML routes pass an `onInvalid` renderer (e.g., 400 with form error); API routes return
  JSON `{ success: false, msg, errors }` with HTTP 400.
- Use parameterized Sequelize methods (`where`, `findByPk`, model updates/destroys). Never
  concatenate user input into SQL or use `sequelize.query` with interpolation.
- Keep the password policy in sync between `src/validation/schemas.ts`, the Sequelize
  model validation, and the HTML form pattern/hint in `views/register.ejs`.
- Use EJS escaped output `<%= %>` for untrusted values; only use `<%- %>` for trusted
  partial includes. Request bodies are limited to 10kb. Error stack/details are only
  exposed when Express `env` is `development`.

## UI and theme rules

- UI is EJS + one CSS file (`public/stylesheets/style.css`) + `public/javascripts/theme.js`.
- Themes are driven by CSS custom properties on `:root[data-theme="light"]` and
  `:root[data-theme="dark"]`, with a `prefers-color-scheme` fallback. Supported
  preferences are `light`, `dark`, and `system`, persisted in localStorage under
  `theme-preference`.
- `views/partials/theme-init.ejs` runs inline in `<head>` to set the theme before paint
  and avoid flashing. `public/javascripts/theme.js` updates buttons' `aria-pressed` state
  and listens for OS color-scheme changes when the preference is `system`.
- Every page includes `views/partials/header.ejs` and `views/partials/footer.ejs`. Keep
  the theme switcher accessible (keyboard focus, labels, pressed state) and responsive.
- When UI changes, regenerate the real browser screenshots in `docs/screenshots/` and
  update references in `README.md` if screenshots are added or renamed.

## Testing requirements

- `vitest.config.ts` enforces **100% coverage for every `src/**/*.ts` file** (lines,
  functions, branches, statements; `src/types/**/*.d.ts` excluded). Do not lower
  thresholds, add broad excludes, or delete tests to make coverage pass — add focused
  tests and remove dead code instead.
- `tests/setup.ts` sets `NODE_ENV=test` and blanks local env keys before modules load. Any
  test that mutates `process.env` must restore it, and tests using the shared Sequelize
  instance must close it in `afterAll` when the module is loaded fresh.
- `tests/app.test.ts` covers HTTP routes through Supertest with in-memory SQLite;
  `tests/app-production.test.ts` dynamically re-imports modules with a fresh module graph to
  test production branches. `tests/controllers.test.ts` and others cover controller/model
  failures with spies. `tests/mockHttp.ts` provides lightweight request/response mocks.
- Tests run with `fileParallelism: false` so module-level DB state stays deterministic.
- The bcrypt hashing cost is real; use async tests and keep the suite reasonably fast.

## CI, containers, and deployment

- `.github/workflows/ci.yml` runs install, typecheck, 100% coverage (uploads report), and
  build on pushes to `master` and pull requests.
- `.github/workflows/dependency-checks.yml` runs dependency review on PRs, `pnpm audit`
  on pushes/PRs/schedule, and an informational outdated-dependency summary. Dependabot
  updates npm, GitHub Actions, and Docker weekly.
- Use pinned latest action versions; check current releases before bumping.
- `Dockerfile` is multi-stage (`node:24-trixie-slim`, pnpm 12.30.1, production prune,
  non-root `node` user, writable `/app`). Keep the Trixie base image because the `sqlite3`
  prebuilt binary requires glibc 2.38+ (Bookworm ships glibc 2.36). Smoke test changes
  with `docker build` and a container request to `/health` (set `SESSION_SECRET` for
  production mode).
- `render.yaml` is a Render Blueprint: free Node web service + free Render PostgreSQL,
  build runs `pnpm check`, start runs `node dist/bin/www.js`, health check `/health`,
  `SESSION_SECRET` generated, optional admin credentials prompted via `sync: false`.
  Production uses `POSTGRES_URL` from the database connection string.
