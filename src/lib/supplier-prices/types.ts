export const ITEM_CONDITIONS = [
  "sellado",
  "cpo",
  "open_box",
  "activado",
  "resellado",
  "usado",
  "tester",
  "replica",
] as const;

export type ItemCondition = (typeof ITEM_CONDITIONS)[number];

export const CONDITION_LABELS: Record<ItemCondition, string> = {
  sellado: "Sellado",
  cpo: "CPO",
  open_box: "Open Box",
  activado: "Activado",
  resellado: "Resellado",
  usado: "Usado",
  tester: "Tester",
  replica: "Réplica",
};

export type ParsedSupplierItem = {
  model: string;
  normalizedKey: string;
  condition: ItemCondition;
  category: string;
  storage: string | null;
  ram: string | null;
  color: string | null;
  costUsd: number;
  ramSalePriceUsd: number;
  sku: string | null;
  section: string;
  rawLine: string;
};

export type SupplierOffer = ParsedSupplierItem & {
  id?: string;
  listId?: string;
  supplierName: string;
  supplierKey: string;
  listDate: string;
  active?: boolean;
};

export type RankedOffer = SupplierOffer & {
  rank: number;
  /** Diferencia de costo USD del #2 contra este #1. Solo en el puesto 1. */
  spreadVsSecond: number | null;
};

export type ComparisonGroup = {
  key: string;
  model: string;
  normalizedKey: string;
  condition: ItemCondition;
  category: string;
  storage: string | null;
  ram: string | null;
  offers: RankedOffer[];
  supplierCount: number;
};

export type CatalogSyncUpdate = {
  productId: number;
  name: string;
  costUsd: number;
  ramSalePriceUsd: number;
  previousCost: number | null;
  previousPrice: number;
  previousStock: number;
  nextStock: number;
  condition: ItemCondition;
  normalizedKey: string;
};

export type CatalogSyncSkip = {
  reason: string;
  productId?: number;
  name?: string;
  model?: string;
};

export type CatalogSyncPlan = {
  updates: CatalogSyncUpdate[];
  skipped: CatalogSyncSkip[];
};

export function isItemCondition(value: string): value is ItemCondition {
  return (ITEM_CONDITIONS as readonly string[]).includes(value);
}
