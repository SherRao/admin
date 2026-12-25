import { describe, expect, it } from "vitest";
import { projectApi, ProjectUnavailableError } from "@/lib/project-api";
import type { Project } from "@/lib/projects";
import { createFixtureProject, type FixtureOptions } from "../fixture-project/project";

const SECRET = "unit-test-secret";
const project: Project = {
    id: "fixture",
    name: "Fixture site",
    apiBase: "http://localhost:3301/api/admin/v1",
    secretEnv: "PROJECT_FIXTURE_SECRET",
};
const env = { PROJECT_FIXTURE_SECRET: SECRET } as unknown as NodeJS.ProcessEnv;

/** A client wired straight to an in-memory fixture project, as if over HTTP. */
const setup = (options: Partial<FixtureOptions> = {}, clientEnv = env) => {
    const fixture = createFixtureProject({ secrets: [SECRET], ...options });
    const api = projectApi(project, {
        env: clientEnv,
        fetch: async (input, init) => fixture.handle(new Request(input as string, init)),
    });
    return { fixture, api };
};

type Events = { stagePhotos: { caption: string }[] };

const unavailable = async (promise: Promise<unknown>) => {
    const error = await promise.then(
        () => null,
        (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ProjectUnavailableError);
    return error as ProjectUnavailableError;
};

/** The first field marked with this kind anywhere in a manifest, for tests that break one on purpose. */
const findField = (value: unknown, kind: string): Record<string, unknown> | undefined => {
    if (Array.isArray(value)) {
        for (const item of value) {
            const found = findField(item, kind);
            if (found) return found;
        }
        return undefined;
    }
    if (typeof value !== "object" || value === null) return undefined;
    const node = value as Record<string, unknown>;
    if (node.kind === kind) return node;
    for (const item of Object.values(node)) {
        const found = findField(item, kind);
        if (found) return found;
    }
    return undefined;
};

describe("the project client", () => {
    it("reads the manifest with a signed request", async () => {
        const { api, fixture } = setup();
        const manifest = await api.manifest();
        expect(manifest.contract).toBe(1);
        expect(manifest.project).toEqual({ name: "Fixture site", origin: "http://localhost:3301" });
        expect(manifest.sections.map((s) => s.key)).toEqual(["profile", "products", "events", "panels", "jobs"]);
        expect(manifest.uploadMode).toBe("local");
        expect(fixture.received).toEqual([{ method: "GET", path: "/manifest", signed: true }]);
    });

    it("keeps only the origin of the project's public address", async () => {
        const { api } = setup({ origin: "https://example.com/some/path?x=1" });
        expect((await api.manifest()).project.origin).toBe("https://example.com");
    });

    it("marks a project on another contract version unsupported", async () => {
        const { api } = setup({ contract: 2 });
        const error = await unavailable(api.manifest());
        expect(error.reason).toBe("unsupported");
        expect(error.message).toBe("Fixture site uses content contract 2, and this panel supports 1.");
    });

    it("marks a project that refuses the signature unauthorized", async () => {
        const { api, fixture } = setup({ secrets: ["another-secret"] });
        expect((await unavailable(api.manifest())).reason).toBe("unauthorized");
        expect(fixture.received).toEqual([{ method: "GET", path: "/manifest", signed: false }]);
    });

    it("sends nothing for a project with no secret", async () => {
        const { api, fixture } = setup({}, {} as NodeJS.ProcessEnv);
        expect((await unavailable(api.manifest())).reason).toBe("unauthorized");
        expect(fixture.received).toEqual([]);
    });

    it("marks a project that doesn't answer unreachable", async () => {
        const api = projectApi(project, {
            env,
            fetch: async () => {
                throw new TypeError("fetch failed");
            },
        });
        expect((await unavailable(api.manifest())).reason).toBe("unreachable");
    });

    it("marks a project that answers something else invalid", async () => {
        const html = projectApi(project, { env, fetch: async () => new Response("<html>", { status: 200 }) });
        expect((await unavailable(html.manifest())).reason).toBe("invalid");
        const shapeless = projectApi(project, { env, fetch: async () => Response.json({ contract: 1 }) });
        expect((await unavailable(shapeless.manifest())).reason).toBe("invalid");
        const down = projectApi(project, { env, fetch: async () => new Response("Bad gateway", { status: 502 }) });
        expect((await unavailable(down.manifest())).reason).toBe("unreachable");
    });

    it("marks a manifest the editor couldn't draw invalid", async () => {
        /** The fixture's own manifest, with one change, answered as the project would. */
        const changed = async (change: (body: Record<string, unknown>) => void) => {
            const body = structuredClone(await setup().api.manifest()) as unknown as Record<string, unknown>;
            change(body);
            return projectApi(project, { env, fetch: async () => Response.json(body) });
        };
        const invalid = async (change: (body: Record<string, unknown>) => void) =>
            (await unavailable((await changed(change)).manifest())).reason;

        // A section title the page would render as itself, not as text.
        expect(
            await invalid((body) => ((body.sections as Record<string, unknown>[])[0].title = { text: "Profile" })),
        ).toBe("invalid");
        // An upload kind the button would ask for its types.
        expect(
            await invalid((body) => delete (body.uploads as Record<string, Record<string, unknown>>).resume.types),
        ).toBe("invalid");
        // A list the Add button would copy `empty` from.
        expect(await invalid((body) => delete findField(body, "list")?.empty)).toBe("invalid");
        // Checkboxes with no options to draw, and a point with no image to find.
        expect(await invalid((body) => delete findField(body, "multiselect")?.options)).toBe("invalid");
        expect(await invalid((body) => delete findField(body, "point")?.image)).toBe("invalid");
        // A save that's off with no reason to show.
        expect(await invalid((body) => (body.saving = { enabled: false }))).toBe("invalid");
        // A flag the nav would link by key, with a title that isn't text.
        expect(await invalid((body) => ((body.flags as Record<string, unknown>[])[0].title = 42))).toBe("invalid");
    });

    it("leaves a field kind the editor doesn't know to the project", async () => {
        const body = structuredClone(await setup().api.manifest()) as unknown as Record<string, unknown>;
        const sections = body.sections as Record<string, unknown>[];
        (sections[0].fields as Record<string, unknown>[]).push({ kind: "slider", key: "volume", label: "Volume" });
        const api = projectApi(project, { env, fetch: async () => Response.json(body) });
        expect((await api.manifest()).sections[0].fields).toContainEqual({
            kind: "slider",
            key: "volume",
            label: "Volume",
        });
    });

    it("doesn't follow redirects with a signed request", async () => {
        let redirect: RequestRedirect | undefined;
        const api = projectApi(project, {
            env,
            fetch: async (_input, init) => {
                redirect = init?.redirect;
                return new Response(null, { status: 307, headers: { Location: "https://elsewhere.example" } });
            },
        });
        expect((await unavailable(api.manifest())).reason).toBe("invalid");
        expect(redirect).toBe("manual");
    });

    it("reads a section for editing, and answers null for one the project doesn't have", async () => {
        const { api } = setup();
        const profile = await api.section("profile");
        expect(profile).toMatchObject({ missing: false, version: "1", issues: [] });
        expect(profile?.data).toMatchObject({ name: "ada lovelace" });
        expect(await api.section("nope")).toBeNull();
    });

    it("saves a section, based on the version it read", async () => {
        const { api, fixture } = setup();
        const { data, version } = (await api.section("profile")) as { data: Record<string, unknown>; version: string };
        const result = await api.save("profile", { ...data, name: "grace hopper" }, version);
        expect(result).toEqual({ ok: true, version: "2" });
        expect(fixture.stored("profile")).toMatchObject({ name: "grace hopper" });
    });

    it("keeps a save's warnings when they're a list of { path, message }, and the project sends none otherwise", async () => {
        const { api, fixture } = setup();
        const { data, version } = (await api.section("events")) as { data: Events; version: string };
        const photos = data.stagePhotos.map((p, i) => (i === 1 ? { ...p, caption: "tbd" } : p));
        const warned = await api.save("events", { ...data, stagePhotos: photos }, version);
        expect(warned).toEqual({
            ok: true,
            version: "2",
            warnings: [{ path: "stagePhotos.1.caption", message: expect.stringMatching(/placeholder/) }],
        });
        expect((fixture.stored("events") as Events).stagePhotos[1].caption).toBe("tbd");
        expect(await api.save("events", data, "2")).toEqual({ ok: true, version: "3" });
    });

    it("drops warnings that aren't a list of { path, message }, and the save still succeeds", async () => {
        for (const warnings of [
            "check it",
            [{ path: "name" }],
            [{ path: 1, message: "x" }],
            { path: "a", message: "b" },
        ]) {
            const fixture = createFixtureProject({ secrets: [SECRET] });
            const api = projectApi(project, {
                env,
                fetch: async (input, init) => {
                    const res = await fixture.handle(new Request(input as string, init));
                    if (init?.method !== "PUT") return res;
                    return Response.json({ ...((await res.json()) as object), warnings }, { status: res.status });
                },
            });
            const { data, version } = (await api.section("profile")) as { data: object; version: string };
            expect(await api.save("profile", { ...data, name: "grace hopper" }, version)).toEqual({
                ok: true,
                version: "2",
            });
            expect(fixture.stored("profile")).toMatchObject({ name: "grace hopper" });
        }
    });

    it("passes on the project's refusals: a stale save and an invalid one", async () => {
        const { api, fixture } = setup();
        const { data } = (await api.section("profile")) as { data: Record<string, unknown> };
        const stale = await api.save("profile", { ...data, name: "someone" }, "0");
        expect(stale).toMatchObject({ ok: false, message: expect.stringMatching(/saved somewhere else/) });
        const invalid = await api.save("profile", { ...data, name: "" }, "1");
        expect(invalid).toEqual({
            ok: false,
            message: "Some fields need fixing. Nothing was saved.",
            fieldErrors: [{ path: "name", message: "Required" }],
        });
        expect(fixture.stored("profile")).toMatchObject({ name: "ada lovelace" });
    });

    it("pages through revisions with a signed query, and restores one", async () => {
        const { api, fixture } = setup();
        let version = "1";
        for (const name of ["one", "two", "three"]) {
            const data = { ...(fixture.stored("profile") as object), name };
            version = ((await api.save("profile", data, version)) as { version: string }).version;
        }
        const first = await api.revisions("profile", { limit: 2, offset: 0 });
        expect(first?.revisions.map((r) => (r.data as { name: string }).name)).toEqual(["two", "one"]);
        expect(first?.hasOlder).toBe(true);
        expect(fixture.received.at(-1)).toEqual({
            method: "GET",
            path: "/sections/profile/revisions?limit=2&offset=0",
            signed: true,
        });
        const second = await api.revisions("profile", { limit: 2, offset: 2 });
        expect(second?.revisions.map((r) => (r.data as { name: string }).name)).toEqual(["ada lovelace"]);
        expect(second?.hasOlder).toBe(false);

        expect(await api.restore("profile", first!.revisions[1].id)).toEqual({ ok: true });
        expect(fixture.stored("profile")).toMatchObject({ name: "one" });
        expect(await api.restore("profile", 999)).toMatchObject({ ok: false, message: "That revision doesn't exist." });
        expect(await api.revisions("nope", { limit: 2, offset: 0 })).toBeNull();
    });

    it("forwards a multipart upload signed over its exact bytes", async () => {
        const { api, fixture } = setup();
        const form = new FormData();
        form.set("kind", "resume");
        form.set("file", new File(["%PDF-1.4 fixture"], "r.pdf", { type: "application/pdf" }));
        const multipart = new Request("http://localhost/", { method: "POST", body: form });
        const bytes = new Uint8Array(await multipart.arrayBuffer());
        const answer = await api.upload(bytes, multipart.headers.get("Content-Type")!);
        expect(answer.status).toBe(200);
        const { url } = answer.body as { url: string };
        expect(url).toMatch(/^\/uploads\/resume\/[0-9a-f-]{36}\.pdf$/);
        expect(fixture.file(url.slice("/uploads/".length))?.type).toBe("application/pdf");
    });

    it("forwards a Blob client-token request and passes on the answer", async () => {
        const { api } = setup({ uploadMode: "blob" });
        const pathname = "photos/0b6a2f5e-3c1d-4e8f-9a7b-1c2d3e4f5a6b.png";
        const ok = await api.uploadToken(
            JSON.stringify({ type: "blob.generate-client-token", payload: { pathname, clientPayload: "photo" } }),
        );
        expect(ok).toEqual({
            status: 200,
            body: { type: "blob.generate-client-token", clientToken: `fixture-token:${pathname}` },
        });
        const refused = await api.uploadToken(
            JSON.stringify({
                type: "blob.generate-client-token",
                payload: { pathname: "x.html", clientPayload: "photo" },
            }),
        );
        expect(refused).toEqual({ status: 400, body: { ok: false, message: "Unexpected upload", fieldErrors: [] } });
    });
});

describe("a project's reports", () => {
    /** The fixture's manifest with one change, answered as the project would. */
    const manifestWith = async (change: (body: Record<string, unknown>) => void) => {
        const body = structuredClone(await setup().api.manifest()) as unknown as Record<string, unknown>;
        change(body);
        return projectApi(project, { env, fetch: async () => Response.json(body) }).manifest();
    };
    const reports = (body: Record<string, unknown>) => body.reports as Record<string, unknown>[];

    /** A client whose project answers `page` for every report. */
    const answering = (page: unknown, status = 200) =>
        projectApi(project, { env, fetch: async () => Response.json(page, { status }) });

    it("are listed from the manifest", async () => {
        const { api } = setup();
        expect((await api.manifest()).reports.map((r) => r.key)).toEqual(["activity", "summary", "empty", "broken"]);
    });

    it("read as an empty list when the manifest has none", async () => {
        const manifest = await manifestWith((body) => delete body.reports);
        expect(manifest.reports).toEqual([]);
        expect(manifest.sections.map((s) => s.key)).toEqual(["profile", "products", "events", "panels", "jobs"]);
    });

    it("make the manifest invalid when one is malformed", async () => {
        const invalid = async (change: (body: Record<string, unknown>) => void) =>
            (await unavailable(manifestWith(change))).reason;
        // A key that isn't lowercase words and digits joined by dashes.
        for (const key of ["All tabs", "all_tabs", "-all", "all--tabs", "all-", "", "../x"]) {
            expect(await invalid((body) => (reports(body)[0].key = key)), key).toBe("invalid");
        }
        expect(await invalid((body) => delete reports(body)[0].title)).toBe("invalid");
        expect(await invalid((body) => (reports(body)[0].description = 3))).toBe("invalid");
        expect(await invalid((body) => (body.reports = { activity: {} }))).toBe("invalid");
        // The same key twice: two reports behind one page.
        expect(await invalid((body) => (reports(body)[1].key = "activity"))).toBe("invalid");
    });

    it("make a section keyed like the reports page invalid", async () => {
        const error = await unavailable(
            manifestWith((body) => ((body.sections as Record<string, unknown>[])[0].key = "reports")),
        );
        expect(error.reason).toBe("invalid");
    });

    it("are read a page at a time with a signed query", async () => {
        const { api, fixture } = setup();
        const first = await api.report("activity", { limit: 20, offset: 0 });
        expect(fixture.received.at(-1)).toEqual({
            method: "GET",
            path: "/reports/activity?limit=20&offset=0",
            signed: true,
        });
        expect(first?.stats).toEqual([
            { label: "Entries", value: "45", hint: "+3 in 7 days" },
            { label: "Odd", value: "23" },
            { label: "Even", value: "22" },
        ]);
        expect(first?.table?.columns.map((c) => c.label)).toEqual(["Entry", "Kind", "Count"]);
        expect(first?.table?.rows[0]).toEqual([
            { text: "Entry 1", href: "http://localhost:3301/entries/1" },
            "Odd",
            "3",
        ]);
        expect(first?.table?.hasMore).toBe(true);
        const last = await api.report("activity", { limit: 20, offset: 40 });
        expect(last?.table?.rows.map((r) => r[0])).toEqual([
            "Entry 41",
            "Entry 42",
            "Entry 43",
            "Entry 44",
            "Entry 45",
        ]);
        expect(last?.table?.hasMore).toBe(false);
        expect(await api.report("summary", { limit: 20, offset: 0 })).toMatchObject({ table: null });
        expect((await api.report("empty", { limit: 20, offset: 0 }))?.table?.rows).toEqual([]);
    });

    it("answer null for a report the project doesn't have", async () => {
        const { api } = setup();
        expect(await api.report("nope", { limit: 20, offset: 0 })).toBeNull();
    });

    it("make the project invalid when a page isn't a report", async () => {
        const columns = [{ label: "Tab" }, { label: "Total", align: "end" }];
        const table = (t: Record<string, unknown>) => ({
            stats: [],
            table: { columns, rows: [], hasMore: false, ...t },
        });
        const malformed: [string, unknown][] = [
            ["a figure without a value", { stats: [{ label: "Accounts" }], table: null }],
            ["a figure whose value is a number", { stats: [{ label: "Accounts", value: 3 }], table: null }],
            ["a hint that isn't text", { stats: [{ label: "A", value: "1", hint: 2 }], table: null }],
            ["a figure's report that isn't text", { stats: [{ label: "A", value: "1", report: 2 }], table: null }],
            ["no figures", { table: null }],
            ["no table at all", { stats: [] }],
            ["a column without a label", table({ columns: [{ align: "end" }] })],
            ["a column aligned somewhere else", table({ columns: [{ label: "Tab", align: "center" }] })],
            ["no hasMore", table({ hasMore: undefined })],
            ["a short row", table({ rows: [["Cottage"]] })],
            ["a long row", table({ rows: [["Cottage", "$1", "extra"]] })],
            ["a row that isn't a list", table({ rows: ["Cottage"] })],
            ["a cell that's a number", table({ rows: [["Cottage", 12]] })],
            ["a link without an address", table({ rows: [[{ text: "Cottage" }, "$1"]] })],
            ["a link without text", table({ rows: [[{ href: "https://tab.example/e/1" }, "$1"]] })],
        ];
        for (const [name, page] of malformed) {
            const error = await unavailable(answering(page).report("tabs", { limit: 20, offset: 0 }));
            expect(error.reason, name).toBe("invalid");
        }
        const failed = await unavailable(answering({ ok: false }, 400).report("tabs", { limit: 20, offset: 0 }));
        expect(failed.reason).toBe("invalid");
        const { api } = setup();
        expect((await unavailable(api.report("broken", { limit: 20, offset: 0 }))).reason).toBe("invalid");
    });

    it("accept a good page from any project, links and all", async () => {
        const page = {
            stats: [
                { label: "Accounts", value: "1,204", hint: "+31 in 7 days", report: "accounts" },
                { label: "Payments", value: "86" },
            ],
            table: {
                columns: [
                    { label: "Tab", align: "start" },
                    { label: "Total", align: "end" },
                ],
                rows: [[{ text: "Cottage", href: "https://tab.example/e/abc123" }, "$1,240.00"]],
                hasMore: false,
            },
        };
        expect(await answering(page).report("tabs", { limit: 20, offset: 0 })).toEqual(page);
    });

    it("make a project that stops answering unreachable", async () => {
        const api = projectApi(project, {
            env,
            fetch: async () => {
                throw new TypeError("fetch failed");
            },
        });
        expect((await unavailable(api.report("activity", { limit: 20, offset: 0 }))).reason).toBe("unreachable");
    });

    it("are refused to a caller without the project's secret", async () => {
        const { api, fixture } = setup({ secrets: ["another-secret"] });
        expect((await unavailable(api.report("activity", { limit: 20, offset: 0 }))).reason).toBe("unauthorized");
        expect(fixture.received.at(-1)).toMatchObject({ path: "/reports/activity?limit=20&offset=0", signed: false });
    });

    it("are listed by a project that only reports", async () => {
        const manifest = await setup({ reportsOnly: true }).api.manifest();
        expect(manifest).toMatchObject({ sections: [], flags: [], uploads: {} });
        expect(manifest.reports).toHaveLength(4);
    });
});
