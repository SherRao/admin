import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { loadProject, projectHref } from "@/lib/load-project";
import { ownerOrSignIn } from "../../_owner";

type Props = { children: React.ReactNode; params: Promise<{ project: string }> };

/** A project's navigation: its name, its sections and its flags, from its manifest. */
const ProjectNav = async ({ params }: Pick<Props, "params">) => {
    const { project } = await params;
    await ownerOrSignIn(projectHref(project));
    const loaded = await loadProject(project);
    if (!loaded) notFound();
    const { manifest } = loaded;
    return (
        <nav aria-label="Project" className="project-nav">
            <Link href={projectHref(project)} className="project-name">
                {manifest.project.name}
            </Link>
            <ul>
                {manifest.sections.map((s) => (
                    <li key={s.key}>
                        <Link href={projectHref(project, s.key)}>{s.title}</Link>
                    </li>
                ))}
                {manifest.flags.map((f) => (
                    <li key={f.key}>
                        <Link href={projectHref(project, "flags", f.key)}>{f.title}</Link>
                    </li>
                ))}
            </ul>
        </nav>
    );
};

const ProjectLayout = ({ children, params }: Props) => (
    <>
        <Suspense fallback={null}>
            <ProjectNav params={params} />
        </Suspense>
        {children}
    </>
);

export default ProjectLayout;
