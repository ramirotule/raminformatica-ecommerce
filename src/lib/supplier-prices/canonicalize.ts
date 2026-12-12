import { stripAccents } from "./text";

export type CanonicalProduct = {
  model: string;
  normalizedKey: string;
  category: string;
  storage: string | null;
  ram: string | null;
  color: string | null;
};

type MemoryHit = {
  storage: string | null;
  ram: string | null;
  text: string;
  explicitRam?: boolean;
};

type Flags = {
  simFisica: boolean;
  anc: boolean;
  wireless: boolean;
  cellular: boolean;
  digital: boolean;
  fisica: boolean;
  spanishKb: boolean;
  englishKb: boolean;
};

const STORAGE_SIZES = new Set([32, 64, 128, 256, 512, 1024, 2048]);

const COLOR_PHRASES = [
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
  "star white",
  "night sky",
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
  "glacier",
  "burgundy",
  "sage",
  "lavender",
].sort((a, b) => b.length - a.length);

const CATEGORY_ORDER = [
  "iPhone",
  "AirPods",
  "MacBook",
  "iPad",
  "Apple Watch",
  "Samsung",
  "Motorola",
  "Xiaomi",
  "Consolas & VR",
  "Audio/JBL",
  "Perfumes",
  "Otros",
];

export function categoryRank(category: string): number {
  const index = CATEGORY_ORDER.indexOf(category);
  return index === -1 ? CATEGORY_ORDER.length : index;
}

