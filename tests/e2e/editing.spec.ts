import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { resetFixtures, stored, storeUnchecked } from "./projects";
import { openEditor, signInAs } from "./session";

// Ported from the site's tests/e2e/admin/editing.spec.ts. The site checked its home page after each save; here the
// project is a fixture, so each test checks what the project stored, read back through its content API.

test.beforeEach(async ({ context, baseURL, request }) => {
    await resetFixtures(request);
    await signInAs(context, baseURL!);
});

const save = async (page: Page) => {
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
};

type Product = { id: string; name: string; featured: boolean };

test("adding a side project and reordering them is saved in the new order", async ({ page, request }) => {
    const name = `e2e project ${Date.now()}`;
    await openEditor(page, "/p/fixture/products");
    await page.getByRole("button", { name: "Add side project" }).click();
    const item = page.getByRole("group", { name: /^6\. / });
    await item.getByLabel("Name").fill(name);
    await expect(item.getByLabel("Name")).toBeFocused();
    await item.getByLabel("Description").fill("made by the end-to-end tests.");
    await item.getByLabel("Years").fill("2026");
    await item.getByLabel("Tag").fill("e2e tag");
    // Move it up past echo and delta, then move bravo above alpha.
    await page.getByRole("button", { name: `Move up: ${name}` }).click();
    await page.getByRole("button", { name: `Move up: ${name}` }).click();
    await page.getByRole("button", { name: "Move up: bravo" }).click();
    await save(page);

    const products = await stored<Product[]>(request, "products");
    expect(products.map((p) => p.name)).toEqual(["bravo", "alpha", "charlie", name, "delta", "echo"]);
    // The id was made from the name, and blank optional fields weren't saved.
    expect(products[3]).toMatchObject({ id: name.replace(/ /g, "-"), tag: "e2e tag", featured: false });
    await openEditor(page, "/p/fixture/products");
    await expect(page.getByRole("group", { name: new RegExp(`\\d+\\. ${name}`) }).getByLabel("Id")).toHaveValue(
        name.replace(/ /g, "-"),
    );
});

test("updating the headline is saved to the project", async ({ page, request }) => {
    const lead = `a headline from the panel ${Date.now()},`;
    await openEditor(page, "/p/fixture/profile");
    await page.getByRole("group", { name: "Headline" }).getByLabel("Lead").fill(lead);
    await save(page);
    expect((await stored(request, "profile")).headline).toMatchObject({ lead });
});

test("saving from a tab opened before another tab's save is refused instead of overwriting it", async ({
    page,
    context,
    request,
}) => {
    const stamp = Date.now();
    const other = await context.newPage();
    await openEditor(page, "/p/fixture/profile");
    await openEditor(other, "/p/fixture/profile");
    await other.getByRole("group", { name: "Headline" }).getByLabel("Lead").fill(`newer ${stamp},`);
    await save(other);

    await page.getByRole("group", { name: "Headline" }).getByLabel("Lead").fill(`stale ${stamp},`);
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("alert", { name: /saved somewhere else/ })).toBeVisible();
    expect((await stored(request, "profile")).headline).toMatchObject({ lead: `newer ${stamp},` });

    // The tab that saved can keep saving: each save is based on its last one.
    await other.getByRole("group", { name: "Headline" }).getByLabel("Lead").fill(`newest ${stamp},`);
    await save(other);
    await other.close();
});

test("a field error stays with its item when the list is reordered or an item is removed", async ({ page }) => {
    await openEditor(page, "/p/fixture/products");
    const item = (n: number) => page.getByRole("group", { name: new RegExp(`^${n}\\. `) });
    await item(2).getByLabel("Name").fill("");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("alert", { name: /Nothing was saved/ })).toBeVisible();
    await expect(item(2).getByLabel("Name")).toHaveAttribute("aria-invalid", "true");

    await item(2)
        .getByRole("button", { name: /^Move up/ })
        .click();
    await expect(item(1).getByLabel("Name")).toHaveAttribute("aria-invalid", "true");
    await expect(item(2).getByLabel("Name")).not.toHaveAttribute("aria-invalid", "true");

    await item(1)
        .getByRole("button", { name: /^Remove/ })
        .click();
    await expect(page.locator("[aria-invalid='true']")).toHaveCount(0);
});

