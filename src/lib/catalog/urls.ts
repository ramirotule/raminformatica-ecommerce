export type CatalogSearchState = {
  category: string;
  query: string;
  brand: string;
  subcategory: string;
  page: number;
};

export function catalogPath(category?: string | null) {
  if (!category || category === "all") return "/catalogo";
  return `/catalogo/${encodeURIComponent(category)}`;
}

export function catalogHref(opts: {
  category?: string | null;
  query?: string;
  brand?: string;
  subcategory?: string;
  page?: number;
}) {
  const path = catalogPath(opts.category);
  const params = new URLSearchParams();
  if (opts.subcategory && opts.subcategory !== "all") {
    params.set("subcategoria", opts.subcategory);
  }
  const query = opts.query?.trim();
  if (query) params.set("q", query);
  if (opts.brand && opts.brand !== "all") params.set("marca", opts.brand);
  if (opts.page && opts.page > 1) params.set("pagina", String(opts.page));
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

export function readParam(value: string | string[] | undefined) {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw?.trim() ?? "";
}

export function readPage(value: string | string[] | undefined) {
  const page = Number(readParam(value));
  if (!Number.isInteger(page) || page < 1) return 1;
  return page;
}

export type CatalogQuery = Record<string, string | string[] | undefined>;

export function catalogSearchFromQuery(
  category: string | null,
  query: CatalogQuery,
): CatalogSearchState {
  return {
    category: category && category !== "all" ? category : "all",
    query: readParam(query.q),
    brand: readParam(query.marca) || "all",
    subcategory: readParam(query.subcategoria) || "all",
    page: readPage(query.pagina),
  };
}
