import { describe, expect, it } from "vitest";
import { findProject, projectProblem, projects, REGISTERED } from "@/lib/projects";

const env = (vars: Record<string, string>) => vars as unknown as NodeJS.ProcessEnv;
const local = (extra: Record<string, unknown> = {}) => ({
    id: "site",
    name: "sherrao.tech (local)",
    apiBase: "http://localhost:3000/api/admin/v1",
    secretEnv: "PROJECT_SITE_SECRET",
    ...extra,
});

describe("the project registry", () => {
    it("registers production's projects only where their secrets are set", () => {
        expect(projects(env({}))).toEqual([]);
        expect(projects(env({ PROJECT_SITE_SECRET: " " }))).toEqual([]);
        expect(REGISTERED.map((p) => p.id)).toEqual(["site", "recipes", "tab"]);
        const [site, recipes, tab] = REGISTERED;
        expect(site.apiBase).toBe("https://sherrao.tech/api/admin/v1");
        expect(recipes).toEqual({
            id: "recipes",
            name: "recipes",
            apiBase: "https://recipes.sherrao.tech/api/admin/v1",
            secretEnv: "PROJECT_RECIPES_SECRET",
        });
        expect(tab).toEqual({
            id: "tab",
            name: "Tab",
            apiBase: "https://tab.sherrao.tech/api/admin/v1",
            secretEnv: "PROJECT_TAB_SECRET",
        });
        expect(REGISTERED.map(projectProblem)).toEqual([null, null, null]);
        expect(projects(env({ PROJECT_SITE_SECRET: "s" }))).toEqual([site]);
        expect(projects(env({ PROJECT_RECIPES_SECRET: "r" }))).toEqual([recipes]);
        expect(projects(env({ PROJECT_TAB_SECRET: "t" }))).toEqual([tab]);
        expect(
            projects(env({ PROJECT_SITE_SECRET: "s", PROJECT_RECIPES_SECRET: "r", PROJECT_TAB_SECRET: "t" })),
        ).toEqual(REGISTERED);
    });

    it("uses ADMIN_PROJECTS instead, for local development and tests", () => {
        const vars = env({ ADMIN_PROJECTS: JSON.stringify([local()]), PROJECT_SITE_SECRET: "dev-secret" });
        expect(projects(vars)).toEqual([local()]);
        expect(findProject("site", vars)?.apiBase).toBe("http://localhost:3000/api/admin/v1");
        expect(findProject("other", vars)).toBeUndefined();
    });

    it("refuses an ADMIN_PROJECTS it can't trust, rather than guess", () => {
        const bad = (list: unknown) => () => projects(env({ ADMIN_PROJECTS: JSON.stringify(list), X: "x" }));
        expect(() => projects(env({ ADMIN_PROJECTS: "{" }))).toThrow(/valid JSON/);
        expect(bad({})).toThrow(/array/);
        expect(bad([local(), local()])).toThrow(/share an id/);
        expect(bad([local({ id: "Has Spaces" })])).toThrow(/id/);
        expect(bad([local({ secretEnv: "lower" })])).toThrow(/secretEnv/);
    });

    it("only sends secrets over HTTPS, or to this machine", () => {
        expect(projectProblem(local())).toBeNull();
        expect(projectProblem(local({ apiBase: "https://example.com/api/admin/v1" }))).toBeNull();
        expect(projectProblem(local({ apiBase: "http://example.com/api/admin/v1" }))).toMatch(/https/);
        expect(projectProblem(local({ apiBase: "ftp://localhost/api" }))).toMatch(/https/);
        expect(projectProblem(local({ apiBase: "https://example.com/api/admin/v1/" }))).toMatch(/trailing slash/);
        expect(projectProblem(local({ apiBase: "https://u:p@example.com/api" }))).toMatch(/plain URL/);
        expect(projectProblem(local({ apiBase: "not a url" }))).toMatch(/isn't a URL/);
    });
});
