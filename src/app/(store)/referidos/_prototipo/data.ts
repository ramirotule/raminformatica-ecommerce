// Campaña vigente. Los participantes viven en Supabase
// (scripts/migrations/20261213140500_giveaway_referrals.sql).

export const IG_USERNAME = "ram.informatica";
export const IG_PROFILE_URL = "https://www.instagram.com/ram.informatica";
export const TIKTOK_USERNAME = "ram.informatica";
export const TIKTOK_PROFILE_URL = "https://www.tiktok.com/@ram.informatica";

/**
 * Vivo del sorteo. No hay canal de YouTube en el repo ni en las redes
 * oficiales. Si Ramiro define la URL, se publica con
 * NEXT_PUBLIC_GIVEAWAY_YOUTUBE_URL y el enlace aparece en la página.
 */
export const YOUTUBE_LIVE_URL =
  process.env.NEXT_PUBLIC_GIVEAWAY_YOUTUBE_URL?.trim() || "";

/** Instante del sorteo: jueves 31/12/2026, 22:00, hora Argentina (UTC-3). */
export const DRAW_AT = "2026-12-31T22:00:00-03:00";
export const DRAW_TIME_ZONE = "America/Argentina/Salta";

export const campaign = {
  name: "Sorteo Motorola Razr 60",
  prize: "Motorola Razr 60",
  prizeSpec: "12 GB RAM / 512 GB",
  drawAt: DRAW_AT,
  drawLabel: "Jueves 31/12/2026 a las 22:00 hs",
  drawChannel: "YouTube en vivo",
  noPurchase: "Sin obligación de compra",
} as const;

export function isDrawOver(nowMs = Date.now(), targetMs = Date.parse(DRAW_AT)) {
  return nowMs >= targetMs;
}

export function countdownParts(nowMs: number, targetMs = Date.parse(DRAW_AT)) {
  const remainingMs = Math.max(0, targetMs - nowMs);
  const totalSeconds = Math.floor(remainingMs / 1000);
  return {
    done: remainingMs <= 0,
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  };
}

export const igDmLink = (ref: string) =>
  `https://ig.me/m/${IG_USERNAME}?ref=${encodeURIComponent(ref)}`;

export const shareText = (url: string) =>
  `RAM Informática sortea un Motorola Razr 60 (12 GB RAM / 512 GB). Seguí a @${IG_USERNAME} en Instagram y TikTok: las dos redes dan doble chance, y cada amigo que referís y nos sigue suma +1 sin límite. Sorteo el 31/12/2026 a las 22:00 por YouTube. Sin obligación de compra. ${url}`;
