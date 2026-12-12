"use client";

// PROTOTIPO — landing de campaña + registro del participante (datos ficticios).
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { campaign, igDmLink, ranking } from "./_prototipo/data";
import {
  Card,
  Eyebrow,
  InstagramIcon,
  PrimaryButton,
  PrototypeBar,
  SecondaryButton,
  Spinner,
} from "./_prototipo/ui";

export function ReferidosLanding({ finished }: { finished: boolean }) {
  return (
    <div className="mx-auto max-w-[960px] pb-12">
      <PrototypeBar current="/referidos" />

      {/* HERO */}
      <section className="relative mt-5 overflow-hidden rounded-3xl bg-[oklch(18%_0.03_258)] px-5 py-8 text-white md:px-10 md:py-12">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-24 -right-16 h-72 w-72 rounded-full bg-[#0a7cff] opacity-40 blur-3xl"
        />
        <div className="relative max-w-[34rem]">
          <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[12px] font-bold tracking-wide uppercase">
            {finished ? "Campaña finalizada" : `Quedan ${campaign.daysLeft} días`}
          </p>
          <h1 className="mb-3 text-[32px] leading-[1.05] font-extrabold tracking-tight md:text-[46px]">
            Ayudanos a crecer <span aria-hidden>🚀</span>
          </h1>
          <p className="mb-6 text-[15px] leading-snug text-white/80 md:text-[17px]">
            Invitá a tus amigos a la comunidad de RAM Informática en Instagram y
            participá por premios tecnológicos. Sumás 1 punto por cada amigo{" "}
            <strong className="text-white">nuevo</strong> que se suma y valida.
          </p>
          {finished ? (
            <div className="flex flex-col gap-2 sm:flex-row">
              <PrimaryButton href="/referidos/ranking">Ver resultados finales</PrimaryButton>
            </div>
          ) : (
            <div className="flex flex-col gap-2 sm:flex-row">
              <PrimaryButton href="#registro">Quiero participar</PrimaryButton>
              <Link
                href="/referidos/panel"
                className="inline-flex min-h-12 w-full items-center justify-center rounded-xl border border-white/25 px-5 text-[14px] font-semibold !text-white hover:bg-white/10 hover:no-underline"
              >
                Ya participo · ver mi panel
              </Link>
            </div>
          )}
          <p className="mt-4 text-[12px] text-white/60">
            Del {campaign.startsAt} al {campaign.endsAt} · Sin obligación de compra
          </p>
        </div>
      </section>

      {finished && (
        <Card className="mt-4 border-primary bg-primary-softer">
          <h2 className="mb-1 text-[16px] font-bold">La campaña terminó 🎉</h2>
          <p className="text-[14px] text-body-text">
            Estamos auditando los referidos (verificamos que los seguidores sigan
            activos). Publicamos los ganadores el 18/12. ¡Gracias por ayudarnos a
            crecer!
          </p>
        </Card>
      )}

      {/* CÓMO FUNCIONA */}
      <section className="mt-8">
        <Eyebrow>Cómo funciona</Eyebrow>
        <h2 className="mb-4 text-[22px] font-bold tracking-tight md:text-[26px]">
          Tres pasos, todo desde el celu.
        </h2>
        <ol className="grid gap-3 md:grid-cols-3">
          {[
            {
              t: "Registrate",
              d: "Dejá tu nombre y vinculá tu Instagram con un mensaje. Te damos tu link personal.",
            },
            {
              t: "Compartí tu link",
              d: "Mandalo por WhatsApp, historias o donde quieras. No tenés que etiquetar a nadie.",
            },
            {
              t: "Sumá puntos",
              d: "Cada amigo nuevo que nos sigue y valida con un DM te suma 1 punto.",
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

      {/* PREMIOS */}
      <section className="mt-8" id="premios">
        <Eyebrow>Premios</Eyebrow>
        <h2 className="mb-4 text-[22px] font-bold tracking-tight md:text-[26px]">
          Dos formas de ganar.
        </h2>
        <div className="grid gap-3 md:grid-cols-3">
          {campaign.prizes.map((p) => (
            <Card key={p.title} className="flex flex-col">
              <span
                className={`mb-3 self-start rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                  p.kind === "ranking"
                    ? "bg-primary-soft text-primary"
                    : "bg-success-soft text-success-dark"
                }`}
              >
                {p.kind === "ranking" ? "Ranking" : "Sorteo"}
              </span>
              <p className="text-[12.5px] font-semibold text-muted">{p.title}</p>
              <p className="mb-1 text-[18px] leading-tight font-bold">{p.prize}</p>
              <p className="text-[13px] text-body-text">{p.detail}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* TOP 3 */}
      <section className="mt-8">
        <div className="mb-3 flex items-end justify-between">
          <div>
            <Eyebrow>Ranking en vivo</Eyebrow>
            <h2 className="text-[22px] font-bold tracking-tight">Quiénes van adelante</h2>
          </div>
          <Link href="/referidos/ranking" className="text-[13px] font-semibold text-primary">
            Ver ranking →
          </Link>
        </div>
        <div className="grid grid-cols-3 gap-2 md:gap-3">
          {ranking.slice(0, 3).map((r) => (
            <Card key={r.alias} className="text-center">
              <p className="text-[22px]">{["🥇", "🥈", "🥉"][r.position - 1]}</p>
              <p className="truncate text-[13.5px] font-bold">{r.alias}</p>
              <p className="text-[12px] text-muted">
                <span className="font-bold text-foreground tabular-nums">{r.approved}</span> amigos
              </p>
            </Card>
          ))}
        </div>
      </section>

      {/* REGISTRO */}
      {!finished && <Registro />}

      {/* BASES */}
      <section className="mt-8">
        <Eyebrow>Bases y condiciones (resumen)</Eyebrow>
        <Card>
          <ul className="list-disc space-y-1.5 pl-4 text-[13.5px] leading-snug text-body-text">
            <li>Participación gratuita, sin obligación de compra. Mayores de 18 años residentes en Argentina.</li>
            <li>Un amigo cuenta solo si <strong className="text-foreground">no seguía</strong> a @ram.informatica antes del {campaign.startsAt} y valida su cuenta por mensaje.</li>
            <li>Cada cuenta de Instagram puede ser referida una sola vez. No vale referirse a uno mismo.</li>
            <li>Antes de entregar premios auditamos que los seguidores sigan activos. Se revocan cuentas falsas o que dejaron de seguir.</li>
            <li>Desempate: gana quien llegó primero a esa cantidad de referidos.</li>
            <li>Nunca te vamos a pedir tu contraseña. Esta promoción no está patrocinada ni administrada por Instagram ni Meta.</li>
          </ul>
          <p className="mt-3 text-[12.5px]">
            <a href="#" className="font-semibold text-primary">Leer bases completas</a>
            {" · "}
            <a href="#" className="font-semibold text-primary">Política de privacidad</a>
          </p>
        </Card>
      </section>
    </div>
  );
}

const inputClass =
  "w-full min-h-12 rounded-xl border border-border bg-surface px-3.5 text-[16px] text-foreground outline-none placeholder:text-muted-soft focus:border-primary";

type RegStep = "form" | "vincular" | "esperando" | "listo";

function Registro() {
  const router = useRouter();
  const [step, setStep] = useState<RegStep>("form");
  const [name, setName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) return setError("Ingresá tu nombre.");
    if (whatsapp.replace(/\D/g, "").length < 8) return setError("Ingresá un WhatsApp válido.");
    if (!accepted) return setError("Tenés que aceptar las bases y la política de privacidad.");
    setError(null);
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setStep("vincular");
    }, 700);
  }

  function openDm() {
    setStep("esperando");
    // Simula que el webhook recibe el DM y vincula la cuenta.
    setTimeout(() => setStep("listo"), 2500);
  }

  return (
    <section className="mt-8 scroll-mt-24" id="registro">
      <Eyebrow>Registro</Eyebrow>
      <h2 className="mb-4 text-[22px] font-bold tracking-tight md:text-[26px]">
        Sumate y obtené tu link.
      </h2>

      <Card className="mx-auto max-w-[30rem]">
        <Steps current={step === "form" ? 0 : step === "listo" ? 2 : 1} />

        {step === "form" && (
          <form onSubmit={submit} className="mt-4 flex flex-col gap-3" noValidate>
            <Field label="Nombre" hint="Así aparecés en el ranking (ej: Ramiro T.)">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputClass}
                placeholder="Tu nombre"
                autoComplete="given-name"
              />
            </Field>
            <Field label="WhatsApp" hint="Solo para avisarte si ganás.">
              <input
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                className={inputClass}
                placeholder="2954 123456"
                inputMode="tel"
                autoComplete="tel"
              />
            </Field>
            <label className="flex items-start gap-2 text-[13px] text-body-text">
              <input
                type="checkbox"
                checked={accepted}
                onChange={(e) => setAccepted(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[var(--primary)]"
              />
              <span>
                Acepto las <a href="#" className="font-semibold text-primary">bases</a> y que RAM
                Informática use mis datos solo para esta campaña.
              </span>
            </label>
            {error && (
              <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-[13px] font-semibold text-sale">
                {error}
              </p>
            )}
            <PrimaryButton type="submit" disabled={loading}>
              {loading ? <><Spinner /> Creando tu cuenta…</> : "Continuar"}
            </PrimaryButton>
          </form>
        )}

        {step === "vincular" && (
          <div className="mt-4 flex flex-col gap-3">
            <h3 className="text-[16px] font-bold">Vinculá tu Instagram</h3>
            <p className="text-[13.5px] text-body-text">
              Tocá el botón: se abre un chat con nosotros con un código ya
              escrito. Solo enviá el mensaje. Así sabemos cuál es tu cuenta{" "}
              <strong className="text-foreground">sin pedirte contraseña</strong> y evitamos
              que te autorrefieras.
            </p>
            <PrimaryButton href={igDmLink("P_7QK2M9")} external onClick={openDm}>
              <InstagramIcon /> Abrir Instagram y enviar
            </PrimaryButton>
            <p className="text-center text-[12px] text-muted">
              Código: <code className="font-mono font-bold text-foreground">P_7QK2M9</code>
            </p>
          </div>
        )}

        {step === "esperando" && (
          <div className="mt-6 flex flex-col items-center gap-3 py-4 text-center">
            <span className="text-primary"><Spinner /></span>
            <p className="text-[15px] font-bold">Esperando tu mensaje…</p>
            <p className="max-w-[22rem] text-[13px] text-muted">
              Apenas recibamos el DM te vinculamos. Podés dejar esta pantalla
              abierta.
            </p>
            <SecondaryButton href={igDmLink("P_7QK2M9")} external className="max-w-[16rem]">
              No se abrió Instagram
            </SecondaryButton>
          </div>
        )}

        {step === "listo" && (
          <div className="mt-6 flex flex-col items-center gap-3 py-2 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-success-soft text-[22px]">✓</span>
            <p className="text-[17px] font-bold">¡Listo, {name.trim() || "Ramiro"}!</p>
            <p className="text-[13.5px] text-body-text">
              Vinculamos <strong className="text-foreground">@ramirotule</strong>. Tu link
              personal ya está activo.
            </p>
            <PrimaryButton onClick={() => router.push("/referidos/panel")}>
              Ir a mi panel
            </PrimaryButton>
          </div>
        )}
      </Card>
    </section>
  );
}

function Steps({ current }: { current: number }) {
  const labels = ["Tus datos", "Instagram", "Tu link"];
  return (
    <ol className="flex items-center gap-2">
      {labels.map((l, i) => (
        <li key={l} className="flex flex-1 items-center gap-2">
          <span
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-bold ${
              i <= current ? "bg-primary !text-white" : "bg-accent-soft text-muted"
            }`}
          >
            {i < current ? "✓" : i + 1}
          </span>
          <span className={`text-[12px] font-semibold ${i <= current ? "text-foreground" : "text-muted"}`}>
            {l}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[13px] font-semibold">{label}</span>
      {children}
      {hint && <span className="text-[11.5px] text-muted">{hint}</span>}
    </label>
  );
}
