import type {
  ComparisonGroup,
  RankedOffer,
  SupplierOffer,
} from "./types";

function cheapestBySupplier(offers: SupplierOffer[]): SupplierOffer[] {
  const best = new Map<string, SupplierOffer>();
  for (const offer of offers) {
    const current = best.get(offer.supplierKey);
    if (!current || offer.costUsd < current.costUsd) best.set(offer.supplierKey, offer);
  }
  return [...best.values()].sort((a, b) => {
    if (a.costUsd !== b.costUsd) return a.costUsd - b.costUsd;
    return a.supplierName.localeCompare(b.supplierName, "es");
  });
}

/** Agrupa por producto normalizado + condición y rankea los 3 proveedores más baratos. */
export function groupSupplierOffers(
  offers: SupplierOffer[],
  limit = 3,
): ComparisonGroup[] {
  const buckets = new Map<string, SupplierOffer[]>();
  for (const offer of offers) {
    const key = `${offer.normalizedKey}|${offer.condition}`;
    const list = buckets.get(key) ?? [];
    list.push(offer);
    buckets.set(key, list);
  }

  const groups: ComparisonGroup[] = [];
  for (const [key, bucket] of buckets) {
    const ranked = cheapestBySupplier(bucket);
    const top = ranked.slice(0, limit);
    const second = ranked[1];
    const first = ranked[0];
    if (!first) continue;
    const offersRanked: RankedOffer[] = top.map((offer, index) => ({
      ...offer,
      rank: index + 1,
      spreadVsSecond:
        index === 0 && second ? Math.round((second.costUsd - offer.costUsd) * 100) / 100 : null,
    }));
    groups.push({
      key,
      model: first.model,
      normalizedKey: first.normalizedKey,
      condition: first.condition,
      category: first.category,
      storage: first.storage,
      ram: first.ram,
      offers: offersRanked,
      supplierCount: ranked.length,
    });
  }

  return groups.sort((a, b) => a.model.localeCompare(b.model, "es"));
}
