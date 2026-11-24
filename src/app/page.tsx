import { Suspense } from "react";
import { ownerOrSignIn } from "./_owner";

export const metadata = { title: "Projects" };

const Overview = async () => {
    const session = await ownerOrSignIn("/");
    return <p className="lede">Signed in as {session.user?.name ?? "the owner"}.</p>;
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
