import type { MetadataRoute } from "next";

/**
 * robots.txt (the launch round, site audit F8): someone who searches for
 * Ethos after a post finds a site that says what to read. The public
 * pages are open; the account's own screens, the API, the callbacks and
 * the founder's pages are nothing a search should list.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/auth/", "/active", "/workbench", "/calibrate", "/tester"],
    },
    sitemap: "https://speakethos.com/sitemap.xml",
  };
}
