import { expect, test } from "@playwright/test";
import { FIXTURES, resetFixtures, stored } from "./projects";
import { openEditor, signInAs } from "./session";

test.beforeEach(async ({ context, baseURL, request }) => {
    await resetFixtures(request);
    await signInAs(context, baseURL!);
});

const SECTIONS = ["Profile", "Side projects", "Events", "Panels", "Jobs"];

test("the home page lists every registered project", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "Projects" })).toBeVisible();
    const main = page.getByRole("main");
    for (const { name } of Object.values(FIXTURES)) {
        await expect(main.getByRole("heading", { level: 2, name })).toBeVisible();
    }
    await main.getByRole("link", { name: "Second site" }).click();
    await expect(page).toHaveURL(/\/p\/second$/);
});

test("a project's shell lists every section from its manifest, with sign-out", async ({ page }) => {
    await page.goto("/p/fixture");
    await expect(page.getByRole("heading", { level: 1, name: "Fixture site" })).toBeVisible();
    const nav = page.getByRole("navigation", { name: "Project" });
    for (const name of [...SECTIONS, "Assumed facts"]) {
        await expect(nav.getByRole("link", { name, exact: true })).toBeVisible();
    }
    const main = page.getByRole("main");
    for (const name of [...SECTIONS, "Assumed facts"]) {
        await expect(main.getByRole("heading", { level: 2, name })).toBeVisible();
    }
    await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
    await expect(page).toHaveTitle("Fixture site · admin");
});

test("each project's sections are edited and saved in that project only", async ({ page, request }) => {
    await openEditor(page, "/p/second/profile");
    await expect(page).toHaveTitle("Profile · Second site · admin");
    await page.locator("#f-name").fill("only in the second site");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
    expect(await stored(request, "profile", "second")).toMatchObject({ name: "only in the second site" });
    expect(await stored(request, "profile", "fixture")).toMatchObject({ name: "ada lovelace" });
});

// The page streams, so the status is sent before the project is read: not-found shows in the page, not the status.
test("an unknown project or section is not found", async ({ page }) => {
    for (const path of ["/p/nope", "/p/fixture/nope", "/p/fixture/nope/revisions", "/p/fixture/flags/nope"]) {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1, name: "Not found" }), path).toBeVisible();
    }
});

test("the project navigation marks where you are", async ({ page }) => {
    await page.goto("/p/fixture");
    const nav = page.getByRole("navigation", { name: "Project" });
    const current = nav.locator("[aria-current]");
    await expect(current).toHaveText("Fixture site");

    await nav.getByRole("link", { name: "Panels", exact: true }).click();
    await expect(current).toHaveText("Panels");
    await expect(current).toHaveAttribute("aria-current", "page");

    // A page under a section still marks the section, without claiming to be it.
    await page.goto("/p/fixture/panels/revisions");
    await expect(current).toHaveText("Panels");
    await expect(current).toHaveAttribute("aria-current", "true");
});
