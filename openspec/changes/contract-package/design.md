# Design

## Context

See `proposal.md` for the motivation. The facts that shape the approach:

- The contract imports only `node:crypto`. Website, recipes and Tab carry the same copy on their default branches (SHA-256 `c7f46426…`). It's up to date: only the header differs from this change's file.
- The projects import it through their own `src/lib/admin-contract.ts`: 13 files in Website, 16 in recipes and 6 in Tab.
- release-please runs in manifest mode with one component, `.`, tagged `vX.Y.Z` and at 0.7.1. `release.yml` merges each release into `live`, which Vercel deploys.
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
- More than one entry point, or a CommonJS build. Every project uses ES modules.

## Decisions

The owner confirmed the choices these rest on (see "Confirmed by the owner"). The specs avoid naming the package, registry or version.

**1. The source moves to `packages/admin-contract/src/index.ts`.** The panel and its tests import it as `@sherrao/admin-contract`, which `paths` in `tsconfig.json` and an alias in `vitest.config.mts` point at the source, so `pnpm dev` needs no build step. The fixture project runs on plain Node, which ignores both, so it imports the source by its relative path. The move is needed for releases: release-please would never see a change to `src/lib/` as a change to a component at `packages/admin-contract`.

_Alternative:_ keep `src/lib/admin-contract.ts` as a one-line re-export, so no import changes. That's what first shipped. Replaced on 2026-12-31, because the extra module did nothing but forward.

_Alternative:_ keep the source in `src/lib/` and build the package from it. Rejected, because contract changes wouldn't bump the package.

**2. The package ships compiled JavaScript and type declarations.** The TypeScript that's already installed (7.1) builds `dist/`, which isn't committed. The package has `"type": "module"`, one `exports` entry, a `files` list and no dependencies. TypeScript source alone won't do, because Node doesn't strip types from files under `node_modules`.

**3. The package is a second release-please component.** It's added to `packages` in `release-please-config.json` with its own `component`, `initial-version` and `include-component-in-tag: true`, giving tags like `admin-contract-v1.0.0`. The panel keeps its `vX.Y.Z` tags. The `.` component still counts commits under `packages/`, so a contract change releases the panel too. That's intended: the panel has to ship first.

With two components, release-please puts both in one release PR, titled `chore: release main`. Running its own code (17.13.1) against this setup showed that merging such a PR when only the panel changed creates no release at all: it compares the PR's branch, which names no component, with the panel's component, `admin`, taken from `package.json`. Setting `"package-name": ""` on `.` makes them match, and both kinds of release then work. The panel's tags don't change.

_Alternative:_ `separate-pull-requests: true`. Rejected, because the package's PR could be merged before the panel's, and nothing would then send the contract change to production before publishing it.

**4. Publishing is a second job in `release.yml`.** It needs the existing `release` job, including its merge into `live`, and runs only when the output `packages/admin-contract--release_created` is true. It can't be a separate workflow triggered by the release, because events made with `GITHUB_TOKEN` don't start workflows. The job checks out the package's tag, builds, runs the package tests and publishes. It authenticates with npm trusted publishing (OIDC), so only this job gets `id-token: write`, and no token is stored. For a public package from a public repo, npm adds provenance by itself, and `repository.url` in the package has to match this repo. Trusted publishing needs npm 11.5.1 or later, which comes with the Node version in `.nvmrc`.

npm needs the package to exist before it can have a trusted publisher, so the owner creates it once by hand. Trusted publishers made since September 2026 allow only `npm stage publish` by default, so the owner also has to allow `npm publish`. If the job runs before that's done, it fails after the panel has been released, and re-running it later publishes the same version.

**5. The tests run against both the source and the build.** The known-answer signature test in `tests/unit/admin-contract.test.ts` stays. A new test builds the package, imports the build, and checks its exports and the same known signature. This repo's SHA-256 pin is removed when the last copy is gone, not in this change, because Website, recipes and Tab still compare against it.

**6. The header changes once.** The file's header says how to copy it, so it's rewritten to describe the package. That changes the file's hash. Copies in the projects stay valid because they match the version they were copied from, and nobody needs to copy the file for the header alone.

## Risks / Trade-offs

- [A published version can't be taken back once projects use it] → Publish only from a release, after the package tests pass. Fix mistakes with a new patch version.
- [A project uses a new field kind before the panel has it] → The publish job runs after the merge into `live`. That starts the panel's deployment but doesn't prove it succeeded, so the rule in `content-api-contract` still applies: check that the panel has shipped before a layout uses a new kind.
- [Someone takes over the npm account or workflow] → Trusted publishing instead of a token, two-factor sign-in on the account, and lockfiles with integrity hashes, so an installed version can't change unnoticed.
- [pnpm holds back new releases] → pnpm's `minimumReleaseAge` defaults to one day. A bump may have to wait, or a project can list this one package in `minimumReleaseAgeExclude`.
- [A release PR opened before this change is merged after it] → With the new settings, release-please ignores the old PR's branch name and releases nothing. Merge or close any open release PR before merging this change, and close one that's still open afterwards.
- [Two ways to get the contract until every project moves] → The specs allow it. Contract changes made in the meantime still need copying to a project that hasn't moved, so move them all soon after the first publish.

## Migration Plan

1. Ship this change. Merging it publishes nothing.
2. The owner sets up the npm package and its trusted publisher, then merges the next release PR, which publishes the first version. Nothing changes for the projects.
3. Move recipes first, then Website and Tab, one PR each. Each imports the package by name and deletes its `src/lib/admin-contract.ts`.
4. Update Template's guide, then remove this repo's hash pin.

Rollback: a project reverts its own PR and is back on its copy. In this repo, reverting the publish job stops further versions. Published versions stay available.

## Confirmed by the owner

The owner approved every recommendation in this change's proposal PR (#47). These are settled:

1. **Name and scope:** `@sherrao/admin-contract`. It matches the file name and the GitHub owner.
2. **Registry:** public npm. The repo is public, so the code already is. GitHub Packages needs an access token to install even public packages, which would put a token in each project's CI, Vercel and Dependabot setup.
3. **First version:** `1.0.0`. The contract is in production in three projects, and before 1.0 this repo's release settings bump only the minor version for a breaking change. It matching `CONTRACT_VERSION = 1` is a coincidence, and the package's README says so.
4. **Source:** one source in `packages/admin-contract/`, imported by the package's name with no module in between (revised 2026-12-31 from a one-line re-export in `src/lib/`). If the panel imported the published version, a field kind would have to be published before the editor could support it, which breaks the rule that both land together.
5. **What replaces a project's pin test:** an exact version, which `pnpm install --frozen-lockfile` enforces together with its integrity hash. All three projects' CI already runs it. A small unit test checks that the declared version is exact, with a failure message naming `SherRao/admin`, and the known-answer signature test stays.
6. **Version bumps:** the owner merges them by hand, with no auto-merge. All three projects already get weekly Dependabot PRs for npm packages. A major version needs a planned change instead of a merged bump.
7. **Licence:** MIT for the package only, held by "SherRao". The rest of this repo has no licence file.

## Open Questions

These can't be answered without the owner's npm account:

- Does the owner hold the `@sherrao` scope, or can they register it? The package name returned "not found" on npm on 2026-12-25, which says nothing about the scope. If the scope is taken, the name has to change before the first publish.
- Can a trusted publisher be added to the placeholder that `npm stage publish` creates for a new package? npm's docs say the package must exist and that staging publishes a public placeholder, `0.0.0-stage`, but don't show the two together. If it can't, the owner publishes a throwaway `0.0.0` by hand first.
