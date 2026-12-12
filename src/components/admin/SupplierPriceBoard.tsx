"use client";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { AdminFormModal } from "@/components/admin/AdminFormModal";
import { formatAmount } from "@/lib/format";
import { categoryRank } from "@/lib/supplier-prices/canonicalize";
import {
  groupSupplierOffers,
  runnerUpSavings,
  type RunnerUpSavings,
} from "@/lib/supplier-prices/compare";
import { foldText } from "@/lib/supplier-prices/text";
import {
  CONDITION_LABELS,
  ITEM_CONDITIONS,
  type ComparisonGroup,
  type ItemCondition,
  type SupplierOffer,
} from "@/lib/supplier-prices/types";

type ConditionFilter =
  | "sellado"
  | "cpo"
  | "open_box"
  | "activado_resellado"
  | "usado_tester"
  | "replica"
  | "todos";

type SortKey = "category" | "savings" | "suppliers" | "cost";

const CONDITION_FILTERS: { id: ConditionFilter; label: string; values: ItemCondition[] }[] = [
  { id: "sellado", label: "Sellado", values: ["sellado"] },
  { id: "cpo", label: "CPO", values: ["cpo"] },
  { id: "open_box", label: "Open Box", values: ["open_box"] },
  { id: "activado_resellado", label: "Activado / Resellado", values: ["activado", "resellado"] },
  { id: "usado_tester", label: "Usado / Tester", values: ["usado", "tester"] },
  { id: "replica", label: "Réplica", values: ["replica"] },
  { id: "todos", label: "Todos", values: [...ITEM_CONDITIONS] },
];

const SORTS: { id: SortKey; label: string }[] = [
  { id: "category", label: "Categoría y producto" },
  { id: "savings", label: "Mayor ahorro" },
  { id: "suppliers", label: "Más proveedores" },
  { id: "cost", label: "Menor costo" },
];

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

