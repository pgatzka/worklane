# Implementation plan for the target shape

This plan tells a new session how to rebuild worklane from scratch in
the shape that was decided on 2026-12-08: a Spring Boot backend with
jOOQ, Flyway and Keycloak, and a new React frontend that it serves.

The current code is not changed into the new shape. It is moved to a
backup directory and serves as a reference, and the app is built
again piece by piece. Every finding of `REVIEW.md` is turned into a
requirement for the new code, so that the problem is never built.

An MCP server is not part of this plan.

## How to use this plan

- Work through the steps in order. Each step ends in a state that
  builds and passes its tests; do not start the next one before.
- The decisions in "Decisions that are fixed" are made. Do not reopen
  them; ask the user when one turns out to be impossible.
- Every version, plugin id, option and annotation named here was
  looked up on 2026-12-08 or copied from `G:\projects\helios`. Check
  each against the current documentation before you rely on it. The
  section "Not verified" lists what was never confirmed.
- `REVIEW.md` describes each finding with file and line, with paths
  as they were before the move to `backup/`. This plan only names the
  finding ids (B1, F8 and so on).
- There is no release and no data to keep, see
  `.claude/conventions/no-backward-compatibility.md`.

## Testing by a user tester

Every step that changes something a user sees is tested twice:

1. **Automated tests.** The frontend tests with Vitest are written
   for every piece, as the requirements below say. They are never
   skipped because the user tester also looks at the piece.
2. **The `uat-agent`.** This is a subagent that tests the running
   app the way a user would. When the automated tests of a step
   pass, start the app and hand the step to the `uat-agent`: tell it
   what was built, how to reach it, and what a user should be able
   to do. Fix what it finds, add an automated test for each bug it
   found, and let it test again. A step is done when it finds
   nothing more.

The `uat-agent` applies from step 4 on, where the first thing a user
sees exists: the sign-in. It tests the pages, the sign-in and
sign-out, the keyboard use, and the narrow width.

The user adds the `uat-agent` themselves. If it is not available
when a step needs it, stop and tell the user; do not replace it with
a general-purpose agent and do not skip it.

## Decisions that are fixed

| Topic                      | Decision                                                                                                                                      |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Approach                   | Rebuild from scratch in this repository. The current state moves to `backup/` first                                                           |
| Language and framework     | Java 25, Spring Boot with Spring MVC                                                                                                          |
| Build                      | Gradle with the Kotlin DSL, a version catalog and an included build `build-logic`, as in helios                                               |
| Database                   | PostgreSQL 18, one instance, schema `worklane` for the app and schema `keycloak` for Keycloak                                                 |
| Database access            | jOOQ; its sources are generated at build time and not committed                                                                               |
| Migrations                 | Flyway with plain SQL files, schema `worklane` only                                                                                           |
| Primary keys               | `id` is a `BIGINT` identity, used for constraints and joins and never sent through the API. `key` is a UUID, the public identifier in the API |
| Sign-in and accounts       | Keycloak, with its own pages and its own admin console                                                                                        |
| Browser session            | Spring Boot is an OpenID Connect client and keeps a session cookie; the frontend never holds a token                                          |
| API types for the frontend | Generated from the OpenAPI document at build time and not committed                                                                           |
| Frontend                   | React, Vite, TypeScript and Vitest, built by Gradle into the Spring Boot jar                                                                  |
| Tests                      | JUnit with Testcontainers on a real PostgreSQL; no in-memory stand-ins                                                                        |

## Decisions of the user on the assumptions

The user decided each of these on 2026-12-08. Where another section of
this plan says something else, this section wins.

1. The backup directory is `backup/`.
2. Base package `io.github.pgatzka.worklane`, Gradle module `backend`.
3. The short code of a project ("WEB") is the column and API field
   `code`. A task has a `number` per project, and its display code
   ("WEB-12") is computed, not stored.
4. Accounts and passwords are managed in Keycloak only. The app has no
   Users page, no sign-in page and no password forms.
5. The role is a realm role in Keycloak. The avatar lives in the app's
   `users` table.
6. A local `users` row is created at the first sign-in and refreshed
   at every sign-in. Step 12, the scheduled sync, is built.
