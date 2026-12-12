import { canonicalizeProduct, extractMemory } from "./canonicalize";
import { ramSalePriceUsd } from "./pricing";
import { stripAccents } from "./text";
import {
  type ItemCondition,
  type ParsedSupplierItem,
  isItemCondition,
} from "./types";

const CONDITION_RULES: { id: ItemCondition; re: RegExp }[] = [
  { id: "replica", re: /\breplicas?\b/i },
  { id: "tester", re: /\btesters?\b/i },
  { id: "usado", re: /\b(?:semi[-\s]?nuevos?|usados?|used)\b/i },
  { id: "resellado", re: /\b(?:resellados?|resealed)\b/i },
  { id: "activado", re: /\b(?:activados?|activated)\b/i },
  {
    id: "open_box",
    re: /\b(?:open\s*box|openbox|caja\s+abierta|sin\s+sellar|no\s+sellado|unsealed)\b/i,
  },
  { id: "cpo", re: /\bcpo\b/i },
  { id: "sellado", re: /\b(?:sellados?|sealed|nuevos?|new)\b/i },
];

const CONDITION_STRIP: RegExp[] = CONDITION_RULES.map((rule) => rule.re);

const CATEGORY_RULES: { category: string; re: RegExp }[] = [
  {
    category: "Perfumes",
    re: /\b(?:perfumes?|fragancias?|sauvage|invictus)\b/i,
  },
  {
    category: "Consolas/Gaming",
    re: /\b(?:consolas?|gaming|playstation|ps[45]|xbox|nintendo|joystick|dualsense)\b/i,
  },
  {
    category: "Apple",
    re: /\b(?:iphones?|ipads?|macbooks?|airpods?|apple|airtags?)\b/i,
  },
  { category: "Samsung", re: /\b(?:samsung|galaxy)\b/i },
  { category: "Xiaomi", re: /\b(?:xiaomi|redmi|poco)\b/i },
  { category: "Motorola", re: /\b(?:motorola|moto)\b/i },
  {
    category: "Accesorios",
    re: /\b(?:accesorios?|fundas?|cables?|cargadores?|templados?|auriculares?)\b/i,
  },
];

const COLORS = [
  "natural titanium",
  "desert titanium",
  "black titanium",
  "white titanium",
  "space black",
  "space gray",
  "space grey",
  "sierra blue",
  "alpine green",
  "product red",
  "deep purple",
  "blanco estelar",
  "midnight",
  "medianoche",
  "starlight",
  "ultramarine",
  "graphite",
  "grafito",
  "titanium",
  "titanio",
  "negro",
  "black",
  "blanco",
  "white",
  "azul",
  "blue",
  "rojo",
  "red",
  "verde",
  "green",
  "rosa",
  "pink",
  "dorado",
  "gold",
  "plateado",
  "silver",
  "gris",
  "gray",
  "grey",
  "natural",
  "desert",
  "purple",
  "violeta",
  "morado",
  "amarillo",
  "yellow",
  "naranja",
  "orange",
  "beige",
  "cream",
  "teal",
  "coral",
].sort((a, b) => b.length - a.length);

const STORAGE_SIZES = new Set([32, 64, 128, 256, 512, 1024, 2048]);

const NOISE =
  /^(?:hola|buenos?\s+dias|buenas(?:\s+tardes|\s+noches)?|consulta(?:r|\s+stock)?|precios?\s+en\s+usd|precios?\s+sujetos?|sujetos?\s+a\s+cambio|envios?\b|solo\s+venta|lista\s+actualizada|whatsapp|https?:|www\.|\+?\d[\d\s\-()]{7,}|gracias|saludos|disponibilidad|consultar)\b/i;

const CURRENCY_PREFIX =
  /(?<![A-Za-z])(?:USD\$?|US\$|U\$S|U\$D|U\$|US|\$)\s?(\d{1,3}(?:[.,]\d{3})+|\d+)/gi;

const CURRENCY_SUFFIX =
  /(?<![\d.])(\d{1,3}(?:[.,]\d{3})+|\d+)\s*(?:USD|U\$S|US\$|U\$D)\b/gi;

const FULL_PRODUCT =
  /\b(?:iphones?|ipads?|macbooks?|mac\s*mini|airpods?|apple\s*watch|samsung|galaxy|xiaomi|redmi|poco|motorola|moto|playstation|ps[45]|xbox|nintendo|switch|quest|sauvage|perfume|airtags?|jbl|dji|insta360|ray-?ban|pencil|ledger|dualsense|gta|watch|[sa]\d{2})\b/i;

