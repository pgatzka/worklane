# Base columns of every database table

Give every database table these five columns, by spreading
`baseColumns` from `backend/src/db/schema.ts` into its `pgTable`:

- `id`: the primary key
- `created_at`: when the row was created
- `created_by`: the user who created it
- `updated_at`: when the row was last changed
- `updated_by`: the user who last changed it

`created_by` and `updated_by` are nullable foreign keys to `users.id`.
`NULL` means that the system made the change and not a user, for
example for the admin account that is created at the first start.

Every write sets them: a repository function that creates or changes
rows takes the acting user's id as `actorId`, or `null` for the system,
and writes it to `created_by` and `updated_by` on insert and to
`updated_by` on update. A change by the system sets `updated_by` to
`NULL`, also when a user changed the row before.

This applies to every table defined in `backend/src/db/schema.ts`,
including join tables. There are no exceptions.

Why: every row shows who created it, who last changed it, and when,
without a separate audit log.
