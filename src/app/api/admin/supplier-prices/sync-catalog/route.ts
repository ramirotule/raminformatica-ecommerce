import { NextResponse } from "next/server";
import { authorizeSupplierRequest } from "@/lib/supplier-prices/authorize";
import { loadCatalogProducts, loadSupplierOffers } from "@/lib/supplier-prices/catalog-db";
import { planBestSealedCatalogSync } from "@/lib/supplier-prices/catalog-sync";
import { MIGRATION_HINT, schemaMissing, supplierDb } from "@/lib/supplier-prices/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function summary(updated: number, matched: number, skipped: number, dryRun: boolean): string {
  if (dryRun) {
    return matched === 0
      ? "Ningún producto sellado de las listas activas coincide con el catálogo."
      : `${updated} producto${updated === 1 ? "" : "s"} cambiarían. ${matched} coinciden y ${skipped} quedaron afuera por no tener match o ser ambiguos.`;
  }
  return `Se actualizaron ${updated} producto${updated === 1 ? "" : "s"} del catálogo.`;
}

export async function POST(request: Request) {
  const auth = await authorizeSupplierRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.message }, { status: auth.status });
  }

  let body: Record<string, unknown> = {};
  try {
    const parsed = await request.json();
    if (parsed == null) body = {};
    else if (typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
    } else body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  if (body.dry_run != null && typeof body.dry_run !== "boolean") {
    return NextResponse.json({ error: "dry_run tiene que ser boolean." }, { status: 400 });
  }
  if (body.only_active_lists != null && typeof body.only_active_lists !== "boolean") {
    return NextResponse.json(
      { error: "only_active_lists tiene que ser boolean." },
      { status: 400 },
    );
  }

  const dryRun = body.dry_run !== false;
  const onlyActiveLists = body.only_active_lists !== false;

  const db = await supplierDb(auth);
  if (!db) {
    return NextResponse.json(
      {
        error:
          "Esta operación con Bearer necesita SUPABASE_SERVICE_ROLE_KEY. La sesión admin puede usarse sin ese token.",
      },
      { status: 503 },
    );
  }

  const [productsResult, offersResult] = await Promise.all([
    loadCatalogProducts(db),
    loadSupplierOffers(db, { onlyActiveLists, condition: "sellado" }),
  ]);
  const error = productsResult.error ?? offersResult.error;
  if (error) {
    const status = schemaMissing(error) ? 503 : 500;
    return NextResponse.json(
      { error: schemaMissing(error) ? MIGRATION_HINT : error },
      { status },
    );
  }

  const plan = planBestSealedCatalogSync(productsResult.products, offersResult.offers);
  const changes = plan.preview.filter((row) => row.changed);
  const payload = {
    ok: true,
    dry_run: dryRun,
    only_active_lists: onlyActiveLists,
    matched: plan.preview.length,
    would_update: changes.length,
    updated: 0,
    skipped: plan.skipped.length,
    preview: plan.preview,
    skipped_preview: plan.skipped.slice(0, 40),
    summary: summary(changes.length, plan.preview.length, plan.skipped.length, true),
  };

  if (dryRun) return NextResponse.json(payload);

  const database = db;
  const now = new Date().toISOString();
  let cursor = 0;
  const failures: string[] = [];
  let applied = 0;
  async function worker() {
    while (cursor < changes.length) {
      const index = cursor;
      cursor += 1;
      const row = changes[index];
      if (!row) continue;
      const { error: updateError } = await database
        .from("ram_products")
        .update({
          cost_price: row.next_cost_usd,
          price: row.next_price_usd,
          stock: row.next_stock,
          updated_at: now,
        })
        .eq("id", row.product_id);
      if (updateError) failures.push(`${row.catalog_name}: ${updateError.message}`);
      else applied += 1;
    }
  }
  if (changes.length > 0) {
    await Promise.all(
      Array.from({ length: Math.min(8, changes.length) }, () => worker()),
    );
  }

  payload.updated = applied;
  payload.summary = summary(applied, plan.preview.length, plan.skipped.length, false);

  if (failures.length > 0) {
    return NextResponse.json(
      {
        ...payload,
        ok: false,
        dry_run: false,
        error:
          "Una parte de la actualización falló. No se borró ningún producto ni se tocó lo que no coincidía.",
        failures: failures.slice(0, 10),
      },
      { status: 500 },
    );
  }

  const logged = await db.from("supplier_sync_log").insert({
    list_id: null,
    dry_run: false,
    match_conditions: "sellado",
    matched: plan.preview.length,
    updated: applied,
    skipped: plan.skipped.length,
    details: {
      source: "sync-catalog",
      only_active_lists: onlyActiveLists,
      preview: plan.preview.slice(0, 200),
      skipped: plan.skipped.slice(0, 40),
    },
  });
  if (logged.error && !schemaMissing(logged.error.message)) {
    return NextResponse.json({
      ...payload,
      dry_run: false,
      warning: `Catálogo actualizado, pero el log de sync falló: ${logged.error.message}`,
    });
  }

  return NextResponse.json({ ...payload, dry_run: false });
}
