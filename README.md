# worklane

> The app is being rebuilt. Until that is finished, this file describes
> the previous state, which is kept in `backup/`.

A task list. You sign in, create projects and add tasks to them, each
with a title and a description, and they are stored in a PostgreSQL
database. The projects you mark as favorites show up in the sidebar.
Admins create the accounts of the other users.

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

Create your local configuration and set passwords of your own in it,
one for the database and one for the first account:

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

Then open the address that the frontend prints and sign in as `admin`
with the `ADMIN_PASSWORD` from `.env`. The frontend forwards requests
for `/api` to the backend on port 3000.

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

| Variable         | Meaning                                                  | Default     |
| ---------------- | -------------------------------------------------------- | ----------- |
| `PGHOST`         | Host of the database                                     | none        |
| `PGPORT`         | Port of the database on your machine                     | `5432`      |
| `PGUSER`         | Database user                                            | none        |
| `PGPASSWORD`     | Password of the database user                            | none        |
| `PGDATABASE`     | Name of the database                                     | none        |
| `HOST`           | Address the API listens on                               | `127.0.0.1` |
| `PORT`           | Port the API listens on; the frontend expects 3000       | `3000`      |
| `ADMIN_PASSWORD` | Password of the first account; see [Accounts](#accounts) | none        |

The database password is set when the database is created. To change it
later, delete the database as described above and start it again.

## Accounts

Everything except the sign-in page needs an account. An account has one
of two roles:

- `admin` has full access, including the Users page
- `user` can work with the projects and the tasks

When the backend starts and the database has no account, it creates the
account `admin` with the password from `ADMIN_PASSWORD`. Without that
variable the backend does not start. Once an account exists the variable
is ignored, so changing it does not change the password; use the
Profile page of the app for that.

An admin creates further accounts on the Users page. The app generates
an initial password and shows it once, for the admin to pass on. Whoever
signs in with an initial password has to choose a new one before they
can do anything else.

On the same page an admin can do two things to another account:

- Reset its password, for someone who forgot theirs. The account gets a
  new initial password, and the old one stops working.
- Deactivate it. The account can no longer sign in, but it and
  everything it created are kept, and an admin can activate it again.

Both sign the account out everywhere. Admins cannot do either to their
own account.

A session lasts seven days and is kept in a cookie. Serve the app over
HTTPS outside of local development, so that the cookie and the passwords
are encrypted in transit.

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
