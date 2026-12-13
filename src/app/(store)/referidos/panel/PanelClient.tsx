"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { saveGiveawayProfile } from "../actions";
import type { PanelData } from "@/lib/giveaway/rules";
import {
  IG_PROFILE_URL,
  TIKTOK_PROFILE_URL,
  campaign,
  igDmLink,
  shareText,
} from "../_prototipo/data";
import {
  Card,
  Eyebrow,
  InstagramIcon,
  PrimaryButton,
  SecondaryButton,
  Stat,
  StatusPill,
  TikTokIcon,
} from "../_prototipo/ui";

const inputClass =
  "w-full min-h-12 rounded-xl border border-border bg-surface px-3.5 text-[16px] text-foreground outline-none placeholder:text-muted-soft focus:border-primary";

const when = new Intl.DateTimeFormat("es-AR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Argentina/Salta",
});

export function PanelClient({ panel }: { panel: PanelData }) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(panel.displayName);
  const [instagram, setInstagram] = useState(panel.instagramHandle);
  const [tiktok, setTiktok] = useState(panel.tiktokHandle);
  const [whatsapp, setWhatsapp] = useState(panel.whatsapp);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const link = panel.shareUrl;

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* el usuario puede copiar a mano */
    }
  }

  async function nativeShare() {
    if (navigator.share) {
      try {
        await navigator.share({ title: "RAM Informática", text: shareText(link), url: link });
      } catch {
        /* cancelado */
      }
    } else {
      copy();
    }
  }

  async function onSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(false);
    const result = await saveGiveawayProfile({ displayName, instagram, tiktok, whatsapp });
    setSaving(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setSaved(true);
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-[960px] pb-12">
      <header className="mt-5 mb-4">
        <Eyebrow>Mi panel</Eyebrow>
        <h1 className="text-[26px] leading-tight font-bold tracking-tight md:text-[30px]">
          Hola, {panel.displayName.split(" ")[0]}
        </h1>
        <p className="text-[13.5px] text-muted">
          En el tablero aparecés como <strong className="text-foreground">{panel.publicName}</strong>
          {" · "}
          Sorteo {campaign.drawLabel}
        </p>
      </header>

      <Card className="border-primary bg-primary-softer">
        <p className="mb-2 text-[13px] font-semibold text-muted">Tu link personal</p>
        <div className="flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2.5">
          <span className="min-w-0 flex-1 truncate font-mono text-[14px] font-semibold">
            {link.replace(/^https?:\/\//, "")}
          </span>
          <button
            type="button"
            onClick={copy}
            className="shrink-0 rounded-lg bg-primary px-3 py-1.5 text-[13px] font-bold !text-white hover:bg-primary-dark"
          >
            {copied ? "¡Copiado!" : "Copiar"}
          </button>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          <ShareBtn
            href={`https://wa.me/?text=${encodeURIComponent(shareText(link))}`}
            label="WhatsApp"
            className="bg-[#25D366] !text-white hover:bg-[#1fb457]"
          />
          <ShareBtn onClick={copy} label="Copiar link" />
          <ShareBtn onClick={nativeShare} label="Más opciones" />
        </div>
      </Card>

      <section className="mt-5">
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3">
          <Stat label="Chances" value={panel.chances} hint="Redes validadas + referidos" highlight />
          <Stat label="Referidos validados" value={panel.validatedReferrals} hint="Sin tope" />
          <Stat label="En la lista" value={panel.referrals.length} hint="Invitaciones acreditadas" />
        </div>
        <p className="mt-3 rounded-xl bg-accent-soft px-3 py-2 text-[13px] text-body-text">
          Instagram validado suma 1, TikTok validado suma 1 y cada referido que valida suma 1.
          Hoy tenés <strong className="text-foreground">{panel.chances} chances</strong> para el {campaign.prize}.
        </p>
      </section>

      <div className="mt-5 grid gap-4 md:grid-cols-[1.2fr_1fr]">
        <Card>
          <h2 className="mb-3 text-[16px] font-bold">Tus datos</h2>
          <form onSubmit={onSave} className="flex flex-col gap-3">
            <label className="flex flex-col gap-1 text-[13px] font-semibold">
              Nombre
              <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} className={inputClass} />
              <span className="text-[11.5px] font-normal text-muted">En público se ve como {panel.publicName}.</span>
            </label>
            <label className="flex flex-col gap-1 text-[13px] font-semibold">
              <span className="flex items-center justify-between gap-2">
                Instagram
                <StatusPill status={panel.instagramStatus} />
              </span>
              <input value={instagram} onChange={(e) => setInstagram(e.target.value)} className={inputClass} placeholder="@tuusuario" spellCheck={false} />
            </label>
            <label className="flex flex-col gap-1 text-[13px] font-semibold">
              <span className="flex items-center justify-between gap-2">
                TikTok
                <StatusPill status={panel.tiktokStatus} />
              </span>
              <input value={tiktok} onChange={(e) => setTiktok(e.target.value)} className={inputClass} placeholder="@tuusuario" spellCheck={false} />
              <span className="text-[11.5px] font-normal text-muted">Opcional. Suma chance cuando lo confirmamos.</span>
            </label>
            <label className="flex flex-col gap-1 text-[13px] font-semibold">
              WhatsApp
              <input value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} className={inputClass} placeholder="2954 123456" inputMode="tel" />
              <span className="text-[11.5px] font-normal text-muted">Solo para avisarte si ganás. No se publica.</span>
            </label>
            {error && (
              <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-[13px] font-semibold text-sale">
                {error}
              </p>
            )}
            {saved && <p className="text-[13px] font-semibold text-success-dark">Guardamos tus datos.</p>}
            <PrimaryButton type="submit" disabled={saving}>
              {saving ? "Guardando…" : "Guardar"}
            </PrimaryButton>
          </form>
        </Card>

        <div className="flex flex-col gap-4">
          <Card>
            <h2 className="mb-2 text-[16px] font-bold">Validar que nos seguís</h2>
            <p className="mb-3 text-[13px] text-body-text">
              Instagram se confirma con un mensaje: se abre el chat con tu código y no te pedimos la contraseña.
              TikTok no tiene ese mensaje; queda pendiente hasta que lo revisemos.
            </p>
            <div className="flex flex-col gap-2">
              <SecondaryButton href={IG_PROFILE_URL} external>
                <InstagramIcon /> Seguir en Instagram
              </SecondaryButton>
              <SecondaryButton href={TIKTOK_PROFILE_URL} external>
                <TikTokIcon /> Seguir en TikTok
              </SecondaryButton>
              <PrimaryButton href={igDmLink(panel.referralCode)} external>
                <InstagramIcon /> Enviar mensaje y validar
              </PrimaryButton>
            </div>
            <p className="mt-2 text-center text-[12px] text-muted">
              Código: <code className="font-mono font-bold text-foreground">{panel.referralCode}</code>
            </p>
          </Card>
          <Card>
            <h2 className="mb-1 text-[16px] font-bold">Sorteo</h2>
            <p className="text-[13px] text-body-text">
              Todas tus chances entran al sorteo del{" "}
              <strong className="text-foreground">{campaign.prize}</strong> ({campaign.prizeSpec}).
              Es el {campaign.drawLabel.toLowerCase()}, por YouTube en vivo. No hace falta comprar.
            </p>
            <Link href="/referidos#premios" className="mt-2 inline-block text-[13px] font-semibold text-primary">
              Ver el premio →
            </Link>
          </Card>
        </div>
      </div>

      <Card className="mt-4">
        <h2 className="mb-3 text-[16px] font-bold">Personas que referiste</h2>
        {panel.referrals.length === 0 ? (
          <p className="text-[13.5px] text-body-text">
            Todavía nadie se anotó con tu link. Cuando lo hagan, vas a ver su nombre público y si ya validaron.
          </p>
        ) : (
          <ul className="divide-y divide-border-soft">
            {panel.referrals.map((referral) => (
              <li key={referral.alias + referral.createdAt} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold">{referral.alias}</p>
                  <p className="text-[12px] text-muted">
                    {when.format(new Date(referral.createdAt))}
                    {referral.status === "pending" ? " · Falta que valide una red" : ""}
                  </p>
                </div>
                <StatusPill status={referral.status} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function ShareBtn({
  label,
  href,
  onClick,
  className = "border border-border bg-surface text-foreground hover:bg-accent-soft",
}: {
  label: string;
  href?: string;
  onClick?: () => void;
  className?: string;
}) {
  const cls = `inline-flex min-h-11 items-center justify-center rounded-xl px-3 text-[13.5px] font-bold hover:no-underline ${className}`;
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
      {label}
    </a>
  ) : (
    <button type="button" onClick={onClick} className={cls}>
      {label}
    </button>
  );
}
