import { NextResponse } from "next/server";
import { planCatalogSync } from "@/lib/supplier-prices/catalog-sync";
import { authorizeSupplierRequest } from "@/lib/supplier-prices/authorize";
import {
  argentinaToday,
  isIsoDate,
  MIGRATION_HINT,
  schemaMissing,
  supplierDb,
} from "@/lib/supplier-prices/db";
import {
  normalizeIncomingItem,
  parseWhatsAppPriceList,
} from "@/lib/supplier-prices/parse-whatsapp";
import { supplierKeyFromName } from "@/lib/supplier-prices/text";
import {
  isItemCondition,
  type CatalogSyncUpdate,
  type ItemCondition,
  type ParsedSupplierItem,
} from "@/lib/supplier-prices/types";
import type { SupabaseClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_TEXT = 400_000;
const MAX_ITEMS = 5_000;

type ProductRow = {
  id: number | string;
  name: string;
  cost_price: number | string | null;
  price: number | string;
  stock: number | string;
  storage: string | null;
  ram: string | null;
};

function asNumber(value: number | string | null | undefined): number | null {
  if (value == null || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

function conditionCounts(items: ParsedSupplierItem[]) {
  const counts: Record<string, number> = {};
  for (const item of items) counts[item.condition] = (counts[item.condition] ?? 0) + 1;
  return counts;
}

function parseConditions(value: unknown): ItemCondition[] | null {
  if (value == null) return ["sellado"];
  if (!Array.isArray(value) || value.length === 0) return ["sellado"];
  const out: ItemCondition[] = [];
  for (const entry of value) {
    if (typeof entry !== "string" || !isItemCondition(entry)) return null;
    if (!out.includes(entry)) out.push(entry);
  }
  return out;
}

async function insertItems(
  db: SupabaseClient,
  rows: Record<string, unknown>[],
) {
  for (let i = 0; i < rows.length; i += 400) {
    const slice = rows.slice(i, i + 400);
    const { error } = await db.from("supplier_price_items").insert(slice);
    if (error) throw new Error(error.message);
  }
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

  const supplierName =
    typeof body.supplier_name === "string" ? body.supplier_name.trim() : "";
  if (!supplierName || supplierName.length > 120) {
    return NextResponse.json(
      { error: "supplier_name es obligatorio (máx. 120 caracteres)." },
      { status: 400 },
    );
  }

  const listDateRaw =
    typeof body.list_date === "string" && body.list_date.trim()
      ? body.list_date.trim()
      : argentinaToday();
  if (!isIsoDate(listDateRaw)) {
    return NextResponse.json(
      { error: "list_date tiene que ser YYYY-MM-DD." },
      { status: 400 },
    );
  }

  const rawText = typeof body.raw_text === "string" ? body.raw_text : "";
  if (rawText.length > MAX_TEXT) {
    return NextResponse.json(
      { error: "El texto de la lista es demasiado largo." },
      { status: 400 },
    );
  }

  const sourceChat =
    typeof body.source_chat === "string" ? body.source_chat.trim().slice(0, 160) : "";
  const dryRun = body.dry_run === true;
  const syncCatalog = body.sync_catalog === true;
  const deactivatePrevious = body.deactivate_previous !== false;
  const matchConditions = parseConditions(body.match_conditions);
  if (!matchConditions) {
    return NextResponse.json(
      { error: "match_conditions tiene un valor inválido." },
      { status: 400 },
    );
  }

  let items: ParsedSupplierItem[] = [];
  let rejected = 0;
  if (Array.isArray(body.items) && body.items.length > 0) {
    if (body.items.length > MAX_ITEMS) {
      return NextResponse.json(
        { error: `Máximo ${MAX_ITEMS} ítems por lista.` },
        { status: 400 },
      );
    }
    for (const entry of body.items) {
      if (!entry || typeof entry !== "object") {
        rejected += 1;
        continue;
      }
      const item = normalizeIncomingItem(entry as Record<string, unknown>);
      if (!item) rejected += 1;
      else items.push(item);
    }
  } else if (rawText.trim()) {
    items = parseWhatsAppPriceList(rawText);
  } else {
    return NextResponse.json(
      { error: "Enviá raw_text o items." },
      { status: 400 },
    );
  }

  if (items.length === 0) {
    return NextResponse.json(
      {
        error:
          "No pude leer productos. Revisá que cada línea tenga modelo y precio en USD.",
        rejected,
      },
      { status: 400 },
    );
  }
  if (items.length > MAX_ITEMS) {
    return NextResponse.json(
      { error: `Máximo ${MAX_ITEMS} ítems por lista.` },
      { status: 400 },
    );
  }

  const db = await supplierDb(auth);
  if (!db) {
    return NextResponse.json(
      {
        error:
          "La ingesta con Bearer necesita SUPABASE_SERVICE_ROLE_KEY. La sesión admin puede usarse sin ese token.",
      },
      { status: 503 },
    );
  }

  let sync: {
    matched: number;
    updated: number;
    would_update: number;
    skipped: number;
    preview: unknown[];
    skipped_preview: unknown[];
  } | null = null;
  let pendingWrites: CatalogSyncUpdate[] = [];

  if (syncCatalog) {
    const productsResult = await db
      .from("ram_products")
      .select("id, name, cost_price, price, stock, storage, ram");
    if (productsResult.error) {
      return NextResponse.json(
        { error: productsResult.error.message },
        { status: 500 },
      );
    }
    const products = ((productsResult.data ?? []) as ProductRow[]).map((row) => ({
      id: Number(row.id),
      name: row.name,
      costPrice: asNumber(row.cost_price),
      price: asNumber(row.price) ?? 0,
      stock: asNumber(row.stock) ?? 0,
      storage: row.storage ?? "",
      ram: row.ram ?? "",
    }));
    const plan = planCatalogSync(products, items, {
      conditions: matchConditions,
    });
    pendingWrites = plan.updates.filter(
      (row) =>
        row.previousCost !== row.costUsd ||
        row.previousPrice !== row.ramSalePriceUsd ||
        row.previousStock !== row.nextStock,
    );
    sync = {
      matched: plan.updates.length,
      updated: 0,
      would_update: pendingWrites.length,
      skipped: plan.skipped.length,
      preview: plan.updates.slice(0, 80).map((row) => ({
        product_id: row.productId,
        name: row.name,
        previous_cost: row.previousCost,
        cost_usd: row.costUsd,
        previous_price: row.previousPrice,
        ram_sale_price_usd: row.ramSalePriceUsd,
        previous_stock: row.previousStock,
        next_stock: row.nextStock,
        condition: row.condition,
      })),
      skipped_preview: plan.skipped.slice(0, 40),
    };
  }

  if (dryRun) {
    return NextResponse.json({
      ok: true,
      dry_run: true,
      supplier_name: supplierName,
      list_date: listDateRaw,
      list_id: null,
      parsed_count: items.length,
      rejected,
      conditions: conditionCounts(items),
      items: items.slice(0, 200),
      sync,
    });
  }

  const supplierKey = supplierKeyFromName(supplierName);
  const existing = await db
    .from("supplier_lists")
    .select("id")
    .eq("supplier_key", supplierKey)
    .eq("list_date", listDateRaw)
    .maybeSingle();

  if (existing.error) {
    const status = schemaMissing(existing.error.message) ? 503 : 500;
    return NextResponse.json(
      {
        error: schemaMissing(existing.error.message)
          ? MIGRATION_HINT
          : existing.error.message,
      },
      { status },
    );
  }

  let listId = existing.data?.id as string | undefined;
  // Misma (supplier_key, list_date): se actualiza la lista y se reemplazan sus ítems.
  if (listId) {
    const updated = await db
      .from("supplier_lists")
      .update({
        supplier_name: supplierName,
        source_chat: sourceChat || null,
        raw_text: rawText || null,
        active: true,
        item_count: items.length,
        updated_at: new Date().toISOString(),
      })
      .eq("id", listId);
    if (updated.error) {
      return NextResponse.json({ error: updated.error.message }, { status: 500 });
    }
    const removed = await db.from("supplier_price_items").delete().eq("list_id", listId);
    if (removed.error) {
      return NextResponse.json({ error: removed.error.message }, { status: 500 });
    }
  } else {
    const inserted = await db
      .from("supplier_lists")
      .insert({
        supplier_name: supplierName,
        supplier_key: supplierKey,
        list_date: listDateRaw,
        source_chat: sourceChat || null,
        raw_text: rawText || null,
        active: true,
        item_count: items.length,
      })
      .select("id")
      .single();
    if (inserted.error || !inserted.data) {
      const message = inserted.error?.message ?? "No se pudo guardar la lista";
      const status = schemaMissing(message) ? 503 : 500;
      return NextResponse.json(
        { error: schemaMissing(message) ? MIGRATION_HINT : message },
        { status },
      );
    }
    listId = inserted.data.id as string;
  }

  try {
    await insertItems(
      db,
      items.map((item) => ({
        list_id: listId,
        supplier_name: supplierName,
        supplier_key: supplierKey,
        list_date: listDateRaw,
        model: item.model,
        normalized_key: item.normalizedKey,
        condition: item.condition,
        category: item.category,
        storage: item.storage,
        ram: item.ram,
        color: item.color,
        sku: item.sku,
        cost_usd: item.costUsd,
        ram_sale_price_usd: item.ramSalePriceUsd,
        raw_line: item.rawLine,
        active: true,
      })),
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudieron guardar los ítems";
    return NextResponse.json({ error: message }, { status: 500 });
  }

  if (deactivatePrevious) {
    const listsOff = await db
      .from("supplier_lists")
      .update({ active: false, updated_at: new Date().toISOString() })
      .eq("supplier_key", supplierKey)
      .neq("id", listId);
    if (listsOff.error) {
      return NextResponse.json({ error: listsOff.error.message }, { status: 500 });
    }
    const itemsOff = await db
      .from("supplier_price_items")
      .update({ active: false })
      .eq("supplier_key", supplierKey)
      .neq("list_id", listId);
    if (itemsOff.error) {
      return NextResponse.json({ error: itemsOff.error.message }, { status: 500 });
    }
  }

  if (!dryRun && sync && pendingWrites.length > 0) {
    const database = db;
    const now = new Date().toISOString();
    let cursor = 0;
    const failures: string[] = [];
    let applied = 0;
    async function worker() {
      while (cursor < pendingWrites.length) {
        const index = cursor;
        cursor += 1;
        const row = pendingWrites[index];
        if (!row) continue;
        const { error } = await database
          .from("ram_products")
          .update({
            cost_price: row.costUsd,
            price: row.ramSalePriceUsd,
            stock: row.nextStock,
            updated_at: now,
          })
          .eq("id", row.productId);
        if (error) failures.push(`${row.name}: ${error.message}`);
        else applied += 1;
      }
    }
    await Promise.all(
      Array.from({ length: Math.min(8, pendingWrites.length) }, () => worker()),
    );
    sync.updated = applied;
    if (failures.length > 0) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "La lista quedó guardada, pero una parte del sync de catálogo falló. No se borró ningún producto.",
          failures: failures.slice(0, 10),
          list_id: listId,
          sync,
        },
        { status: 500 },
      );
    }
  }

  if (sync) {
    const { error } = await db.from("supplier_sync_log").insert({
      list_id: listId,
      dry_run: false,
      match_conditions: matchConditions.join(","),
      matched: sync.matched,
      updated: sync.updated,
      skipped: sync.skipped,
      details: {
        preview: sync.preview,
        skipped: sync.skipped_preview,
      },
    });
    if (error && !schemaMissing(error.message)) {
      return NextResponse.json(
        {
          ok: true,
          warning: `Lista guardada, pero el log de sync falló: ${error.message}`,
          list_id: listId,
          parsed_count: items.length,
          conditions: conditionCounts(items),
          sync,
        },
        { status: 200 },
      );
    }
  }

  return NextResponse.json({
    ok: true,
    dry_run: false,
    supplier_name: supplierName,
    supplier_key: supplierKey,
    list_date: listDateRaw,
    list_id: listId,
    parsed_count: items.length,
    rejected,
    conditions: conditionCounts(items),
    items: items.slice(0, 200),
    sync,
  });
}
