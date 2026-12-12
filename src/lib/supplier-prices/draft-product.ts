import { categoryLabels } from "@/lib/products";
import { ramSalePriceUsd } from "./pricing";
import { foldKey, stripAccents } from "./text";

export type DraftSource = {
  model: string;
  category: string;
  supplierName: string;
  costUsd: number;
  storage?: string | null;
  ram?: string | null;
  color?: string | null;
  catalogCategories?: { id: string; name: string }[];
};

export type DraftProductInsert = {
  name: string;
  brand: string;
  category: string;
  subcategory: string;
  provider: string;
  cost_price: number;
  price: number;
  old_price: null;
  stock: 0;
  rating: number;
  reviews: number;
  installments: string;
  description: string;
  tags: string[];
  colors: string[];
  ram: string;
  storage: string;
  screen_size: string;
  processor: string;
  operating_system: string;
  gpu: string;
  usage_type: string;
  image_url: null;
  image_urls: string[];
  active: false;
  featured: false;
};

function haystack(source: DraftSource): string {
  return stripAccents(`${source.category} ${source.model}`).toLowerCase();
}

export function inferCatalogPlacement(source: DraftSource): {
  brand: string;
  category: string;
} {
  const hay = haystack(source);
  if (/macbook|mac book|\bimac\b/.test(hay)) {
    return { brand: "Apple", category: "macbooks" };
  }
  if (/iphone/.test(hay)) return { brand: "Apple", category: "celulares" };
  if (/airpods?/.test(hay)) return { brand: "Apple", category: "audio" };
  if (/ipad|\bapple watch\b|\bwatch\b/.test(hay)) {
    return { brand: "Apple", category: "gadgets" };
  }
  if (/ray\s*-?\s*ban|rayban/.test(hay)) {
    return { brand: "Ray-Ban", category: "gadgets" };
  }
  if (/samsung/.test(hay)) {
    if (/\btv\b|qled|neo qled|smart tv/.test(hay)) {
      return { brand: "Samsung", category: "televisores" };
    }
    return { brand: "Samsung", category: "celulares" };
  }
  if (/motorola|\bmoto\b/.test(hay)) {
    return { brand: "Motorola", category: "celulares" };
  }
  if (/xiaomi|redmi|poco/.test(hay)) {
    return { brand: "Xiaomi", category: "celulares" };
  }
  if (/playstation|\bps[45]\b|xbox|nintendo|joystick|dualsense/.test(hay)) {
    const brand = /xbox/.test(hay)
      ? "Microsoft"
      : /nintendo/.test(hay)
        ? "Nintendo"
        : "Sony";
    return { brand, category: "videojuego" };
  }
  if (/notebook|laptop|ideapad|thinkpad|vivobook|zenbook/.test(hay)) {
    return { brand: brandFromModel(source.model), category: "notebooks" };
  }
  if (/jbl|auricular|parlante/.test(hay)) {
    return { brand: /jbl/.test(hay) ? "JBL" : brandFromModel(source.model), category: "audio" };
  }
  if (/\btv\b|qled|hisense|philips|noblex|tcl/.test(hay)) {
    return { brand: brandFromModel(source.model), category: "televisores" };
  }
  if (/^apple\b/i.test(source.category) || /\bapple\b/.test(hay)) {
    return { brand: "Apple", category: "gadgets" };
  }
  return { brand: brandFromModel(source.model), category: "gadgets" };
}

function brandFromModel(model: string): string {
  const first = model.trim().split(/\s+/)[0] ?? "";
  if (!first || /^\d/.test(first)) return "Genérico";
  if (/^ray-ban$/i.test(first)) return "Ray-Ban";
  return first;
}

export function resolveCatalogCategoryId(
  preferred: string,
  categories: { id: string; name: string }[],
): string {
  if (categories.length === 0) return preferred;
  if (categories.some((row) => row.id === preferred)) return preferred;
  const wanted = foldKey(categoryLabels[preferred] ?? preferred);
  const preferredKey = foldKey(preferred);
  const hit = categories.find(
    (row) => foldKey(row.id) === preferredKey || foldKey(row.name) === wanted,
  );
  return hit?.id ?? preferred;
}

export function catalogCapacityLabel(value: string | null | undefined): string {
  if (!value) return "";
  const match = /^(\d+(?:[.,]\d+)?)\s*(GB|TB)(?:\s*RAM)?$/i.exec(value.trim());
  if (!match) return value.trim();
  return `${match[1]!.replace(",", ".")} ${match[2]!.toUpperCase()}`;
}

function screenFromName(name: string): string {
  const match = /(\d{1,2}(?:[.,]\d)?)\s*"/i.exec(name);
  if (!match) return "";
  return `${match[1]!.replace(",", ".")}"`;
}

function processorFromName(name: string): string {
  if (!/macbook|\bimac\b/i.test(name)) return "";
  const match = /\b(M\d(?:\s+(?:Pro|Max))?)\b/i.exec(name);
  if (!match) return "";
  return match[1]!.replace(/\s+/g, " ").replace(/^m/i, "M").replace(/\bpro\b/i, "Pro").replace(/\bmax\b/i, "Max");
}

/** Borrador inactivo: no se publica y no lleva foto ni descripción. */
export function buildDraftProduct(source: DraftSource): DraftProductInsert {
  const placement = inferCatalogPlacement(source);
  const category = resolveCatalogCategoryId(
    placement.category,
    source.catalogCategories ?? [],
  );
  const name = source.model.replace(/\s+/g, " ").trim();
  const price = ramSalePriceUsd(source.costUsd);
  return {
    name,
    brand: placement.brand,
    category,
    subcategory: "",
    provider: source.supplierName.trim(),
    cost_price: source.costUsd,
    price,
    old_price: null,
    stock: 0,
    rating: 4.5,
    reviews: 0,
    installments: "",
    description: "",
    tags: [],
    colors: source.color ? [source.color] : [],
    ram: catalogCapacityLabel(source.ram),
    storage: catalogCapacityLabel(source.storage),
    screen_size: screenFromName(name),
    processor: processorFromName(name),
    operating_system: "",
    gpu: "",
    usage_type: "",
    image_url: null,
    image_urls: [],
    active: false,
    featured: false,
  };
}
