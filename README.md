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

- **React single-page app** — React 19 with React Router 7 and Vite 8, built into static assets served by Express. Client-side navigation covers the landing page, URL shortener, sign-in, and registration screens.
- **Modern themeable UI** — light, dark, and system themes driven by CSS variables, with an accessible three-way switcher, `localStorage` persistence, OS color-scheme change tracking, and an inline pre-paint script in `index.html` that prevents theme flicker.
- **TypeScript end to end** — strict ESM TypeScript 7 across the React client, Express 5 JSON API, Vite configs, and Vitest suites.
- **Zod validation everywhere** — reusable middleware validates request bodies, query strings, and route params with schemas for UUIDs, slugs, HTTPS URLs, emails, phone numbers, and strong passwords. API routes return structured `400` JSON errors.
- **SQL-injection protection** — all database access goes through parameterized Sequelize queries. Untrusted input is schema-validated and never interpolated into raw SQL.
- **Security defaults** — bcrypt password hashing via model hooks, a strong password policy (8+ characters with uppercase, lowercase, a number, and a special character), production session-secret enforcement, `httpOnly`/`sameSite`/`secure` session cookies behind a trusted proxy, 10 kb request limits, React's default output escaping, and hidden error details outside development.
- **SQLite or PostgreSQL** — zero-config SQLite locally and in tests; set `POSTGRES_URL` to use PostgreSQL in production. Admin seeding is idempotent and optional.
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
| Database | Sequelize 6, SQLite 3 locally/tests, PostgreSQL (`pg`) in production |
| Build & dev | Vite 8 client bundle to `dist/client`, Vite server bundle to `dist/bin/www.js`, `scripts/dev.mjs` |
| Testing | Vitest 5.1, V8 coverage, Supertest, Testing Library, jsdom |
| Package manager | pnpm 12.30.1 |

## Screenshots

| Shorten a URL | Sign in |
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

The app uses a local SQLite database (`database.sqlite3`) unless `POSTGRES_URL` is configured. To seed an admin user on startup, set `ADMIN_EMAIL` and a strong `ADMIN_PASS` in `.env` (or provide a JSON `ADMIN_USER` object). Seeding is idempotent and skipped when neither is configured.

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
| `POSTGRES_URL` | No | — | PostgreSQL connection string. When set, Sequelize uses PostgreSQL instead of SQLite. |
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

