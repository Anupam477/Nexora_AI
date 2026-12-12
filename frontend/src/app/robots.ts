import type { MetadataRoute } from "next";

/**
 * Allow search engine crawlers on public landing/auth pages and
 * disallow indexing of private workspace routes.
 */
export default function robots(): MetadataRoute.Robots {
  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"
  ).replace(/\/$/, "");

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/login", "/signup", "/status"],
        disallow: [
          "/dashboard",
          "/documents",
          "/chat",
          "/history",
          "/analytics",
          "/admin",
          "/settings",
          "/offline",
          "/ui-kit",
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
