import type { Product } from "@/lib/products";
import { productHref, productImages } from "@/lib/products";
import { richTextToPlain } from "@/lib/rich-text";
import { catalogPath } from "@/lib/catalog/urls";
import { SOCIAL_PROFILES } from "@/lib/social";
import {
  SITE_NAME,
  SITE_URL,
  STORE_ADDRESS,
  STORE_EMAIL,
  STORE_GEO,
  STORE_PHONE,
  absoluteUrl,
  plainDescription,
} from "@/lib/seo/site";

function phoneE164(phone: string) {
  const digits = phone.replace(/\D/g, "");
  return digits ? `+${digits}` : phone;
}

export function storeJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["ElectronicsStore", "Organization"],
        "@id": `${SITE_URL}/#store`,
        name: SITE_NAME,
        url: SITE_URL,
        image: absoluteUrl("/nosotros/logo-ram-2026.jpg"),
        logo: absoluteUrl("/favicon/apple-touch-icon.png"),
        telephone: phoneE164(STORE_PHONE),
        email: STORE_EMAIL,
        address: {
          "@type": "PostalAddress",
          streetAddress: STORE_ADDRESS.streetAddress,
          addressLocality: STORE_ADDRESS.addressLocality,
          addressRegion: STORE_ADDRESS.addressRegion,
          postalCode: STORE_ADDRESS.postalCode,
          addressCountry: STORE_ADDRESS.addressCountry,
        },
        geo: {
          "@type": "GeoCoordinates",
          latitude: STORE_GEO.latitude,
          longitude: STORE_GEO.longitude,
        },
        sameAs: SOCIAL_PROFILES.map((profile) => profile.href),
        areaServed: {
          "@type": "Country",
          name: "Argentina",
        },
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: SITE_URL,
        name: SITE_NAME,
        inLanguage: "es-AR",
        publisher: { "@id": `${SITE_URL}/#store` },
        potentialAction: {
          "@type": "SearchAction",
          target: `${SITE_URL}/catalogo?q={search_term_string}`,
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };
}

export function productJsonLd(input: {
  product: Product;
  categoryName: string;
  arsAmount: number | null;
}) {
  const url = absoluteUrl(productHref(input.product));
  const images = productImages(input.product).map((src) => absoluteUrl(src));
  const description =
    plainDescription(richTextToPlain(input.product.description), 5000) ||
    input.product.name;
  const inStock = input.product.stock > 0;
  const isTester =
    input.product.tags?.some((tag) => tag.toLowerCase() === "tester") ?? false;
  const price = input.arsAmount != null ? input.arsAmount : input.product.price;
  const priceCurrency = input.arsAmount != null ? "ARS" : "USD";

  const productNode: Record<string, unknown> = {
    "@type": "Product",
    name: input.product.name,
    description,
    sku: String(input.product.id),
    url,
    category: input.categoryName,
    offers: {
      "@type": "Offer",
      url,
      priceCurrency,
      price: price.toFixed(2),
      availability: inStock
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      itemCondition: isTester
        ? "https://schema.org/UsedCondition"
        : "https://schema.org/NewCondition",
      seller: { "@id": `${SITE_URL}/#store` },
    },
  };
  if (images.length > 0) productNode.image = images;
  if (input.product.brand) {
    productNode.brand = { "@type": "Brand", name: input.product.brand };
  }

  return {
    "@context": "https://schema.org",
    "@graph": [
      productNode,
      breadcrumbJsonLd([
        { name: "Inicio", path: "/" },
        { name: "Catálogo", path: "/catalogo" },
        {
          name: input.categoryName,
          path: catalogPath(input.product.category),
        },
        { name: input.product.name, path: productHref(input.product) },
      ]),
    ],
  };
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function catalogBreadcrumbJsonLd(category?: { name: string; path: string }) {
  const items = [
    { name: "Inicio", path: "/" },
    { name: "Catálogo", path: "/catalogo" },
  ];
  if (category) items.push(category);
  return {
    "@context": "https://schema.org",
    ...breadcrumbJsonLd(items),
  };
}
