import Link from "next/link";
import { Suspense } from "react";
import { loadProject, projectHref } from "@/lib/load-project";
import { projects, type Project } from "@/lib/projects";
import { ownerOrSignIn } from "./_owner";
import { Unavailable } from "./p/[project]/Unavailable";

export const metadata = { title: "Projects" };

/** One project: a link to it and its sections, or why it's unavailable. A slow project doesn't hold up the rest. */
const ProjectCard = async ({ id }: { id: string }) => {
    const loaded = await loadProject(id);
    if (!loaded) return null;
    if (!loaded.available) return <Unavailable {...loaded} heading="h2" />;
    return (
        <>
            <h2>
                <Link href={projectHref(id)}>{loaded.manifest.project.name}</Link>
            </h2>
            <p>{loaded.manifest.sections.map((s) => s.title).join(", ")}</p>
        </>
    );
};

const ProjectList = ({ list }: { list: Project[] }) =>
    list.length === 0 ? (
        <p>No projects are registered here. A project needs its secret set to be registered.</p>
    ) : (
        <ul className="sections">
            {list.map((p) => (
                <li key={p.id}>
                    <Suspense
                        fallback={
                            <>
                                <h2>{p.name}</h2>
                                <p>Loading…</p>
                            </>
                        }
                    >
                        <ProjectCard id={p.id} />
                    </Suspense>
                </li>
            ))}
        </ul>
    );

const Overview = async () => {
    const session = await ownerOrSignIn("/");
    return (
        <>
            <p className="lede">
                Signed in as {session.user?.name ?? "the owner"}. Edits go live on each project&apos;s next page load.
            </p>
            <ProjectList list={projects()} />
        </>
    );
};

const Home = () => (
    <>
        <h1>Projects</h1>
        <Suspense fallback={<p>Loading…</p>}>
            <Overview />
        </Suspense>
    </>
);

export default Home;
