import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { isUnavailable, loadProject, projectHref, readFrom } from "@/lib/load-project";
import { ownerOrSignIn } from "../../../../_owner";
import { pageTitle } from "../../title";
import { Unavailable } from "../../Unavailable";
import { findFlagged } from "./find";

type Props = { params: Promise<{ project: string; flag: string }> };

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
    const { project, flag } = await params;
    return { title: await pageTitle(project, { flag }) };
};

const load = async ({ params }: Props) => {
    const { project, flag } = await params;
    await ownerOrSignIn(projectHref(project, "flags", flag));
    const loaded = await loadProject(project);
    if (!loaded) notFound();
    if (!loaded.available) return loaded;
    const info = loaded.manifest.flags.find((f) => f.key === flag);
    if (!info) notFound();
    return { project, loaded, info };
};

/** Every object in every section of the project marked with the flag, linked to its checkbox in the editor. */
const FlaggedList = async (props: Props) => {
    const found = await load(props);
    if (isUnavailable(found)) return <Unavailable {...found} />;
    const { project, loaded, info } = found;
    const sections = await readFrom(loaded, () =>
        Promise.all(
            loaded.manifest.sections.map(async (s) => ({ ...s, data: (await loaded.api.section(s.key))?.data })),
        ),
    );
    if (isUnavailable(sections)) return <Unavailable {...sections} />;
    const flagged = sections.flatMap((s) => findFlagged(info.key, s.key, s.data));
    if (!flagged.length) return <p>Nothing is marked {info.title.toLowerCase()}.</p>;
    const titles = new Map(sections.map((s) => [s.key, s.title]));
    return (
        <ul className="assumed">
            {flagged.map((f) => (
                <li key={`${f.section}-${f.path.join("-")}`}>
                    <span className="tag">{titles.get(f.section)}</span>{" "}
                    <Link href={`${projectHref(project, f.section)}#f-${[...f.path, info.key].join("-")}`}>
                        {f.label}
                    </Link>
                </li>
            ))}
        </ul>
    );
};

const Heading = async (props: Props) => {
    const found = await load(props);
    if (isUnavailable(found)) return null;
    const { info } = found;
    return (
        <div className="page-head">
            <h1>{info.title}</h1>
            <p>{info.description}</p>
        </div>
    );
};

const FlagPage = ({ params }: Props) => (
    <>
        <Suspense fallback={<h1>Flagged</h1>}>
            <Heading params={params} />
        </Suspense>
        <Suspense fallback={<p>Loading…</p>}>
            <FlaggedList params={params} />
        </Suspense>
    </>
);

export default FlagPage;
