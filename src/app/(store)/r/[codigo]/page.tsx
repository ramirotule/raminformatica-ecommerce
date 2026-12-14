import type { Metadata } from "next";
import Link from "next/link";
import { lookupInviter } from "@/lib/giveaway/load";
import { normalizeReferralCode } from "@/lib/giveaway/rules";
import {
  IG_PROFILE_URL,
  IG_USERNAME,
  TIKTOK_PROFILE_URL,
  TIKTOK_USERNAME,
  campaign,
  isDrawOver,
} from "../../referidos/_prototipo/data";
import {
  Card,
  InstagramIcon,
  PrimaryButton,
  SecondaryButton,
  TikTokIcon,
} from "../../referidos/_prototipo/ui";

export const metadata: Metadata = {
  title: "Te invitaron",
  description:
    "Seguí a RAM Informática en Instagram y TikTok y sumale una chance a quien te invitó para el sorteo del Motorola Razr 60.",
};

export default async function InvitadoPage({
  params,
}: {
  params: Promise<{ codigo: string }>;
}) {
  const { codigo } = await params;
  const code = normalizeReferralCode(codigo);
  const lookedUp = code ? await lookupInviter(code) : { state: "unknown" as const };
  const inviter = lookedUp.state === "found" ? lookedUp.alias : null;
  const finished = isDrawOver();
  const panelHref = "/cuenta?next=/referidos/panel";

  if (!code || lookedUp.state === "unknown") {
    return (
      <div className="mx-auto max-w-[480px] pb-12">
        <Card className="mt-6 text-center">
          <h1 className="mb-1 text-[19px] font-bold">Este link no es válido</h1>
          <p className="mb-4 text-[14px] text-body-text">
            Puede que esté mal copiado o que la persona ya no participe.
          </p>
          <PrimaryButton href="/referidos">Ver la campaña</PrimaryButton>
        </Card>
      </div>
    );
  }

  if (finished) {
    return (
      <div className="mx-auto max-w-[480px] pb-12">
        <Card className="mt-6 text-center">
          <h1 className="mb-1 text-[19px] font-bold">La campaña ya terminó</h1>
          <p className="mb-4 text-[14px] text-body-text">
            El sorteo del {campaign.prize} fue el {campaign.drawLabel.toLowerCase()}.
          </p>
          <div className="flex flex-col gap-2">
            <PrimaryButton href={IG_PROFILE_URL} external>
              <InstagramIcon /> Seguir en Instagram
            </PrimaryButton>
            <SecondaryButton href={TIKTOK_PROFILE_URL} external>
              <TikTokIcon /> Seguir en TikTok
            </SecondaryButton>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[480px] pb-12">
      <section className="relative mt-4 overflow-hidden rounded-3xl bg-[oklch(18%_0.03_258)] px-5 py-7 text-white">
        <div className="relative">
          <p className="mb-2 text-[13px] font-semibold text-white/70">
            {inviter ? `${inviter} te invitó` : "Te invitaron"}
          </p>
          <h1 className="mb-2 text-[28px] leading-[1.05] font-extrabold tracking-tight">
            {inviter ? `Sumate y ayudá a ${inviter} a sumar una chance` : "Sumate al sorteo"}
          </h1>
          <p className="text-[14.5px] leading-snug text-white/80">
            Estamos sorteando un {campaign.prize} ({campaign.prizeSpec}). Si te anotás y
            validás que nos seguís, {inviter ? `${inviter} suma` : "quien te invitó suma"} +1 chance.
            Instagram y TikTok juntos te dan doble chance a vos.
          </p>
        </div>
      </section>

      <div className="mt-4 flex flex-col gap-3">
        <Card>
          <h2 className="mb-2 text-[16px] font-bold">1. Seguí a @{IG_USERNAME}</h2>
          <p className="mb-3 text-[13.5px] text-body-text">
            Instagram y TikTok. Después entrás con tu cuenta para acreditar la invitación.
          </p>
          <div className="flex flex-col gap-2">
            <PrimaryButton href={IG_PROFILE_URL} external>
              <InstagramIcon /> Seguir en Instagram
            </PrimaryButton>
            <SecondaryButton href={TIKTOK_PROFILE_URL} external>
              <TikTokIcon /> Seguir en TikTok
            </SecondaryButton>
          </div>
          <p className="mt-2 text-center text-[12px] text-muted">@{TIKTOK_USERNAME} en las dos redes.</p>
        </Card>
        <Card>
          <h2 className="mb-2 text-[16px] font-bold">2. Entrá con tu cuenta</h2>
          <p className="mb-3 text-[13.5px] text-body-text">
            Usá la misma cuenta de RAM Informática. Guardamos este link para acreditar la invitación cuando inicies sesión.
          </p>
          <PrimaryButton href={panelHref}>Quiero participar</PrimaryButton>
        </Card>
        <p className="px-1 text-center text-[11.5px] leading-snug text-muted">
          Nunca te pedimos tu contraseña de Instagram ni de TikTok.{" "}
          <Link href="/referidos#bases" className="font-semibold text-primary">Bases</Link>
        </p>
      </div>
    </div>
  );
}
