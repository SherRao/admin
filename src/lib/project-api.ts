import {
    CONTRACT_VERSION,
    sign,
    type Body,
    type FieldError,
    type Manifest,
    type Rejection,
    type ReportInfo,
    type ReportPage,
    type RevisionsPage,
    type SaveResult,
    type SectionRead,
    type SectionSaveResult,
} from "@sherrao/admin-contract";
import { projectSecret, type Project } from "./projects";

/** The contract versions this panel can edit. A project reporting any other is shown as unavailable. */
export const SUPPORTED_CONTRACTS: readonly number[] = [CONTRACT_VERSION];

/** How long the panel waits for a project's API, in ms. A project that takes longer is unavailable for now. */
export const API_TIMEOUT = 10_000;

/**
 * Why a project can't be edited right now: it didn't answer, it refused this panel's signature, it speaks a contract
 * version this panel doesn't, or it answered something that isn't the contract.
 */
export type UnavailableReason = "unreachable" | "unauthorized" | "unsupported" | "invalid";

export class ProjectUnavailableError extends Error {
    readonly reason: UnavailableReason;
    constructor(reason: UnavailableReason, message: string) {
        super(message);
        this.name = "ProjectUnavailableError";
        this.reason = reason;
    }
}

const unavailable = (project: Project, reason: UnavailableReason, detail?: string) => {
    const messages: Record<UnavailableReason, string> = {
        unreachable: `${project.name} didn't answer. It may be down; try again later.`,
        unauthorized: `${project.name} refused this panel's signature. Its secret here must be one of the project's ADMIN_API_SECRETS.`,
        unsupported: `${project.name} uses content contract ${detail}, and this panel supports ${SUPPORTED_CONTRACTS.join(", ")}.`,
        invalid: `${project.name} sent an answer this panel can't read${detail ? ` (${detail})` : ""}.`,
    };
    return new ProjectUnavailableError(reason, messages[reason]);
};

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

export const isRejection = (v: unknown): v is Rejection =>
    isObject(v) && v.ok === false && typeof v.message === "string" && Array.isArray(v.fieldErrors);

const isFieldErrors = (v: unknown): v is FieldError[] =>
    Array.isArray(v) && v.every((e) => isObject(e) && typeof e.path === "string" && typeof e.message === "string");

const httpOrigin = (value: unknown) => {
    if (typeof value !== "string") return null;
    try {
        const url = new URL(value);
        return url.protocol === "https:" || url.protocol === "http:" ? url.origin : null;
    } catch {
        return null;
    }
};

const isString = (v: unknown): v is string => typeof v === "string";

/** A select's or variant's options: whatever it holds, every option needs a label to show. */
const isOptions = (v: unknown) =>
    Array.isArray(v) &&
    v.every((o) => isObject(o) && isString(o.label) && (isString(o.value) || typeof o.value === "number"));

const isFields = (v: unknown): boolean => Array.isArray(v) && v.every(isLayoutField);

/**
 * Whether a field is one the editor can draw. Only the parts the editor reads for that kind are checked; a kind this
 * panel doesn't know is left alone, because the editor draws nothing for it. So a project can add a kind (as the
 * contract did with multiselect and point) before the panel copies the contract again, and a field the editor would
 * crash on is reported as "invalid" instead.
 */
const isLayoutField = (v: unknown): boolean => {
    if (!isObject(v) || !isString(v.key) || !isString(v.kind)) return false;
    const label = isString(v.label);
    switch (v.kind) {
        case "group":
            return label && isFields(v.fields);
        case "list":
            // Adding an item copies `empty`, then focuses the first of `fields`.
            return (
                label &&
                isString(v.item) &&
                isString(v.summary) &&
                isObject(v.empty) &&
                isFields(v.fields) &&
                (v.fields as unknown[]).length > 0
            );
        case "strings":
            return label && isString(v.item);
        case "select":
            return label && isOptions(v.options);
        case "multiselect":
            // The checkboxes read each option's value and label.
            return label && isOptions(v.options);
        case "point":
            // The control resolves the image's URL from this dot path.
            return label && isString(v.image);
        case "variant": {
            const options = v.options;
            const optional = v.optional === undefined || (isObject(v.optional) && isString(v.optional.label));
            // Choosing a shape copies its `empty`, then draws its fields.
            return (
                label &&
                optional &&
                isOptions(options) &&
                (options as unknown[]).every((o) => isObject(o) && isFields(o.fields) && isObject(o.empty))
            );
        }
        case "placeholder":
            return label && (v.extra === undefined || isFields(v.extra));
        case "text":
        case "slug":
        case "number":
        case "checkbox":
        case "upload":
            return label;
        default:
            return true;
    }
};