### Pages and health

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/`, `/shorten`, `/login`, `/register` | SPA shell (`index.html`) for React Router routes. |
| `GET` | `/health` | Health check returning `{"status":"ok"}`. |
| `GET` | `/:slug` | Redirect (`302`) to the destination URL; `404` text response if not found or invalid. |
| `GET` | `/api/v1/urls/:slug` | Redirect (`302`) to the destination URL; `404` text response if missing, `400` validation JSON for an invalid slug. |

Unknown `/api/v1/*` routes return `404` JSON `{"success":false,"msg":"Not Found"}`. Other multi-segment GET paths redirect to `/`.

### URLs

| Method | Path | Body / Params | Success |
| --- | --- | --- | --- |
| `POST` | `/api/v1/urls` | `url` (HTTPS only, ≤2048 chars), `slug` (letters, numbers, `_`, `-`; 1–64 chars) | `201` `{ "success": true, "msg": "Short link created", "url": { "id", "url", "slug" } }` |
| `PUT` | `/api/v1/urls/update/:id` | UUID `id`; partial `{ url?, slug? }` with at least one field | `200` `{ "success": true }` |
| `DELETE` | `/api/v1/urls/:id` | UUID `id` | `200` `{ "success": true }` |

Missing or invalid values return `400` validation JSON (or `{ "success": false, "msg": "..." }` for create errors such as duplicates), and unknown IDs return `404` `{ "success": false, "msg": "url not found" }`.

### Users

| Method | Path | Body / Params | Success |
| --- | --- | --- | --- |
| `GET` | `/api/v1/users` | — | `200` `{ "success": true, "users": [...] }` without password hashes. |
| `GET` | `/api/v1/users/by-email` | Query `email` | `200` user JSON without password; `404` if missing. |
| `GET` | `/api/v1/users/:id` | UUID `id` | `200` user JSON without password; `404` if missing. |
| `POST` | `/api/v1/users/register` | `firstName`, optional `lastName`, `userName`, `phone`, `email`, strong `password`, optional matching `confirmPassword` | `201` `{ "success": true, "msg": "Account created", "user": {...} }`; errors return `400` JSON. |
| `POST` | `/api/v1/users/login` | `email`, non-empty `password` | `200` `{ "success": true, "msg": "Signed in successfully", "user": {...} }`; invalid credentials return `401` `{ "success": false, "msg": "Invalid email or password" }`. |
| `PUT` | `/api/v1/users/:id` | UUID `id`; partial profile fields (`firstName`, `lastName`, `userName`, `phone`, `email`, strong `password`) | `200` `{ "success": true, "msg": "User updated" }`; `404` if user is missing. |
| `DELETE` | `/api/v1/users/:id` | UUID `id` | `200` `{ "success": true, "msg": "User deleted" }`; `404` if missing. |

Passwords must be 8–255 characters and include uppercase, lowercase, a number, and a special character. Password hashes are bcrypt-hashed by model hooks on create and update, and are excluded from user/store responses.

### Stores

Stores associate a user with URLs and are exposed as read APIs; the mutation routes are placeholder compatibility endpoints.

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/v1/stores` | `200` array of stores including their `User` (without password) and `Url` records. |
| `GET` | `/api/v1/stores/:id` | `200` store with `User` and `Url`s; UUID validated; `404` if missing. |
| `POST` | `/api/v1/stores` | Placeholder response `create store`. |
| `PUT` | `/api/v1/stores` | Placeholder response `update store`. |
| `DELETE` | `/api/v1/stores` | Placeholder response `delete store`. |

### Examples

Create a short link:

```bash
curl -i -X POST http://localhost:3000/api/v1/urls \
  -H 'Content-Type: application/json' \
  -d '{"url":"https://example.com/a/very/long/link","slug":"example"}'
# HTTP/1.1 201 Created
# {"success":true,"msg":"Short link created","url":{"id":"...","url":"https://example.com/a/very/long/link","slug":"example"}}
```

Follow the redirect:

```bash
curl -i http://localhost:3000/example
# HTTP/1.1 302 Found
# Location: https://example.com/a/very/long/link
```

Register and sign in:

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

curl -i -X POST http://localhost:3000/api/v1/users/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"alice@example.com","password":"StrongPass1!"}'
# HTTP/1.1 200 OK
# {"success":true,"msg":"Signed in successfully","user":{...}}
```

Injection attempts are rejected by validation before reaching the database, and all queries remain parameterized:

```bash
curl -s -o /dev/null -w '%{http_code}\n' \
  'http://localhost:3000/api/v1/users/by-email?email=%27%20OR%201%3D1%20--'
# 400
```

## Security

- **Input validation:** Zod schemas in `src/validation/schemas.ts` validate every body, query, and route parameter through `src/middleware/validate.ts`. Unknown or malformed input receives `400`.
- **SQL injection:** Sequelize `where`/`findByPk`/`update`/`destroy` APIs use bound parameters; there are no interpolated raw SQL queries.
- **Auth storage:** Passwords are hashed with bcrypt (cost 10) in `beforeCreate` and `beforeUpdate` hooks and stripped from responses. IDs are UUIDs validated before lookup.
- **Sessions:** In production, `SESSION_SECRET` is required, cookies are `secure`, `httpOnly`, and `sameSite: lax`, and `trust proxy` is enabled for Render's TLS-terminating proxy.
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
│   │   ├── App.tsx             React Router routes and fallback redirect
│   │   ├── api.ts              Typed fetch helpers and API error handling
│   │   ├── theme.tsx           Theme utilities, persistence, and accessible ThemeSwitcher
│   │   ├── styles.css          Theme tokens, layout, components, responsive styles
│   │   ├── components/         SiteLayout and StatusAlert
│   │   └── pages/              Home, Shorten, Login, and Register pages
│   ├── config/
│   │   ├── database.ts         Sequelize factory (PostgreSQL or SQLite)
│   │   └── env.ts              dotenv bootstrap
│   ├── controllers/            Users, URLs, stores, and auth helper controllers
│   ├── models/                 User, Url, Store models and auth hooks
│   ├── routes/                 Express routers with validation middleware
│   ├── middleware/validate.ts  Zod validation middleware and error formatting
│   ├── validation/schemas.ts   Zod schemas and inferred input types
│   ├── utils/                  Error, password, and project-path helpers
│   └── types/                  `req.validated` and CSS module typings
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
├── render.yaml                 Render Blueprint (web service + PostgreSQL)
├── example.env                 Environment template
├── AGENTS.md                   Contributor and AI-agent conventions
└── package.json                Scripts, pinned packageManager, dependencies
```

## Testing and quality

```bash
pnpm check          # typecheck + coverage + production build
pnpm test:coverage  # detailed coverage report at coverage/index.html
```

- Server tests run against in-memory SQLite and cover unit, Supertest integration, validation failures, SQL-injection payloads, production session/app branches, server/CLI helpers, and database configuration.
- React tests run under jsdom with Testing Library and cover API helpers, theme persistence and system-change handling, routing, navigation, and all form success/error/loading states.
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
2. Apply the Blueprint. It provisions:
   - A free Node web service (`url-shortener`) built with `pnpm check` and started with `node dist/bin/www.js`.
   - A free Render PostgreSQL database (`url-shortener-db`), wired into `POSTGRES_URL`.
   - A generated `SESSION_SECRET`, `NODE_ENV=production`, Node `24.24.0`, and health check `/health`.
3. Optionally provide `ADMIN_EMAIL` and a strong `ADMIN_PASS` when prompted to seed an admin user on first boot. These are marked `sync: false`, so you can also add them later in the service's Environment settings and restart.
4. Merge a `dev` -> `master` pull request (or click **Manual Deploy**) to deploy. Render provides TLS, so secure production cookies work as expected.

> Free Render web services spin down after inactivity and wake on the next request. For a permanent custom domain or always-on instance, upgrade the service plan in Render.

## Docker

```bash
docker build -t url-shortener .
docker run --rm -p 3000:3000 \
  -e SESSION_SECRET="$(openssl rand -base64 32)" \
  url-shortener
```

Then check the health endpoint at [http://localhost:3000/health](http://localhost:3000/health). The image builds with Node 24 and pnpm 12.30.1 in a multi-stage build, prunes development dependencies, runs as the non-root `node` user, and serves the Vite-built React client plus API from `dist/`. Pass `POSTGRES_URL` for durable PostgreSQL storage; otherwise the container writes to its local SQLite file.

## Contributing

Contributions are welcome. Please follow [`AGENTS.md`](AGENTS.md) for project conventions, branch policy (never commit directly to `dev` or `master`; open feature PRs against `dev` and promote via `dev` -> `master`), the 100% coverage requirement, and the `pnpm check` gate before opening a pull request.
