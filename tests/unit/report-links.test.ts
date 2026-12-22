import { describe, expect, it } from "vitest";
import { reportHref } from "@/lib/report-links";

const ORIGIN = "https://tab.example";

describe("a report link", () => {
    it("is kept on the project's own origin", () => {
        expect(reportHref("https://tab.example/e/abc123", ORIGIN)).toBe("https://tab.example/e/abc123");
        expect(reportHref("https://tab.example/e/abc123?x=1#top", ORIGIN)).toBe("https://tab.example/e/abc123?x=1#top");
        expect(reportHref("http://localhost:3301/entries/1", "http://localhost:3301")).toBe(
            "http://localhost:3301/entries/1",
        );
    });

    it("is dropped for another origin, including another scheme, port or subdomain", () => {
        expect(reportHref("https://elsewhere.example/x", ORIGIN)).toBeNull();
        expect(reportHref("http://tab.example/e/abc123", ORIGIN)).toBeNull();
        expect(reportHref("https://tab.example:8443/e/abc123", ORIGIN)).toBeNull();
        expect(reportHref("https://evil.tab.example/e/abc123", ORIGIN)).toBeNull();
        expect(reportHref("https://tab.example.evil.example/e", ORIGIN)).toBeNull();
        expect(reportHref("https://tab.example@evil.example/e", ORIGIN)).toBeNull();
    });

    it("is dropped for a script or any other non-web scheme", () => {
        expect(reportHref("javascript:alert(1)", ORIGIN)).toBeNull();
        expect(reportHref("JavaScript:alert(1)", ORIGIN)).toBeNull();
        expect(reportHref("data:text/html,<script>alert(1)</script>", ORIGIN)).toBeNull();
        expect(reportHref("mailto:owner@tab.example", ORIGIN)).toBeNull();
    });

    it("is dropped for a relative path, which has no origin of its own", () => {
        expect(reportHref("/e/abc123", ORIGIN)).toBeNull();
        expect(reportHref("//tab.example/e/abc123", ORIGIN)).toBeNull();
    });

    it("is dropped for a string that isn't a URL", () => {
        expect(reportHref("not a url", ORIGIN)).toBeNull();
        expect(reportHref("", ORIGIN)).toBeNull();
        expect(reportHref("https://", ORIGIN)).toBeNull();
    });
});
