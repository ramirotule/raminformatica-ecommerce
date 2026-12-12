import { groupSupplierOffers } from "./compare";
import { parseWhatsAppPriceList } from "./parse-whatsapp";
import { ramSalePriceUsd } from "./pricing";
import { foldKey } from "./text";
import type {
  CatalogSyncPlan,
  CatalogSyncSkip,
  ItemCondition,
  ParsedSupplierItem,
  SupplierOffer,
} from "./types";

export type CatalogProductRef = {
  id: number;
  name: string;
  costPrice: number | null;
  price: number;
  stock: number;
  storage?: string;
  ram?: string;
  sku?: string | null;
};

type KeyParts = { model: string; storage: string; ram: string };

function splitKey(key: string): KeyParts {
  const [model = "", storage = "", ram = ""] = key.split("|");
  return { model, storage, ram };
}

function compatible(itemKey: string, productKey: string): boolean {
  const item = splitKey(itemKey);
  const product = splitKey(productKey);
  if (!item.model || item.model !== product.model) return false;
  if (item.storage && product.storage && item.storage !== product.storage) return false;
  if (item.ram && product.ram && item.ram !== product.ram) return false;
  return true;
}

/** Misma identidad que usa el parser, para cruzar con el nombre del catálogo. */
export function catalogProductKey(product: Pick<CatalogProductRef, "name" | "storage" | "ram">): string {
  const extras: string[] = [];
  const nameKey = foldKey(product.name);
  if (product.storage && !nameKey.includes(foldKey(product.storage))) {
    extras.push(product.storage);
  }
  if (product.ram && !nameKey.includes(foldKey(product.ram))) extras.push(product.ram);
  const parsed = parseWhatsAppPriceList(
    `${product.name} ${extras.join(" ")} USD 99999`.trim(),
  );
  return parsed[0]?.normalizedKey ?? `${foldKey(product.name)}||`;
}

function skuHit(product: CatalogProductRef, sku: string | null): boolean {
  if (!sku) return false;
  const needle = foldKey(sku);
  if (needle.length < 3) return false;
  if (product.sku && foldKey(product.sku) === needle) return true;
  return foldKey(product.name) === needle;
}

/**
 * Cruza ítems del proveedor con el catálogo.
 * Por defecto solo condición sellado. No propone altas ni bajas:
 * los productos sin match quedan fuera del plan.
 */
export function planCatalogSync(
  products: CatalogProductRef[],
  items: ParsedSupplierItem[],
  options?: { conditions?: ItemCondition[] },
): CatalogSyncPlan {
  const allowed = new Set(options?.conditions ?? ["sellado"]);
  const eligible = items.filter((item) => allowed.has(item.condition));
  const keys = products.map((product) => ({
    product,
    key: catalogProductKey(product),
  }));

  const claimed = new Map<number, ParsedSupplierItem[]>();
  const skipped: CatalogSyncSkip[] = [];

  for (const item of eligible) {
    const skuMatches = item.sku
      ? keys.filter((row) => skuHit(row.product, item.sku))
      : [];
    const matches =
      skuMatches.length > 0
        ? skuMatches
        : keys.filter((row) => compatible(item.normalizedKey, row.key));

    if (matches.length === 0) {
      skipped.push({
        reason: "Sin producto de catálogo con el mismo modelo",
        model: item.model,
      });
      continue;
    }
    if (matches.length > 1) {
      skipped.push({
        reason: "Match ambiguo: varios productos del catálogo coinciden",
        model: item.model,
      });
      continue;
    }

    const product = matches[0]!.product;
    const list = claimed.get(product.id) ?? [];
    list.push(item);
    claimed.set(product.id, list);
  }

  const updates = [];
  for (const [productId, matchedItems] of claimed) {
    const product = products.find((row) => row.id === productId);
    if (!product) continue;
    const costs = [...new Set(matchedItems.map((item) => item.costUsd))];
    if (costs.length > 1) {
      const min = Math.min(...costs);
      const max = Math.max(...costs);
      if (max - min > 1) {
        skipped.push({
          reason: "Match ambiguo: el mismo producto tiene costos distintos en la lista",
          productId: product.id,
          name: product.name,
          model: matchedItems[0]?.model,
        });
        continue;
      }
    }
    const chosen = matchedItems.reduce((best, item) =>
      item.costUsd < best.costUsd ? item : best,
    );
    const nextStock = product.stock > 0 ? product.stock : 1;
    updates.push({
      productId: product.id,
      name: product.name,
      costUsd: chosen.costUsd,
      ramSalePriceUsd: chosen.ramSalePriceUsd,
      previousCost: product.costPrice,
      previousPrice: product.price,
      previousStock: product.stock,
      nextStock,
      condition: chosen.condition,
      normalizedKey: chosen.normalizedKey,
    });
  }

  return {
    updates: updates.sort((a, b) => a.name.localeCompare(b.name, "es")),
    skipped,
  };
}