7. Sessions are kept in memory.
8. The frontend loads and changes data with TanStack Query; it takes
   the place of `useLoad` and of the hook for a change. Routing uses
   paths with React Router, not the hash, so the backend answers a
   page address with `index.html`.
9. The look of the app stays. The design tokens and base styles may
   be copied from `backup/`, file by file and after reading them;
   see "How to use the backup".
10. The app has a light and a dark theme with a toggle in the shell.
    There is no theme preview page.
11. A project with tasks cannot be deleted.
12. Lombok is used as in helios.

## Decisions of the user on the way of working

- The work runs unattended. Commit on `main`, at least once per step,
  push after each step, watch CI and fix what fails.
- The `uat-agent` is the subagent type `uat-tester`. A step is done
  when it has no finding of severity blocker, critical or major left.
  Fix sensible minor findings and list the others for the user.
- When a fixed decision is impossible or the `uat-tester` does not
  work, stop and wait for the user.
- The old database container and its volume are removed. During the
  rebuild, the new development database and Keycloak may be reset
  without asking; only volumes that the rebuild created.
- The three conventions of step 13 are approved, in the wording of
  this plan and without an interview.
- `PLAN.md` and `REVIEW.md` stay until the user has reviewed the
  result. `backup/` is deleted in step 13.

## Target layout

```text
worklane/
  settings.gradle.kts
  gradle.properties
  gradle/libs.versions.toml
  build-logic/                 convention plugin and build tasks
  backend/
    build.gradle.kts
    src/main/java/io/github/pgatzka/worklane/
      Application.java
      security/                sign-in, session, access rules
      api/                     error format, shared limits
      users/ projects/ taskstates/ tasktypes/ tasks/
    src/main/resources/
      application.yaml
      application-development.yaml
      db/migration/worklane/{types,tables,functions,triggers}/
    src/test/java/...
  frontend/                    new npm package
    src/
      api/                     request function, generated code
      theme/ layout/ shared/   tokens, shell, shared components
      profile/ projects/ taskStates/ taskTypes/ workflows/ tasks/
  keycloak/worklane-realm.json realm for development
  compose.yaml                 PostgreSQL and Keycloak
  package.json                 workspace root for frontend, lint, format
  backup/                      the state before the rebuild, read-only
```

## How to use the backup

- `backup/` is a reference for behavior and for the look. Read the
  old route, its tests and the old page before you build a piece, so
  that no behavior is lost by accident.
- Do not import from `backup/`, do not build it, and do not edit it.
- Write the code of a piece new. Do not copy a file and adapt it. The
  exceptions are assets without logic: the design tokens, the base
  styles, the fonts and the favicon. Read each one before you copy
  it and take only what the new code uses.
- The old backend tests (189) and frontend tests (121) name the
  behavior the app had. Use their names as a checklist for the tests
  of each piece.

## Requirements for every piece

These hold from the first line of every step. They replace the
findings of the review; the id of the finding is in brackets.

### Backend

- Each resource package holds a controller, a service and a
  repository. The controller maps HTTP to the service and holds no
  rule. The repository holds the jOOQ queries and nothing else (Q1).
- The service holds the rules. Every method that writes is
  `@Transactional` and does its checks and its writes in that one
  transaction. A method that checks a rule of a project first locks
  the row of the project with `SELECT ... FOR UPDATE` (B1).
- A refusal is one exception type that carries the status and a
  `code`. One advice class turns it into the answer (Q2).
- No record that is sent or received has an `id`; the API speaks in
  `key` only.
- Limits come from one class of constants and are used in the Bean
  Validation annotations of the request records (C1, Q3).
- Every list that can grow is paged or needs a project filter (A4).
- Every test runs on the real database through Testcontainers. A
  rule that depends on a lock gets a test with two requests at the
  same time (T1, T2).

### Frontend

- Types, enum lists and limits come from the generated code. Nothing
  of that kind is written by hand (C1).
- Every page loads through the shared hook and shows the shared
  failure component (F3, F19).
- A control is disabled while its request runs. A change is shown
  before the answer only per item, and the item is blocked until the
  answer is there. A rollback restores only the field that was
  changed (F2, F4, F5).
