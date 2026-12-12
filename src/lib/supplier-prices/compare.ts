import type {
  ComparisonGroup,
  RankedOffer,
  SupplierOffer,
} from "./types";

export type RunnerUpSavings = {
  kind: "only" | "tie" | "savings";
  amountUsd: number;
  /** Un decimal. Base: precio del siguiente proveedor más caro. */
  percent: number | null;
  runnerUpName: string | null;
  leaderNames: string[];
};

export function runnerUpSavings(
  offers: { costUsd: number; supplierName: string }[],
): RunnerUpSavings {
  const first = offers[0];
  if (!first) {
    return {
      kind: "only",
      amountUsd: 0,
      percent: null,
      runnerUpName: null,
      leaderNames: [],
    };
  }
  const leaderNames = offers
    .filter((offer) => offer.costUsd === first.costUsd)
    .map((offer) => offer.supplierName);
  const runner = offers.find((offer) => offer.costUsd > first.costUsd);
  if (!runner) {
    return {
      kind: offers.length === 1 ? "only" : "tie",
      amountUsd: 0,
      percent: null,
      runnerUpName: null,
      leaderNames,
    };
  }
  if (leaderNames.length > 1) {
    return {
      kind: "tie",
      amountUsd: 0,
      percent: null,
      runnerUpName: runner.supplierName,
      leaderNames,
    };
  }
  const amountUsd = Math.round((runner.costUsd - first.costUsd) * 100) / 100;
  const percent = Math.round((amountUsd / runner.costUsd) * 1000) / 10;
  return {
    kind: "savings",
    amountUsd,
    percent,
    runnerUpName: runner.supplierName,
    leaderNames,
  };
}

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

/** Agrupa por producto normalizado + condición y rankea todos los proveedores, del más barato al más caro. */
export function groupSupplierOffers(
  offers: SupplierOffer[],
  limit = Number.POSITIVE_INFINITY,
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
        index === 0 && second && second.costUsd > offer.costUsd
          ? Math.round((second.costUsd - offer.costUsd) * 100) / 100
          : null,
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
