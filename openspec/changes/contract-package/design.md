# Design

## Context

See `proposal.md` for the motivation. The facts that shape the approach:

- `src/lib/admin-contract.ts` imports only `node:crypto`. When this was written, its SHA-256 was `9d72fd17…`, the same in Website and recipes on `main`.
- Both projects import it as `@/lib/admin-contract`, `./admin-contract` or, in e2e tests, by relative path: 13 files in Website and 16 in recipes.
- release-please runs in manifest mode with one component, `.`, tagged `vX.Y.Z`. `release.yml` merges each release into `live`, which Vercel deploys.
- release-please assigns commits to a component by the paths they touch.
- The fixture project runs under Node's type stripping, so it imports the contract by its `.ts` path.

Nothing changes in who can sign in, what the panel sends to a project, or what it trusts from one.

## Goals / Non-Goals

**Goals:**

- A contract change and its editor support still land in one PR here.
- No long-lived registry token in GitHub.
- Moving a project to the package is a small PR that can be reverted by itself.

**Non-Goals:**

- A general setup for publishing packages from this repo. There is one package.
- More than one entry point, or a CommonJS build. Both projects use ES modules.

## Decisions

These follow the recommendations under Open Questions. If the owner picks a different answer, update this section and `tasks.md` with `/opsx:update` before applying. The specs avoid naming the package, registry or version, so they hold either way.

**1. The source moves to `packages/admin-contract/src/index.ts`.** `src/lib/admin-contract.ts` becomes a one-line re-export of it by relative path, so no import in the panel, its tests or the fixture changes, and `pnpm dev` needs no build step. The move is needed for releases: release-please would never see a change to `src/lib/` as a change to a component at `packages/admin-contract`.

_Alternative:_ keep the source in `src/lib/` and build the package from it. Rejected, because contract changes wouldn't bump the package.

**2. The package ships compiled JavaScript and type declarations.** The TypeScript that's already installed builds `dist/`, which isn't committed. The package has `"type": "module"`, one `exports` entry, a `files` list and no dependencies. TypeScript source alone won't do, because Node doesn't strip types from files under `node_modules`.

**3. The package is a second release-please component.** It's added to `packages` in `release-please-config.json` with its own `component`, `initial-version` and `include-component-in-tag: true`, giving tags like `admin-contract-v1.0.0`. The panel keeps its `vX.Y.Z` tags. The `.` component still counts commits under `packages/`, so a contract change releases the panel too. That's intended: the panel has to ship first.

**4. Publishing is a second job in `release.yml`.** It needs the existing `release` job, including its merge into `live`, and runs only when the output `packages/admin-contract--release_created` is true. It can't be a separate workflow triggered by the release, because events made with `GITHUB_TOKEN` don't start workflows. The job checks out the package's tag, builds, runs the package tests and publishes. It authenticates with npm trusted publishing (OIDC), so only this job gets `id-token: write`, and no token is stored. For a public package from a public repo, npm adds provenance by itself.

**5. The tests run against both the source and the build.** The known-answer signature test in `tests/unit/admin-contract.test.ts` stays. A new test builds the package, imports the build, and checks its exports and the same known signature. This repo's SHA-256 pin is removed when the last copy is gone, not in this change, because Website and recipes still compare against it.

**6. The header changes once.** The file's header says how to copy it, so it's rewritten to describe the package. That changes the file's hash. Copies in the projects stay valid because they match the version they were copied from, and nobody needs to copy the new file.

## Risks / Trade-offs

- [A published version can't be taken back once projects use it] → Publish only from a release, after the package tests pass. Fix mistakes with a new patch version.
- [A project uses a new field kind before the panel has it] → The publish job runs after the merge into `live`. That starts the panel's deployment but doesn't prove it succeeded, so the rule in `content-api-contract` still applies: check that the panel has shipped before a layout uses a new kind.
- [Someone takes over the npm account or workflow] → Trusted publishing instead of a token, two-factor sign-in on the account, and lockfiles with integrity hashes, so an installed version can't change unnoticed.
- [pnpm holds back new releases] → pnpm's `minimumReleaseAge` defaults to one day. A bump may have to wait, or a project can list this one package in `minimumReleaseAgeExclude`.
- [`add-project-reports` isn't archived and also adds a requirement to `content-api-contract` that mentions copies and pinned hashes] → Archive it first, then add that requirement to this change's delta with `/opsx:update`.
- [Two ways to get the contract until both projects move] → The specs allow it. Contract changes made in the meantime still need copying to a project that hasn't moved, so move both soon after the first publish.

## Migration Plan

1. The owner answers the open questions and sets up the registry account.
2. Ship this change. The next release publishes the first version, and nothing changes for the projects.
3. Move recipes first, then Website, one PR each. Each keeps `src/lib/admin-contract.ts` as a one-line re-export of the package, so its other imports don't change.
4. Update Template's guide, then remove this repo's hash pin.

Rollback: a project reverts its own PR and is back on its copy. In this repo, reverting the publish job stops further versions. Published versions stay available.

## Open Questions

Every answer below is a **recommendation the owner must confirm** before this change is applied.

1. **What are the package name and scope?**
   Recommendation: `@sherrao/admin-contract`. It matches the file name and the GitHub owner. The package name returned "not found" on npm when this was written, but whether the owner holds, or can register, the `@sherrao` scope hasn't been checked.
2. **Public npm or GitHub Packages?**
   Recommendation: public npm. The repo is public, so the code already is. GitHub Packages needs an access token to install even public packages, which would put a token in each project's CI, Vercel and Dependabot setup.
3. **What is the first published version?**
   Recommendation: `1.0.0`. The contract is in production in two projects, and before 1.0 this repo's release settings bump only the minor version for a breaking change. It matching `CONTRACT_VERSION = 1` is a coincidence, and the package's README should say so. The owner also needs to check how npm handles a new package's first publish. Its trusted publishing docs give a new configuration two days to complete one, but don't say whether the package must exist beforehand.
4. **Does the panel keep a source copy at `src/lib/admin-contract.ts`, or import the package?**
   Recommendation: neither. Keep one source in `packages/admin-contract/`, with `src/lib/admin-contract.ts` as a one-line re-export. Importing the published version would mean publishing a field kind before the panel's editor could support it, which breaks the rule that both land together.
5. **What replaces a project's pin test: a version range check or a lockfile check?**
   Recommendation: the lockfile. Declare an exact version, and let `pnpm install --frozen-lockfile`, which both projects' CI already runs, enforce the version and its integrity hash. A small unit test checks that the declared version is exact, with a failure message naming `SherRao/admin`, and the known-answer signature test stays. A range check alone would let two projects run different code while both pass.
6. **Who merges the version bumps?**
   Recommendation: the owner merges them by hand, with no auto-merge. Both projects already get weekly Dependabot PRs for npm packages, so bumps will arrive without new setup. A major version needs a planned change instead of a merged bump.
7. **What licence does the package carry?**
   Recommendation: MIT for the package only. This repo has no licence file, so the code is public but nobody else has permission to use it. If the owner doesn't want others to use it, `"license": "UNLICENSED"` also works, and the projects aren't affected.
