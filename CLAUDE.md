# worklane

Setup and the full command list are in `README.md`.

`PLAN.md` and `REVIEW.md` are from the rebuild that is finished. They are
kept for the user to review and are not instructions.

## Checks before finishing a change

```bash
./gradlew build
```

- It runs the Java compiler, the backend tests, the type check, the
  frontend tests, the lint and the format check; CI runs the same
- It needs a running Docker
- Fix formatting with `npm run format`, not by hand; it does not cover
  the Java code

## Rules

- After a change of the API, run `./gradlew :frontend:generateApi` before
  you work on the frontend; its types, enum lists and limits come from
  there
- A new `ErrorCode` needs its text in `frontend/src/api/errors.ts`, or the
  type check fails
- The frontend uses TypeScript 7, but `openapi-typescript` needs
  TypeScript 5 and is therefore a dependency of the root package; do
  not move it into `frontend/`.
- Lint with Oxlint, not ESLint. typescript-eslint 8.75.0 only supports
  TypeScript below 6.1. Check its peer range again before proposing it.
- Vitest globals are off; import `test` and `expect` from `vitest`
- Use npm, not pnpm or yarn. Stop `npm run dev` before a build that
  installs changed dependencies; on Windows it locks files that `npm ci`
  has to replace.
- Name the values of a PostgreSQL enum with underscores, so that the
  database, Java and JSON use the same word
- The name of a request record ends in `Request`; every other record of
  the API counts as an answer whose properties are all required unless
  they are `@Nullable`
- Change the Keycloak realm in a running Keycloak and export it to
  `keycloak/worklane-realm.json`. Remove the key providers from the
  export, because they contain private keys.

## Conventions

@.claude/conventions/backend-structure.md
@.claude/conventions/frontend-structure.md
@.claude/conventions/generated-code.md
@.claude/conventions/no-backward-compatibility.md
@.claude/conventions/page-layout.md
@.claude/conventions/table-base-columns.md
