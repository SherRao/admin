import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFixtureProject, type FixtureOptions, type FixtureProject } from "../fixture-project/project";

const auth = vi.fn();
vi.mock("@/auth", () => ({ auth: () => auth(), signOut: vi.fn() }));
const redirect = vi.fn((url: string) => {
    throw new Error(`redirect ${url}`);
});
vi.mock("next/navigation", () => ({ redirect: (url: string) => redirect(url) }));

const { saveSection, restoreRevision } = await import("@/app/actions");

const SECRET = "actions-test-secret";
let fixture: FixtureProject;

const useFixture = (options: Partial<FixtureOptions> = {}) => {
    fixture = createFixtureProject({ secrets: [SECRET], ...options });
};

describe("the save and restore actions", () => {
    beforeEach(() => {
        vi.stubEnv("ADMIN_GITHUB_ID", "4242");
        vi.stubEnv(
            "ADMIN_PROJECTS",
            JSON.stringify([
                {
                    id: "fixture",
                    name: "Fixture site",
                    apiBase: "http://localhost:3301/api/admin/v1",
                    secretEnv: "PROJECT_FIXTURE_SECRET",
                },
            ]),
        );
        vi.stubEnv("PROJECT_FIXTURE_SECRET", SECRET);
        auth.mockReset().mockResolvedValue({ user: { githubId: "4242" } });
        redirect.mockClear();
        useFixture();
        vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => fixture.handle(new Request(input, init)));
    });
    afterEach(() => {
        vi.unstubAllEnvs();
        vi.unstubAllGlobals();
    });

    const profile = () => fixture.stored("profile") as Record<string, unknown>;

    it("save through the project's API for the owner", async () => {
        expect(await saveSection("fixture", "profile", { ...profile(), name: "saved" }, "1")).toEqual({
            ok: true,
            version: "2",
        });
        expect(profile().name).toBe("saved");
    });

    it("refuse without the owner's session, before contacting the project", async () => {
        auth.mockResolvedValue({ user: { githubId: "999" } });
        expect(await saveSection("fixture", "profile", {}, "1")).toEqual({
            ok: false,
            message: "Sign in as the owner to do this",
            fieldErrors: [],
        });
        expect(fixture.received).toEqual([]);
    });

    it("refuse a project that isn't registered, or arguments that aren't a save", async () => {
        expect(await saveSection("elsewhere", "profile", {}, "1")).toMatchObject({ ok: false });
        expect(await saveSection("fixture", "profile", {}, 1 as unknown as string)).toMatchObject({ ok: false });
        expect(fixture.received).toEqual([]);
    });

    it("save nothing to a project on a contract version the panel doesn't support", async () => {
        useFixture({ contract: 2 });
        const result = await saveSection("fixture", "profile", { ...profile(), name: "never" }, "1");
        expect(result).toEqual({
            ok: false,
            message: "Fixture site uses content contract 2, and this panel supports 1. Nothing was saved.",
            fieldErrors: [],
        });
        expect(fixture.received.map((r) => `${r.method} ${r.path}`)).toEqual(["GET /manifest"]);
        expect(profile().name).toBe("ada lovelace");
    });

    it("say so when the project is down", async () => {
        vi.stubGlobal("fetch", async () => {
            throw new TypeError("fetch failed");
        });
        expect(await saveSection("fixture", "profile", {}, "1")).toMatchObject({
            ok: false,
            message: "Fixture site didn't answer. It may be down; try again later. Nothing was saved.",
        });
    });

    it("restore through the project's API, then go back to the history", async () => {
        await saveSection("fixture", "profile", { ...profile(), name: "second" }, "1");
        await expect(restoreRevision("fixture", "profile", 1)).rejects.toThrow(
            "redirect /p/fixture/profile/revisions?restored=1",
        );
        expect(profile().name).toBe("ada lovelace");
        useFixture({ contract: 2 });
        await expect(restoreRevision("fixture", "profile", 1)).rejects.toThrow(/\?error=.*contract%202/);
        expect(fixture.received.map((r) => `${r.method} ${r.path}`)).toEqual(["GET /manifest"]);
    });
});
