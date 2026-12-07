import { describe, expect, it } from "vitest";
import { takesImages, uploadPathname, uploadProblem, uploadVerb } from "@/editor/upload-rules";
import { UPLOADS } from "../fixture-project/content";

describe("upload rules from the manifest", () => {
    it("check a file's type, size and emptiness", () => {
        expect(uploadProblem(UPLOADS.photo, { type: "image/png", size: 10 })).toBeNull();
        expect(uploadProblem(UPLOADS.photo, { type: "text/html", size: 10 })).toBe(UPLOADS.photo.wrongType);
        expect(uploadProblem(UPLOADS.resume, { type: "application/pdf", size: 11 * 1024 * 1024 })).toBe(
            "Files must be 10 MB or smaller.",
        );
        expect(uploadProblem(UPLOADS.resume, { type: "application/pdf", size: 0 })).toBe("That file is empty.");
    });

    it("name files under the kind's prefix, unguessably, with the extension for their type", () => {
        expect(uploadPathname(UPLOADS.photo, "image/jpeg")).toMatch(/^photos\/[0-9a-f-]{36}\.jpg$/);
        expect(uploadPathname(UPLOADS.resume, "application/pdf")).toMatch(/^resume\/[0-9a-f-]{36}\.pdf$/);
        expect(uploadPathname(UPLOADS.photo, "image/png")).not.toBe(uploadPathname(UPLOADS.photo, "image/png"));
    });

    it("call image kinds photos, and a PDF kind a PDF", () => {
        expect(takesImages(UPLOADS.photo)).toBe(true);
        expect(takesImages(UPLOADS.resume)).toBe(false);
        expect(uploadVerb(UPLOADS.photo)).toBe("Upload a photo");
        expect(uploadVerb(UPLOADS.resume)).toBe("Upload a PDF");
        expect(uploadVerb({ ...UPLOADS.resume, types: ["text/plain"] })).toBe("Upload a file");
    });
});
