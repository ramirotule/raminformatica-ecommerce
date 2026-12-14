"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ComboSelect } from "@/components/ComboSelect";
import { PriceRangeBar } from "@/components/PriceRangeBar";
import { ProductCard } from "@/components/ProductCard";
import { useHolidayTheme } from "@/components/holiday/HolidayProvider";
import { convertAmount, useCurrency } from "@/hooks/useCurrency";
import type { PublicCategory, PublicSubcategory } from "@/lib/catalog/public";
import { catalogHref, type CatalogSearchState } from "@/lib/catalog/urls";
import {
  categoryLabels,
  filterProducts,
  getAllBrands,
  type CategoryId,
  type Product,
  type SortOption,
} from "@/lib/products";
import { useCatalogStore } from "@/store/catalog-store";
import { useCategoriesStore } from "@/store/categories-store";
import {
  buildSubcategoryTree,
  subcategoryOpenIds,
  subcategoryScopeNames,
  type SubTreeNode,
} from "@/lib/catalog/subcategory-tree";
import { useSubcategoriesStore } from "@/store/subcategories-store";

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: "relevance", label: "Relevancia" },
  { value: "price_asc", label: "Precio: menor a mayor" },
  { value: "price_desc", label: "Precio: mayor a menor" },
  { value: "name_asc", label: "Nombre: A → Z" },
  { value: "name_desc", label: "Nombre: Z → A" },
  { value: "category_asc", label: "Categoría: A → Z" },
  { value: "category_desc", label: "Categoría: Z → A" },
  { value: "brand_asc", label: "Marca: A → Z" },
  { value: "brand_desc", label: "Marca: Z → A" },
];

const PAGE_SIZE = 8;

