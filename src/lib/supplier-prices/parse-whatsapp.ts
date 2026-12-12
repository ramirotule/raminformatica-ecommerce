import { ramSalePriceUsd } from "./pricing";
import { foldKey, stripAccents } from "./text";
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
    category: "Ray-Ban",
    re: /\bray\s*-?\s*bans?\b|\braybans?\b/i,
  },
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

const CURRENCY_RE =
  /(?:^|[^a-z0-9])(?:u\$s|us\$|u\$d|usd|us)\s*\$?\s*(\d{1,3}(?:[.,]\d{3})+|\d{1,7}(?:[.,]\d{1,2})?)|\$\s*(\d{1,3}(?:[.,]\d{3})+|\d{1,7}(?:[.,]\d{1,2})?)|(\d{1,3}(?:[.,]\d{3})+|\d{1,7}(?:[.,]\d{1,2})?)\s*(?:usd|u\$s|us\$|u\$d)\b/gi;

const FULL_PRODUCT =
  /\b(?:iphones?|ipads?|macbooks?|airpods?|samsung|galaxy|xiaomi|redmi|poco|motorola|moto|playstation|ps[45]|xbox|nintendo|sauvage|perfume|airtags?|watch|ray\s*-?\s*bans?|raybans?|kindles?|pencil|quest|[sa]\d{2})\b/i;

const RAYBAN_FRAMES = ["wayfarer", "skyler", "headliner"] as const;

const FINISH_WORDS = new Set([
  "shiny",
  "matte",
  "mate",
  "gloss",
  "glossy",
  "brillante",
  "opaco",
  "brillo",
]);

type PriceHit = { value: number; start: number; end: number };

type MemoryHit = {
  storage: string | null;
  ram: string | null;
  /** El texto traía RAM explícita (`24ram`, `24GB RAM`), no solo un combo de celular. */
  explicitRam: boolean;
  text: string;
};

