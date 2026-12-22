/**
 * Where a report's link cell may point: the address itself when it's an http(s) URL on the project's own origin, or
 * null, and the cell is shown as text. The panel doesn't trust a project to send the owner to any other site, and a
 * `javascript:` address or a relative path never becomes a link.
 */
export const reportHref = (href: string, origin: string): string | null => {
    let url: URL;
    try {
        url = new URL(href);
    } catch (error) {
        if (error instanceof TypeError) return null;
        throw error;
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.origin === origin ? url.href : null;
};