test("typing while a save is in progress keeps the new text and leaves it unsaved", async ({ page, request }) => {
    const stamp = Date.now();
    await openEditor(page, "/p/fixture/profile");
    const lead = page.getByRole("group", { name: "Headline" }).getByLabel("Lead");
    await lead.fill(`saved ${stamp},`);
    // Hold the save's server action so there's time to type while it's in progress.
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route("**/p/fixture/profile", async (route) => {
        if (route.request().method() !== "POST") return route.fallback();
        await held;
        await route.fallback();
    });
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("button", { name: "Saving…" })).toBeVisible();
    await lead.fill(`typed while saving ${stamp},`);
    release();
    await expect(page.getByRole("status").filter({ hasText: "made changes while saving" })).toBeVisible();
    await expect(lead).toHaveValue(`typed while saving ${stamp},`);
    await page.unroute("**/p/fixture/profile");
    expect((await stored(request, "profile")).headline).toMatchObject({ lead: `saved ${stamp},` });
});

test("an event with no name is rejected, the field is flagged and the project is unchanged", async ({
    page,
    request,
}) => {
    await openEditor(page, "/p/fixture/events");
    const name = page.getByRole("group", { name: /^1\. fixture hacks/ }).getByLabel("Name");
    await name.fill("");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    const summary = page.getByRole("alert").filter({ hasText: "Nothing was saved" });
    await expect(summary).toBeFocused();
    await expect(summary).toContainText("Events › event 1 › Name");
    await expect(page.locator("#f-events-0-name")).toHaveAttribute("aria-invalid", "true");
    await summary.getByRole("link").first().click();
    await expect(page.locator("#f-events-0-name")).toBeFocused();
    const { events } = await stored<{ events: { name: string }[] }>(request, "events");
    expect(events[0].name).toBe("fixture hacks");
});

test("filling in the band card clears its 'content needed' mark", async ({ page, request }) => {
    await openEditor(page, "/p/fixture/panels");
    const band = page.getByRole("group", { name: "Music I make (the band)" });
    await band.getByLabel("Content needed").uncheck();
    await band.getByLabel("Details").fill("we play covers on fridays.");
    await save(page);
    expect((await stored(request, "panels")).band).toMatchObject({
        needed: false,
        details: "we play covers on fridays.",
    });
});

test("switching a founder work's art from photo to counter saves only the counter", async ({ page, request }) => {
    await openEditor(page, "/p/fixture/panels");
    const first = page.getByRole("group", { name: /^1\. first co/ });
    const art = first.getByRole("group", { name: "Art" });
    await expect(art.getByLabel("Photo alt text")).toHaveValue(/first co team/);
    await art.getByLabel("Shows").selectOption("counter");
    await expect(art.getByLabel("Photo alt text")).toHaveCount(0);
    await art.getByLabel("Number", { exact: true }).fill("57");
    await art.getByLabel("Read aloud as").fill("57 people on the team");
    await save(page);

    const { works } = await stored<{ works: { art: unknown }[] }>(request, "panels");
    expect(works[0].art).toEqual({ kind: "counter", to: 57, label: "57 people on the team" });

    // Switching back starts an empty photo: the old photo wasn't kept in the save.
    await openEditor(page, "/p/fixture/panels");
    const again = page.getByRole("group", { name: /^1\. first co/ }).getByRole("group", { name: "Art" });
    await again.getByLabel("Shows").selectOption("photo");
    await expect(again.getByLabel("Photo alt text")).toHaveValue("");
});

type Jobs = { jobs: { org: string; stints: { role: string; start: string; end?: string }[] }[] };

test("adding a second stint to a job saves both", async ({ page, request }) => {
    await openEditor(page, "/p/fixture/jobs");
    const job = page.getByRole("group", { name: /^2\. test labs/ });
    await job.getByRole("button", { name: "Add stint" }).click();
    const stint = job.getByRole("group", { name: /^2\. / });
    await stint.getByLabel("Role").fill("software engineer");
    await stint.getByLabel("Started").fill("2022-01");
    await stint.getByLabel("Ended").fill("2022-04");
    await save(page);

    const { jobs } = await stored<Jobs>(request, "jobs");
    expect(jobs[1].stints).toEqual([
        { role: "intern", start: "2021-09", end: "2021-12" },
        { role: "software engineer", start: "2022-01", end: "2022-04" },
    ]);
});

test("a stint that ends before it starts is rejected and the date is flagged", async ({ page, request }) => {
    await openEditor(page, "/p/fixture/jobs");
    const job = page.getByRole("group", { name: /^1\. fixture corp/ });
    await job.getByLabel("Ended").fill("2024-01");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    const summary = page.getByRole("alert").filter({ hasText: "Nothing was saved" });
    await expect(summary).toContainText("Ends before it starts");
    await expect(page.locator("#f-jobs-0-stints-0-end")).toHaveAttribute("aria-invalid", "true");
    const { jobs } = await stored<Jobs>(request, "jobs");
    expect(jobs[0].stints[0].end).toBeUndefined();
});