type PriceHit = { value: number; start: number; end: number };

function plain(value: string): string {
  return stripAccents(value)
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F\u200D]/gu, " ")
    .replace(/[*_~]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanIncomingLine(raw: string): string {
  return raw
    .replace(/\u00a0/g, " ")
    .replace(
      /^\[\d{1,2}[/.-]\d{1,2}(?:[/.-]\d{2,4})?[^\]]*\]\s*[^:]{0,80}:\s*/,
      "",
    )
    .replace(/^[\s▪️•●►▶>\-–—*]+/u, "")
    .trim();
}

export function parseMoneyToken(raw: string): number | null {
  let token = raw.replace(/\s/g, "");
  if (!token) return null;
  if (/^\d{1,3}(\.\d{3})+$/.test(token)) token = token.replace(/\./g, "");
  else if (/^\d{1,3}(,\d{3})+$/.test(token)) token = token.replace(/,/g, "");
  else if (token.includes(",") && token.includes(".")) {
    if (token.lastIndexOf(",") > token.lastIndexOf(".")) {
      token = token.replace(/\./g, "").replace(",", ".");
    } else {
      token = token.replace(/,/g, "");
    }
  } else if (token.includes(",")) {
    const [head, frac] = token.split(",");
    token =
      frac && frac.length === 3 && (head?.length ?? 0) <= 3
        ? `${head ?? ""}${frac}`
        : token.replace(",", ".");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(token) === false && token.includes(".")) {
    const parts = token.split(".");
    if (parts.length === 2 && parts[1]?.length === 3 && (parts[0]?.length ?? 0) <= 3) {
      token = parts.join("");
    }
  }
  const value = Number(token);
  if (!Number.isFinite(value) || value <= 0 || value > 100_000) return null;
  return Math.round(value * 100) / 100;
}

/**
 * Precio por cantidad (`x3 us142`) no pisa el precio unitario.
 * La `x` va en minúscula, como en las listas: no debe comerse un modelo `X4`.
 */
export function stripBulkTier(text: string): string {
  return text.replace(/\s+x\d+\b.*/g, "");
}

function collectPrices(line: string, re: RegExp, tokenIndex: number): PriceHit[] {
  const hits: PriceHit[] = [];
  for (const match of line.matchAll(new RegExp(re.source, "gi"))) {
    const token = match[tokenIndex] ?? "";
    const value = parseMoneyToken(token);
    if (value == null || match.index == null) continue;
    hits.push({ value, start: match.index, end: match.index + match[0].length });
  }
  return hits;
}

function extractCurrencyPrice(line: string): PriceHit | null {
  const hits = [
    ...collectPrices(line, CURRENCY_PREFIX, 1),
    ...collectPrices(line, CURRENCY_SUFFIX, 1),
  ];
  if (hits.length === 0) return null;
  hits.sort((a, b) => a.start - b.start || a.end - b.end);
  return hits[hits.length - 1] ?? null;
}

function extractBarePrice(line: string, memoryAlready: boolean): PriceHit | null {
  const match = /(?:^|\s)(\d{2,5})\s*$/.exec(line);
  if (!match || match.index == null) return null;
  const value = Number(match[1]);
  if (!Number.isFinite(value) || value < 15) return null;
  if (!memoryAlready && STORAGE_SIZES.has(value)) return null;
  const digits = match[1] ?? "";
  const start = match.index + match[0].length - digits.length;
  return { value, start, end: start + digits.length };
}

function hasMemoryToken(text: string): boolean {
  const memory = extractMemory(text);
  return Boolean(memory.storage || memory.ram);
}

/**
 * Condición en este orden: réplica, open box, tester/usado
 * (batería `NN%` o BLOQUEADO), CPO, activado/resellado, sellado.
 */
