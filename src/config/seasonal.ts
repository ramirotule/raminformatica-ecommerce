/**
 * Tema navideño de la vidriera pública.
 *
 * Dejá `null` para encenderlo solo del 1 de diciembre al 6 de enero
 * (hora de Argentina). Poné `true` o `false` para forzarlo.
 *
 * `NEXT_PUBLIC_CHRISTMAS_THEME` pisa este valor si está definido:
 * `1` / `true` / `on` enciende, `0` / `false` / `off` apaga.
 *
 * Las rutas `/admin` no se decoran, aunque el tema esté activo.
 */
export const CHRISTMAS_THEME_ENABLED: boolean | null = null;

/** Cookie de la cinta superior. Dura hasta el 7 de enero (hora Argentina). */
export const CHRISTMAS_RIBBON_COOKIE = "ram_xmas_ribbon";

const TIME_ZONE = "America/Argentina/Buenos_Aires";
const ENV_ON = new Set(["1", "true", "on", "yes"]);
const ENV_OFF = new Set(["0", "false", "off", "no"]);

type YMD = { year: number; month: number; day: number };

export function argentinaDateParts(now: Date): YMD {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(now);

  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);

  return { year: pick("year"), month: pick("month"), day: pick("day") };
}

/** 1 de diciembre inclusive hasta el 6 de enero inclusive. */
export function isWithinChristmasWindow(now: Date): boolean {
  const { month, day } = argentinaDateParts(now);
  if (month === 12) return true;
  return month === 1 && day <= 6;
}

export function christmasThemeEnvOverride(
  raw = process.env.NEXT_PUBLIC_CHRISTMAS_THEME,
): boolean | null {
  const value = raw?.trim().toLowerCase();
  if (!value) return null;
  if (ENV_ON.has(value)) return true;
  if (ENV_OFF.has(value)) return false;
  return null;
}

export function isChristmasThemeEnabled(now: Date = new Date()): boolean {
  const fromEnv = christmasThemeEnvOverride();
  if (fromEnv !== null) return fromEnv;
  if (CHRISTMAS_THEME_ENABLED !== null) return CHRISTMAS_THEME_ENABLED;
  return isWithinChristmasWindow(now);
}

/** 7 de enero 00:00 ART = 03:00 UTC. Si ya pasó, el 7 de enero siguiente. */
export function christmasRibbonExpiryUtc(now: Date = new Date()): Date {
  const { year, month } = argentinaDateParts(now);
  const expiryYear = month === 12 ? year + 1 : year;
  let expiry = new Date(Date.UTC(expiryYear, 0, 7, 3, 0, 0));
  if (expiry.getTime() <= now.getTime()) {
    expiry = new Date(Date.UTC(year + 1, 0, 7, 3, 0, 0));
  }
  return expiry;
}
