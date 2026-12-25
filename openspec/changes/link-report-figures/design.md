# Design

## Context

See proposal.md for why. Figures are drawn as a `<dl>` of cards in `src/app/p/[project]/reports/[report]/page.tsx`, and
`isReportStat` in `src/lib/project-api.ts` checks each one. `projectHref(project, "reports", key)` already builds a
report's address.

## Goals / Non-Goals

**Goals:** one optional field, with a link the panel builds itself.

**Non-Goals:** a general link type for figures.

## Decisions

- **A report key, not a URL.** Table cells carry URLs because they leave the panel, and `reportHref` has to check them.
  A figure stays inside the panel, so the project sends only a key and the panel builds the address. A project can't
  send the owner anywhere else, and never needs to know the panel's routes.
- **An unknown key isn't an error.** The figure is still correct without its link, so the panel shows it plain instead
  of marking the whole report invalid. A `report` that isn't a string is malformed, like any other wrong type.
- **The value is the link, and the whole card is clickable.** The `<a>` sits inside `<dd class="value">`, keeping the
  `<dl>` valid, and a pseudo-element stretches it over the card. Its accessible name is the value followed by the
  opened report's title for screen readers, since "1,204" alone says nothing.
- **It opens in the same tab**, with `Link`, like the sidebar.

What the panel trusts: a string from the project, used only to look up a report in that project's own manifest.

## Risks / Trade-offs

- [An older panel gets the field] → `isReportStat` checks only the fields it knows, so the figure shows without a link.
- [A clickable card isn't obvious] → The value takes the panel's link color, and the card has hover and focus styles.

## Migration Plan

1. Release this. 2. Update the site, recipes, and Tab copies and their hashes. 3. Tab names `accounts` and `tabs` on its
   Overview figures. Rollback: revert here; figures show without links.
