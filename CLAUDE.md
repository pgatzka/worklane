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

- `npm run build` is also the type check (`tsc -b` runs before the
  Vite build); there is no separate type check script
- Fix formatting with `npm run format`, not by hand

## Rules

- Lint with Oxlint, not ESLint. typescript-eslint 8.75.0 only supports
  TypeScript below 6.1 and this project uses TypeScript 7. Check its
  peer range again before proposing ESLint.
- Vitest globals are off. Import `test`, `expect` and the hooks from
  `vitest`, and call `cleanup` from `@testing-library/react` in
  `afterEach`, because automatic cleanup needs the globals.
- Put a test next to the file it tests, named `<name>.test.tsx`
- Use npm, not pnpm or yarn; `package-lock.json` is the lockfile
