import { cookies } from "next/headers";
import type { User } from "@supabase/supabase-js";
import { absoluteUrl } from "@/lib/seo/site";
import { createClient } from "@/lib/supabase/server";
import { hasSupabasePublicEnv } from "@/lib/supabase/env";
import {
  GIVEAWAY_REF_COOKIE,
  chanceCount,
  defaultDisplayName,
  formatHandle,
  normalizeReferralCode,
  publicAlias,
  type LeaderRow,
  type NetworkStatus,
  type PanelData,
  type PanelReferral,
} from "./rules";

export type { LeaderRow, PanelData, PanelReferral };

const PARTICIPANT_COLUMNS =
  "display_name, referral_code, instagram_handle, tiktok_handle, instagram_status, tiktok_status, whatsapp";

type ParticipantRow = {
  display_name: string;
  referral_code: string;
  instagram_handle: string | null;
  tiktok_handle: string | null;
  instagram_status: NetworkStatus;
  tiktok_status: NetworkStatus;
  whatsapp: string | null;
};

export function isMissingGiveawaySchema(error: { code?: string; message?: string } | null) {
  if (!error) return false;
  return (
    error.code === "PGRST202" ||
    error.code === "42883" ||
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    /ram_giveaway_/i.test(error.message ?? "")
  );
}

export async function loadPublicBoard(): Promise<LeaderRow[]> {
  if (!hasSupabasePublicEnv()) return [];
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("ram_giveaway_public_board", {
      row_limit: 20,
    });
    if (error || !data) return [];
    return (data as LeaderRow[]).filter(
      (row) => typeof row.alias === "string" && typeof row.chances === "number",
    );
  } catch {
    return [];
  }
}

export async function lookupInviter(code: string): Promise<
  | { state: "unavailable" }
  | { state: "unknown" }
  | { state: "found"; alias: string }
> {
  const normalized = normalizeReferralCode(code);
  if (!normalized) return { state: "unknown" };
  if (!hasSupabasePublicEnv()) return { state: "unavailable" };
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("ram_giveaway_lookup_inviter", {
      code: normalized,
    });
    if (error) return { state: "unavailable" };
    if (typeof data !== "string" || !data) return { state: "unknown" };
    return { state: "found", alias: data };
  } catch {
    return { state: "unavailable" };
  }
}

export async function loadPanel(user: User): Promise<
  | { ok: true; panel: PanelData }
  | { ok: false; missingSchema: boolean; message: string }
> {
  const supabase = await createClient();
  const ensured = await supabase.rpc("ram_giveaway_ensure_me", {
    display_name: defaultDisplayName(user),
  });
  if (ensured.error) {
    return {
      ok: false,
      missingSchema: isMissingGiveawaySchema(ensured.error),
      message: isMissingGiveawaySchema(ensured.error)
        ? "Falta aplicar la migración del sorteo en Supabase."
        : "No pudimos abrir tu participación. Probá de nuevo en unos minutos.",
    };
  }

  const cookieStore = await cookies();
  const ref = normalizeReferralCode(cookieStore.get(GIVEAWAY_REF_COOKIE)?.value);
  if (ref) {
    await supabase.rpc("ram_giveaway_claim_referrer", { code: ref });
  }

  const [{ data: row, error: rowError }, { data: referrals, error: referralsError }] =
    await Promise.all([
      supabase
        .from("ram_giveaway_participants")
        .select(PARTICIPANT_COLUMNS)
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase.rpc("ram_giveaway_my_referrals"),
    ]);

  if (rowError || referralsError || !row) {
    const error = rowError ?? referralsError;
    return {
      ok: false,
      missingSchema: isMissingGiveawaySchema(error ?? null),
      message: "No pudimos leer tu panel.",
    };
  }

  const participant = row as ParticipantRow;
  const list = ((referrals ?? []) as Array<{
    alias: string;
    status: NetworkStatus;
    created_at: string;
  }>).map((item) => ({
    alias: item.alias,
    status: item.status,
    createdAt: item.created_at,
  }));
  const validatedReferrals = list.filter((item) => item.status === "validated").length;

  return {
    ok: true,
    panel: {
      displayName: participant.display_name,
      publicName: publicAlias(participant.display_name),
      referralCode: participant.referral_code,
      shareUrl: absoluteUrl(`/referidos?ref=${participant.referral_code}`),
      instagramHandle: formatHandle(participant.instagram_handle),
      tiktokHandle: formatHandle(participant.tiktok_handle),
      whatsapp: participant.whatsapp ?? "",
      instagramStatus: participant.instagram_status,
      tiktokStatus: participant.tiktok_status,
      chances: chanceCount(
        participant.instagram_status,
        participant.tiktok_status,
        validatedReferrals,
      ),
      validatedReferrals,
      referrals: list,
    },
  };
}
