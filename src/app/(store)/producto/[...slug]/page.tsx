import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import { fetchPublicProduct, safeDecode } from "@/lib/catalog/public";
import { productHref } from "@/lib/products";
import { richTextToPlain } from "@/lib/rich-text";
import { fetchBlueVenta } from "@/lib/seo/fx";
import { plainDescription, socialMetadata } from "@/lib/seo/site";
import { productJsonLd } from "@/lib/seo/structured-data";
import { ProductView } from "./ProductView";

export const dynamic = "force-dynamic";

type Params = { slug: string[] };

function parseSlug(slug: string[] | undefined) {
  const segments = (slug ?? []).map(safeDecode);
  const categoryFromUrl = segments.length >= 2 ? segments[0] : null;
  const idRaw = segments.length >= 2 ? segments[1] : segments[0];
  return { segments, categoryFromUrl, idRaw };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { idRaw } = parseSlug(slug);
  if (!idRaw || !/^\d+$/.test(idRaw)) {
    return {
      title: "Producto no encontrado",
      robots: { index: false, follow: false },
    };
  }

  const result = await fetchPublicProduct(Number(idRaw));
  const product = result.product;
  if (!product) {
    return {
      title: "Producto no encontrado",
      robots: { index: false, follow: false },
    };
  }

  const description =
    plainDescription(richTextToPlain(product.description)) ||
    `${product.name} en RAM Informática, Santa Rosa, La Pampa.`;
  const image = product.imageUrls[0] ?? product.imageUrl;

  return {
    ...socialMetadata({
      title: product.name,
      description,
      canonical: productHref(product),
      image,
    }),
    robots: product.active
      ? { index: true, follow: true }
      : { index: false, follow: false },
  };
}

export default async function ProductoPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { slug } = await params;
  const { segments, categoryFromUrl, idRaw } = parseSlug(slug);
  if (!idRaw || !/^\d+$/.test(idRaw)) notFound();

  const result = await fetchPublicProduct(Number(idRaw));
  if (result.error) {
    throw new Error("No se pudo cargar el producto");
  }
  if (!result.product) notFound();

  const product = result.product;
  const canonical = productHref(product);
  if (segments.length !== 2 || categoryFromUrl !== product.category) {
    permanentRedirect(canonical);
  }

  const blue = await fetchBlueVenta();
  const arsAmount = blue ? Math.round(product.price * blue) : null;

  return (
    <>
      <JsonLd
        data={productJsonLd({
          product,
          categoryName: result.categoryName,
          arsAmount,
        })}
      />
      <ProductView
        product={product}
        categoryName={result.categoryName}
        related={result.related}
        arsAmount={arsAmount}
      />
    </>
  );
}