function plain(value: string): string {
  return stripAccents(normalizeTypography(value))
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F\u200D]/gu, " ")
    .replace(/[*_~]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeTypography(value: string): string {
  return value.replace(/[“”″]/g, '"').replace(/[‘’′]/g, "'");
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

function extractCurrencyPrice(line: string): PriceHit | null {
  const re = new RegExp(CURRENCY_RE.source, "gi");
  let best: PriceHit | null = null;
  for (const match of line.matchAll(re)) {
    const token = match[1] || match[2] || match[3] || "";
    const value = parseMoneyToken(token);
    if (value == null || match.index == null) continue;
    best = { value, start: match.index, end: match.index + match[0].length };
  }
  return best;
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

function formatCapacity(amount: string, unit: string): string {
  const n = amount.replace(",", ".");
  const normalized = /tb/i.test(unit)
    ? `${n.replace(/\.0$/, "")}TB`
    : `${Math.round(Number(n))}GB`;
  return normalized;
}

function extractMemory(text: string): MemoryHit {
  let storage: string | null = null;
  let ram: string | null = null;
  let explicitRam = /\b\d{1,3}\s*gb\s*ram\b/i.test(text);
  let next = text;

  const ramWord = /\b(\d{1,3})\s*ram\b/i.exec(next);
  if (ramWord) {
    const amount = Number(ramWord[1]);
    if (amount >= 2 && amount <= 128) {
      ram = `${amount}GB`;
      explicitRam = true;
      next = next.replace(/\b\d{1,3}\s*ram\b/gi, " ");
    }
  }

  const gbRam = /\b(\d{1,3})\s*gb\s*ram\b/i.exec(next);
  if (gbRam) {
    const amount = Number(gbRam[1]);
    if (amount >= 2 && amount <= 128) {
      if (!ram) ram = `${amount}GB`;
      explicitRam = true;
      next = next.replace(/\b\d{1,3}\s*gb\s*ram\b/gi, " ");
    }
  }

  const comboTb =
    /\b(\d{1,3})\s*(?:gb)?\s*\/\s*(\d{1,2}(?:[.,]\d)?)\s*tb\b/i.exec(next);
  if (comboTb) {
    const left = Number(comboTb[1]);
    if (left >= 2 && left <= 128) {
      if (!ram) ram = `${left}GB`;
      storage = formatCapacity(comboTb[2] ?? "1", "tb");
      next = next.replace(comboTb[0], " ");
    }
  }

  const combo =
    /\b(\d{1,2})\s*(?:gb|tb)?\s*\/\s*(\d{2,4})\s*(gb|tb)?\b/i.exec(next);
  if (combo && !storage) {
    const left = Number(combo[1]);
    const right = Number(combo[2]);
    const unit = combo[3] ?? "gb";
    const looksLikeDate = left <= 31 && right <= 31 && !combo[3];
    const ramCeiling = /tb/i.test(unit) || right >= 128 ? 128 : 24;
    if (!looksLikeDate && left >= 2 && left <= ramCeiling && right >= 32 && left < right) {
      if (!ram) ram = `${left}GB`;
      storage = formatCapacity(String(right), unit);
      next = next.replace(combo[0], " ");
    }
  }

  const singles = [
    ...next.matchAll(/\b(\d+(?:[.,]\d+)?)\s*(gb|tb)\b/gi),
  ];
  if (singles.length > 0) {
    const parsed = singles.map((match) => ({
      raw: match[0],
      label: formatCapacity(match[1] ?? "", match[2] ?? "gb"),
      gb:
        /tb/i.test(match[2] ?? "")
          ? Number((match[1] ?? "0").replace(",", ".")) * 1024
          : Number((match[1] ?? "0").replace(",", ".")),
    }));
    if (!storage) {
      const storages = parsed.filter((item) => item.gb >= 32);
      const rams = parsed.filter((item) => item.gb > 0 && item.gb <= 24);
      if (storages.length > 0) {
        storage = storages[storages.length - 1]!.label;
      }
      if (!ram && rams.length > 0) ram = rams[0]!.label;
      if (!storage && parsed.length === 1 && parsed[0]!.gb > 24) {
        storage = parsed[0]!.label;
      }
    }
    for (const match of singles) next = next.replace(match[0], " ");
  }

  if (!storage) {
    const implied = [...next.matchAll(/\b(32|64|128|256|512|1024|2048)\b/g)];
    const last = implied[implied.length - 1];
    if (last) {
      storage = `${last[1]}GB`;
      next = next.replace(last[0], " ");
    }
  }

  if (ram) next = next.replace(/\bram\b/gi, " ");

  return {
    storage,
    ram,
    explicitRam,
    text: next.replace(/\s+/g, " ").trim(),
  };
}

function hasMemoryToken(text: string): boolean {
  const memory = extractMemory(text);
  return Boolean(memory.storage || memory.ram);
}

export function detectConditions(text: string): ItemCondition[] {
  const folded = stripAccents(text);
  const found: ItemCondition[] = [];
  for (const rule of CONDITION_RULES) {
    if (rule.re.test(folded)) found.push(rule.id);
  }
  return [...new Set(found)];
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

function findColorSpan(
  text: string,
): { color: string; start: number; end: number } | null {
  const folded = stripAccents(text).toLowerCase();
  let best: { color: string; start: number; end: number; length: number } | null =
    null;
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
    const length = end - start;
    if (
      !best ||
      length > best.length ||
      (length === best.length && start < best.start)
    ) {
      best = { color: titleColor(color), start, end, length };
    }
  }
  if (!best) return null;
  return { color: best.color, start: best.start, end: best.end };
}

function extractColor(text: string): { color: string | null; text: string } {
  let current = text;
  let first: string | null = null;
  for (let i = 0; i < 6; i += 1) {
    const hit = findColorSpan(current);
    if (!hit) break;
    if (!first) first = hit.color;
    current = `${current.slice(0, hit.start)} ${current.slice(hit.end)}`
      .replace(/\s+/g, " ")
      .trim();
  }
  return { color: first, text: current };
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

function ensureBrand(model: string, category: string): string {
  const folded = stripAccents(model).toLowerCase();
  if (category === "Apple") {
    if (/\bwatch\b/.test(folded) && !/\bapple\b/.test(folded)) {
      return `Apple ${model}`;
    }
    if (
      !/\b(?:iphone|ipad|macbook|airpods|apple|airtag|watch)\b/.test(folded) &&
      /^(?:\d{1,2}\b|pro\b|se\b|max\b)/.test(folded)
    ) {
      return `iPhone ${model}`;
    }
  }
  if (category === "Samsung" && !/\bsamsung\b/.test(folded)) {
    return `Samsung ${model}`;
  }
  if (
    category === "Xiaomi" &&
    !/\b(?:xiaomi|redmi|poco)\b/.test(folded)
  ) {
    return `Xiaomi ${model}`;
  }
  if (category === "Motorola" && !/\b(?:motorola|moto)\b/.test(folded)) {
    return `Motorola ${model}`;
  }
  return model;
}

function cleanModel(text: string): string {
  return text
    .replace(/[.\u2026·]{2,}/g, " ")
    .replace(/[|]/g, " ")
    .replace(/\(\s*\)/g, " ")
    .replace(/^[\s\-–—:./]+|[\s\-–—:./]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Unifica GEN 2, 2GEN, 2nd gen, 2da gen, etc. en `Gen N`
 * sin borrar el número: generaciones distintas no pueden compartir clave.
 */
export function normalizeGenerationTokens(text: string): string {
  let next = text;
  const genWord = "gen(?:eraci[oó]n|eration)?";
  next = next.replace(
    new RegExp(
      `(^|[^A-Za-z0-9])(\\d{1,2})\\s*(?:st|nd|rd|th|er|ra|da|ta|ma|va|na|ro|do|to|mo|vo|no)\\s*${genWord}\\b`,
      "gi",
    ),
    (_, prefix: string, n: string) => `${prefix}Gen ${Number(n)}`,
  );
  next = next.replace(
    new RegExp(`\\b${genWord}\\s*(\\d{1,2})\\b`, "gi"),
    (_, n: string) => `Gen ${Number(n)}`,
  );
  next = next.replace(
    new RegExp(`(^|[^A-Za-z0-9])(\\d{1,2})\\s*${genWord}\\b`, "gi"),
    (_, prefix: string, n: string) => `${prefix}Gen ${Number(n)}`,
  );
  return next.replace(/\s+/g, " ").trim();
}

function tokenKey(token: string): string {
  return stripAccents(token).toLowerCase().replace(/[^a-z0-9]/g, "");
}

function isKnownColorToken(token: string): boolean {
  const key = stripAccents(token).toLowerCase();
  return COLORS.some((color) => !color.includes(" ") && stripAccents(color).toLowerCase() === key);
}

function frameLabel(frame: string): string {
  if (frame === "wayfarer") return "Wayfarer";
  if (frame === "skyler") return "Skyler";
  return "Headliner";
}

/**
 * Ray-Ban Meta conserva armazón y generación. El color y el acabado
 * (shiny, mate) quedan fuera de la clave canónica.
 */
export function canonicalizeRayBan(model: string): string | null {
  const folded = stripAccents(model).toLowerCase();
  if (!/\bray\s*-?\s*bans?\b|\braybans?\b/.test(folded)) return null;

  const tokens = model.split(/\s+/).filter(Boolean);
  let meta = false;
  let frame: (typeof RAYBAN_FRAMES)[number] | null = null;
  let gen: string | null = null;
  const extras = new Set<string>();
  let size: string | null = null;
  const kept: string[] = [];

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i] ?? "";
    const key = tokenKey(token);
    if (!key || key === "ray" || key === "ban" || key === "bans" || key === "rayban" || key === "raybans") {
      continue;
    }
    if (key === "meta") {
      meta = true;
      continue;
    }
    if ((RAYBAN_FRAMES as readonly string[]).includes(key)) {
      frame = key as (typeof RAYBAN_FRAMES)[number];
      continue;
    }
    if (key === "gen") {
      const next = tokens[i + 1] ?? "";
      const amount = /^(\d{1,2})$/.exec(tokenKey(next));
      if (amount) {
        gen = `Gen ${Number(amount[1])}`;
        i += 1;
      }
      continue;
    }
    const gluedGen = /^gen(\d{1,2})$/.exec(key);
    if (gluedGen) {
      gen = `Gen ${Number(gluedGen[1])}`;
      continue;
    }
    const mm = /^(\d{2})mm$/i.exec(key);
    if (mm) {
      size = `${mm[1]}mm`;
      continue;
    }
    if (key === "transitions") {
      extras.add("Transitions");
      continue;
    }
    if (/^polariz/.test(key)) {
      extras.add("Polarized");
      continue;
    }
    if (key === "large") {
      extras.add("Large");
      continue;
    }
    if (FINISH_WORDS.has(key) || isKnownColorToken(token)) continue;
    kept.push(token);
  }

  const parts = ["Ray-Ban"];
  if (meta) parts.push("Meta");
  if (frame) parts.push(frameLabel(frame));
  if (gen) parts.push(gen);
  for (const label of ["Transitions", "Polarized", "Large"]) {
    if (extras.has(label)) parts.push(label);
  }
  if (size) parts.push(size);
  if (!meta && !frame && !gen && extras.size === 0 && !size) {
    const rest = softenShouting(kept.join(" "));
    return cleanModel(rest ? `Ray-Ban ${rest}` : "Ray-Ban");
  }
  if (kept.length > 0) parts.push(softenShouting(kept.join(" ")));
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

function prefersRamInTitle(model: string, explicitRam: boolean): boolean {
  if (explicitRam) return true;
  return /\b(?:macbooks?|imacs?|notebooks?|laptops?|ideapads?|thinkpads?|vivobooks?|zenbooks?)\b/i.test(
    stripAccents(model),
  );
}

function ramTitle(ram: string): string {
  const amount = /^(\d+)\s*GB(?:\s*RAM)?$/i.exec(ram.trim());
  if (!amount) return ram;
  return `${amount[1]}GB RAM`;
}

function softenToken(token: string): string {
  if (/^m\d{1,2}$/i.test(token)) return token.toUpperCase();
  if (/^gen$/i.test(token)) return "Gen";
  if (/^macbook$/i.test(token)) return "MacBook";
  if (/^iphone$/i.test(token)) return "iPhone";
  if (/^ipad$/i.test(token)) return "iPad";
  if (/^imac$/i.test(token)) return "iMac";
  if (/^airpods$/i.test(token)) return "AirPods";
  if (/^usb-c$/i.test(token)) return "USB-C";
  if (/^ps[45]$/i.test(token)) return token.toUpperCase();
  if (/^xbox$/i.test(token)) return "Xbox";
  const capacity = /^(\d+(?:[.,]\d+)?)(gb|tb)$/i.exec(token);
  if (capacity) return `${capacity[1]}${capacity[2]!.toUpperCase()}`;
  if (/^(?:gb|tb|ram|ssd|hdd|oled|qled|uhd|fhd|usb|hdmi)$/i.test(token)) {
    return token.toUpperCase();
  }
  if (/\d/.test(token)) return token.toUpperCase();
  return token.charAt(0).toUpperCase() + token.slice(1).toLowerCase();
}

function isShouting(text: string): boolean {
  const words = text.split(/\s+/).filter((word) => /[A-Za-z]{4,}/.test(word));
  if (words.length === 0) return false;
  return words.every((word) => word === word.toUpperCase());
}

function softenShouting(text: string): string {
  if (!isShouting(text)) return text;
  return text
    .split(/\s+/)
    .map((token) => softenToken(token))
    .join(" ");
}

export function offerIdentity(
  model: string,
  storage: string | null,
  ram: string | null,
): string {
  return [foldKey(model), (storage ?? "").toLowerCase(), (ram ?? "").toLowerCase()].join(
    "|",
  );
}

function resolveCategory(sectionCategories: string[], model: string): string {
  if (sectionCategories.length === 1) return sectionCategories[0]!;
  const fromModel = categoriesIn(model);
  if (fromModel.length > 0) return fromModel[0]!;
  return "Otros";
}

export function buildSupplierItem(input: {
  text: string;
  costUsd?: number | null;
  section?: string;
  sectionCondition?: ItemCondition | null;
  sectionCategories?: string[];
  condition?: ItemCondition | null;
  category?: string | null;
  storage?: string | null;
  ram?: string | null;
  color?: string | null;
  sku?: string | null;
  rawLine?: string;
}): ParsedSupplierItem | null {
  const section = input.section?.trim() ?? "";
  const source = normalizeGenerationTokens(normalizeTypography(input.text));
  const priced = extractCurrencyPrice(source) ?? null;
  let working = source;
  let cost = input.costUsd ?? null;
  if (priced && cost == null) {
    cost = priced.value;
    working = `${working.slice(0, priced.start)} ${working.slice(priced.end)}`;
  }
  const memory = extractMemory(working);
  working = memory.text;
  if (cost == null) {
    const bare = extractBarePrice(working, Boolean(memory.storage || memory.ram));
    if (bare) {
      cost = bare.value;
      working = `${working.slice(0, bare.start)} ${working.slice(bare.end)}`;
    }
  }
  if (cost == null || cost <= 0) return null;

  const lineConditions = detectConditions(working);
  const condition =
    input.condition && isItemCondition(input.condition)
      ? input.condition
      : (lineConditions[0] ?? input.sectionCondition ?? "sellado");
  working = stripConditions(working);

  const colored = input.color
    ? { color: input.color, text: working }
    : extractColor(working);
  working = colored.text;

  let model = cleanModel(working);
  const storage = input.storage ?? memory.storage;
  const ram = input.ram ?? memory.ram;
  const category =
    input.category?.trim() ||
    resolveCategory(input.sectionCategories ?? [], model);
  model = ensureBrand(model, category);
  model = cleanModel(model);
  const rayban = canonicalizeRayBan(model);
  if (rayban) {
    model = rayban;
  } else {
    if (
      ram &&
      prefersRamInTitle(model, memory.explicitRam) &&
      !foldKey(model).includes(foldKey(ramTitle(ram)))
    ) {
      model = `${model} ${ramTitle(ram)}`.trim();
    }
    if (storage && !foldKey(model).includes(foldKey(storage))) {
      model = `${model} ${storage}`.trim();
    }
    model = softenShouting(cleanModel(model));
  }
  if (!model || !/[a-z]/i.test(model)) return null;

  const modelForKey = storage
    ? model.replace(new RegExp(`\\b${storage}\\b`, "i"), " ")
    : model;
  return {
    model: model.replace(/\s+/g, " ").trim(),
    normalizedKey: offerIdentity(cleanModel(modelForKey), storage, ram),
    condition,
    category,
    storage,
    ram,
    color: colored.color,
    costUsd: cost,
    ramSalePriceUsd: ramSalePriceUsd(cost),
    sku: input.sku?.trim() || null,
    section,
    rawLine: input.rawLine ?? input.text.trim(),
  };
}

function sectionCondition(text: string): ItemCondition | null {
  const found = detectConditions(text);
  if (found.length === 1) return found[0]!;
  return null;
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
  let sectionCategories: string[] = [];
  let inheritedCondition: ItemCondition | null = null;
  let parent = "";

  const emit = (chunk: string, rawLine: string) => {
    const item = buildSupplierItem({
      text: chunk,
      section,
      sectionCondition: inheritedCondition,
      sectionCategories,
      rawLine,
    });
    if (item) items.push(item);
  };

  for (const rawLine of lines) {
    const cleaned = cleanIncomingLine(rawLine);
    const text = plain(cleaned);
    if (!text) continue;
    if (isNoise(text) && !extractCurrencyPrice(text)) continue;

    if (isSectionLine(cleaned, text)) {
      section = text.replace(/^\*+|\*+$/g, "").trim();
      sectionCategories = categoriesIn(section);
      inheritedCondition = sectionCondition(section);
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
      emit(text, cleaned);
      parent = "";
      continue;
    }

    emit(`${parent} ${text}`, cleaned);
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
