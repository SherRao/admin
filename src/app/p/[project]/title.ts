import { loadProject, sectionLayout } from "@/lib/load-project";

/**
 * A page's title: the section's (or the flag's) title and the project's name, from its manifest. Only for the owner;
 * anyone else, or a project that can't be read, gets the plain default.
 */
export const pageTitle = async (project: string, page?: { section?: string; flag?: string; suffix?: string }) => {
    try {
        const loaded = await loadProject(project);
        if (!loaded) return "Not found";
        if (!loaded.available) return `${loaded.project.name} (unavailable)`;
        const name = loaded.manifest.project.name;
        const title = page?.section
            ? sectionLayout(loaded, page.section)?.title
            : page?.flag
              ? loaded.manifest.flags.find((f) => f.key === page.flag)?.title
              : undefined;
        if (page && !title) return "Not found";
        return [title && `${title}${page?.suffix ?? ""}`, name].filter(Boolean).join(" · ");
    } catch {
        return "admin";
    }
};
