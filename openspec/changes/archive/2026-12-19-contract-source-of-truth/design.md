# Design

## Context

The contract module is `src/lib/admin-contract.ts`. It's a pure module that imports only `node:crypto`, so the same file can be copied into any project unchanged. Its current body is already shared by Website `main`, Website-day-job and Recipes: they differ from one another only in the header comment. This repo's copy is older: it has no `multiselect` or `point` field kinds and no save `warnings`.

Nothing outside this repo is changed by this change. The follow-up PRs in the other repos are listed in `tasks.md` and are not part of it.

Three things in the editor need to change:

- `FieldView` (`src/editor/FieldView.tsx`) switches on the field kind. It has no cases for `multiselect` or `point`, and its `default` is missing, so an unknown kind renders nothing.
- `cleanField` (`src/editor/form-state.ts`) decides what gets saved. Its `default` passes new kinds through unnormalised.
- `SectionEditor` (`src/editor/SectionEditor.tsx`) shows save errors by path and ignores `warnings`. `project-api.ts` passes a save response through without checking `warnings`.

## Goals / Non-Goals

**Goals:**

- One file, one owner, one identical header in every copy.
- A copy that drifts from the owner's file fails that repo's unit tests.
- The editor handles every kind the contract declares, and a missing case is a build failure.

**Non-Goals:**

- Packaging. The file stays a plain file in this repo.
- Changing `CONTRACT_VERSION`, the signing scheme or any route.
- Making the other repos' copies byte-identical in the same PR as this change. Each of those is a separate PR, after this one ships.

## Decisions

**1. The body is Website `main`'s, verbatim.** Website, Website-day-job and Recipes already agree on it, so it's the only candidate that doesn't need a new decision. The header is the one part that changes. Every copy gets the same header, so a whole-file hash covers it too.

_Alternatives:_ keep the file's old header and pin only the body. Rejected: a header that differs between copies would be the exact thing the hash is supposed to catch.

**2. Drift is detected by a SHA-256 pin in each repo's `tests/unit/admin-contract.test.ts`.** The test reads the file and compares its hash with a constant. The failure message names `SherRao/admin` as the place to make the change.

_Alternatives:_ fetch the owner's file from GitHub in CI (adds a network dependency and needs a pinned commit to be meaningful); a sibling-checkout script (only works on one machine). The pin is offline, needs no tooling, and fails inside tests that already run. The known-answer signature test stays as it is.

**3. Field kinds are rendered by explicit cases, and the switch is exhaustive.** `FieldView` gets `multiselect` and `point` cases. The `default` branch assigns the field to `never`, so a kind that's missing from the switch is a type error. At runtime, the `default` branch shows the field's label with a note that the panel can't edit it. That branch is reachable only when a project's manifest declares a kind this build doesn't know.

**4. `multiselect` is a checkbox group, and its value is normalised on save.** Checkboxes follow the options' order. `cleanField` produces the chosen values in option order, without duplicates, and `[]` when none is chosen. A stored value that isn't one of the options is shown as an extra checked box, so the owner can untick it and the site's refusal can be fixed.

**5. `point` is a click on the image, with a numeric fallback.** The image URL is found by the `image` dot path, in the same way the contract describes. A click stores `{ x, y }` as percentages rounded to one decimal. Two number inputs (x and y, 0–100) give the same control to keyboard users. A clear button removes the point. `cleanField` leaves out an unset point and passes an invalid stored point through unchanged. Site-relative image paths are resolved with `toSafePreviewSrc` from `src/editor/preview.ts`, as the preview does.

**6. Warnings are a separate map, and they don't block a save.** `SectionSaveResult` gets the contract's `warnings?: FieldError[]`. `project-api.ts`'s `change()` accepts `warnings` only if it's an array of `{ path, message }` and drops anything else. A site that sends none, such as Website today, is unaffected. `SectionEditor` keeps a `warnings` map by path, separate from `errors`, and shows each one beside its field. Each warning is linked with `aria-describedby`. A successful save replaces the map; a failed save leaves it alone.

## Risks / Trade-offs

- **Every contract change now touches every consumer's pin.** → Accepted. It's the cost of drift detection without packaging, and it's the reason a later package change would remove the pin.
- **A consumer whose copy changed without this repo's change fails CI.** → That's the intent. The message names the source, and the fix is to copy the file.
- **Recipes' manifest already declares `point` and `multiselect`, and Recipes isn't registered.** → Ordering: this change ships before Recipes is registered. Website's manifest doesn't use the new kinds (checked), so production is unaffected.
- **The `point` control can be hard to use on small images and with a keyboard.** → The numeric inputs are the keyboard path. Axe checks run on the editor page.
- **Unknown warning shapes could break the editor.** → Validated in `change()`. Malformed warnings are dropped, and a save still succeeds.

## Migration Plan

1. Ship this change to Admin. Nothing else changes, so there's nothing to roll back in other repos.
2. Run the follow-up PRs in Website, Website-day-job, Recipes and Template. Each one replaces its copy with the owner's file and adds the pin.
3. Register Recipes in `REGISTERED` once its copy is synced and the panel has shipped.

Rollback: revert this change. Consumers' pins would then fail, so revert them first if any have merged.
