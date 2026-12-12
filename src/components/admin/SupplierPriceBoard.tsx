"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AdminFormModal } from "@/components/admin/AdminFormModal";
import { formatAmount } from "@/lib/format";
import { groupSupplierOffers } from "@/lib/supplier-prices/compare";
import { foldText } from "@/lib/supplier-prices/text";
import {
  CONDITION_LABELS,
  ITEM_CONDITIONS,
  type ItemCondition,
  type SupplierOffer,
} from "@/lib/supplier-prices/types";

const KNOWN_SUPPLIERS = [
  "Gm imports",
  "Di electronics",
  "Zentek BA",
  "Ventas Quiro CRIS",
  "GC Group",
  "Mayorista Cba SA",
  "Difusión Ventas Quiro/Naza",
];

const inputClass =
  "w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary";

const BADGE: Record<ItemCondition, string> = {
  sellado: "bg-success-soft text-success-dark",
  cpo: "bg-primary-soft text-primary-dark",
  open_box: "bg-warning-soft text-warning",
  activado: "bg-warning-soft text-warning",
  resellado: "bg-danger-soft text-sale",
  usado: "bg-danger-soft text-sale",
  tester: "bg-accent-soft text-muted",
  replica: "bg-danger-soft text-sale",
};

type ListRow = {
  id: string;
  supplier_name: string;
  supplier_key: string;
  list_date: string;
  source_chat: string | null;
  active: boolean;
  item_count: number;
};

type ItemRow = {
  id: string;
  list_id: string;
  supplier_name: string;
  supplier_key: string;
  list_date: string;
  model: string;
  normalized_key: string;
  condition: string;
  category: string;
  storage: string | null;
  ram: string | null;
  color: string | null;
  sku: string | null;
  cost_usd: number | string;
  ram_sale_price_usd: number | string;
  raw_line: string;
  active: boolean;
};

type CatalogMatch = {
  inCatalog: boolean;
  matchedCatalogProductId: number | null;
  matchedCatalogProductName: string | null;
};

type Payload = {
  lists: ListRow[];
  items: ItemRow[];
  truncated?: boolean;
  catalog_ready?: boolean;
  catalog_matches?: Record<string, CatalogMatch>;
};

