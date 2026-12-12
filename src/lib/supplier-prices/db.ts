import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { SupplierAuth } from "./authorize";

export async function supplierDb(
  auth: Extract<SupplierAuth, { ok: true }>,
): Promise<SupabaseClient | null> {
  const service = createServiceClient();
  if (service) return service;
  if (auth.via === "bearer") return null;
  return createClient();
}

export function argentinaToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(new Date());
}

export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function schemaMissing(message: string): boolean {
  return /supplier_lists|supplier_price_items|supplier_sync_log|schema cache|does not exist/i.test(
    message,
  );
}

export const MIGRATION_HINT =
  "Falta aplicar scripts/migrations/20261212040100_supplier_prices.sql en Supabase.";
