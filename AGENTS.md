# admin — agent guide

The private content admin panel for the owner's projects, served from
`admin.sherrao.tech`. It holds no project data and no project storage
credentials. Every read, save, restore and upload goes through each project's
signed content API (`/api/admin/v1`, contract v1), and the project decides
what's valid. Only one GitHub account (`ADMIN_GITHUB_ID`) can sign in.

## Commands

The package manager is **pnpm** (`pnpm-lock.yaml`; CI installs with
`pnpm install --frozen-lockfile`). Don't create a `package-lock.json`. Node's
version is in `.nvmrc`, which CI reads.

- `pnpm dev`: the panel on http://localhost:3001. Point it at a project with
  `ADMIN_PROJECTS` in `.env.local` (see the README's Local development).
- `pnpm fixture`: a made-up project on :3301 that implements the contract in
  memory (`tests/fixture-project/`). Start it with `FIXTURE_SECRETS=dev-secret`.
- `pnpm build` / `pnpm start`: production build and serve. `build` is also
  the CI type check.
- `pnpm build:contract`: builds the npm package in `packages/admin-contract/`.
- `pnpm lint`: Oxlint, warnings fail.
- `pnpm format:check`: Oxfmt check. Fix with `pnpm format`.
- `pnpm test`: Vitest unit tests (`tests/unit/`).
- `pnpm test:e2e`: Playwright with axe, against the production build. Run
  `pnpm build` first, and `pnpm exec playwright install chromium` once. It
  starts the panel on :3211 and the fixture projects on :3301–:3304 itself.

Husky runs lint-staged on commit, commitlint on the commit message, and
`pnpm lint && pnpm format:check && pnpm test` on push.

## Architecture

- `src/app/`: App Router pages. `/` lists projects. `p/[project]` shows the
  project's sections and flags, and its `layout.tsx` is the shell, with
  `NavLink.tsx` marking the current page in its sidebar.
  `p/[project]/[section]` is the editor, `[section]/revisions` the history
  with restore, `flags/[flag]` the fields marked with a flag,
  `reports/[report]` a read-only report with paging. `title.ts` holds
  page titles and `Unavailable.tsx` the unavailable-project view.
  `p/[project]/upload/route.ts` relays uploads. `actions.ts` holds the Server
  Actions (save, restore, sign out). `_owner.ts` sends a signed-out page load
  to sign-in.
- `src/proxy.ts`: redirects signed-out page loads to sign-in. It's a
  convenience, not the access check.
- `src/auth.ts`: Auth.js with GitHub, one-week JWT sessions.
- `packages/admin-contract/`: the npm package `@sherrao/admin-contract`, and
  the contract's only source: `src/index.ts` holds its types, signing and
  constants. This repo **owns** it (see "Shared admin contract").
- `src/lib/`:
    - `owner.ts`: `assertOwner` and `NotOwnerError`. `require-owner.ts`:
      `requireOwner()`, which every page, action and route calls itself.
    - `projects.ts`: the project registry (`{ id, name, apiBase, secretEnv }`),
      replaced by `ADMIN_PROJECTS` locally and in tests.
    - `project-api.ts`: the signed client for a project's content API. It checks
      every answer's shape (`readManifest`, which reads a missing `reports` as
      `[]` and refuses a section keyed `reports`, and `report`, which checks a
      report page down to each cell), and throws `ProjectUnavailableError`
      with a reason (`unreachable`, `unauthorized`, `unsupported`, `invalid`)
      when a project can't be used.
    - `load-project.ts`: `loadProject` (a project, its client and manifest,
      cached per request), `readFrom` (a later read that may find the project
      unavailable), `sectionLayout` and `projectHref`.
    - `paging.ts`: page-number parsing for the history and reports.
    - `report-links.ts`: `reportHref`, which keeps a report's link only when
      it's http(s) on the project's own origin.
- `packages/admin-contract/`: the contract's source, published as
  `@sherrao/admin-contract`. Import it by that name, which `tsconfig.json` and
  `vitest.config.mts` point at the source, so there's no build step. The fixture
  project runs on plain Node, which ignores both, so it imports the source by
  its relative path.
- `src/editor/`: the section editor, ported from the site.
  `SectionEditor.tsx` is the form, `FieldView.tsx` draws a field by its
  `kind`, `inputs.tsx` / `lists.tsx` / `UploadButton.tsx` are the controls,
  `form-state.ts` holds the value and its paths, and `upload-rules.ts` checks
  a file against the manifest's rules.
- `src/app/admin.css`: all styles. There are no CSS modules or utility
  frameworks.
- `tests/unit/`: Vitest. `tests/e2e/`: Playwright, including axe checks in
  `a11y.spec.ts`. `tests/fixture-project/`: the in-memory project both suites
  run against, with reports, and a reports-only mode (`FIXTURE_REPORTS_ONLY`)
  that the e2e suite serves on :3304.
- `openspec/specs/content-admin/spec.md`: the specified behavior.

## Conventions

