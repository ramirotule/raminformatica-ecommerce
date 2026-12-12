"use client";

// PROTOTIPO — panel personal del participante (datos ficticios).
import Link from "next/link";
import { useState } from "react";
import { campaign, me, myReferrals, ranking, shareText } from "../_prototipo/data";
import { Card, Eyebrow, PrototypeBar, Stat, StatusPill } from "../_prototipo/ui";

const SITE = "https://raminformatica.com.ar";

export function PanelClient() {
  const link = `${SITE}/r/${me.code}`;
  const [copied, setCopied] = useState(false);
  const s = me.stats;
  const next = ranking[s.position - 2];
  const gap = next ? next.approved - s.approved + 1 : 0;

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

  return (
    <div className="mx-auto max-w-[960px] pb-12">
      <PrototypeBar current="/referidos/panel" />

      <header className="mt-5 mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <Eyebrow>Mi panel</Eyebrow>
          <h1 className="text-[26px] leading-tight font-bold tracking-tight md:text-[30px]">
            Hola, {me.name} 👋
          </h1>
          <p className="text-[13.5px] text-muted">
            Instagram vinculado: <strong className="text-foreground">{me.instagram}</strong> · Cierra el {campaign.endsAt}
          </p>
        </div>
      </header>

      {/* LINK */}
      <Card className="border-primary bg-primary-softer">
        <p className="mb-2 text-[13px] font-semibold text-muted">Tu link personal</p>
        <div className="flex items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2.5">
          <span className="min-w-0 flex-1 truncate font-mono text-[14px] font-semibold">
            {link.replace("https://", "")}
          </span>
          <button
            type="button"
            onClick={copy}
            className="shrink-0 rounded-lg bg-primary px-3 py-1.5 text-[13px] font-bold !text-white hover:bg-primary-dark"
          >
            {copied ? "¡Copiado!" : "Copiar"}
          </button>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <ShareBtn
            href={`https://wa.me/?text=${encodeURIComponent(shareText(link))}`}
            label="WhatsApp"
            className="bg-[#25D366] !text-white hover:bg-[#1fb457]"
          />
          <ShareBtn
            href={`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(shareText(link))}`}
            label="Telegram"
          />
          <ShareBtn onClick={copy} label="Para historias" />
          <ShareBtn onClick={nativeShare} label="Más opciones" />
        </div>
        <p className="mt-2 text-[11.5px] text-muted">
          Para historias de Instagram: copiá el link y usá el sticker &quot;Enlace&quot;.
        </p>
      </Card>

      {/* STATS */}
      <section className="mt-5">
        <div className="grid grid-cols-2 gap-2 md:grid-cols-5 md:gap-3">
          <Stat label="Puntos" value={s.approved} hint="Amigos aprobados" highlight />
          <Stat label="Posición" value={`#${s.position}`} hint={`de ${s.totalParticipants}`} />
          <Stat label="Pendientes" value={s.pending} hint="Falta que validen" />
          <Stat label="Iniciaron" value={s.started} hint="Abrieron validación" />
          <Stat label="Visitas al link" value={s.visits} hint="No suman puntos" />
        </div>
        {gap > 0 && next && (
          <p className="mt-3 rounded-xl bg-accent-soft px-3 py-2 text-[13px] text-body-text">
            🔥 Te faltan <strong className="text-foreground">{gap} amigos</strong> para pasar a{" "}
            {next.alias} y quedar #{next.position}.
          </p>
        )}
      </section>

      <div className="mt-5 grid gap-4 md:grid-cols-[1.4fr_1fr]">
        {/* REFERIDOS */}
        <Card>
          <h2 className="mb-3 text-[16px] font-bold">Tus amigos</h2>
          <ul className="divide-y divide-border-soft">
            {myReferrals.map((r) => (
              <li key={r.handle + r.date} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold">{r.handle}</p>
                  <p className="text-[12px] text-muted">
                    {r.date}
                    {r.reason ? ` · ${r.reason}` : ""}
                  </p>
                </div>
                <StatusPill status={r.status} />
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11.5px] text-muted">
            Mostramos los usuarios parcialmente ocultos para cuidar la privacidad de tus amigos.
          </p>
        </Card>

        {/* AYUDA */}
        <div className="flex flex-col gap-4">
          <Card>
            <h2 className="mb-2 text-[16px] font-bold">¿Qué cuenta como punto?</h2>
            <ul className="space-y-1.5 text-[13px] text-body-text">
              <li>✅ Amigo que <strong className="text-foreground">no nos seguía</strong>, nos sigue y valida por DM.</li>
              <li>⏳ Pendiente: abrió tu link pero todavía no validó o no nos sigue.</li>
              <li>❌ No suma: ya nos seguía, ya lo refirió otro o es una cuenta sospechosa.</li>
            </ul>
          </Card>
          <Card>
            <h2 className="mb-1 text-[16px] font-bold">Sorteo</h2>
            <p className="text-[13px] text-body-text">
              {s.approved > 0 ? (
                <>✅ Ya participás del sorteo del <strong className="text-foreground">{campaign.prizes[2].prize}</strong>.</>
              ) : (
                <>Conseguí 1 amigo validado para entrar al sorteo.</>
              )}
            </p>
            <Link href="/referidos#premios" className="mt-2 inline-block text-[13px] font-semibold text-primary">
              Ver premios →
            </Link>
          </Card>
        </div>
      </div>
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
