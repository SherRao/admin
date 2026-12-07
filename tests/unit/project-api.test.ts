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

const unavailable = async (promise: Promise<unknown>) => {
    const error = await promise.then(
        () => null,
        (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ProjectUnavailableError);
    return error as ProjectUnavailableError;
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
