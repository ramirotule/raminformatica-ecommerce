import type { Metadata } from "next";
import { loadPublicBoard } from "@/lib/giveaway/load";
import { SITE_NAME } from "@/lib/seo/site";
import { hasSupabasePublicEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { isDrawOver } from "./_prototipo/data";
import { ReferidosLanding } from "./ReferidosLanding";

const title = "Sorteo Motorola Razr 60";
const description =
  "Participá por un Motorola Razr 60 (12 GB RAM / 512 GB). Seguí a RAM Informática en Instagram y TikTok: las dos redes dan doble chance. Sorteo el 31/12/2026 a las 22:00 por YouTube. Sin obligación de compra.";

export const metadata: Metadata = {
  title,
  description,
  openGraph: {
    title,
    description,
    type: "website",
    locale: "es_AR",
    siteName: SITE_NAME,
    images: [{ url: "/nosotros/logo-ram-2026.jpg", alt: SITE_NAME }],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/nosotros/logo-ram-2026.jpg"],
  },
};

export default async function ReferidosPage({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string }>;
}) {
  const { estado } = await searchParams;
  const [board, signedIn] = await Promise.all([loadPublicBoard(), hasSession()]);
  return (
    <ReferidosLanding
      finished={estado === "finalizada" || isDrawOver()}
      signedIn={signedIn}
      board={board}
    />
  );
}

async function hasSession() {
  if (!hasSupabasePublicEnv()) return false;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    return Boolean(data.user);
  } catch {
    return false;
  }
}
