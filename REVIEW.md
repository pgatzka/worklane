# Review of worklane

State reviewed: commit `8070f1a` on `main`, on 2026-12-08.

All non-test sources of `backend/` and `frontend/` were read, the tests
were skimmed for coverage. Findings come from reading the code; nothing
was reproduced in a running app or a browser. A finding that could not
be confirmed in the code is marked "unverified".

Missing major features are left out on purpose. That includes a
permission model: every signed-in account can change and delete
everything in every project, and the review treats that as intended.

## Result of the checks

| Check                  | Result                                  |
| ---------------------- | --------------------------------------- |
| `npm run lint`         | Passes                                  |
| `npm run format:check` | Passes                                  |
| `npm test`             | Passes: 121 frontend, 189 backend tests |
| `npm run build`        | Passes, with the warning in F26         |
| `npm audit`            | 4 moderate findings, see D5             |

## Severity

- **High**: wrong data, a security hole, or a broken main flow
- **Medium**: a bug or gap a user will meet in normal use, or a risk
  that grows with the project
- **Low**: an edge case, an inconsistency, or cleanup

No finding is rated high.

## Most important findings

1. S1: nothing limits sign-in attempts
2. S2: the session cookie loses `Secure` behind a reverse proxy
3. B1: the rules of workflows and states are checked outside the
   transaction that writes
4. T1: no test runs the SQL repositories
5. F1: a stale "Could not sign out" alert after the session ended
6. F8: every error that is not handled by code is shown as a
   connection problem
7. F17 and F18: the theme preview ships in production, and the theme
   switch is dead code, so the light theme cannot be reached
8. F19 and F20: the load-and-retry block exists eight times, and the
   type and state settings are near copies

## Backend

### Backend bugs

- **B1 (medium): rules are checked before the write, not with it.**
  Each of these reads, decides, then writes in separate statements, so
  two requests at the same time can both pass the check:
  - `backend/src/taskStates/routes.ts:93-135` (`checkCanLose`): two
    accounts delete the two last done states of a project at the same
    time, and the project is left without one. The same holds for the
    last open state. After that `starterWorkflow` throws
    (`backend/src/taskTypes/repository.ts:71-75`) and creating a task
    type answers 500.
  - `backend/src/taskTypes/routes.ts:211-273`: a workflow is validated
    against the states as they were read. A state whose type changes
    in between leaves a workflow with a start state that is not open.
  - `backend/src/app.ts:281-343`: a task moves along a transition that
    was read before the write. A workflow change in between lets the
    move through, or ends in a foreign key error that is answered
    with 500 instead of 409.

  Fix: do the check and the write in one transaction in the
  repository, with the project row locked (`select ... for update`),
  as `tasks.create` already does for the task counter.

- **B2 (medium): the last task type of a project can be deleted.**
  `backend/src/taskTypes/routes.ts:291-308` only refuses a type that
  tasks have, and `frontend/src/projects/ProjectSettingsPage.tsx:483`
  only disables the button for the same reason. A project with no
  type cannot get tasks until someone adds a type again. States have
  the matching rule (`last_open`, `last_done`); types do not, and no
  test covers it.

- **B3 (low): a change that changes nothing still counts as one.**
  `backend/src/app.ts:286-343` builds an empty `changes` object for
  `{ "assigneeId": <current> }` or `{ "typeId": <current> }`, and
  `backend/src/tasks/repository.ts:92-98` writes `updated_by` and
  `updated_at` anyway. A title or description that is sent unchanged
  does the same. The task page then names the wrong account as the
  last one to change the task.

- **B4 (low): creating a task marks the project as changed.**
  `backend/src/tasks/repository.ts:66-73` sets `updated_by` of the
  project when it raises the task counter, and `$onUpdate` sets
  `updated_at`. "Who last changed the project" becomes "who last
  created a task in it". Either leave the audit columns alone for the
  counter, or move the counter to its own table.

- **B5 (low): `updated_at` and `created_at` use different clocks.**
  `backend/src/db/schema.ts:85-92`: `created_at` is `now()` of the
  database, `updated_at` is `new Date()` of the Node.js process on
  every update. With clock drift a row can be updated before it was
  created. Let the database set it with `now()` in `$onUpdate`.

