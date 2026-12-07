import { expect, test } from "@playwright/test";
import { signInAs } from "./session";

test("signed out, every page redirects to sign-in", async ({ request, page }) => {
    for (const path of ["/", "/p/site/profile"]) {
        const res = await request.get(path, { maxRedirects: 0 });
        expect(res.status(), path).toBeGreaterThanOrEqual(300);
        expect(res.status(), path).toBeLessThan(400);
        const location = new URL(res.headers().location!, "http://localhost");
        expect(location.pathname).toBe("/api/auth/signin");
        expect(location.searchParams.get("callbackUrl")).toBe(path);
    }
    await page.goto("/");
    await expect(page.getByRole("button", { name: /sign in with github/i })).toBeVisible();
});

test("sign-in itself and robots.txt don't need a session", async ({ request }) => {
    for (const path of ["/api/auth/signin", "/api/auth/providers", "/api/auth/csrf", "/robots.txt"]) {
        expect((await request.get(path, { maxRedirects: 0 })).status(), path).toBe(200);
    }
});

test("the owner's session opens the panel", async ({ page, context, baseURL }) => {
    await signInAs(context, baseURL!);
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "Projects" })).toBeVisible();
    await expect(page.getByText("Signed in as test owner.")).toBeVisible();
});

test("a session for another GitHub account gets nothing", async ({ page, context, baseURL }) => {
    await signInAs(context, baseURL!, "999");
    await page.goto("/");
    await expect(page).toHaveURL(/\/api\/auth\/signin/);
    await expect(page.getByText("Signed in as")).toHaveCount(0);
});

test("signing out ends the session", async ({ page, context, baseURL }) => {
    await signInAs(context, baseURL!);
    await page.goto("/");
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/api\/auth\/signin/);
    await page.goto("/");
    await expect(page).toHaveURL(/\/api\/auth\/signin/);
});