- **The owner check is on every entry point.** Every page, Server Action and
  route handler calls `requireOwner()` (or `ownerOrSignIn` on pages) itself.
  Never rely on `src/proxy.ts` alone, and never read a project for anyone else.
- **The panel holds no project data.** Reads and writes go through
  `projectApi`, signed with the project's secret. Don't cache project content,
  store it, or add storage credentials for a project.
- **The contract is owned here.** Change
  `packages/admin-contract/src/index.ts` in this repo and nowhere else (see
  "Shared admin contract"). The pinned hash in
  `tests/unit/admin-contract.test.ts` must match it.
- **Catch only the errors you mean.** Catch a specific class
  (`NotOwnerError`, `ProjectUnavailableError`) and rethrow everything else.
  Never `catch {}` and return a default: that turns a broken registry or a bug
  into a page that looks fine. A project that's down is shown as unavailable
  (`loadProject` / `readFrom`), not as an error page.
- **Don't trust what comes in.** A project's answers are checked in
  `project-api.ts` down to what the editor reads, so a malformed manifest
  becomes `invalid` instead of a crash. Query params are parsed into the exact
  shape the panel writes (`pageNumber`, the restore id). Request bodies are
  read with a limit, never whole and unbounded.
- **Server components by default.** Use `"use client"` only where state is
  needed (the editor) or the browser's URL (`NavLink`).
- **Style.** `export const` arrow functions. Default exports only where Next
  requires them (`page`, `layout`, `not-found`, `robots`). React component
  files are PascalCase (`FieldView.tsx`); other modules are kebab-case
  (`load-project.ts`). Doc comments on exports say what a thing is for and
  why, in plain sentences.
- **Accessibility.** The panel aims for WCAG 2.1 AA. Controls have labels and
  roles, everything works from the keyboard, and new UI flows get axe coverage
  in `tests/e2e/`.

## Adding code

Before writing anything new, look for what already exists: a helper in
`src/lib/`, a control in `src/editor/`, or a rule in `admin.css`.

- **Placement.** Routes in `src/app/` load the project and compose. Talking to
  a project goes in `project-api.ts`. Shared logic with no React goes in
  `src/lib/`. Editor UI goes in `src/editor/`.
- **Reports render what the project sent.** Figures and cells are display
  strings, shown as text; the panel doesn't format or store them. A link is
  rendered only through `reportHref`, never straight from the answer. A figure
  can name another of the project's reports by key (`report`); the panel builds
  that link itself, and shows no link for a key the manifest doesn't declare.
- **A new field kind** goes into `packages/admin-contract/src/index.ts`, with
  its editor support (`FieldView.tsx`, `form-state.ts` if it holds a new shape
  of value, and `isLayoutField` in `project-api.ts`, so a malformed one is
  `invalid`).
  The panel ships before any project's layout uses it.
- **Dependencies.** Prefer what's already installed. A new runtime dependency
  needs a reason in the PR's Implementation Notes.
- **Scope.** Do what the task asks. Don't reformat, rename or refactor
  unrelated code in the same change; open a separate `refactor:` change.
- **Keep this file current.** If you add a route, a `src/lib/` module, a
  folder or a convention, update the relevant section here in the same PR.

## Testing

- New logic in `src/lib/`, and any change to a page title, the upload relay,
  an action or the project client, gets unit tests in `tests/unit/`. Tests
  that talk to a project should use `createFixtureProject` from
  `tests/fixture-project/project.ts` rather than hand-built mocks of
  `projectApi`.
- A user-visible flow (editing, uploads, history, unavailable projects, auth)
  gets a Playwright test in `tests/e2e/`. UI changes get axe coverage in
  `a11y.spec.ts`.
- A bug fix gets a test that fails without the fix. Check that it does.
- `vi.mock` is hoisted; import the module under test afterwards with
  `await import(...)`, as the existing tests do. A `beforeEach` that returns a
  function makes Vitest call it as teardown, so wrap a `mockReset()` in braces.
- To check a change in the running app, run `pnpm fixture` and `pnpm dev` as
  the README describes. Signing in locally needs a real GitHub OAuth app.
  Without one, the e2e tests sign in with a session cookie
  (`tests/e2e/session.ts`).

## Definition of done

Run these before every commit. They match the CI jobs, so a change that
passes here won't fail CI:

```sh
pnpm lint && pnpm format:check && pnpm test && pnpm build && pnpm test:e2e
```

A change is done when:

- all five pass. If one couldn't be run, say so in the PR's Testing Notes;
  don't claim it passed;
- new behavior has tests, and a fix has a test that fails without it;
- the OpenSpec change (if there is one) has its tasks checked off and its
  specs still describe what shipped;
- this file is updated if the change added a route, module, folder or
  convention.

## Commits and branches

- Branch from `origin/main` (fetch first). Never commit or push to `main` or
  `live` directly. `live` is production and only moves when a release PR is
  merged.