- **B6 (low): sign-out needs a live session.**
  `backend/src/auth/routes.ts:213-221` has the access `signed-in`. With
  an expired session it answers 401 and does not clear the cookie.
  Make the route public: delete the session when the cookie names
  one, always clear the cookie, always answer 204. This is the cause
  of F1.

- **B7 (low): a workflow is accepted that a task cannot get through.**
  `backend/src/taskTypes/routes.ts:226-260` checks that a done state
  is in the workflow, not that it can be reached from the start
  state. A workflow with no transitions at all is accepted, and its
  tasks stay in the start state for good.

### Security

- **S1 (medium): nothing limits sign-in attempts.**
  `backend/src/auth/routes.ts:164-211`. There is no limit per account
  or per address, and no delay after a failure. Each attempt also
  runs scrypt with N = 2^15 on the libuv thread pool, which has four
  threads by default, so a flood of sign-ins blocks every other
  sign-in and password change. `POST /api/auth/password` has the same
  gap for the current password.

- **S2 (medium, once deployed): the cookie is not `Secure` behind a
  proxy.** `backend/src/auth/routes.ts:206` uses `secure: 'auto'`,
  which `@fastify/cookie` decides from `request.protocol`.
  `backend/src/app.ts:157` does not set `trustProxy`, so behind a
  proxy that ends TLS the protocol is `http` and the cookie is sent
  without `Secure`. The README tells the reader to serve over HTTPS
  but not how. Add a `TRUST_PROXY` setting, or set `secure` from a
  setting instead of `'auto'`.

- **S3 (low): the first admin keeps whatever password `.env` has.**
  `backend/src/auth/seed.ts:17-31` takes `ADMIN_PASSWORD` without
  checking `PASSWORD_MIN_LENGTH` and sets `mustChangePassword: false`.
  A setup that keeps `change-me-too` from `.env.example` runs with it
  for good. Refuse a password that is too short or equal to the
  example value, or make the first admin change it like every other
  new account.

- **S4 (low): changing the password keeps the session token.**
  `backend/src/auth/routes.ts:254-262` signs out the other sessions
  but the current token stays valid for the rest of its seven days.
  Issue a new token with the new password.

### Data and schema

- **A1 (low): rules that the database could keep are kept by the API
  only.** `backend/src/db/schema.ts:354-366`: nothing in the database
  stops a task from having a type of another project, or a workflow
  from holding a state of another project. The comments say so. A
  composite foreign key on `(project_id, id)` would close both. This
  matters more once B1 is open to races.

- **A2 (low): `users_role` repeats the roles by hand.**
  `backend/src/db/schema.ts:121` writes `in ('admin', 'user')` while
  every other check of this kind uses `quotedList(...)`.

- **A3 (low): the order of state types is written three times.**
  `TASK_STATE_TYPES` in `backend/src/db/schema.ts:74`, the `case` in
  `backend/src/taskStates/repository.ts:22-29`, and
  `STATE_TYPE_ORDER` in `backend/src/testing.ts:154`. A fourth state
  type would sort as "done" in SQL without any error.

- **A4 (low): list endpoints have no limit.** `GET /api/tasks`
  (`backend/src/app.ts:192-201`) returns every task of every project
  with its full description, up to 5000 characters each.
  `GET /api/task-types` returns every workflow of every project when
  `projectId` is left out. `GET /api/users` and `GET /api/assignees`
  return every account.

- **A5 (low): expired sessions are only removed at a sign-in.**
  `backend/src/auth/routes.ts:190`. That delete scans the table,
  because `expires_at` has no index (`backend/src/db/schema.ts:145`).

### Backend code quality

- **Q1 (low): the task routes live in `app.ts`.**
  `backend/src/app.ts:26-361` holds the schemas and the five task
  routes, while every other resource has `<name>/routes.ts`. Move
  them to `backend/src/tasks/routes.ts`; `app.test.ts` then becomes
  `tasks/routes.test.ts`, which also fits the rule for test names.

- **Q2 (low): three ways to turn a repository error into an answer.**
  `try`/`catch` with `instanceof` in
  `backend/src/projects/routes.ts:91-99`, a `nameTaken` helper that
  returns the error in `backend/src/taskStates/routes.ts:72-76`, and
  both mixed in `backend/src/taskTypes/routes.ts:278-287`.

