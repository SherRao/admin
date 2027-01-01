import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
    resolve: {
        alias: {
            "@": path.resolve(import.meta.dirname, "src"),
            "@sherrao/admin-contract": path.resolve(import.meta.dirname, "packages/admin-contract/src/index.ts"),
        },
    },
    test: { include: ["tests/unit/**/*.test.ts"], setupFiles: ["tests/unit/setup.ts"] },
});
