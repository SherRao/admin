import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFixtureProject, type FixtureOptions, type FixtureProject } from "../fixture-project/project";

const auth = vi.fn();
vi.mock("@/auth", () => ({ auth: () => auth() }));

const { POST } = await import("@/app/p/[project]/upload/route");

const SECRET = "relay-test-secret";
const OWNER = { user: { name: "owner", githubId: "4242" } };
const PDF = "%PDF-1.4\n%%EOF\n";
const PATHNAME = "photos/0b6a2f5e-3c1d-4e8f-9a7b-1c2d3e4f5a6b.png";

let fixture: FixtureProject;
let reachable = true;

/** Points the panel at one fixture project, reached through a stubbed fetch. */
const useFixture = (options: Partial<FixtureOptions>) => {
    fixture = createFixtureProject({ secrets: [SECRET], ...options });
};

const relay = (body: BodyInit, contentType?: string, project = "fixture") =>
    POST(
        new Request(`http://admin.test/p/${project}/upload`, {
            method: "POST",
            body,
            headers: contentType ? { "Content-Type": contentType } : {},
        }),
        { params: Promise.resolve({ project }) },
    );

const multipart = (kind: string, file: File) => {
    const form = new FormData();
    form.set("kind", kind);
    form.set("file", file);
    return form;
};

const tokenRequest = (pathname: string, kind = "photo") =>
    JSON.stringify({
        type: "blob.generate-client-token",
        payload: { pathname, clientPayload: kind, multipart: false },
    });

describe("the upload relay", () => {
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
        auth.mockReset().mockResolvedValue(OWNER);
        reachable = true;
        useFixture({});
        vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => {
            if (!reachable) throw new TypeError("fetch failed");
            return fixture.handle(new Request(input, init));
        });
    });
    afterEach(() => {
        vi.unstubAllEnvs();
        vi.unstubAllGlobals();
    });

    it("refuses anyone but the owner, before anything reaches the project", async () => {
        auth.mockResolvedValue(null);
        const res = await relay(multipart("resume", new File([PDF], "r.pdf", { type: "application/pdf" })));
        expect(res.status).toBe(401);
        expect(await res.json()).toEqual({ error: "Sign in as the owner to do this" });
        auth.mockResolvedValue({ user: { githubId: "999" } });
        expect((await relay(tokenRequest(PATHNAME), "application/json")).status).toBe(401);
        expect(fixture.received).toEqual([]);
    });

    it("refuses a project that isn't registered", async () => {
        const res = await relay(tokenRequest(PATHNAME), "application/json", "elsewhere");
        expect(res.status).toBe(404);
        expect((await res.json()).error).toMatch(/isn't registered/);
    });

    it("forwards a multipart upload, signed, and answers the project's URL", async () => {
        const res = await relay(multipart("resume", new File([PDF], "r.pdf", { type: "application/pdf" })));
        expect(res.status).toBe(200);
        const { url } = await res.json();
        expect(url).toMatch(/^\/uploads\/resume\/[0-9a-f-]{36}\.pdf$/);
        expect(fixture.received).toEqual([
            { method: "GET", path: "/manifest", signed: true },
            { method: "POST", path: "/uploads", signed: true },
        ]);
    });

    it("turns the project's refusal into the { error } the upload button reads", async () => {
        const res = await relay(multipart("resume", new File(["hello"], "fake.pdf", { type: "application/pdf" })));
        expect(res.status).toBe(400);
        expect(await res.json()).toEqual({ error: "The resume must be a PDF." });
    });

    it("forwards a Blob client-token request and passes the project's token on unchanged", async () => {
        useFixture({ uploadMode: "blob" });
        const res = await relay(tokenRequest(PATHNAME), "application/json");
        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({
            type: "blob.generate-client-token",
            clientToken: `fixture-token:${PATHNAME}`,
        });
        expect(fixture.received).toEqual([
            { method: "GET", path: "/manifest", signed: true },
            { method: "POST", path: "/uploads/token", signed: true },
        ]);
    });

    it("turns a refused token request into { error }", async () => {
        useFixture({ uploadMode: "blob" });
        const res = await relay(tokenRequest("photos/evil.html"), "application/json");
        expect(res.status).toBe(400);
        expect(await res.json()).toEqual({ error: "Unexpected upload" });
    });

    it("passes on a read-only project's 503 with its reason", async () => {
        useFixture({ saving: { enabled: false, reason: "Saving is off on this deployment." } });
        const res = await relay(multipart("resume", new File([PDF], "r.pdf", { type: "application/pdf" })));
        expect(res.status).toBe(503);
        expect(await res.json()).toEqual({ error: "Saving is off on this deployment." });
    });

    it("answers 502 when the project can't be used", async () => {
        reachable = false;
        const down = await relay(tokenRequest(PATHNAME), "application/json");
        expect(down.status).toBe(502);
        expect((await down.json()).error).toBe("Fixture site didn't answer. It may be down; try again later.");
        reachable = true;
        useFixture({ secrets: ["a-different-secret"] });
        const refused = await relay(tokenRequest(PATHNAME), "application/json");
        expect(refused.status).toBe(502);
        expect((await refused.json()).error).toMatch(/refused this panel's signature/);
    });

    it("forwards nothing to a project on a contract version the panel doesn't support", async () => {
        useFixture({ contract: 2 });
        const res = await relay(multipart("resume", new File([PDF], "r.pdf", { type: "application/pdf" })));
        expect(res.status).toBe(502);
        expect((await res.json()).error).toBe("Fixture site uses content contract 2, and this panel supports 1.");
        expect(fixture.received).toEqual([{ method: "GET", path: "/manifest", signed: true }]);
    });

    it("refuses a file bigger than any kind the project accepts, before forwarding it", async () => {
        // The fixture's largest kind takes 10 MB, so an 11 MB file can't be one of them.
        const huge = new File([new Uint8Array(11 * 1024 * 1024)], "huge.pdf", { type: "application/pdf" });
        const res = await relay(multipart("resume", huge));
        expect(res.status).toBe(413);
        expect(await res.json()).toEqual({ error: "That file is larger than the 10 MB this project accepts." });
        expect(fixture.received).toEqual([{ method: "GET", path: "/manifest", signed: true }]);
    });

    it("stops reading an undeclared body once it's too big, rather than holding it all", async () => {
        let cancelled = false;
        const endless = new ReadableStream<Uint8Array>({
            pull: (controller) => controller.enqueue(new Uint8Array(1024 * 1024)),
            cancel: () => {
                cancelled = true;
            },
        });
        const res = await POST(
            new Request("http://admin.test/p/fixture/upload", {
                method: "POST",
                body: endless,
                headers: { "Content-Type": "multipart/form-data; boundary=x" },
                duplex: "half",
            } as RequestInit),
            { params: Promise.resolve({ project: "fixture" }) },
        );
        expect(res.status).toBe(413);
        expect(cancelled).toBe(true);
        expect(fixture.received).toEqual([{ method: "GET", path: "/manifest", signed: true }]);
    });

    it("refuses a token request too big to be one", async () => {
        const res = await relay(JSON.stringify({ payload: "x".repeat(17 * 1024) }), "application/json");
        expect(res.status).toBe(413);
        expect(await res.json()).toEqual({ error: "That upload request is too large." });
        expect(fixture.received).toEqual([{ method: "GET", path: "/manifest", signed: true }]);
    });

    it("refuses anything but a token request or a multipart form", async () => {
        const res = await relay("hello", "text/plain");
        expect(res.status).toBe(415);
        expect(fixture.received).toEqual([]);
    });
});
