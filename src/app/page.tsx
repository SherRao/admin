import Link from "next/link";
import { Suspense } from "react";
import { loadProject, projectHref } from "@/lib/load-project";
import { projects } from "@/lib/projects";
import { ownerOrSignIn } from "./_owner";

export const metadata = { title: "Projects" };

const Overview = async () => {
    const session = await ownerOrSignIn("/");
    const loaded = await Promise.all(projects().map((p) => loadProject(p.id)));
    return (
        <>
            <p className="lede">
                Signed in as {session.user?.name ?? "the owner"}. Edits go live on each project&apos;s next page load.
            </p>
            {loaded.length === 0 ? (
                <p>No projects are registered here. A project needs its secret set to be registered.</p>
            ) : (
                <ul className="sections">
                    {loaded.flatMap((p) =>
                        p
                            ? [
                                  <li key={p.project.id}>
                                      <h2>
                                          <Link href={projectHref(p.project.id)}>{p.manifest.project.name}</Link>
                                      </h2>
                                      <p>{p.manifest.sections.map((s) => s.title).join(", ")}</p>
                                  </li>,
                              ]
                            : [],
                    )}
                </ul>
            )}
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
