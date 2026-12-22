import { loadProject, sectionLayout } from "@/lib/load-project";
import { NotOwnerError } from "@/lib/owner";

/**
 * A page's title: the section's (or the flag's, or the report's) title and the project's name, from its manifest.
 * Only for the owner; anyone else gets the plain default. A real fault (a broken registry, a bug here) is left to fail the page.
 */
export const pageTitle = async (
    project: string,
    page?: { section?: string; flag?: string; report?: string; suffix?: string },
) => {
    try {
        const loaded = await loadProject(project);
        if (!loaded) return "Not found";
        if (!loaded.available) return `${loaded.project.name} (unavailable)`;
        const name = loaded.manifest.project.name;
        const title = page?.section
            ? sectionLayout(loaded, page.section)?.title
            : page?.flag
              ? loaded.manifest.flags.find((f) => f.key === page.flag)?.title
              : page?.report
                ? loaded.manifest.reports.find((r) => r.key === page.report)?.title
                : undefined;
        if (page && !title) return "Not found";
        return [title && `${title}${page?.suffix ?? ""}`, name].filter(Boolean).join(" · ");
    } catch (error) {
        if (error instanceof NotOwnerError) return "admin";
        throw error;
    }
};
