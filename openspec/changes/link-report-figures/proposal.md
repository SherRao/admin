# Proposal

## Why

A report's figure often counts something another report lists: Tab's Overview says how many accounts there are, and its
Accounts report lists them. Today the owner has to find that list in the sidebar. Clicking the figure should open it.

## What Changes

- A figure may name another of the project's reports: `ReportStat` gains an optional `report`, that report's key.
- The panel makes such a figure a link to that report's page, in the same tab. A key the manifest doesn't declare, or
  the report already open, shows the figure without a link.
- The field is optional, so `CONTRACT_VERSION` stays 1.

## Non-goals

- No links from a figure to a section, a flag, the project's site, or any URL.
- No filtering of the report that opens (for example, only new accounts).
- Nothing project-specific in the panel. Tab naming its reports is a follow-up in the Tab repo.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `project-reports`: a figure can open another of the project's reports.

## Impact

- **Contract first.** `src/lib/admin-contract.ts` changes here, and no project needs to change first. After release, the
  copies in the site, recipes, and Tab are replaced and their pinned hashes updated, and SherRao/Template's docs are
  checked. Only Tab uses the new field.
- **Code:** `src/lib/project-api.ts` (`isReportStat`), `src/app/p/[project]/reports/[report]/page.tsx`,
  `src/app/admin.css`, `tests/fixture-project/project.ts`, unit and e2e tests, `AGENTS.md`.
- **What the panel sends and who can sign in:** unchanged.
