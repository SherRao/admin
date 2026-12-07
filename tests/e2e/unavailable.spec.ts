import { expect, test } from "@playwright/test";
import { FIXTURES, resetFixtures, stored, UNAVAILABLE } from "./projects";
import { openEditor, signInAs } from "./session";

test.beforeEach(async ({ context, baseURL, request }) => {
    await resetFixtures(request);
    await signInAs(context, baseURL!);
});

const PDF = Buffer.from("%PDF-1.4\n%%EOF\n");

test("projects that are down, locked out or on a newer contract are listed as unavailable, with the reason", async ({
    page,
}) => {
    await page.goto("/");
    const main = page.getByRole("main");
    await expect(main).not.toContainText("Loading…");
    for (const { name, reason } of Object.values(UNAVAILABLE)) {
        const card = main.locator("li").filter({ has: page.getByRole("heading", { level: 2, name }) });
        await expect(card).toContainText(`Unavailable ${reason}`);
        await expect(card.getByRole("link")).toHaveCount(0);
    }
    // The others are still listed, and open.
    for (const { name } of Object.values(FIXTURES)) {
        await expect(main.getByRole("heading", { level: 2, name }).getByRole("link")).toBeVisible();
    }
});

for (const [id, { name, reason }] of Object.entries(UNAVAILABLE)) {
    test(`the ${id} project's pages say why, and offer no editor or save`, async ({ page }) => {
        for (const path of [`/p/${id}`, `/p/${id}/profile`, `/p/${id}/profile/revisions`, `/p/${id}/flags/assumed`]) {
            await page.goto(path);
            await expect(page.getByRole("heading", { level: 1, name }), path).toBeVisible();
            await expect(page.getByRole("main"), path).toContainText(reason);
            await expect(page.locator("form.editor"), path).toHaveCount(0);
            await expect(page.getByRole("button", { name: /Save|Restore/ }), path).toHaveCount(0);
            await expect(page.getByRole("navigation", { name: "Project" }), path).toHaveCount(0);
        }
        await expect(page).toHaveTitle(`${name} (unavailable) · admin`);
    });
}

test("uploads to an unavailable project are refused before anything is sent", async ({ page }) => {
    const res = await page.request.post("/p/newer/upload", {
        multipart: { kind: "resume", file: { name: "r.pdf", mimeType: "application/pdf", buffer: PDF } },
    });
    expect(res.status()).toBe(502);
    expect((await res.json()).error).toBe(UNAVAILABLE.newer.reason);
});

test("other projects stay editable while one is unavailable", async ({ page, request }) => {
    await openEditor(page, "/p/fixture/profile");
    await page.locator("#f-name").fill("still editable");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
    expect(await stored(request, "profile")).toMatchObject({ name: "still editable" });
});
