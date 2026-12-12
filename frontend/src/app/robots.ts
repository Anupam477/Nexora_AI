import type { MetadataRoute } from "next";

/**
 * Search engine crawlers ko public landing/auth pages allow aur
 * private workspace routes disallow karne ke liye robots.txt rules.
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
