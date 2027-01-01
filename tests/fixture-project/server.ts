import { createServer } from "node:http";
import type { UploadMode } from "../../packages/admin-contract/src/index.ts";
import { createFixtureProject } from "./project.ts";

/**
 * Serves a fixture project over HTTP, for the end-to-end tests and for running the panel without the site:
 *
 *     FIXTURE_PORT=3301 FIXTURE_SECRETS=dev-secret node tests/fixture-project/server.ts
 *
 * FIXTURE_CONTRACT sets the contract version its manifest reports, FIXTURE_NAME its name, FIXTURE_UPLOAD_MODE its
 * upload mode (local by default), FIXTURE_READ_ONLY a reason saving is off, and FIXTURE_REPORTS_ONLY (any value)
 * drops its sections, flags and uploads, leaving only its reports.
 */
const env = process.env;
const port = Number(env.FIXTURE_PORT ?? 3301);
const project = createFixtureProject({
    secrets: (env.FIXTURE_SECRETS ?? "").split(",").filter(Boolean),
    name: env.FIXTURE_NAME,
    contract: env.FIXTURE_CONTRACT ? Number(env.FIXTURE_CONTRACT) : undefined,
    uploadMode: (env.FIXTURE_UPLOAD_MODE as UploadMode | undefined) ?? "local",
    saving: env.FIXTURE_READ_ONLY ? { enabled: false, reason: env.FIXTURE_READ_ONLY } : { enabled: true },
    reportsOnly: Boolean(env.FIXTURE_REPORTS_ONLY),
});

createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const body = Buffer.concat(chunks);
    const headers = new Headers();
    for (const [name, value] of Object.entries(req.headers)) {
        if (typeof value === "string") headers.set(name, value);
    }
    const request = new Request(`http://${req.headers.host ?? `localhost:${port}`}${req.url}`, {
        method: req.method,
        headers,
        body: req.method === "GET" || req.method === "HEAD" ? undefined : body,
    });
    try {
        const answer = await project.handle(request);
        res.writeHead(answer.status, Object.fromEntries(answer.headers));
        res.end(Buffer.from(await answer.arrayBuffer()));
    } catch (error) {
        console.error(error);
        res.writeHead(500).end();
    }
}).listen(port, "localhost", () => console.log(`fixture project on http://localhost:${port}`));
