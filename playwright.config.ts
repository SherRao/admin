import { defineConfig, devices } from "@playwright/test";

// Runs against the production build, like the deployed app.
export default defineConfig({
    testDir: "tests/e2e",
    fullyParallel: true,
    retries: process.env.CI ? 2 : 0,
    reporter: "list",
    webServer: [
        {
            command: "pnpm start --port 3211",
            url: "http://localhost:3211",
            reuseExistingServer: !process.env.CI,
            timeout: 120_000,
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
