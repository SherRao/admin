/**
 * The projects this panel manages. Each is reached only through its content API at `apiBase`, signed with the secret
 * in the environment variable `secretEnv`. Adding a project means adding it here and setting its secret: no editor
 * code, because the project's manifest describes how it's edited.
 */
export type Project = {
    /** Lowercase letters, digits and dashes: it's the `/p/<id>` part of the panel's URLs. */
    id: string;
    /** What the panel calls the project until its manifest is read, and when it can't be. */
    name: string;
    /** The content API's base URL, without a trailing slash, like `https://sherrao.tech/api/admin/v1`. */
    apiBase: string;
    /** The environment variable holding this project's secret, which must be one of the project's own secrets. */
    secretEnv: string;
};

/** Production's registry. Secrets exist only in the Production environment, so previews register no projects. */
export const REGISTERED: Project[] = [
    {
        id: "site",
        name: "sherrao.tech",
        apiBase: "https://sherrao.tech/api/admin/v1",
        secretEnv: "PROJECT_SITE_SECRET",
    },
    {
        id: "recipes",
        name: "recipes",
        apiBase: "https://recipes.sherrao.tech/api/admin/v1",
        secretEnv: "PROJECT_RECIPES_SECRET",
    },
    {
        id: "tab",
        name: "Tab",
        apiBase: "https://tab.sherrao.tech/api/admin/v1",
        secretEnv: "PROJECT_TAB_SECRET",
    },
];

const isLocalHost = (host: string) => host === "localhost" || host === "127.0.0.1" || host === "[::1]";

/** Why a registry entry is unusable, or null if it's fine. A secret only ever goes over HTTPS, or to this machine. */
export const projectProblem = (p: unknown): string | null => {
    if (!p || typeof p !== "object") return "not an object";
    const { id, name, apiBase, secretEnv } = p as Record<string, unknown>;
    if (typeof id !== "string" || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) return "id must be lowercase-with-dashes";
    if (typeof name !== "string" || !name.trim()) return `${id}: name is empty`;
    if (typeof secretEnv !== "string" || !/^[A-Z][A-Z0-9_]*$/.test(secretEnv)) {
        return `${id}: secretEnv must be an environment variable name`;
    }
    if (typeof apiBase !== "string") return `${id}: apiBase is missing`;
    let url: URL;
    try {
        url = new URL(apiBase);
    } catch {
        return `${id}: apiBase isn't a URL`;
    }
    if (url.protocol !== "https:" && !(url.protocol === "http:" && isLocalHost(url.hostname))) {
        return `${id}: apiBase must be https (http only for localhost)`;
    }
    if (url.username || url.password || url.search || url.hash || apiBase.endsWith("/")) {
        return `${id}: apiBase must be a plain URL with no trailing slash`;
    }
    return null;
};

/**
 * The registry in use: REGISTERED, or for local development and the tests, the JSON list in ADMIN_PROJECTS (which
 * replaces it, so a local panel never signs requests to production). An invalid list throws rather than guess.
 */
const registry = (env: NodeJS.ProcessEnv): Project[] => {
    if (!env.ADMIN_PROJECTS) return REGISTERED;
    let list: unknown;
    try {
        list = JSON.parse(env.ADMIN_PROJECTS);
    } catch {
        throw new Error("ADMIN_PROJECTS isn't valid JSON");
    }
    if (!Array.isArray(list)) throw new Error("ADMIN_PROJECTS must be a JSON array of projects");
    for (const p of list) {
        const problem = projectProblem(p);
        if (problem) throw new Error(`ADMIN_PROJECTS: ${problem}`);
    }
    return list.map(({ id, name, apiBase, secretEnv }: Project) => ({ id, name, apiBase, secretEnv }));
};

/** The project's secret, or undefined if its variable isn't set. */
export const projectSecret = (project: Project, env: NodeJS.ProcessEnv = process.env) =>
    env[project.secretEnv]?.trim() || undefined;

/** Every registered project with its secret set, in registry order. A project without a secret isn't registered. */
export const projects = (env: NodeJS.ProcessEnv = process.env): Project[] => {
    const list = registry(env);
    const ids = new Set(list.map((p) => p.id));
    if (ids.size !== list.length) throw new Error("Two projects share an id");
    return list.filter((p) => projectSecret(p, env));
};

/** The registered project with this id, if there is one. */
export const findProject = (id: string, env: NodeJS.ProcessEnv = process.env) => projects(env).find((p) => p.id === id);
