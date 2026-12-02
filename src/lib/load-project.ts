import { cache } from "react";
import { findProject, type Project } from "./projects";
import { projectApi, ProjectUnavailableError, type UnavailableReason } from "./project-api";
import { requireOwner } from "./require-owner";

export type AvailableProject = {
    available: true;
    project: Project;
    api: ReturnType<typeof projectApi>;
    manifest: Awaited<ReturnType<ReturnType<typeof projectApi>["manifest"]>>;
};

/** A project that can't be edited right now, and why: the panel shows it, but offers no editor. */
export type UnavailableProject = { available: false; project: Project; reason: UnavailableReason; message: string };

export type LoadedProject = AvailableProject | UnavailableProject;

const unavailable = (project: Project, error: ProjectUnavailableError): UnavailableProject => ({
    available: false,
    project,
    reason: error.reason,
    message: error.message,
});

/**
 * A registered project with its client and manifest, or why it can't be used: it's down, it refuses this panel's
 * signature, or it speaks a contract version this panel doesn't. Null if no project has this id. Read once per
 * request, however many parts of the page ask. Only for the owner: it checks the session itself, so nothing about a
 * project is read for anyone else.
 */
export const loadProject = cache(async (id: string): Promise<LoadedProject | null> => {
    await requireOwner();
    const project = findProject(id);
    if (!project) return null;
    const api = projectApi(project);
    try {
        return { available: true, project, api, manifest: await api.manifest() };
    } catch (error) {
        if (error instanceof ProjectUnavailableError) return unavailable(project, error);
        throw error;
    }
});

/**
 * Runs a read against an available project. If the project stops answering (or answers something else) between its
 * manifest and this read, it's shown as unavailable like any other.
 */
export const readFrom = async <T>(
    loaded: AvailableProject,
    read: () => Promise<T>,
): Promise<T | UnavailableProject> => {
    try {
        return await read();
    } catch (error) {
        if (error instanceof ProjectUnavailableError) return unavailable(loaded.project, error);
        throw error;
    }
};

export const isUnavailable = (v: unknown): v is UnavailableProject =>
    typeof v === "object" && v !== null && (v as { available?: unknown }).available === false;

/** A section's layout in a loaded project's manifest, if it has one. */
export const sectionLayout = (loaded: AvailableProject, key: string) =>
    loaded.manifest.sections.find((s) => s.key === key);

/** The URL of a page in a project: `/p/<project>`, or `/p/<project>/<rest...>`. */
export const projectHref = (project: string, ...rest: string[]) =>
    ["/p", project, ...rest].map((part, i) => (i === 0 ? part : encodeURIComponent(part))).join("/");
