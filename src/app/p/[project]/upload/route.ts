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
 */
const fail = (status: number, error: string) =>
    Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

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
        await api.manifest();
        answer = isToken
            ? await api.uploadToken(await request.text())
            : await api.upload(new Uint8Array(await request.arrayBuffer()), type);
    } catch (error) {
        if (error instanceof ProjectUnavailableError) return fail(502, error.message);
        throw error;
    }
    if (isRejection(answer.body)) return fail(answer.status >= 400 ? answer.status : 502, answer.body.message);
    if (answer.status !== 200) return fail(502, `${project.name} answered the upload with HTTP ${answer.status}.`);
    return Response.json(answer.body, { headers: { "Cache-Control": "no-store" } });
};