export function classifyCondition(input: {
  line: string;
  section?: string;
  notes?: string;
}): ItemCondition {
  const line = stripAccents(`${input.line} ${input.notes ?? ""}`);
  const section = stripAccents(input.section ?? "");
  const all = `${line} ${section}`;
  if (/\breplicas?\b/i.test(all)) return "replica";
  if (
    /\b(?:open\s*box|openbox|caja\s+abierta|sin\s+sellar|no\s+sellado|unsealed)\b/i.test(
      line,
    )
  ) {
    return "open_box";
  }
  if (/\btesters?\b/i.test(all)) return "tester";
  if (
    /\b(?:usados?|semi[-\s]?nuevos?|used)\b/i.test(line) ||
    /\bbloqueados?\b/i.test(line) ||
    /\b\d{2}%/.test(line)
  ) {
    return "usado";
  }
  if (/\b(?:usados?|semi[-\s]?nuevos?|used)\b/i.test(section)) return "usado";
  if (/\bcpo\b/i.test(all)) return "cpo";
  if (/\bactivad[oa]s?\b/i.test(line)) return "activado";
  if (/\bresellad/i.test(line)) return "resellado";
  return "sellado";
}

export function detectConditions(text: string): ItemCondition[] {
  const condition = classifyCondition({ line: text });
  return condition === "sellado" ? [] : [condition];
}

function stripConditions(text: string): string {
  let next = text;
  for (const re of CONDITION_STRIP) {
    next = next.replace(new RegExp(re.source, "gi"), " ");
  }
  return next;
}

function categoriesIn(text: string): string[] {
  const folded = stripAccents(text);
  const found: string[] = [];
  for (const rule of CATEGORY_RULES) {
    if (rule.re.test(folded) && !found.includes(rule.category)) {
      found.push(rule.category);
    }
  }
  return found;
}

function extractColor(text: string): { color: string | null; text: string } {
  const folded = stripAccents(text).toLowerCase();
  for (const color of COLORS) {
    const needle = stripAccents(color).toLowerCase();
    const re = new RegExp(
      `(^|[^a-z0-9])(${needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})(?=$|[^a-z0-9])`,
      "i",
    );
    const match = re.exec(folded);
    if (!match || match.index == null) continue;
    const start = match.index + (match[1]?.length ?? 0);
    const end = start + (match[2]?.length ?? needle.length);
    return {
      color: titleColor(color),
      text: `${text.slice(0, start)} ${text.slice(end)}`.replace(/\s+/g, " ").trim(),
    };
  }
  return { color: null, text };
}