- **Q3 (low): each params and query schema exists five times.**
  `{ id: uuid }` and `{ projectId?: uuid }` are declared again in
  `app.ts`, `projects/routes.ts`, `taskStates/routes.ts`,
  `taskTypes/routes.ts` and `users/routes.ts`. The request types
  (`NewTaskBody`, `ChangedTaskBody`) are written by hand next to the
  JSON schema and can drift from it.

- **Q4 (low): two shapes of error answer.** The handler in
  `backend/src/app.ts:162-173` sends `{ message, code }`. A route
  that does not exist gets Fastify's own
  `{ message, error, statusCode }`, because no not-found handler is
  set.

## Frontend

### Frontend bugs

- **F1 (medium): "Could not sign out" is shown to the next account.**
  `frontend/src/App.tsx:198-208` with
  `frontend/src/api/http.ts:38-44`. When the session has expired,
  sign-out answers 401 (B6). `request` first shows the sign-in page
  and then throws, so `signOutFailed` becomes true. The state lives
  in `SignedInApp` and survives the next sign-in. A double click on
  "Sign out" does the same, because the button has no pending state
  (`frontend/src/layout/AppShell.tsx:130-138`).

- **F2 (medium): deleting a type or a state can be sent twice.**
  `frontend/src/projects/ProjectSettingsPage.tsx:319-333, 474-487`
  and `frontend/src/projects/TaskStatesSettings.tsx:289-302` and
  `424-433`. The button is not disabled while the request runs. The
  second request gets 404 and the page says the entry is still
  there, although it is gone.

- **F3 (medium): the create-task form says "Loading…" for good after
  a failed load.** `frontend/src/tasks/TasksPage.tsx:71-78`. The type
  select stays disabled with that placeholder when the load failed,
  and submitting focuses a disabled select.

- **F4 (low): moving a task twice quickly can show the wrong state.**
  `frontend/src/tasks/TasksPage.tsx:308-324`. A row has no busy
  state. Move A to B, then B to C; when the first request fails after
  the second succeeded, the row goes back to A while the server has
  C. `TaskPage` blocks its selects while a request runs; the list
  does not.

- **F5 (low): the favorite toggle has the same race, and its rollback
  is stale.** `frontend/src/projects/useProjects.ts:62-71`. Two quick
  clicks are not ordered, and on failure the whole project as it was
  at the click is written back, which undoes a description that was
  saved in between.

- **F6 (low): the project list is loaded once.**
  `frontend/src/projects/useProjects.ts:19-37`. A project that
  someone else creates later shows "Project not found" on a direct
  link, and its tasks appear in "All tasks" without a project name
  (`frontend/src/tasks/TasksPage.tsx:401-403`).

- **F7 (low): one render error blanks the whole app.** There is no
  error boundary in `frontend/src/`. An icon name the frontend does
  not know makes `icons[icon]` undefined in
  `frontend/src/profile/Avatar.tsx:34-35` and
  `frontend/src/taskTypes/TaskTypeIcon.tsx:34-35`, and React unmounts
  everything. The two icon lists are kept in step by hand (C1), so
  this happens the first time one side gets an icon the other lacks.

Smaller ones, all low:

- `frontend/src/users/UsersPage.tsx:224, 258-272`: `pendingId` holds
  one account, so an action on a second account enables the buttons
  of the first one again while its request still runs.
- `frontend/src/profile/ProfilePage.tsx:28-51`: after two quick icon
  changes, of which the second fails, the page shows the original
  icon while the server has the first change.
- `frontend/src/App.tsx:243-251`: a failed sign-out on the
  initial-password page shows nothing.
- `frontend/src/users/UsersPage.tsx:289-327`: a second password reset
  replaces the first initial password on screen without a warning.
- `frontend/src/tasks/api.ts:77-78` and the other URL builders put
  ids from the address into the request URL without
  `encodeURIComponent`.
- `frontend/src/ThemePreview.tsx:341`: the link to `#shortcuts`
  changes the hash and so leaves the preview.

### Frontend error handling

