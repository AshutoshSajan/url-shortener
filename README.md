<div align="center">

# URL Shortener

**Turn long links into clean, shareable slugs — fast, secure, and beautiful.**

[![CI](https://github.com/AshutoshSajan/url-shortener/actions/workflows/ci.yml/badge.svg)](https://github.com/AshutoshSajan/url-shortener/actions/workflows/ci.yml)
[![Dependency checks](https://github.com/AshutoshSajan/url-shortener/actions/workflows/dependency-checks.yml/badge.svg)](https://github.com/AshutoshSajan/url-shortener/actions/workflows/dependency-checks.yml)
![Coverage](https://img.shields.io/badge/coverage-100%25-brightgreen)
![TypeScript](https://img.shields.io/badge/TypeScript-7.1-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-19.3-61DAFB?logo=react&logoColor=black)
![Node.js](https://img.shields.io/badge/Node.js-24-339933?logo=node.js&logoColor=white)
![pnpm](https://img.shields.io/badge/pnpm-12.30.1-F69220?logo=pnpm&logoColor=white)
![Render](https://img.shields.io/badge/Deploy-Render-46E3B7)

[Features](#features) · [Screenshots](#screenshots) · [Quick start](#quick-start) · [API reference](#api-reference) · [Deploy](#deploy-to-render)

</div>

<p align="center">
  <img src="docs/screenshots/home.png" alt="URL Shortener landing page in light theme" width="48%" />
  <img src="docs/screenshots/home-dark.png" alt="URL Shortener landing page in dark theme" width="48%" />
</p>

<p align="center"><em>Built-in light, dark, and system themes with persisted preferences and no flash on load.</em></p>

## Features

- **React single-page app** — React 19 with React Router 7 and Vite 8, built into static assets served by Express. Client-side navigation covers the landing page, sign-in-gated URL shortener, login, and registration screens.
- **Modern themeable UI** — light, dark, and system themes driven by CSS variables, with an accessible three-way switcher, `localStorage` persistence, OS color-scheme change tracking, and an inline pre-paint script in `index.html` that prevents theme flicker.
- **TypeScript end to end** — strict ESM TypeScript 7 across the React client, Express 5 JSON API, Vite configs, and Vitest suites.
- **Zod validation everywhere** — reusable middleware validates request bodies, query strings, and route params with schemas for UUIDs, slugs, HTTPS URLs, emails, phone numbers, and strong passwords. API routes return structured `400` JSON errors.
- **SQL-injection protection** — all database access goes through parameterized Sequelize queries. Untrusted input is schema-validated and never interpolated into raw SQL.
- **Authentication-gated app** — signing in creates a session stored through Sequelize; clicking **Shorten** or opening `/shorten` while signed out redirects to the login screen with a link to create an account. Protected API routes return `401` without a valid session, while public short-link redirects keep working for recipients.
- **Security defaults** — bcrypt password hashing via model hooks, a strong password policy (8+ characters with uppercase, lowercase, a number, and a special character), session regeneration on sign-in, production session-secret enforcement, `httpOnly`/`sameSite`/`secure` session cookies behind a trusted proxy, 10 kb request limits, React's default output escaping, and hidden error details outside development.
- **Turso, PostgreSQL, or SQLite** — set `TURSO_DATABASE_URL` (and `TURSO_AUTH_TOKEN`) to use Turso through the official `@libsql/client` driver, or fall back to `POSTGRES_URL` / local SQLite. Admin seeding is idempotent and optional.
- **100% test coverage** — Vitest 5 with the V8 provider enforces **100% statements, branches, functions, and lines per source file**, covering the React client, controllers, models, validation middleware, routes, CLI/server helpers, and production branches.
- **CI and dependency checks** — GitHub Actions run typecheck, the 100% coverage gate, production build, dependency review, `pnpm audit`, and an informational outdated-dependency report. Dependabot keeps pnpm, Actions, and Docker images fresh.
- **Deploy-ready** — Render Blueprint (`render.yaml`) with a health check at `/health`, plus a multi-stage, non-root Docker image.

## Tech stack

| Layer | Technology |
| --- | --- |
| Runtime | Node.js 24 (`.node-version`), ESM |
| Language | TypeScript 7.1 (strict, `NodeNext`) |
| Frontend | React 19.3, React Router 7.18, Vite 8.4, CSS custom properties |
| Backend | Express 5.3 JSON API |
| Validation | Zod 4.6 |
| Database | Sequelize 6 with Turso/libSQL (`@libsql/client`), SQLite 3 locally/tests, or PostgreSQL (`pg`) |
| Build & dev | Vite 8 client bundle to `dist/client`, Vite server bundle to `dist/bin/www.js`, `scripts/dev.mjs` |
| Testing | Vitest 5.1, V8 coverage, Supertest, Testing Library, jsdom |
| Package manager | pnpm 12.30.1 |

## Screenshots

| Shorten a URL (signed in) | Sign in |
| --- | --- |
| ![Shorten a URL form](docs/screenshots/shorten.png) | ![Sign in form](docs/screenshots/login.png) |

<p align="center">
  <img src="docs/screenshots/register.png" alt="Create account form with strong password guidance" width="72%" />
</p>

## Quick start

### Prerequisites

- Node.js `>=22.12.0` (24.24.0 is pinned in `.node-version`)
- pnpm `12.30.1` (`npm install -g pnpm@12.30.1` or `corepack enable`)

### Run locally

```bash
git clone https://github.com/AshutoshSajan/url-shortener.git
cd url-shortener
pnpm install
cp example.env .env
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) (or your configured `PORT`) for the app with hot module replacement. `pnpm dev` starts two processes: Vite on `PORT` (default `3000`) and the Express API watcher on the next port (`PORT + 1`, internal) via `vite-node --watch --script`. Vite proxies `/api`, `/health`, and single-segment short-link paths to the Express API, so you can use the app and API through one URL during development.

The landing page and short-link redirects are public. Opening `/shorten` or clicking **Shorten** while signed out sends you to `/login`, where you can sign in or follow **Create one** to register. After signing in, the header shows **Sign out**.

The app uses a local SQLite database (`database.sqlite3`) unless `TURSO_DATABASE_URL` or `POSTGRES_URL` is configured. Database selection priority is Turso/libSQL, then PostgreSQL, then local SQLite. To connect a Turso database, set:

```bash
TURSO_DATABASE_URL=libsql://<your-database>-<your-org>.turso.io
TURSO_AUTH_TOKEN=<your-token>
```

Use a separate Turso database and token for local development. Keep production database credentials in the Render service environment instead of pointing your local `.env` at the production database. Local libSQL files such as `TURSO_DATABASE_URL=file:/tmp/url-shortener.sqlite3` are also supported for testing. To seed an admin user on startup, set `ADMIN_EMAIL` and a strong `ADMIN_PASS` in `.env` (or provide a JSON `ADMIN_USER` object). Seeding is idempotent and skipped when neither is configured.

### Production build

```bash
pnpm build
NODE_ENV=production SESSION_SECRET="$(openssl rand -base64 32)" pnpm start
```

`pnpm build` builds the React client into `dist/client` and the Express server into `dist/bin/www.js`. Express serves the built client assets and the SPA fallback routes, so production needs only `node dist/bin/www.js`. Open [http://localhost:3000](http://localhost:3000).

`SESSION_SECRET` is mandatory when `NODE_ENV=production`; the server throws at startup if it is missing. Production cookies are marked `secure`, so serve the app over HTTPS (Render provides TLS automatically).

## Environment variables

Copy `example.env` to `.env` for local development. Never commit real secrets.

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `PORT` | No | `3000` | Public app port in development (Vite) and Express HTTP port in production (`pnpm start`). Dev uses `PORT + 1` internally for Express. Render sets this automatically; `server.ts` also supports named pipes. |
| `NODE_ENV` | No | `development` | `production` requires `SESSION_SECRET`, enables secure cookies, and hides error details. `test` uses in-memory SQLite. |
| `SESSION_SECRET` | Production | dev fallback | Secret used to sign session cookies. Generate with `openssl rand -base64 32`. |
| `TURSO_DATABASE_URL` | No | — | Turso/libSQL database URL, for example `libsql://<database>-<org>.turso.io`. Takes precedence over `POSTGRES_URL` and local SQLite. Local `file:` URLs are also supported. |
| `TURSO_AUTH_TOKEN` | Remote Turso | — | Auth token paired with `TURSO_DATABASE_URL`. Optional for local `file:` URLs. |
| `POSTGRES_URL` | No | — | PostgreSQL connection string. Used when `TURSO_DATABASE_URL` is unset; otherwise SQLite is used locally. |
| `PGSSL` | No | `false` | Set to `true` to enable SSL for PostgreSQL connections. |
| `DB_LOGGING` | No | `false` | Set to `true` to log SQL queries. |
| `ADMIN_USER` | No | — | JSON admin object (`email`, `password` or `pass`, optional `firstName`, `lastName`, `userName`, `phone`). Takes precedence over individual variables. |
| `ADMIN_EMAIL` | No | — | Admin email for seeding. Requires `ADMIN_PASS`. |
| `ADMIN_PASS` | No | — | Strong admin password (8–255 chars, uppercase, lowercase, digit, special character). |
| `ADMIN_NAME` | No | `Admin` | Admin first name (3–30 letters). |
| `ADMIN_LAST_NAME` | No | `User` | Admin last name (letters, up to 30 chars). |
| `ADMIN_USERNAME` | No | `admin` | Admin username (3–30 chars). |
| `ADMIN_PHONE` | No | `1000000000` | Admin phone (10–15 digits). |

## Scripts

| Command | Description |
| --- | --- |
| `pnpm dev` | Start Vite with HMR on `PORT` (default 3000) and the Express API watcher on `PORT + 1` together. |
| `pnpm build` | Build the React client to `dist/client` and the Express server bundle to `dist/bin/www.js`. |
| `pnpm start` | Run the built production server (`node dist/bin/www.js`), serving both the API and the built SPA. |
| `pnpm typecheck` | Typecheck `src/`, `tests/`, and config files with `tsc --noEmit`. |
| `pnpm test` | Run the Vitest suite. |
| `pnpm test:coverage` | Run tests with the per-file 100% coverage gate and generate `coverage/`. |
| `pnpm check` | Run `typecheck`, `test:coverage`, and `build` in sequence. Required before committing. |

## API reference

All API routes are under `/api/v1` and accept JSON request bodies. Validation failures return HTTP `400` with structured errors:

```json
{
  "success": false,
  "msg": "slug: slug may only contain letters, numbers, hyphens, and underscores",
  "errors": [{ "path": "slug", "message": "slug may only contain letters, numbers, hyphens, and underscores" }]
}
```

Authentication is session-based. Signing in sets an `httpOnly` session cookie (`connect.sid`), and protected routes return `401` `{"success":false,"msg":"Please sign in to continue"}` without a valid session. Registration, login, logout, health checks, SPA shells, and public short-link redirects do not require a session.

### Pages and health

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/`, `/shorten`, `/login`, `/register` | SPA shell (`index.html`) for React Router routes. The client redirects unauthenticated `/shorten` visits to `/login`. |
| `GET` | `/health` | Health check returning `{"status":"ok"}`. |
| `GET` | `/:slug` | Public redirect (`302`) to the destination URL; `404` text response if not found or invalid. |
| `GET` | `/api/v1/urls/:slug` | Public redirect (`302`) to the destination URL; `404` text response if missing, `400` validation JSON for an invalid slug. |

Unknown `/api/v1/*` routes return `404` JSON `{"success":false,"msg":"Not Found"}`. Other multi-segment GET paths redirect to `/`.

### URLs

All URL mutation routes require a signed-in session.

| Method | Path | Auth | Body / Params | Success |
| --- | --- | --- | --- | --- |
| `POST` | `/api/v1/urls` | Required | `url` (HTTPS only, ≤2048 chars), `slug` (letters, numbers, `_`, `-`; 1–64 chars) | `201` `{ "success": true, "msg": "Short link created", "url": { "id", "url", "slug" } }` |
| `PUT` | `/api/v1/urls/update/:id` | Required | UUID `id`; partial `{ url?, slug? }` with at least one field | `200` `{ "success": true }` |
| `DELETE` | `/api/v1/urls/:id` | Required | UUID `id` | `200` `{ "success": true }` |

Missing or invalid values return `400` validation JSON (or `{ "success": false, "msg": "..." }` for create errors such as duplicates), and unknown IDs return `404` `{ "success": false, "msg": "url not found" }`.

### Users

Profile, user-list, and account mutation routes require a signed-in session; registration, login, and logout are public.

| Method | Path | Auth | Body / Params | Success |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v1/users/me` | Required | — | `200` `{ "success": true, "user": {...} }` for the session user; `401` when the session is missing or stale. |
| `GET` | `/api/v1/users` | Required | — | `200` `{ "success": true, "users": [...] }` without password hashes. |
| `GET` | `/api/v1/users/by-email` | Required | Query `email` | `200` user JSON without password; `404` if missing. |
| `GET` | `/api/v1/users/:id` | Required | UUID `id` | `200` user JSON without password; `404` if missing. |
| `POST` | `/api/v1/users/register` | Public | `firstName`, optional `lastName`, `userName`, `phone`, `email`, strong `password`, optional matching `confirmPassword` | `201` `{ "success": true, "msg": "Account created", "user": {...} }`; errors return `400` JSON. |
| `POST` | `/api/v1/users/login` | Public | `email`, non-empty `password` | `200` `{ "success": true, "msg": "Signed in successfully", "user": {...} }` and sets the session cookie; invalid credentials return `401` `{ "success": false, "msg": "Invalid email or password" }`. |
| `POST` | `/api/v1/users/logout` | Public | — | `200` `{ "success": true, "msg": "Signed out successfully" }`; destroys the session and clears `connect.sid`. |
| `PUT` | `/api/v1/users/:id` | Required | UUID `id`; partial profile fields (`firstName`, `lastName`, `userName`, `phone`, `email`, strong `password`) | `200` `{ "success": true, "msg": "User updated" }`; `404` if user is missing. |
| `DELETE` | `/api/v1/users/:id` | Required | UUID `id` | `200` `{ "success": true, "msg": "User deleted" }`; `404` if missing. |

Passwords must be 8–255 characters and include uppercase, lowercase, a number, and a special character. Password hashes are bcrypt-hashed by model hooks on create and update, and are excluded from user/store responses.

### Stores

Stores associate a user with URLs and are exposed as read APIs; the mutation routes are placeholder compatibility endpoints. All store routes require a signed-in session.

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/v1/stores` | `200` array of stores including their `User` (without password) and `Url` records. |
| `GET` | `/api/v1/stores/:id` | `200` store with `User` and `Url`s; UUID validated; `404` if missing. |
| `POST` | `/api/v1/stores` | Placeholder response `create store`. |
| `PUT` | `/api/v1/stores` | Placeholder response `update store`. |
| `DELETE` | `/api/v1/stores` | Placeholder response `delete store`. |

### Examples

Register, sign in, and save the session cookie:

```bash
curl -i -X POST http://localhost:3000/api/v1/users/register \
  -H 'Content-Type: application/json' \
  -d '{
    "firstName": "Alice",
    "lastName": "Smith",
    "userName": "alice",
    "phone": "1234567890",
    "email": "alice@example.com",
    "password": "StrongPass1!",
    "confirmPassword": "StrongPass1!"
  }'
# HTTP/1.1 201 Created
# {"success":true,"msg":"Account created","user":{...}}

curl -i -c cookies.txt -X POST http://localhost:3000/api/v1/users/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"alice@example.com","password":"StrongPass1!"}'
# HTTP/1.1 200 OK
# {"success":true,"msg":"Signed in successfully","user":{...}}

curl -s -b cookies.txt http://localhost:3000/api/v1/users/me
# {"success":true,"user":{"id":"...","firstName":"Alice",...}}
```

Create a short link using the saved cookie:

```bash
curl -i -b cookies.txt -X POST http://localhost:3000/api/v1/urls \
  -H 'Content-Type: application/json' \
  -d '{"url":"https://example.com/a/very/long/link","slug":"example"}'
# HTTP/1.1 201 Created
# {"success":true,"msg":"Short link created","url":{"id":"...","url":"https://example.com/a/very/long/link","slug":"example"}}
```

Follow the redirect without a session (public short links):

```bash
curl -i http://localhost:3000/example
# HTTP/1.1 302 Found
# Location: https://example.com/a/very/long/link
```

Sign out:

```bash
curl -i -b cookies.txt -c cookies.txt -X POST http://localhost:3000/api/v1/users/logout
# HTTP/1.1 200 OK
# {"success":true,"msg":"Signed out successfully"}
```

Injection attempts are rejected by validation before reaching the database, and all queries remain parameterized:

```bash
curl -s -o /dev/null -w '%{http_code}\n' \
  -b cookies.txt \
  'http://localhost:3000/api/v1/users/by-email?email=%27%20OR%201%3D1%20--'
# 400
```

## Security

- **Input validation:** Zod schemas in `src/validation/schemas.ts` validate every body, query, and route parameter through `src/middleware/validate.ts`. Unknown or malformed input receives `400`.
- **SQL injection:** Sequelize `where`/`findByPk`/`update`/`destroy` APIs use bound parameters; there are no interpolated raw SQL queries.
- **Auth storage:** Passwords are hashed with bcrypt (cost 10) in `beforeCreate` and `beforeUpdate` hooks and stripped from responses. IDs are UUIDs validated before lookup.
- **Authentication gating:** `requireAuth` protects URL mutations, user profile/list routes, and stores with `401` JSON responses. The client's `RequireAuth` guard redirects signed-out `/shorten` visits to `/login`. Login regenerates the session before storing `userId`; logout destroys the session and clears `connect.sid`.
- **Sessions:** Sessions are stored through Sequelize (`connect-session-sequelize`) in the selected database. In production, `SESSION_SECRET` is required, cookies are `secure`, `httpOnly`, and `sameSite: lax`, and `trust proxy` is enabled for Render's TLS-terminating proxy.
- **Database access:** Turso uses the official `@libsql/client` through a sqlite3-compatible dialect adapter, with connection-queued transactions and parameterized statements. PostgreSQL and SQLite use Sequelize's built-in dialects.
- **Request limits:** JSON and URL-encoded bodies are capped at 10 kb.
- **Frontend rendering:** React escapes all untrusted values by default; the client does not inject raw HTML.
- **Error handling:** Error responses are JSON. Production responses do not expose stack traces or internal messages.
- **Dependencies:** Security overrides live in `pnpm-workspace.yaml`; `pnpm audit --audit-level high` passes with no known vulnerabilities, and CI/Dependabot keep dependencies current.

## Project structure

```text
.
├── src/
│   ├── app.ts                  Express app, static React assets, API routes, health check, error handler
│   ├── server.ts               Port parsing, HTTP server lifecycle, startup helpers, listening-port log
│   ├── bin/www.ts              CLI entrypoint with testable main-module guard
│   ├── db.ts                   Schema sync and idempotent admin seeding
│   ├── client/
│   │   ├── main.tsx            React entry point
│   │   ├── App.tsx             React Router routes, guarded shortener route, fallback redirect
│   │   ├── auth.tsx            AuthProvider, session lookup, useAuth, and logout state
│   │   ├── api.ts              Typed fetch helpers (shorten, auth, current user, logout)
│   │   ├── theme.tsx           Theme utilities, persistence, and accessible ThemeSwitcher
│   │   ├── styles.css          Theme tokens, layout, components, responsive styles
│   │   ├── components/         SiteLayout, RequireAuth, PasswordInput, and StatusAlert
│   │   └── pages/              Home, Shorten, Login, and Register pages
│   ├── config/
│   │   ├── database.ts         Sequelize factory (Turso/libSQL, PostgreSQL, or SQLite)
│   │   ├── libsql.ts           sqlite3-compatible dialect adapter over @libsql/client
│   │   └── env.ts              dotenv bootstrap
│   ├── controllers/            Users, URLs, and stores route handlers
│   ├── models/                 User, Url, Store models and auth hooks
│   ├── routes/                 Express routers with auth and validation middleware
│   ├── middleware/             auth.ts (`requireAuth`) and validate.ts (Zod validation/errors)
│   ├── validation/schemas.ts   Zod schemas and inferred input types
│   ├── utils/                  Error, password, and project-path helpers
│   └── types/                  `req.session.userId`, `req.validated`, and CSS module typings
├── index.html                  Vite HTML shell with inline pre-paint theme initialization
├── scripts/dev.mjs             Runs Vite on PORT and the Express API watcher on PORT + 1
├── tests/                      Vitest suites (server + jsdom React), setup, and HTTP mocks
├── docs/screenshots/           README screenshots
├── config/config.json          SQLite defaults for development/test/production
├── vite.config.ts              Client build, dev server, and API/slug proxy
├── vite.server.config.ts       Express server bundle configuration
├── vitest.config.ts            Test environment and per-file 100% coverage gate
├── .github/workflows/          CI and dependency-check workflows
├── Dockerfile                  Multi-stage production image
├── render.yaml                 Render Blueprint (Docker web service + Turso)
├── example.env                 Environment template
├── AGENTS.md                   Contributor and AI-agent conventions
└── package.json                Scripts, pinned packageManager, dependencies
```

## Testing and quality

```bash
pnpm check          # typecheck + coverage + production build
pnpm test:coverage  # detailed coverage report at coverage/index.html
```

- Server tests run against in-memory SQLite and cover unit, Supertest integration, authentication gates, session lifecycle, validation failures, SQL-injection payloads, production session/app branches, server/CLI helpers, and database selection. A dedicated Turso/libSQL integration suite exercises the adapter against a local `file:` libSQL database, including schema sync, admin seeding, sessions, transactions, constraints, and restart persistence.
- React tests run under jsdom with Testing Library and cover API helpers, session-aware navigation, guarded routes, sign-in/sign-out, theme persistence and system-change handling, routing, and all form success/error/loading states.
- Coverage thresholds are enforced **per file** at 100% for statements, branches, functions, and lines across `src/**/*.{ts,tsx}`. The gate intentionally fails if any source file regresses.
- `pnpm typecheck` includes tests and configuration files under strict TypeScript settings.

## CI and dependency checks

- **`.github/workflows/ci.yml`** — on pushes to `dev` and `master`, pull requests, and manual dispatch: frozen pnpm install, typecheck, 100% coverage gate (uploads the coverage report artifact), and production build.
- **`.github/workflows/dependency-checks.yml`** — on pull requests, pushes to `dev` and `master`, weekly schedule, and manual dispatch:
  - Dependency Review fails PRs introducing high/critical vulnerabilities and comments the summary on failure.
  - `pnpm audit --audit-level high` verifies the lockfile.
  - An informational outdated-dependency report is written to the workflow summary.
- **`.github/dependabot.yml`** — weekly grouped updates for pnpm dependencies, GitHub Actions, and Docker.

## Deploy to Render

The repository includes a ready-to-use [`render.yaml`](render.yaml) Blueprint:

1. In Render, choose **New → Blueprint** and select this repository.
2. Apply the Blueprint. It provisions a free Docker web service (`url-shortener`) built from the repository `Dockerfile`, with `NODE_ENV=production`, a generated `SESSION_SECRET`, automatic deploys from `master`, and health check `/health`.
3. Provide `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` when prompted; both are marked `sync: false`. Turso is the primary production database, and the app also supports `POSTGRES_URL` as a fallback. Without either, the container writes to its local SQLite file, which is not durable on Render.
4. Optionally provide `ADMIN_EMAIL` and a strong `ADMIN_PASS` when prompted to seed an admin user on first boot. These are marked `sync: false`, so you can also add them later in the service's Environment settings and restart. After boot, register through `/register` or sign in with a seeded admin account before shortening links.
5. Merge a `dev` -> `master` pull request (or click **Manual Deploy**) to deploy. Render provides TLS, so secure production cookies work as expected.

> Free Render web services spin down after inactivity and wake on the next request. For a permanent custom domain or always-on instance, upgrade the service plan in Render.

## Docker

```bash
docker build -t url-shortener .
docker run --rm -p 3000:3000 \
  -e SESSION_SECRET="$(openssl rand -base64 32)" \
  url-shortener
```

Then check the health endpoint at [http://localhost:3000/health](http://localhost:3000/health). The image builds with Node 25 (`node:25-trixie-slim`) and pnpm 12.30.1 in a multi-stage build, prunes development dependencies, runs as the non-root `node` user, and serves the Vite-built React client plus API from `dist/`. For durable external storage, pass `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` for Turso (preferred) or `POSTGRES_URL` for PostgreSQL; otherwise the container writes to its local SQLite file.

## Contributing

Contributions are welcome. Please follow [`AGENTS.md`](AGENTS.md) for project conventions, branch policy (never commit directly to `dev` or `master`; open feature PRs against `dev` and promote via `dev` -> `master`), the 100% coverage requirement, and the `pnpm check` gate before opening a pull request.
