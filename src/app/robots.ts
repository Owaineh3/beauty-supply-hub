import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = process.env.PUBLIC_APP_URL || "http://localhost:3000";
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: ["/admin", "/supplier/dashboard", "/buyer/dashboard", "/api/"] },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
