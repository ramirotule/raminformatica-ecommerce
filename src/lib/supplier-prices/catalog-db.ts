import type { SupabaseClient } from "@supabase/supabase-js";
import {
  catalogProductKey,
  type CatalogProductRef,
} from "./catalog-sync";
import type { ItemCondition, SupplierOffer } from "./types";
import { isItemCondition } from "./types";

type ProductRow = {
  id: number | string;
  name: string;
  cost_price: number | string | null;
  price: number | string;
  stock: number | string;
  storage: string | null;
  ram: string | null;
};

type OfferRow = {
  id: string;
  list_id: string;
  supplier_name: string;
  supplier_key: string;
  list_date: string;
  model: string;
  normalized_key: string;
  condition: string;
  category: string | null;
  storage: string | null;
  ram: string | null;
  color: string | null;
  sku: string | null;
  cost_usd: number | string;
  ram_sale_price_usd: number | string;
  raw_line: string | null;
  active: boolean | null;
};

function asNumber(value: number | string | null | undefined): number | null {
  if (value == null || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

async function eachPage<T>(
  load: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<{ rows: T[]; error: string | null }> {
  const pageSize = 1000;
  const rows: T[] = [];
  for (let from = 0; from < 20000; from += pageSize) {
    const result = await load(from, from + pageSize - 1);
    if (result.error) return { rows, error: result.error.message };
    const chunk = result.data ?? [];
    rows.push(...chunk);
    if (chunk.length < pageSize) break;
  }
  return { rows, error: null };
}

export function toCatalogRef(row: ProductRow): CatalogProductRef {
  return {
    id: Number(row.id),
    name: row.name,
    costPrice: asNumber(row.cost_price),
    price: asNumber(row.price) ?? 0,
    stock: asNumber(row.stock) ?? 0,
    storage: row.storage ?? "",
    ram: row.ram ?? "",
  };
}

export async function loadCatalogProducts(db: SupabaseClient): Promise<{
  products: CatalogProductRef[];
  error: string | null;
}> {
  const page = await eachPage<ProductRow>((from, to) =>
    db
      .from("ram_products")
      .select("id, name, cost_price, price, stock, storage, ram")
      .order("id", { ascending: true })
      .range(from, to),
  );
  if (page.error) return { products: [], error: page.error };
  return { products: page.rows.map(toCatalogRef), error: null };
}

export function catalogKeyRefs(products: CatalogProductRef[]) {
  return products.map((product) => ({
    id: product.id,
    name: product.name,
    normalizedKey: catalogProductKey(product),
  }));
}

function toOffer(row: OfferRow): SupplierOffer | null {
  if (!isItemCondition(row.condition)) return null;
  const cost = asNumber(row.cost_usd);
  const sale = asNumber(row.ram_sale_price_usd);
  if (cost == null || sale == null) return null;
  return {
    id: row.id,
    listId: row.list_id,
    supplierName: row.supplier_name,
    supplierKey: row.supplier_key,
    listDate: String(row.list_date).slice(0, 10),
    model: row.model,
    normalizedKey: row.normalized_key,
    condition: row.condition as ItemCondition,
    category: row.category || "Otros",
    storage: row.storage,
    ram: row.ram,
    color: row.color,
    costUsd: cost,
    ramSalePriceUsd: sale,
    sku: row.sku,
    section: "",
    rawLine: row.raw_line ?? "",
    active: row.active !== false,
  };
}

export async function loadSupplierOffers(
  db: SupabaseClient,
  options: { onlyActiveLists: boolean; condition?: ItemCondition },
): Promise<{ offers: SupplierOffer[]; error: string | null }> {
  let activeListIds: Set<string> | null = null;
  if (options.onlyActiveLists) {
    const lists = await eachPage<{ id: string }>((from, to) =>
      db
        .from("supplier_lists")
        .select("id")
        .eq("active", true)
        .order("id", { ascending: true })
        .range(from, to),
    );
    if (lists.error) return { offers: [], error: lists.error };
    activeListIds = new Set(lists.rows.map((row) => row.id));
  }

  const page = await eachPage<OfferRow>((from, to) => {
    let query = db
      .from("supplier_price_items")
      .select(
        "id, list_id, supplier_name, supplier_key, list_date, model, normalized_key, condition, category, storage, ram, color, sku, cost_usd, ram_sale_price_usd, raw_line, active",
      )
      .order("id", { ascending: true })
      .range(from, to);
    if (options.condition) query = query.eq("condition", options.condition);
    if (options.onlyActiveLists) query = query.eq("active", true);
    return query;
  });
  if (page.error) return { offers: [], error: page.error };

  const offers = page.rows
    .filter((row) => (activeListIds ? activeListIds.has(row.list_id) : true))
    .map(toOffer)
    .filter((offer): offer is SupplierOffer => offer != null);
  return { offers, error: null };
}
