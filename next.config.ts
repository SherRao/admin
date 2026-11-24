import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    // Like the site: request-time work is explicit, and a hidden page keeps its state (the editor's unsaved changes).
    cacheComponents: true,
    partialPrefetching: true,
};

export default nextConfig;
