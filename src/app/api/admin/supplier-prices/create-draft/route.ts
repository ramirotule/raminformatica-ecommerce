import { NextResponse } from "next/server";
import { authorizeSupplierRequest } from "@/lib/supplier-prices/authorize";
import {
  catalogKeyRefs,
  loadCatalogProducts,
  loadSupplierOffers,
} from "@/lib/supplier-prices/catalog-db";
import { catalogHitForKey } from "@/lib/supplier-prices/catalog-sync";
import { MIGRATION_HINT, schemaMissing, supplierDb } from "@/lib/supplier-prices/db";
import { buildDraftProduct } from "@/lib/supplier-prices/draft-product";
import { foldKey } from "@/lib/supplier-prices/text";
import type { SupplierOffer } from "@/lib/supplier-prices/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function cheapest(offers: SupplierOffer[]): SupplierOffer | null {
  return offers.reduce<SupplierOffer | null>((best, offer) => {
    if (!best || offer.costUsd < best.costUsd) return offer;
    if (offer.costUsd === best.costUsd && offer.supplierName.localeCompare(best.supplierName, "es") < 0) {
      return offer;
    }
    return best;
  }, null);
}

export async function POST(request: Request) {
  const auth = await authorizeSupplierRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.message }, { status: auth.status });
  }

  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const normalizedKey =
    typeof body.normalized_key === "string" ? body.normalized_key.trim() : "";
  if (!normalizedKey || normalizedKey.length > 400) {
    return NextResponse.json(
      { error: "normalized_key es obligatorio." },
      { status: 400 },
    );
  }

  const db = await supplierDb(auth);
  if (!db) {
    return NextResponse.json(
      { error: "Falta SUPABASE_SERVICE_ROLE_KEY para crear el borrador con Bearer." },
      { status: 503 },
    );
  }

  const [productsResult, offersResult, categoriesResult] = await Promise.all([
    loadCatalogProducts(db),
    loadSupplierOffers(db, { onlyActiveLists: true, condition: "sellado" }),
    db.from("ram_categories").select("id, name").eq("active", true),
  ]);
  const error = productsResult.error ?? offersResult.error;
  if (error) {
    const status = schemaMissing(error) ? 503 : 500;
    return NextResponse.json(
      { error: schemaMissing(error) ? MIGRATION_HINT : error },
      { status },
    );
  }

  const matches = offersResult.offers.filter(
    (offer) => offer.normalizedKey === normalizedKey && offer.condition === "sellado",
  );
  const winner = cheapest(matches);
  if (!winner) {
    return NextResponse.json(
      { error: "No hay un sellado activo con esa clave." },
      { status: 404 },
    );
  }

  const keys = catalogKeyRefs(productsResult.products);
  const hit = catalogHitForKey(winner.normalizedKey, keys);
  const byName = productsResult.products.find(
    (product) => foldKey(product.name) === foldKey(winner.model),
  );
  if (hit.inCatalog || byName) {
    const productId = hit.matchedCatalogProductId ?? byName?.id ?? null;
    return NextResponse.json(
      {
        error: "Ese producto ya está en el catálogo.",
        inCatalog: true,
        matchedCatalogProductId: productId,
        matchedCatalogProductName: hit.matchedCatalogProductName ?? byName?.name ?? null,
      },
      { status: 409 },
    );
  }

  const categories = categoriesResult.error
    ? []
    : ((categoriesResult.data ?? []) as { id: string; name: string }[]);
  const draft = buildDraftProduct({
    model: winner.model,
    category: winner.category,
    supplierName: winner.supplierName,
    costUsd: winner.costUsd,
    storage: winner.storage,
    ram: winner.ram,
    color: winner.color,
    catalogCategories: categories,
  });
  if (!draft.name || draft.price <= 0) {
    return NextResponse.json(
      { error: "No pude armar un precio de venta para ese producto." },
      { status: 400 },
    );
  }

  const inserted = await db.from("ram_products").insert(draft).select("id, name, active").single();
  if (inserted.error || !inserted.data) {
    return NextResponse.json(
      { error: inserted.error?.message ?? "No se pudo crear el borrador" },
      { status: 500 },
    );
  }

  const productId = Number(inserted.data.id);
  return NextResponse.json({
    ok: true,
    product_id: productId,
    name: inserted.data.name as string,
    category: draft.category,
    active: inserted.data.active === false,
    edit_url: `/admin/productos?editar=${productId}`,
  });
}
