import Link from "next/link";

/** An unknown page, project or section, inside the panel's shell. */
const NotFound = () => (
    <div className="page-head">
        <h1>Not found</h1>
        <p>
            There&apos;s no page here. <Link href="/">Back to the projects</Link>.
        </p>
    </div>
);

export default NotFound;