function titleColor(color: string): string {
  return color
    .split(" ")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function looksLikeFullProduct(text: string): boolean {
  return FULL_PRODUCT.test(stripAccents(text));
}

function isNoise(text: string): boolean {
  const folded = stripAccents(text).trim();
  if (!folded) return true;
  if (NOISE.test(folded)) return true;
  if (!/[a-z]/i.test(folded)) return true;
  return false;
}

function isSectionLine(raw: string, text: string): boolean {
  if (extractCurrencyPrice(text)) return false;
  if (text.length > 72) return false;
  if (hasMemoryToken(text)) return false;
  if (/\b\d{2,}\b/.test(text) && looksLikeFullProduct(text)) return false;
  const wrapped =
    /^\*[^*]{2,}\*?$/.test(raw.trim()) ||
    /^[►▶>]/.test(raw.trim()) ||
    /\blista\b/i.test(text);
  const cats = categoriesIn(text);
  const words = text.split(/\s+/).filter(Boolean);
  const caps =
    text.length >= 3 &&
    text === text.toUpperCase() &&
    /[A-Z]/.test(text) &&
    words.length <= 8;
  if (wrapped && words.length <= 10) return true;
  if (cats.length > 0 && words.length <= 6) return true;
  if (caps) return true;
  return false;
}

export function buildSupplierItem(input: {
  text: string;
  costUsd?: number | null;
  section?: string;
  condition?: ItemCondition | null;
  category?: string | null;
  storage?: string | null;
  ram?: string | null;
  color?: string | null;
  sku?: string | null;
  rawLine?: string;
}): ParsedSupplierItem | null {
  const section = input.section?.trim() ?? "";
  const source = stripBulkTier(input.text);
  const priced = extractCurrencyPrice(source);
  let working = source;
  let cost = input.costUsd ?? null;
  if (priced) {
    if (cost == null) cost = priced.value;
    working = `${working.slice(0, priced.start)} ${working.slice(priced.end)}`;
  }
  if (cost == null) {
    const memory = extractMemory(working);
    const bare = extractBarePrice(working, Boolean(memory.storage || memory.ram));
    if (bare) {
      cost = bare.value;
      working = `${working.slice(0, bare.start)} ${working.slice(bare.end)}`;
    }
  }
  if (cost == null || cost <= 0) return null;

  const condition =
    input.condition && isItemCondition(input.condition)
      ? input.condition
      : classifyCondition({ line: source, section });
  const canonical = canonicalizeProduct(working, section);
  if (!canonical) return null;

  return {
    model: canonical.model,
    normalizedKey: canonical.normalizedKey,
    condition,
    category: input.category?.trim() || canonical.category,
    storage: input.storage ?? canonical.storage,
    ram: input.ram ?? canonical.ram,
    color: input.color?.trim() || canonical.color,
    costUsd: cost,
    ramSalePriceUsd: ramSalePriceUsd(cost),
    sku: input.sku?.trim() || null,
    section,
    rawLine: input.rawLine ?? input.text.trim(),
  };
}

function isProductish(text: string): boolean {
  if (looksLikeFullProduct(text)) return true;
  if (hasMemoryToken(text)) return true;
  return /[a-z]{3,}/i.test(text) && text.split(/\s+/).length <= 8;
}

/**
 * Parser de listas mayoristas argentinas pegadas desde WhatsApp.
 * Separa condición (sellado por defecto) para que un CPO/Open Box/Usado
 * no se mezcle con el mismo modelo sellado.
 */
export function parseWhatsAppPriceList(text: string): ParsedSupplierItem[] {
  const lines = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  const items: ParsedSupplierItem[] = [];
  let section = "";
  let parent = "";

  const emit = (chunk: string, rawLine: string) => {
    const item = buildSupplierItem({
      text: chunk,
      section,
      rawLine,
    });
    if (item) items.push(item);
  };

  for (const rawLine of lines) {
    const cleanedFull = cleanIncomingLine(rawLine);
    const cleaned = cleanIncomingLine(stripBulkTier(rawLine));
    const text = plain(cleaned);
    if (!text) continue;
    if (isNoise(text) && !extractCurrencyPrice(text)) continue;

    if (isSectionLine(cleaned, text)) {
      section = text.replace(/^\*+|\*+$/g, "").trim();
      parent = "";
      continue;
    }

    const price = extractCurrencyPrice(text) ?? extractBarePrice(text, hasMemoryToken(text));
    const full = looksLikeFullProduct(text);

    if (!price) {
      if (!isProductish(text)) continue;
      if (!parent || full) parent = text;
      else parent = `${parent} ${text}`.replace(/\s+/g, " ").trim();
      continue;
    }

    if (full || !parent) {
      emit(text, cleanedFull);
      parent = "";
      continue;
    }

    emit(`${parent} ${text}`, cleanedFull);
    const priceHit = extractCurrencyPrice(text) ?? extractBarePrice(text, hasMemoryToken(text));
    const remainder = priceHit
      ? `${text.slice(0, priceHit.start)} ${text.slice(priceHit.end)}`
      : text;
    const colored = extractColor(stripConditions(remainder));
    const words = colored.text.split(/\s+/).filter((word) => /[a-z]/i.test(word));
    if (!colored.color && words.length === 0) parent = "";
  }

  return items;
}

export function normalizeIncomingItem(raw: {
  model?: unknown;
  condition?: unknown;
  category?: unknown;
  storage?: unknown;
  ram?: unknown;
  color?: unknown;
  cost_usd?: unknown;
  costUsd?: unknown;
  sku?: unknown;
  raw_line?: unknown;
}): ParsedSupplierItem | null {
  const model = typeof raw.model === "string" ? raw.model.trim() : "";
  const costRaw = raw.cost_usd ?? raw.costUsd;
  const cost = typeof costRaw === "number" ? costRaw : Number(costRaw);
  if (!model || !Number.isFinite(cost)) return null;
  const condition =
    typeof raw.condition === "string" && isItemCondition(raw.condition)
      ? raw.condition
      : null;
  return buildSupplierItem({
    text: model,
    costUsd: cost,
    condition,
    category: typeof raw.category === "string" ? raw.category : null,
    storage: typeof raw.storage === "string" ? raw.storage : null,
    ram: typeof raw.ram === "string" ? raw.ram : null,
    color: typeof raw.color === "string" ? raw.color : null,
    sku: typeof raw.sku === "string" ? raw.sku : null,
    rawLine: typeof raw.raw_line === "string" ? raw.raw_line : model,
  });
}
