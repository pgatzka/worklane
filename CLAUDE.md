# worklane

Setup and the full command list are in `README.md`.

## Checks before finishing a change

Run all four; CI runs the same ones and fails if any fails:

```bash
npm run lint
npm run format:check
npm test
npm run build
```

- Run them from the project root; they cover `frontend/` and
  `backend/`
- `npm run build` is also the type check (`tsc -b` in both packages);
  there is no separate type check script
- Fix formatting with `npm run format`, not by hand

## Rules

- Lint with Oxlint, not ESLint. typescript-eslint 8.75.0 only supports
  TypeScript below 6.1 and this project uses TypeScript 7. Check its
  peer range again before proposing ESLint.
- Vitest globals are off. Import `test`, `expect` and the hooks from
  `vitest`, and call `cleanup` from `@testing-library/react` in
  `afterEach`, because automatic cleanup needs the globals.
- Put a test next to the file it tests, named `<name>.test.tsx`, or
  `<name>.test.ts` in the backend
- Use npm, not pnpm or yarn; `package-lock.json` is the lockfile.
  Install a dependency into its package with `--workspace frontend` or
  `--workspace backend`.
- The backend has no build output: Node.js runs the `.ts` files
  directly. Write imports with the `.ts` extension and use only
  erasable TypeScript syntax (no enums, no parameter properties).
- Change the database only through `backend/src/db/schema.ts` followed
  by `npm run db:generate --workspace backend -- --name <change>`.
  Never edit a migration in `backend/drizzle/` that is already
  committed, and never write one by hand.
- Backend tests must not need a database, because CI has no
  PostgreSQL; build the app with `buildTestApp` from
  `backend/src/testing.ts`, which uses in-memory repositories
- A backend route needs a signed-in account that has changed its
  initial password unless it sets `config: { access }`; the levels are
  defined in `backend/src/auth/routes.ts`

## Conventions

@.claude/conventions/generated-code.md
@.claude/conventions/no-backward-compatibility.md
@.claude/conventions/page-layout.md
@.claude/conventions/table-base-columns.md
