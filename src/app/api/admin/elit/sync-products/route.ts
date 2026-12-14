import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { authorizeSupplierRequest, type SupplierAuth } from "@/lib/supplier-prices/authorize";
import { supplierDb } from "@/lib/supplier-prices/db";
import { ElitApiError, fetchAllElitProducts, getElitConfig } from "@/lib/elit/client";
import { buildElitTree, elitLeafLookup } from "@/lib/elit/categories";
import { SyncError, syncElitTree } from "@/lib/elit/sync-tree";
import {
  ELIT_PROVIDER_NAME,
  isDirectSupplierImage,
  planElitProduct,
  toInsertRow,
  type ElitProductPlan,
} from "@/lib/elit/products";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;

const MIGRATION_HINT =
  "Falta correr scripts/migrations/20261214130000_elit_products.sql en el SQL Editor de Supabase.";

type Existing = {
  id: number;
  elit_id: number;
  cost_price: number | string | null;
  price: number | string;
  stock: number;
  active: boolean | null;
  image_url: string | null;
};

const n = (v: number | string | null) => (v == null ? null : Number(v));

function chunk<T>(list: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

type Update = {
  id: number;
  patch: Record<string, unknown>;
};

/**
 * Sincroniza los productos de Elit en ram_products (categoría INFORMATICA).
 *
 * El catálogo público solo muestra productos activos, y para Elit "activo"
 * significa "tiene stock":
 * - Con stock: se crea (si no existe) o se reactiva.
 * - Sin stock, o ya no figura en Elit: stock 0 y se oculta. No se muestra
 *   como agotado: directamente no aparece.
 * - Los que nunca tuvieron stock no se crean; se crean cuando aparece stock.
 * Existentes: se actualizan costo, precio, stock y activo. No se tocan nombre,
 * fotos ni descripción. Los productos que no son de Elit no se tocan.
 */
async function run(auth: Extract<SupplierAuth, { ok: true }>, dryRun: boolean) {
  const config = getElitConfig();
  if (!config) {
    return NextResponse.json(
      { error: "Faltan ELIT_USER_ID y ELIT_TOKEN en las variables de entorno." },
      { status: 503 },
    );
  }

  let elit;
  try {
    elit = await fetchAllElitProducts(config);
  } catch (error) {
    const status = error instanceof ElitApiError ? 502 : 500;
    const message = error instanceof ElitApiError ? error.message : "No se pudo consultar Elit.";
    return NextResponse.json({ error: message }, { status });
  }

  const tree = buildElitTree(elit);
  const leafFor = elitLeafLookup(tree);
  const plans: ElitProductPlan[] = [];
  let skipped = 0;
  for (const product of elit) {
    const plan = planElitProduct(product, leafFor);
    if (plan) plans.push(plan);
    else skipped++;
  }
  // Una respuesta vacía o rota no puede ocultar todo el catálogo.
  if (plans.length === 0) {
    return NextResponse.json(
      { error: "Elit no devolvió productos importables. No se modificó nada." },
      { status: 502 },
    );
  }

  const db = await supplierDb(auth);
  if (!db) {
    return NextResponse.json(
      { error: "Esta operación con Bearer necesita SUPABASE_SERVICE_ROLE_KEY." },
      { status: 503 },
    );
  }

  // Productos ya importados (paginado: Supabase devuelve hasta 1000 por consulta).
  const existing = new Map<number, Existing>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from("ram_products")
      .select("id, elit_id, cost_price, price, stock, active, image_url")
      .not("elit_id", "is", null)
      .order("id", { ascending: true })
      .range(from, from + 999);
    if (error) {
      const missing = /elit_id/.test(error.message);
      return NextResponse.json(
        { error: missing ? MIGRATION_HINT : error.message },
        { status: missing ? 409 : 500 },
      );
    }
    for (const row of (data ?? []) as Existing[]) existing.set(Number(row.elit_id), row);
    if ((data?.length ?? 0) < 1000) break;
  }

  const toCreate: ElitProductPlan[] = [];
  const toUpdate: Update[] = [];
  let unchanged = 0;
  let skippedNoStock = 0;
  let toShow = 0;
  let toHide = 0;

  const seen = new Set<number>();
  for (const plan of plans) {
    seen.add(plan.elitId);
    const row = existing.get(plan.elitId);
    const shouldBeActive = plan.stock > 0;
    if (!row) {
      if (shouldBeActive) toCreate.push(plan);
      else skippedNoStock++;
      continue;
    }
    const migrateImage =
      isDirectSupplierImage(row.image_url) && plan.imageUrls.length > 0;
    if (
      n(row.cost_price) !== plan.costUsd ||
      Number(row.price) !== plan.priceUsd ||
      row.stock !== plan.stock ||
      (row.active ?? true) !== shouldBeActive ||
      migrateImage
    ) {
      if (shouldBeActive && !(row.active ?? true)) toShow++;
      if (!shouldBeActive && (row.active ?? true)) toHide++;
      toUpdate.push({
        id: row.id,
        patch: {
          cost_price: plan.costUsd,
          price: plan.priceUsd,
          stock: plan.stock,
          active: shouldBeActive,
          updated_at: new Date().toISOString(),
          // Importado antes con la URL directa del proveedor: se pasa a la ruta propia.
          ...(migrateImage
            ? { image_url: plan.imageUrls[0], image_urls: plan.imageUrls }
            : {}),
        },
      });
    } else {
      unchanged++;
    }
  }

  // Ya no figuran en Elit: se ocultan.
  let removedFromElit = 0;
  for (const [elitId, row] of existing) {
    if (seen.has(elitId)) continue;
    if (row.stock === 0 && row.active === false) continue;
    removedFromElit++;
    if (row.active ?? true) toHide++;
    toUpdate.push({
      id: row.id,
      patch: { stock: 0, active: false, updated_at: new Date().toISOString() },
    });
  }

  const summary = {
    elit_total: elit.length,
    importable: plans.length,
    skipped_invalid: skipped,
    skipped_no_stock: skippedNoStock,
    to_create: toCreate.length,
    to_update: toUpdate.length,
    to_show_again: toShow,
    to_hide: toHide,
    removed_from_elit: removedFromElit,
    unchanged,
  };

  if (dryRun) {
    return NextResponse.json({
      dry_run: true,
      ...summary,
      sample: toCreate.slice(0, 8).map((p) => ({
        nombre: p.name,
        costo_usd: p.costUsd,
        precio_usd: p.priceUsd,
        stock: p.stock,
        subcategoria: p.subcategory,
      })),
    });
  }

  if (toCreate.length > 0) {
    try {
      await syncElitTree(db, tree);
    } catch (error) {
      if (error instanceof SyncError) {
        return NextResponse.json({ error: error.message }, { status: error.status });
      }
      throw error;
    }

    // Marcas nuevas (ram_brands.name es único).
    const brands = [...new Set(toCreate.map((p) => p.brand))].map((name) => ({
      name,
      active: true,
    }));
    const brandRes = await db
      .from("ram_brands")
      .upsert(brands, { onConflict: "name", ignoreDuplicates: true });
    if (brandRes.error) {
      return NextResponse.json({ error: brandRes.error.message }, { status: 500 });
    }

    // Proveedor "Elit" para el filtro del admin (la tabla no tiene nombre único).
    const providerRes = await db
      .from("ram_providers")
      .select("id")
      .eq("name", ELIT_PROVIDER_NAME)
      .limit(1);
    if (!providerRes.error && (providerRes.data?.length ?? 0) === 0) {
      await db.from("ram_providers").insert({ name: ELIT_PROVIDER_NAME });
    }
  }

  for (const batch of chunk(toCreate, 200)) {
    const { error } = await db.from("ram_products").insert(batch.map(toInsertRow));
    if (error) {
      return NextResponse.json(
        { error: `Falló la creación: ${error.message}`, ...summary },
        { status: 500 },
      );
    }
  }

  let updateErrors = 0;
  for (const batch of chunk(toUpdate, 20)) {
    const results = await Promise.all(
      batch.map(({ id, patch }) => db.from("ram_products").update(patch).eq("id", id)),
    );
    updateErrors += results.filter((r) => r.error).length;
  }

  return NextResponse.json({
    dry_run: false,
    ...summary,
    created: toCreate.length,
    updated: toUpdate.length - updateErrors,
    update_errors: updateErrors,
  });
}

