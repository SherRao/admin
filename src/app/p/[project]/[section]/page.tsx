import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SectionEditor } from "@/editor/SectionEditor";
import { isUnavailable, loadProject, projectHref, readFrom, sectionLayout } from "@/lib/load-project";
import { ownerOrSignIn } from "../../../_owner";
import { pageTitle } from "../title";
import { Unavailable } from "../Unavailable";

type Props = { params: Promise<{ project: string; section: string }> };

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
    const { project, section } = await params;
    return { title: await pageTitle(project, { section }) };
};

/** The section's layout in the project's manifest, for the owner, why the project is unavailable, or a 404. */
const load = async ({ params }: Props) => {
    const { project, section } = await params;
    await ownerOrSignIn(projectHref(project, section));
    const loaded = await loadProject(project);
    if (!loaded) notFound();
    if (!loaded.available) return loaded;
    const layout = sectionLayout(loaded, section);
    if (!layout) notFound();
    return { project, section, loaded, layout };
};

/**
 * Reads the latest content from the project's store (not its cache), so the form starts from what's saved. A
 * section that fails the project's checks still opens, with the problems shown, so it can be fixed here.
 */
const Editor = async (props: Props) => {
    const found = await load(props);
    if (isUnavailable(found)) return <Unavailable {...found} />;
    const { project, section, loaded, layout } = found;
    const current = await readFrom(loaded, () => loaded.api.section(section));
    if (isUnavailable(current)) return <Unavailable {...current} />;
    if (!current) notFound();
    const { saving, uploadMode, uploads } = loaded.manifest;
    return (
        <SectionEditor
            project={project}
            section={section}
            fields={layout.fields}
            initial={current.data}
            initialIssues={current.issues}
            missing={current.missing}
            version={current.version}
            readOnly={saving.enabled ? undefined : saving.reason}
            uploadMode={uploadMode}
            uploads={uploads}
            origin={loaded.manifest.project.origin}
        />
    );
};

const Heading = async (props: Props) => {
    const found = await load(props);
    // The editor's place says why the project is unavailable, under its own heading.
    if (isUnavailable(found)) return null;
    const { project, section, layout } = found;
    return (
        <div className="page-head">
            <h1>{layout.title}</h1>
            <p>{layout.description}</p>
            <Link href={projectHref(project, section, "revisions")}>History</Link>
        </div>
    );
};

const SectionPage = ({ params }: Props) => (
    <>
        <Suspense fallback={<h1>Section</h1>}>
            <Heading params={params} />
        </Suspense>
        <Suspense fallback={<p>Loading…</p>}>
            <Editor params={params} />
        </Suspense>
    </>
);

export default SectionPage;
