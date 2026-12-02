import { expect, test } from "@playwright/test";
import { origin, resetFixtures, stored } from "./projects";
import { openEditor, signInAs } from "./session";

// Ported from the site's tests/e2e/admin/uploads.spec.ts, in local mode: the panel's relay forwards each file to the
// fixture project, which checks it, keeps it and serves it from /uploads/<path>, like the site does locally.

const PDF = Buffer.from("%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n");
// A 1x1 transparent PNG.
const PNG = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
    "base64",
);

test.beforeEach(async ({ context, baseURL, request }) => {
    await resetFixtures(request);
    await signInAs(context, baseURL!);
});

type Profile = { resume: { url: string } };

test("uploading a PDF and saving changes the project's resume", async ({ page, request }) => {
    await openEditor(page, "/p/fixture/profile");
    const resume = page.getByRole("group", { name: "Resume" });
    await resume
        .getByLabel(/Upload a PDF/)
        .setInputFiles({ name: "resume.pdf", mimeType: "application/pdf", buffer: PDF });
    await expect(resume.getByRole("status")).toHaveText("Uploaded. Save to publish it.");
    const url = await resume.getByLabel("Resume PDF", { exact: true }).inputValue();
    expect(url).toMatch(/^\/uploads\/resume\/[0-9a-f-]{36}\.pdf$/);

    // Uploading alone doesn't publish anything.
    expect((await stored<Profile>(request, "profile")).resume.url).not.toBe(url);

    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
    expect((await stored<Profile>(request, "profile")).resume.url).toBe(url);

    // The project has the file itself, at the stored path.
    const pdf = await request.get(`${origin("fixture")}${url}`);
    expect(pdf.headers()["content-type"]).toBe("application/pdf");
    expect(pdf.headers()["x-content-type-options"]).toBe("nosniff");
    expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
});

test("a file that isn't a PDF is rejected as the resume", async ({ page }) => {
    await openEditor(page, "/p/fixture/profile");
    const resume = page.getByRole("group", { name: "Resume" });
    const field = resume.getByLabel("Resume PDF", { exact: true });
    const before = await field.inputValue();
    await resume
        .getByLabel(/Upload a PDF/)
        .setInputFiles({ name: "resume.docx", mimeType: "application/msword", buffer: Buffer.from("not a pdf") });
    await expect(resume.getByRole("alert")).toHaveText("Not uploaded: The resume must be a PDF.");
    await expect(field).toHaveValue(before);
});

test("the project checks the file itself, and the relay passes its refusal on", async ({
    page,
    playwright,
    baseURL,
}) => {
    const res = await page.request.post("/p/fixture/upload", {
        multipart: {
            kind: "resume",
            file: { name: "fake.pdf", mimeType: "application/pdf", buffer: Buffer.from("hello") },
        },
    });
    expect(res.status()).toBe(400);
    expect((await res.json()).error).toMatch(/PDF/);

    // Without a session the upload never reaches the project, and the relay says why in JSON the editor can show.
    const anonymous = await playwright.request.newContext({ baseURL });
    const denied = await anonymous.post("/p/fixture/upload", {
        multipart: { kind: "resume", file: { name: "r.pdf", mimeType: "application/pdf", buffer: PDF } },
        maxRedirects: 0,
    });
    expect(denied.status()).toBe(401);
    expect((await denied.json()).error).toBeTruthy();
    await anonymous.dispose();
});

test("saving a stage photo without alt text is rejected and the alt field is flagged", async ({ page, request }) => {
    await openEditor(page, "/p/fixture/events");
    await page.getByRole("button", { name: "Add photo" }).click();
    const photo = page.getByRole("group", { name: /^4\. / });
    await photo.getByLabel(/Upload a photo/).setInputFiles({ name: "stage.png", mimeType: "image/png", buffer: PNG });
    await expect(photo.getByRole("status")).toHaveText("Uploaded. Save to publish it.");
    await expect(photo.getByLabel("Photo", { exact: true })).toHaveValue(/^\/uploads\/photos\/[0-9a-f-]{36}\.png$/);
    await photo.getByLabel("Caption").fill("a new photo");
    await page.getByRole("button", { name: "Save", exact: true }).click();

    await expect(page.getByRole("alert").filter({ hasText: "Nothing was saved" })).toContainText("Alt text");
    const alt = photo.getByLabel("Alt text");
    await expect(alt).toHaveAttribute("aria-invalid", "true");
    await expect(photo.locator(".field-error")).toHaveText("Required");

    expect((await stored<{ stagePhotos: unknown[] }>(request, "events")).stagePhotos).toHaveLength(3);
});

test("an upload's message stays with its photo when the list changes", async ({ page }) => {
    await openEditor(page, "/p/fixture/events");
    const photos = page.getByRole("group", { name: /^Stage photos/ });
    const item = (n: number) => photos.getByRole("group", { name: new RegExp(`^${n}\\. `) });
    // The fixture has three photos: upload to the second, then remove the first.
    const target = item(2);
    await target.getByLabel(/Upload a photo/).setInputFiles({ name: "stage.png", mimeType: "image/png", buffer: PNG });
    await expect(target.getByRole("status")).toHaveText("Uploaded. Save to publish it.");
    const uploaded = await target.getByLabel("Photo", { exact: true }).inputValue();

    await item(1)
        .getByRole("button", { name: /^Remove: / })
        .click();
    // The uploaded photo is now first, and its message moved with it.
    const first = item(1);
    await expect(first.getByLabel("Photo", { exact: true })).toHaveValue(uploaded);
    await expect(first.getByRole("status")).toHaveText("Uploaded. Save to publish it.");
    await expect(item(2).getByRole("status")).toHaveText("");
});

test("a photo upload only takes images", async ({ page }) => {
    await openEditor(page, "/p/fixture/panels");
    const art = page.getByRole("group", { name: /^3\. third co/ }).getByRole("group", { name: "Art" });
    await art
        .getByLabel(/Upload a photo/)
        .setInputFiles({ name: "notes.pdf", mimeType: "application/pdf", buffer: PDF });
    await expect(art.getByRole("alert")).toContainText("Photos must be JPEG, PNG, WebP, AVIF or GIF images.");
});
