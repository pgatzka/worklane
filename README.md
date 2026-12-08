# worklane

A React application written in TypeScript and built with
[Vite](https://vite.dev/). It currently renders a single hello world
page.

## Requirements

- [Node.js](https://nodejs.org/) `^20.19.0` or `>=22.12.0` (the range
  Vite supports); CI runs on Node.js 24
- npm, which ships with Node.js

## Setup

```bash
npm install
```

## Usage

| Command                | What it does                                               |
| ---------------------- | ---------------------------------------------------------- |
| `npm run dev`          | Start the development server with hot reloading            |
| `npm run build`        | Type check and build for production into `dist/`           |
| `npm run preview`      | Serve the production build locally                         |
| `npm run lint`         | Lint with [Oxlint](https://oxc.rs/docs/guide/usage/linter) |
| `npm run format`       | Format all files with [Prettier](https://prettier.io/)     |
| `npm run format:check` | Check formatting without changing files                    |
| `npm test`             | Run the tests once with [Vitest](https://vitest.dev/)      |
| `npm run test:watch`   | Run the tests in watch mode                                |

## Continuous integration

GitHub Actions runs the lint, the format check, the tests and the build
on every pull request and on every push to `main`. The workflow is in
`.github/workflows/ci.yml`.
