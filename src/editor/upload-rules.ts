import type { UploadRules } from "@sherrao/admin-contract";

/*
 * Checks and names files by the upload kinds a project's manifest declares (the site's src/lib/upload-rules.ts, made
 * to read the rules from the manifest). The project checks every file again before storing it.
 */

/** Why a file can't be uploaded as this kind, or null if it can. */
export const uploadProblem = (rule: UploadRules, file: { type: string; size: number }): string | null => {
    if (!rule.types.includes(file.type)) return rule.wrongType;
    if (file.size > rule.maxBytes) return `Files must be ${rule.maxBytes / 1024 / 1024} MB or smaller.`;
    if (file.size === 0) return "That file is empty.";
    return null;
};

/**
 * The storage path for a new upload: `<prefix>/<uuid>.<extension for its type>`. Uploaded files are public from the
 * moment they're stored, before a save uses them, so the names must not be guessable.
 */
export const uploadPathname = (rule: UploadRules, type: string) =>
    `${rule.prefix}/${crypto.randomUUID()}.${rule.extensions[type]}`;

/** Whether a kind only takes images, so its uploads get a preview and are called photos. */
export const takesImages = (rule: UploadRules) =>
    rule.types.length > 0 && rule.types.every((t) => t.startsWith("image/"));

/** What the upload button says, like "Upload a PDF" or "Upload a photo". */
export const uploadVerb = (rule: UploadRules) =>
    takesImages(rule)
        ? "Upload a photo"
        : rule.types.length === 1 && rule.types[0] === "application/pdf"
          ? "Upload a PDF"
          : "Upload a file";
