import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { resetFixtures } from "./projects";
import { signInAs } from "./session";

const SECTIONS = ["profile", "products", "events", "panels", "jobs"];
const PAGES = [
    "/",
    "/p/fixture",
    ...SECTIONS.map((s) => `/p/fixture/${s}`),
    ...SECTIONS.map((s) => `/p/fixture/${s}/revisions`),
    "/p/fixture/flags/assumed",
    "/p/fixture/reports/activity",
    "/p/fixture/reports/activity?page=3",
    "/p/fixture/reports/summary",
    "/p/fixture/reports/empty",
    "/p/fixture/reports/broken",
    "/p/reports",
    "/p/newer",
    "/p/down/profile",
];

const axe = (page: Page) =>
    new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"]);

test.beforeEach(async ({ context, baseURL, request }) => {
    await resetFixtures(request);
    await signInAs(context, baseURL!);
});

for (const path of PAGES) {
    test(`${path} has no axe violations`, async ({ page }) => {
        await page.goto(path);
        await expect(page.getByRole("main")).not.toContainText("Loading…");
        const { violations } = await axe(page).analyze();
        expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    });
}

test("an editor showing errors has no axe violations", async ({ page }) => {
    await page.goto("/p/fixture/events");
    await expect(page.locator("form.editor[data-hydrated]")).toBeVisible();
    await page.locator("#f-events-0-name").fill("");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Nothing was saved" })).toBeFocused();
    const { violations } = await axe(page).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
});

test("list items can be reordered from the keyboard, keeping focus on the moved item", async ({ page }) => {
    await page.goto("/p/fixture/panels");
    await expect(page.locator("form.editor[data-hydrated]")).toBeVisible();
    const down = page.getByRole("button", { name: "Move down: first co" });
    await down.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "Move down: first co" })).toBeFocused();
    await expect(page.getByRole("group", { name: /^2\. first co/ })).toBeVisible();
    await expect(page.locator("[aria-live='polite']")).toHaveText("Moved first co to position 2 of 3.");
});

test("the keyboard focus ring on an upload circles its button, not the message under it", async ({ page }) => {
    await page.goto("/p/fixture/profile");
    await expect(page.locator("form.editor[data-hydrated]")).toBeVisible();
    const resume = page.getByRole("group", { name: "Resume" });
    // Tab from the URL field into the visually hidden file input: keyboard focus, so :focus-visible matches.
    await resume.getByLabel("Resume PDF", { exact: true }).focus();
    await page.keyboard.press("Tab");
    await expect(resume.locator('input[type="file"]')).toBeFocused();

    const outline = (locator: Locator) =>
        locator.evaluate((el) => {
            const style = getComputedStyle(el);
            return { style: style.outlineStyle, width: style.outlineWidth };
        });
    await expect.poll(() => outline(resume.locator("label.button"))).toEqual({ style: "solid", width: "3px" });
    expect((await outline(resume.locator(".upload > p"))).style).toBe("none");
});
