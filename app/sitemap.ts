import type { MetadataRoute } from "next";

/** The pages a stranger can read without an account (site audit F8). */
export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/about", "/privacy", "/terms"].map((path) => ({
    url: `https://speakethos.com${path}`,
    changeFrequency: "monthly",
    priority: path === "/" ? 1 : 0.5,
  }));
}
