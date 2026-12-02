import { expect, test } from "@playwright/test";
import { signInAs } from "./session";

// The headers the site's in-site /admin sent, now on every route of the panel's host.
const HEADERS = {
    "x-frame-options": "DENY",
    "content-security-policy": "frame-ancestors 'none'",
    "x-content-type-options": "nosniff",
    "referrer-policy": "strict-origin-when-cross-origin",
};

test("every route refuses to be framed and sends the security headers", async ({ page, request, context, baseURL }) => {
    // Signed out: the redirect, sign-in itself, and robots.txt.
    for (const path of ["/", "/api/auth/signin", "/api/auth/providers", "/robots.txt", "/p/fixture/profile"]) {
        const res = await request.get(path, { maxRedirects: 0 });
        expect(res.headers(), path).toMatchObject(HEADERS);
    }
    // Signed in: the panel's pages, and a refused upload.
    await signInAs(context, baseURL!);
    for (const path of ["/", "/p/fixture", "/p/fixture/profile", "/p/fixture/profile/revisions", "/p/nope"]) {
        const res = (await page.goto(path))!;
        expect(res.headers(), path).toMatchObject(HEADERS);
    }
    const upload = await page.request.post("/p/fixture/upload", {
        data: "x",
        headers: { "Content-Type": "text/plain" },
    });
    expect(upload.status()).toBe(415);
    expect(upload.headers()).toMatchObject(HEADERS);
});

test("pages ask not to be indexed, and robots.txt disallows everything", async ({
    page,
    request,
    context,
    baseURL,
}) => {
    const robots = await request.get("/robots.txt", { maxRedirects: 0 });
    expect(robots.status()).toBe(200);
    expect((await robots.text()).trim()).toBe("User-Agent: *\nDisallow: /");

    await signInAs(context, baseURL!);
    for (const path of ["/", "/p/fixture/profile"]) {
        await page.goto(path);
        await expect(page.locator('meta[name="robots"]'), path).toHaveAttribute("content", "noindex, nofollow");
    }
});
