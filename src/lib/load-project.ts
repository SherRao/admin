import { cache } from "react";
import { findProject } from "./projects";
import { projectApi } from "./project-api";
import { requireOwner } from "./require-owner";

/**
 * A registered project with its client and manifest, or null if no project has this id. Read once per request, however
 * many parts of the page ask. Only for the owner: it checks the session itself, so nothing about a project is read for
 * anyone else. Throws ProjectUnavailableError if the project can't be used.
 */
export const loadProject = cache(async (id: string) => {
    await requireOwner();
    const project = findProject(id);
    if (!project) return null;
    const api = projectApi(project);
    return { project, api, manifest: await api.manifest() };
});

export type LoadedProject = NonNullable<Awaited<ReturnType<typeof loadProject>>>;

/** A section's layout in a loaded project's manifest, if it has one. */
export const sectionLayout = (loaded: LoadedProject, key: string) =>
    loaded.manifest.sections.find((s) => s.key === key);

/** The URL of a page in a project: `/p/<project>`, or `/p/<project>/<rest...>`. */
export const projectHref = (project: string, ...rest: string[]) =>
    ["/p", project, ...rest].map((part, i) => (i === 0 ? part : encodeURIComponent(part))).join("/");
