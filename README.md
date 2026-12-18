# URL Shortener

A simple server-side URL shortener app created using Node, EJS, Sequelize and PostgreSQL.

## Getting started

```bash
pnpm install
cp env .env
pnpm dev
```

The app runs on `http://localhost:3000` by default. If `POSTGRES_URL` is not set, a local
SQLite database (`database.sqlite3`) is used.
