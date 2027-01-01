"use server";

import { redirect } from "next/navigation";
import type { Rejection, SaveResult, SectionSaveResult } from "@sherrao/admin-contract";
import { signOut } from "@/auth";
import { projectHref } from "@/lib/load-project";
import { NotOwnerError } from "@/lib/owner";
import { ProjectUnavailableError, projectApi } from "@/lib/project-api";
import { findProject } from "@/lib/projects";
import { requireOwner } from "@/lib/require-owner";

const reject = (message: string): Rejection => ({ ok: false, message, fieldErrors: [] });

/** A refusal if there's no owner session, or null if there is. Every action checks this itself. */
const ownerRefusal = async (): Promise<Rejection | null> => {
    try {
        await requireOwner();
    } catch (error) {
        if (error instanceof NotOwnerError) return reject(error.message);
        throw error;
    }
    return null;
};

/**
 * Runs a change against a registered project for the owner: a refusal if there's no owner session, no such project,
 * or the project is unavailable (down, refusing the signature, or on an unsupported contract). Otherwise the
 * project's own answer, including its refusals.
 */
const change = async <T extends SaveResult>(
    projectId: unknown,
    run: (api: ReturnType<typeof projectApi>) => Promise<T>,
) => {
    const refused = await ownerRefusal();
    if (refused) return refused;
    const project = typeof projectId === "string" ? findProject(projectId) : undefined;
    if (!project) return reject("That project isn't registered with this panel.");
    const api = projectApi(project);
    try {
        // Only a project the panel can edit takes changes: one on another contract version could read them otherwise.
        await api.manifest();
        return await run(api);
    } catch (error) {
        if (error instanceof ProjectUnavailableError) return reject(`${error.message} Nothing was saved.`);
        throw error;
    }
};

/**
 * Saves one section of a project from its editor, based on the version it loaded. The project validates it, refuses
 * a save based on an old version, and makes a success live on its next page load.
 */
export const saveSection = async (
    project: string,
    key: string,
    data: unknown,
    version: string | null,
): Promise<SectionSaveResult> => {
    if (typeof key !== "string" || !(typeof version === "string" || version === null)) {
        return reject("That save wasn't understood. Nothing was saved.");
    }
    return change(project, (api) => api.save(key, data, version));
};

/** The Restore button on a revisions page. */
export const restoreRevision = async (project: string, key: string, revisionId: number) => {
    const result =
        typeof key === "string" && Number.isSafeInteger(revisionId)
            ? await change(project, (api) => api.restore(key, revisionId))
            : reject("That restore wasn't understood. Nothing was restored.");
    const query = result.ok ? `restored=${revisionId}` : `error=${encodeURIComponent(result.message)}`;
    redirect(`${projectHref(String(project), String(key), "revisions")}?${query}`);
};

/** Signing out lands on the home page, which sends the browser on to sign-in. */
export const signOutOwner = async () => {
    await signOut({ redirectTo: "/" });
};
