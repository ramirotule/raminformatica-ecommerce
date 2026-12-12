import type { Metadata } from "next";

/** Dominio canónico. Los previews `*.vercel.app` no deben heredarlo como host indexable. */
export const SITE_URL = "https://www.raminformatica.com.ar";

export const SITE_NAME = "RAM Informática";

export const SITE_TITLE =
  "RAM Informática — Tecnología en Santa Rosa, La Pampa";

export const SITE_DESCRIPTION =
  "Tienda de tecnología en Santa Rosa, La Pampa, Argentina. Celulares, notebooks, MacBooks, televisores y más en RAM Informática, con precios claros y envíos a todo el país.";

/**
 * Token de Google Search Console que tenía el sitio anterior.
 * Sin este meta tag la propiedad queda como siteUnverifiedUser.
 */
export const GOOGLE_SITE_VERIFICATION =
  "I1RxZWpJ4BxyENDEw98DQALpk3bGEl3u9oWkAqwrpQU";

function envOr(name: string, fallback: string) {
  const value = process.env[name]?.trim();
  return value ? value : fallback;
}

function envNumber(name: string, fallback: number) {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  return Number.isFinite(value) ? value : fallback;
}

/**
 * Datos del local verificados en el schema anterior.
 * Se pueden pisar con variables de entorno si el dueño confirma otro valor.
 */
export const STORE_ADDRESS = {
  streetAddress: envOr("NEXT_PUBLIC_STORE_STREET", "Lebenson 3980"),
  addressLocality: envOr("NEXT_PUBLIC_STORE_CITY", "Santa Rosa"),
  addressRegion: envOr("NEXT_PUBLIC_STORE_REGION", "La Pampa"),
  postalCode: envOr("NEXT_PUBLIC_STORE_POSTAL_CODE", "6300"),
  addressCountry: "AR",
};

export const STORE_GEO = {
  latitude: envNumber("NEXT_PUBLIC_STORE_LAT", -36.6425277),
  longitude: envNumber("NEXT_PUBLIC_STORE_LNG", -64.3294774),
};

/** Sin el dígito de más que tenía el schema viejo. */
export const STORE_PHONE = envOr("NEXT_PUBLIC_STORE_PHONE", "5492954227622");

export const STORE_EMAIL = envOr(
  "NEXT_PUBLIC_STORE_EMAIL",
  "raminformatik@gmail.com",
);

export function absoluteUrl(path: string) {
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}${normalized}`;
}

export function plainDescription(input: string, max = 160) {
  const plain = input.replace(/\s+/g, " ").trim();
  if (!plain) return "";
  if (plain.length <= max) return plain;
  return `${plain.slice(0, max - 1).trimEnd()}…`;
}

export function isVercelPreviewHost(host: string | null | undefined) {
  const normalized =
    host?.split(",")[0]?.trim().split(":")[0]?.toLowerCase() ?? "";
  return normalized.endsWith(".vercel.app");
}

export function socialMetadata(input: {
  title: string;
  description: string;
  canonical?: string;
  image?: string | null;
}): Metadata {
  const image = input.image || "/nosotros/logo-ram-2026.jpg";
  const url = input.canonical ?? "./";
  return {
    title: input.title,
    description: input.description,
    ...(input.canonical
      ? { alternates: { canonical: input.canonical } }
      : {}),
    openGraph: {
      type: "website",
      locale: "es_AR",
      url,
      siteName: SITE_NAME,
      title: input.title,
      description: input.description,
      images: [{ url: image, alt: input.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: input.title,
      description: input.description,
      images: [image],
    },
  };
}
