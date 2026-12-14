import { cache } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  categoryLabels,
  getRelatedProducts,
  productHref,
  type Product,
} from "@/lib/products";
import { mapProduct, type ProductRow } from "@/lib/supabase/mappers";
import { hasSupabasePublicEnv } from "@/lib/supabase/env";
import { catalogPath } from "@/lib/catalog/urls";

export type PublicCategory = {
  id: string;
  name: string;
  sortOrder: number;
  active: boolean;
};

export type PublicSubcategory = {
  id: string;
  categoryId: string;
  parentId: string | null;
  name: string;
  sortOrder: number;
  active: boolean;
};

export type PublicCatalog = {
  configured: boolean;
  products: Product[];
  categories: PublicCategory[];
  subcategories: PublicSubcategory[];
};

type CategoryRow = {
  id: string;
  name: string;
  sort_order: number;
  active: boolean | null;
};

type SubcategoryRow = {
  id: string;
  category_id: string;
  parent_id?: string | null;
  name: string;
  sort_order: number;
  active: boolean | null;
};

const emptyCatalog = (): PublicCatalog => ({
  configured: false,
  products: [],
  categories: [],
  subcategories: [],
});

function getPublicSupabase() {
  if (!hasSupabasePublicEnv()) return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function mapCategory(row: CategoryRow): PublicCategory {
  return {
    id: row.id,
    name: row.name,
    sortOrder: row.sort_order,
    active: row.active ?? true,
  };
}

function mapSubcategory(row: SubcategoryRow): PublicSubcategory {
  return {
    id: row.id,
    categoryId: row.category_id,
    parentId: row.parent_id ?? null,
    name: row.name,
    sortOrder: row.sort_order,
    active: row.active ?? true,
  };
}

export const fetchPublicCatalog = cache(async (): Promise<PublicCatalog> => {
  const supabase = getPublicSupabase();
  if (!supabase) return emptyCatalog();

  try {
    const [productsRes, categoriesRes, subcategoriesRes] = await Promise.all([
      supabase.from("ram_products").select("*").order("id", { ascending: true }),
      supabase
        .from("ram_categories")
        .select("*")
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true }),
      supabase
        .from("ram_subcategories")
        .select("*")
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true }),
    ]);

    if (productsRes.error) {
      console.error("fetchPublicCatalog products", productsRes.error.message);
      return { ...emptyCatalog(), configured: true };
    }

    return {
      configured: true,
      products: ((productsRes.data ?? []) as ProductRow[]).map(mapProduct),
      categories: categoriesRes.error
        ? []
        : ((categoriesRes.data ?? []) as CategoryRow[]).map(mapCategory),
      subcategories: subcategoriesRes.error
        ? []
        : ((subcategoriesRes.data ?? []) as SubcategoryRow[]).map(mapSubcategory),
    };
  } catch (error) {
    console.error("fetchPublicCatalog", error);
    return { ...emptyCatalog(), configured: true };
  }
});

export type PublicProductResult = {
  configured: boolean;
  error: boolean;
  product: Product | null;
  categoryName: string;
  related: Product[];
};

export const fetchPublicProduct = cache(
  async (id: number): Promise<PublicProductResult> => {
    const supabase = getPublicSupabase();
    if (!supabase) {
      return {
        configured: false,
        error: false,
        product: null,
        categoryName: "",
        related: [],
      };
    }

    try {
      const { data, error } = await supabase
        .from("ram_products")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (error) {
        console.error("fetchPublicProduct", error.message);
        return {
          configured: true,
          error: true,
          product: null,
          categoryName: "",
          related: [],
        };
      }
      if (!data) {
        return {
          configured: true,
          error: false,
          product: null,
          categoryName: "",
          related: [],
        };
      }

      const product = mapProduct(data as ProductRow);
      const [relatedRes, categoryRes] = await Promise.all([
        supabase
          .from("ram_products")
          .select("*")
          .eq("category", product.category)
          .neq("id", product.id)
          .limit(12),
        supabase
          .from("ram_categories")
          .select("name")
          .eq("id", product.category)
          .maybeSingle(),
      ]);

      const relatedPool = ((relatedRes.data ?? []) as ProductRow[]).map(mapProduct);
      const categoryName =
        (typeof categoryRes.data?.name === "string" && categoryRes.data.name) ||
        categoryLabels[product.category] ||
        product.category;

      return {
        configured: true,
        error: false,
        product,
        categoryName,
        related: getRelatedProducts(product, 4, relatedPool),
      };
    } catch (error) {
      console.error("fetchPublicProduct", error);
      return {
        configured: true,
        error: true,
        product: null,
        categoryName: "",
        related: [],
      };
    }
  },
);

