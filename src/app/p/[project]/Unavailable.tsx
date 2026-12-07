import type { UnavailableProject } from "@/lib/load-project";

/** A project the panel can't edit right now, with the reason. No editor, no save. */
export const Unavailable = ({ project, message, heading = "h1" }: UnavailableProject & { heading?: "h1" | "h2" }) => {
    const Heading = heading;
    return (
        <div className="unavailable">
            <Heading>{project.name}</Heading>
            <p>
                <span className="tag">Unavailable</span> {message}
            </p>
        </div>
    );
};