test("restoring the previous revision brings back the earlier headline and keeps the undone one", async ({
    page,
    request,
}) => {
    const stamp = Date.now();
    const [a, b] = [`version a ${stamp},`, `version b ${stamp},`];
    const lead = page.getByRole("group", { name: "Headline" }).getByLabel("Lead");
    await openEditor(page, "/p/fixture/profile");
    await lead.fill(a);
    await save(page);
    await lead.fill(b);
    await save(page);
    expect((await stored(request, "profile")).headline).toMatchObject({ lead: b });

    await page.goto("/p/fixture/profile/revisions");
    const latest = page.locator(".revisions > li").first();
    await expect(latest).toContainText(`headline.lead: “${a}”`);
    await latest.getByRole("button", { name: /Restore/ }).click();
    await expect(page.getByRole("status").filter({ hasText: "Restored" })).toBeVisible();
    await expect(page.locator(".revisions > li").first()).toContainText(`headline.lead: “${b}”`);

    expect((await stored(request, "profile")).headline).toMatchObject({ lead: a });
});

test("a restored value the panel didn't write doesn't claim anything was restored", async ({ page }) => {
    for (const query of ["restored=0", "restored=nope", "restored="]) {
        await page.goto(`/p/fixture/profile/revisions?${query}`);
        await expect(page.getByRole("heading", { name: "Profile history" })).toBeVisible();
        await expect(page.getByRole("status"), query).toHaveCount(0);
    }
});

test("history shows a page of versions at a time", async ({ page }) => {
    await openEditor(page, "/p/fixture/events");
    const place = page.getByRole("group", { name: /^1\. / }).getByLabel("Place");
    for (let i = 0; i < 21; i++) {
        await place.fill(`place ${i}`);
        await save(page);
    }
    await page.goto("/p/fixture/events/revisions");
    await expect(page.locator(".revisions > li")).toHaveCount(20);
    await page.getByRole("link", { name: "Older versions" }).click();
    await expect(page).toHaveURL(/\?page=2$/);
    await expect(page.locator(".revisions > li")).toHaveCount(1);
    await page.getByRole("link", { name: "Newer versions" }).click();
    await expect(page.locator(".revisions > li")).toHaveCount(20);
});

test("a fifth featured side project is refused, because it wouldn't fit the panel", async ({ page }) => {
    await openEditor(page, "/p/fixture/products");
    await page.locator('input[id$="-featured"]:not(:checked)').first().check();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.locator(".error-summary")).toContainText("Only 4 side projects fit as large works");
});

test("a section that fails the project's checks still opens, with its problems shown", async ({ page, request }) => {
    const profile = await stored(request, "profile");
    await storeUnchecked(request, "profile", { ...profile, name: "" });
    await openEditor(page, "/p/fixture/profile");
    const summary = page.getByRole("alert").filter({ hasText: "The saved content doesn't pass its checks" });
    await expect(summary).toContainText("Name: Required");
    await expect(page.locator("#f-name")).toHaveAttribute("aria-invalid", "true");
    await page.locator("#f-name").fill("ada again");
    await save(page);
    await expect(page.locator(".error-summary")).toHaveCount(0);
    expect(await stored(request, "profile")).toMatchObject({ name: "ada again" });
});

test("a section that was never saved opens empty, and the first save creates it", async ({ page, request }) => {
    await storeUnchecked(request, "profile", null);
    await openEditor(page, "/p/fixture/profile");
    await expect(page.getByText("Nothing is saved for this section yet.")).toBeVisible();
    await page.locator("#f-name").fill("new name");
    await page.getByRole("group", { name: "Headline" }).getByLabel("Lead").fill("new lead");
    await page.locator("#f-intro").fill("new intro");
    await save(page);
    expect(await stored(request, "profile")).toMatchObject({ name: "new name", headline: { lead: "new lead" } });
});

type Photos = { stagePhotos: { caption: string; tags?: string[]; focus?: { x: number; y: number } }[] };

