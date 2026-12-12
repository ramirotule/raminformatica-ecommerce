import type { MetadataRoute } from "next";
import { fetchPublicCatalog } from "@/lib/catalog/public";
import { catalogPath } from "@/lib/catalog/urls";
import { categoryLabels, productHref } from "@/lib/products";
import { absoluteUrl } from "@/lib/seo/site";

export const dynamic = "force-dynamic";

type Entry = MetadataRoute.Sitemap[number];

const STATIC_PAGES: { path: string; changeFrequency: Entry["changeFrequency"]; priority: number }[] = [
  { path: "/", changeFrequency: "daily", priority: 1 },
  { path: "/catalogo", changeFrequency: "daily", priority: 0.9 },
  { path: "/destacados", changeFrequency: "daily", priority: 0.7 },
  { path: "/marcas", changeFrequency: "weekly", priority: 0.6 },
  { path: "/nosotros", changeFrequency: "monthly", priority: 0.6 },
  { path: "/contacto", changeFrequency: "monthly", priority: 0.5 },
  { path: "/envios", changeFrequency: "yearly", priority: 0.4 },
  { path: "/simulador", changeFrequency: "monthly", priority: 0.4 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticEntries: MetadataRoute.Sitemap = STATIC_PAGES.map((page) => ({
    url: absoluteUrl(page.path),
    changeFrequency: page.changeFrequency,
    priority: page.priority,
  }));

  try {
    const catalog = await fetchPublicCatalog();
    const listed =
      catalog.categories.length > 0
        ? catalog.categories.filter((category) => category.active)
        : Object.entries(categoryLabels).map(([id, name]) => ({
            id,
            name,
            sortOrder: 0,
            active: true,
          }));

    const byId = new Map(listed.map((category) => [category.id, category.name]));
    for (const product of catalog.products) {
      if (!product.active || byId.has(product.category)) continue;
      byId.set(
        product.category,
        categoryLabels[product.category] ?? product.category,
      );
    }

    const categoryEntries: MetadataRoute.Sitemap = [...byId.keys()].map((id) => ({
      url: absoluteUrl(catalogPath(id)),
      changeFrequency: "daily",
      priority: 0.8,
    }));

    const productEntries: MetadataRoute.Sitemap = catalog.products
      .filter((product) => product.active)
      .map((product) => ({
        url: absoluteUrl(productHref(product)),
        changeFrequency: "weekly",
        priority: 0.7,
      }));

    return [...staticEntries, ...categoryEntries, ...productEntries];
  } catch (error) {
    console.error("sitemap", error);
    const fallbackCategories: MetadataRoute.Sitemap = Object.keys(categoryLabels).map(
      (id) => ({
        url: absoluteUrl(catalogPath(id)),
        changeFrequency: "daily",
        priority: 0.8,
      }),
    );
    return [...staticEntries, ...fallbackCategories];
  }
}