/** What the upload button reads from a kind's rules: its types, its size ceiling and its file name. */
const isUploadRules = (v: unknown) =>
    isObject(v) &&
    Array.isArray(v.types) &&
    v.types.every(isString) &&
    isString(v.accept) &&
    typeof v.maxBytes === "number" &&
    Number.isFinite(v.maxBytes) &&
    v.maxBytes > 0 &&
    isString(v.prefix) &&
    isObject(v.extensions) &&
    Object.values(v.extensions).every(isString) &&
    isString(v.wrongType);

const isSectionLayout = (v: unknown) =>
    isObject(v) && isString(v.key) && isString(v.title) && isString(v.description) && isFields(v.fields);

const isFlag = (v: unknown) => isObject(v) && isString(v.key) && isString(v.title) && isString(v.description);

/** A report's key: lowercase letters and digits, in words joined by single dashes. It's a segment of a page's URL. */
const REPORT_KEY = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const isReportInfo = (v: unknown) =>
    isObject(v) && isString(v.key) && REPORT_KEY.test(v.key) && isString(v.title) && isString(v.description);

/** A manifest's reports: left out, or a list with each key once, since each key names a page. */
const isReports = (v: unknown) =>
    v === undefined ||
    (Array.isArray(v) && v.every(isReportInfo) && new Set(v.map((r: ReportInfo) => r.key)).size === v.length);

const isReportStat = (v: unknown) =>
    isObject(v) &&
    isString(v.label) &&
    isString(v.value) &&
    (v.hint === undefined || isString(v.hint)) &&
    (v.report === undefined || isString(v.report));

const isReportCell = (v: unknown) => isString(v) || (isObject(v) && isString(v.text) && isString(v.href));

const isReportColumn = (v: unknown) =>
    isObject(v) && isString(v.label) && (v.align === undefined || v.align === "start" || v.align === "end");

/** A report's table, if it has one: its headings, and rows with one cell under each. */
const isReportTable = (v: unknown) =>
    v === null ||
    (isObject(v) &&
        Array.isArray(v.columns) &&
        v.columns.every(isReportColumn) &&
        typeof v.hasMore === "boolean" &&
        Array.isArray(v.rows) &&
        v.rows.every(
            (row) => Array.isArray(row) && row.length === (v.columns as unknown[]).length && row.every(isReportCell),
        ));

/** A page of a report, checked down to every value the report page shows. */
const isReportPage = (v: unknown): v is ReportPage =>
    isObject(v) && Array.isArray(v.stats) && v.stats.every(isReportStat) && isReportTable(v.table);

/** A disabled save is shown with its reason, so a reason is required when saving is off. */
const isSaving = (v: unknown) => isObject(v) && (v.enabled === true || (v.enabled === false && isString(v.reason)));

/** A manifest as the panel reads it: its reports are always a list, empty when the project has none. */
type ReadManifest = Manifest & { reports: ReportInfo[] };

/**
 * The manifest, checked enough that the panel can rely on its shape, with the origin reduced to just an origin. A
 * section keyed `reports` is refused: the reports pages' own segment would hide its editor.
 */
const readManifest = (project: Project, body: unknown): ReadManifest => {
    if (!isObject(body) || typeof body.contract !== "number") throw unavailable(project, "invalid", "no contract");
    if (!SUPPORTED_CONTRACTS.includes(body.contract)) throw unavailable(project, "unsupported", String(body.contract));
    const origin = httpOrigin(isObject(body.project) ? body.project.origin : undefined);
    const ok =
        isObject(body.project) &&
        isString(body.project.name) &&
        origin &&
        Array.isArray(body.sections) &&
        body.sections.every(isSectionLayout) &&
        body.sections.every((s: { key: string }) => s.key !== "reports") &&
        isObject(body.uploads) &&
        Object.values(body.uploads).every(isUploadRules) &&
        Array.isArray(body.flags) &&
        body.flags.every(isFlag) &&
        isSaving(body.saving) &&
        (body.uploadMode === "blob" || body.uploadMode === "local" || body.uploadMode === "off") &&
        isReports(body.reports);
    if (!ok) throw unavailable(project, "invalid", "malformed manifest");
    const manifest = body as Manifest;
    return { ...manifest, project: { ...manifest.project, origin }, reports: manifest.reports ?? [] };
};

type Options = {
    fetch?: typeof fetch;
    env?: NodeJS.ProcessEnv;
    timeout?: number;
};

/** A raw answer from the project, for the upload relay, which passes it on. */
export type RawAnswer = { status: number; body: unknown };

/**
 * A client for one project's content API. Every request is signed with the project's secret and never cached.
 * Reads throw ProjectUnavailableError when the project can't be used; saves and restores answer the project's own
 * result, including its refusals (`{ ok: false, message, fieldErrors }`), which the editor shows as they are.
 */