- Every error is turned into text by one function. "Check your
  connection" is only said when there was no answer, and every code
  the backend can send for a page has its own text. An alert is
  cleared when the user leaves the page or starts another action
  (F8, F9, F11).
- Every delete asks first, through the shared confirmation dialog.
  No `window.confirm` (F14).
- Every input is rendered by the shared `Field` component. Ids come
  from `useId` (F16, F23).
- When an editor, a dialog or a row disappears, focus goes to the
  control that opened it or to the next row (F15).
- A CSS file of a feature is imported by that feature only. What two
  features need lives in `theme/`, `layout/` or `shared/`. Styles
  use the tokens, never raw values (F21, F24).
- One component per file, and no second copy of a function or a
  component (F20, F22).
- Every form trims before it sends (F25).
- Every value that goes into a request path is encoded.
- Each page sets the page title, follows
  `.claude/conventions/page-layout.md` (F27), and is checked at a
  narrow width in a browser (F28).
- Each file with logic has its test next to it. At least one test
  per page lets `fetch` reject (T3, T4).
- Accessibility: the reason of a disabled control is visible text,
  no `role="img"` around controls, no `role="status"` on `<main>`,
  heading levels without gaps, and alerts linked to their inputs.

## Step 1: Move the current state to the backup

Goal: the repository root is empty of application code, and the old
state is complete in `backup/`.

1. Move with `git mv`, so that the history follows: `backend/`,
   `frontend/`, `package.json`, `package-lock.json`, `compose.yaml`,
   `.env.example`, `.oxlintrc.json`, `.prettierrc.json`,
   `.prettierignore` and `.github/`.
2. Keep at the root: `.claude/`, `CLAUDE.md`, `README.md`,
   `REVIEW.md`, `PLAN.md`, `.gitattributes`, `.gitignore`.
3. Delete the `node_modules` directories; they are not moved.
4. In `CLAUDE.md`, remove the rules of the Node.js backend and the
   old checks, and add: `backup/` is the state before the rebuild,
   it is read-only, and `PLAN.md` is the plan in progress.
5. Put a note at the top of `README.md` that it describes the state
   in `backup/` until step 13 rewrites it.

Read `~/.claude/instructions/git.md` before you work with git.

Done when: `git status` shows only renames and the two edited files.

## Step 2: Gradle build and an empty application

Goal: `./gradlew build` passes with a Spring Boot application that
starts and does nothing.

1. Build the structure of helios under the new names:
   - `settings.gradle.kts` with the included build `build-logic` and
     the foojay toolchain resolver
   - `gradle.properties` with the configuration cache switched on
   - `gradle/libs.versions.toml`, with the naming scheme of helios
     (`org-springframework-boot-spring-boot-starter-jooq`) and one
     bundle per configuration (`backend-implementation`,
     `backend-runtimeOnly` and so on)
   - `gradle/gradle-daemon-jvm.properties` and the Gradle wrapper
   - `build-logic/settings.gradle.kts`, which reads the same version
     catalog, and `build-logic/build.gradle.kts` with the
     `fromPlugin` helper
   - `build-logic/src/main/kotlin/worklane.java.gradle.kts`: Java
     toolchain 25, Lombok, JUnit platform, UTF-8, `-Xlint:all`
2. Create `backend/build.gradle.kts` with the convention plugin, the
   Spring Boot plugin and the dependency management plugin, and
   `Application.java`.
3. Write `compose.yaml` with PostgreSQL 18. An init script creates
   two roles and two schemas: role `worklane` owns schema `worklane`,
   role `keycloak` owns schema `keycloak`, and neither role has
   rights on the other schema. Bind the port to `127.0.0.1`.
4. Use `spring-boot-docker-compose` in the `development` profile, as
   helios does, so that `bootRun` starts the containers.
5. Extend `.gitignore` for the Gradle output directories.
6. Write `.github/workflows/ci.yml`: set up Java 25, run
   `./gradlew build`. That compiles the Java code and runs every
   backend test. Docker is available on the runner, which the
   Testcontainers need. Step 6 extends the workflow for the
   frontend.