type SyncRow = {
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

type SyncResult = {
  ok?: boolean;
  error?: string;
  warning?: string;
  dry_run?: boolean;
  matched?: number;
  would_update?: number;
  updated?: number;
  skipped?: number;
  summary?: string;
  preview?: SyncRow[];
};

type SyncPreview = {
  matched: number;
  updated: number;
  would_update?: number;
  skipped: number;
  preview: {
    product_id: number;
    name: string;
    previous_cost: number | null;
    cost_usd: number;
    previous_price: number;
    ram_sale_price_usd: number;
    previous_stock: number;
    next_stock: number;
  }[];
};

type IngestResult = {
  ok?: boolean;
  error?: string;
  warning?: string;
  dry_run?: boolean;
  parsed_count?: number;
  rejected?: number;
  conditions?: Record<string, number>;
  items?: {
    model: string;
    condition: ItemCondition;
    category: string;
    costUsd: number;
    ramSalePriceUsd: number;
    color: string | null;
  }[];
  sync?: SyncPreview | null;
};

function money(value: number | string | null | undefined): number {
  if (value == null || value === "") return 0;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function formatUsd(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  if (Number.isInteger(rounded)) return `USD ${formatAmount(rounded)}`;
  return `USD ${rounded.toLocaleString("es-AR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(iso: string): string {
  const [year, month, day] = iso.split("-");
  if (!year || !month || !day) return iso;
  return `${day}/${month}/${year}`;
}

function isCondition(value: string): value is ItemCondition {
  return (ITEM_CONDITIONS as readonly string[]).includes(value);
}

function toOffer(row: ItemRow): SupplierOffer | null {
  if (!isCondition(row.condition)) return null;
  return {
    id: row.id,
    listId: row.list_id,
    supplierName: row.supplier_name,
    supplierKey: row.supplier_key,
    listDate: row.list_date,
    model: row.model,
    normalizedKey: row.normalized_key,
    condition: row.condition,
    category: row.category || "Otros",
    storage: row.storage,
    ram: row.ram,
    color: row.color,
    costUsd: money(row.cost_usd),
    ramSalePriceUsd: money(row.ram_sale_price_usd),
    sku: row.sku,
    section: "",
    rawLine: row.raw_line,
    active: row.active,
  };
}

export function SupplierPriceBoard() {
  const [data, setData] = useState<Payload | null>(null);
  const [enabled, setEnabled] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [conditions, setConditions] = useState<Set<ItemCondition>>(
    () => new Set(["sellado"]),
  );
  const [category, setCategory] = useState("");
  const [open, setOpen] = useState(false);
  const [catalogView, setCatalogView] = useState<"all" | "suggested">("all");
  const [sortMode, setSortMode] = useState<"name" | "suppliers" | "savings">("name");
  const [syncOpen, setSyncOpen] = useState(false);
  const [syncPreview, setSyncPreview] = useState<SyncResult | null>(null);
  const [syncBusy, setSyncBusy] = useState<"preview" | "apply" | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [draftBusy, setDraftBusy] = useState<string | null>(null);
  const [draftLinks, setDraftLinks] = useState<
    Record<string, { id: number; name: string }>
  >({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/supplier-prices", { cache: "no-store" });
      const body = (await res.json()) as Payload & { error?: string };
      if (!res.ok) {
        setError(body.error ?? "No se pudieron cargar las listas");
        setData(null);
        return;
      }
      setData(body);
      setEnabled(new Set(body.lists.filter((list) => list.active).map((list) => list.id)));
    } catch {
      setError("No se pudieron cargar las listas");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // El resultado llega por red; no hay snapshot de servidor para estas listas.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const toggleList = async (list: ListRow, active: boolean) => {
    setEnabled((prev) => {
      const next = new Set(prev);
      if (active) next.add(list.id);
      else next.delete(list.id);
      return next;
    });
    const res = await fetch("/api/admin/supplier-prices", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ list_id: list.id, active }),
    });
    if (!res.ok) {
      setEnabled((prev) => {
        const next = new Set(prev);
        if (active) next.delete(list.id);
        else next.add(list.id);
        return next;
      });
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      setError(body?.error ?? "No se pudo actualizar el proveedor");
      return;
    }
    setData((current) =>
      current
        ? {
            ...current,
            lists: current.lists.map((row) =>
              row.id === list.id ? { ...row, active } : row,
            ),
            items: current.items.map((row) =>
              row.list_id === list.id ? { ...row, active } : row,
            ),
          }
        : current,
    );
  };

  const supplierGroups = useMemo(() => {
    const map = new Map<string, { name: string; lists: ListRow[] }>();
    for (const list of data?.lists ?? []) {
      const current = map.get(list.supplier_key);
      if (!current) {
        map.set(list.supplier_key, { name: list.supplier_name, lists: [list] });
      } else {
        current.lists.push(list);
        if (list.list_date > current.lists[0]!.list_date) current.name = list.supplier_name;
      }
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, "es"));
  }, [data]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const item of data?.items ?? []) {
      if (item.category) set.add(item.category);
    }
    return [...set].sort((a, b) => a.localeCompare(b, "es"));
  }, [data]);

  const groups = useMemo(() => {
    const needle = foldText(query.trim());
    const offers = (data?.items ?? [])
      .filter((item) => enabled.has(item.list_id))
      .map(toOffer)
      .filter((item): item is SupplierOffer => item != null)
      .filter((item) => conditions.has(item.condition))
      .filter((item) => !category || item.category === category)
      .filter((item) => {
        if (!needle) return true;
        const hay = foldText(
          `${item.model} ${item.category} ${item.supplierName} ${item.color ?? ""} ${item.storage ?? ""} ${item.ram ?? ""}`,
        );
        return hay.includes(needle);
      });
    return groupSupplierOffers(offers);
  }, [data, enabled, conditions, category, query]);

  const visibleGroups = useMemo(() => {
    const matches = data?.catalog_matches ?? {};
    const annotated = groups.map((group) => {
      const hit = matches[group.normalizedKey];
      const draft = draftLinks[group.normalizedKey];
      const inCatalog = Boolean(hit?.inCatalog || draft);
      return {
        ...group,
        inCatalog,
        matchedCatalogProductId: draft?.id ?? hit?.matchedCatalogProductId ?? null,
        matchedCatalogProductName:
          draft?.name ?? hit?.matchedCatalogProductName ?? null,
      };
    });
    const filtered =
      catalogView === "suggested"
        ? data?.catalog_ready
          ? annotated.filter((group) => !group.inCatalog)
          : []
        : annotated;
    const sorted = [...filtered];
    if (sortMode === "suppliers") {
      sorted.sort(
        (a, b) =>
          b.supplierCount - a.supplierCount ||
          (b.offers[0]?.spreadVsSecond ?? 0) - (a.offers[0]?.spreadVsSecond ?? 0) ||
          a.model.localeCompare(b.model, "es"),
      );
    } else if (sortMode === "savings") {
      sorted.sort(
        (a, b) =>
          (b.offers[0]?.spreadVsSecond ?? -1) - (a.offers[0]?.spreadVsSecond ?? -1) ||
          b.supplierCount - a.supplierCount ||
          a.model.localeCompare(b.model, "es"),
      );
    }
    return sorted;
  }, [groups, data, catalogView, sortMode, draftLinks]);

  const suggestedCount = useMemo(() => {
    if (!data?.catalog_ready) return 0;
    const matches = data.catalog_matches ?? {};
    const seen = new Set<string>();
    let count = 0;
    for (const item of data.items) {
      if (item.condition !== "sellado" || !enabled.has(item.list_id)) continue;
      if (seen.has(item.normalized_key)) continue;
      seen.add(item.normalized_key);
      if (!matches[item.normalized_key]?.inCatalog && !draftLinks[item.normalized_key]) {
        count += 1;
      }
    }
    return count;
  }, [data, enabled, draftLinks]);

  const runCatalogSync = async (dryRun: boolean) => {
    setSyncBusy(dryRun ? "preview" : "apply");
    setSyncError(null);
    try {
      const res = await fetch("/api/admin/supplier-prices/sync-catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dry_run: dryRun, only_active_lists: true }),
      });
      const body = (await res.json()) as SyncResult;
      if (!res.ok) {
        setSyncError(body.error ?? "No se pudo sincronizar el catálogo");
        if (body.preview) {
          setSyncPreview(body);
          setSyncOpen(true);
        }
        return;
      }
      if (dryRun) {
        setSyncPreview(body);
        setSyncOpen(true);
        return;
      }
      setSyncNotice(
        body.warning ?? body.summary ?? `Se actualizaron ${body.updated ?? 0} productos.`,
      );
      setSyncOpen(false);
      setSyncPreview(null);
    } catch {
      setSyncError("No se pudo sincronizar el catálogo");
    } finally {
      setSyncBusy(null);
    }
  };

  const createDraft = async (normalizedKey: string) => {
    setDraftBusy(normalizedKey);
    setError(null);
    try {
      const res = await fetch("/api/admin/supplier-prices/create-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ normalized_key: normalizedKey }),
      });
      const body = (await res.json()) as {
        error?: string;
        product_id?: number;
        name?: string;
        inCatalog?: boolean;
        matchedCatalogProductId?: number | null;
        matchedCatalogProductName?: string | null;
      };
      if (res.status === 409 && body.inCatalog) {
        setData((current) =>
          current
            ? {
                ...current,
                catalog_matches: {
                  ...current.catalog_matches,
                  [normalizedKey]: {
                    inCatalog: true,
                    matchedCatalogProductId: body.matchedCatalogProductId ?? null,
                    matchedCatalogProductName: body.matchedCatalogProductName ?? null,
                  },
                },
              }
            : current,
        );
        setError(body.error ?? "Ese producto ya está en el catálogo.");
        return;
      }
      if (!res.ok || !body.product_id || !body.name) {
        setError(body.error ?? "No se pudo crear el borrador");
        return;
      }
      setDraftLinks((prev) => ({
        ...prev,
        [normalizedKey]: { id: body.product_id!, name: body.name! },
      }));
    } catch {
      setError("No se pudo crear el borrador");
    } finally {
      setDraftBusy(null);
    }
  };

  const toggleCondition = (condition: ItemCondition) => {
    setConditions((prev) => {
      const next = new Set(prev);
      if (next.has(condition)) next.delete(condition);
      else next.add(condition);
      return next;
    });
  };

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Precios Proveedores</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Compará listas de WhatsApp. El sellado no se mezcla con CPO, open box,
            activado, usado, tester ni réplica. Precio RAM = (costo / 0.87) + 30,
            redondeado al múltiplo de 5 USD.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="cursor-pointer rounded-[9px] border-none bg-primary px-4 py-2.5 text-sm font-bold !text-white"
        >
          Importar lista
        </button>
      </div>

      <section className="mb-4 rounded-xl border border-border bg-surface p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-bold">Actualizar precios del catálogo</h2>
            <p className="mt-1 max-w-2xl text-[13px] text-muted">
              Toma el proveedor <strong>sellado</strong> más barato de las listas activas
              y actualiza costo, precio RAM y stock de los productos que coinciden.
              No crea ni borra productos, y no toca los que no matchean.
            </p>
          </div>
          <button
            type="button"
            disabled={syncBusy != null}
            onClick={() => void runCatalogSync(true)}
            className="cursor-pointer rounded-[9px] border border-primary bg-primary-soft px-4 py-2.5 text-sm font-bold text-primary-dark disabled:opacity-50"
          >
            {syncBusy === "preview" ? "Revisando…" : "Sincronizar precios del catálogo"}
          </button>
        </div>
        {syncError && !syncOpen ? (
          <p className="mt-3 text-sm font-semibold text-sale">{syncError}</p>
        ) : null}
        {syncNotice ? (
          <p className="mt-3 text-sm font-semibold text-success-dark">{syncNotice}</p>
        ) : null}
      </section>

      {error && (
        <p className="mb-4 rounded-lg bg-danger-soft px-3 py-2 text-sm font-semibold text-sale">
          {error}
        </p>
      )}

      <div className="mb-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_220px]">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder='Buscar: "iPhone 18 Pro Max", "PS5", "AirPods"'
          className={inputClass}
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className={inputClass}
        >
          <option value="">Todas las categorías</option>
          {categories.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setConditions(new Set(ITEM_CONDITIONS))}
          className={`cursor-pointer rounded-full border px-3 py-1 text-[12.5px] font-semibold ${
            conditions.size === ITEM_CONDITIONS.length
              ? "border-primary bg-primary-soft text-primary-dark"
              : "border-border bg-surface text-muted"
          }`}
        >
          Todas
        </button>
        <button
          type="button"
          onClick={() => {
            if (catalogView === "suggested") {
              setCatalogView("all");
              return;
            }
            setCatalogView("suggested");
            setSortMode("suppliers");
            setConditions(new Set(["sellado"]));
          }}
          className={`cursor-pointer rounded-full border px-3 py-1 text-[12.5px] font-semibold ${
            catalogView === "suggested"
              ? "border-transparent bg-primary-soft text-primary-dark"
              : "border-border bg-surface text-muted"
          }`}
        >
          Sugeridos (no están en catálogo){data?.catalog_ready ? ` · ${suggestedCount}` : ""}
        </button>
        <select
          value={sortMode}
          onChange={(event) =>
            setSortMode(event.target.value as "name" | "suppliers" | "savings")
          }
          className="rounded-full border border-border bg-surface px-3 py-1 text-[12.5px] font-semibold text-foreground outline-none"
          aria-label="Orden"
        >
          <option value="name">Orden: nombre</option>
          <option value="suppliers">Orden: más proveedores</option>
          <option value="savings">Orden: mayor ahorro</option>
        </select>
        {ITEM_CONDITIONS.map((condition) => {
          const on = conditions.has(condition);
          return (
            <button
              key={condition}
              type="button"
              onClick={() => toggleCondition(condition)}
              className={`cursor-pointer rounded-full border px-3 py-1 text-[12.5px] font-semibold ${
                on ? `border-transparent ${BADGE[condition]}` : "border-border bg-surface text-muted"
              }`}
            >
              {CONDITION_LABELS[condition]}
            </button>
          );
        })}
      </div>

      <div className="mb-6 rounded-xl border border-border bg-surface p-4">
        <div className="mb-2 text-[11px] font-bold tracking-wide text-muted uppercase">
          Proveedores activos
        </div>
        {loading && !data ? (
          <p className="text-sm text-muted">Cargando listas…</p>
        ) : supplierGroups.length === 0 ? (
          <p className="text-sm text-muted">Todavía no hay listas guardadas.</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {supplierGroups.map((group) => {
              const allOn = group.lists.every((list) => enabled.has(list.id));
              return (
                <div key={group.lists[0]!.supplier_key} className="rounded-lg bg-background p-3">
                  <label className="flex items-center gap-2 text-sm font-semibold">
                    <input
                      type="checkbox"
                      checked={allOn}
                      onChange={() => {
                        for (const list of group.lists) {
                          if (enabled.has(list.id) !== !allOn) {
                            void toggleList(list, !allOn);
                          }
                        }
                      }}
                    />
                    {group.name}
                  </label>
                  <div className="mt-2 flex flex-wrap gap-2 pl-6">
                    {group.lists.map((list) => (
                      <label
                        key={list.id}
                        className="flex items-center gap-1.5 text-[12.5px] text-muted"
                      >
                        <input
                          type="checkbox"
                          checked={enabled.has(list.id)}
                          onChange={(e) => void toggleList(list, e.target.checked)}
                        />
                        {formatDate(list.list_date)}
                        {!list.active ? " · anterior" : ""}
                      </label>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {loading && !data ? null : groups.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-surface px-6 py-12 text-center">
          <div className="font-semibold">No hay productos para esos filtros</div>
          <p className="mt-1 text-sm text-muted">
            Importá una lista o activá otro proveedor, condición o categoría.
          </p>
        </div>
      ) : visibleGroups.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-surface px-6 py-12 text-center">
          <div className="font-semibold">No hay sugeridos con estos filtros</div>
          <p className="mt-1 text-sm text-muted">
            Los productos sellados de las listas activas ya están en el catálogo, o el
            cruce todavía no está listo.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-muted">
            {visibleGroups.length} producto{visibleGroups.length === 1 ? "" : "s"} comparado
            {visibleGroups.length === 1 ? "" : "s"}
            {data?.truncated ? " · se muestran las listas más recientes" : ""}
            {data?.catalog_ready === false ? " · no pude cruzar con el catálogo" : ""}
          </p>
          {visibleGroups.map((group) => (
            <article
              key={group.key}
              className="rounded-xl border border-border bg-surface p-4"
            >
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold">{group.model}</h2>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${BADGE[group.condition]}`}>
                  {CONDITION_LABELS[group.condition]}
                </span>
                {data?.catalog_ready ? (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      group.inCatalog
                        ? "bg-success-soft text-success-dark"
                        : "bg-primary-soft text-primary-dark"
                    }`}
                  >
                    {group.inCatalog ? "En catálogo" : "Sugerido"}
                  </span>
                ) : null}
                <span className="text-[12.5px] text-muted">
                  {group.category}
                  {group.ram ? ` · RAM ${group.ram}` : ""}
                  {group.storage ? ` · ${group.storage}` : ""}
                </span>
                {!group.inCatalog && data?.catalog_ready && group.condition === "sellado" ? (
                  <button
                    type="button"
                    disabled={draftBusy === group.normalizedKey}
                    onClick={() => void createDraft(group.normalizedKey)}
                    className="cursor-pointer rounded-lg border border-border bg-background px-3 py-1 text-[12.5px] font-semibold disabled:opacity-50"
                  >
                    {draftBusy === group.normalizedKey ? "Creando…" : "Agregar como borrador"}
                  </button>
                ) : null}
                {draftLinks[group.normalizedKey] ? (
                  <span className="text-[12.5px] font-semibold text-success-dark">
                    Borrador creado ·{" "}
                    <a
                      href={`/admin/productos?editar=${draftLinks[group.normalizedKey]!.id}`}
                      className="underline"
                    >
                      Editar
                    </a>
                  </span>
                ) : group.inCatalog && group.matchedCatalogProductId ? (
                  <a
                    href={`/admin/productos?editar=${group.matchedCatalogProductId}`}
                    className="text-[12.5px] font-semibold underline"
                  >
                    Editar en productos
                  </a>
                ) : null}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] border-collapse text-left text-[13px]">
                  <thead className="text-muted">
                    <tr>
                      <th className="px-2 py-1.5 font-bold">#</th>
                      <th className="px-2 py-1.5 font-bold">Proveedor</th>
                      <th className="px-2 py-1.5 font-bold">Fecha</th>
                      <th className="px-2 py-1.5 font-bold">Detalle</th>
                      <th className="px-2 py-1.5 font-bold">Costo USD</th>
                      <th className="px-2 py-1.5 font-bold">Precio RAM USD</th>
                      <th className="px-2 py-1.5 font-bold">Vs #2</th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.offers.map((offer) => (
                      <tr key={`${offer.listId ?? offer.supplierKey}-${offer.rank}`} className="border-t border-border-soft">
                        <td className="px-2 py-2 font-bold text-primary-dark">#{offer.rank}</td>
                        <td className="px-2 py-2 font-semibold">{offer.supplierName}</td>
                        <td className="px-2 py-2 whitespace-nowrap">{formatDate(offer.listDate)}</td>
                        <td className="px-2 py-2 text-muted">{offer.color || "—"}</td>
                        <td className="px-2 py-2 whitespace-nowrap tabular-nums">{formatUsd(offer.costUsd)}</td>
                        <td className="px-2 py-2 whitespace-nowrap font-semibold tabular-nums">
                          {formatUsd(offer.ramSalePriceUsd)}
                        </td>
                        <td className="px-2 py-2 whitespace-nowrap text-muted">
                          {offer.rank === 1 && offer.spreadVsSecond != null
                            ? `${formatUsd(offer.spreadVsSecond)} menos`
                            : offer.rank === 1
                              ? "Único"
                              : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {group.supplierCount > group.offers.length && (
                <p className="mt-2 text-[12.5px] text-muted">
                  y {group.supplierCount - group.offers.length} proveedor
                  {group.supplierCount - group.offers.length === 1 ? "" : "es"} más
                </p>
              )}
            </article>
          ))}
        </div>
      )}

      {open ? (
        <ImportModal
          onClose={() => setOpen(false)}
          onSaved={() => {
            setOpen(false);
            void load();
          }}
        />
      ) : null}
      {syncOpen && syncPreview ? (
        <CatalogSyncModal
          preview={syncPreview}
          busy={syncBusy === "apply"}
          error={syncError}
          onClose={() => {
            if (syncBusy) return;
            setSyncOpen(false);
          }}
          onApply={() => void runCatalogSync(false)}
        />
      ) : null}
    </div>
  );
}

function CatalogSyncModal({
  preview,
  busy,
  error,
  onClose,
  onApply,
}: {
  preview: SyncResult;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onApply: () => void;
}) {
  const changes = (preview.preview ?? []).filter((row) => row.changed);
  const count = preview.would_update ?? changes.length;
  return (
    <AdminFormModal
      open
      title="Actualizar precios del catálogo"
      onClose={onClose}
      maxWidth="5xl"
      onSubmit={(event) => {
        event.preventDefault();
        if (count > 0) onApply();
      }}
    >
      <p className="text-sm text-muted">
        {preview.summary} El precio de venta es (costo / 0.87) + 30, redondeado de 5 en
        5. Si el stock está en 0, pasa a 1. No se elimina nada.
      </p>
      {changes.length === 0 ? (
        <p className="mt-4 rounded-lg bg-primary-softer px-3 py-3 text-sm font-semibold">
          Los precios del catálogo ya coinciden con el sellado más barato.
        </p>
      ) : (
        <div className="mt-4 max-h-[50vh] overflow-auto rounded-lg border border-border">
          <table className="w-full min-w-[860px] border-collapse text-left text-[12.5px]">
            <thead className="sticky top-0 bg-surface text-muted">
              <tr>
                <th className="px-2 py-2 font-bold">Catálogo</th>
                <th className="px-2 py-2 font-bold">Canónico</th>
                <th className="px-2 py-2 font-bold">Proveedor</th>
                <th className="px-2 py-2 font-bold">Costo</th>
                <th className="px-2 py-2 font-bold">Precio</th>
                <th className="px-2 py-2 font-bold">Δ</th>
                <th className="px-2 py-2 font-bold">Stock</th>
              </tr>
            </thead>
            <tbody>
              {changes.map((row) => {
                const up = row.price_delta_usd > 0;
                const down = row.price_delta_usd < 0;
                return (
                  <tr key={row.product_id} className="border-t border-border-soft">
                    <td className="px-2 py-2 font-semibold">{row.catalog_name}</td>
                    <td className="px-2 py-2">{row.canonical_product}</td>
                    <td className="px-2 py-2 whitespace-nowrap">
                      {row.supplier_name}
                      <div className="text-[11px] text-muted">{formatDate(row.list_date)}</div>
                    </td>
                    <td className="px-2 py-2 whitespace-nowrap tabular-nums">
                      {row.previous_cost_usd == null ? "—" : formatUsd(row.previous_cost_usd)}
                      {" → "}
                      {formatUsd(row.next_cost_usd)}
                    </td>
                    <td className="px-2 py-2 whitespace-nowrap tabular-nums">
                      {formatUsd(row.previous_price_usd)} → {formatUsd(row.next_price_usd)}
                    </td>
                    <td
                      className={`px-2 py-2 font-bold whitespace-nowrap tabular-nums ${
                        up ? "text-sale" : down ? "text-success-dark" : "text-muted"
                      }`}
                    >
                      {up ? "+" : down ? "−" : ""}
                      {formatUsd(Math.abs(row.price_delta_usd))}
                    </td>
                    <td className="px-2 py-2 whitespace-nowrap tabular-nums">
                      {row.previous_stock} → {row.next_stock}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {error ? <p className="mt-3 text-sm font-semibold text-sale">{error}</p> : null}
      {preview.warning ? (
        <p className="mt-3 text-sm font-semibold text-warning">{preview.warning}</p>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={busy || count === 0}
          className="cursor-pointer rounded-lg border-none bg-primary px-4 py-2.5 text-sm font-bold !text-white disabled:opacity-50"
        >
          {busy ? "Aplicando…" : `Aplicar actualización (${count} productos)`}
        </button>
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          className="cursor-pointer rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-semibold disabled:opacity-50"
        >
          Cancelar
        </button>
      </div>
    </AdminFormModal>
  );
}

function ImportModal({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: () => void;
}) {
  const [supplierName, setSupplierName] = useState("");
  const [listDate, setListDate] = useState(() =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Argentina/Buenos_Aires",
    }).format(new Date()),
  );
  const [sourceChat, setSourceChat] = useState("");
  const [rawText, setRawText] = useState("");
  const [syncCatalog, setSyncCatalog] = useState(false);
  const [busy, setBusy] = useState<"analyze" | "save" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<IngestResult | null>(null);

  const submit = async (dryRun: boolean) => {
    setBusy(dryRun ? "analyze" : "save");
    setError(null);
    try {
      const res = await fetch("/api/admin/supplier-prices/ingest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplier_name: supplierName,
          list_date: listDate,
          source_chat: sourceChat,
          raw_text: rawText,
          dry_run: dryRun,
          sync_catalog: syncCatalog,
        }),
      });
      const body = (await res.json()) as IngestResult;
      if (!res.ok) {
        setError(body.error ?? "No se pudo importar");
        setPreview(body.parsed_count ? body : null);
        return;
      }
      if (dryRun) {
        setPreview(body);
        return;
      }
      setRawText("");
      setPreview(null);
      onSaved();
    } catch {
      setError("No se pudo importar la lista");
    } finally {
      setBusy(null);
    }
  };

  return (
    <AdminFormModal
      open
      title="Importar lista de WhatsApp"
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault();
        void submit(false);
      }}
      maxWidth="3xl"
    >
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <label className="mb-1 block text-[12px] font-semibold text-muted">
            Proveedor
          </label>
          <input
            className={inputClass}
            list="supplier-price-names"
            value={supplierName}
            onChange={(e) => setSupplierName(e.target.value)}
            placeholder="Gm imports"
            required
          />
          <datalist id="supplier-price-names">
            {KNOWN_SUPPLIERS.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </div>
        <div>
          <label className="mb-1 block text-[12px] font-semibold text-muted">
            Fecha de la lista
          </label>
          <input
            className={inputClass}
            type="date"
            value={listDate}
            onChange={(e) => setListDate(e.target.value)}
            required
          />
        </div>
        <div className="md:col-span-2">
          <label className="mb-1 block text-[12px] font-semibold text-muted">
            Chat de origen (opcional)
          </label>
          <input
            className={inputClass}
            value={sourceChat}
            onChange={(e) => setSourceChat(e.target.value)}
            placeholder="Ventas Quiro CRIS"
          />
        </div>
      </div>
      <textarea
        value={rawText}
        onChange={(e) => {
          setRawText(e.target.value);
          setPreview(null);
        }}
        placeholder="Pegá la lista de WhatsApp: secciones, emojis, USD, GB y condición."
        className="mt-3 min-h-[220px] w-full rounded-lg border border-border bg-background px-3 py-2.5 font-mono text-[12.5px] leading-relaxed text-foreground outline-none focus:border-primary"
        required
      />
      <label className="mt-3 flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          className="mt-1"
          checked={syncCatalog}
          onChange={(e) => setSyncCatalog(e.target.checked)}
        />
        <span>
          Sincronizar catálogo con ítems <strong>sellados</strong> que coincidan por
          modelo. Actualiza costo, precio RAM y stock en 0. No borra productos ni
          toca los que no matchean.
        </span>
      </label>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy != null}
          onClick={(event) => {
            const form = event.currentTarget.form;
            if (form && !form.reportValidity()) return;
            void submit(true);
          }}
          className="cursor-pointer rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-semibold disabled:opacity-50"
        >
          {busy === "analyze" ? "Analizando…" : "Analizar"}
        </button>
        <button
          type="submit"
          disabled={busy != null}
          className="cursor-pointer rounded-lg border-none bg-primary px-4 py-2.5 text-sm font-bold !text-white disabled:opacity-50"
        >
          {busy === "save" ? "Guardando…" : "Guardar en Supabase"}
        </button>
      </div>
      {error && <p className="mt-3 text-sm font-semibold text-sale">{error}</p>}
      {preview?.warning && (
        <p className="mt-3 text-sm font-semibold text-warning">{preview.warning}</p>
      )}
      {preview?.parsed_count != null && (
        <div className="mt-4 rounded-lg bg-primary-softer p-3 text-sm">
          <div className="font-semibold">
            {preview.parsed_count} productos
            {preview.dry_run ? " (vista previa, sin guardar)" : ""}
          </div>
          <div className="mt-1 flex flex-wrap gap-2">
            {Object.entries(preview.conditions ?? {}).map(([condition, count]) => (
              <span
                key={condition}
                className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  isCondition(condition) ? BADGE[condition] : "bg-accent-soft text-muted"
                }`}
              >
                {isCondition(condition) ? CONDITION_LABELS[condition] : condition}: {count}
              </span>
            ))}
          </div>
          {preview.sync && (
            <p className="mt-2 text-muted">
              Catálogo: {preview.sync.would_update ?? preview.sync.preview.length} para
              actualizar, {preview.sync.skipped} sin match o ambiguos. No se elimina nada.
            </p>
          )}
        </div>
      )}
    </AdminFormModal>
  );
}
