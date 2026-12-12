import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { SITE_URL, isVercelPreviewHost } from "@/lib/seo/site";

const PRIVATE_PREFIXES = [
  "/admin",
  "/api/",
  "/carrito",
  "/checkout",
  "/cuenta",
  "/referidos",
  "/r/",
];

export default async function robots(): Promise<MetadataRoute.Robots> {
  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host");
  if (isVercelPreviewHost(host)) {
    return {
      rules: { userAgent: "*", disallow: "/" },
    };
  }

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: PRIVATE_PREFIXES,
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
