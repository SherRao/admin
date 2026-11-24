import { expect, test } from "@playwright/test";
import { FIXTURES, origin, resetFixtures, stored } from "./projects";
import { openEditor, signInAs } from "./session";

const PNG = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
    "base64",
);

test.beforeEach(async ({ context, baseURL, request }) => {
    await resetFixtures(request);
    await signInAs(context, baseURL!);
});

type Photos = { stagePhotos: { src: string; caption: string }[] };

test("a stage photo's site path previews from the project's origin, and saving keeps the path", async ({
    page,
    request,
}) => {
    await openEditor(page, "/p/fixture/events");
    const photo = page.getByRole("group", { name: /^1\. opening/ });
    await expect(photo.getByLabel("Photo", { exact: true })).toHaveValue("/events/stage-1.jpg");
    const preview = photo.locator("img.preview");
    await expect(preview).toHaveAttribute("src", `${origin("fixture")}/events/stage-1.jpg`);
    await expect.poll(() => preview.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);

    await photo.getByLabel("Caption").fill("opening night");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
    const { stagePhotos } = await stored<Photos>(request, "events");
    expect(stagePhotos[0]).toMatchObject({ src: "/events/stage-1.jpg", caption: "opening night" });
});

test("an uploaded photo previews from the project, and is saved as the project's path", async ({ page, request }) => {
    await openEditor(page, "/p/fixture/events");
    const photo = page.getByRole("group", { name: /^2\. closing/ });
    await photo.getByLabel(/Upload a photo/).setInputFiles({ name: "stage.png", mimeType: "image/png", buffer: PNG });
    await expect(photo.getByRole("status")).toHaveText("Uploaded. Save to publish it.");
    const path = await photo.getByLabel("Photo", { exact: true }).inputValue();
    expect(path).toMatch(/^\/uploads\/photos\/[0-9a-f-]{36}\.png$/);
    const preview = photo.locator("img.preview");
    await expect(preview).toHaveAttribute("src", `${origin("fixture")}${path}`);
    await expect.poll(() => preview.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);

    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
    expect((await stored<Photos>(request, "events")).stagePhotos[1].src).toBe(path);
});

test("a path that would leave the project's origin gets no preview", async ({ page }) => {
    await openEditor(page, "/p/fixture/events");
    const photo = page.getByRole("group", { name: /^1\. opening/ });
    await photo.getByLabel("Photo", { exact: true }).fill("//evil.example/a.jpg");
    await expect(photo.locator("img.preview")).toHaveCount(0);
});

test("'View site' opens each project's own origin in a new tab", async ({ page }) => {
    for (const id of Object.keys(FIXTURES) as (keyof typeof FIXTURES)[]) {
        await page.goto(`/p/${id}`);
        const link = page.getByRole("navigation", { name: "Project" }).getByRole("link", { name: /View site/ });
        await expect(link).toHaveAttribute("href", origin(id));
        await expect(link).toHaveAttribute("target", "_blank");
        await expect(link).toHaveAttribute("rel", "noopener noreferrer");
    }
    const [tab] = await Promise.all([
        page.waitForEvent("popup"),
        page
            .getByRole("navigation", { name: "Project" })
            .getByRole("link", { name: /View site/ })
            .click(),
    ]);
    await expect(tab).toHaveURL(`${origin("second")}/`);
});