test("a stage photo's tags and focus point are set from the keyboard, saved, and shown after a reload", async ({
    page,
    request,
}) => {
    await openEditor(page, "/p/fixture/events");
    const photo = page.getByRole("group", { name: /^2\. closing/ });
    // Tick speaker, then crowd: they're saved in the options' order.
    await photo.getByRole("checkbox", { name: "Speaker" }).focus();
    await page.keyboard.press("Space");
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Shift+Tab");
    await expect(photo.getByRole("checkbox", { name: "Crowd" })).toBeFocused();
    await page.keyboard.press("Space");
    // Past the other two boxes, the point's number boxes come next: the image is only a mouse shortcut.
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(photo.getByLabel("Across (x, %)")).toBeFocused();
    await page.keyboard.type("25.5");
    await page.keyboard.press("Tab");
    await expect(photo.getByLabel("Down (y, %)")).toBeFocused();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("75");
    // And the first photo's point is cleared.
    await page
        .getByRole("group", { name: /^1\. opening/ })
        .getByRole("button", { name: "Clear point for Focus point" })
        .focus();
    await page.keyboard.press("Enter");

    const { violations } = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"])
        .analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);

    await page.getByRole("button", { name: "Save", exact: true }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();

    const { stagePhotos } = await stored<Photos>(request, "events");
    expect(stagePhotos[1]).toMatchObject({ tags: ["crowd", "speaker"], focus: { x: 25.5, y: 75 } });
    expect(stagePhotos[0].focus).toBeUndefined();
    expect(stagePhotos[0].tags).toEqual(["crowd"]);

    await openEditor(page, "/p/fixture/events");
    const again = page.getByRole("group", { name: /^2\. closing/ });
    await expect(again.getByRole("checkbox", { name: "Crowd" })).toBeChecked();
    await expect(again.getByRole("checkbox", { name: "Stage" })).not.toBeChecked();
    await expect(again.getByRole("checkbox", { name: "Speaker" })).toBeChecked();
    await expect(again.getByLabel("Across (x, %)")).toHaveValue("25.5");
    await expect(again.getByLabel("Down (y, %)")).toHaveValue("75");
});

test("clicking a stage photo sets its focus point as percentages across and down", async ({ page, request }) => {
    await openEditor(page, "/p/fixture/events");
    const photo = page.getByRole("group", { name: /^3\. awards/ });
    const image = photo.locator(".point-image img");
    // A quarter across and halfway down the 240 by 160 image (give or take a pixel of rounding).
    await image.click({ position: { x: 60, y: 80 } });
    const across = photo.getByLabel("Across (x, %)");
    await expect(across).not.toHaveValue("");
    const x = Number(await across.inputValue());
    const y = Number(await photo.getByLabel("Down (y, %)").inputValue());
    expect(Math.abs(x - 25)).toBeLessThanOrEqual(1);
    expect(Math.abs(y - 50)).toBeLessThanOrEqual(1);
    await save(page);
    expect((await stored<Photos>(request, "events")).stagePhotos[2].focus).toEqual({ x, y });
});

test("a stored tag that isn't an option is shown ticked, and unticking it lets the save through", async ({
    page,
    request,
}) => {
    const events = await stored<Photos>(request, "events");
    events.stagePhotos[2].tags = ["stage", "retired"];
    await storeUnchecked(request, "events", events);
    await openEditor(page, "/p/fixture/events");
    const photo = page.getByRole("group", { name: /^3\. awards/ });
    const retired = photo.getByRole("checkbox", { name: /retired/ });
    await expect(retired).toBeChecked();
    await retired.focus();
    await page.keyboard.press("Space");
    await expect(retired).not.toBeChecked();
    await save(page);
    expect((await stored<Photos>(request, "events")).stagePhotos[2].tags).toEqual(["stage"]);
});

test("a save's warning is shown beside its field, kept by a failed save and cleared by the next good one", async ({
    page,
    request,
}) => {
    await openEditor(page, "/p/fixture/events");
    const caption = page.locator("#f-stagePhotos-1-caption");
    const warning = page.locator("#f-stagePhotos-1-caption-warning");
    await caption.fill("tbd");
    await save(page);
    await expect(warning).toHaveText("This caption looks like a placeholder. It's live: check it.");
    await expect(caption).toHaveAttribute("aria-describedby", /f-stagePhotos-1-caption-warning/);
    // The save went through with its warning.
    expect((await stored<Photos>(request, "events")).stagePhotos[1].caption).toBe("tbd");

    await page.locator("#f-stagePhotos-0-alt").fill("");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Nothing was saved" })).toBeVisible();
    await expect(warning).toBeVisible();

    await page.locator("#f-stagePhotos-0-alt").fill("a full room");
    await caption.fill("closing");
    await save(page);
    await expect(warning).toHaveCount(0);
    await expect(caption).not.toHaveAttribute("aria-describedby", /warning/);
});

