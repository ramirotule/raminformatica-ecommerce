import type { ElitProduct } from "./client";
import { ELIT_ROOT_CATEGORY } from "./categories";
import { elitCostWithIvaUsd, elitSalePriceUsd } from "./pricing";

export const ELIT_PROVIDER_NAME = "Elit";

const ELIT_IMAGE_RE =
  /^https:\/\/images\.elit\.com\.ar\/p\/(\d+)\/i\/([A-Za-z0-9_-]+)_l\.webp$/;

/**
 * La tienda no expone el host del proveedor: guarda una ruta propia
 * (/img/p/{id}/{codigo}.webp, ver src/app/img). null si la URL no tiene el
 * formato esperado; esa imagen se descarta en lugar de filtrar el origen.
 */
export function ownImagePath(url: string): string | null {
  const m = ELIT_IMAGE_RE.exec(url);
  return m ? `/img/p/${m[1]}/${m[2]}.webp` : null;
}

/** Productos importados con la URL directa del proveedor (versión anterior). */
export const isDirectSupplierImage = (url: string | null | undefined) =>
  !!url && /images\.elit\.com\.ar/i.test(url);

type Raw = Record<string, unknown>;

const num = (value: unknown) => {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
};
const str = (value: unknown) =>
  typeof value === "string" || typeof value === "number" ? String(value).trim() : "";

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Descripción de Elit + atributos, como HTML simple (lo que admite el editor). */
function buildDescription(raw: Raw): string {
  const parts: string[] = [];
  const description = str(raw.descripcion);
  if (description) {
    for (const para of description.split(/\n{2,}/)) {
      const clean = para.trim();
      if (clean) parts.push(`<p>${escapeHtml(clean).replace(/\n/g, "<br>")}</p>`);
    }
  }
  const attrs = Array.isArray(raw.atributos) ? (raw.atributos as Raw[]) : [];
  const items = attrs
    .map((a) => ({ name: str(a.atributo), value: str(a.valor) }))
    .filter((a) => a.name && a.value)
    .map((a) => `<li><strong>${escapeHtml(a.name)}:</strong> ${escapeHtml(a.value)}</li>`);
  if (items.length > 0) parts.push(`<ul>${items.join("")}</ul>`);
  return parts.join("");
}

export type ElitProductPlan = {
  elitId: number;
  name: string;
  brand: string;
  subcategory: string;
  costUsd: number;
  priceUsd: number;
  stock: number;
  imageUrls: string[];
  description: string;
};

/** null si el producto no se puede importar (sin id, nombre o costo). */
export function planElitProduct(
  product: ElitProduct,
  leafFor: (category: string, subcategory: string) => string,
): ElitProductPlan | null {
  const raw = product.raw as Raw;
  const elitId = num(raw.id);
  // `precio` viene sin impuestos: el costo de la tienda es el que incluye IVA.
  const costUsd = elitCostWithIvaUsd(
    num(raw.precio),
    num(raw.iva),
    num(raw.impuesto_interno),
  );
  if (!elitId || !product.name || costUsd <= 0) return null;
  const images = Array.isArray(raw.imagenes) ? (raw.imagenes as unknown[]) : [];
  return {
    elitId,
    name: product.name,
    brand: product.brand || "Genérico",
    subcategory: leafFor(product.category, product.subcategory),
    costUsd,
    priceUsd: elitSalePriceUsd(costUsd),
    stock: Math.max(0, Math.floor(num(raw.stock_total))),
    imageUrls: images
      .map((url) => ownImagePath(str(url)))
      .filter((path): path is string => path != null),
    description: buildDescription(raw),
  };
}

/** Fila completa para un producto nuevo. Activo solo si hay stock. */
export function toInsertRow(plan: ElitProductPlan) {
  return {
    elit_id: plan.elitId,
    name: plan.name,
    brand: plan.brand,
    category: ELIT_ROOT_CATEGORY.id,
    subcategory: plan.subcategory,
    provider: ELIT_PROVIDER_NAME,
    cost_price: plan.costUsd,
    price: plan.priceUsd,
    stock: plan.stock,
    description: plan.description,
    image_url: plan.imageUrls[0] ?? null,
    image_urls: plan.imageUrls,
    active: plan.stock > 0,
    featured: false,
  };
}