- **F8 (medium): every error without its own code is a "connection
  problem".** A 400, a 403, a 404 for something that another account
  deleted, and a 409 with a code the page does not know all show
  "Check your connection" or "The server did not answer". Examples:
  `frontend/src/tasks/TaskPage.tsx:35-56, 301-326`,
  `frontend/src/auth/LoginPage.tsx:20-23`,
  `frontend/src/projects/ProjectsPage.tsx:65-67`,
  `frontend/src/workflows/WorkflowPage.tsx:138-143`,
  `frontend/src/users/UsersPage.tsx:65-67, 267-268`.
  `frontend/src/api/http.ts:25` does not tell a rejected `fetch`
  from an answer with an error status, and it throws the `message`
  of the backend away.

- **F9 (low): 403 is not handled.** `frontend/src/api/http.ts:37-45`.
  The backend sends 403 with `password_change_required` and for a
  non-admin. The pages offer "Try again", which cannot succeed.

- **F10 (low): a session that ends drops the user without a word.**
  `frontend/src/App.tsx:179`. The sign-in page appears with no
  message, unsaved input is gone, and the hash stays, so the next
  account lands on the page of the previous one. The comment at
  `frontend/src/App.tsx:202` says the opposite.

- **F11 (low): alerts stay until the same action is tried again.**
  `favoriteFailed` (`frontend/src/App.tsx:88-93`) is shown on every
  page, also on Users and Profile. The same holds for `moveFailed`,
  `deleteFailed`, `actionFailed`, `signOutFailed` and the
  "password changed" note in
  `frontend/src/profile/ProfilePage.tsx:134-139`.

- **F12 (low): requests have no timeout and are never aborted.**
  `frontend/src/api/http.ts:20-35`. A server that hangs leaves the
  page on "Saving…" or on a skeleton.

- **F13 (low): an unknown address shows the Tasks page.**
  `frontend/src/App.tsx:57-66`. That includes `#users` for a
  non-admin and `#projects/<id>/anything`. There is no "not found"
  and no "not allowed" page.

### Accessibility

- **F14 (medium): the delete confirmation is an `alertdialog` in name
  only.** `frontend/src/tasks/TaskPage.tsx:366-393`. Focus does not
  move into it, Escape does nothing, and after "Keep it" the focused
  button is gone, so focus falls to `<body>`.

- **F15 (medium): focus is lost when an inline editor closes.**
  `frontend/src/projects/ProjectSettingsPage.tsx:300-317`,
  `frontend/src/projects/TaskStatesSettings.tsx:268-287`,
  `frontend/src/tasks/TaskPage.tsx:518-526`. After Save, Cancel or
  the deletion of a row, focus is not put back on the button that
  opened the editor.

- **F16 (low): error and hint text sits inside `<label>`.** It then
  is part of the name of the input. The code says itself that this
  is wrong, in `frontend/src/auth/ChangePasswordForm.tsx:96-97` and
  `frontend/src/users/UsersPage.tsx:80-81`, and still does it in
  `ProjectsPage.tsx:81-131`, `ProjectSettingsPage.tsx:59-73` and `159-184`,
  `TaskStatesSettings.tsx:133-155`, `TasksPage.tsx:131-220`
  and `TaskPage.tsx:110-129`.

Smaller ones, all low:

- The reason a delete button is disabled is only in `title`
  (`ProjectSettingsPage.tsx:478-483`,
  `TaskStatesSettings.tsx:428-429`). A disabled button gets no
  focus, so keyboard and touch users never see it.
- `role="img"` wraps the zoom buttons of the diagram
  (`frontend/src/workflows/WorkflowDiagram.tsx:124-145`).
- `role="status"` on `<main>` replaces the main landmark
  (`frontend/src/App.tsx:96, 233`).
- The sign-in alert is not linked to the inputs
  (`frontend/src/auth/LoginPage.tsx:77-108`); the other forms use
  `aria-invalid` and `aria-describedby`.
- Changing the page moves no focus and announces nothing, and there
  is no skip link (`frontend/src/layout/AppShell.tsx:72-74`).
- Heading levels jump on empty and not-found states
  (`WorkflowPage.tsx:428`, `TasksPage.tsx:344`).

### Frontend code quality

