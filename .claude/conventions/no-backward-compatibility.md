# No backward compatibility before the first release

Do not keep anything compatible with an earlier state of the project.
There is no release and no installation to upgrade, and the development
environment is throwaway.

- Change database data and schema, API request and response shapes,
  environment variable names and stored sessions freely. Do not add
  steps that preserve or convert what existed before, such as
  backfills, fallbacks or renamed aliases.
- Do not ask whether a migration was applied anywhere, or what should
  happen to existing data. Choose the simplest change; it may delete
  data.
- When a change only works after the development environment is reset,
  for example by dropping the database, make the change without asking
  first. Say in the reply what has to be reset and with which command.
  Do not run the reset yourself.

This applies to the whole project until the user says that there is a
release or a deployed installation. Do not infer that from the
repository.

Exception: a migration in `backend/drizzle/` that is already committed
is still never edited. A change comes as a new generated migration.

Why: nothing exists yet that a change could break, so care for
compatibility only costs time and adds code.
