import { beforeEach, describe, expect, it, vi } from "vitest";
import { NotOwnerError } from "@/lib/owner";

const loadProject = vi.fn();
vi.mock("@/lib/load-project", () => ({
    loadProject: (id: string) => loadProject(id),
    sectionLayout: (loaded: { manifest: { sections: { key: string }[] } }, key: string) =>
        loaded.manifest.sections.find((section) => section.key === key),
}));

const { pageTitle } = await import("@/app/p/[project]/title");

const fixture = {
    available: true,
    project: { name: "Fixture site" },
    manifest: {
        project: { name: "Fixture site" },
        sections: [{ key: "profile", title: "Profile" }],
        flags: [{ key: "assumed", title: "Assumed facts" }],
        reports: [{ key: "activity", title: "Activity" }],
    },
};

describe("a page's title", () => {
    beforeEach(() => {
        loadProject.mockReset().mockResolvedValue(fixture);
    });

    it("names the section and the project, with the page's suffix", async () => {
        expect(await pageTitle("fixture", { section: "profile", suffix: " history" })).toBe(
            "Profile history · Fixture site",
        );
    });

    it("names a flag, and the project alone when no section or flag is asked for", async () => {
        expect(await pageTitle("fixture", { flag: "assumed" })).toBe("Assumed facts · Fixture site");
        expect(await pageTitle("fixture")).toBe("Fixture site");
    });

    it("names a report", async () => {
        expect(await pageTitle("fixture", { report: "activity" })).toBe("Activity · Fixture site");
    });

    it("answers Not found for a project or a page the manifest doesn't have", async () => {
        expect(await pageTitle("fixture", { section: "nope" })).toBe("Not found");
        expect(await pageTitle("fixture", { flag: "nope" })).toBe("Not found");
        expect(await pageTitle("fixture", { report: "nope" })).toBe("Not found");
        loadProject.mockResolvedValue(null);
        expect(await pageTitle("nope")).toBe("Not found");
    });

    it("says a project is unavailable rather than naming a section in it", async () => {
        loadProject.mockResolvedValue({ ...fixture, available: false });
        expect(await pageTitle("fixture", { section: "profile" })).toBe("Fixture site (unavailable)");
        expect(await pageTitle("fixture", { report: "activity" })).toBe("Fixture site (unavailable)");
    });

    it("gives anyone but the owner the plain default", async () => {
        loadProject.mockRejectedValue(new NotOwnerError());
        expect(await pageTitle("fixture", { section: "profile" })).toBe("admin");
    });

    it("lets a real fault through instead of hiding it behind the default", async () => {
        loadProject.mockRejectedValue(new Error("ADMIN_PROJECTS isn't valid JSON"));
        await expect(pageTitle("fixture")).rejects.toThrow("ADMIN_PROJECTS isn't valid JSON");
    });
});