test("a save's warning stays with its item when the list is reordered or an item is removed", async ({
    page,
    request,
}) => {
    await openEditor(page, "/p/fixture/events");
    const text = "This caption looks like a placeholder. It's live: check it.";
    const caption = (i: number) => page.locator(`#f-stagePhotos-${i}-caption`);
    const warning = (i: number) => page.locator(`#f-stagePhotos-${i}-caption-warning`);
    // Each check: the warning sits beside the "tbd" caption at index i, and nowhere else.
    const warnedAt = async (i: number) => {
        await expect(caption(i)).toHaveValue("tbd");
        await expect(warning(i)).toHaveText(text);
        await expect(caption(i)).toHaveAttribute("aria-describedby", new RegExp(`f-stagePhotos-${i}-caption-warning`));
        await expect(page.locator("[id$='-caption-warning']")).toHaveCount(1);
    };
    await caption(1).fill("tbd");
    await save(page);
    await warnedAt(1);

    await page.getByRole("button", { name: "Move up: tbd" }).click();
    await warnedAt(0);
    await page.getByRole("button", { name: "Move down: tbd" }).click();
    await page.getByRole("button", { name: "Move down: tbd" }).click();
    await warnedAt(2);
    // Removing an item above it moves it up one.
    await page.getByRole("button", { name: "Remove: opening" }).click();
    await warnedAt(1);

    await save(page);
    await warnedAt(1);
    const { stagePhotos } = await stored<Photos>(request, "events");
    expect(stagePhotos.map((p) => p.caption)).toEqual(["awards", "tbd"]);

    await openEditor(page, "/p/fixture/events");
    await expect(caption(0)).toHaveValue("awards");
    await expect(caption(1)).toHaveValue("tbd");
});

test.describe("unsaved changes", () => {
    const projectLink = (page: Page, section: string) =>
        page.locator(`nav[aria-label="Project"] a[href="/p/fixture/${section}"]`);

    test("a link out of the form asks first, and staying keeps the changes", async ({ page }) => {
        await openEditor(page, "/p/fixture/profile");
        await page.locator("#f-intro").fill("not saved yet");
        page.once("dialog", (d) => d.dismiss());
        await projectLink(page, "products").click();
        await expect(page).toHaveURL(/\/p\/fixture\/profile$/);
        await expect(page.locator("#f-intro")).toHaveValue("not saved yet");
    });

    test("going ahead leaves the page", async ({ page }) => {
        await openEditor(page, "/p/fixture/profile");
        await page.locator("#f-intro").fill("not saved yet");
        page.once("dialog", (d) => d.accept());
        await projectLink(page, "products").click();
        await expect(page).toHaveURL(/\/p\/fixture\/products$/);
    });

    test("signing out asks first", async ({ page }) => {
        await openEditor(page, "/p/fixture/profile");
        await page.locator("#f-intro").fill("not saved yet");
        let asked = false;
        page.once("dialog", (d) => {
            asked = true;
            return d.dismiss();
        });
        await page.getByRole("button", { name: "Sign out" }).click();
        expect(asked).toBe(true);
        await expect(page).toHaveURL(/\/p\/fixture\/profile$/);
    });

    test("a form with nothing to save lets links through", async ({ page }) => {
        await openEditor(page, "/p/fixture/profile");
        await projectLink(page, "products").click();
        await expect(page).toHaveURL(/\/p\/fixture\/products$/);
    });

    test("reloading warns even after the back button has hidden the form", async ({ page }) => {
        await openEditor(page, "/p/fixture/products");
        await projectLink(page, "profile").click();
        await expect(page.locator("form.editor[data-hydrated] #f-intro")).toBeVisible();
        await page.locator("#f-intro").fill("not saved yet");
        await page.goBack();
        await expect(page).toHaveURL(/\/p\/fixture\/products$/);
        const warned = new Promise<string>((resolve) =>
            page.once("dialog", (d) => {
                resolve(d.type());
                return d.accept();
            }),
        );
        await page.reload();
        expect(await warned).toBe("beforeunload");
    });

    test("saving clears the warning", async ({ page }) => {
        await openEditor(page, "/p/fixture/profile");
        const intro = page.locator("#f-intro");
        await intro.fill(`${await intro.inputValue()} `);
        await save(page);
        await projectLink(page, "products").click();
        await expect(page).toHaveURL(/\/p\/fixture\/products$/);
    });
});
