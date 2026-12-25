# Tasks

## 1. Contract and client

- [ ] 1.1 Add the optional `report` to `ReportStat` in `src/lib/admin-contract.ts` and update the pinned hash in
      `tests/unit/admin-contract.test.ts`. Verify: that test passes.
- [ ] 1.2 Check it in `isReportStat` in `src/lib/project-api.ts`. Verify: `tests/unit/project-api.test.ts` covers a
      figure with a key, without one, and with a number instead of text.

## 2. Fixture and page

- [ ] 2.1 In `tests/fixture-project/project.ts`, give one report's figures a declared key, an undeclared key, and its
      own key. Verify: the unit tests that read the fixture pass.
- [ ] 2.2 Link figures in `src/app/p/[project]/reports/[report]/page.tsx` and style them in `src/app/admin.css`.
      Verify: `tests/e2e/reports.spec.ts` covers opening by click and by keyboard and the two unlinked cases, and
      `tests/e2e/a11y.spec.ts` covers a page with a linked figure.
- [ ] 2.3 Describe the field in `AGENTS.md`. Verify: it matches the code.

## 3. Integration

- [ ] 3.1 Run `pnpm lint`, `pnpm format:check`, `pnpm test`, `pnpm build` and `pnpm test:e2e`. Verify: all pass.

## Workflow follow-up

- After release: update the contract copies and hashes in SherRao/Website, SherRao/recipes and SherRao/Tab, and check
  SherRao/Template's `docs/admin-panel.md`.
- In SherRao/Tab: name `accounts` and `tabs` on the Overview's figures.
