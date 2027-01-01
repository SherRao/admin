import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as source from "@sherrao/admin-contract";

const ROOT = path.resolve(import.meta.dirname, "../..");

/** The build to check. The publish job sets CONTRACT_DIST to the one it's about to publish; otherwise one is made. */
const given = process.env.CONTRACT_DIST;

describe("the contract package's build", () => {
    let dist: string;
    let built: typeof source;

    beforeAll(async () => {
        dist = given ? path.resolve(given) : mkdtempSync(path.join(tmpdir(), "admin-contract-"));
        if (!given) {
            const tsc = path.join(ROOT, "node_modules/typescript/bin/tsc");
            execFileSync(process.execPath, [tsc, "-p", "packages/admin-contract", "--outDir", dist], { cwd: ROOT });
            writeFileSync(path.join(dist, "package.json"), '{"type":"module"}');
        }
        built = await import(pathToFileURL(path.join(dist, "index.js")).href);
    }, 60_000);

    afterAll(() => {
        if (!given) rmSync(dist, { recursive: true, force: true });
    });

    it("exports the same names as the source", () => {
        expect(Object.keys(built).sort()).toEqual(Object.keys(source).sort());
        expect(built.CONTRACT_VERSION).toBe(source.CONTRACT_VERSION);
    });

    // The same vector as admin-contract.test.ts.
    it("signs the known-answer vector, and verifies it", () => {
        const request = {
            method: "PUT",
            url: "https://sherrao.tech/api/admin/v1/sections/profile?dry=1",
            body: '{"data":{"headline":"hi"},"version":"3"}',
            now: 1_767_225_600,
        };
        const signature = "fb57b2040334a2c0cc45ef90cd290ded44bcdf4329c7a09fbe70ea7ac695a62d";
        expect(built.sign({ secret: "known-answer-secret", ...request })).toEqual({
            [source.TIMESTAMP_HEADER]: "1767225600",
            [source.SIGNATURE_HEADER]: signature,
        });
        const check = (secret: string) =>
            built.verify({ secrets: [secret], ...request, timestamp: "1767225600", signature });
        expect(check("known-answer-secret")).toBe(true);
        expect(check("another-secret")).toBe(false);
    });
});
