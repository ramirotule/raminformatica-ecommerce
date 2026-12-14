"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { LeaderRow } from "@/lib/giveaway/rules";
import {
  IG_PROFILE_URL,
  IG_USERNAME,
  TIKTOK_PROFILE_URL,
  TIKTOK_USERNAME,
  YOUTUBE_LIVE_URL,
  campaign,
  countdownParts,
} from "./_prototipo/data";
import { Card, Eyebrow, PrimaryButton } from "./_prototipo/ui";

export function ReferidosLanding({
  finished: previewFinished,
  signedIn,
  board,
}: {
  finished: boolean;
  signedIn: boolean;
  board: LeaderRow[];
}) {
  const tick = useCountdown();
  const finished = previewFinished || tick?.done === true;
  const panelHref = signedIn ? "/referidos/panel" : "/cuenta?next=/referidos/panel";

  return (
    <div className="mx-auto max-w-[960px] pb-12">
      <section className="relative mt-5 overflow-hidden rounded-3xl bg-[oklch(18%_0.03_258)] px-5 py-8 text-white md:px-10 md:py-12">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-24 -right-16 h-72 w-72 rounded-full bg-[#0a7cff] opacity-40 blur-3xl"
        />
        <Image
          src="/images/referidos/razr-60.webp"
          alt={campaign.prize}
          width={640}
          height={769}
          priority
          sizes="(min-width: 640px) 290px, 220px"
          className="pointer-events-none absolute -right-10 -bottom-6 h-auto w-[220px] opacity-25 drop-shadow-[0_24px_48px_rgba(0,0,0,0.55)] select-none sm:w-[280px] md:opacity-35 lg:top-1/2 lg:right-8 lg:bottom-auto lg:w-[290px] lg:-translate-y-1/2 lg:opacity-100"
        />
        <div className="relative max-w-[36rem]">
          <Countdown tick={tick} finished={finished} />
          <h1 className="mt-4 mb-2 text-[32px] leading-[1.05] font-extrabold tracking-tight md:text-[46px]">
            {finished ? `Ya sorteamos el ${campaign.prize}` : `Participá por un ${campaign.prize}`}
          </h1>
          <p className="mb-3 text-[15px] font-semibold text-white/90 md:text-[17px]">
            {campaign.prizeSpec}
          </p>
          <p className="mb-6 text-[15px] leading-snug text-white/80 md:text-[17px]">
            {finished ? (
              <>
                El sorteo fue el {campaign.drawLabel.toLowerCase()}, por YouTube en vivo.
                Gracias por seguir a RAM Informática y por compartir la campaña.
              </>
            ) : (
              <>
                Seguí a RAM Informática en Instagram y en TikTok y compartí tu link
                por WhatsApp. Seguir en las dos redes te da{" "}
                <strong className="text-white">doble chance</strong>. Cada persona
                que referís y nos sigue suma{" "}
                <strong className="text-white">+1 chance</strong>, sin límite.
              </>
            )}
          </p>
          {finished ? (
            <div className="flex flex-col gap-2 sm:flex-row">
              <PrimaryButton href="/referidos/ranking">Ver el tablero de chances</PrimaryButton>
            </div>
          ) : (
            <div className="flex flex-col gap-2 sm:flex-row">
              <PrimaryButton href="#registro">Quiero participar</PrimaryButton>
              <Link
                href={panelHref}
                className="inline-flex min-h-12 w-full items-center justify-center rounded-xl border border-white/25 px-5 text-[14px] font-semibold !text-white hover:bg-white/10 hover:no-underline"
              >
                Ya participo · ver mi panel
              </Link>
            </div>
          )}
          <p className="mt-4 text-[12px] text-white/60">
            {campaign.drawLabel} · {campaign.drawChannel} · {campaign.noPurchase}
          </p>
        </div>
      </section>

      {finished && (
        <Card className="mt-4 border-primary bg-primary-softer">
          <h2 className="mb-1 text-[16px] font-bold">El sorteo ya se hizo</h2>
          <p className="text-[14px] text-body-text">
            El {campaign.drawLabel.toLowerCase()} sorteamos el {campaign.prize} ({campaign.prizeSpec}) por YouTube en vivo.
            Gracias por ayudar a que la comunidad crezca.
          </p>
        </Card>
      )}

      {!finished && (
      <section className="mt-8">
        <Eyebrow>Cómo funciona</Eyebrow>
        <h2 className="mb-4 text-[22px] font-bold tracking-tight md:text-[26px]">
          Tres pasos, todo desde el celu.
        </h2>
        <ol className="grid gap-3 md:grid-cols-3">
          {[
            {
              t: "Entrá con tu cuenta",
              d: "Iniciá sesión o creá una cuenta de RAM Informática. Ahí te damos tu link personal.",
            },
            {
              t: "Seguí las dos redes",
              d: `Instagram y TikTok de @${IG_USERNAME}. Seguir en las dos te da doble chance.`,
            },
            {
              t: "Compartí tu link",
              d: "Mandalo por WhatsApp. Cada persona que referís y nos sigue te suma +1 chance, sin tope.",
            },
          ].map((s, i) => (
            <li key={s.t}>
              <Card className="h-full">
                <span className="mb-2 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-[14px] font-bold !text-white">
                  {i + 1}
                </span>
                <h3 className="mb-1 text-[15px] font-bold">{s.t}</h3>
                <p className="text-[13.5px] leading-snug text-body-text">{s.d}</p>
              </Card>
            </li>
          ))}
        </ol>
      </section>
      )}

      <section className="mt-8" id="premios">
        <Eyebrow>Premio</Eyebrow>
        <h2 className="mb-4 text-[22px] font-bold tracking-tight md:text-[26px]">
          Un solo sorteo.
        </h2>
        <Card className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <span className="mb-3 inline-flex rounded-full bg-success-soft px-2.5 py-0.5 text-[11px] font-bold text-success-dark uppercase">
              Sorteo
            </span>
            <p className="text-[12.5px] font-semibold text-muted">Premio principal</p>
            <p className="mb-1 text-[22px] leading-tight font-bold">{campaign.prize}</p>
            <p className="text-[14px] text-body-text">{campaign.prizeSpec}</p>
          </div>
          <div className="max-w-[26rem] text-[13.5px] leading-snug text-body-text">
            <p>
              Se sortea el {campaign.drawLabel.toLowerCase()} (hora Argentina) por{" "}
              <YouTubeLiveLink className="font-semibold text-primary" />. No hay podio:
              todas las chances entran al mismo sorteo.
            </p>
            <p className="mt-2">{campaign.noPurchase}.</p>
          </div>
        </Card>
      </section>

      <section className="mt-8">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <Eyebrow>Chances</Eyebrow>
            <h2 className="text-[22px] font-bold tracking-tight">
              {finished ? "Cómo se sumaban las chances" : "Cómo sumás chances"}
            </h2>
          </div>
          <Link href="/referidos/ranking" className="shrink-0 text-[13px] font-semibold text-primary">
            Ver tablero →
          </Link>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <Card>
            <p className="mb-1 text-[13px] font-bold">Instagram</p>
            <p className="text-[22px] font-extrabold text-primary tabular-nums">1 chance</p>
            <p className="mt-1 text-[13px] text-body-text">
              Seguí a{" "}
              <a href={IG_PROFILE_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary">
                @{IG_USERNAME}
              </a>
              . Cuenta cuando el mensaje de Instagram confirma que nos seguís.
            </p>
          </Card>
          <Card>
            <p className="mb-1 text-[13px] font-bold">TikTok</p>
            <p className="text-[22px] font-extrabold text-primary tabular-nums">1 chance</p>
            <p className="mt-1 text-[13px] text-body-text">
              Seguí a{" "}
              <a href={TIKTOK_PROFILE_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary">
                @{TIKTOK_USERNAME}
              </a>
              . Las dos redes juntas son doble chance, cuando confirmamos el seguimiento.
            </p>
          </Card>
          <Card>
            <p className="mb-1 text-[13px] font-bold">Referidos</p>
            <p className="text-[22px] font-extrabold text-primary tabular-nums">+1</p>
            <p className="mt-1 text-[13px] text-body-text">
              Cada persona que referís y nos sigue suma una chance extra. Sin límite: 100 referidos son 100 chances.
            </p>
          </Card>
        </div>
        {board.length === 0 ? (
          <Card className="mt-3">
            <p className="text-[14px] font-bold">Todavía no hay participantes con chances</p>
            <p className="mt-1 text-[13.5px] leading-snug text-body-text">
              {finished
                ? "No quedaron participaciones validadas para mostrar."
                : "Cuando alguien valide Instagram o TikTok, o sume un referido validado, sus chances aparecen acá. Solo el nombre público y la cantidad."}
            </p>
          </Card>
        ) : (
          <div className="mt-3 grid grid-cols-3 gap-2 md:gap-3">
            {board.slice(0, 3).map((row, index) => (
              <Card key={`${row.alias}-${index}`} className="text-center">
                <p className="truncate text-[13.5px] font-bold">{row.alias}</p>
                <p className="text-[12px] text-muted">
                  <span className="font-bold text-foreground tabular-nums">{row.chances}</span> chances
                </p>
              </Card>
            ))}
          </div>
        )}
      </section>

      {!finished && (
        <section className="mt-8 scroll-mt-24" id="registro">
          <Eyebrow>Participar</Eyebrow>
          <h2 className="mb-4 text-[22px] font-bold tracking-tight md:text-[26px]">
            Entrá para obtener tu link.
          </h2>
          <Card className="mx-auto max-w-[30rem]">
            <p className="mb-4 text-[14px] leading-snug text-body-text">
              El panel es personal: iniciá sesión con la misma cuenta de la tienda.
              Ahí cargás Instagram y TikTok, ves tus chances y compartís tu link.
              Si llegaste con el link de alguien, se lo acreditamos al entrar.
            </p>
            <PrimaryButton href={panelHref}>
              {signedIn ? "Ir a mi panel" : "Iniciar sesión para participar"}
            </PrimaryButton>
          </Card>
        </section>
      )}

      <section className="mt-8" id="bases">
        <Eyebrow>Bases y condiciones (resumen)</Eyebrow>
        <Card>
          <ul className="list-disc space-y-1.5 pl-4 text-[13.5px] leading-snug text-body-text">
            <li>Participación gratuita, sin obligación de compra. Mayores de 18 años residentes en Argentina.</li>
            <li>
              Seguir a @{IG_USERNAME} en Instagram suma 1 chance. Seguir a @{TIKTOK_USERNAME} en TikTok suma otra.
              Las dos redes juntas son doble chance.
            </li>
            <li>
              Cada persona que referís y nos sigue suma +1 chance, sin límite. Esas chances se suman a las de las redes
              (100 referidos que nos siguen son 100 chances extra).
            </li>
            <li>
              Cada cuenta participa una sola vez. No vale autorreferirte. Un referido suma cuando esa persona valida que nos sigue.
            </li>
            <li>Antes de entregar el premio revisamos que los seguidores sigan activos. Se anulan cuentas falsas o que dejaron de seguir.</li>
            <li>
              El sorteo es el {campaign.drawLabel.toLowerCase()}, hora Argentina, por YouTube en vivo.
              Hay un solo premio: {campaign.prize} ({campaign.prizeSpec}). No hay premios por puesto.
            </li>
            <li>
              Nunca te pedimos tu contraseña. Esta promoción no está patrocinada ni administrada por Instagram, TikTok, YouTube, Meta ni Motorola.
            </li>
          </ul>
        </Card>
      </section>
    </div>
  );
}

function YouTubeLiveLink({ className = "" }: { className?: string }) {
  if (!YOUTUBE_LIVE_URL) return <span className={className}>YouTube en vivo</span>;
  return (
    <a href={YOUTUBE_LIVE_URL} target="_blank" rel="noopener noreferrer" className={className}>
      YouTube en vivo
    </a>
  );
}

function Countdown({
  tick,
  finished,
}: {
  tick: ReturnType<typeof countdownParts> | null;
  finished: boolean;
}) {
  if (finished) {
    return (
      <p className="inline-flex items-center rounded-full bg-white/10 px-3 py-1 text-[12px] font-bold tracking-wide uppercase">
        Campaña finalizada
      </p>
    );
  }

  const units = tick
    ? [
        [tick.days, tick.days === 1 ? "día" : "días"],
        [tick.hours, "hs"],
        [tick.minutes, "min"],
        [tick.seconds, "seg"],
      ]
    : null;

  return (
    <div>
      <p className="mb-3 inline-flex items-center rounded-full bg-white/10 px-3 py-1 text-[12px] font-bold tracking-wide uppercase">
        Sorteo {campaign.drawLabel}
      </p>
      {units ? (
        <div className="flex gap-2" aria-hidden>
          {units.map(([value, label]) => (
            <div
              key={String(label)}
              className="min-w-[3.4rem] rounded-xl bg-white/10 px-2 py-1.5 text-center"
            >
              <p className="text-[20px] leading-none font-extrabold tabular-nums">
                {String(value).padStart(2, "0")}
              </p>
              <p className="mt-1 text-[10px] font-semibold tracking-wide text-white/70 uppercase">
                {label}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-[13px] font-semibold text-white/80">
          Cuenta regresiva al {campaign.drawLabel.toLowerCase()}
        </p>
      )}
    </div>
  );
}

function useCountdown() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, []);
  if (now === null) return null;
  return countdownParts(now);
}
