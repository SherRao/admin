import { expect, test } from "@playwright/test";
import { seed } from "../fixture-project/content";
import { resetFixtures } from "./projects";
import { signInAs } from "./session";

// Ported from the site's tests/e2e/admin/assumed.spec.ts: "Assumed facts" is now a flag the manifest declares.

/** Every object in the fixture's content marked assumed, by the name it's listed under. */
const assumedInFixtures = () => {
    const names: string[] = [];
    const walk = (v: unknown) => {
        if (!v || typeof v !== "object") return;
        if (Array.isArray(v)) return v.forEach(walk);
        const o = v as Record<string, unknown>;
        if (o.assumed === true) names.push(String(o.name ?? o.title ?? o.org ?? o.school ?? o.label ?? o.value));
        Object.values(o).forEach(walk);
    };
    walk(seed());
    return names;
};

test("the assumed-only view lists every fixture fact marked assumed", async ({ page, context, baseURL, request }) => {
    await resetFixtures(request);
    await signInAs(context, baseURL!);
    await page.goto("/p/fixture/flags/assumed");
    await expect(page.getByRole("heading", { level: 1, name: "Assumed facts" })).toBeVisible();
    const names = assumedInFixtures();
    expect(names).toEqual(["fixture university", "charlie", "yacht night", "fixture corp"]);
    const items = page.locator(".assumed > li");
    await expect(items).toHaveCount(names.length);
    for (const name of names) await expect(items.filter({ hasText: name })).toHaveCount(1);

    // Each links to the field to clear.
    await items.filter({ hasText: "Jobs" }).filter({ hasText: "fixture corp" }).getByRole("link").click();
    await expect(page).toHaveURL(/\/p\/fixture\/jobs#f-jobs-0-assumed$/);
    await expect(page.locator("#f-jobs-0-assumed")).toBeChecked();

    await page.goto("/p/fixture/flags/assumed");
    await items.filter({ hasText: "yacht night" }).getByRole("link").click();
    await expect(page).toHaveURL(/\/p\/fixture\/events#f-events-2-assumed$/);
    await expect(page.locator("#f-events-2-assumed")).toBeChecked();
});
