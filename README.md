# admin

The private content admin panel for the owner's projects, served from `admin.sherrao.tech`. It holds no project data and no project storage credentials: it reads, saves, restores and uploads through each project's signed content API (`/api/admin/v1`), and the project decides what's valid.

It comes from the site repo's OpenSpec change `extract-content-admin`. This repo's own specs are in `openspec/specs/`.

## Stack

Next.js 16 (App Router), React 19 and TypeScript, with pnpm, Oxlint and Oxfmt, Husky with lint-staged and commitlint, Vitest, Playwright with axe, release-please and Dependabot. The tooling matches the site's.

## Scripts

| Script                | What it does                                                     |
| --------------------- | ---------------------------------------------------------------- |
| `pnpm dev`            | Runs the admin on http://localhost:3001                          |
| `pnpm build`          | Builds for production, with type checking                        |
| `pnpm build:contract` | Builds the contract package into `packages/admin-contract/dist/` |
| `pnpm lint`           | Lints with Oxlint (warnings fail)                                |
| `pnpm format:check`   | Checks formatting with Oxfmt (`pnpm format` fixes)               |
| `pnpm test`           | Runs the unit tests (Vitest)                                     |
| `pnpm test:e2e`       | Runs the end-to-end tests against the production build           |

Run `pnpm build` before `pnpm test:e2e`, and `pnpm exec playwright install chromium` once.

## Sign-in

Only one GitHub account can sign in: the one whose numeric id is `ADMIN_GITHUB_ID`. Sign-in uses Auth.js with the panel's own GitHub OAuth app (callback `https://admin.sherrao.tech/api/auth/callback/github`), and sessions are one-week JWT cookies, so the panel keeps no state. `src/proxy.ts` sends signed-out page loads to sign-in, and every page, action and upload checks the owner session itself (`src/lib/require-owner.ts`).

| Variable              | What it is                                                |
| --------------------- | --------------------------------------------------------- |
| `AUTH_SECRET`         | Signs sessions (`npx auth secret` makes one)              |
| `AUTH_GITHUB_ID`      | The panel's GitHub OAuth app client ID                    |
| `AUTH_GITHUB_SECRET`  | The panel's GitHub OAuth app client secret                |
| `ADMIN_GITHUB_ID`     | The numeric GitHub user id allowed in. Unset, nobody is   |
| `PROJECT_SITE_SECRET` | The site's content API secret (see [Projects](#projects)) |
| `ADMIN_PROJECTS`      | Local development and tests only: replaces the registry   |

Locally, also set `AUTH_TRUST_HOST=true`.

