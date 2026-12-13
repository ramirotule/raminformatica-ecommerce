// Campaña vigente de crecimiento (WhatsApp) y sorteo.
//
// Persistencia: no hay tablas de participantes ni de referidos en Supabase
// (`scripts/ram-schema.sql` cubre catálogo, pedidos y listas mayoristas).
// El registro de esta pantalla sigue siendo de interfaz: no escribe en la
// base ni llama a un endpoint. El webhook de Instagram
// (`src/app/api/meta/instagram/webhook/route.ts`) es un spike que solo
// loguea y no guarda filas. Por eso TikTok entra como dato opcional de la
// UI y no como columna nueva: no hay esquema que migrar sin inventar un
// backend que hoy no está desplegado.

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

/** Chances de una participación: 1 por red seguida + 1 por referido que sigue. */
export function participationChances(input: {
  followsInstagram: boolean;
  followsTikTok: boolean;
  approvedReferrals: number;
}) {
  const networks =
    (input.followsInstagram ? 1 : 0) + (input.followsTikTok ? 1 : 0);
  const referrals = Math.max(0, input.approvedReferrals);
  return networks + referrals;
}

const HANDLE_RE = /^[a-zA-Z0-9._]{2,30}$/;

export function normalizeHandle(raw: string) {
  return raw.trim().replace(/^@+/, "").replace(/\s+/g, "");
}

export function isHandle(raw: string) {
  return HANDLE_RE.test(normalizeHandle(raw));
}

export function formatHandle(raw: string) {
  const handle = normalizeHandle(raw);
  return handle ? `@${handle}` : "";
}

export const igDmLink = (ref: string) =>
  `https://ig.me/m/${IG_USERNAME}?ref=${encodeURIComponent(ref)}`;

export type RankingRow = {
  position: number;
  alias: string;
  chances: number;
  isMe?: boolean;
};

/**
 * Tablero público. María G., Juan P. y Pedro L. eran filas ficticias del
 * prototipo, no registros de la base. Se dejan vacías a propósito: cuando
 * exista persistencia, este arreglo se reemplaza por participantes reales.
 */
export const ranking: RankingRow[] = [];

export const me = {
  name: "Ramiro",
  alias: "Ramiro T.",
  code: "juan123",
  instagram: "@ramirotule",
  tiktok: "@ramirotule",
  followsInstagram: true,
  followsTikTok: true,
  stats: {
    visits: 148,
    started: 31,
    pending: 4,
    approved: 22,
    rejected: 5,
  },
};

export type ReferralStatus = "pendiente" | "aprobado" | "rechazado" | "duplicado";

export const myReferrals: Array<{
  handle: string;
  network: "Instagram" | "TikTok";
  date: string;
  status: ReferralStatus;
  reason?: string;
}> = [
  { handle: "@mar***na", network: "Instagram", date: "Hoy 14:32", status: "aprobado" },
  { handle: "@fe***_09", network: "TikTok", date: "Hoy 11:05", status: "pendiente", reason: "Todavía no nos sigue" },
  { handle: "@lu***to", network: "Instagram", date: "Ayer 22:41", status: "aprobado" },
  { handle: "@ca***ez", network: "TikTok", date: "Ayer 19:10", status: "duplicado", reason: "Ya lo había referido otra persona" },
  { handle: "@jo***s", network: "Instagram", date: "Ayer 09:58", status: "rechazado", reason: "Ya nos seguía antes de abrir el link" },
  { handle: "@va***ia", network: "Instagram", date: "12/11", status: "aprobado" },
];

export const shareText = (url: string) =>
  `RAM Informática sortea un Motorola Razr 60 (12 GB RAM / 512 GB). Seguí a @${IG_USERNAME} en Instagram y TikTok: las dos redes dan doble chance, y cada amigo que referís y nos sigue suma +1 sin límite. Sorteo el 31/12/2026 a las 22:00 por YouTube. Sin obligación de compra. ${url}`;
