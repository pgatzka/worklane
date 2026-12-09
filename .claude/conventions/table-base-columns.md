# Base columns of every database table

Give every database table these six columns:

- `id`: `BIGINT GENERATED ALWAYS AS IDENTITY`, the primary key
- `key`: `UUID`, unique, with the default `uuidv7()`
- `created_at`: when the row was created
- `created_by`: the user who created it
- `updated_at`: when the row was last changed
- `updated_by`: the user who last changed it

`id` is for the database only. Foreign keys, joins and constraints
use it. It never leaves the backend: no request, response, path or
query parameter of the API contains an `id`.

`key` is the public identifier. The API names a row by its `key`. A
`key` is never the target of a foreign key.

`created_by` and `updated_by` are nullable foreign keys to `users.id`.
`NULL` means that the system made the change and not a user.

Every write sets them: a repository method that creates or changes
rows takes the acting user's id as `actorId`, or `null` for the
system, and writes it to `created_by` and `updated_by` on insert and
to `updated_by` on update. A change by the system sets `updated_by`
to `NULL`, also when a user changed the row before.

Give every table a `BEFORE UPDATE` trigger with the function
`worklane.set_audit_columns()`:

- It sets `updated_at` to the time of the database. No Java code writes
  `created_at` or `updated_at`.
- An update that changes no other column keeps `updated_at` and
  `updated_by` as they were, so that it leaves no trace.
- Name a column as an argument of the trigger when a change of it does
  not count as a change of the row, such as `task_counter` of a project.

This applies to every table of the app in
`backend/src/main/resources/db/migration/`, including join tables.
There are no exceptions. The tables of Keycloak are not tables of the
app.

Why: every row shows who created it, who last changed it, and when,
without a separate audit log, and the internal `id` cannot be guessed
or listed from outside and can change without breaking a client.