export type CatalogMatch = {
  inCatalog: boolean;
  matchedCatalogProductId: number | null;
  matchedCatalogProductName: string | null;
};

export type CatalogKeyRef = {
  id: number;
  name: string;
  normalizedKey: string;
};

/** Cruza la clave canónica con el catálogo. Un match ambiguo sigue contando como “en catálogo”. */
export function catalogHitForKey(
  normalizedKey: string,
  catalog: CatalogKeyRef[],
): CatalogMatch {
  const matches = catalog.filter((row) => compatible(normalizedKey, row.normalizedKey));
  if (matches.length === 1) {
    return {
      inCatalog: true,
      matchedCatalogProductId: matches[0]!.id,
      matchedCatalogProductName: matches[0]!.name,
    };
  }
  if (matches.length > 1) {
    return {
      inCatalog: true,
      matchedCatalogProductId: null,
      matchedCatalogProductName: null,
    };
  }
  return {
    inCatalog: false,
    matchedCatalogProductId: null,
    matchedCatalogProductName: null,
  };
}

export type CatalogPricePreview = {
  product_id: number;
  catalog_name: string;
  canonical_product: string;
  supplier_name: string;
  list_date: string;
  previous_cost_usd: number | null;
  next_cost_usd: number;
  previous_price_usd: number;
  next_price_usd: number;
  price_delta_usd: number;
  previous_stock: number;
  next_stock: number;
  changed: boolean;
};

function moneyChanged(previous: number | null, next: number): boolean {
  if (previous == null) return true;
  return Math.abs(previous - next) > 0.001;
}

/**
 * #1 sellado más barato de cada producto canónico, cruzado con el catálogo.
 * No propone altas ni bajas.
 */
export function planBestSealedCatalogSync(
  products: CatalogProductRef[],
  offers: SupplierOffer[],
): { preview: CatalogPricePreview[]; skipped: CatalogSyncSkip[] } {
  const sealed = offers.filter((offer) => offer.condition === "sellado");
  const winners = groupSupplierOffers(sealed, 1)
    .map((group) => group.offers[0])
    .filter((offer): offer is NonNullable<typeof offer> => offer != null);
  const plan = planCatalogSync(products, winners);
  const winnerByKey = new Map(winners.map((offer) => [offer.normalizedKey, offer]));

  const preview = plan.updates.map((row) => {
    const winner = winnerByKey.get(row.normalizedKey);
    const nextPrice = ramSalePriceUsd(row.costUsd);
    const nextCost = row.costUsd;
    const changed =
      moneyChanged(row.previousCost, nextCost) ||
      row.previousPrice !== nextPrice ||
      row.previousStock !== row.nextStock;
    return {
      product_id: row.productId,
      catalog_name: row.name,
      canonical_product: winner?.model ?? row.name,
      supplier_name: winner?.supplierName ?? "",
      list_date: winner?.listDate ?? "",
      previous_cost_usd: row.previousCost,
      next_cost_usd: nextCost,
      previous_price_usd: row.previousPrice,
      next_price_usd: nextPrice,
      price_delta_usd: nextPrice - row.previousPrice,
      previous_stock: row.previousStock,
      next_stock: row.nextStock,
      changed,
    };
  });

  return { preview, skipped: plan.skipped };
}
