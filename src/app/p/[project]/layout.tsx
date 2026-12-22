import { notFound } from "next/navigation";
import { Suspense } from "react";
import { loadProject, projectHref } from "@/lib/load-project";
import { ownerOrSignIn } from "../../_owner";
import { NavLink } from "./NavLink";

type Props = { children: React.ReactNode; params: Promise<{ project: string }> };

/** A project's navigation: its name, its sections, flags and reports, and its public site, from its manifest. */
const ProjectNav = async ({ params }: Pick<Props, "params">) => {
    const { project } = await params;
    await ownerOrSignIn(projectHref(project));
    const loaded = await loadProject(project);
    if (!loaded) notFound();
    // An unavailable project's pages say why; there's nothing to navigate to.
    if (!loaded.available) return null;
    const { manifest } = loaded;
    return (
        <nav aria-label="Project" className="project-nav">
            <NavLink href={projectHref(project)} className="project-name" exact>
                {manifest.project.name}
            </NavLink>
            <ul>
                {manifest.sections.map((s) => (
                    <li key={s.key}>
                        <NavLink href={projectHref(project, s.key)}>{s.title}</NavLink>
                    </li>
                ))}
                {manifest.flags.map((f) => (
                    <li key={f.key}>
                        <NavLink href={projectHref(project, "flags", f.key)}>{f.title}</NavLink>
                    </li>
                ))}
                {manifest.reports.map((r) => (
                    <li key={`report-${r.key}`}>
                        <NavLink href={projectHref(project, "reports", r.key)}>{r.title}</NavLink>
                    </li>
                ))}
                <li className="view-site">
                    <a href={manifest.project.origin} target="_blank" rel="noopener noreferrer">
                        View site<span className="sr-only"> (opens in a new tab)</span>
                    </a>
                </li>
            </ul>
        </nav>
    );
};

const ProjectLayout = ({ children, params }: Props) => (
    <div className="project-shell">
        {/* The fallback holds the sidebar's column, so the page doesn't shift when the manifest arrives. */}
        <Suspense fallback={<div className="project-nav" />}>
            <ProjectNav params={params} />
        </Suspense>
        <div className="project-content">{children}</div>
    </div>
);

export default ProjectLayout;
