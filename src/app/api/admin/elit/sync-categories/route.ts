import { NextResponse } from "next/server";
import { authorizeSupplierRequest } from "@/lib/supplier-prices/authorize";
import { supplierDb } from "@/lib/supplier-prices/db";
import { ElitApiError, fetchAllElitProducts, getElitConfig } from "@/lib/elit/client";
import { ELIT_ROOT_CATEGORY, buildElitTree, countTree } from "@/lib/elit/categories";
import { SyncError, syncElitTree } from "@/lib/elit/sync-tree";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Crea la categoría INFORMATICA y, debajo, el árbol de Elit:
 * INFORMATICA > categoría de Elit > subcategoría de Elit.
 * Por defecto es dry run: solo informa qué crearía. Body: { "dry_run": false }.
 * Autoriza igual que la ingesta de proveedores (admin o Bearer).
 */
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
  const dryRun = body.dry_run !== false;

  const config = getElitConfig();
  if (!config) {
    return NextResponse.json(
      { error: "Faltan ELIT_USER_ID y ELIT_TOKEN en las variables de entorno." },
      { status: 503 },
    );
  }

  let tree: ReturnType<typeof buildElitTree>;
  try {
    tree = buildElitTree(await fetchAllElitProducts(config));
  } catch (error) {
    const status = error instanceof ElitApiError ? 502 : 500;
    const message = error instanceof ElitApiError ? error.message : "No se pudo consultar Elit.";
    return NextResponse.json({ error: message }, { status });
  }
  if (tree.length === 0) {
    return NextResponse.json(
      { error: "Elit no devolvió categorías. Revisá ELIT_API_BASE_URL y el formato de respuesta." },
      { status: 502 },
    );
  }

  const counts = countTree(tree);
  if (dryRun) {
    return NextResponse.json({
      dry_run: true,
      category: ELIT_ROOT_CATEGORY,
      ...counts,
      tree: tree.slice(0, 12).map((n) => ({ [n.name]: n.children.map((c) => c.name) })),
    });
  }

  const db = await supplierDb(auth);
  if (!db) {
    return NextResponse.json(
      { error: "Esta operación con Bearer necesita SUPABASE_SERVICE_ROLE_KEY." },
      { status: 503 },
    );
  }

  try {
    const result = await syncElitTree(db, tree);
    return NextResponse.json({
      dry_run: false,
      category: ELIT_ROOT_CATEGORY,
      ...counts,
      created: result.created,
      removed_legacy_flat: result.removedLegacyFlat,
    });
  } catch (error) {
    if (error instanceof SyncError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}
