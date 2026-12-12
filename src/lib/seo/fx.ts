import { cache } from "react";

/** Cotización blue venta, la misma fuente que muestra el equivalente en pesos. */
export const fetchBlueVenta = cache(async (): Promise<number | null> => {
  try {
    const res = await fetch("https://dolarapi.com/v1/dolares/blue", {
      next: { revalidate: 300 },
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { venta?: number };
    const venta = Number(data.venta);
    return venta > 0 ? venta : null;
  } catch {
    return null;
  }
});
