/**
 * Precio de venta RAM Informática en USD:
 * round_to_nearest_5((cost / 0.87) + 30)
 */
export function ramSalePriceUsd(costUsd: number): number {
  if (!Number.isFinite(costUsd) || costUsd <= 0) return 0;
  return Math.round((costUsd / 0.87 + 30) / 5) * 5;
}
