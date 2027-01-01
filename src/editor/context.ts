import type { UploadMode, UploadRules } from "@sherrao/admin-contract";
import type { Path, Value } from "./form-state";

export type { UploadMode };

export type Ctx = {
    value: Value;
    errors: Record<string, string>;
    /** The last successful save's warnings, by path: fields the project thinks the owner should look at. */
    warnings: Record<string, string>;
    set: (path: Path, v: Value) => void;
    /** Moves the errors under a list with its items after a move or remove (see remapListErrors). */
    remapErrors: (list: Path, to: (index: number) => number | undefined) => void;
    focusLater: (id: string) => void;
    announce: (msg: string) => void;
    uploadMode: UploadMode;
    /** The project's upload kinds, from its manifest. */
    uploads: Record<string, UploadRules>;
    /** The project's public origin, which site-relative paths in its content preview from. */
    origin: string;
    /** Where uploads go: the panel's relay for this project. */
    uploadUrl: string;
};
