# Tasks

## 1. Contract

- [x] 1.1 Add `ReportInfo`, `ReportStat`, `ReportCell`, `ReportColumn`, `ReportPage` and the optional
      `Manifest.reports` to `src/lib/admin-contract.ts`, and note in its doc comment that optional additions keep
      `CONTRACT_VERSION`. Verify: `pnpm build` type-checks.
- [x] 1.2 Update the pinned SHA-256 in `tests/unit/admin-contract.test.ts` and add a type assertion that a manifest
      without `reports` still satisfies `Manifest`. Verify: `pnpm test tests/unit/admin-contract.test.ts` passes.

## 2. Client

- [x] 2.1 In `src/lib/project-api.ts`, check `reports` in `readManifest` (shape, key pattern, unique keys, missing →
      `[]`) and reject a section keyed `reports`. Verify: new cases in `tests/unit/project-api.test.ts` for a valid
      list, a missing list, a bad key, a duplicate key and a `reports` section, using `createFixtureProject`.
- [x] 2.2 Add `report(key, { limit, offset })` to `projectApi`: signed GET, `null` on 404, full shape check (stats,
      columns, `hasMore`, row length equals column count, cell shapes) or `ProjectUnavailableError("invalid")`.
      Verify: unit tests for a good page, 404, each malformed shape, and an unreachable project.
- [x] 2.3 Add `src/lib/report-links.ts` with `reportHref(href, origin)`. Verify: `tests/unit/report-links.test.ts`
      covers same origin, another origin, `javascript:`, a relative path and an unparseable string.

## 3. Fixture project

- [x] 3.1 Give `tests/fixture-project/` an `activity` report (three figures, 45 rows with one on-origin link, one
      off-origin link and one `javascript:` cell), a `summary` report (figures, no table), an `empty` report
      (columns, no rows) and a `broken` report with a malformed answer, served at `GET /reports/:key` with
      signature checks like its other routes, and a `reportsOnly` option (`FIXTURE_REPORTS_ONLY`) with no
      sections, flags or uploads. Verify: `pnpm fixture` answers each, and an unsigned request gets 401.

## 4. Pages

- [x] 4.1 Add `src/app/p/[project]/reports/[report]/page.tsx` (owner check, `loadProject`, unknown key →
      `notFound()`, `readFrom` + `report`, figures, table with caption and column headers, empty-table message,
      previous / next links via `pageNumber` and `PER_PAGE`). Verify: `pnpm dev` against the fixture shows the
      report and pages through it.
- [x] 4.2 List reports on the overview (`src/app/p/[project]/page.tsx`) and in the sidebar (`layout.tsx`), and show
      the "Edits go live" lede only when the project has sections. Verify: in `pnpm dev`, the fixture lists its
      reports; a fixture with no sections shows no lede.
- [x] 4.3 Add `report` to `pageTitle` in `src/app/p/[project]/title.ts`. Verify: new cases in
      `tests/unit/page-title.test.ts` for a known and an unknown report.
- [x] 4.4 Style the figures row and the report table in `src/app/admin.css` with existing tokens. Verify: checked by
      eye at desktop and narrow widths in `pnpm dev`.
- [x] 4.5 Add `tests/e2e/reports.spec.ts`: listing, figures, paging forward and back, the on-origin link opens in a
      new tab with `rel="noopener noreferrer"`, off-origin and `javascript:` cells aren't links, unknown report is
      not found, broken report shows unavailable, signed-out visit goes to sign-in, a report with no table and
      one with no rows, and a reports-only fixture on :3304 that lists its reports with no lede. Add the report
      page to `tests/e2e/a11y.spec.ts`. Verify: `pnpm build && pnpm test:e2e` passes.

## 5. Docs

- [x] 5.1 Update `AGENTS.md`: the new route, `report-links.ts`, `report` in `project-api.ts`, and a note in
      "Shared admin contract" that reports, like field kinds, ship in the panel before a project declares one. Update
      the README's description of the contract if it lists the endpoints. Verify: the files read correctly.

## 6. Integration

- [x] 6.1 Run `pnpm lint && pnpm format:check && pnpm test && pnpm build && pnpm test:e2e`. Verify: all five pass.

## Workflow follow-up

- After release: copy `src/lib/admin-contract.ts` into the site and recipes repos and update their pinned hashes
  (`chore(contract)`, no other change).
- After Tab ships `add-admin-reports`: register `tab` in `src/lib/projects.ts` (`apiBase`
  `https://<tab host>/api/admin/v1`, `secretEnv` `PROJECT_TAB_SECRET`) and set the secret in Vercel Production.
- Archive this change after it merges.
