# Structure of the backend

Build every resource of the backend the same way:

- Each resource package holds a controller, a service and a repository.
  The controller maps HTTP to the service and holds no rule. The
  repository holds the jOOQ queries and nothing else.
- The service holds the rules. Every method that writes is
  `@Transactional` and does its checks and its writes in that one
  transaction. A method that checks a rule of a project first locks the
  row of the project, with `ProjectLock`.
- A refusal is a `Refusal` with an `ErrorCode`, which carries the status.
  `ErrorHandler` turns it into the answer. What has to be unique is
  refused by a unique index, not by a query.
- No record that is sent or received has an `id`; the API speaks in `key`
  only.
- Limits come from the constants in `Limits` and are used in the Bean
  Validation annotations of the request records. The check constraints
  of the tables have the same values.
- Every list that can grow is paged or needs a project filter. The
  accounts are the exception.
- Every test of a resource runs on the real database through
  Testcontainers; there are no in-memory stand-ins. A rule that depends
  on the lock gets a test with two requests at the same time, with
  `Collision`.

This applies to everything below
`backend/src/main/java/io/github/pgatzka/worklane/`.

Why: a rule that is checked outside of the transaction that writes can be
broken by two requests at the same time, and a rule that lives in one
place can be found and changed there.
