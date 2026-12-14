"use client";

import { useState } from "react";

type Result = { ok: boolean; status: number; body: unknown } | null;

const btn =
  "rounded-lg px-4 py-2.5 text-sm font-semibold disabled:opacity-50";

export default function AdminElitPage() {
  const [loading, setLoading] = useState<string | null>(null);
  const [result, setResult] = useState<Result>(null);

  async function run(
    endpoint: "sync-categories" | "sync-products",
    dryRun: boolean,
  ) {
    if (
      !dryRun &&
      !window.confirm(
        endpoint === "sync-categories"
          ? "Esto crea la categoría INFORMATICA y sus subcategorías de Elit en la tienda. ¿Continuar?"
          : "Esto crea los productos nuevos de Elit y actualiza costo, precio y stock de los ya importados. ¿Continuar?",
      )
    ) {
      return;
    }
    setLoading(`${endpoint}:${dryRun ? "dry" : "real"}`);
    setResult(null);
    try {
      const res = await fetch(`/api/admin/elit/${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dry_run: dryRun }),
      });
      const body = await res.json().catch(() => ({ error: "Respuesta no válida." }));
      setResult({ ok: res.ok, status: res.status, body });
    } catch {
      setResult({ ok: false, status: 0, body: { error: "No se pudo conectar." } });
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-foreground">Elit</h1>
        <p className="text-sm text-muted">
          Prueba de la conexión con la API de Elit y sincronización de categorías.
        </p>
      </div>

      <div className="rounded-xl border border-border bg-surface p-5">
        <div className="mb-1 text-sm font-bold">Categorías → INFORMATICA</div>
        <p className="mb-4 text-[13px] text-muted-soft">
          Simular consulta Elit y muestra el árbol que se crearía, sin escribir nada. Crear
          categorías agrega INFORMATICA, las categorías de Elit y sus subcategorías (no pisa
          las existentes). Antes hay que correr la migración del árbol en Supabase.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={loading !== null}
            onClick={() => run("sync-categories", true)}
            className={`${btn} border border-border text-foreground`}
          >
            {loading === "sync-categories:dry" ? "Consultando…" : "Simular"}
          </button>
          <button
            type="button"
            disabled={loading !== null}
            onClick={() => run("sync-categories", false)}
            className={`${btn} bg-primary !text-white`}
          >
            {loading === "sync-categories:real" ? "Creando…" : "Crear categorías"}
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-surface p-5">
        <div className="mb-1 text-sm font-bold">Productos de Elit</div>
        <p className="mb-4 text-[13px] text-muted-soft">
          Precio de venta = (costo con IVA × 1,15 + 30 USD), redondeado al múltiplo de 5
          más cercano. Solo se publican los productos con stock: los que se quedan sin
          stock (o ya no figuran en Elit) se ocultan, y se vuelven a mostrar cuando
          Elit repone. Los que nunca tuvieron stock no se crean. Se actualizan costo,
          precio y stock; nombre, fotos y descripción no se tocan.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={loading !== null}
            onClick={() => run("sync-products", true)}
            className={`${btn} border border-border text-foreground`}
          >
            {loading === "sync-products:dry" ? "Consultando…" : "Simular productos"}
          </button>
          <button
            type="button"
            disabled={loading !== null}
            onClick={() => run("sync-products", false)}
            className={`${btn} bg-primary !text-white`}
          >
            {loading === "sync-products:real" ? "Importando…" : "Importar productos"}
          </button>
        </div>
      </div>

      {result && (
        <div
          className={`rounded-xl border p-4 ${
            result.ok ? "border-border bg-surface" : "border-red-500/50 bg-red-500/5"
          }`}
        >
          <div className="mb-2 text-sm font-bold">
            {result.ok ? "OK" : "Error"} · HTTP {result.status}
          </div>
          <pre className="max-h-[420px] overflow-auto whitespace-pre-wrap text-xs text-foreground">
            {JSON.stringify(result.body, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
