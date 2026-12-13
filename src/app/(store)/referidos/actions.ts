"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { hasSupabasePublicEnv } from "@/lib/supabase/env";
import { parseDisplayName, parseHandle, parseWhatsapp } from "@/lib/giveaway/rules";

export type SaveGiveawayResult =
  | { ok: true }
  | { ok: false; error: string };

export async function saveGiveawayProfile(input: {
  displayName: string;
  instagram: string;
  tiktok: string;
  whatsapp: string;
}): Promise<SaveGiveawayResult> {
  if (!hasSupabasePublicEnv()) {
    return { ok: false, error: "Supabase no está configurado en el servidor." };
  }

  const displayName = parseDisplayName(input.displayName);
  if (!displayName) return { ok: false, error: "Ingresá tu nombre (entre 2 y 80 caracteres)." };

  const instagram = parseHandle(input.instagram);
  if (!instagram.ok) return { ok: false, error: "Revisá el usuario de Instagram." };

  const tiktok = parseHandle(input.tiktok);
  if (!tiktok.ok) return { ok: false, error: "Revisá el usuario de TikTok. Si no tenés, dejalo vacío." };

  const whatsapp = parseWhatsapp(input.whatsapp);
  if (!whatsapp.ok) return { ok: false, error: "Ingresá un WhatsApp válido, o dejalo vacío." };

  const supabase = await createClient();
  const { data, error: authError } = await supabase.auth.getUser();
  if (authError || !data.user) {
    return { ok: false, error: "Tenés que iniciar sesión." };
  }

  const { error } = await supabase
    .from("ram_giveaway_participants")
    .update({
      display_name: displayName,
      instagram_handle: instagram.handle,
      tiktok_handle: tiktok.handle,
      whatsapp: whatsapp.whatsapp,
    })
    .eq("user_id", data.user.id);

  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: "Ese usuario de Instagram o TikTok ya está anotado en el sorteo." };
    }
    return { ok: false, error: "No pudimos guardar los datos. Probá de nuevo." };
  }

  revalidatePath("/referidos");
  revalidatePath("/referidos/panel");
  revalidatePath("/referidos/ranking");
  return { ok: true };
}