export default function CatalogoClient({
  initialProducts,
  initialCategories,
  initialSubcategories,
  search,
}: {
  initialProducts: Product[];
  initialCategories: PublicCategory[];
  initialSubcategories: PublicSubcategory[];
  search: CatalogSearchState;
}) {
  const { enabled: holiday } = useHolidayTheme();
  const router = useRouter();
  const { currency, storeCurrency, blueVenta } = useCurrency();
  const storeProducts = useCatalogStore((s) => s.products);
  const productsHydrated = useCatalogStore((s) => s.hydrated);
  const storeCategories = useCategoriesStore((s) => s.categories);
  const categoriesHydrated = useCategoriesStore((s) => s.hydrated);
  const storeSubcategories = useSubcategoriesStore((s) => s.subcategories);
  const subcategoriesHydrated = useSubcategoriesStore((s) => s.hydrated);
  const products =
    productsHydrated && storeProducts.length > 0 ? storeProducts : initialProducts;
  const liveCategories =
    categoriesHydrated && storeCategories.length > 0
      ? storeCategories
      : initialCategories;
  const liveSubcategories =
    subcategoriesHydrated && storeSubcategories.length > 0
      ? storeSubcategories
      : initialSubcategories;

  const brands = useMemo(() => getAllBrands(products), [products]);

  const [category, setCategory] = useState<CategoryId | "all">(
    search.category && search.category !== "all" ? search.category : "all",
  );
  const [brand, setBrand] = useState<string>(search.brand || "all");
  const [subcategory, setSubcategory] = useState<string>(
    search.subcategory || "all",
  );
  /** Rangos en moneda de visualización. */
  const [minPrice, setMinPrice] = useState<number | undefined>(undefined);
  const [maxPrice, setMaxPrice] = useState<number | undefined>(undefined);
  const [filterByPrice, setFilterByPrice] = useState(false);
  const [sort, setSort] = useState<SortOption>("relevance");
  const [query, setQuery] = useState(search.query);
  const [page, setPage] = useState(search.page > 0 ? search.page : 1);
  /** En celular la lista de categorías es un acordeón (cerrado por defecto). */
  const [catOpen, setCatOpen] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const selectedBrand =
    !brand || brand === "all"
      ? "all"
      : (brands.find((item) => item.toLowerCase() === brand.toLowerCase()) ??
        brand);

  const pushCatalogUrl = (next: {
    category?: CategoryId | "all";
    query?: string;
    brand?: string;
    subcategory?: string;
  }) => {
    const cat = next.category ?? category;
    const q = next.query !== undefined ? next.query : query;
    const b = next.brand ?? selectedBrand;
    const sub = next.subcategory ?? subcategory;
    router.push(
      catalogHref({ category: cat, query: q, brand: b, subcategory: sub }),
      { scroll: false },
    );
  };

  const selectBrand = (nextBrand: string) => {
    setBrand(nextBrand);
    pushCatalogUrl({ brand: nextBrand });
  };

  const changeSort = (next: SortOption) => {
    setSort(next);
    setPage(1);
  };

  /** Subcategoría elegida + sus descendientes (el padre muestra los productos de las hijas). */
  const subcategoryScope = useMemo(
    () =>
      subcategory === "all"
        ? undefined
        : subcategoryScopeNames(liveSubcategories, category, subcategory),
    [liveSubcategories, category, subcategory],
  );

  /** Base sin filtro de precio (para rangos y conteos). */
  const baseList = useMemo(
    () =>
      filterProducts(
        {
          category,
          brand: selectedBrand,
          subcategory,
          subcategoryScope,
          query,
          sort: "relevance",
        },
        products,
      ),
    [category, selectedBrand, subcategory, subcategoryScope, query, products],
  );

  const toStoreAmount = (amount: number) =>
    convertAmount(amount, currency, storeCurrency, blueVenta);

  const priceBounds = useMemo(() => {
    const prices = baseList.map((p) =>
      convertAmount(p.price, storeCurrency, currency, blueVenta),
    );
    if (prices.length === 0) return null;
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    if (max <= min) return null;
    return { min, max };
  }, [baseList, currency, storeCurrency, blueVenta]);

  const priceScope = `${currency}|${category}|${selectedBrand}|${subcategory}|${query}`;
  const [priceScopeSeen, setPriceScopeSeen] = useState(priceScope);
  if (priceScope !== priceScopeSeen) {
    setPriceScopeSeen(priceScope);
    setMinPrice(undefined);
    setMaxPrice(undefined);
    setPage(1);
  }

  const storeMin =
    filterByPrice && minPrice != null ? toStoreAmount(minPrice) : undefined;
  const storeMax =
    filterByPrice && maxPrice != null ? toStoreAmount(maxPrice) : undefined;

  const filtered = useMemo(
    () =>
      filterProducts(
        {
          category,
          brand: selectedBrand,
          subcategory,
          subcategoryScope,
          query,
          minPrice: storeMin,
          maxPrice: storeMax,
          sort,
        },
        products,
      ),
    [
      category,
      selectedBrand,
      subcategory,
      subcategoryScope,
      query,
      storeMin,
      storeMax,
      sort,
      products,
    ],
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);

  const pageItems = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, currentPage]);

  const pageNumbers = useMemo(() => {
    const maxButtons = 5;
    if (totalPages <= maxButtons) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    let start = Math.max(1, currentPage - 2);
    const end = Math.min(totalPages, start + maxButtons - 1);
    start = Math.max(1, end - maxButtons + 1);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }, [currentPage, totalPages]);

  const categories: { id: CategoryId | "all"; label: string }[] = useMemo(() => {
    const fromStore = liveCategories
      .filter((c) => c.active)
      .map((c) => ({ id: c.id, label: c.name }));
    const list = (
      fromStore.length
        ? fromStore
        : Object.entries(categoryLabels).map(([id, label]) => ({
            id,
            label,
          }))
    ).sort((a, b) => a.label.localeCompare(b.label, "es"));
    return [{ id: "all", label: "Todos" }, ...list];
  }, [liveCategories]);

  /**
   * Árbol de subcategorías activas por categoría. Solo quedan los nodos que
   * tienen productos, propios o en alguna descendiente.
   */
  const subcategoryTrees = useMemo(() => {
    const namesByCategory = new Map<string, Set<string>>();
    for (const p of products) {
      const name = (p.subcategory ?? "").trim().toLowerCase();
      if (!name) continue;
      const set = namesByCategory.get(p.category) ?? new Set<string>();
      set.add(name);
      namesByCategory.set(p.category, set);
    }
    const prune = (
      nodes: SubTreeNode<(typeof liveSubcategories)[number]>[],
      names: Set<string>,
    ): SubTreeNode<(typeof liveSubcategories)[number]>[] =>
      nodes
        .map((node) => ({ ...node, children: prune(node.children, names) }))
        .filter(
          (node) =>
            names.has(node.name.trim().toLowerCase()) || node.children.length > 0,
        );
    const map = new Map<string, SubTreeNode<(typeof liveSubcategories)[number]>[]>();
    for (const [categoryId, names] of namesByCategory) {
      const tree = prune(
        buildSubcategoryTree(liveSubcategories, categoryId, { activeOnly: true }),
        names,
      );
      if (tree.length > 0) map.set(categoryId, tree);
    }
    return map;
  }, [liveSubcategories, products]);

  const openSubcategoryIds = useMemo(
    () =>
      subcategory === "all"
        ? new Set<string>()
        : subcategoryOpenIds(liveSubcategories, category, subcategory),
    [liveSubcategories, category, subcategory],
  );

  /** Solo las marcas que tienen productos en la categoría elegida. */
  const categoryBrands = useMemo(
    () =>
      getAllBrands(
        category === "all"
          ? products
          : products.filter((p) => p.category === category),
      ),
    [products, category],
  );

  const brandOptions = useMemo(
    () => [
      { value: "all", label: "Todas las marcas" },
      ...categoryBrands.map((b) => ({ value: b, label: b })),
    ],
    [categoryBrands],
  );

  const priceActive =
    filterByPrice && (minPrice != null || maxPrice != null);

  const activeFilters =
    (selectedBrand !== "all" ? 1 : 0) +
    (subcategory !== "all" ? 1 : 0) +
    (priceActive ? 1 : 0) +
    (query.trim() ? 1 : 0) +
    (category !== "all" ? 1 : 0);

  const clearFilters = () => {
    setCategory("all");
    setBrand("all");
    setSubcategory("all");
    setMinPrice(undefined);
    setMaxPrice(undefined);
    setFilterByPrice(false);
    setQuery("");
    setSort("relevance");
    router.push("/catalogo", { scroll: false });
  };

  const categoryHref = (id: CategoryId | "all") => {
    const available =
      id === "all" ? products : products.filter((p) => p.category === id);
    const keepBrand =
      selectedBrand === "all" ||
      available.some((p) => p.brand.toLowerCase() === selectedBrand.toLowerCase());
    return catalogHref({
      category: id,
      query,
      brand: keepBrand ? selectedBrand : "all",
      subcategory: "all",
    });
  };

  const pageHref = (nextPage: number) =>
    catalogHref({
      category,
      query,
      brand: selectedBrand,
      subcategory,
      page: nextPage,
    });

  const activeCategoryLabel =
    category === "all"
      ? null
      : (categories.find((item) => item.id === category)?.label ??
        categoryLabels[category] ??
        category);
  const heading = activeCategoryLabel
    ? `${activeCategoryLabel} en RAM Informática`
    : "Catálogo de RAM Informática";
  const intro = activeCategoryLabel
    ? `Comprá ${activeCategoryLabel.toLowerCase()} en RAM Informática, Santa Rosa, La Pampa, Argentina. Precios claros y envíos a todo el país.`
    : "Celulares, notebooks, MacBooks, televisores y más tecnología en Santa Rosa, La Pampa, Argentina.";

  const renderSubcategories = (
    nodes: SubTreeNode<(typeof liveSubcategories)[number]>[],
  ): React.ReactNode =>
    nodes.map((node) => {
      const selected = subcategory.toLowerCase() === node.name.toLowerCase();
      const expanded = openSubcategoryIds.has(node.id) && node.children.length > 0;
      return (
        <div key={node.id} className="flex flex-col gap-0.5">
          <Link
            href={catalogHref({
              category,
              query,
              brand: selectedBrand,
              subcategory: selected ? "all" : node.name,
            })}
            aria-current={selected ? "page" : undefined}
            aria-expanded={node.children.length > 0 ? expanded : undefined}
            className={`cursor-pointer rounded-md border-none px-3 py-1.5 text-left text-[13px] no-underline hover:!no-underline ${
              selected
                ? "bg-primary-softer font-bold text-primary-dark"
                : "bg-transparent font-medium text-muted"
            }`}
          >
            {node.name}
          </Link>
          {expanded && (
            <div className="ml-3 flex flex-col gap-0.5 border-l border-border pl-2">
              {renderSubcategories(node.children)}
            </div>
          )}
        </div>
      );
    });

  const categoryItems = (
    <>
                {categories.map((cat) => {
                  const active = cat.id === category;
                  const subs = subcategoryTrees.get(cat.id) ?? [];
                  return (
                    <div key={cat.id} className="flex flex-col gap-1">
                      <Link
                        href={categoryHref(cat.id)}
                        aria-current={active ? "page" : undefined}
                        aria-expanded={subs.length > 0 ? active : undefined}
                        onClick={() => {
                          if (!(subs.length > 0)) setCatOpen(false);
                        }}
                        className={`cursor-pointer rounded-lg border-none px-3 py-2.5 text-left text-sm no-underline hover:!no-underline ${
                          active
                            ? "bg-primary-soft font-bold text-primary-dark"
                            : "bg-transparent font-medium text-body-text"
                        }`}
                      >
                        {cat.label}
                      </Link>
                      {active && subs.length > 0 && (
                        <div className="ml-3 flex flex-col gap-0.5 border-l border-border pl-2">
                          {renderSubcategories(subs)}
                        </div>
                      )}
                    </div>
                  );
                })}
    </>
  );

  return (
    <>
      {/* Full-bleed: menú pegado a la izquierda del viewport */}
      <div className="relative left-1/2 w-screen max-w-[100vw] -translate-x-1/2">
        <div className="px-4 pt-5 text-[13px] text-muted-soft md:px-6 lg:px-4 xl:px-5">
          <Link href="/" className="text-muted-soft">
            Inicio
          </Link>{" "}
          /{" "}
          {category === "all" ? (
            <span className="text-foreground">Catálogo</span>
          ) : (
            <>
              <Link href="/catalogo" className="text-muted-soft">
                Catálogo
              </Link>{" "}
              / <span className="text-foreground">{activeCategoryLabel}</span>
            </>
          )}
        </div>
        <div className="px-4 pt-3 md:px-6 lg:px-4 xl:px-5">
          <h1 className="m-0 max-w-[22ch] text-[26px] leading-tight font-bold tracking-tight md:text-[32px]">
            {heading}
          </h1>
          <p className="mt-2 max-w-[46rem] text-sm leading-relaxed text-muted">
            {intro}
          </p>
        </div>

        <div className="flex flex-col gap-5 px-4 py-5 pb-[60px] md:px-6 lg:flex-row lg:items-start lg:gap-6 lg:px-0 lg:pl-3 lg:pr-6 xl:pl-4 xl:pr-8">
          {/* Celular: categoría, luego marca + orden en una fila y buscador debajo */}
          <div className="space-y-3 lg:hidden">
            <div className="flex items-center gap-2">
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar productos…"
                aria-label="Buscar productos"
                className="min-w-0 flex-1 rounded-lg border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground outline-none placeholder:text-muted-soft focus:border-primary"
              />
              <button
                type="button"
                onClick={() => setMobileFiltersOpen((v) => !v)}
                className="shrink-0 cursor-pointer rounded-lg border border-border bg-surface px-3 py-2.5 text-xs font-semibold text-foreground"
              >
                {mobileFiltersOpen ? "Ocultar filtros" : "Mostrar filtros"}
              </button>
            </div>

            {mobileFiltersOpen && (
              <>
                <button
                  type="button"
                  onClick={() => setCatOpen((v) => !v)}
                  aria-expanded={catOpen}
                  className="flex w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3.5 py-2.5 text-left text-sm font-medium text-foreground"
                >
                  <span className="truncate">
                    <span className="text-muted">Categoría: </span>
                    {categories.find((c) => c.id === category)?.label ?? "Todos"}
                    {subcategory !== "all" ? ` · ${subcategory}` : ""}
                  </span>
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 12 12"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    className={`shrink-0 transition-transform ${catOpen ? "rotate-180" : ""}`}
                    aria-hidden="true"
                  >
                    <path d="M3 4.5 6 7.5 9 4.5" />
                  </svg>
                </button>
                {catOpen && (
                  <div className="flex flex-col gap-1 rounded-lg border border-border bg-surface p-1.5">
                    {categoryItems}
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <ComboSelect
                    value={selectedBrand}
                    options={brandOptions}
                    onChange={selectBrand}
                    placeholder="Marca"
                    searchPlaceholder="Buscar marca…"
                    searchable
                    fullWidth
                  />
                  <ComboSelect
                    value={sort}
                    options={SORT_OPTIONS}
                    onChange={changeSort}
                    placeholder="Ordenar"
                    searchable
                    searchPlaceholder="Buscar orden…"
                    fullWidth
                    menuAlignRight
                  />
                </div>
              </>
            )}
          </div>

          <aside className="hidden w-full shrink-0 lg:block lg:space-y-7 lg:w-[210px] lg:pl-1 xl:w-[220px]">
            <div>
              <div className="mb-3 text-[13px] font-bold tracking-wide text-muted uppercase">
                Categoría
              </div>
              <div className="flex flex-col gap-1">
                {categoryItems}
              </div>
            </div>

            <div className="rounded-[10px] bg-primary-softer p-4 text-[12.5px] leading-relaxed text-muted">
              Precios con impuestos incluidos. Envío calculado en el checkout.
            </div>
          </aside>

        <div className="min-w-0 flex-1">
          <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-4">
            <div className="shrink-0 text-sm text-muted">
              <span className="font-semibold text-foreground">
                {filtered.length}
              </span>{" "}
              {filtered.length === 1 ? "producto" : "productos"}
              {filtered.length > 0 && (
                <span className="ml-1.5 text-muted-soft">
                  · pág. {currentPage} de {totalPages}
                </span>
              )}
              {activeFilters > 0 && (
                <span className="ml-2 text-muted-soft">
                  · {activeFilters} filtro{activeFilters > 1 ? "s" : ""} activo
                  {activeFilters > 1 ? "s" : ""}
                </span>
              )}
            </div>

            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3 lg:flex-nowrap lg:gap-4">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3 lg:ml-6 xl:ml-10">
                {priceBounds && (
                  <label className="flex shrink-0 cursor-pointer items-center gap-2 text-[13px] font-semibold text-foreground">
                    <input
                      type="checkbox"
                      checked={filterByPrice}
                      onChange={(e) => {
                        const on = e.target.checked;
                        setFilterByPrice(on);
                        if (!on) {
                          setMinPrice(undefined);
                          setMaxPrice(undefined);
                        }
                      }}
                      className="size-3.5 accent-primary"
                    />
                    Filtrar por precio
                  </label>
                )}

                {filterByPrice && priceBounds && (
                  <PriceRangeBar
                    minBound={priceBounds.min}
                    maxBound={priceBounds.max}
                    minValue={minPrice}
                    maxValue={maxPrice}
                    currency={currency}
                    onChange={(min, max) => {
                      setMinPrice(min);
                      setMaxPrice(max);
                    }}
                  />
                )}
              </div>

              <div className="flex min-w-0 flex-wrap items-center gap-2 max-lg:w-full lg:shrink-0 lg:justify-end">
                <ComboSelect
                  value={selectedBrand}
                  options={brandOptions}
                  onChange={selectBrand}
                  placeholder="Marca"
                  searchPlaceholder="Buscar marca…"
                  searchable
                  className="min-w-[140px] max-lg:hidden sm:min-w-[150px]"
                />
                {activeFilters > 0 && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="cursor-pointer border-none bg-transparent px-1 text-[12.5px] font-semibold whitespace-nowrap text-primary"
                  >
                    Limpiar
                  </button>
                )}
                <ComboSelect
                  className="max-lg:hidden"
                  label="Ordenar"
                  value={sort}
                  options={SORT_OPTIONS}
                  onChange={changeSort}
                  searchable
                  searchPlaceholder="Buscar orden…"
                />
              </div>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-surface px-6 py-16 text-center">
              <div className="mb-2 text-[15px] font-semibold">
                No hay productos con esos filtros
              </div>
              <div className="mb-5 text-sm text-muted">
                Probá limpiar marca, precio o la búsqueda.
              </div>
              <button
                type="button"
                onClick={clearFilters}
                className="cursor-pointer rounded-[9px] border-none bg-primary px-5 py-2.5 text-sm font-semibold text-white"
              >
                Limpiar filtros
              </button>
            </div>
          ) : (
            <>
              <div
                className={`grid grid-cols-1 gap-[18px] sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 ${
                  holiday ? "pt-3 pr-1" : ""
                }`}
              >
                {pageItems.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>

              {totalPages > 1 && (
                <nav
                  aria-label="Paginación"
                  className="mt-8 flex flex-wrap items-center justify-center gap-1.5"
                >
                  {currentPage > 1 ? (
                    <Link
                      href={pageHref(currentPage - 1)}
                      className="rounded-lg border border-border bg-surface px-3 py-2 text-[13px] font-semibold text-foreground no-underline hover:!no-underline"
                    >
                      Anterior
                    </Link>
                  ) : (
                    <span className="rounded-lg border border-border bg-surface px-3 py-2 text-[13px] font-semibold text-foreground opacity-40">
                      Anterior
                    </span>
                  )}
                  {pageNumbers[0] > 1 && (
                    <>
                      <Link
                        href={pageHref(1)}
                        className="rounded-lg border border-border bg-surface px-3 py-2 text-[13px] font-semibold text-foreground no-underline hover:!no-underline"
                      >
                        1
                      </Link>
                      {pageNumbers[0] > 2 && (
                        <span className="px-1 text-muted-soft">…</span>
                      )}
                    </>
                  )}
                  {pageNumbers.map((n) => (
                    <Link
                      key={n}
                      href={pageHref(n)}
                      aria-current={n === currentPage ? "page" : undefined}
                      className={`min-w-9 rounded-lg border px-3 py-2 text-center text-[13px] font-semibold no-underline hover:!no-underline ${
                        n === currentPage
                          ? "border-primary bg-primary text-white"
                          : "border-border bg-surface text-foreground hover:bg-accent-soft"
                      }`}
                    >
                      {n}
                    </Link>
                  ))}
                  {pageNumbers[pageNumbers.length - 1] < totalPages && (
                    <>
                      {pageNumbers[pageNumbers.length - 1] < totalPages - 1 && (
                        <span className="px-1 text-muted-soft">…</span>
                      )}
                      <Link
                        href={pageHref(totalPages)}
                        className="rounded-lg border border-border bg-surface px-3 py-2 text-[13px] font-semibold text-foreground no-underline hover:!no-underline"
                      >
                        {totalPages}
                      </Link>
                    </>
                  )}
                  {currentPage < totalPages ? (
                    <Link
                      href={pageHref(currentPage + 1)}
                      className="rounded-lg border border-border bg-surface px-3 py-2 text-[13px] font-semibold text-foreground no-underline hover:!no-underline"
                    >
                      Siguiente
                    </Link>
                  ) : (
                    <span className="rounded-lg border border-border bg-surface px-3 py-2 text-[13px] font-semibold text-foreground opacity-40">
                      Siguiente
                    </span>
                  )}
                </nav>
              )}
            </>
          )}
        </div>
      </div>
      </div>
    </>
  );
}
