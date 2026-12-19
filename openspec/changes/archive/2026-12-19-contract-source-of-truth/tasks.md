# Tasks

## 1. Contract module and drift check

- [x] 1.1 Replace the body of `src/lib/admin-contract.ts` with Website `main`'s body and give it the shared header. Verify: stripping the first lines of this file and of `Website/src/lib/admin-contract.ts` leaves identical text (`diff` shows no body differences).
- [x] 1.2 Pin the file's SHA-256 in `tests/unit/admin-contract.test.ts`, with a failure message that names `SherRao/admin` as the source. Verify: `pnpm test` passes, and a one-byte edit in a scratch copy makes the test fail with that message.
- [x] 1.3 Document the ownership rule: a "Shared admin contract" section in `AGENTS.md`, the context in `openspec/config.yaml` (replacing "change it in the site first"), and a checkbox in `.github/pull_request_template.md`. Verify: `pnpm format:check` passes, and `grep -rn "in the site first" AGENTS.md openspec/config.yaml` finds nothing.

## 2. Field kinds in the editor

- [x] 2.1 Add `multiselect` and `point` cases to `FieldView`, and make the `default` branch assign the field to `never` and render a notice with the field's label. Verify: `pnpm exec tsc --noEmit` passes, and deleting one case in a scratch copy fails type checking.
- [x] 2.2 Add `multiselect` and `point` cases to `cleanField` in `src/editor/form-state.ts`: multiselect saves its chosen values in option order with no duplicates (`[]` when none); point is left out when unset and an invalid stored point is kept unchanged. Verify: new cases in `tests/unit/editor-form-state.test.ts` pass with `pnpm test`.
- [x] 2.3 Add pure helpers for the point control: converting a click to percentages rounded to one decimal, clamping to 0–100, and resolving the `image` dot path through enclosing objects. Verify: unit tests in a new `tests/unit/editor-point.test.ts` pass with `pnpm test`, including a dot path that resolves in an outer object.
- [x] 2.4 Build the `multiselect` checkbox group, the `point` control (click on the image, with numeric x and y inputs and a clear button) and the "not among the options" checkbox. Verify: `pnpm lint` and `pnpm format:check` pass, and the component is reachable from the fixture project's editor.
- [x] 2.5 Add one multiselect and one point field to the fixture project (`tests/fixture-project/content.ts`) and an e2e test that edits both with the keyboard only, saves, reloads and checks the stored values. Verify: `pnpm build && pnpm test:e2e tests/e2e/editing.spec.ts` passes, including the axe check on that page.

## 3. Save warnings

- [x] 3.1 Extend `SectionSaveResult` to carry `warnings?: FieldError[]` and have `change()` in `src/lib/project-api.ts` accept warnings only when they're an array of `{ path, message }`, dropping any other value. Verify: a unit test in `tests/unit/project-api.test.ts` shows a save with valid warnings keeps them and one with malformed warnings still saves without them.
- [x] 3.2 Keep a `warnings` map by path in `SectionEditor`, replace it on each successful save, leave it alone on a failed save, and show each warning beside its field with `aria-describedby`. Verify: the pure mapping from warnings to path keys is unit tested, and an e2e test on the fixture (which returns a warning on one field) shows the warning text beside that field after a save.
- [x] 3.3 Have the fixture project return a warning for one field, so the e2e in 3.2 has something to show. Verify: `tests/fixture-project` returns `warnings` on a save that matches the rule, and returns none otherwise.

## 4. Integration

- [x] 4.1 Run the full check suite on this change: `pnpm lint`, `pnpm format:check`, `pnpm test`, `pnpm build`, and `pnpm test:e2e`. Verify: every command exits 0.
- [x] 4.2 Confirm the contract's known-answer signature test still passes unchanged, so the wire format is untouched. Verify: `git diff main -- tests/unit/admin-contract.test.ts` shows only the hash pin added in 1.2.

## Workflow follow-up

- Open follow-up PRs in SherRao/Website, SherRao/Website-day-job, SherRao/recipes and SherRao/Template. Each replaces its copy of `admin-contract.ts` with this repo's file byte for byte, adds the same hash pin, and updates its own rules. Template's `docs/admin-panel.md` names this repo as the source.
- Register Recipes in `REGISTERED` (`src/lib/projects.ts`) only after this change has shipped and Recipes' copy matches.
- Delete the local branch `ci/on-demand-previews` if it's no longer needed; its worktree was removed.
- Archive this change after review.
