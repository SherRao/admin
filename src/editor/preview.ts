/**
 * Where a stored image value previews from, or "" if it shouldn't be previewed. Content holds paths on the project's
 * own site (`/events/stage-1.jpg`, `/uploads/...`), so those resolve against the project's public origin, not the
 * panel's. Absolute http(s) URLs preview as they are. The stored value itself never changes.
 *
 * The checks are the site's `toSafePreviewSrc`, plus one: a path must stay on the project's origin once resolved.
 */
export const toSafePreviewSrc = (value: string, origin: string): string => {
    const trimmed = value.trim();
    if (!trimmed) return "";

    // Disallow control characters to avoid parser ambiguities.
    if (/[\u0000-\u001F\u007F]/.test(trimmed)) return "";

    // Allow only root-relative paths (not protocol-relative //...), resolved against the project's origin.
    if (trimmed.startsWith("/")) {
        if (trimmed.startsWith("//")) return "";
        try {
            const base = new URL(origin);
            const u = new URL(trimmed, base);
            // A path like "/\evil.example" parses as another host: only the project's own origin is allowed.
            return u.origin === base.origin ? u.toString() : "";
        } catch {
            return "";
        }
    }

    try {
        const u = new URL(trimmed);
        if (u.protocol !== "http:" && u.protocol !== "https:") return "";
        // Do not allow embedded credentials in preview URLs.
        if (u.username || u.password) return "";
        return u.toString();
    } catch {
        return "";
    }
};
