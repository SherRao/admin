# Proposal

## Why

Every change to the content API contract is copied by hand into each project. Adding reports took four PRs across three repos: the change (#45) and its release (#46) here, then a copy-and-pin PR in SherRao/Website (#221) and another in SherRao/recipes (#47). SherRao/Tab has since added a third copy. The copies had drifted before `contract-source-of-truth` added the hash pin, and the pin only shows that a copy matches the hash beside it, not that it's current.

Every consumer needs the same bytes, which a versioned package provides: one publish here, and a version bump in each project.

## What Changes

- The contract is published as an npm package from this repo. It's `@sherrao/admin-contract` on public npm, with one entry point that exports everything in the contract (types, constants, signing and verification). It has no dependencies and uses only `node:crypto`.
- release-please versions the package as a second component of this repo. The release workflow publishes it after the panel's release has been merged into `live`.
- Projects depend on a version of the package instead of keeping a copy, and import it by name, as the panel does. In each project, a version check replaces the SHA-256 drift test.
- The ownership rules in `AGENTS.md`, `README.md`, `openspec/config.yaml` and the PR template change from "copy the file and update the pin" to "release a version and bump it".

The wire format and `CONTRACT_VERSION` don't change. `CONTRACT_VERSION` stays the version of the wire format, separate from the package's version.

The owner confirmed the package name, registry, first version and four other choices. They're recorded in `design.md`.

### Non-goals

- Any change to the contract's types, signing, routes or `CONTRACT_VERSION`. No contract change is needed in the site or any other project first.
- Editing SherRao/Website, SherRao/recipes, SherRao/Tab or SherRao/Template. Their PRs are follow-ups, listed in `tasks.md`.
- Sharing more code between projects, such as the API routes or the content store.

## Capabilities

### New Capabilities

- `contract-package`: what the published contract package contains, when a version is published, and what its version number means.

### Modified Capabilities

- `content-api-contract`: the copy-and-pin requirements change. This repo still owns the contract, but projects take it from a published version, and their check covers that version. A project that hasn't moved yet keeps its copy and its pin.

## Impact

- **This repo:** the contract source and its package files, `src/lib/admin-contract.ts` (removed), the panel's imports, `tsconfig.json`, `vitest.config.mts`, `tests/`, `release-please-config.json`, `.github/workflows/release.yml`, the lint and format scripts, and the rules listed above. The panel behaves the same.
- **SherRao/Website, SherRao/recipes and SherRao/Tab (follow-ups):** each adds the dependency, drops its copy and replaces its hash pin. Until then, their copies keep working.
- **SherRao/Template (follow-up):** `docs/admin-panel.md` describes copying and pinning, and changes to installing the package.
- **New outside dependency:** a package registry account that the owner controls.
- **Access and trust:** no change to who can sign in, what the panel sends to a project, or what it accepts from one.
