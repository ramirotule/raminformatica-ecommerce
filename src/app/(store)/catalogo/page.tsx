import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import { fetchPublicCatalog } from "@/lib/catalog/public";
import {
  catalogHref,
  catalogSearchFromQuery,
  readParam,
  type CatalogQuery,
} from "@/lib/catalog/urls";
import { socialMetadata } from "@/lib/seo/site";
import { catalogBreadcrumbJsonLd } from "@/lib/seo/structured-data";
import CatalogoClient from "./CatalogoClient";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return socialMetadata({
    title: "Catálogo",
    description:
      "Catálogo de tecnología de RAM Informática en Santa Rosa, La Pampa, Argentina. Celulares, notebooks, MacBooks, televisores y más, con precios claros y envíos a todo el país.",
    canonical: "/catalogo",
  });
}

export default async function CatalogoPage({
  searchParams,
}: {
  searchParams: Promise<CatalogQuery>;
}) {
  const query = await searchParams;
  if (readParam(query.destacados) === "1") permanentRedirect("/destacados");

  const categoria = readParam(query.categoria);
  if (categoria && categoria !== "all") {
    const search = catalogSearchFromQuery(categoria, query);
    permanentRedirect(catalogHref(search));
  }

  const catalog = await fetchPublicCatalog();
  const search = catalogSearchFromQuery(null, query);

  return (
    <>
      <JsonLd data={catalogBreadcrumbJsonLd()} />
      <CatalogoClient
        key={catalogHref(search)}
        initialProducts={catalog.products}
        initialCategories={catalog.categories}
        initialSubcategories={catalog.subcategories}
        search={search}
      />
    </>
  );
}