- Commits follow [Conventional Commits](https://www.conventionalcommits.org),
  enforced by commitlint (`commitlint.config.mjs`) on **every commit** in a PR,
  not just the PR title:
    - format `type(scope): summary`, header at most 100 characters, body lines
      at most 100 characters, imperative mood, lowercase summary;
    - types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`,
      `build`, `ci`, `chore`;
    - the scope is the area touched, matching history: `editor`, `uploads`,
      `revisions`, `projects`, `project-api`, `contract`, `auth`, `title`,
      `security`, `agents`, `deps`, `openspec`, ….
- The type drives the release: release-please bumps the patch for `fix` and
  the minor for `feat`. Until 1.0, breaking changes bump the minor too. Only
  use `feat`/`fix` for user-facing changes; tooling, docs and refactors use
  the other types so they don't cut a release.
- Each commit should build and pass tests on its own. Keep unrelated changes
  in separate commits and separate PRs: one fix per branch.
- Don't hand-edit `CHANGELOG.md`, `.release-please-manifest.json`, or the
  `version` in `package.json`; release-please owns them.

## Preview deployments

Vercel deploys only `live` automatically (`vercel.json`). To preview a pull
request, the repository owner comments `/preview` on it
(`.github/workflows/preview.yml`).

## OpenSpec

Specs for shipped behavior live in `openspec/specs/<capability>/spec.md`.
In-flight work lives in `openspec/changes/<name>/` (proposal, design, spec
deltas, tasks). Use the `/opsx:*` commands or the `openspec-*` skills in
`.claude/`. They're generated by OpenSpec, so don't hand-edit them.

Before applying an in-flight change, read its `tasks.md` and check it against
the current code. If the plan no longer matches the code, revise it with
`/opsx:update` before writing code.

**Use OpenSpec** (`/opsx:propose`) when a change:

- adds a feature or changes user-visible behavior;
- touches who can sign in, what the panel sends to a project, the contract,
  or a route;
- spans several areas, or you'd want to agree on the approach before coding.

**Skip it** for bug fixes that restore specified behavior, copy tweaks,
styling, dependency bumps, CI/tooling, docs, and refactors with no behavior
change. If a "fix" turns out to change specified behavior, update the spec in
the same PR.

Lifecycle:

1. `/opsx:explore` if requirements are fuzzy. `/opsx:propose` to create the
   change, and get it reviewed before implementing.
2. `/opsx:apply` to implement. Check off each task in `tasks.md` as it lands,
   in the same commit as the code. If the plan changes mid-way, revise it with
   `/opsx:update` instead of drifting from it.
3. After the implementation PR merges, `/opsx:archive` it (this syncs its
   delta specs into `openspec/specs/`). A change whose code has shipped should
   not stay in `openspec/changes/`. If a task can't be done by an agent (e.g.
   manual QA), say so in the PR and leave archiving to a human.
4. Reference the change in the PR's Implementation Notes.

## Pull requests

**Every PR body MUST be the filled-in `.github/pull_request_template.md`. No
exceptions, and no other format.** `gh pr create --body` and `--fill` skip the
template, so always:

1. Copy `.github/pull_request_template.md` to a temporary file.
2. Fill in every required section: Purpose, Expected Results, Additional
   Considerations / Accessibility, Testing Notes, Console Noise, Security
   Impact, Privacy Impact. Add Implementation Notes, Changes to Dependencies
   and Additional Resources when they apply; otherwise write "None."
3. Keep every section and its checkboxes. Tick the ones that apply rather than
   deleting the rest. Remove the `<!-- … -->` guidance comments.
4. Run `gh pr create --body-file <that file>`. To fix an existing PR, use
   `gh pr edit <n> --body-file <that file>`.

Before creating the PR, check the filled file has every required heading.
PR titles use the same Conventional Commit format as commits. Testing Notes
list exactly what was run and passed, plus any manual checks for the reviewer.
Never claim a check you didn't run.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Shared admin contract

`packages/admin-contract/src/index.ts` is owned by this repo (SherRao/admin) and published to npm as `@sherrao/admin-contract`. The projects that use it (SherRao/Website, SherRao/recipes and SherRao/Tab) install an exact version. To change the contract:

1. Change it here, update its pinned hash in `tests/unit/admin-contract.test.ts`, and use `feat` for an optional addition, `fix` for a fix and `!` for a breaking change. The commit type sets the package's next version. `CONTRACT_VERSION` changes only when the wire format breaks.
2. The owner merges the release PR, which releases the panel and then publishes the package (see the README's Releases).
3. Each project moves to the new version in its own PR.

A project that hasn't moved to the package yet still has a byte-for-byte copy at `src/lib/admin-contract.ts` with a pinned hash, in `tests/unit/admin-contract.test.ts` or, in Tab, `src/lib/__tests__/admin-contract.test.ts`. Never edit a copy: after a change here, copy the whole file over and update that repo's pin. SherRao/Template's `docs/admin-panel.md` still describes copying, until its follow-up PR.

A field kind must ship to the panel before any project's layout uses it, and so must reports (and any other optional manifest addition) before any project's manifest declares one.
