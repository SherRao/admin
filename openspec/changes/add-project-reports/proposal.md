# Proposal

## Why

The owner wants to see how a project is being used (for Tab: how many accounts and tabs there are, and a list of every
tab to open) without signing in to each project or adding an admin role to it. The panel already reaches every project
through a signed API and is locked to the owner, so it is the right place to show this. Today the contract only
describes content to edit, so the panel has nothing to show for a project that has numbers to report instead.

## What Changes

- The contract gains optional, read-only **reports**. A manifest may list reports (`key`, `title`, `description`),
  and `GET /reports/:key?limit&offset` answers one page of a report: a row of figures and an optional table whose
  cells are text or links. Values arrive already formatted by the project; the panel shows them as they are.
- The field is optional, so `CONTRACT_VERSION` stays 1 and a project that lists no reports is unaffected. The
  manifest and report answers are checked like everything else in `project-api.ts`: a malformed report is shown as
  unavailable, not as a crash.
- The panel lists a project's reports beside its sections and flags (overview and sidebar), and draws each at
  `/p/<project>/reports/<key>`, with figures, the table, and previous / next page links like the history page.
- A table link opens only if it points at the project's own origin (from its manifest), in a new tab with no
  referrer. Any other link is shown as plain text.
- A project with no sections, like Tab, gets an overview without the "edits go live" lede, since there is nothing to
  edit.
- A manifest whose section is keyed `reports` is malformed, since that section's page could never be reached.
- The fixture project gains a report, so the unit and e2e suites cover it.

## Non-goals

- No charts, time series, filters, sorting, or search. A report is figures plus one paged table.
- No actions from a report (no buttons, no writes). Reports are read-only.
- No caching or storing of report data in the panel; every view reads the project live.
- No Tab-specific code in the panel. Tab's endpoint is a separate change in the Tab repo (`add-admin-reports`).
- No change to who can sign in or to request signing.

## Capabilities

### New Capabilities

- `project-reports`: listing a project's reports and showing one, with its figures, table, links and paging, and how
  a report that can't be read is shown.

### Modified Capabilities

- `content-api-contract`: adds the requirement that the panel supports reports before any project declares one,
  mirroring the existing rule for field kinds.

## Impact

- **Contract first.** This changes `src/lib/admin-contract.ts`, so it ships here before any project uses it. Once
  merged, the site and recipes copies are replaced with the new file and their pinned hashes updated (no other code
  change there: the new field is optional). Tab takes its first copy in `add-admin-reports`.
- **Code:** `src/lib/admin-contract.ts`, `src/lib/project-api.ts` (`readManifest`, a `report` read),
  `src/lib/load-project.ts`, `src/app/p/[project]/page.tsx`, `layout.tsx`, `title.ts`, a new
  `src/app/p/[project]/reports/[report]/page.tsx`, `src/app/admin.css`, `tests/fixture-project/`, unit and e2e tests,
  `AGENTS.md`.
- **What the panel sends:** one new signed `GET` per report view, with `limit` and `offset`. Nothing else changes.
- **What the panel trusts:** report text is rendered as text (React escapes it). Links are trusted only on the
  project's own origin.
