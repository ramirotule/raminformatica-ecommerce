import { createServiceClient } from "@/lib/supabase/admin";
import { hasSupabasePublicEnv } from "@/lib/supabase/env";
import { normalizeHandle, normalizeReferralCode } from "./rules";

const STORED_HANDLE = /^[a-z0-9._]{2,30}$/;

export function codeFromText(text: string | undefined) {
  if (!text) return null;
  const match = text.toLowerCase().match(/\b[a-z0-9]{8}\b/);
  return match ? normalizeReferralCode(match[0]) : null;
}

export async function validateInstagramFollow(input: {
  code: string | null;
  igsid: string;
  username: string | null | undefined;
  follows: boolean;
}) {
  const code = normalizeReferralCode(input.code);
  if (!code) return { ok: false as const, reason: "no_code" as const };
  if (!hasSupabasePublicEnv()) return { ok: false as const, reason: "no_supabase" as const, code };
  const admin = createServiceClient();
  if (!admin) return { ok: false as const, reason: "no_service_role" as const, code };
  if (!input.follows) return { ok: false as const, reason: "not_following" as const, code };

  const handle = input.username ? normalizeHandle(input.username) : "";
  const update: {
    instagram_status: "validated";
    instagram_igsid: string;
    instagram_handle?: string;
  } = {
    instagram_status: "validated",
    instagram_igsid: input.igsid,
  };
  if (STORED_HANDLE.test(handle)) update.instagram_handle = handle;

  const { data, error } = await admin
    .from("ram_giveaway_participants")
    .update(update)
    .eq("referral_code", code)
    .select("user_id")
    .maybeSingle();

  if (error?.code === "23505") return { ok: false as const, reason: "handle_taken" as const, code };
  if (error) return { ok: false as const, reason: "db" as const, code };
  if (!data) return { ok: false as const, reason: "unknown_code" as const, code };
  return { ok: true as const, code };
}
