import type { Manifest } from "@sherrao/admin-contract";
import { NotOwnerError } from "@/lib/owner";
import { isRejection, ProjectUnavailableError, projectApi } from "@/lib/project-api";
import { findProject } from "@/lib/projects";
import { requireOwner } from "@/lib/require-owner";

/**
 * The editor's uploads for one project. Only the owner gets through; the request is then forwarded, unchanged and
 * signed, to the project, which decides everything about the file:
 *
 * - A Vercel Blob client-token request (JSON, from `upload()` in @vercel/blob/client) goes to the project's
 *   `POST /uploads/token`. The project answers a token for its own Blob store, limited to one path, type and size,
 *   and the browser uploads straight there. The panel never holds the project's storage credentials.
 * - A multipart form (local fixture mode) goes to the project's `POST /uploads`, which answers `{ url }`.
 *
 * A success is passed on as the project sent it. A refusal (`{ ok: false, message, fieldErrors }`) becomes
 * `{ error }` with the project's status, which is what the editor's upload button reads, as it did from the site's
 * own upload route. Uploading doesn't change content: saving the section publishes the URL.
 *
 * A request too big for any of the project's kinds is refused here, and isn't read past the point it's too big. The
 * check is coarse: the kind is inside the form, so the ceiling is the largest kind's, plus room for the form's
 * framing, and the project still checks the file itself.
 */
const fail = (status: number, error: string) =>
    Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

/** Room for a multipart form's boundaries and headers, around the file itself. */
const FORM_HEADROOM = 8 * 1024;

/** A Blob client-token request is a small JSON document, whatever its file. */
const TOKEN_LIMIT = 16 * 1024;

const largestKind = (uploads: Manifest["uploads"]) =>
    Math.max(0, ...Object.values(uploads).map((rule) => rule.maxBytes));

const tooLarge = (bytes: number) =>
    bytes > 0
        ? `That file is larger than the ${+(bytes / 1024 / 1024).toFixed(2)} MB this project accepts.`
        : "This project doesn't accept uploads.";

/**
 * The request's body, or null once it passes `limit` bytes. A declared size over the limit is refused unread, and an
 * undeclared one is read only until it passes the limit, so a body too big is never held whole.
 */
const readCapped = async (request: Request, limit: number): Promise<Uint8Array | null> => {
    if (Number(request.headers.get("Content-Length")) > limit) return null;
    if (!request.body) return new Uint8Array();
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > limit) {
            await reader.cancel();
            return null;
        }
        chunks.push(value);
    }
    const body = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
        body.set(chunk, offset);
        offset += chunk.byteLength;
    }
    return body;
};

export const POST = async (request: Request, { params }: { params: Promise<{ project: string }> }) => {
    try {
        await requireOwner();
    } catch (error) {
        if (error instanceof NotOwnerError) return fail(401, error.message);
        throw error;
    }
    const project = findProject((await params).project);
    if (!project) return fail(404, "That project isn't registered with this panel.");

    const type = request.headers.get("Content-Type") ?? "";
    const isToken = /^application\/json\b/i.test(type);
    if (!isToken && !/^multipart\/form-data\b/i.test(type)) {
        return fail(415, "Send a Blob client-token request or a multipart form with a kind and a file.");
    }
    const api = projectApi(project);
    let answer;
    try {
        // Only to a project the panel can edit: not one on another contract version.
        const manifest = await api.manifest();
        if (isToken) {
            const body = await readCapped(request, TOKEN_LIMIT);
            if (!body) return fail(413, "That upload request is too large.");
            answer = await api.uploadToken(new TextDecoder().decode(body));
        } else {
            const largest = largestKind(manifest.uploads);
            const body = await readCapped(request, largest + FORM_HEADROOM);
            if (!body) return fail(413, tooLarge(largest));
            answer = await api.upload(body, type);
        }
    } catch (error) {
        if (error instanceof ProjectUnavailableError) return fail(502, error.message);
        throw error;
    }
    if (isRejection(answer.body)) return fail(answer.status >= 400 ? answer.status : 502, answer.body.message);
    if (answer.status !== 200) return fail(502, `${project.name} answered the upload with HTTP ${answer.status}.`);
    return Response.json(answer.body, { headers: { "Cache-Control": "no-store" } });
};
