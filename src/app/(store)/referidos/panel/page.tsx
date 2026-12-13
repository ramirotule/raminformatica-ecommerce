import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { loadPanel } from "@/lib/giveaway/load";
import { hasSupabasePublicEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { PanelClient } from "./PanelClient";

export const metadata: Metadata = {
  title: "Mi panel de referidos",
  description: "Tu link, tus chances y tus referidos del sorteo Motorola Razr 60.",
};

export default async function PanelPage() {
  if (!hasSupabasePublicEnv()) {
    return <ConfigNotice />;
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    redirect("/cuenta?next=/referidos/panel");
  }

  const loaded = await loadPanel(data.user);
  if (!loaded.ok) {
    return <ConfigNotice message={loaded.message} />;
  }

  return <PanelClient panel={loaded.panel} />;
}

function ConfigNotice({
  message = "Para entrar al panel hace falta configurar Supabase en el servidor.",
}: {
  message?: string;
}) {
  return (
    <div className="mx-auto max-w-[640px] py-16 text-center">
      <h1 className="mb-2 text-[22px] font-bold">Tu panel del sorteo</h1>
      <p className="mb-4 text-[14px] text-body-text">{message}</p>
      <Link href="/referidos" className="text-[14px] font-semibold text-primary">
        Volver a la campaña
      </Link>
    </div>
  );
}