- **F17 (medium): the theme preview ships in production.**
  `frontend/src/App.tsx:16, 269-272`. It is imported statically, so
  586 lines and their CSS are in the main bundle, and anyone can open
  `#theme-preview` without signing in. Some CSS exists only for it:
  `.switch` and `.progress*` in `frontend/src/theme/components.css`,
  `kbd` in `frontend/src/theme/base.css:84-91`.

- **F18 (medium): the theme switch is dead code.**
  `frontend/src/theme/ThemeToggle.tsx` and
  `frontend/src/theme/useTheme.ts` are imported by their own test
  only. Nothing sets `localStorage['worklane-theme']`, so the script
  in `frontend/index.html:8-17` and the light tokens in
  `frontend/src/theme/tokens.css:92-126` never apply, and
  `prefers-color-scheme` is not read either. Put the toggle into the
  shell, or remove it with the light theme.

- **F19 (medium): the load-and-retry block exists eight times.** The
  same `load`/`attempt`/`ignore` effect and nearly the same "Could
  not load … Try again" alert are in `App.tsx:176-196`,
  `useProjects.ts:19-37`, `ProjectSettingsPage.tsx:271-298`,
  `TaskStatesSettings.tsx:239-266`, `TasksPage.tsx:271-303`,
  `TaskPage.tsx:168-213`, `UsersPage.tsx:217-245` and
  `WorkflowPage.tsx:346-374`. A `useLoad` hook and a `LoadFailed`
  component would replace all of them.

- **F20 (medium): the settings for types and for states are near
  copies.** `frontend/src/projects/ProjectSettingsPage.tsx:109-495`
  and `frontend/src/projects/TaskStatesSettings.tsx:80-440` share
  the `open`/`add`/`change`/`remove` functions, the skeleton, the
  row markup and the delete alert. `ProjectSettingsPage.tsx` (541
  lines), `TaskPage.tsx` (552) and `TasksPage.tsx` (492) each hold
  several components.

- **F21 (low): shared styles are owned by one feature.**
  `.auth-retry` from `frontend/src/auth/auth.css:57-60` is used in
  four files that do not import `auth.css` and works only because of
  the import order. `.tasks-alert-action` and `.users-alert-action`
  have the same rules. `TaskPage.tsx` and `WorkflowPage.tsx` import
  `../projects/ProjectsPage.css`, which holds the styles of four
  pages.

- **F22 (low): the states a task can move to are computed twice.**
  `frontend/src/tasks/TasksPage.tsx:411-418` and
  `frontend/src/tasks/TaskPage.tsx:290-298`, with the failure texts
  copied as well.

- **F23 (low): fixed ids next to `useId`.** `task-state`,
  `task-assignee`, `task-type` in
  `frontend/src/tasks/TaskPage.tsx:407-486`, and `tasks-heading` in
  `TaskBoard`, which is used on two pages.

- **F24 (low): raw values where the tokens are meant to be used.**
  `frontend/src/theme/tokens.css:2` says components use only the
  variables. `components.css:178-179` has `oklch(...)` values, and
  `frontend/src/workflows/WorkflowPage.css:91-92` repeats
  `NODE_WIDTH` and `NODE_HEIGHT` of
  `frontend/src/workflows/layout.ts:5-6` as `184px` and `56px`.

- **F25 (low): trimming differs from form to form.** Most forms
  check `x.trim()` and send the untrimmed value
  (`ProjectsPage.tsx:37, 54`, `TasksPage.tsx:85, 109`,
  `LoginPage.tsx:41, 50`); `UsersPage.tsx:48` and
  `WorkflowPage.tsx:132` trim before sending.

- **F26 (low): one 615 kB script.** The build warns about the chunk
  size (194 kB gzipped). `@xyflow/react` and `@dagrejs/dagre` are
  needed on the workflow page only; load `WorkflowPage` with
  `React.lazy`.

- **F27 (low): layout rule.** The pages follow
  `.claude/conventions/page-layout.md`, with two exceptions. The
  task edit form has no maximum width
  (`frontend/src/tasks/TaskPage.css:37-42`), so the title input
  spans the whole column. The not-found and load-failed states are
  small content at the top left of a full-width page
  (`ProjectPage.tsx:23-36`, `TaskPage.tsx:249-259`,
  `App.tsx:95-114`).

