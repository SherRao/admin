# Design

## Context

See proposal.md for why. The panel learns everything about a project from its manifest (`readManifest` in
`src/lib/project-api.ts`) and reads through `projectApi`, which signs each request and turns anything unusable into a
`ProjectUnavailableError`. Pages load the project once per request with `loadProject` and wrap later reads in
`readFrom`, so a project that stops answering is shown with `Unavailable`. The history page
(`src/app/p/[project]/[section]/revisions/page.tsx`) already pages a list with `limit` / `offset`, `pageNumber` and
`PER_PAGE` from `src/lib/paging.ts`. Flags already have their own static segment (`/p/[project]/flags/[flag]`),
which is the pattern reports follow.

Tab is the first project to use this (its change: `add-admin-reports` in the Tab repo). It will declare no sections,
no flags, no uploads, saving disabled with a reason, and `uploadMode: "off"`, all of which `readManifest` already
accepts.

## Goals / Non-Goals

**Goals:**

- A report shape general enough for any project's counts and lists, with no per-project code in the panel.
- Reuse the existing client, loading, unavailable view, paging and page-title machinery.

**Non-Goals:**

- Formatting in the panel (numbers, money, dates). Projects send display strings; see Decisions.
- Charts, sorting, filtering, or exporting.

## Decisions

### Contract shape

Added to `src/lib/admin-contract.ts`:

```ts
/** A read-only report a project offers: counts, lists, or both. */
export type ReportInfo = { key: string; title: string; description: string };

/** One figure, already formatted by the project, like { label: "Accounts", value: "1,204", hint: "+31 in 7 days" }. */
export type ReportStat = { label: string; value: string; hint?: string };

/** A cell is text, or text linking to an absolute URL. The panel links it only on the project's own origin. */
export type ReportCell = string | { text: string; href: string };

export type ReportColumn = { label: string; align?: "start" | "end" };

/** GET /reports/:key?limit&offset. `hasMore` says whether another page of rows exists. */
export type ReportPage = {
    stats: ReportStat[];
    table: { columns: ReportColumn[]; rows: ReportCell[][]; hasMore: boolean } | null;
};
```

`Manifest` gains `reports?: ReportInfo[]`. The header comment and the `CONTRACT_VERSION` doc say optional additions
keep the version.

- **Strings, not numbers.** Projects already own their formatting (Tab formats money per tab currency with its own
  `formatCents`). Raw numbers would push locale and currency rules into the panel. Alternative considered: typed
  values (`{ kind: "count" | "money" ... }`). Rejected as more contract for no gain at this size.
- **One table per report.** A project that wants two lists declares two reports. Keeps paging unambiguous (one
  `limit` / `offset` per request). Alternative: several named tables with per-table paging, rejected as complexity
  nobody needs yet.
- **Figures repeat on every page.** The project answers `stats` with every page; it's cheap and keeps the shape flat.
  The panel shows figures on every page of the report.
- **Optional, same version.** A bump to v2 would mark every existing project unavailable until it updates. The field
  is additive and older panels ignore unknown manifest fields (`readManifest` checks named fields and passes the rest
  through), so v1 holds.

### Client and validation

- `readManifest` also checks `reports` when present: an array of `{ key, title, description }` with string values,
  keys matching `^[a-z0-9]+(-[a-z0-9]+)*$` and unique. Missing `reports` reads as `[]` so pages never branch on
  `undefined`. A section keyed `reports` makes the manifest `invalid` (static `reports/` would shadow it).
- `projectApi(...).report(key, { limit, offset })` sends a signed `GET /reports/:key?limit&offset`, returns `null` on
  404 (shown as not found, like `section`), and checks the answer down to what the page reads: every stat has string
  `label` and `value`; the table, if present, has string column labels, `hasMore` boolean, and each row has exactly as
  many cells as there are columns, each a string or `{ text: string, href: string }`. Anything else throws
  `ProjectUnavailableError("invalid")`.
- Page size is `PER_PAGE` from `paging.ts` (20) and the page comes from `pageNumber`, same as the history.

### Links

A pure helper in `src/lib/report-links.ts`, `reportHref(href, origin)`, returns the URL only when
`new URL(href).origin === origin` and the protocol is `http:` or `https:`; otherwise `null`, and the cell renders as
text. Links use `target="_blank" rel="noopener noreferrer"` and an `sr-only` "(opens in a new tab)", matching "View
site" in `layout.tsx`. `noreferrer` keeps the panel's URL out of the project's logs.

Alternative considered: allow any https link. Rejected: the panel shouldn't trust a project to point the owner at
another site.

### Pages

- `src/app/p/[project]/reports/[report]/page.tsx`: `ownerOrSignIn`, `loadProject`, look up the report in the manifest
  (unknown → `notFound()`), `readFrom(loaded, () => api.report(...))`, then render figures as a definition list and the
  table as a `<table>` with a caption naming the report and `<th scope="col">` headings. Previous / next page links as
  in the history page.
- `page.tsx` (overview) and `layout.tsx` (sidebar) map `manifest.reports` after flags. The overview's "Edits go live"
  lede only renders when `manifest.sections.length > 0`.
- `title.ts` gains `page.report`, titled the same way as sections and flags.
- Styles in `src/app/admin.css` for the figures row and the table, using existing tokens.

### Fixture

`tests/fixture-project/` gains one report (`activity`) with three figures and a table of 45 rows (so three pages at
20), including a link on the fixture's origin, one off it, and one `javascript:` cell, plus a `broken` report that
answers a malformed page, for the unavailable path. Two small reports cover the remaining spec scenarios: `summary`
(figures, no table) and `empty` (columns, no rows).

A `reportsOnly` option (`FIXTURE_REPORTS_ONLY` for the server) drops the fixture's sections, flags and uploads, like
Tab. The e2e suite runs one such fixture on :3304, kept out of `FIXTURES` (whose loops edit sections), so the
"Project with only reports" scenario and the missing lede are tested, not only checked by eye.

### What the panel sends and trusts

Sends: one new signed `GET /reports/:key?limit=20&offset=N` per view. No new secret, no change to sign-in.
Trusts: report strings as display text (React escapes them), links only on the project's origin.

## Risks / Trade-offs

- [A report's figures are heavier than its rows, so every page recomputes them] → Fine at current sizes; a project
  can cache its own answer if it ever matters.
- [Projects format values, so two projects may format differently] → Acceptable: each project is shown on its own.
- [Static `reports` and `flags` segments shadow sections with those keys] → `reports` is now rejected in the
  manifest. `flags` has the same latent issue and is left alone here (scope); worth a separate `fix`.
- [Report data could be personal (names of records)] → The panel shows it live and stores nothing, as with content;
  what a project exposes is that project's decision and spec.

## Migration Plan

1. Merge and release this change. Projects without reports are unaffected.
2. Copy the new `admin-contract.ts` into site and recipes with updated pinned hashes (`chore(contract)` in each).
3. Tab adds its endpoint (`add-admin-reports`), then `tab` is registered in `src/lib/projects.ts` with
   `PROJECT_TAB_SECRET` set in Production (a small `feat(projects)` change, like recipes in #43).

Rollback: revert this change. A project still listing reports is then read by a panel that ignores them.
