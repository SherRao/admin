# Tasks

These tasks assume the recommendations in `design.md`. Don't start until the owner has confirmed them (see Workflow follow-up).

## 1. Package source

- [ ] 1.1 Move the contract to `packages/admin-contract/src/index.ts` with `git mv`, and make `src/lib/admin-contract.ts` a one-line re-export by relative path. Point the hash pin in `tests/unit/admin-contract.test.ts` at the new path. Verify: `pnpm test` passes with the pinned hash unchanged, and no import outside `src/lib/admin-contract.ts` changed.
- [ ] 1.2 Add `packages/` to the `format` and `format:check` scripts in `package.json`, and check that `pnpm lint` covers it. Verify: a badly formatted line and an unused variable in the moved file fail `pnpm format:check` and `pnpm lint`.
- [ ] 1.3 Update the "Architecture" section of `AGENTS.md` for the new folder and the re-export. Verify: every path it names exists.

## 2. Package build

- [ ] 2.1 Add `packages/admin-contract/package.json` (name, version, licence, `repository`, `"type": "module"`, one `exports` entry with types, `files`, no dependencies) and a `tsconfig.json` that builds `dist/`. Add a `build:contract` script to `package.json`, ignore `dist/` in `.gitignore`, and exclude it from the root `tsconfig.json`. Verify: `pnpm build:contract` succeeds, and `npm pack --dry-run` in the package lists only `dist/`, `package.json`, the README and the licence file, if there is one.
- [ ] 2.2 Add `tests/unit/contract-package.test.ts`, which builds into a temporary folder, imports the build, and checks that its exported names match the source and its signature matches the known answer. Verify: `pnpm test` passes, and removing an export from the built file in a scratch copy makes it fail.
- [ ] 2.3 Write `packages/admin-contract/README.md`: what the package is for, how to install it, what each kind of version bump means, and that `CONTRACT_VERSION` is separate. Verify: its example runs in a scratch project with the output of `npm pack` installed.

## 3. Release and publish

- [ ] 3.1 Add `packages/admin-contract` to `release-please-config.json` with its component name, `initial-version` and `include-component-in-tag: true`. Verify: a release-please dry run (`release-pr --dry-run`) proposes the confirmed first version for the package and the usual next version for the panel.
- [ ] 3.2 Add a `publish-contract` job to `.github/workflows/release.yml` that needs `release`, runs only when the package was released, checks out its tag, builds, tests and publishes. Give `id-token: write` to that job only. Verify: `actionlint` passes, and `npm publish --dry-run` succeeds from a local build.
- [ ] 3.3 Describe the package's release and how to retry a failed publish in `README.md`. Verify: the steps match the job in `release.yml`.

## 4. Ownership rules

- [ ] 4.1 Rewrite the header of `packages/admin-contract/src/index.ts` to describe the package instead of copying, and update the hash pin. Verify: `pnpm test` passes, and `git diff` shows only comments changed in the file.
- [ ] 4.2 Replace the copy-and-pin rule in `AGENTS.md` ("Conventions" and "Shared admin contract"), `openspec/config.yaml` and `.github/pull_request_template.md`, noting that a project that hasn't moved keeps its copy. Correct the Projects section of `README.md`, which still says this repo's file is a copy of the site's. Verify: `grep -rn "byte-for-byte" AGENTS.md README.md openspec/config.yaml .github` finds only text about projects that haven't moved.

## 5. Integration

- [ ] 5.1 Run `pnpm lint`, `pnpm format:check`, `pnpm test`, `pnpm build` and `pnpm test:e2e`. Verify: all five pass, and the existing e2e tests, including the unavailable-project ones, are unchanged. No screen changes, so no new Playwright or axe test is needed.

## Workflow follow-up

Before applying:

- The owner confirms or changes each answer under Open Questions in `design.md`: name and scope, registry, first version, where the source lives, what replaces the pin, who merges bumps, and the licence. Record the answers there, and run `/opsx:update` if any differs from the recommendation.
- The owner registers the npm scope, turns on two-factor sign-in, and sets up trusted publishing for `release.yml`. Do the last step close to the first release, because npm expires a configuration that isn't used within two days.
- Archive `add-project-reports`, then add its `content-api-contract` requirement, which mentions copies, to this change's delta.

After the first version is published:

- Check that the version is on the registry with provenance and installs in an empty project.
- SherRao/recipes PR: depend on the exact version, make `src/lib/admin-contract.ts` a re-export of the package, replace the hash pin with the version check, and update its README.
- SherRao/Website PR: the same, plus its PR template.
- SherRao/Template PR: `docs/admin-panel.md` says to install the package instead of copying the file.
- Once both projects have moved, remove the hash pin from `tests/unit/admin-contract.test.ts` in this repo.
- Archive this change after its implementation has merged.
