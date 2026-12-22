import { expect, type APIRequestContext } from "@playwright/test";
import { sign } from "../../src/lib/admin-contract";

/**
 * The fixture projects the panel manages in the end-to-end tests: in-memory content API servers
 * (tests/fixture-project), each with its own secret. Not real secrets: they're only ever used here.
 */
export const FIXTURES = {
    fixture: { name: "Fixture site", port: 3301, secretEnv: "PROJECT_FIXTURE_SECRET", secret: "playwright-fixture" },
    second: { name: "Second site", port: 3302, secretEnv: "PROJECT_SECOND_SECRET", secret: "playwright-second" },
} as const;

export type FixtureId = keyof typeof FIXTURES;

/**
 * A fixture project with reports and nothing to edit (no sections, flags or uploads), like Tab. Kept out of FIXTURES,
 * whose tests edit sections.
 */
export const REPORTS_ONLY = {
    id: "reports",
    name: "Reports site",
    port: 3304,
    secretEnv: "PROJECT_REPORTS_SECRET",
    secret: "playwright-reports",
} as const;

/**
 * Registered projects the panel can't edit: one on contract 2 (a fixture server that reports it), one that's down
 * (nothing listens on its port), and one whose secret the project doesn't accept (the first fixture, signed wrongly).
 */
export const UNAVAILABLE = {
    newer: {
        name: "Newer site",
        apiBase: "http://localhost:3303/api/admin/v1",
        secretEnv: "PROJECT_NEWER_SECRET",
        secret: "playwright-newer",
        reason: "Newer site uses content contract 2, and this panel supports 1.",
    },
    down: {
        name: "Down site",
        apiBase: "http://localhost:3309/api/admin/v1",
        secretEnv: "PROJECT_DOWN_SECRET",
        secret: "playwright-down",
        reason: "Down site didn't answer. It may be down; try again later.",
    },
    locked: {
        name: "Locked site",
        apiBase: "http://localhost:3301/api/admin/v1",
        secretEnv: "PROJECT_LOCKED_SECRET",
        secret: "not-the-fixture-secret",
        reason: "Locked site refused this panel's signature. Its secret here must be one of the project's ADMIN_API_SECRETS.",
    },
} as const;

export const origin = (id: FixtureId) => `http://localhost:${FIXTURES[id].port}`;

/** The panel's environment: its registry (ADMIN_PROJECTS) and each project's secret. */
export const TEST_PROJECTS_ENV = {
    ADMIN_PROJECTS: JSON.stringify([
        ...Object.entries(FIXTURES).map(([id, f]) => ({
            id,
            name: f.name,
            apiBase: `${origin(id as FixtureId)}/api/admin/v1`,
            secretEnv: f.secretEnv,
        })),
        {
            id: REPORTS_ONLY.id,
            name: REPORTS_ONLY.name,
            apiBase: `http://localhost:${REPORTS_ONLY.port}/api/admin/v1`,
            secretEnv: REPORTS_ONLY.secretEnv,
        },
        ...Object.entries(UNAVAILABLE).map(([id, { name, apiBase, secretEnv }]) => ({ id, name, apiBase, secretEnv })),
    ]),
    ...Object.fromEntries(
        [...Object.values(FIXTURES), REPORTS_ONLY, ...Object.values(UNAVAILABLE)].map((f) => [f.secretEnv, f.secret]),
    ),
};

const server = (port: number, env: Record<string, string>) => ({
    command: "pnpm fixture",
    url: `http://localhost:${port}/events/stage-1.jpg`,
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
    env: { FIXTURE_PORT: String(port), ...env },
});

/** The web servers for the fixture projects, the reports-only one, and the one on contract 2. */
export const fixtureServers = () => [
    ...Object.values(FIXTURES).map((f) => server(f.port, { FIXTURE_SECRETS: f.secret, FIXTURE_NAME: f.name })),
    server(REPORTS_ONLY.port, {
        FIXTURE_SECRETS: REPORTS_ONLY.secret,
        FIXTURE_NAME: REPORTS_ONLY.name,
        FIXTURE_REPORTS_ONLY: "1",
    }),
    server(3303, {
        FIXTURE_SECRETS: UNAVAILABLE.newer.secret,
        FIXTURE_NAME: UNAVAILABLE.newer.name,
        FIXTURE_CONTRACT: "2",
    }),
];

/** Puts every fixture project's content back as it started. */
export const resetFixtures = async (request: APIRequestContext) => {
    for (const id of Object.keys(FIXTURES) as FixtureId[]) {
        expect((await request.post(`${origin(id)}/__fixture/reset`)).ok()).toBe(true);
    }
};

/** Stores a section in a fixture project without its checks, or removes it (`null`). */
export const storeUnchecked = async (
    request: APIRequestContext,
    key: string,
    data: unknown,
    id: FixtureId = "fixture",
) => {
    expect((await request.post(`${origin(id)}/__fixture/store`, { data: { key, data } })).ok()).toBe(true);
};

/** A section as the project stores it, read through its content API like the panel would. */
export const stored = async <T = Record<string, unknown>>(
    request: APIRequestContext,
    key: string,
    id: FixtureId = "fixture",
): Promise<T> => {
    const url = `${origin(id)}/api/admin/v1/sections/${key}`;
    const res = await request.get(url, { headers: sign({ secret: FIXTURES[id].secret, method: "GET", url }) });
    expect(res.status()).toBe(200);
    return (await res.json()).data as T;
};