export function slugifyName(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function safeDecode(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

type NamedCategory = { id: string; name: string };

function findCategory(hint: string, categories: NamedCategory[]) {
  const slug = slugifyName(hint);
  return (
    categories.find(
      (category) =>
        category.id === hint ||
        slugifyName(category.id) === slug ||
        slugifyName(category.name) === slug,
    ) ?? null
  );
}

function fallbackCategory(hint: string): NamedCategory | null {
  const slug = slugifyName(hint);
  const match = Object.entries(categoryLabels).find(
    ([id, name]) =>
      id === hint || slugifyName(id) === slug || slugifyName(name) === slug,
  );
  return match ? { id: match[0], name: match[1] } : null;
}

export function resolvePublicCategory(
  slug: string,
  catalog: PublicCatalog,
): PublicCategory | null {
  const decoded = safeDecode(slug);
  const fromTable = findCategory(decoded, catalog.categories);
  if (fromTable) {
    return (
      catalog.categories.find((category) => category.id === fromTable.id) ?? null
    );
  }

  const fromProduct = catalog.products.find(
    (product) =>
      product.category === decoded ||
      slugifyName(product.category) === slugifyName(decoded),
  );
  if (fromProduct) {
    return {
      id: fromProduct.category,
      name: categoryLabels[fromProduct.category] ?? fromProduct.category,
      sortOrder: 0,
      active: true,
    };
  }

  if (!catalog.configured || catalog.categories.length === 0) {
    const fallback = fallbackCategory(decoded);
    if (fallback) {
      return { ...fallback, sortOrder: 0, active: true };
    }
  }

  return null;
}

function categoryMatches(
  productCategory: string,
  hint: string,
  categories: NamedCategory[],
) {
  if (productCategory === hint || slugifyName(productCategory) === slugifyName(hint)) {
    return true;
  }
  const category = categories.find((item) => item.id === productCategory);
  if (!category) return false;
  return (
    category.id === hint ||
    slugifyName(category.name) === slugifyName(hint) ||
    slugifyName(category.id) === slugifyName(hint)
  );
}

/** Destino de `/productos/...` indexadas. Nunca devuelve un 404. */
export function resolveLegacyProductDestination(
  segments: string[],
  products: Product[],
  categories: NamedCategory[],
) {
  const decoded = segments.map(safeDecode).filter(Boolean);
  if (decoded.length === 0) return "/catalogo";

  const last = decoded[decoded.length - 1]!;
  const categoryHint = decoded.length >= 2 ? decoded[0]! : null;

  if (/^\d+$/.test(last)) {
    const product = products.find((item) => item.id === Number(last));
    if (product) return productHref(product);
  }

  const lastSlug = slugifyName(last);
  const byName = products.filter((product) => {
    const name = slugifyName(product.name);
    const branded = slugifyName(`${product.brand} ${product.name}`);
    return name === lastSlug || branded === lastSlug;
  });
  if (byName.length > 0) {
    const scoped = categoryHint
      ? byName.filter((product) =>
          categoryMatches(product.category, categoryHint, categories),
        )
      : byName;
    const pool = scoped.length > 0 ? scoped : byName;
    const pick = pool.find((product) => product.active) ?? pool[0];
    if (pick) return productHref(pick);
  }

  const categoryCandidate = categoryHint ?? decoded[0]!;
  const category =
    findCategory(categoryCandidate, categories) ??
    fallbackCategory(categoryCandidate);
  if (category) return catalogPath(category.id);

  return "/catalogo";
}

export function resolveLegacyCategoryDestination(
  slug: string | undefined,
  categories: NamedCategory[],
) {
  if (!slug) return "/catalogo";
  const decoded = safeDecode(slug);
  const category = findCategory(decoded, categories) ?? fallbackCategory(decoded);
  return category ? catalogPath(category.id) : "/catalogo";
}