- **F28 (low, unverified): narrow screens.** Read from the CSS, not
  seen in a browser: `.tasks-item-header` does not wrap and the meta
  column may take 60 % (`TasksPage.css:40-45, 79-86`),
  `.project-title` does not wrap (`ProjectsPage.css:147-152`), and
  `.shell` uses `100dvh` without the `100vh` fallback that
  `auth.css:9-10` has.

## Shared between frontend and backend

- **C1 (medium): the same values are kept in two places by hand.**
  - Icons and colors: `AVATAR_ICONS`, `TASK_TYPE_ICONS` and the
    colors in `backend/src/db/schema.ts:30-70` against
    `frontend/src/profile/avatar.ts` and
    `frontend/src/taskTypes/api.ts`. The comment asks to "keep the
    two lists the same"; nothing checks it, and a miss ends in F7.
  - Limits: `TITLE_MAX_LENGTH`, `DESCRIPTION_MAX_LENGTH`,
    `NOTE_MAX_LENGTH`, the name and key limits and the password
    limits. `DESCRIPTION_MAX_LENGTH` is even declared twice in the
    frontend (`projects/api.ts:19`, `tasks/api.ts:60`).
  - Types: every `frontend/src/*/api.ts` writes the response types
    by hand that the backend declares as JSON schema.

  A third workspace package with the constants, or a test that
  compares both sides, removes the risk.

## Tests

- **T1 (medium): no test runs the SQL repositories.** The tests use
  the in-memory stand-ins of `backend/src/testing.ts`, which
  implement the same rules a second time. So nothing tests the
  transactions, the mapping of constraint names to errors in
  `backend/src/db/errors.ts`, the diff in `setWorkflow`
  (`backend/src/taskTypes/repository.ts:303-408`), the cascades, the
  task counter, or the migrations. A renamed constraint turns a 409
  into a 500 with all tests green. An in-process PostgreSQL such as
  PGlite would keep the rule that CI needs no database server; the
  installed `drizzle-orm` has a `pglite` driver. Unverified: that
  the migrations run on it unchanged.

- **T2 (low): the stand-ins differ from the real repositories.**
  `memoryTasks.create` does not touch the project (B4), the sorting
  uses `localeCompare` instead of `lower()`, and `updatedAt` never
  changes, so B3 cannot be seen in a test.

- **T3 (low): no frontend test lets `fetch` reject.** Every failure
  is an answer with status 500, so the path of a real network
  failure is untested. Also untested: sign-out that fails (F1), a
  non-admin on `#users`, the routes to settings, workflow and task
  through `App`, double submits and every race above.

- **T4 (low): `App.test.tsx` is the test of eleven other files.**
  `LoginPage`, `ChangePasswordForm`, `InitialPasswordPage`,
  `ProfilePage`, `AppShell`, `ProjectPage`, `useProjects`,
  `FavoriteButton`, `WorkflowDiagram` and `api/http.ts` have no test
  file of their own, against the rule that a test sits next to the
  file it tests. `backend/src/config.ts`,
  `backend/src/auth/passwords.ts` and `backend/src/db/errors.ts`
  have none either.

- **T5 (low): two tests cover code the app does not use.**
  `frontend/src/ThemePreview.test.tsx` and
  `frontend/src/theme/ThemeToggle.test.tsx`; see F17 and F18.

## Tooling and documentation

- **D1 (low): the lint runs with the default rules only.**
  `.oxlintrc.json` turns on two rules. No rule checks the
  dependencies of effects, which is where F4 and F5 come from.
  Unverified: the name of that rule in Oxlint 1.94.

- **D2 (low): `noUncheckedIndexedAccess` is off.**
  `frontend/tsconfig.app.json`. `projects[0].id`
  (`TasksPage.tsx:46`), `REFUSALS[error.code]`
  (`TaskStatesSettings.tsx:63`) and `icons[icon]` are typed as
  always defined; the option would have shown F7.

- **D3 (low): the Node.js version is in the README only.**
  `README.md` asks for Node.js 24, and the backend cannot start on
  less because it runs `.ts` files. No `package.json` has an
  `engines` field.