export function canonicalKey(model: string): string {
  return stripAccents(model)
    .toLowerCase()
    .replace(/["″′']/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function fold(value: string): string {
  return stripAccents(value)
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F\u200D]/gu, " ")
    .replace(/[*_~]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
}

function titleColor(color: string): string {
  return color
    .split(" ")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function titleCase(value: string): string {
  const upper = new Set(["gb", "tb", "mm", "ps5", "jbl", "dji", "oled", "usb", "fe", "anc"]);
  return value
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      if (upper.has(word)) return word.toUpperCase();
      if (word === "usb-c") return "USB-C";
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ");
}

function formatCapacity(amount: string, unit: string): string {
  const n = amount.replace(",", ".");
  if (/tb/i.test(unit)) return `${n.replace(/\.0$/, "")}TB`;
  return `${Math.round(Number(n))}GB`;
}

export function extractMemory(text: string): MemoryHit {
  let storage: string | null = null;
  let ram: string | null = null;
  let explicitRam = false;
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

  const comboTb = /\b(\d{1,3})\s*(?:gb)?\s*\/\s*(\d{1,2}(?:[.,]\d)?)\s*tb\b/i.exec(next);
  if (comboTb) {
    const left = Number(comboTb[1]);
    if (left >= 2 && left <= 128) {
      if (!ram) ram = `${left}GB`;
      storage = formatCapacity(comboTb[2] ?? "1", "tb");
      next = next.replace(comboTb[0], " ");
    }
  }

  const combo = /\b(\d{1,2})\s*(?:gb|tb)?\s*\/\s*(\d{2,4})\s*(gb|tb)?\b/i.exec(next);
  if (combo) {
    const left = Number(combo[1]);
    const right = Number(combo[2]);
    const unit = combo[3] ?? "gb";
    const looksLikeDate = left <= 31 && right <= 31 && !combo[3];
    if (!looksLikeDate && left <= 24 && right >= 32) {
      ram = `${left}GB`;
      storage = formatCapacity(String(right), unit);
      next = next.replace(combo[0], " ");
    }
  }

  const singles = [...next.matchAll(/\b(\d+(?:[.,]\d+)?)\s*(gb|tb)\b/gi)];
  if (singles.length > 0) {
    const parsed = singles.map((match) => ({
      label: formatCapacity(match[1] ?? "", match[2] ?? "gb"),
      gb: /tb/i.test(match[2] ?? "")
        ? Number((match[1] ?? "0").replace(",", ".")) * 1024
        : Number((match[1] ?? "0").replace(",", ".")),
    }));
    if (!storage) {
      const largest = parsed.reduce((max, item) => Math.max(max, item.gb), 0);
      const storages = parsed.filter((item) => item.gb >= 32 && (item.gb === largest || item.gb >= 128));
      const rams = parsed.filter(
        (item) => item.gb > 0 && item.gb <= (largest > item.gb ? 128 : 24),
      );
      if (storages.length > 0) storage = storages[storages.length - 1]!.label;
      if (!ram && rams.length > 0) ram = rams[0]!.label;
    }
    for (const match of singles) next = next.replace(match[0], " ");
  }

  if (!storage) {
    const implied = [...next.matchAll(/\b(32|64|128|256|512|1024|2048)\b/g)];
    const last = implied[implied.length - 1];
    if (last && STORAGE_SIZES.has(Number(last[1]))) {
      storage = `${last[1]}GB`;
      next = next.replace(last[0], " ");
    }
  }

  return { storage, ram, explicitRam, text: next.replace(/\s+/g, " ").trim() };
}

function memoryLabel(mem: MemoryHit): string {
  if (mem.explicitRam && mem.ram) {
    const ram = /RAM$/i.test(mem.ram) ? mem.ram : `${mem.ram} RAM`;
    return ` ${ram}${mem.storage ? ` ${mem.storage}` : ""}`;
  }
  if (mem.ram && mem.storage) {
    return ` ${mem.ram.replace(/GB$/i, "")}/${mem.storage}`;
  }
  if (mem.storage) return ` ${mem.storage}`;
  return "";
}

/** En notebooks la RAM queda explícita: `24GB RAM 1TB`, no `24/1TB`. */
function macMemoryLabel(mem: MemoryHit): string {
  const parts: string[] = [];
  if (mem.ram) {
    const amount = mem.ram.replace(/\s*RAM$/i, "").replace(/\s+/g, "");
    parts.push(`${amount} RAM`);
  }
  if (mem.storage) parts.push(mem.storage);
  return parts.length ? ` ${parts.join(" ")}` : "";
}

function normalizeGenerations(text: string): string {
  let next = text;
  const genWord = "GEN(?:ERATION|ERACION)?";
  next = next.replace(
    new RegExp(`\\b(\\d{1,2})\\s*(?:ST|ND|RD|TH|ER|RA|DA|TA|MA|VA|NA|RO|DO|TO|MO|VO|NO)\\s*${genWord}\\b`, "g"),
    (_, n: string) => `GEN ${Number(n)}`,
  );
  next = next.replace(new RegExp(`\\b${genWord}\\s*(\\d{1,2})\\b`, "g"), (_, n: string) => `GEN ${Number(n)}`);
  next = next.replace(
    new RegExp(`\\b(\\d{1,2})\\s*${genWord}\\b`, "g"),
    (_, n: string) => `GEN ${Number(n)}`,
  );
  return next.replace(/\s+/g, " ").trim();
}

function takeGeneration(text: string): { gen: string | null; rest: string } {
  const match = /\bGEN\s*(\d{1,2})\b/.exec(text);
  if (!match) return { gen: null, rest: text };
  return {
    gen: `Gen ${Number(match[1])}`,
    rest: text.replace(match[0], " ").replace(/\s+/g, " ").trim(),
  };
}

function extractColors(text: string): { color: string | null; text: string } {
  let rest = ` ${text} `;
  const found: string[] = [];
  for (let guard = 0; guard < 12; guard += 1) {
    const folded = stripAccents(rest).toLowerCase();
    let best: { index: number; length: number; label: string } | null = null;
    for (const color of COLOR_PHRASES) {
      const needle = stripAccents(color).toLowerCase();
      const re = new RegExp(
        `(^|[^a-z0-9])(${needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})(?=$|[^a-z0-9])`,
        "i",
      );
      const match = re.exec(folded);
      if (!match || match.index == null) continue;
      const index = match.index + (match[1]?.length ?? 0);
      const length = match[2]?.length ?? needle.length;
      if (!best || index < best.index || (index === best.index && length > best.length)) {
        best = { index, length, label: titleColor(color) };
      }
    }
    if (!best) break;
    found.push(best.label);
    rest = `${rest.slice(0, best.index)} ${rest.slice(best.index + best.length)}`;
  }
  return {
    color: found.length > 0 ? found.join(", ") : null,
    text: rest.replace(/\s+/g, " ").trim(),
  };
}

function prepare(text: string): { text: string; flags: Flags } {
  const flags: Flags = {
    simFisica: /\bSIM\s*FISIC/.test(text),
    anc: /\b(?:ANC|NOISE|CANCELACION|CANCELLING|CANCELING)\b/.test(text),
    wireless: /\b(?:WIRELESS|INALAMBRICA)\b/.test(text),
    cellular: /\b(?:CELLULAR|LTE)\b/.test(text),
    digital: /\bDIGITAL\b/.test(text),
    fisica: /\b(?:FISICA|FISICO|LECTOR)\b/.test(text) || /\bCON\s+DISCO\b/.test(text),
    spanishKb: /\b(?:TECLADO\s+ESPA\w*|ESPANOL|SPANISH)\b/.test(text),
    englishKb: /\b(?:TECLADO\s+INGL\w*|INGLES|ENGLISH)\b/.test(text),
  };
  const cleaned = text
    .replace(/\b\d{2}%/g, " ")
    .replace(
      /\b(?:BLOQUEADOS?|SELLADOS?|SEALED|NUEVOS?|NEW|ACTIVAD[OA]S?|RESELLAD\w*|OPEN\s*BOX|OPENBOX|CAJA\s+ABIERTA|CPO|USADOS?|USED|SEMI[-\s]?NUEVOS?|TESTERS?|REPLICAS?|UNSEALED|SIN\s+SELLAR|NO\s+SELLADO)\b/g,
      " ",
    )
    .replace(/\b(?:E-?SIM(?:[-\s/]*SIM)?|ESIM[-\s]*SIM|SIM\s*FISIC\w*|SOLO\s*SIM|DUAL\s*SIM)\b/g, " ")
    .replace(/\bSIM\b/g, " ")
    .replace(/(?:^|\s)[A-D][+-](?=\s|$)/g, " ")
    .replace(/\b(?:ANC|NOISE|CANCELACION|CANCELLING|CANCELING|WIRELESS|INALAMBRICA|CELLULAR|LTE)\b/g, " ")
    .replace(
      /\b(?:TECLADO(?:\s+ESPA\w*|\s+INGL\w*)?|ESPANOL|INGLES|SPANISH(?:\s+KEYBOARD)?|ENGLISH(?:\s+KEYBOARD)?)\b/g,
      " ",
    )
    .replace(/\b(?:CON|DE|RUIDO|CARGA)\b/g, " ")
    .replace(/[()[\]|]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return { text: normalizeGenerations(cleaned), flags };
}

function done(
  model: string,
  category: string,
  mem: MemoryHit = { storage: null, ram: null, text: "" },
): CanonicalProduct {
  const name = model.replace(/\s+/g, " ").trim();
  return {
    model: name,
    normalizedKey: canonicalKey(name),
    category,
    storage: mem.storage,
    ram: mem.ram,
    color: null,
  };
}

function keyboardNote(flags: Flags): string {
  if (flags.spanishKb) return " (teclado español)";
  if (flags.englishKb) return " (teclado inglés)";
  return "";
}

function matchAirpods(text: string, flags: Flags): CanonicalProduct | null {
  if (!/\bAIRPODS\b/.test(text)) return null;
  let model = "AirPods";
  if (/\bMAX\b/.test(text)) {
    model = /\bMAX\s*2\b|\b2\b/.test(text) ? "AirPods Max 2" : "AirPods Max";
  } else if (/\bPRO\b/.test(text)) {
    const gen = text.match(/\bPRO\s*(\d)\b/)?.[1] ?? text.match(/\b(\d)\b/)?.[1];
    model = gen ? `AirPods Pro ${gen}` : "AirPods Pro";
  } else {
    const explicit = text.match(/\bGEN\s*(\d{1,2})\b/)?.[1];
    if (explicit) {
      return done(`AirPods Gen ${Number(explicit)}`, "AirPods");
    }
    const gen = text.match(/\bAIRPODS\s*(\d)\b/)?.[1] ?? text.match(/\b(\d)\b/)?.[1] ?? "";
    if (gen === "5" && flags.wireless) model = "AirPods 5 (carga inalámbrica)";
    else if (gen === "5" && flags.anc) model = "AirPods 5 ANC";
    else if (gen === "5") model = "AirPods 5";
    else if (gen === "4" && flags.anc) model = "AirPods 4 ANC";
    else if (gen === "4") model = "AirPods 4";
    else if (gen) model = `AirPods ${gen}`;
  }
  return done(model, "AirPods");
}

function iphoneCore(rest: string): string | null {
  if (/\bDUO\b/.test(rest)) return "iPhone Duo";
  const edition = rest.match(/\b(\d{2})\s*E\b/);
  if (edition) return `iPhone ${edition[1]}e`;
  if (/\bSE\b/.test(rest)) {
    const gen = rest.match(/\bSE\s*(\d)\b/);
    return gen ? `iPhone SE ${gen[1]}` : "iPhone SE";
  }
  const num = rest.match(/\b(\d{1,2})\b/);
  if (!num) return null;
  let variant = "";
  if (/\bPRO\s+MAX\b/.test(rest)) variant = " Pro Max";
  else if (/\bPRO\b/.test(rest)) variant = " Pro";
  else if (/\bPLUS\b/.test(rest)) variant = " Plus";
  else if (/\bMINI\b/.test(rest)) variant = " Mini";
  else if (/\bAIR\b/.test(rest)) variant = " Air";
  return `iPhone ${num[1]}${variant}`;
}

function sectionIsApplePhone(section: string): boolean {
  const folded = fold(section);
  if (!/\b(?:IPHONE|APPLE)\b/.test(folded)) return false;
  if (/\b(?:AIRPODS|IPAD|MACBOOK|MAC\s*MINI)\b/.test(folded) && !/\bIPHONE\b/.test(folded)) {
    return false;
  }
  return true;
}

function matchIphone(text: string, section: string, flags: Flags): CanonicalProduct | null {
  if (/\b(?:AIRPODS|IPAD|MACBOOK|MAC\s*MINI|APPLE\s*WATCH)\b/.test(text)) return null;
  const mem = extractMemory(text);
  let core: string | null = null;
  if (/\bIPHONES?\b/.test(mem.text)) {
    const rest = mem.text.replace(/^.*?\bIPHONES?\b/, " ").replace(/\s+/g, " ").trim();
    core = iphoneCore(rest);
  } else if (sectionIsApplePhone(section)) {
    const rest = mem.text.replace(/^APPLE\s+/, "");
    if (/^\d{1,2}\b/.test(rest)) core = iphoneCore(rest);
  }
  if (!core) return null;
  const sim = flags.simFisica ? " (SIM física + eSIM)" : "";
  const model = `${core}${mem.storage ? ` ${mem.storage}` : ""}${sim}`;
  return done(model, "iPhone", { ...mem, text: "" });
}

function matchMac(text: string, flags: Flags): CanonicalProduct | null {
  const mini = /\bMAC\s*MINI\b/.test(text);
  const book = /\b(?:MACBOOK|MAC\s*BOOK)\b/.test(text);
  if (!mini && !book) return null;
  const mem = extractMemory(text);
  const work = mem.text;
  let family = "MacBook";
  if (mini) family = "Mac mini";
  else if (/\bNEO\b/.test(work)) family = "MacBook Neo";
  else if (/\bAIR\b/.test(work)) family = "MacBook Air";
  else if (/\bPRO\b/.test(work)) family = "MacBook Pro";
  const chip = work.match(/\bM([1-5])(?:\s+(PRO|MAX))?\b/);
  const chipLabel = chip
    ? ` M${chip[1]}${chip[2] === "PRO" ? " Pro" : chip[2] === "MAX" ? " Max" : ""}`
    : "";
  const screen = work.match(/\b(13|14|15|16)\b/);
  const inches = !mini && screen ? ` ${screen[1]}"` : "";
  const model = `${family}${inches}${chipLabel}${macMemoryLabel(mem)}${keyboardNote(flags)}`;
  return done(model, "MacBook", mem);
}

function matchIpad(text: string): CanonicalProduct | null {
  if (!/\bIPAD\b/.test(text)) return null;
  const mem = extractMemory(text);
  const work = mem.text;
  let kind = "iPad";
  if (/\bMINI\b/.test(work)) kind = "iPad Mini";
  else if (/\bAIR\b/.test(work)) kind = "iPad Air";
  else if (/\bPRO\b/.test(work)) kind = "iPad Pro";
  let chip = "";
  if (/\bA17\s*PRO\b/.test(work)) chip = " A17 Pro";
  else {
    const mChip = work.match(/\bM([1-5])\b/);
    const aChip = work.match(/\bA(\d{2})\b/);
    if (mChip) chip = ` M${mChip[1]}`;
    else if (aChip) chip = ` A${aChip[1]}`;
  }
  const screen = work.match(/\b(8\.3|10\.9|12\.9|13|12|11|10|8)\b/);
  const inches = screen ? ` ${screen[1]}"` : "";
  const model = `${kind}${chip}${inches}${mem.storage ? ` ${mem.storage}` : ""}`;
  return done(model, "iPad", mem);
}

function matchWatch(text: string, section: string, flags: Flags): CanonicalProduct | null {
  if (/\b(?:GALAXY|SAMSUNG)\b/.test(text)) return null;
  if (!/\bWATCH\b/.test(text)) return null;
  const appleSection = /\b(?:APPLE|WATCH|IPHONE)\b/.test(fold(section));
  const explicit =
    /\bAPPLE\s*WATCH\b/.test(text) ||
    /\b(?:ULTRA|SE|SERIES)\b/.test(text) ||
    /\bS\d{1,2}\b/.test(text);
  if (!explicit && !appleSection) return null;
  const mm = text.match(/\b(\d{2})\s*MM\b/);
  const size = mm ? ` ${mm[1]}mm` : "";
  const cellular = flags.cellular && !/\bULTRA\b/.test(text) ? " Cellular" : "";
  let model = "Apple Watch";
  if (/\bULTRA\b/.test(text)) {
    const gen = text.match(/\bULTRA\s*(\d)\b/)?.[1];
    model = `Apple Watch Ultra${gen ? ` ${gen}` : ""}${size}`;
  } else if (/\bSE\b/.test(text)) {
    const gen = text.match(/\bSE\s*(\d)\b/)?.[1];
    model = `Apple Watch SE${gen ? ` ${gen}` : ""}${size}${cellular}`;
  } else {
    const series = text.match(/\bSERIES\s*(\d{1,2})\b/)?.[1] ?? text.match(/\bS(\d{1,2})\b/)?.[1];
    model = `Apple Watch${series ? ` S${series}` : ""}${size}${cellular}`;
  }
  return done(model, "Apple Watch");
}

function matchSamsung(text: string, section: string): CanonicalProduct | null {
  const sectionSamsung = /\bSAMSUNG\b/.test(fold(section));
  const onLine = /\b(?:SAMSUNG|GALAXY)\b/.test(text) || /\bSM-[A-Z0-9]+\b/.test(text);
  const bare =
    sectionSamsung &&
    /\b(?:S\d{2}|A\d{2}|M\d{2}|F\d{2}|Z\s*FOLD|Z\s*FLIP|FOLD|FLIP|TAB|BUDS|WATCH)\b/.test(text);
  if (!onLine && !bare) return null;
  const mem = extractMemory(text.replace(/\bSM-[A-Z0-9]+\b/g, " "));
  const work = mem.text.replace(/\b(?:SAMSUNG|GALAXY)\b/g, " ").replace(/\s+/g, " ").trim();
  const label = memoryLabel(mem);
  let model = "";
  if (/\bBUDS\b/.test(text)) {
    const gen = text.match(/\bBUDS\s*(\d)\b/)?.[1];
    const suffix = /\bPRO\b/.test(text) ? " Pro" : /\bFE\b/.test(text) ? " FE" : "";
    model = `Samsung Galaxy Buds${gen ? ` ${gen}` : ""}${suffix}`;
  } else if (/\bWATCH\b/.test(text)) {
    const rest = titleCase(work.replace(/\bWATCH\b/, " "));
    model = `Samsung Galaxy Watch ${rest}${label}`.replace(/\s+/g, " ").trim();
  } else if (/\bTAB\b/.test(text)) {
    const rest = titleCase(work.replace(/\bTAB\b/, " "));
    model = `Samsung Galaxy Tab ${rest}${label}`.replace(/\s+/g, " ").trim();
  } else if (/\b(?:Z\s*FOLD|FOLD)\b/.test(text)) {
    const gen = text.match(/\bFOLD\s*(\d+)\b/)?.[1];
    model = `Samsung Galaxy Z Fold${gen ? ` ${gen}` : ""}${label}`;
  } else if (/\b(?:Z\s*FLIP|FLIP)\b/.test(text)) {
    const gen = text.match(/\bFLIP\s*(\d+)\b/)?.[1];
    model = `Samsung Galaxy Z Flip${gen ? ` ${gen}` : ""}${label}`;
  } else {
    const s = work.match(/\bS(\d{2})\s*(ULTRA|PLUS|\+|FE|EDGE)?\b/);
    const a = work.match(/\b([AMF])(\d{2})\b/);
    if (s) {
      const variant =
        s[2] === "ULTRA"
          ? " Ultra"
          : s[2] === "PLUS" || s[2] === "+"
            ? " Plus"
            : s[2] === "FE"
              ? " FE"
              : s[2] === "EDGE"
                ? " Edge"
                : "";
      model = `Samsung Galaxy S${s[1]}${variant}${label}`;
    } else if (a) {
      model = `Samsung Galaxy ${a[1]}${a[2]}${label}`;
    } else {
      const rest = titleCase(work);
      if (!rest) return null;
      model = `Samsung ${rest}${label}`;
    }
  }
  return done(model, "Samsung", mem);
}

function matchConsole(text: string, flags: Flags): CanonicalProduct | null {
  if (/\bGTA\b/.test(text)) {
    const platform = /\bPS5\b|\bPLAYSTATION\b/.test(text) ? " (PS5)" : "";
    return done(`GTA VI${platform}`, "Consolas & VR");
  }
  if (/\bDUALSENSE\b/.test(text) || (/\bJOYSTICK\b/.test(text) && /\b(?:PS5|PLAYSTATION)\b/.test(text))) {
    return done("Joystick PS5 DualSense", "Consolas & VR");
  }
  if (/\bLOGITECH\b/.test(text) && /\bG29\b/.test(text)) {
    return done("Logitech G29 Driving Force", "Consolas & VR");
  }
  if (/\bQUEST\b/.test(text)) {
    const mem = extractMemory(text);
    const spec = text.match(/\bQUEST\s*(3\s*S|3S|3|2|PRO)\b/);
    const { gen } = takeGeneration(text);
    let name = "Meta Quest";
    if (spec && !/\bGEN\s*\d/.test(text)) {
      const token = (spec[1] ?? "").replace(/\s+/g, "");
      name = token === "3S" ? "Meta Quest 3S" : token === "PRO" ? "Meta Quest Pro" : `Meta Quest ${token}`;
    } else if (gen) {
      name = `Meta Quest ${gen}`;
    } else if (spec) {
      const token = (spec[1] ?? "").replace(/\s+/g, "");
      name = token === "3S" ? "Meta Quest 3S" : token === "PRO" ? "Meta Quest Pro" : `Meta Quest ${token}`;
    }
    if (mem.storage) name += ` ${mem.storage}`;
    return done(name, "Consolas & VR", mem);
  }
  if (/\b(?:NINTENDO|SWITCH)\b/.test(text)) {
    const mem = extractMemory(text);
    let name = "Nintendo Switch";
    if (/\bOLED\b/.test(text)) name = "Nintendo Switch OLED";
    else if (/\bSWITCH\s*2\b/.test(text)) name = "Nintendo Switch 2";
    else if (/\bLITE\b/.test(text)) name = "Nintendo Switch Lite";
    if (mem.storage) name += ` ${mem.storage}`;
    return done(name, "Consolas & VR", mem);
  }
  if (/\bXBOX\b/.test(text)) {
    const mem = extractMemory(text);
    let name = "Xbox";
    if (/\bSERIES\s*X\b/.test(text)) name = "Xbox Series X";
    else if (/\bSERIES\s*S\b/.test(text)) name = "Xbox Series S";
    if (mem.storage) name += ` ${mem.storage}`;
    if (flags.digital) name += " Digital";
    return done(name, "Consolas & VR", mem);
  }
  if (/\b(?:PS5|PLAYSTATION\s*5|PS\s*5)\b/.test(text)) {
    const mem = extractMemory(text);
    let name = "PS5";
    if (/\bPRO\b/.test(text)) name = "PS5 Pro";
    else if (/\bSLIM\b/.test(text)) {
      name = "PS5 Slim";
      if (flags.fisica) name += " Física";
      else if (flags.digital) name += " Digital";
    } else if (flags.digital) name = "PS5 Digital";
    if (mem.storage) name += ` ${mem.storage}`;
    return done(name, "Consolas & VR", mem);
  }
  return null;
}

function matchJbl(text: string): CanonicalProduct | null {
  if (!/\bJBL\b/.test(text)) return null;
  const mem = extractMemory(text);
  let name = titleCase(mem.text);
  if (!/^JBL\b/.test(name)) name = `JBL ${name}`.trim();
  return done(`${name}${memoryLabel(mem)}`, "Audio/JBL", mem);
}

function rayBanName(text: string): string {
  const stripped = text.replace(
    /\b(?:SHINY|MATTE|MATE|GLOSS|GLOSSY|BRILLANTE|OPACO|BRILLO)\b/g,
    " ",
  );
  const { gen, rest } = takeGeneration(stripped);
  const frame = (["WAYFARER", "SKYLER", "HEADLINER"] as const).find((item) =>
    new RegExp(`\\b${item}\\b`).test(rest),
  );
  const extras: string[] = [];
  if (/\bTRANSITIONS\b/.test(rest)) extras.push("Transitions");
  if (/\bPOLARIZ/.test(rest)) extras.push("Polarized");
  if (/\bLARGE\b/.test(rest)) extras.push("Large");
  const mm = rest.match(/\b(\d{2})\s*MM\b/);
  const meta = /\bMETA\b/.test(rest);
  if (!meta && !frame && !gen && extras.length === 0 && !mm) {
    const leftover = titleCase(rest.replace(/\bRAY-?\s*BANS?\b/g, " "));
    return leftover ? `Ray-Ban ${leftover}` : "Ray-Ban";
  }
  const parts = ["Ray-Ban"];
  if (meta) parts.push("Meta");
  if (frame) parts.push(frame.charAt(0) + frame.slice(1).toLowerCase());
  if (gen) parts.push(gen);
  for (const extra of extras) parts.push(extra);
  if (mm) parts.push(`${mm[1]}mm`);
  return parts.join(" ");
}

function matchOtros(text: string): CanonicalProduct | null {
  if (/\bDJI\b/.test(text) || /\bOSMO\b/.test(text)) {
    if (/\bOSMO\b/.test(text) && /\bPOCKET\b/.test(text)) {
      const gen = text.match(/\bPOCKET\s*(\d)\b/)?.[1];
      return done(`DJI Osmo Pocket${gen ? ` ${gen}` : ""}`, "Otros");
    }
    if (/\bMIC\b/.test(text)) {
      const gen = text.match(/\bMIC\s*(\d)\b/)?.[1];
      const mini = /\bMINI\b/.test(text) ? " Mini" : "";
      return done(`DJI Mic${gen ? ` ${gen}` : ""}${mini}`, "Otros");
    }
    const mem = extractMemory(text);
    return done(`${titleCase(mem.text)}${memoryLabel(mem)}`, "Otros", mem);
  }
  if (/\bINSTA\s*360\b|\bINSTA360\b/.test(text)) {
    return done(titleCase(text.replace(/\bINSTA\s*360\b/g, "INSTA360")), "Otros");
  }
  if (/\bRAY-?\s*BAN\b/.test(text)) return done(rayBanName(text), "Otros");
  if (/\bKINDLE\b/.test(text)) {
    const { gen, rest } = takeGeneration(text);
    let name = titleCase(rest);
    if (!/^Kindle\b/i.test(name)) name = `Kindle ${name}`.trim();
    if (gen) name = `${name} ${gen}`;
    return done(name.replace(/\s+/g, " ").trim(), "Otros");
  }
  if (/\bAIRTAGS?\b/.test(text)) {
    const pack = text.match(/\b(\d)\s*(?:PACK|UNIDADES)\b/);
    return done(pack ? `AirTag ${pack[1]} pack` : "AirTag", "Otros");
  }
  if (/\bPENCIL\b/.test(text)) {
    if (/\bPRO\b/.test(text)) return done("Apple Pencil Pro", "Otros");
    if (/\bUSB-?\s*C\b/.test(text)) return done("Apple Pencil USB-C", "Otros");
    const { gen } = takeGeneration(text);
    if (gen) return done(`Apple Pencil ${gen}`, "Otros");
    if (/\b2\b/.test(text)) return done("Apple Pencil 2", "Otros");
    return done("Apple Pencil", "Otros");
  }
  if (/\bLEDGER\b/.test(text)) {
    return done(/\bFLEX\b/.test(text) ? "Ledger Flex" : titleCase(text), "Otros");
  }
  if (/\b(?:CARGADOR|CABLE|ADAPTADOR)\b/.test(text)) {
    return done(titleCase(text), "Otros");
  }
  return null;
}

function matchMotorola(text: string): CanonicalProduct | null {
  if (!/\b(?:MOTOROLA|MOTO)\b/.test(text)) return null;
  const mem = extractMemory(text);
  const work = mem.text.replace(/\bMOTOROLA\b/g, " ").replace(/\s+/g, " ").trim();
  let name = titleCase(work);
  if (!/^Motorola\b/i.test(name)) name = `Motorola ${name}`.trim();
  return done(`${name}${memoryLabel(mem)}`, "Motorola", mem);
}

function matchXiaomi(text: string): CanonicalProduct | null {
  if (!/\b(?:XIAOMI|REDMI|POCO)\b/.test(text)) return null;
  const mem = extractMemory(text);
  const work = mem.text.replace(/\bXIAOMI\b/g, " ").replace(/\s+/g, " ").trim();
  let name = titleCase(work);
  if (!/^Xiaomi\b/i.test(name)) name = `Xiaomi ${name}`.trim();
  return done(`${name}${memoryLabel(mem)}`, "Xiaomi", mem);
}

function matchPerfume(text: string, section: string): CanonicalProduct | null {
  const inSection = /\bPERFUME/.test(fold(section));
  if (!/\b(?:SAUVAGE|INVICTUS|PERFUME|FRAGANCIA)\b/.test(text) && !inSection) return null;
  if (/\b(?:IPHONE|AIRPODS|SAMSUNG|PS5|XIAOMI|MOTOROLA)\b/.test(text)) return null;
  const name = titleCase(text);
  if (!name) return null;
  return done(name, "Perfumes");
}

function categoryFromSection(section: string): string {
  const folded = fold(section);
  if (/\bIPHONE\b/.test(folded)) return "iPhone";
  if (/\bAIRPODS\b/.test(folded)) return "AirPods";
  if (/\b(?:MACBOOK|MAC\s*MINI|MAC)\b/.test(folded)) return "MacBook";
  if (/\bIPAD\b/.test(folded)) return "iPad";
  if (/\bWATCH\b/.test(folded)) return "Apple Watch";
  if (/\bSAMSUNG\b/.test(folded)) return "Samsung";
  if (/\bMOTOROLA\b/.test(folded) && !/\bXIAOMI\b/.test(folded)) return "Motorola";
  if (/\bXIAOMI\b/.test(folded) && !/\bMOTOROLA\b/.test(folded)) return "Xiaomi";
  if (/\b(?:CONSOLA|GAMING|PLAYSTATION|NINTENDO|XBOX)\b/.test(folded)) return "Consolas & VR";
  if (/\b(?:JBL|AUDIO)\b/.test(folded)) return "Audio/JBL";
  if (/\bPERFUME\b/.test(folded)) return "Perfumes";
  return "Otros";
}

function matchFallback(text: string, section: string): CanonicalProduct | null {
  const mem = extractMemory(text);
  let name = titleCase(mem.text);
  if (!name) return null;
  const foldedName = fold(name);
  const branded =
    /\b(?:APPLE|IPHONE|AIRPODS|IPAD|MACBOOK|SAMSUNG|GALAXY|MOTOROLA|MOTO|XIAOMI|REDMI|POCO|JBL|DJI|PLAYSTATION|PS5|NINTENDO|XBOX)\b/.test(
      foldedName,
    );
  const foldedSection = fold(section);
  if (!branded) {
    if (/\bXIAOMI\b/.test(foldedSection) && !/\b(?:MOTOROLA|SAMSUNG|APPLE|IPHONE)\b/.test(foldedSection)) {
      name = `Xiaomi ${name}`;
    } else if (
      /\bMOTOROLA\b/.test(foldedSection) &&
      !/\b(?:XIAOMI|SAMSUNG|APPLE|IPHONE)\b/.test(foldedSection)
    ) {
      name = `Motorola ${name}`;
    } else if (/\bSAMSUNG\b/.test(foldedSection) && !/\b(?:APPLE|IPHONE)\b/.test(foldedSection)) {
      name = `Samsung ${name}`;
    }
  }
  return done(`${name}${memoryLabel(mem)}`, categoryFromSection(section), mem);
}

/** Canonical name + category. Product family wins over the section header. */
export function canonicalizeProduct(raw: string, section = ""): CanonicalProduct | null {
  const folded = fold(raw);
  if (!folded) return null;
  const colored = extractColors(folded);
  const prepared = prepare(colored.text);
  if (!prepared.text) return null;
  const built =
    matchAirpods(prepared.text, prepared.flags) ??
    matchIphone(prepared.text, section, prepared.flags) ??
    matchMac(prepared.text, prepared.flags) ??
    matchIpad(prepared.text) ??
    matchWatch(prepared.text, section, prepared.flags) ??
    matchSamsung(prepared.text, section) ??
    matchConsole(prepared.text, prepared.flags) ??
    matchJbl(prepared.text) ??
    matchOtros(prepared.text) ??
    matchMotorola(prepared.text) ??
    matchXiaomi(prepared.text) ??
    matchPerfume(prepared.text, section) ??
    matchFallback(prepared.text, section);
  if (!built) return null;
  return { ...built, color: colored.color };
}
