import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
    resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
    // An empty app has no unit tests yet; CI still runs the suite.
    test: { include: ["tests/unit/**/*.test.ts"], passWithNoTests: true },
});
