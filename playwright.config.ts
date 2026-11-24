import { defineConfig, devices } from "@playwright/test";
import { fixtureServers, TEST_PROJECTS_ENV } from "./tests/e2e/projects";
import { TEST_AUTH_ENV } from "./tests/e2e/session";

// Auth uses a test secret; tests sign in with a session cookie made from it (see tests/e2e/session.ts). The panel
// manages fixture projects that implement the content contract in memory (see tests/e2e/projects.ts).
const env = { ...TEST_AUTH_ENV, ...TEST_PROJECTS_ENV };

// Runs against the production build, like the deployed app. The tests change the fixture projects' content, so
// they run one at a time, and each starts from the fixtures' initial content.
export default defineConfig({
    testDir: "tests/e2e",
    fullyParallel: false,
    workers: 1,
    retries: process.env.CI ? 2 : 0,
    reporter: "list",
    webServer: [
        ...fixtureServers(),
        {
            command: "pnpm start --port 3211",
            url: "http://localhost:3211/api/auth/providers",
            reuseExistingServer: !process.env.CI,
            timeout: 120_000,
            env,
        },
    ],
    projects: [
        {
            name: "chromium",
            use: {
                ...devices["Desktop Chrome"],
                viewport: { width: 1440, height: 900 },
                baseURL: "http://localhost:3211",
            },
        },
    ],
});