/** Botón del admin o Bearer con SUPPLIER_INGEST_SECRET. Dry run por defecto. */
export async function POST(request: Request) {
  const auth = await authorizeSupplierRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.message }, { status: auth.status });
  }

  let body: Record<string, unknown> = {};
  try {
    const parsed = await request.json();
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      body = parsed as Record<string, unknown>;
    }
  } catch {
    // Sin body: dry run.
  }
  if (body.dry_run != null && typeof body.dry_run !== "boolean") {
    return NextResponse.json({ error: "dry_run tiene que ser boolean." }, { status: 400 });
  }
  return run(auth, body.dry_run !== false);
}

function cronAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  const header = request.headers.get("authorization");
  const token = header ? /^Bearer\s+(\S+)\s*$/i.exec(header)?.[1] : undefined;
  if (!secret || !token) return false;
  const a = createHash("sha256").update(token).digest();
  const b = createHash("sha256").update(secret).digest();
  return timingSafeEqual(a, b);
}

/**
 * Ejecución automática (Vercel Cron manda `Authorization: Bearer $CRON_SECRET`).
 * Sincroniza de verdad, sin simulación. Sin el secreto correcto: 401.
 */
export async function GET(request: Request) {
  if (!cronAuthorized(request)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  return run({ ok: true, via: "bearer" }, false);
}
