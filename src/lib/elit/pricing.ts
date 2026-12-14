/**
 * `precio` de Elit viene SIN impuestos; el costo real de la tienda es el que
 * incluye IVA (21% o 10,5% según el producto, campo `iva`). Algunos productos
 * traen además `impuesto_interno` (%): Elit lo suma al IVA en su propio PVP
 * (precio × (1 + (iva + interno)/100)) y lo factura, así que también entra.
 */
export function elitCostWithIvaUsd(
  precio: number,
  ivaPct: number,
  internalTaxPct = 0,
): number {
  if (!Number.isFinite(precio) || precio <= 0) return 0;
  const pct = (v: number) => (Number.isFinite(v) && v > 0 ? v : 0);
  const taxes = pct(ivaPct) + pct(internalTaxPct);
  return Math.round(precio * (1 + taxes / 100) * 100) / 100;
}

/** Costo con IVA (USD) + 15%, + 30 USD, redondeado al múltiplo de 5 más cercano. */
export const ELIT_MARKUP_PCT = 15;
export const ELIT_FLAT_USD = 30;
export const ELIT_ROUND_TO = 5;

export function elitSalePriceUsd(costUsd: number): number {
  if (!Number.isFinite(costUsd) || costUsd <= 0) return 0;
  const raw = costUsd * (1 + ELIT_MARKUP_PCT / 100) + ELIT_FLAT_USD;
  return Math.round(raw / ELIT_ROUND_TO) * ELIT_ROUND_TO;
}
