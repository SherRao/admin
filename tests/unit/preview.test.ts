import { describe, expect, it } from "vitest";
import { toSafePreviewSrc } from "@/editor/preview";

const SITE = "https://sherrao.tech";

describe("image previews", () => {
    it("resolve a site-relative path against the project's origin", () => {
        expect(toSafePreviewSrc("/events/a.jpg", SITE)).toBe("https://sherrao.tech/events/a.jpg");
        expect(toSafePreviewSrc("  /uploads/photos/x.png ", "http://localhost:3301")).toBe(
            "http://localhost:3301/uploads/photos/x.png",
        );
    });

    it("reject protocol-relative paths and paths that parse as another host", () => {
        expect(toSafePreviewSrc("//evil.example/a.jpg", SITE)).toBe("");
        expect(toSafePreviewSrc("//evil", SITE)).toBe("");
        expect(toSafePreviewSrc("/\\evil.example/a.jpg", SITE)).toBe("");
    });

    it("keep absolute http(s) URLs, without credentials", () => {
        const blob = "https://abc.public.blob.vercel-storage.com/photos/x.png";
        expect(toSafePreviewSrc(blob, SITE)).toBe(blob);
        expect(toSafePreviewSrc("https://user:pass@example.com/a.jpg", SITE)).toBe("");
    });

    it("reject other schemes, control characters and blanks", () => {
        expect(toSafePreviewSrc("javascript:alert(1)", SITE)).toBe("");
        expect(toSafePreviewSrc("data:image/png;base64,AAAA", SITE)).toBe("");
        expect(toSafePreviewSrc("/events/a.jpg\n", SITE)).toBe("https://sherrao.tech/events/a.jpg");
        expect(toSafePreviewSrc("/events/\u0000a.jpg", SITE)).toBe("");
        expect(toSafePreviewSrc("   ", SITE)).toBe("");
        expect(toSafePreviewSrc("not a url", SITE)).toBe("");
    });
});
