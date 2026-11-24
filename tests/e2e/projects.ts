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

export const origin = (id: FixtureId) => `http://localhost:${FIXTURES[id].port}`;

/** The panel's environment: its registry (ADMIN_PROJECTS) and each project's secret. */
export const TEST_PROJECTS_ENV = {
    ADMIN_PROJECTS: JSON.stringify(
        Object.entries(FIXTURES).map(([id, f]) => ({
            id,
            name: f.name,
            apiBase: `${origin(id as FixtureId)}/api/admin/v1`,
            secretEnv: f.secretEnv,
        })),
    ),
    ...Object.fromEntries(Object.values(FIXTURES).map((f) => [f.secretEnv, f.secret])),
};

/** The web servers for the fixture projects. */
export const fixtureServers = () =>
    Object.values(FIXTURES).map((f) => ({
        command: "pnpm fixture",
        url: `http://localhost:${f.port}/events/stage-1.jpg`,
        reuseExistingServer: !process.env.CI,
        timeout: 30_000,
        env: { FIXTURE_PORT: String(f.port), FIXTURE_SECRETS: f.secret, FIXTURE_NAME: f.name },
    }));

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
