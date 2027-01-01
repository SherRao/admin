import { randomUUID } from "node:crypto";
import {
    CONTRACT_VERSION,
    SIGNATURE_HEADER,
    TIMESTAMP_HEADER,
    verify,
    type FieldError,
    type Manifest,
    type ReportCell,
    type ReportInfo,
    type ReportPage,
    type RevisionEntry,
    type UploadMode,
} from "../../packages/admin-contract/src/index.ts";
import { LAYOUT, problems, seed, UPLOADS, warnings } from "./content.ts";

/**
 * A project that implements content contract v1 in memory, for the admin's tests: the same endpoints, statuses and
 * refusals as the site's /api/admin/v1, over made-up content (./content.ts). Nothing here is used by the app itself.
 *
 * Besides the contract, it serves what a site would serve publicly (uploaded files and the stage photos), and two
 * test-only routes: `POST /__fixture/reset` puts the content back as it started, and `POST /__fixture/store` stores a
 * section without checking it.
 */
export type FixtureOptions = {
    /** The secrets it accepts, like the site's ADMIN_API_SECRETS. */
    secrets: string[];
    name?: string;
    /** The contract version its manifest reports. */
    contract?: number;
    /** Where it says its public site is. Defaults to the origin it's asked on. */
    origin?: string;
    /** Whether saves are allowed, and if not, why. */
    saving?: Manifest["saving"];
    uploadMode?: UploadMode;
    /** No sections, flags or uploads: a project that only reports, like Tab. */
    reportsOnly?: boolean;
};

export const API_PREFIX = "/api/admin/v1";

export const STALE_MESSAGE =
    "This section was saved somewhere else (another tab or window) after you opened it. Nothing was saved. Copy " +
    "anything you need, then reload the page to edit the latest version.";

// A 1x1 PNG, served for every stage photo, so previews have something to load.
const PNG = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
    "base64",
);

type Stored = { data: unknown; version: number };

/** The reports every fixture declares. `broken` answers something that isn't a report page. */
export const REPORTS: ReportInfo[] = [
    { key: "activity", title: "Activity", description: "Every entry, with figures for the whole site." },
    { key: "summary", title: "Summary", description: "Figures only, one opening the activity report." },
    { key: "empty", title: "Empty", description: "A table with no rows yet." },
    { key: "broken", title: "Broken", description: "Answers something that isn't a report." },
];

/** How many rows the activity report's table has: enough for three pages of 20. */
export const ACTIVITY_ROWS = 45;

/**
 * Row `n` (from 1) of the activity report. Row 1 links on the project's origin, row 2 off it, and row 3 to a script,
 * so the panel's link rule can be seen at work; the rest are text.
 */
const activityRow = (n: number, origin: string): ReportCell[] => {
    const text = `Entry ${n}`;
    const entry: ReportCell =
        n === 1
            ? { text, href: `${origin}/entries/1` }
            : n === 2
              ? { text, href: "https://elsewhere.example/entries/2" }
              : n === 3
                ? { text, href: "javascript:alert(1)" }
                : text;
    return [entry, n % 2 ? "Odd" : "Even", (n * 3).toLocaleString("en-CA")];
};

/** A whole number from a query parameter, within bounds, or `fallback` if it's missing or not a number. */
const whole = (v: string | null, fallback: number, max: number) => {
    const n = v === null || v === "" ? NaN : Math.floor(Number(v));
    return Number.isNaN(n) ? fallback : Math.min(Math.max(0, n), max);
};

/** `limit` and `offset` from a paged request, as a site would read them. */
const paging = (url: URL) => ({
    limit: Math.max(1, whole(url.searchParams.get("limit"), 20, 100)),
    offset: whole(url.searchParams.get("offset"), 0, Number.MAX_SAFE_INTEGER),
});

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const refuse = (status: number, message: string, fieldErrors: FieldError[] = []) =>
    json({ ok: false, message, fieldErrors }, status);

