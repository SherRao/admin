# admin

The private content admin panel for the owner's projects, served from `admin.sherrao.tech`. It holds no project data and no project storage credentials: it reads, saves, restores and uploads through each project's signed content API (`/api/admin/v1`), and the project decides what's valid.

It comes from the site repo's OpenSpec change `extract-content-admin`. This repo's own specs are in `openspec/specs/`.

## Stack

Next.js 16 (App Router), React 19 and TypeScript, with pnpm, Oxlint and Oxfmt, Husky with lint-staged and commitlint, Vitest, Playwright with axe, release-please and Dependabot. The tooling matches the site's.

## Scripts

| Script              | What it does                                           |
| ------------------- | ------------------------------------------------------ |
| `pnpm dev`          | Runs the admin on http://localhost:3001                |
| `pnpm build`        | Builds for production, with type checking              |
| `pnpm lint`         | Lints with Oxlint (warnings fail)                      |
| `pnpm format:check` | Checks formatting with Oxfmt (`pnpm format` fixes)     |
| `pnpm test`         | Runs the unit tests (Vitest)                           |
| `pnpm test:e2e`     | Runs the end-to-end tests against the production build |

Run `pnpm build` before `pnpm test:e2e`, and `pnpm exec playwright install chromium` once.

## Releases

Commits follow Conventional Commits (checked by commitlint). On every push to `main`, release-please keeps a release PR up to date; merging it tags a release and merges it into `live`, the branch production deploys from.
