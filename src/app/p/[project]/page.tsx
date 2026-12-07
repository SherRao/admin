import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { loadProject, projectHref } from "@/lib/load-project";
import { ownerOrSignIn } from "../../_owner";
import { pageTitle } from "./title";
import { Unavailable } from "./Unavailable";

type Props = { params: Promise<{ project: string }> };

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => ({
    title: await pageTitle((await params).project),
});

const Overview = async ({ params }: Props) => {
    const { project } = await params;
    await ownerOrSignIn(projectHref(project));
    const loaded = await loadProject(project);
    if (!loaded) notFound();
    if (!loaded.available) return <Unavailable {...loaded} />;
    const { manifest } = loaded;
    return (
        <>
            <h1>{manifest.project.name}</h1>
            <p className="lede">
                Edits go live on the next page load; every save keeps the previous version, which you can restore from
                the section&apos;s history.
            </p>
            <ul className="sections">
                {manifest.sections.map((s) => (
                    <li key={s.key}>
                        <h2>
                            <Link href={projectHref(project, s.key)}>{s.title}</Link>
                        </h2>
                        <p>{s.description}</p>
                        <Link href={projectHref(project, s.key, "revisions")}>
                            History<span className="sr-only"> of {s.title}</span>
                        </Link>
                    </li>
                ))}
                {manifest.flags.map((f) => (
                    <li key={f.key}>
                        <h2>
                            <Link href={projectHref(project, "flags", f.key)}>{f.title}</Link>
                        </h2>
                        <p>{f.description}</p>
                    </li>
                ))}
            </ul>
        </>
    );
};

const ProjectPage = ({ params }: Props) => (
    <Suspense fallback={<p>Loading…</p>}>
        <Overview params={params} />
    </Suspense>
);

export default ProjectPage;