export const createFixtureProject = (options: FixtureOptions) => {
    const {
        secrets,
        name = "Fixture site",
        contract = CONTRACT_VERSION,
        saving = { enabled: true },
        uploadMode = "local",
        reportsOnly = false,
    } = options;
    const layout = reportsOnly ? {} : LAYOUT;
    let sections = new Map<string, Stored>();
    let revisions: (RevisionEntry & { key: string })[] = [];
    let nextRevision = 1;
    const files = new Map<string, { type: string; bytes: Uint8Array<ArrayBuffer> }>();
    /** Every request the fixture received, for tests that check what the panel sent. */
    const received: { method: string; path: string; signed: boolean }[] = [];

    const reset = () => {
        sections = new Map(Object.entries(seed()).map(([key, data]) => [key, { data, version: 1 }]));
        revisions = [];
        nextRevision = 1;
        files.clear();
    };
    reset();

    const store = (key: string, data: unknown) => {
        const current = sections.get(key);
        if (current) {
            revisions.unshift({ id: nextRevision++, key, createdAt: new Date().toISOString(), data: current.data });
        }
        const version = (current?.version ?? 0) + 1;
        sections.set(key, { data: structuredClone(data), version });
        return String(version);
    };

    const readOnly = () => (saving.enabled ? null : refuse(503, saving.reason));

    const api = async (request: Request, path: string, body: Uint8Array<ArrayBuffer>): Promise<Response> => {
        const url = new URL(request.url);
        const method = request.method;
        const origin = options.origin ?? url.origin;
        if (method === "GET" && path === "/manifest") {
            return json({
                contract,
                project: { name, origin },
                sections: Object.entries(layout).map(([key, section]) => ({ key, ...section })),
                uploads: reportsOnly ? {} : UPLOADS,
                flags: reportsOnly
                    ? []
                    : [
                          {
                              key: "assumed",
                              title: "Assumed facts",
                              description:
                                  "Facts marked “assumed” (not confirmed yet). Confirm them, then clear the mark.",
                          },
                      ],
                saving,
                uploadMode,
                reports: REPORTS,
            } satisfies Manifest);
        }

        const report = /^\/reports\/([^/]+)$/.exec(path);
        if (report && method === "GET") {
            const key = decodeURIComponent(report[1]);
            const { limit, offset } = paging(url);
            const stats = [
                { label: "Entries", value: ACTIVITY_ROWS.toLocaleString("en-CA"), hint: "+3 in 7 days" },
                { label: "Odd", value: String(Math.ceil(ACTIVITY_ROWS / 2)) },
                { label: "Even", value: String(Math.floor(ACTIVITY_ROWS / 2)) },
            ];
            const columns = [{ label: "Entry" }, { label: "Kind" }, { label: "Count", align: "end" as const }];
            if (key === "activity") {
                const rows = Array.from({ length: ACTIVITY_ROWS }, (_, i) => activityRow(i + 1, origin));
                return json({
                    stats,
                    table: { columns, rows: rows.slice(offset, offset + limit), hasMore: offset + limit < rows.length },
                } satisfies ReportPage);
            }
            if (key === "summary") {
                // Each names a report: one that's declared, one that isn't, and this one. Only the first is a link.
                const named = ["activity", "nope", "summary"];
                return json({
                    stats: stats.map((s, i) => ({ ...s, report: named[i] })),
                    table: null,
                } satisfies ReportPage);
            }
            if (key === "empty") return json({ stats: [], table: { columns, rows: [], hasMore: false } });
            if (key === "broken") return json({ stats: [{ label: "Entries" }], table: null });
            return refuse(404, `Unknown report "${key}"`);
        }

        if (method === "POST" && path === "/uploads/token") {
            if (readOnly()) return readOnly()!;
            if (uploadMode !== "blob") return refuse(503, "This fixture has no Blob store. Upload with POST /uploads.");
            const upload = parse(body) as { type?: string; payload?: { pathname?: string; clientPayload?: string } };
            const kind = upload?.payload?.clientPayload;
            const rule = kind === "resume" || kind === "photo" ? UPLOADS[kind] : undefined;
            const pattern =
                rule && new RegExp(`^${rule.prefix}/[0-9a-f-]{36}\\.(${Object.values(rule.extensions).join("|")})$`);
            if (upload?.type !== "blob.generate-client-token" || !pattern?.test(upload.payload?.pathname ?? "")) {
                return refuse(400, "Unexpected upload");
            }
            return json({
                type: "blob.generate-client-token",
                clientToken: `fixture-token:${upload.payload!.pathname}`,
            });
        }

        if (method === "POST" && path === "/uploads") {
            if (readOnly()) return readOnly()!;
            if (uploadMode !== "local") return refuse(503, "This fixture stores uploads in Blob.");
            let form: FormData;
            try {
                form = await new Response(body, {
                    headers: { "Content-Type": request.headers.get("Content-Type") ?? "" },
                }).formData();
            } catch {
                return refuse(400, "Send a multipart form with a kind and a file.");
            }
            const kind = form.get("kind");
            const file = form.get("file");
            if ((kind !== "resume" && kind !== "photo") || !(file instanceof File)) {
                return refuse(400, "Send a kind and a file.");
            }
            const rule = UPLOADS[kind];
            if (!rule.types.includes(file.type)) return refuse(400, rule.wrongType);
            if (file.size > rule.maxBytes) return refuse(400, "That file is too big.");
            if (file.size === 0) return refuse(400, "That file is empty.");
            const bytes = new Uint8Array(await file.arrayBuffer());
            if (kind === "resume" && new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") {
                return refuse(400, rule.wrongType);
            }
            const pathname = `${rule.prefix}/${randomUUID()}.${rule.extensions[file.type]}`;
            files.set(pathname, { type: file.type, bytes });
            return json({ url: `/uploads/${pathname}` });
        }

        const match = /^\/sections\/([^/]+)(\/revisions(?:\/([^/]+)\/restore)?)?$/.exec(path);
        if (!match) return refuse(404, "Not found");
        const key = decodeURIComponent(match[1]);
        if (!(key in layout)) return refuse(404, `Unknown section "${key}"`);
        const [, , revisionsPart, revisionId] = match;

        if (!revisionsPart && method === "GET") {
            const current = sections.get(key);
            if (!current) return json({ data: null, issues: [], missing: true, version: null });
            return json({
                data: current.data,
                issues: problems(key, current.data),
                missing: false,
                version: String(current.version),
            });
        }

        if (!revisionsPart && method === "PUT") {
            if (readOnly()) return readOnly()!;
            const save = parse(body) as { data?: unknown; version?: unknown } | undefined;
            if (!save || !("data" in save) || !(typeof save.version === "string" || save.version === null)) {
                return refuse(422, "Send the section as { data, version }. Nothing was saved.");
            }
            const fieldErrors = problems(key, save.data);
            if (fieldErrors.length) return refuse(422, "Some fields need fixing. Nothing was saved.", fieldErrors);
            const current = sections.get(key);
            if ((current ? String(current.version) : null) !== save.version) return refuse(409, STALE_MESSAGE);
            const warned = warnings(key, save.data);
            return json({ ok: true, version: store(key, save.data), ...(warned.length && { warnings: warned }) });
        }

        if (revisionsPart && !revisionId && method === "GET") {
            const { limit, offset } = paging(url);
            const listed = revisions.filter((r) => r.key === key).slice(offset, offset + limit + 1);
            return json({
                current: sections.get(key)?.data ?? null,
                revisions: listed.slice(0, limit).map(({ id, createdAt, data }) => ({ id, createdAt, data })),
                hasOlder: listed.length > limit,
            });
        }

        if (revisionId && method === "POST") {
            if (readOnly()) return readOnly()!;
            const revision = /^\d{1,15}$/.test(revisionId)
                ? revisions.find((r) => r.id === Number(revisionId) && r.key === key)
                : undefined;
            if (!revision) return refuse(404, "That revision doesn't exist.");
            if (problems(key, revision.data).length) {
                return refuse(422, "That revision doesn't fit the current content schema, so it can't be restored.");
            }
            store(key, revision.data);
            return json({ ok: true });
        }

        return refuse(405, "Method not allowed");
    };

    /** Answers one request, like the site would: the content API signed, the public files not. */
    const handle = async (request: Request): Promise<Response> => {
        const url = new URL(request.url);
        if (request.method === "POST" && url.pathname === "/__fixture/reset") {
            reset();
            return json({ ok: true });
        }
        if (request.method === "POST" && url.pathname === "/__fixture/store") {
            // Test-only: stores a section as given, without its checks (`data: null` removes it), like content that
            // was valid under an older schema, or a section never saved.
            const { key, data } = (await request.json()) as { key: string; data: unknown };
            if (data === null) sections.delete(key);
            else store(key, data);
            return json({ ok: true });
        }
        if (request.method === "GET" && url.pathname.startsWith("/uploads/")) {
            const file = files.get(url.pathname.slice("/uploads/".length));
            if (!file) return new Response("Not found", { status: 404 });
            return new Response(file.bytes, {
                headers: { "Content-Type": file.type, "X-Content-Type-Options": "nosniff" },
            });
        }
        if (request.method === "GET" && /^\/events\/[\w-]+\.jpg$/.test(url.pathname)) {
            return new Response(PNG, { headers: { "Content-Type": "image/png" } });
        }
        if (!url.pathname.startsWith(`${API_PREFIX}/`)) return new Response("Not found", { status: 404 });

        const body = new Uint8Array(await request.arrayBuffer());
        const signed = verify({
            secrets,
            method: request.method,
            url: request.url,
            body,
            timestamp: request.headers.get(TIMESTAMP_HEADER),
            signature: request.headers.get(SIGNATURE_HEADER),
        });
        const path = url.pathname.slice(API_PREFIX.length);
        received.push({ method: request.method, path: `${path}${url.search}`, signed });
        if (!signed) return refuse(401, "Unauthorized");
        return api(request, path, body);
    };

    return {
        handle,
        reset,
        received,
        /** The stored content of a section, as the project has it. */
        stored: (key: string) => structuredClone(sections.get(key)?.data),
        file: (pathname: string) => files.get(pathname),
    };
};

const parse = (body: Uint8Array): unknown => {
    try {
        return JSON.parse(new TextDecoder().decode(body));
    } catch {
        return undefined;
    }
};

export type FixtureProject = ReturnType<typeof createFixtureProject>;
