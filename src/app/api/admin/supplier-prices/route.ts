import { NextResponse } from "next/server";
import { authorizeSupplierRequest } from "@/lib/supplier-prices/authorize";
import { catalogKeyRefs, loadCatalogProducts } from "@/lib/supplier-prices/catalog-db";
import { catalogHitForKey, type CatalogMatch } from "@/lib/supplier-prices/catalog-sync";
import { MIGRATION_HINT, schemaMissing, supplierDb } from "@/lib/supplier-prices/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const ITEM_LIMIT = 8000;

export async function GET(request: Request) {
  const auth = await authorizeSupplierRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.message }, { status: auth.status });
  }

  const db = await supplierDb(auth);
  if (!db) {
    return NextResponse.json(
      {
        error:
          "Para leer con Bearer hace falta SUPABASE_SERVICE_ROLE_KEY en el servidor.",
      },
      { status: 503 },
    );
  }

  const [listsResult, itemsResult] = await Promise.all([
    db
      .from("supplier_lists")
      .select(
        "id, supplier_name, supplier_key, list_date, source_chat, active, item_count, created_at, updated_at",
      )
      .order("list_date", { ascending: false })
      .order("supplier_name", { ascending: true }),
    db
      .from("supplier_price_items")
      .select(
        "id, list_id, supplier_name, supplier_key, list_date, model, normalized_key, condition, category, storage, ram, color, sku, cost_usd, ram_sale_price_usd, raw_line, active",
      )
      .order("list_date", { ascending: false })
      .limit(ITEM_LIMIT),
  ]);

  const error = listsResult.error ?? itemsResult.error;
  if (error) {
    const status = schemaMissing(error.message) ? 503 : 500;
    return NextResponse.json(
      {
        error: schemaMissing(error.message) ? MIGRATION_HINT : error.message,
      },
      { status },
    );
  }

  const items = itemsResult.data ?? [];
  const catalog = await loadCatalogProducts(db);
  const catalogMatches: Record<string, CatalogMatch> = {};
  const catalogReady = !catalog.error;
  if (catalogReady) {
    const refs = catalogKeyRefs(catalog.products);
    const keys = new Set<string>();
    for (const item of items) {
      const key = typeof item.normalized_key === "string" ? item.normalized_key : "";
      if (key) keys.add(key);
    }
    for (const key of keys) catalogMatches[key] = catalogHitForKey(key, refs);
  }

  return NextResponse.json({
    lists: listsResult.data ?? [],
    items,
    truncated: items.length >= ITEM_LIMIT,
    catalog_ready: catalogReady,
    catalog_matches: catalogMatches,
  });
}

export async function PATCH(request: Request) {
  const auth = await authorizeSupplierRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.message }, { status: auth.status });
  }

  const db = await supplierDb(auth);
  if (!db) {
    return NextResponse.json(
      { error: "Falta SUPABASE_SERVICE_ROLE_KEY para esta operación." },
      { status: 503 },
    );
  }

  let body: { list_id?: unknown; active?: unknown };
  try {
    body = (await request.json()) as { list_id?: unknown; active?: unknown };
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const listId = typeof body.list_id === "string" ? body.list_id.trim() : "";
  if (!/^[0-9a-f-]{36}$/i.test(listId) || typeof body.active !== "boolean") {
    return NextResponse.json(
      { error: "Indicá list_id y active." },
      { status: 400 },
    );
  }

  const listUpdate = await db
    .from("supplier_lists")
    .update({ active: body.active, updated_at: new Date().toISOString() })
    .eq("id", listId)
    .select("id, active")
    .maybeSingle();

  if (listUpdate.error) {
    const status = schemaMissing(listUpdate.error.message) ? 503 : 500;
    return NextResponse.json(
      {
        error: schemaMissing(listUpdate.error.message)
          ? MIGRATION_HINT
          : listUpdate.error.message,
      },
      { status },
    );
  }
  if (!listUpdate.data) {
    return NextResponse.json({ error: "Lista no encontrada" }, { status: 404 });
  }

  const itemsUpdate = await db
    .from("supplier_price_items")
    .update({ active: body.active })
    .eq("list_id", listId);

  if (itemsUpdate.error) {
    return NextResponse.json({ error: itemsUpdate.error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, list_id: listId, active: body.active });
}
