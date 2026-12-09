# worklane

A task tracker for teams. Work is organized in projects, and every project
decides for itself how its tasks move:

- **Projects** have a short code such as WEB, which starts the number of
  each of their tasks, as in WEB-12. The projects you star stay in the
  sidebar.
- **Tasks** have a title, a description, a type, a state and somebody who
  works on them.
- **States** such as Open or In review belong to a project. Each one
  counts as open, in progress or done.
- **Types** such as Task or Bug belong to a project as well. Each one has
  a workflow: the states its tasks can be in, the one they start in, and
  the moves between them. A diagram shows it while you edit it.

The backend is a [Spring Boot](https://spring.io/projects/spring-boot)
application with [jOOQ](https://www.jooq.org/) and PostgreSQL. The
frontend is a [React](https://react.dev/) application that the build
packs into the same jar. [Keycloak](https://www.keycloak.org/) manages
the accounts and the sign-in.

## Requirements

- JDK 25
- [Node.js](https://nodejs.org/) 24 or later, with npm
- [Docker](https://www.docker.com/) with Docker Compose; the build needs
  it too, because it runs the migrations and the tests on a real
  PostgreSQL

## Development

Start the backend. This also starts PostgreSQL and Keycloak in Docker:

```bash
./gradlew :backend:bootRun
```

Generate the API types once, and again when the API has changed. Then
start the frontend in a second terminal:

```bash
./gradlew :frontend:generateApi
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) and sign in as `admin`
with the password `change-me`. Keycloak asks for a new one.

| Command                           | What it does                                                    |
| --------------------------------- | --------------------------------------------------------------- |
| `./gradlew build`                 | Run every check and build `backend/build/libs/backend.jar`      |
| `./gradlew :backend:bootRun`      | Start the backend, PostgreSQL and Keycloak                      |
| `./gradlew :backend:test`         | Run the backend tests                                           |
| `./gradlew :backend:generateJooq` | Generate the jOOQ sources from the migrations                   |
| `./gradlew :frontend:generateApi` | Install the npm packages and generate the API types             |
| `npm run dev`                     | Start the frontend with hot reloading                           |
| `npm test`                        | Run the frontend tests                                          |
| `npm run lint`                    | Lint with [Oxlint](https://oxc.rs/docs/guide/usage/linter.html) |
| `npm run format`                  | Format everything but the Java code                             |

PostgreSQL listens on port 5432 and Keycloak on port 8081, on this
machine only. To delete both with all their data, run
`docker compose down --volumes`. The next start creates them again, with
the realm in `keycloak/worklane-realm.json`.

## Accounts

Accounts and passwords are managed in Keycloak. The Profile page links to
it: everybody can change their own password there, and an admin can manage
all accounts. A new account has the role `user`; give it the role `admin`
to let it manage accounts.

The app reads the accounts from Keycloak every minute. So a new account
can get tasks before its first sign-in, and a deactivated one is signed
out of the app within that time. A change of the role takes effect at the
next sign-in.

Keycloak blocks an account for a while after too many wrong passwords.

## Running it outside of development

The jar contains the whole app. It needs a PostgreSQL 18 database, a
Keycloak realm and these environment variables:

| Variable                              | Meaning                                          |
| ------------------------------------- | ------------------------------------------------ |
| `SPRING_DATASOURCE_URL`               | Such as `jdbc:postgresql://db:5432/worklane`     |
| `SPRING_DATASOURCE_USERNAME`          | Database user; it owns the schema `worklane`     |
| `SPRING_DATASOURCE_PASSWORD`          | Password of the database user                    |
| `WORKLANE_KEYCLOAK_URL`               | Address of Keycloak, for the browser and the app |
| `WORKLANE_KEYCLOAK_REALM`             | Name of the realm                                |
| `WORKLANE_KEYCLOAK_CLIENTID`          | Client for the sign-in                           |
| `WORKLANE_KEYCLOAK_CLIENTSECRET`      | Secret of that client                            |
| `WORKLANE_KEYCLOAK_SYNC_CLIENTID`     | Client that reads the accounts                   |
| `WORKLANE_KEYCLOAK_SYNC_CLIENTSECRET` | Secret of that client                            |
| `WORKLANE_KEYCLOAK_SYNC_INTERVAL`     | Time between two reads, `1m` by default          |
| `SERVER_PORT`                         | Port of the app, 8080 by default                 |

```bash
java -jar backend.jar
```

Use `keycloak/worklane-realm.json` as a template for the realm, but never
as it is: give both clients new secrets, remove the account `admin` or
give it another password, and replace the localhost addresses of the
client `worklane`. With the app at `https://worklane.example` they are:

- Valid redirect URI: `https://worklane.example/login/oauth2/code/keycloak`
- Valid post logout redirect URI: `https://worklane.example/`

Put a reverse proxy that ends HTTPS in front of the app. It has to send
the headers `X-Forwarded-For`, `X-Forwarded-Proto` and `X-Forwarded-Host`
and reach the app from a private address; the app ignores these headers
from anywhere else. With HTTPS the cookies are marked as `Secure`.

Run one instance only: the sessions are kept in memory. After a restart
the browser is sent to Keycloak once and comes back signed in.
`/actuator/health` tells whether the app is up.

## Database migrations

[Flyway](https://documentation.red-gate.com/flyway) applies the SQL files
in `backend/src/main/resources/db/migration/` when the app starts. Give a
new versioned file a number above all existing ones. The build generates
the jOOQ classes from these files, so a change of a table shows up in the
Java code with the next build.

## Continuous integration

GitHub Actions runs `./gradlew build` on every pull request and on every
push to `main`.