Done when: `./gradlew build` passes and `./gradlew :backend:bootRun`
starts with the `development` profile.

Reference: `G:\projects\helios\settings.gradle.kts`,
`G:\projects\helios\build-logic\`,
`G:\projects\helios\taurus\build.gradle.kts`.

## Step 3: jOOQ generation and the first table

Goal: `./gradlew :backend:generateJooq` produces jOOQ classes from
the migrations, proven with the `users` table.

### jOOQ setup, taken from helios

Rebuild these three files of helios in `build-logic` under the
package `io.github.pgatzka.worklane.buildlogic`:

- `service/DatabaseService.kt`: a Gradle build service that starts a
  `postgres:18-alpine` Testcontainer on first use and stops it when
  the build ends.
- `task/GenerateJooqTask.kt`: a cacheable task. Its input is
  `src/main/resources/db/migration`, its output is
  `build/generated-sources/jooq`. It runs Flyway against the
  container and then the jOOQ `GenerationTool`. Change these values:
  Flyway schemas `worklane`, jOOQ input schema `worklane`, package
  `io.github.pgatzka.worklane.jooq`. Keep `fluentSetters` on and
  `globalObjectReferences` off.
- `WorklaneStrategy.kt`: the generator strategy that appends `Table`
  to the class name of a table, so that `ProjectsTable` does not
  collide with a domain class.

In `backend/build.gradle.kts` register the build service, register
`generateJooq`, make `compileJava` depend on it and add its output
directory to the main source set, exactly as
`G:\projects\helios\taurus\build.gradle.kts` does.

### Rules for every table

Follow the style of the helios migrations:

- One file per object. Versioned files for types and tables
  (`V010__create_table_users.sql`), repeatable files for functions
  and triggers (`R__000__...`, `R__100__...`).
- Named constraints: `pk_<table>__<columns>`, `uk_...`, `fk_...`,
  `ck_...`.
- Every table has these columns:
  - `id BIGINT NOT NULL GENERATED ALWAYS AS IDENTITY`, the primary
    key
  - `key UUID NOT NULL DEFAULT uuidv7()`, unique
  - `created_at` and `updated_at`, both
    `TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()`
  - `created_by` and `updated_by`, `BIGINT` foreign keys to
    `users.id`, where `NULL` means the system
- Foreign keys point at `id`. A `key` never appears in a foreign key.
- Lengths and formats are `ck_` constraints with the same limits as
  the constants of the API.
- A fixed list of values is a PostgreSQL enum type. jOOQ generates a
  Java enum from it, and that enum is the only copy (A2, A3, C1).

### Audit columns by trigger

One function `set_audit_columns()` and one `BEFORE UPDATE` trigger
per table:

- When the row changed in a column other than `updated_at` and
  `updated_by`, set `updated_at` to `NOW()`.
- When it did not, put the old `updated_at` and `updated_by` back, so
  that a write that changes nothing leaves no trace (B3).
- The trigger can name further columns that do not count as a change
  (B4).
- The time always comes from the database (B5).

The helios trigger
`R__100__create_trigger_set_updated_at_on_column_info.sql` shows the
comparison with `to_jsonb(old) - '<column>'`.

### The `users` table

`keycloak_id UUID` (unique, the subject of the token), `username`,
`active`, `avatar_icon`, `avatar_color`, with enum types for the
icon and the color. No password, no role, and no `sessions` table
(A5).

Done when: `generateJooq` runs, a second run is taken from the build
cache, and tests on a Testcontainer show the migrated schema and the
three behaviors of the audit trigger.

## Step 4: Keycloak and sign-in

Goal: a browser that opens the backend is sent to Keycloak, comes
back signed in, and `GET /api/me` answers.

1. Add Keycloak to `compose.yaml`, on the same PostgreSQL with
   `KC_DB_SCHEMA=keycloak` and the role `keycloak`. Write the schema
   name in lower case. Start it with the import of
   `keycloak/worklane-realm.json`.
2. Build the realm in a running Keycloak and export it, instead of
   writing the JSON by hand. It contains:
   - a confidential client for the app with the standard flow
   - the realm roles `admin` and `user`
   - brute-force detection switched on (S1)
   - a password policy with a minimum length
   - one admin account for development with a temporary password
3. Configure Spring Security:
   - OpenID Connect login against the realm
   - every path under `/api` needs a signed-in account and answers
     401 without one; it never redirects
   - CSRF protection stays on, with the token in a cookie that the
     frontend sends back in a header
   - the session cookie is `HttpOnly`, `SameSite=Lax` and `Secure`
     whenever the request arrived over HTTPS. `Strict` would drop the
     cookie on the way back from Keycloak.
   - sign-out ends the local session and the Keycloak session, and
     works without a live session (B6, F1)
   - the realm roles of the token become authorities
4. Set `server.forward-headers-strategy` deliberately, so that the
   app knows when it is behind HTTPS (S2).
5. On every sign-in, insert or update the `users` row with the
   `keycloak_id` of the token: `username` from the token, `active`
   true.
6. `GET /api/me` returns key, username, avatar, whether the account
   is an admin, and the addresses of the Keycloak account console
   and, for an admin, the admin console.
7. Tests must not need Keycloak. Configure the provider endpoints
   explicitly in the test profile instead of by discovery, and sign
   in with the OIDC support of `spring-security-test`.

S3 and S4 cannot occur: the app has no password code.

Done when: sign-in and sign-out work in the browser against the
development realm, and tests cover 401 without a session, the user
row at the first sign-in and the refresh at the next one.

## Step 5: API foundation

Goal: every later controller gets its error format, its validation
and its place in the OpenAPI document without extra work.

1. **One error shape** (Q4): Spring's problem details (RFC 9457) with
   an added property `code`. Use it for validation errors, for 401
   and 403, for an unknown path, and for every refusal of a service.
   A server error is logged and answered with a fixed text.
2. **The refusal exception and its advice class**, as required
   above.
3. **The class of limits**, empty until the first resource needs
   one.
4. **Enums in JSON**: the API uses the enums that jOOQ generated.
   Make sure the JSON value is the database literal (`in_progress`),
   not the Java name.
5. **Keys only**: add a test that reads the OpenAPI document and
   fails when a property named `id` appears.
6. **OpenAPI at build time**: a test writes the document to
   `backend/build/openapi/openapi.json`. Wire it as a Gradle task
   with that file as its declared output, so the frontend build can
   depend on it.
7. The health endpoint of Spring Boot Actuator, open without
   sign-in.

Done when: the OpenAPI file is produced by the build, and tests show
the error shape for a validation error, an unknown path, 401 and a
refusal with a code.

## Step 6: Frontend foundation

Goal: a new, empty frontend that is built by Gradle, served from the
jar, signed in through Keycloak, and has every shared building block
that the pages will need.

1. **New package** `frontend/` with Vite, React and TypeScript, and
   a new root `package.json` with the workspace, Oxlint and
   Prettier. Switch on `noUncheckedIndexedAccess` (D2), add a lint
   rule for the dependencies of effects (D1), and declare the
   Node.js version (D3). Vitest globals stay off.
2. **Build wiring** in Gradle:
   - a task that installs the npm dependencies
   - a task that runs `openapi-typescript` on the OpenAPI file of
     step 5 and writes into `frontend/src/api/generated/`, which is
     ignored by git and by Prettier. Use `--enum-values`, so that
     enum lists arrive as arrays.
   - check what the generator emits for `maxLength`. If the limits
     do not arrive as values, extract them from the OpenAPI file in
     the same task into a small generated module.
   - a task that runs the Vite build, and one that runs the frontend
     tests, the lint and the format check
   - the Vite output is packed into the jar as static resources
   - `./gradlew build` runs all of these, so that one command checks
     both parts
   - extend `.github/workflows/ci.yml`: set up Node.js next to Java.
     The workflow then covers the Java compilation, the backend
     tests, the generation of the jOOQ and API code, the frontend
     tests, the type check, the lint, the format check and the jar.
     It fails when any of them fails.
3. **Development**: the Vite server forwards `/api` and the sign-in
   and sign-out paths to the backend and passes the forwarded-host
   headers, so that the redirect from Keycloak returns to the Vite
   address.
4. **Theme**: tokens, base styles and fonts, a light and a dark
   theme, a toggle, and `prefers-color-scheme` when nothing is
   stored (F18).
5. **Request function** `api/http.ts`:
   - sends the CSRF header on every request that writes
   - on 401, tells the user that the session ended and sends the
     browser to the sign-in address (F10)
   - tells three cases apart: no answer, a refusal with a code, any
     other error status, and keeps the text of the answer (F8, F9)
   - a timeout on every request (F12)
6. **Shared building blocks**, each with its test:
   - `useLoad` and `LoadFailed`
   - the function from an error to a text
   - a hook for a change with its pending state
   - `ConfirmDialog`: takes the focus, closes on Escape, gives the
     focus back
   - `Field`
   - an error boundary, so that a render error shows a message
     instead of a blank page (F7)
   - a hook for the page title
7. **Shell and routing**: the app shell with sidebar, theme toggle
   and sign-out as a form post; one route table on the hash with a
   "not found" page for an unknown address (F13); a skip link, and
   focus and an announcement on a page change.

Done when: `./gradlew build` produces a jar that serves the shell,
sign-in and sign-out work through it and through the Vite server,
and the "not found" page appears for an unknown address.

## Step 7: First slice, the profile

Goal: one complete slice through every layer, to prove the chain
from migration to page.

- Backend: `PUT /api/me/avatar`.
- Frontend: the profile page with the avatar picker, built from the
  generated enum arrays, with a fallback icon for a name without a
  drawing (F7). Links to the Keycloak account console and, for an
  admin, to the admin console.

Done when: changing the avatar works in the browser, and the picker
gets its icons and colors from the generated code only.

## Step 8: Slice projects

Migrations: `projects` (with `code` and `task_counter`; its audit
trigger ignores `task_counter`) and `project_favorites`.

| Method and path                       | Purpose                                                   |
| ------------------------------------- | --------------------------------------------------------- |
| `GET /api/projects`                   | All projects by name, each with `favorite` for the caller |
| `POST /api/projects`                  | Create                                                    |
| `PATCH /api/projects/{key}`           | Change name and description                               |
| `DELETE /api/projects/{key}`          | Delete; refused with 409 `has_tasks` once tasks exist     |
| `PUT /api/projects/{key}/favorite`    | Mark as favorite                                          |
| `DELETE /api/projects/{key}/favorite` | Remove the mark                                           |

The `code` of a project never changes. Names are unique without
regard to case; answer 409 `name_taken` and `code_taken`.

Frontend: the project list with the create form, the project page,
the project settings with name, description and delete, and the
favorites in the sidebar. The project list is loaded again when a
page asks for a project that is not in it, before it says "not
found" (F6).

Done when: tests cover each endpoint and both refusals, and the
pages work in the browser.

## Step 9: Slice task states

Migrations: the enum type for the state type (`open`, `in_progress`,
`done`; its order is the sort order) and `task_states` with a unique
constraint on `(project_id, id)`.

Endpoints: list with the required filter `project=<key>`, create,
change, delete. Each state carries the number of tasks in it; until
step 11 that is always 0.

Rules, in the service and under the project lock:

- a project keeps at least one open and one done state (`last_open`,
  `last_done`)
- names are unique in a project without regard to case
  (`name_taken`)

Creating a project now also creates the three starter states.

Frontend: the states section of the project settings, built on a
list-with-inline-editor component in `shared/` that step 10 uses
again (F20).

Done when: tests cover every rule, including two deletions of the
two last done states at the same time, of which only one passes.

## Step 10: Slice task types and workflows

Migrations: the enum type for the icon, `task_types` with a unique
constraint on `(project_id, id)`, `workflow_states` and
`workflow_transitions`.

- `workflow_states` has a `project_id` and two composite foreign
  keys, to `task_types (project_id, id)` and to
  `task_states (project_id, id)`, so that a workflow cannot hold a
  state of another project (A1).
- A partial unique index allows one start state per workflow.

Endpoints: list with the required filter, create, change, delete,
and `PUT /api/task-types/{key}/workflow`.

Rules, in the service and under the project lock:

- the last task type of a project cannot be deleted (`last_type`,
  B2)
- the start state of a workflow is open and is one of its states
  (`invalid_start`)
- a workflow has a done state (`no_done`) that can be reached from
  the start state along the transitions (`unreachable_done`, B7)
- a transition joins two different states of the workflow, once
  (`invalid_transition`)
- the rules of step 9 grow: a state that is the start state of a
  workflow cannot be deleted or lose the type open (`is_start`), and
  a workflow keeps a done state
- a new type gets the starter workflow: every state of the project,
  every move between them, the first open state as the start

Creating a project now also creates the starter type.

Frontend: the types section of the project settings on the shared
list component, and the workflow editor with its diagram. The
workflow page is loaded with `React.lazy` (F26), warns before
unsaved changes are lost, and takes the node size from one place
(F24).

Done when: tests cover every rule and refusal code, and the editor
works in the browser.

## Step 11: Slice tasks

Migration: `tasks`, with `number` unique per project, a composite
foreign key `(project_id, type_id)` to `task_types` (A1), and a
foreign key `(type_id, state_id)` to `workflow_states`.

| Method and path           | Purpose                                               |
| ------------------------- | ----------------------------------------------------- |
| `GET /api/tasks`          | Newest first, optional `project=<key>`, in pages      |
| `POST /api/tasks`         | Create in the start state of the workflow of its type |
| `GET /api/tasks/{key}`    | One task with who created and last changed it         |
| `PATCH /api/tasks/{key}`  | Change title, description, assignee, type or state    |
| `DELETE /api/tasks/{key}` | Delete                                                |
| `GET /api/assignees`      | Every account, for the assignee picker                |

- **Paging**: `limit` with a default of 50 and a maximum of 100, and
  a cursor on `(created_at, id)`.
- **Number**: creating a task raises `task_counter` of the locked
  project row and uses it as `number`. A number is never given
  twice.
- **Moves**: a state changes only along a transition of the workflow
  of the type (`not_allowed`). A new type puts the task into the
  start state of its workflow.
- Only an active account can be assigned (`unknown_assignee`).
- The rules of steps 9 and 10 grow: a state or a type with tasks
  cannot be deleted (`in_use`), and a workflow cannot lose a state
  that tasks of the type are in (`state_in_use`). The task counts of
  states and types become real.

Frontend: the task list with "Load more", a line clamp on the
description and the "inactive" marker for an assignee; the create
form; the task page with edit, move, assign and delete. Changing the
type asks first, because it resets the state. One function computes
the states a task can move to, for the list and the page (F22). The
edit form warns before unsaved changes are lost.

Done when: tests cover every behavior named in
`backup/backend/src/app.test.ts`, paging, and two tasks created in
one project at the same time.

## Step 12: Account sync from Keycloak

1. Add a service-account client to the realm that may read users.
2. A scheduled job reads the accounts of the realm through the
   Keycloak admin API and updates `username` and `active` of the
   local rows. It also inserts a row for an account that has never
   signed in, so that it can be assigned a task.
3. The job writes with `updated_by` as `NULL`, the system.

Done when: a test with a stubbed admin API shows that a deactivated
account becomes inactive locally and a new account appears.

## Step 13: Finish

1. Go through the table "Where each finding of the review goes" and
   the two requirement lists, and confirm each line in the code.
2. Go through the test names in `backup/` and confirm that each
   behavior that still exists has a test.
3. Rewrite `README.md`: requirements (JDK 25, Node.js, Docker),
   setup, the commands, the configuration, how accounts work with
   Keycloak, how to run the jar outside of development behind HTTPS
   (D4), and what the app does (D6). Read
   `~/.claude/instructions/markdown/project-docs.md` first.
4. Complete `CLAUDE.md`: the checks before finishing a change, and
   the rules of the new stack.
5. Conventions need the user's yes, one at a time, through the
   `convention` skill: rewrite `table-base-columns.md` for `id`,
   `key` and the audit trigger, and propose the two requirement
   lists of this plan as conventions.
6. Clean up, as the last thing, when everything above is confirmed:
   - delete `backup/`
   - remove what the rebuild left behind and nothing uses: files,
     dependencies in the version catalog and in `package.json`,
     Gradle tasks, entries in `.gitignore` and `.prettierignore`,
     configuration keys, styles and tokens, debug output, and
     comments that point at the old code or at this plan
   - remove the note about `backup/` and about the plan in progress
     from `CLAUDE.md`
   - run `./gradlew build` once more afterwards
   - ask the user whether `REVIEW.md` and `PLAN.md` are to be
     deleted as well

## Where each finding of the review goes

| Finding                | Step         | How it is avoided                                                                                                       |
| ---------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------- |
| B1                     | 9, 10, 11    | Project lock and one transaction                                                                                        |
| B2                     | 10           | Refusal `last_type`                                                                                                     |
| B3, B4, B5             | 3            | Audit trigger                                                                                                           |
| B6                     | 4            | Sign-out without a session                                                                                              |
| B7                     | 10           | Refusal `unreachable_done`                                                                                              |
| S1                     | 4            | Brute-force detection in Keycloak                                                                                       |
| S2                     | 4            | Forwarded headers and `Secure` cookie                                                                                   |
| S3, S4                 | 4            | No password code in the app                                                                                             |
| A1                     | 10, 11       | Composite foreign keys                                                                                                  |
| A2, A3                 | 3, 9         | Enum types                                                                                                              |
| A4                     | 9, 10, 11    | Required project filter and paging                                                                                      |
| A5                     | 3            | No `sessions` table                                                                                                     |
| Q1, Q2, Q3             | all          | Backend requirements                                                                                                    |
| Q4                     | 5            | One error shape                                                                                                         |
| C1                     | 5, 6         | Constants and enums reach the frontend by generation                                                                    |
| F1                     | 4, 6         | Sign-out is a form post                                                                                                 |
| F2 to F5               | 6            | Hook for a change with its pending state                                                                                |
| F6                     | 8            | Project list is loaded again                                                                                            |
| F7                     | 6, 7         | Error boundary and fallback icon                                                                                        |
| F8 to F12              | 6            | Request function and error texts                                                                                        |
| F13                    | 6            | Route table with "not found"                                                                                            |
| F14, F15, F16          | 6            | `ConfirmDialog`, focus rule, `Field`                                                                                    |
| F17                    | none         | No theme preview page                                                                                                   |
| F18                    | 6            | Theme toggle in the shell                                                                                               |
| F19 to F25             | all          | Frontend requirements                                                                                                   |
| F26                    | 10           | Lazy workflow page                                                                                                      |
| F27, F28               | all          | Frontend requirements                                                                                                   |
| T1 to T4               | all          | Requirements on tests                                                                                                   |
| T5                     | none         | The tested dead code is not rebuilt                                                                                     |
| D1, D2, D3             | 6            | Lint rule, compiler option, Node.js version                                                                             |
| D4, D6                 | 13           | README                                                                                                                  |
| D5                     | 1            | Drizzle is gone                                                                                                         |
| Missing minor features | 6, 8, 10, 11 | Page title, rename and delete of a project, warnings, paging, confirmations, feedback, inactive marker, health endpoint |

Two missing features of the review have no place any more: changing
the role of an account and the "Copied" note, both on the Users
page, which Keycloak replaces.

## Not verified

Confirm each of these before you build on it:

- The versions. helios uses Spring Boot 4.2.0, Gradle 9.9.3, Java 25
  and `postgres:18-alpine`; take the current ones.
- That springdoc-openapi has a release for the Spring Boot version in
  use; its major version follows the major version of Spring Boot.
- That `openapi-typescript` emits enum arrays with `--enum-values`
  alone, and what it does with `maxLength`. A test run in the
  planning session was not possible.
- That Flyway and Testcontainers work with PostgreSQL 18 in the
  versions you pick; helios suggests they do.
- A Keycloak bug report (RHBK-3324) about an explicitly set
  `db-schema` on PostgreSQL; check that the version you pick has the
  fix.
- How Jackson writes the enums that jOOQ generates.
- That the Vite proxy passes the forwarded-host headers the way
  Spring needs them for the redirect address.
- That the Testcontainer of the build service works with the Gradle
  configuration cache when the frontend tasks are added.
