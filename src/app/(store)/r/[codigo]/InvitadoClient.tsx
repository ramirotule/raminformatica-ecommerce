"use client";

// PROTOTIPO — landing del amigo invitado + validación por DM (datos ficticios).
import Link from "next/link";
import { useState } from "react";
import {
  IG_PROFILE_URL,
  IG_USERNAME,
  TIKTOK_PROFILE_URL,
  TIKTOK_USERNAME,
  campaign,
  igDmLink,
} from "../../referidos/_prototipo/data";
import {
  Card,
  InstagramIcon,
  PrimaryButton,
  PrototypeBar,
  SecondaryButton,
  Spinner,
  TikTokIcon,
} from "../../referidos/_prototipo/ui";

type Outcome = "validado" | "no_sigue" | "ya_seguia" | "duplicado" | "error";
type Phase = "inicio" | "esperando" | Outcome;

const REF = "R_8F3K2Q";

export function InvitadoClient({
  code,
  inviter,
  finished,
}: {
  code: string;
  inviter: string | null;
  finished: boolean;
}) {
  const [followed, setFollowed] = useState(false);
  const [phase, setPhase] = useState<Phase>("inicio");
  const [demoOutcome, setDemoOutcome] = useState<Outcome>("validado");

  function startValidation() {
    setPhase("esperando");
    // Simula: webhook recibe el DM → consulta is_user_follow_business → resultado.
    setTimeout(() => setPhase(demoOutcome), 2500);
  }

  return (
    <div className="mx-auto max-w-[480px] pb-12">
      <PrototypeBar current={`/r/${code}`} />

      <DemoSwitch value={demoOutcome} onChange={setDemoOutcome} />

      {!inviter ? (
        <InvalidLink />
      ) : finished ? (
        <FinishedState />
      ) : (
        <>
          {/* HERO */}
          <section className="relative mt-4 overflow-hidden rounded-3xl bg-[oklch(18%_0.03_258)] px-5 py-7 text-white">
            <div
              aria-hidden
              className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full bg-[#0a7cff] opacity-40 blur-3xl"
            />
            <div className="relative">
              <p className="mb-2 text-[13px] font-semibold text-white/70">
                <span className="mr-1.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-[13px] font-bold">
                  {inviter[0]}
                </span>
                {inviter} te invitó
              </p>
              <h1 className="mb-2 text-[28px] leading-[1.05] font-extrabold tracking-tight">
                Sumate y ayudá a {inviter} a sumar una chance
              </h1>
              <p className="text-[14.5px] leading-snug text-white/80">
                Estamos sorteando un {campaign.prize} ({campaign.prizeSpec}). Si nos
                seguís, {inviter} suma +1 chance. Si te anotás vos, Instagram y TikTok
                juntos te dan doble chance. Te lleva un minuto.
              </p>
            </div>
          </section>

          {phase === "inicio" && (
            <div className="mt-4 flex flex-col gap-3">
              {/* PASO 1 */}
              <Card className={followed ? "border-success" : ""}>
                <StepHeader n={1} done={followed} title={`Seguí a @${IG_USERNAME}`} />
                <p className="mb-3 text-[13.5px] text-body-text">
                  Seguí el perfil en Instagram y en TikTok. Con que nos sigas en una red,{" "}
                  {inviter} suma 1 chance. Si seguís las dos y después te anotás, tu chance es doble.
                </p>
                <div className="flex flex-col gap-2">
                  <PrimaryButton href={IG_PROFILE_URL} external onClick={() => setFollowed(true)}>
                    <InstagramIcon /> {followed ? "Abrir Instagram de nuevo" : "Seguir en Instagram"}
                  </PrimaryButton>
                  <SecondaryButton href={TIKTOK_PROFILE_URL} external onClick={() => setFollowed(true)}>
                    <TikTokIcon /> Seguir en TikTok
                  </SecondaryButton>
                </div>
                <p className="mt-2 text-center text-[12px] text-muted">@{TIKTOK_USERNAME} en las dos redes.</p>
              </Card>

              {/* PASO 2 */}
              <Card className={followed ? "" : "opacity-60"}>
                <StepHeader n={2} done={false} title="Validá con un mensaje" />
                <p className="mb-3 text-[13.5px] text-body-text">
                  Se abre un chat de Instagram con el mensaje ya listo. Solo tocá{" "}
                  <strong className="text-foreground">Enviar</strong>. Así confirmamos tu cuenta
                  sin pedirte la contraseña. TikTok no tiene ese mensaje: alcanza con seguir el perfil.
                </p>
                <PrimaryButton href={igDmLink(REF)} external onClick={startValidation}>
                  <InstagramIcon /> Enviar mensaje de validación
                </PrimaryButton>
                {!followed && (
                  <p className="mt-2 text-center text-[12px] text-muted">Primero hacé el paso 1.</p>
                )}
              </Card>

              <p className="px-1 text-center text-[11.5px] leading-snug text-muted">
                Nunca te pedimos tu contraseña. Solo usamos tu usuario público para
                esta campaña. <Link href="/referidos#premios" className="font-semibold text-primary">Bases y premios</Link>
              </p>
            </div>
          )}

          {phase === "esperando" && (
            <ResultCard
              icon={<span className="text-primary"><Spinner /></span>}
              title="Esperando tu mensaje…"
              body="Cuando nos llegue el DM lo verificamos al instante. También te respondemos por Instagram."
            >
              <SecondaryButton href={igDmLink(REF)} external>
                No se abrió Instagram
              </SecondaryButton>
            </ResultCard>
          )}

          {phase === "validado" && (
            <ResultCard
              icon="🎉"
              tone="success"
              title="¡Listo, ya sos parte!"
              body={`Validamos tu cuenta. ${inviter} sumó 1 chance para el ${campaign.prize}. Si querés la tuya, anotá Instagram y TikTok: las dos juntas son doble chance.`}
            >
              <PrimaryButton href="/referidos#registro">Yo también quiero participar</PrimaryButton>
              <SecondaryButton href="/catalogo">Ver productos</SecondaryButton>
            </ResultCard>
          )}

          {phase === "no_sigue" && (
            <ResultCard
              icon="👀"
              tone="warning"
              title="Todavía no nos seguís"
              body={`Recibimos tu mensaje, pero Instagram nos dice que aún no seguís a @${IG_USERNAME}. Seguinos ahí (y en TikTok, si todavía no lo hiciste) y respondé LISTO en el chat.`}
            >
              <PrimaryButton href={IG_PROFILE_URL} external onClick={() => setPhase("validado")}>
                <InstagramIcon /> Seguir y reintentar
              </PrimaryButton>
            </ResultCard>
          )}

          {phase === "ya_seguia" && (
            <ResultCard
              icon="💙"
              title="¡Ya eras parte de la comunidad!"
              body={`Gracias por seguirnos desde antes. Como ya nos seguías antes de abrir esta invitación, no le suma una chance a ${inviter}. Igual podés anotarte: Instagram y TikTok juntos te dan doble chance para el ${campaign.prize}.`}
            >
              <PrimaryButton href="/referidos#registro">Quiero participar</PrimaryButton>
            </ResultCard>
          )}

          {phase === "duplicado" && (
            <ResultCard
              icon="↩️"
              title="Tu cuenta ya fue validada"
              body="Esta cuenta ya se registró con otra invitación. Cada cuenta suma una sola vez, en Instagram y en TikTok."
            >
              <PrimaryButton href="/referidos#registro">Participar yo también</PrimaryButton>
            </ResultCard>
          )}

          {phase === "error" && (
            <ResultCard
              icon="⚠️"
              tone="danger"
              title="No pudimos validar"
              body="Algo falló de nuestro lado. Tu mensaje quedó guardado y lo revisamos a mano en las próximas horas."
            >
              <SecondaryButton onClick={() => setPhase("inicio")}>Volver a intentar</SecondaryButton>
            </ResultCard>
          )}
        </>
      )}
    </div>
  );
}

function StepHeader({ n, done, title }: { n: number; done: boolean; title: string }) {
  return (
    <div className="mb-2 flex items-center gap-2">
      <span
        className={`flex h-7 w-7 items-center justify-center rounded-full text-[13px] font-bold ${
          done ? "bg-success !text-white" : "bg-primary !text-white"
        }`}
      >
        {done ? "✓" : n}
      </span>
      <h2 className="text-[16px] font-bold">{title}</h2>
    </div>
  );
}

function ResultCard({
  icon,
  title,
  body,
  tone,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  tone?: "success" | "warning" | "danger";
  children?: React.ReactNode;
}) {
  const ring =
    tone === "success"
      ? "border-success"
      : tone === "warning"
        ? "border-warning"
        : tone === "danger"
          ? "border-sale"
          : "";
  return (
    <Card className={`mt-4 text-center ${ring}`}>
      <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-[24px]">
        {icon}
      </div>
      <h2 className="mb-1 text-[19px] font-bold">{title}</h2>
      <p className="mb-4 text-[14px] leading-snug text-body-text">{body}</p>
      <div className="flex flex-col gap-2">{children}</div>
    </Card>
  );
}

function InvalidLink() {
  return (
    <Card className="mt-4 text-center">
      <p className="mb-2 text-[28px]">🔗</p>
      <h1 className="mb-1 text-[19px] font-bold">Este link no es válido</h1>
      <p className="mb-4 text-[14px] text-body-text">
        Puede que esté mal copiado o que la campaña haya terminado.
      </p>
      <PrimaryButton href="/referidos">Ver la campaña</PrimaryButton>
    </Card>
  );
}

function FinishedState() {
  return (
    <Card className="mt-4 text-center">
      <p className="mb-2 text-[28px]">🏁</p>
      <h1 className="mb-1 text-[19px] font-bold">La campaña ya terminó</h1>
      <p className="mb-4 text-[14px] text-body-text">
        ¡Gracias por llegar hasta acá! Igual podés seguirnos para enterarte de la próxima.
      </p>
      <div className="flex flex-col gap-2">
        <PrimaryButton href={IG_PROFILE_URL} external>
          <InstagramIcon /> Seguir en Instagram
        </PrimaryButton>
        <SecondaryButton href={TIKTOK_PROFILE_URL} external>
          <TikTokIcon /> Seguir en TikTok
        </SecondaryButton>
        <SecondaryButton href="/referidos/ranking">Ver chances</SecondaryButton>
      </div>
    </Card>
  );
}

/** Solo para el prototipo: elegir qué responde la "validación". */
function DemoSwitch({ value, onChange }: { value: Outcome; onChange: (o: Outcome) => void }) {
  const opts: Array<[Outcome, string]> = [
    ["validado", "Validado"],
    ["no_sigue", "No sigue"],
    ["ya_seguia", "Ya seguía"],
    ["duplicado", "Duplicado"],
    ["error", "Error"],
  ];
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11.5px]">
      <span className="font-semibold text-muted">Simular resultado:</span>
      {opts.map(([o, l]) => (
        <button
          key={o}
          type="button"
          onClick={() => onChange(o)}
          className={`rounded-full px-2 py-0.5 font-semibold ${
            value === o ? "bg-foreground text-background" : "bg-accent-soft text-muted"
          }`}
        >
          {l}
        </button>
      ))}
      <Link href="/r/juan123?estado=finalizada" className="ml-1 font-semibold text-primary">Campaña cerrada</Link>
      <Link href="/r/xxx" className="font-semibold text-primary">Link inválido</Link>
    </div>
  );
}