- **D4 (low): the README does not say how to run the app outside of
  development.** It asks for HTTPS, but the backend does not serve
  `frontend/dist`, and `/api` is only forwarded by the Vite
  development server. See S2.

- **D5 (low): `npm audit` reports 4 moderate findings.** All come
  from `drizzle-kit` through `@esbuild-kit/esm-loader` to an old
  `esbuild`. It is a development tool, and the offered fix is a
  downgrade to `drizzle-kit` 0.18.1, so there is nothing to do but
  watch for a release that drops the dependency.

- **D6 (low): the README describes less than the app does.** It
  calls the app "a task list" with a title and a description; task
  types, states, workflows, assignees and task keys are not
  mentioned.

## Missing minor features

- No confirmation before a task type or a task state is deleted;
  deleting a state also takes it out of every workflow. Three
  patterns exist for the other destructive actions: an inline
  dialog for a task, `window.confirm` for a password reset
  (`UsersPage.tsx:276`), nothing here.
- A project cannot be renamed or deleted, yet `ProjectNotFound` says
  "It may have been removed" (`ProjectPage.tsx:29`).
- The role of an account cannot be changed after it was created.
- No page title: the tab always says "worklane".
- No warning about unsaved changes in the workflow editor, the task
  form and the description form.
- No filter, sorting or paging in the task list, the project list
  and the user table, and no line clamp on the description in the
  task list. See A4.
- Changing the type of a task takes effect on selection and resets
  the state, without confirmation or undo
  (`TaskPage.tsx:475-477`).
- No feedback after creating or deleting; only the description and
  the workflow form say "Saved".
- An inactive assignee is marked on the task page
  (`TaskPage.tsx:456`) but not in the task list.
- "Copied" never resets, and a failed copy says nothing
  (`UsersPage.tsx:165-174`).
- No health endpoint in the backend for a deployment to check.

## Recommended conventions

Each of these settles a choice that the code makes in several
different ways today. They are proposals; none is written to
`.claude/conventions/` yet.

1. **Rules with the write.** A repository function that depends on a
   rule (last open state, start state is open, allowed transition)
   checks the rule and writes in one transaction, with the project
   row locked. Routes do not check a rule on data they read
   earlier. Settles B1 and B2.
2. **Audit columns change only for a change by a user.** A write
   that changes no user-visible field, and a write that is a side
   effect of another table, leaves `updated_by` and `updated_at`
   alone. Extends `table-base-columns.md`; settles B3 and B4.
3. **One home for shared values.** Limits, icon and color lists and
   the API types are defined once and imported by both packages.
   Settles C1.
4. **Routes per resource.** Every resource has
   `backend/src/<name>/routes.ts` and `repository.ts`; `app.ts` only
   wires them. Repository errors are turned into answers in one
   way. Settles Q1 to Q3.
5. **Errors in the frontend.** `request` tells three cases apart:
   no answer, a refusal with a code, anything else. Every code the
   backend can send for a page has its own text, and "check your
   connection" is only said when there was no answer. An alert is
   cleared when the user leaves the page or starts another action.
   Settles F8, F9 and F11.
6. **Loading data.** Every page loads through one shared hook and
   shows one shared failure component with "Try again". Settles F3
   and F19.
7. **Changing data.** A control is disabled while its request runs.
   A change is shown before the answer only where it can be taken
   back per item, and then the item is blocked until the answer is
   there. Settles F2, F4 and F5.
8. **Destructive actions.** Every delete and every reset asks first,
   with one shared confirmation component that takes the focus,
   closes on Escape and gives the focus back. No `window.confirm`.
   Settles F14.
9. **Focus after a change of the page.** When an editor, a dialog
   or a row disappears, focus goes to the control that opened it or
   to the next row. Settles F15.
10. **Form fields.** One `Field` component renders label, input,
    hint and error; hint and error are outside the `<label>` and
    linked with `aria-describedby`. Ids come from `useId`. Settles
    F16 and F23.
11. **Ownership of CSS.** A CSS file of a feature is imported by
    that feature only. What two features need moves to
    `frontend/src/theme/` or `frontend/src/layout/`. Settles F21.
12. **No code that the app does not use.** Development pages are
    not in the production bundle, and a component without a caller
    is removed. Settles F17 and F18.
