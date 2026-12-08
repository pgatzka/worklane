# worklane

A task list. You create tasks with a title and a description, and they
are stored in a PostgreSQL database.

The project is an npm workspace with two packages:

- `frontend/` is a React application built with
  [Vite](https://vite.dev/)
- `backend/` is a [Fastify](https://fastify.dev/) API that reads and
  writes the database with [Drizzle ORM](https://orm.drizzle.team/)

Both are written in TypeScript.

## Requirements

- [Node.js](https://nodejs.org/) 24 or later; the backend runs its
  TypeScript sources directly with Node.js
- npm, which ships with Node.js
- [Docker](https://www.docker.com/) with Docker Compose, for the
  development database

## Setup

Install the dependencies of both packages:

```bash
npm install
```

Create your local configuration and set a password of your own in it:

```bash
cp .env.example .env
```

Start the database and create its tables:

```bash
npm run db:up
npm run db:migrate
```

## Usage

Start the backend and the frontend in two terminals:

```bash
npm run dev:backend
npm run dev:frontend
```

Then open the address that the frontend prints. The frontend forwards
requests for `/api` to the backend on port 3000.

All commands run from the project root:

| Command                | What it does                                               |
| ---------------------- | ---------------------------------------------------------- |
| `npm run dev:frontend` | Start the frontend with hot reloading                      |
| `npm run dev:backend`  | Start the API and restart it when a file changes           |
| `npm run db:up`        | Start PostgreSQL in Docker and wait until it is ready      |
| `npm run db:down`      | Stop PostgreSQL; the data is kept in a Docker volume       |
| `npm run db:migrate`   | Apply the migrations that the database does not have yet   |
| `npm run db:generate`  | Create a migration from changes to the database schema     |
| `npm run build`        | Type check both packages and build the frontend            |
| `npm run lint`         | Lint with [Oxlint](https://oxc.rs/docs/guide/usage/linter) |
| `npm run format`       | Format all files with [Prettier](https://prettier.io/)     |
| `npm run format:check` | Check formatting without changing files                    |
| `npm test`             | Run the tests once with [Vitest](https://vitest.dev/)      |

To delete the development database with all its data, run
`docker compose down --volumes`.

## Configuration

Docker Compose and the backend read the same variables from `.env`:

| Variable     | Meaning                                            | Default     |
| ------------ | -------------------------------------------------- | ----------- |
| `PGHOST`     | Host of the database                               | none        |
| `PGPORT`     | Port of the database on your machine               | `5432`      |
| `PGUSER`     | Database user                                      | none        |
| `PGPASSWORD` | Password of the database user                      | none        |
| `PGDATABASE` | Name of the database                               | none        |
| `HOST`       | Address the API listens on                         | `127.0.0.1` |
| `PORT`       | Port the API listens on; the frontend expects 3000 | `3000`      |

The password is set when the database is created. To change it later,
delete the database as described above and start it again.

## Database migrations

The tables are defined in `backend/src/db/schema.ts`.
[Drizzle Kit](https://orm.drizzle.team/docs/kit-overview) turns a change
to that file into a numbered SQL file in `backend/drizzle/`:

```bash
npm run db:generate --workspace backend -- --name describe_the_change
npm run db:migrate
```

Commit the generated files together with the schema change. Do not edit
a migration that has already been applied; add a new one instead.

## Continuous integration

GitHub Actions runs the lint, the format check, the tests and the build
on every pull request and on every push to `main`. The workflow is in
`.github/workflows/ci.yml`. The tests do not need a database.