Every route sends `X-Frame-Options: DENY`, `Content-Security-Policy: frame-ancestors 'none'`, `X-Content-Type-Options: nosniff` and `Referrer-Policy: strict-origin-when-cross-origin` (the site's `/admin` headers), pages carry `noindex, nofollow`, and `robots.txt` disallows everything.

## Projects

`src/lib/projects.ts` registers each project as `{ id, name, apiBase, secretEnv }`. The panel signs every request to a project's content API with the secret in `secretEnv`, which must be one of that project's `ADMIN_API_SECRETS`. A project whose secret isn't set isn't registered, and secrets are set only in Production, so preview deployments manage nothing.

The contract both sides follow is `packages/admin-contract/src/index.ts`. This repo owns it, and projects install it as `@sherrao/admin-contract` (see [Releases](#releases)); one that hasn't moved to the package yet has a byte-for-byte copy. The panel imports it by the same name, which `tsconfig.json` points at the source. `src/lib/project-api.ts` is the signed client.

## Pages

| Route                              | What it shows                                                        |
| ---------------------------------- | -------------------------------------------------------------------- |
| `/`                                | Every registered project                                             |
| `/p/[project]`                     | The project's sections, flags and reports, from its manifest         |
| `/p/[project]/[section]`           | The section's editor, built from the layout in the manifest          |
| `/p/[project]/[section]/revisions` | The section's history, a page at a time, with restore                |
| `/p/[project]/flags/[flag]`        | Everything marked with a flag the manifest lists, like assumed facts |
| `/p/[project]/reports/[report]`    | A report the manifest lists: its figures and table, a page at a time |

The editor (`src/editor/`) is the site's in-site editor, ported. Saves and restores are Server Actions that check the owner session, then call the project's API; the project validates, versions and publishes.

### Reports

A manifest may list read-only reports (`reports`, optional). The report page reads `GET /reports/:key?limit&offset` each time it's opened and shows the figures and table as the project formatted them, storing nothing. A table cell links only to the project's own origin, in a new tab with no referrer; any other link is shown as text.

### Uploads

The editor's upload button reads each upload kind's rules (types, size, path prefix) from the project's manifest. Uploads go through `/p/[project]/upload`, which checks the owner session and forwards the request, signed and unchanged, to the project: a Vercel Blob client-token request to its `POST /uploads/token` (the browser then uploads straight to the project's own Blob store, so the panel never holds its storage credentials), or, in local fixture mode, the file itself to its `POST /uploads`. A project's refusal comes back as `{ error }`.

## Local development

Against the site, run it on :3000 with fixture content and `ADMIN_API_SECRETS=dev-secret`, then the admin on :3001 with this in `.env.local`:

```sh
ADMIN_PROJECTS=[{"id":"site","name":"sherrao.tech (local)","apiBase":"http://localhost:3000/api/admin/v1","secretEnv":"PROJECT_SITE_SECRET"}]
PROJECT_SITE_SECRET=dev-secret
```

Without the site, `pnpm fixture` serves a made-up project on :3301 that implements the contract in memory (`tests/fixture-project/`, the same one the tests use). Point `ADMIN_PROJECTS` at `http://localhost:3301/api/admin/v1` and start it with `FIXTURE_SECRETS=dev-secret`.

## Releases

Commits follow Conventional Commits (checked by commitlint). On every push to `main`, release-please keeps a release PR up to date; merging it tags a release and merges it into `live`, the branch production deploys from.

### The contract package

`packages/admin-contract/` is published to npm as [`@sherrao/admin-contract`](https://www.npmjs.com/package/@sherrao/admin-contract), with its own version and tags like `admin-contract-v1.0.0`. When commits touch that folder, the release PR lists a new package version next to the panel's. Merging it releases the panel first, then the `publish-contract` job in `.github/workflows/release.yml` checks out the package's tag, builds it, runs the unit tests against that build and publishes it. A release without a new package version skips the job.

The job signs in with npm [trusted publishing](https://docs.npmjs.com/trusted-publishers), so there's no npm token in GitHub.

**One-time setup.** npm only accepts a trusted publisher for a package that exists, so create the package first. Use npm 11.15 or later, and do this before merging the first release PR that lists the package:

1. On npmjs.com, make sure the account or organization `sherrao` is yours, and turn on two-factor sign-in.
2. From an up-to-date `main`, stage the package. For a new package, this publishes an empty placeholder, `0.0.0-stage`, and holds the real contents for review:

    ```sh
    pnpm install && pnpm build:contract
    cd packages/admin-contract
    npm login
    npm stage publish
    ```

3. Add the trusted publisher. It has to allow `npm publish`, because npm allows only staged publishing by default:

    ```sh
    npm trust github @sherrao/admin-contract --file release.yml --repo SherRao/admin --allow-publish
    ```

    The package's settings on npmjs.com offer the same: GitHub Actions, user `SherRao`, repository `admin`, workflow `release.yml`, no environment, with `npm publish` allowed.

4. Merge the release PR within two days, or npm expires the trusted publisher and it has to be added again.
5. Once the release is on npm, remove the staged `0.0.0`: `npm stage list @sherrao/admin-contract`, then `npm stage reject <stage-id>`.

**If publishing fails,** the panel's release still stands, and projects keep the version they have. Fix the cause, then open the failed run of the Release workflow and choose "Re-run failed jobs", which publishes the same version from the same tag. GitHub allows this for 30 days after the run. A version that did reach npm can't be published again: fix it with a new patch release.