export const projectApi = (project: Project, { fetch: send = fetch, env = process.env, timeout }: Options = {}) => {
    const request = async (
        method: "GET" | "PUT" | "POST",
        path: string,
        body?: Body,
        contentType?: string,
    ): Promise<RawAnswer> => {
        const secret = projectSecret(project, env);
        if (!secret) throw unavailable(project, "unauthorized");
        const url = `${project.apiBase}${path}`;
        let res: Response;
        try {
            res = await send(url, {
                method,
                headers: {
                    ...sign({ secret, method, url, body }),
                    ...(contentType && { "Content-Type": contentType }),
                },
                body: body as BodyInit | undefined,
                cache: "no-store",
                // A redirect would send the signed request somewhere it wasn't signed for.
                redirect: "manual",
                signal: AbortSignal.timeout(timeout ?? API_TIMEOUT),
            });
        } catch {
            throw unavailable(project, "unreachable");
        }
        if (res.status === 401) throw unavailable(project, "unauthorized");
        const text = await res.text();
        try {
            return { status: res.status, body: JSON.parse(text) };
        } catch {
            throw res.status >= 500
                ? unavailable(project, "unreachable")
                : unavailable(project, "invalid", `HTTP ${res.status}`);
        }
    };

    const sectionPath = (key: string) => `/sections/${encodeURIComponent(key)}`;

    /** A save or restore's result: a success, or the project's refusal as it sent it. */
    const change = <T extends { ok: true }>(answer: RawAnswer, isOk: (body: Record<string, unknown>) => boolean) => {
        if (answer.status === 200 && isObject(answer.body) && answer.body.ok === true && isOk(answer.body)) {
            // Warnings are shown beside fields, so only a list of { path, message } is kept. Anything else is
            // dropped: the save itself still went through.
            const { warnings, ...rest } = answer.body;
            return (isFieldErrors(warnings) ? { ...rest, warnings } : rest) as T;
        }
        if (isRejection(answer.body)) return answer.body;
        throw unavailable(project, "invalid", `HTTP ${answer.status}`);
    };

    return {
        project,

        manifest: async (): Promise<ReadManifest> => {
            const { status, body } = await request("GET", "/manifest");
            if (status !== 200) throw unavailable(project, "invalid", `HTTP ${status}`);
            return readManifest(project, body);
        },

        /** The section as stored, or null if the project has no such section. */
        section: async (key: string): Promise<SectionRead | null> => {
            const { status, body } = await request("GET", sectionPath(key));
            if (status === 404) return null;
            if (status !== 200 || !isObject(body) || typeof body.missing !== "boolean") {
                throw unavailable(project, "invalid", `HTTP ${status}`);
            }
            return body as SectionRead;
        },

        save: async (key: string, data: unknown, version: string | null): Promise<SectionSaveResult> =>
            change(
                await request("PUT", sectionPath(key), JSON.stringify({ data, version }), "application/json"),
                (b) => typeof b.version === "string",
            ),

        /** One page of the section's earlier versions, newest first, or null if there's no such section. */
        revisions: async (key: string, { limit, offset }: { limit: number; offset: number }) => {
            const query = new URLSearchParams({ limit: String(limit), offset: String(offset) });
            const { status, body } = await request("GET", `${sectionPath(key)}/revisions?${query}`);
            if (status === 404) return null;
            if (status !== 200 || !isObject(body) || !Array.isArray(body.revisions)) {
                throw unavailable(project, "invalid", `HTTP ${status}`);
            }
            return body as RevisionsPage;
        },

        /**
         * One page of a report: its figures, and `limit` rows of its table from `offset`. Null if the project has no
         * such report. An answer the report page couldn't show makes the project unavailable as "invalid".
         */
        report: async (
            key: string,
            { limit, offset }: { limit: number; offset: number },
        ): Promise<ReportPage | null> => {
            const query = new URLSearchParams({ limit: String(limit), offset: String(offset) });
            const { status, body } = await request("GET", `/reports/${encodeURIComponent(key)}?${query}`);
            if (status === 404) return null;
            if (status !== 200) throw unavailable(project, "invalid", `HTTP ${status}`);
            if (!isReportPage(body)) throw unavailable(project, "invalid", "malformed report");
            return body;
        },

        restore: async (key: string, id: number): Promise<SaveResult> =>
            change(await request("POST", `${sectionPath(key)}/revisions/${id}/restore`), () => true),

        /** Forwards a Vercel Blob client-token request, as the browser sent it. */
        uploadToken: (body: string) => request("POST", "/uploads/token", body, "application/json"),

        /** Forwards a multipart upload (local fixture mode), as the browser sent it. */
        upload: (body: Uint8Array, contentType: string) => request("POST", "/uploads", body, contentType),
    };
};

export type ProjectApi = ReturnType<typeof projectApi>;
