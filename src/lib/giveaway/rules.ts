export const GIVEAWAY_REF_COOKIE = "ram_giveaway_ref";

export type NetworkStatus = "pending" | "validated" | "rejected";

export type LeaderRow = { alias: string; chances: number };

export type PanelReferral = {
  alias: string;
  status: NetworkStatus;
  createdAt: string;
};

export type PanelData = {
  displayName: string;
  publicName: string;
  referralCode: string;
  shareUrl: string;
  instagramHandle: string;
  tiktokHandle: string;
  whatsapp: string;
  instagramStatus: NetworkStatus;
  tiktokStatus: NetworkStatus;
  chances: number;
  validatedReferrals: number;
  referrals: PanelReferral[];
};

const HANDLE_RE = /^[a-z0-9._]{2,30}$/;
const CODE_RE = /^[a-z0-9]{8}$/;
const WHATSAPP_RE = /^[0-9]{8,15}$/;

export function chanceCount(
  instagramStatus: string,
  tiktokStatus: string,
  validatedReferrals: number,
) {
  const networks =
    (instagramStatus === "validated" ? 1 : 0) +
    (tiktokStatus === "validated" ? 1 : 0);
  return networks + Math.max(0, validatedReferrals);
}

/** Misma regla que `ram_giveaway_alias` en la migración. */
export function publicAlias(fullName: string) {
  const cleaned = fullName.trim().replace(/\s+/g, " ");
  if (!cleaned) return "Participante";
  const [first, second] = cleaned.split(" ");
  if (!second) return first;
  return `${first} ${second[0]}.`;
}

export function normalizeHandle(raw: string) {
  return raw.trim().replace(/^@+/, "").replace(/\s+/g, "").toLowerCase();
}

export function parseHandle(raw: string) {
  const handle = normalizeHandle(raw);
  if (!handle) return { ok: true as const, handle: null };
  if (!HANDLE_RE.test(handle)) return { ok: false as const, handle: null };
  return { ok: true as const, handle };
}

export function formatHandle(raw: string | null | undefined) {
  const handle = raw ? normalizeHandle(raw) : "";
  return handle ? `@${handle}` : "";
}

export function normalizeReferralCode(raw: string | null | undefined) {
  const code = raw?.trim().toLowerCase() ?? "";
  return CODE_RE.test(code) ? code : null;
}

export function parseWhatsapp(raw: string) {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return { ok: true as const, whatsapp: null };
  if (!WHATSAPP_RE.test(digits)) return { ok: false as const, whatsapp: null };
  return { ok: true as const, whatsapp: digits };
}

export function parseDisplayName(raw: string) {
  const name = raw.trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 80) return null;
  return name;
}

export function defaultDisplayName(user: {
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
}) {
  const fromMeta = user.user_metadata?.name;
  if (typeof fromMeta === "string") {
    const name = parseDisplayName(fromMeta);
    if (name) return name;
  }
  const local = user.email?.split("@")[0]?.replace(/[._]+/g, " ") ?? "";
  return parseDisplayName(local) ?? "Participante";
}
