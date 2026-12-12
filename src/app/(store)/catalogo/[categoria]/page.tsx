import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import {
  fetchPublicCatalog,
  resolvePublicCategory,
  safeDecode,
} from "@/lib/catalog/public";
import {
  catalogHref,
  catalogPath,
  catalogSearchFromQuery,
  readParam,
  type CatalogQuery,
} from "@/lib/catalog/urls";
import { socialMetadata } from "@/lib/seo/site";
import { catalogBreadcrumbJsonLd } from "@/lib/seo/structured-data";
import CatalogoClient from "../CatalogoClient";

export const dynamic = "force-dynamic";

type Params = { categoria: string };

function catalogCopy(name: string | null) {
  if (!name) {
    return {
      title: "Catálogo",
      description:
        "Catálogo de tecnología de RAM Informática en Santa Rosa, La Pampa, Argentina. Celulares, notebooks, MacBooks, televisores y más, con precios claros y envíos a todo el país.",
    };
  }
  return {
    title: name,
    description: `Comprá ${name} en RAM Informática, Santa Rosa, La Pampa, Argentina. Precios claros, asesoramiento y envíos a todo el país.`,
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { categoria } = await params;
  const catalog = await fetchPublicCatalog();
  const category = resolvePublicCategory(safeDecode(categoria), catalog);
  if (!category) {
    return {
      title: "Categoría no encontrada",
      robots: { index: false, follow: false },
    };
  }
  const copy = catalogCopy(category.name);
  return {
    ...socialMetadata({
      ...copy,
      canonical: catalogPath(category.id),
    }),
    robots: category.active
      ? { index: true, follow: true }
      : { index: false, follow: false },
  };
}

export default async function CatalogoCategoriaPage({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams: Promise<CatalogQuery>;
}) {
  const [{ categoria }, query] = await Promise.all([params, searchParams]);
  if (readParam(query.destacados) === "1") permanentRedirect("/destacados");

  const catalog = await fetchPublicCatalog();
  const category = resolvePublicCategory(safeDecode(categoria), catalog);
  if (!category) notFound();

  const search = catalogSearchFromQuery(category.id, query);
  if (safeDecode(categoria) !== category.id) {
    permanentRedirect(catalogHref(search));
  }

  return (
    <>
      <JsonLd
        data={catalogBreadcrumbJsonLd({
          name: category.name,
          path: catalogPath(category.id),
        })}
      />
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
