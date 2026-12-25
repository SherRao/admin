import { expect, test } from "@playwright/test";
import { origin, REPORTS_ONLY, resetFixtures } from "./projects";
import { signInAs } from "./session";

test.beforeEach(async ({ context, baseURL, request }) => {
    await resetFixtures(request);
    await signInAs(context, baseURL!);
});

const REPORTS = ["Activity", "Summary", "Empty", "Broken"];

test("a project's reports are listed on its overview and in its sidebar, beside its sections", async ({ page }) => {
    await page.goto("/p/fixture");
    const nav = page.getByRole("navigation", { name: "Project" });
    const main = page.getByRole("main");
    for (const name of REPORTS) {
        await expect(nav.getByRole("link", { name, exact: true })).toBeVisible();
        await expect(main.getByRole("heading", { level: 2, name })).toBeVisible();
    }
    await expect(main.getByRole("heading", { level: 2, name: "Profile" })).toBeVisible();
    await expect(main).toContainText("Edits go live");
    await main.getByRole("heading", { level: 2, name: "Activity" }).getByRole("link").click();
    await expect(page).toHaveURL(/\/p\/fixture\/reports\/activity$/);
    await expect(page.getByRole("heading", { level: 1, name: "Activity" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Activity", exact: true })).toHaveAttribute("aria-current", "page");
    await expect(page).toHaveTitle("Activity · Fixture site · admin");
});

test("a project with only reports lists them and says nothing about editing", async ({ page }) => {
    await page.goto(`/p/${REPORTS_ONLY.id}`);
    const main = page.getByRole("main");
    await expect(main.getByRole("heading", { level: 1, name: REPORTS_ONLY.name })).toBeVisible();
    for (const name of REPORTS) await expect(main.getByRole("heading", { level: 2, name })).toBeVisible();
    await expect(main.getByRole("heading", { level: 2 })).toHaveCount(REPORTS.length);
    await expect(main).not.toContainText(/edit|history/i);
    const nav = page.getByRole("navigation", { name: "Project" });
    await expect(nav.getByRole("link")).toHaveCount(1 + REPORTS.length + 1); // name, reports, View site
});

test("a report shows its figures and pages through its table", async ({ page }) => {
    await page.goto("/p/fixture/reports/activity");
    const figures = page.locator("dl.figures > div");
    await expect(figures).toHaveCount(3);
    await expect(figures.nth(0)).toHaveText("Entries45+3 in 7 days");
    await expect(figures.nth(1)).toHaveText("Odd23");
    await expect(figures.nth(2)).toHaveText("Even22");

    const table = page.getByRole("table", { name: "Activity" });
    await expect(table.getByRole("columnheader")).toHaveText(["Entry", "Kind", "Count"]);
    const rows = table.locator("tbody tr");
    await expect(rows).toHaveCount(20);
    await expect(rows.first()).toContainText("Entry 1");
    await expect(rows.last().getByRole("cell")).toHaveText(["Entry 20", "Even", "60"]);

    const pager = page.getByRole("navigation", { name: "Activity pages" });
    await expect(pager.getByRole("link", { name: "Previous page" })).toHaveCount(0);
    await pager.getByRole("link", { name: "Next page" }).click();
    await expect(page).toHaveURL(/\/reports\/activity\?page=2$/);
    await expect(rows.first()).toContainText("Entry 21");
    await expect(figures).toHaveCount(3); // Figures are on every page.
    await pager.getByRole("link", { name: "Next page" }).click();
    await expect(page).toHaveURL(/\?page=3$/);
    await expect(rows).toHaveCount(5);
    await expect(rows.last()).toContainText("Entry 45");
    await expect(pager.getByRole("link", { name: "Next page" })).toHaveCount(0);
    await pager.getByRole("link", { name: "Previous page" }).click();
    await expect(page).toHaveURL(/\?page=2$/);
    await expect(rows.first()).toContainText("Entry 21");

    // A page number that isn't one shows the first page.
    await page.goto("/p/fixture/reports/activity?page=abc");
    await expect(rows.first()).toContainText("Entry 1");
});

test("only links on the project's own origin are links, and they open in a new tab", async ({ page }) => {
    await page.goto("/p/fixture/reports/activity");
    const rows = page.getByRole("table", { name: "Activity" }).locator("tbody tr");
    const link = rows.nth(0).getByRole("link");
    await expect(link).toHaveAccessibleName("Entry 1 (opens in a new tab)");
    await expect(link).toHaveAttribute("href", `${origin("fixture")}/entries/1`);
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
    // Off the project's origin, and a script: shown as text.
    for (const n of [1, 2]) {
        await expect(rows.nth(n).getByRole("link")).toHaveCount(0);
        await expect(rows.nth(n).getByRole("cell").first()).toHaveText(`Entry ${n + 1}`);
    }
    await expect(page.locator("main a[href^='javascript:'], main a[href*='elsewhere']")).toHaveCount(0);
});

test("a report with only figures shows no table, and one with no rows says so", async ({ page }) => {
    await page.goto("/p/fixture/reports/summary");
    await expect(page.locator("dl.figures > div")).toHaveCount(3);
    await expect(page.getByRole("table")).toHaveCount(0);
    await expect(page.getByRole("navigation", { name: "Summary pages" })).toHaveCount(0);

    await page.goto("/p/fixture/reports/empty");
    await expect(page.getByRole("main")).toContainText("This report has no rows yet.");
    await expect(page.getByRole("table")).toHaveCount(0);
});

test("a figure opens the report it names, from anywhere on its card or the keyboard", async ({ page }) => {
    await page.goto("/p/fixture/reports/summary");
    const figures = page.locator("dl.figures > div");
    const link = figures.nth(0).getByRole("link");
    await expect(link).toHaveAccessibleName("45 (open Activity)");
    // The label isn't inside the link, but the whole card is its target.
    await figures.nth(0).click({ position: { x: 8, y: 8 } });
    await expect(page).toHaveURL(/\/p\/fixture\/reports\/activity$/);
    await expect(page.getByRole("heading", { level: 1, name: "Activity" })).toBeVisible();
    await expect(figures.getByRole("link")).toHaveCount(0); // This report's figures name none.

    await page.goBack();
    await link.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/reports\/activity$/);
});

test("a figure naming an undeclared report, or the one shown, isn't a link", async ({ page }) => {
    await page.goto("/p/fixture/reports/summary");
    const figures = page.locator("dl.figures > div");
    await expect(figures.nth(1)).toHaveText("Odd23");
    await expect(figures.nth(2)).toHaveText("Even22");
    await expect(figures.getByRole("link")).toHaveCount(1);
});

test("a report the manifest doesn't declare is not found", async ({ page }) => {
    await page.goto("/p/fixture/reports/nope");
    await expect(page.getByRole("heading", { level: 1, name: "Not found" })).toBeVisible();
    await expect(page).toHaveTitle(/^Not found/);
});

test("a report the project answers with something else shows the project as unavailable", async ({ page }) => {
    await page.goto("/p/fixture/reports/broken");
    await expect(page.getByRole("heading", { level: 1, name: "Fixture site" })).toBeVisible();
    await expect(page.getByRole("main")).toContainText(
        "Unavailable Fixture site sent an answer this panel can't read (malformed report).",
    );
    await expect(page.getByRole("table")).toHaveCount(0);
    // The rest of the panel keeps working.
    await page.goto("/p/fixture/reports/activity");
    await expect(page.getByRole("table", { name: "Activity" })).toBeVisible();
});

test("signed out, a report sends you to sign in", async ({ request }) => {
    // `request` carries no session: the sign-in above is only on the page's browser context.
    const path = "/p/fixture/reports/activity";
    const res = await request.get(path, { maxRedirects: 0 });
    expect(res.status()).toBeGreaterThanOrEqual(300);
    expect(res.status()).toBeLessThan(400);
    const location = new URL(res.headers().location!, "http://localhost");
    expect(location.pathname).toBe("/api/auth/signin");
    expect(location.searchParams.get("callbackUrl")).toBe(path);
});
