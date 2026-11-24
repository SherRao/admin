import type { MetadataRoute } from "next";

/** The panel is private: nothing here is for search engines. */
const robots = (): MetadataRoute.Robots => ({ rules: { userAgent: "*", disallow: "/" } });

export default robots;