type Payload = {
  lists: ListRow[];
  items: ItemRow[];
  truncated?: boolean;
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

function formatListDay(iso: string): string {
  const [, month, day] = iso.split("-");
  if (!month || !day) return iso;
  return `${day}/${month}`;
}

function formatPct(value: number): string {
  return `${value.toLocaleString("es-AR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}%`;
}

function diffVsBest(cost: number, best: number): string {
  const diff = Math.round((cost - best) * 100) / 100;
  if (diff <= 0) return "Mejor precio";
  const amount = Number.isInteger(diff)
    ? formatAmount(diff)
    : diff.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `+$${amount} USD`;
}

function priceSummary(group: ComparisonGroup, savings: RunnerUpSavings): string {
  const best = group.offers[0];
  if (!best) return group.model;
  const tie = savings.kind === "tie" ? " (empate)" : "";
  const lines = [
    `${group.model} · ${CONDITION_LABELS[group.condition]}`,
    `Mejor costo: ${formatUsd(best.costUsd)} — ${savings.leaderNames.join(" / ")}${tie}`,
    `Precio venta RAM: ${formatUsd(best.ramSalePriceUsd)}`,
  ];
  if (savings.kind === "savings" && savings.runnerUpName) {
    lines.push(`Ahorro vs ${savings.runnerUpName}: ${formatUsd(savings.amountUsd)}`);
  }
  return lines.join("\n");
}

function sortGroups(groups: ComparisonGroup[], sort: SortKey): ComparisonGroup[] {
  const copy = [...groups];
  copy.sort((a, b) => {
    if (sort === "savings") {
      const delta = runnerUpSavings(b.offers).amountUsd - runnerUpSavings(a.offers).amountUsd;
      if (delta !== 0) return delta;
    } else if (sort === "suppliers") {
      if (b.supplierCount !== a.supplierCount) return b.supplierCount - a.supplierCount;
    } else if (sort === "cost") {
      const delta = (a.offers[0]?.costUsd ?? 0) - (b.offers[0]?.costUsd ?? 0);
      if (delta !== 0) return delta;
    } else {
      const byCategory = categoryRank(a.category) - categoryRank(b.category);
      if (byCategory !== 0) return byCategory;
      if (a.category !== b.category) return a.category.localeCompare(b.category, "es");
    }
    return a.model.localeCompare(b.model, "es");
  });
  return copy;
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
  const [conditionFilter, setConditionFilter] = useState<ConditionFilter>("sellado");
  const [sort, setSort] = useState<SortKey>("category");
  const [category, setCategory] = useState("");
  const [multiOnly, setMultiOnly] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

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

  const filteredGroups = useMemo(() => {
    const needle = foldText(query.trim());
    const allowed = new Set(
      CONDITION_FILTERS.find((filter) => filter.id === conditionFilter)?.values ?? ["sellado"],
    );
    const offers = (data?.items ?? [])
      .filter((item) => enabled.has(item.list_id))
      .map(toOffer)
      .filter((item): item is SupplierOffer => item != null)
      .filter((item) => allowed.has(item.condition))
      .filter((item) => {
        if (!needle) return true;
        const hay = foldText(
          `${item.model} ${item.category} ${item.supplierName} ${item.color ?? ""} ${item.storage ?? ""} ${item.ram ?? ""} ${item.rawLine}`,
        );
        return hay.includes(needle);
      });
    const grouped = groupSupplierOffers(offers);
    return multiOnly ? grouped.filter((group) => group.supplierCount >= 2) : grouped;
  }, [data, enabled, conditionFilter, multiOnly, query]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const group of filteredGroups) {
      counts.set(group.category, (counts.get(group.category) ?? 0) + 1);
    }
    return [...counts.entries()]
      .filter(([, count]) => count > 0)
      .sort((a, b) => categoryRank(a[0]) - categoryRank(b[0]) || a[0].localeCompare(b[0], "es"));
  }, [filteredGroups]);

  const activeCategory = categoryCounts.some(([name]) => name === category) ? category : "";

  const groups = useMemo(() => {
    const visible = activeCategory
      ? filteredGroups.filter((group) => group.category === activeCategory)
      : filteredGroups;
    return sortGroups(visible, sort);
  }, [filteredGroups, activeCategory, sort]);

  const copyPrice = async (group: ComparisonGroup) => {
    try {
      await navigator.clipboard.writeText(priceSummary(group, runnerUpSavings(group.offers)));
      setCopied(group.key);
      window.setTimeout(() => {
        setCopied((current) => (current === group.key ? null : current));
      }, 1600);
    } catch {
      setError("No se pudo copiar el precio");
    }
  };

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Precios Proveedores</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            El mismo producto de cada proveedor, del más barato al más caro.
            Precio RAM = (costo / 0.87) + 30, al múltiplo de 5 USD.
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

      {error && (
        <p className="mb-4 rounded-lg bg-danger-soft px-3 py-2 text-sm font-semibold text-sale">
          {error}
        </p>
      )}

      <div className="mb-4 space-y-3">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar: airpods, iphone 17 pro max, ps5"
          aria-label="Buscar"
          className={inputClass}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-[12px] font-semibold text-muted">Estado</span>
            <select
              value={conditionFilter}
              onChange={(e) => setConditionFilter(e.target.value as ConditionFilter)}
              className={inputClass}
            >
              {CONDITION_FILTERS.map((filter) => (
                <option key={filter.id} value={filter.id}>
                  {filter.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[12px] font-semibold text-muted">Ordenar por</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              className={inputClass}
            >
              {SORTS.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="text-sm text-muted">
          {groups.length} producto{groups.length === 1 ? "" : "s"} con los filtros actuales
          {data?.truncated ? " · se muestran las listas más recientes" : ""}
        </p>
        {categoryCounts.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setCategory("")}
              className={`cursor-pointer rounded-full border px-3 py-1 text-[12.5px] font-semibold ${
                activeCategory === ""
                  ? "border-primary bg-primary-soft text-primary-dark"
                  : "border-border bg-surface text-muted"
              }`}
            >
              Todos {filteredGroups.length}
            </button>
            {categoryCounts.map(([name, count]) => (
              <button
                key={name}
                type="button"
                onClick={() => setCategory(name)}
                className={`cursor-pointer rounded-full border px-3 py-1 text-[12.5px] font-semibold ${
                  activeCategory === name
                    ? "border-primary bg-primary-soft text-primary-dark"
                    : "border-border bg-surface text-muted"
                }`}
              >
                {name} {count}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mb-6 rounded-xl border border-border bg-surface p-4">
        <Switch
          checked={multiOnly}
          onChange={setMultiOnly}
          label="Solo productos con 2+ proveedores"
          hint="Para comparar el mismo producto entre listas."
        />
        <div className="mt-4 border-t border-border-soft pt-4">
          <div className="mb-2 text-[11px] font-bold tracking-wide text-muted uppercase">
            Listas de proveedores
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
                    <Switch
                      checked={allOn}
                      onChange={(next) => {
                        for (const list of group.lists) {
                          if (enabled.has(list.id) !== next) void toggleList(list, next);
                        }
                      }}
                      label={group.name}
                    />
                    <div className="mt-3 flex flex-col gap-2 pl-1">
                      {group.lists.map((list) => (
                        <Switch
                          key={list.id}
                          checked={enabled.has(list.id)}
                          onChange={(next) => void toggleList(list, next)}
                          label={`Lista ${formatListDay(list.list_date)}`}
                          hint={
                            list.active
                              ? `${list.item_count} ítems`
                              : `Lista anterior · ${list.item_count} ítems`
                          }
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {loading && !data ? null : groups.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-surface px-6 py-12 text-center">
          <div className="font-semibold">No hay productos para esos filtros</div>
          <p className="mt-1 text-sm text-muted">
            Importá una lista o activá otro proveedor, estado o categoría.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full min-w-[980px] border-collapse text-left text-[13px]">
            <thead className="bg-background text-[11px] tracking-wide text-muted uppercase">
              <tr>
                <th className="px-3 py-2.5 font-bold">Producto</th>
                <th className="px-3 py-2.5 font-bold">Estado</th>
                <th className="px-3 py-2.5 font-bold">Mejor proveedor</th>
                <th className="px-3 py-2.5 font-bold">Mejor costo</th>
                <th className="px-3 py-2.5 font-bold">Precio venta RAM</th>
                <th className="px-3 py-2.5 font-bold">Ahorro vs 2do mejor</th>
                <th className="px-3 py-2.5 font-bold">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((group) => {
                const best = group.offers[0];
                if (!best) return null;
                const savings = runnerUpSavings(group.offers);
                const openDetail = expanded === group.key;
                const supplierLabel = `${savings.leaderNames.join(" / ")}${savings.kind === "tie" ? " (empate)" : ""}`;
                const supplierNoun = group.supplierCount === 1 ? "proveedor" : "proveedores";
                return (
                  <Fragment key={group.key}>
                    <tr className="border-t border-border align-top">
                      <td className="px-3 py-3">
                        <div className="font-bold text-foreground">{group.model}</div>
                        <div className="text-[12px] text-muted">
                          {group.category} · {group.supplierCount} {supplierNoun}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-bold ${BADGE[group.condition]}`}>
                          {CONDITION_LABELS[group.condition]}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-semibold">{supplierLabel}</div>
                        <div className="text-[12px] text-muted">Lista {formatListDay(best.listDate)}</div>
                      </td>
                      <td className="px-3 py-3 font-bold whitespace-nowrap tabular-nums">
                        {formatUsd(best.costUsd)}
                      </td>
                      <td className="px-3 py-3 font-bold whitespace-nowrap tabular-nums">
                        {formatUsd(best.ramSalePriceUsd)}
                      </td>
                      <td className="px-3 py-3">
                        {savings.kind === "savings" && savings.percent != null ? (
                          <div>
                            <div className="font-semibold whitespace-nowrap tabular-nums">
                              {formatUsd(savings.amountUsd)}
                            </div>
                            <div className="text-[12px] text-muted">
                              {formatPct(savings.percent)} vs {savings.runnerUpName}
                            </div>
                          </div>
                        ) : savings.kind === "tie" ? (
                          <span className="font-semibold">Empate</span>
                        ) : (
                          <span className="text-muted">Un solo proveedor</span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => void copyPrice(group)}
                            className="cursor-pointer rounded-lg border border-border bg-background px-2.5 py-1.5 text-[12.5px] font-semibold"
                          >
                            {copied === group.key ? "Copiado" : "Copiar precio"}
                          </button>
                          <button
                            type="button"
                            aria-expanded={openDetail}
                            onClick={() => setExpanded(openDetail ? null : group.key)}
                            className="cursor-pointer rounded-lg border border-border bg-background px-2.5 py-1.5 text-[12.5px] font-semibold"
                          >
                            Detalle ({group.offers.length})
                          </button>
                        </div>
                      </td>
                    </tr>
                    {openDetail && (
                      <tr className="border-t border-border-soft bg-background">
                        <td colSpan={7} className="px-3 py-3">
                          <div className="overflow-x-auto">
                            <table className="w-full min-w-[760px] border-collapse text-left text-[12.5px]">
                              <thead className="text-muted">
                                <tr>
                                  <th className="px-2 py-1.5 font-bold">#</th>
                                  <th className="px-2 py-1.5 font-bold">Proveedor</th>
                                  <th className="px-2 py-1.5 font-bold">Fecha</th>
                                  <th className="px-2 py-1.5 font-bold">Costo USD</th>
                                  <th className="px-2 py-1.5 font-bold">Precio RAM USD</th>
                                  <th className="px-2 py-1.5 font-bold">Diferencia vs #1</th>
                                  <th className="px-2 py-1.5 font-bold">Notas</th>
                                </tr>
                              </thead>
                              <tbody>
                                {group.offers.map((offer) => (
                                  <tr
                                    key={`${offer.listId ?? offer.supplierKey}-${offer.rank}`}
                                    className="border-t border-border-soft"
                                  >
                                    <td className="px-2 py-2 font-bold text-primary-dark">#{offer.rank}</td>
                                    <td className="px-2 py-2 font-semibold">{offer.supplierName}</td>
                                    <td className="px-2 py-2 whitespace-nowrap">{formatDate(offer.listDate)}</td>
                                    <td className="px-2 py-2 whitespace-nowrap tabular-nums">{formatUsd(offer.costUsd)}</td>
                                    <td className="px-2 py-2 whitespace-nowrap tabular-nums">{formatUsd(offer.ramSalePriceUsd)}</td>
                                    <td className="px-2 py-2 whitespace-nowrap">
                                      {diffVsBest(offer.costUsd, best.costUsd)}
                                    </td>
                                    <td className="px-2 py-2 text-muted">
                                      {offer.color ? <div>Color: {offer.color}</div> : null}
                                      <div className="break-words">{offer.rawLine || "—"}</div>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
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
    </div>
  );
}

function Switch({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  hint?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex cursor-pointer items-center gap-3 text-left"
    >
      <span
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
          checked ? "bg-primary" : "bg-muted-soft"
        }`}
      >
        <span
          className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-transform ${
            checked ? "translate-x-5" : "translate-x-0.5"
          }`}
        />
      </span>
      <span>
        <span className="block text-sm font-semibold text-foreground">{label}</span>
        {hint ? <span className="block text-[12px] text-muted">{hint}</span> : null}
      </span>
    </button>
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
