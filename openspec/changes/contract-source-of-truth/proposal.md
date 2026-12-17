# Proposal

## Why

The content API contract (`src/lib/admin-contract.ts`) is copied by hand into four places: this repo, SherRao/Website, Website-day-job and SherRao/recipes. The copies have already drifted. This repo's copy lacks the `multiselect` and `point` field kinds and the save `warnings`, which Website and Recipes both use, so a Recipes editor can declare fields this panel can't render. The rule that says "change it in the site first" is written in three places (the file header, `openspec/config.yaml`, and the contract's own comments) and is enforced by nothing but a reviewer's memory.

This change makes this repo the single source of truth for the contract, gives every consumer a failing check when its copy drifts, and brings the panel's editor up to every field kind the contract declares, so the panel can render what Recipes already ships.

## What Changes

- This repo's `src/lib/admin-contract.ts` becomes the source of truth. Its body is brought up to the one already shared by Website `main`, Website-day-job and Recipes: the `multiselect` and `point` field kinds and save `warnings`. `CONTRACT_VERSION` and the wire format don't change.
- Every copy carries one identical header naming this repo as its owner and saying it must not be edited elsewhere. The header replaces the "copied from the site" wording.
- `tests/unit/admin-contract.test.ts` pins the file's SHA-256. If a consumer's copy changes, its test fails with a message that names this repo as the source. The pinned hash is updated only here, when the contract changes.
- The editor renders the `multiselect` and `point` field kinds, and the editor's result type carries `warnings`, which the editor shows next to the fields they name. The field switch handles every kind the contract declares: a kind it doesn't handle is a type error, not a silent empty render.
- `openspec/config.yaml` context and `AGENTS.md` replace the "copy from the site first" rule with the ownership rule. The ordering rule is added: the panel ships support for a field kind before any project's layout uses it.
- `.github/pull_request_template.md` gets a checkbox for contract changes.
- **Not in this change:** packaging the contract as an npm package (a later change); any code change in Website, Recipes, Website-day-job or Template. Those are follow-up PRs, listed as tasks here but not done here. No change to `CONTRACT_VERSION` or the wire format.

## Capabilities

### New Capabilities

- `content-api-contract`: How the content API contract is owned, copied and kept in step across the owner's repos: one source of truth, a drift check that every consumer runs, and the rule that a field kind reaches the panel before any project's layout uses it.

### Modified Capabilities

- `content-admin`: The editor renders every field kind the contract declares, including `multiselect` and `point`, and shows save warnings. Requirements change for editable fields and for save validation.

## Impact

- **Code (this repo):** `src/lib/admin-contract.ts`, `src/editor/FieldView.tsx` and the editor's save-result handling, `tests/unit/admin-contract.test.ts`, new editor unit tests, `AGENTS.md`, `openspec/config.yaml`, `.github/pull_request_template.md`.
- **Other repos (follow-up PRs, not in this change):** Website, Website-day-job and Recipes get the identical file and the drift check. Template's `docs/admin-panel.md` is updated to name this repo as the source. Admin-wt-previews is not updated.
- **APIs and wire format:** none. Projects keep talking contract v1.
- **Deployment order:** the panel must ship before any project's layout relies on the new kinds. Recipes already does, so Recipes stays unregistered until this lands.
