# Tasks

These tasks follow the decisions the owner confirmed in `design.md`. Sections 6 and 7 need the owner's npm account, a real publish or another repo, so they stay open after the implementation PR.

## 1. Package source

- [x] 1.1 Move the contract to `packages/admin-contract/src/index.ts` with `git mv`, and make `src/lib/admin-contract.ts` a one-line re-export by relative path. Point the hash pin in `tests/unit/admin-contract.test.ts` at the new path. Verify: `pnpm test` passes with the pinned hash unchanged, and no import outside `src/lib/admin-contract.ts` changed.
- [x] 1.2 Add `packages/` to the `format` and `format:check` scripts in `package.json`, and check that `pnpm lint` covers it. Verify: a badly formatted line and an unused variable in the moved file fail `pnpm format:check` and `pnpm lint`.
- [x] 1.3 Update the "Architecture" section of `AGENTS.md` for the new folder and the re-export. Verify: every path it names exists.

## 2. Package build

- [x] 2.1 Add `packages/admin-contract/package.json` (name, version, MIT licence with a `LICENSE` file, `repository`, `"type": "module"`, one `exports` entry with types, `files`, no dependencies) and a `tsconfig.json` that builds `dist/`. Add a `build:contract` script to `package.json`, ignore `dist/` in `.gitignore`, and exclude it from the root `tsconfig.json`. Verify: `pnpm build:contract` succeeds, and `npm pack --dry-run` in the package lists only `dist/`, `package.json`, the README and the licence file.
- [x] 2.2 Add `tests/unit/contract-package.test.ts`, which builds into a temporary folder, imports the build, and checks that its exported names match the source and its signature matches the known answer. Verify: `pnpm test` passes, and removing an export from the built file in a scratch copy makes it fail.
- [x] 2.3 Write `packages/admin-contract/README.md`: what the package is for, how to install it, what each kind of version bump means, and that `CONTRACT_VERSION` is separate. Verify: its example runs in a scratch project with the output of `npm pack` installed.

## 3. Release and publish

- [x] 3.1 Add `packages/admin-contract` to `release-please-config.json` with its component name, `initial-version` and `include-component-in-tag: true`. Set `"package-name": ""` on `.` so a panel-only release still works. Verify: a release-please dry run (`release-pr --dry-run`) proposes `1.0.0` for the package and the usual next version for the panel, and release-please's own code creates the right tags from a merged release PR with both components and from one with only the panel.
- [x] 3.2 Add a `publish-contract` job to `.github/workflows/release.yml` that needs `release`, runs only when the package was released, checks out its tag, builds, tests and publishes. Give `id-token: write` to that job only. Verify: `actionlint` passes, and `npm publish --dry-run` succeeds from a local build.
- [x] 3.3 Describe the package's release, the one-time npm setup and how to retry a failed publish in `README.md`. Verify: the steps match the job in `release.yml`.

## 4. Ownership rules

- [x] 4.1 Rewrite the header of `packages/admin-contract/src/index.ts` to describe the package instead of copying, and update the hash pin. Verify: `pnpm test` passes, and `git diff` shows only comments changed in the file.
- [x] 4.2 Replace the copy-and-pin rule in `AGENTS.md` ("Conventions" and "Shared admin contract"), `openspec/config.yaml` and `.github/pull_request_template.md`, noting that a project that hasn't moved keeps its copy. Correct the Projects section of `README.md`, which still says this repo's file is a copy of the site's. Verify: `grep -rn "byte-for-byte" AGENTS.md README.md openspec/config.yaml .github` finds only text about projects that haven't moved.

## 5. Integration

- [x] 5.1 Run `pnpm lint`, `pnpm format:check`, `pnpm test`, `pnpm build` and `pnpm test:e2e`. Verify: all five pass, and the existing e2e tests, including the unavailable-project ones, are unchanged. No screen changes, so no new Playwright or axe test is needed.

## 6. First publish (owner)

- [x] 6.1 Before merging the implementation PR, merge or close any open release PR. Verify: no release PR is open on `release-please--branches--main--components--admin`, and the last one merged was tagged and released.
- [x] 6.2 Register the `@sherrao` npm scope, turn on two-factor sign-in, create the package, and add a trusted publisher for `release.yml` that allows `npm publish`. Do it just before merging the release PR, because npm expires a trusted publisher that hasn't published within two days. Verify: the package's settings on npmjs.com list `SherRao/admin` and `release.yml`.
- [x] 6.3 Merge the release PR titled `chore: release main` that has `admin-contract: 1.0.0`. Verify: the version is on npm with provenance and installs in an empty project.

## 7. Follow-ups after the first publish

- [x] 7.1 SherRao/recipes PR: depend on the exact version, import the package by name in place of `src/lib/admin-contract.ts`, replace the hash pin with the version check, and update its README. Verify: its CI passes.
- [x] 7.2 SherRao/Website PR: the same, plus its PR template. Verify: its CI passes.
- [x] 7.3 SherRao/Tab PR: the same, with its `AGENTS.md` instead of a README, and its pin in `src/lib/__tests__/admin-contract.test.ts`. Verify: its CI passes.
- [x] 7.4 SherRao/Template PR: `docs/admin-panel.md` says to install the package instead of copying the file. Verify: the guide no longer mentions copying or pinning.
- [x] 7.5 Once every project has moved, remove the hash pin from `tests/unit/admin-contract.test.ts` in this repo. Verify: `pnpm test` passes.

## 8. Direct imports

- [x] 8.1 Point `@sherrao/admin-contract` at the source in `tsconfig.json` and `vitest.config.mts`, import it by that name (the fixture project by relative path), and delete `src/lib/admin-contract.ts`. Update `AGENTS.md` and `README.md`. Verify: `pnpm lint`, `pnpm format:check`, `pnpm test`, `pnpm build` and `pnpm test:e2e` pass.

Archive this change after its implementation has merged.
