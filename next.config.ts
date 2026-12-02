import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    // Like the site: request-time work is explicit, and a hidden page keeps its state (the editor's unsaved changes).
    cacheComponents: true,
    partialPrefetching: true,

    // The headers the site's in-site /admin sent, on every route. A stricter CSP is a follow-up (design.md).
    headers: async () => [
        {
            source: "/:path*",
            headers: [
                // The browser goes by the declared type, and never reads a file as a page or a script.
                { key: "X-Content-Type-Options", value: "nosniff" },
                // Other sites see that a visitor came from here, but not which page.
                { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
                // No other site can frame the panel, which could trick the owner into clicking its buttons.
                { key: "X-Frame-Options", value: "DENY" },
                { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
            ],
        },
    ],
};

export default nextConfig;
