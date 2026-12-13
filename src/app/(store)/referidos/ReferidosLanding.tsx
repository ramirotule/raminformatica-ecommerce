"use client";

// Landing de la campaña vigente. El registro todavía no persiste: ver data.ts.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  IG_PROFILE_URL,
  IG_USERNAME,
  TIKTOK_PROFILE_URL,
  TIKTOK_USERNAME,
  YOUTUBE_LIVE_URL,
  campaign,
  countdownParts,
  formatHandle,
  igDmLink,
  isHandle,
  participationChances,
  ranking,
} from "./_prototipo/data";
import {
  Card,
  Eyebrow,
  InstagramIcon,
  PrimaryButton,
  PrototypeBar,
  SecondaryButton,
  Spinner,
  TikTokIcon,
} from "./_prototipo/ui";

export function ReferidosLanding({ finished: previewFinished }: { finished: boolean }) {
  const tick = useCountdown();
  const finished = previewFinished || tick?.done === true;

  return (
    <div className="mx-auto max-w-[960px] pb-12">
      <PrototypeBar current="/referidos" />

      <section className="relative mt-5 overflow-hidden rounded-3xl bg-[oklch(18%_0.03_258)] px-5 py-8 text-white md:px-10 md:py-12">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-24 -right-16 h-72 w-72 rounded-full bg-[#0a7cff] opacity-40 blur-3xl"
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
                href="/referidos/panel"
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
              t: "Registrate",
              d: "Dejá tu nombre, tu WhatsApp y tus usuarios de Instagram y TikTok. Te damos un link personal.",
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
              .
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
              . Las dos redes juntas son doble chance.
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
        {ranking.length === 0 ? (
          <Card className="mt-3">
            <p className="text-[14px] font-bold">Todavía no hay participantes validados</p>
            <p className="mt-1 text-[13.5px] leading-snug text-body-text">
              {finished
                ? "El tablero no usa nombres de ejemplo. No quedaron participantes validados para mostrar."
                : "El tablero no usa nombres de ejemplo. Cuando alguien se anote y confirmemos que nos sigue, sus chances reales van a aparecer acá."}
            </p>
          </Card>
        ) : (
          <div className="mt-3 grid grid-cols-3 gap-2 md:gap-3">
            {ranking.slice(0, 3).map((row) => (
              <Card key={row.alias} className="text-center">
                <p className="truncate text-[13.5px] font-bold">{row.alias}</p>
                <p className="text-[12px] text-muted">
                  <span className="font-bold text-foreground tabular-nums">{row.chances}</span> chances
                </p>
              </Card>
            ))}
          </div>
        )}
      </section>

      {!finished && <Registro />}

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
              Cada cuenta participa una sola vez. No vale autorreferirte. Si la persona ya nos seguía antes de abrir tu link, esa invitación no suma chance.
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

const inputClass =
  "w-full min-h-12 rounded-xl border border-border bg-surface px-3.5 text-[16px] text-foreground outline-none placeholder:text-muted-soft focus:border-primary";

type RegStep = "form" | "vincular" | "esperando" | "listo";

function Registro() {
  const router = useRouter();
  const [step, setStep] = useState<RegStep>("form");
  const [name, setName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [instagram, setInstagram] = useState("");
  const [tiktok, setTiktok] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) return setError("Ingresá tu nombre.");
    if (whatsapp.replace(/\D/g, "").length < 8) return setError("Ingresá un WhatsApp válido.");
    if (!isHandle(instagram)) return setError("Ingresá tu usuario de Instagram, sin la contraseña.");
    if (tiktok.trim() && !isHandle(tiktok)) return setError("Revisá el usuario de TikTok. Si no tenés, dejalo vacío.");
    if (!accepted) return setError("Tenés que aceptar las bases.");
    setError(null);
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setStep("vincular");
    }, 700);
  }

  function openDm() {
    setStep("esperando");
    // El spike de Instagram no persiste el DM. Esta espera solo muestra el flujo.
    setTimeout(() => setStep("listo"), 2500);
  }

  const igHandle = formatHandle(instagram);
  const ttHandle = formatHandle(tiktok);
  const startingChances = participationChances({
    followsInstagram: true,
    followsTikTok: Boolean(ttHandle),
    approvedReferrals: 0,
  });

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
            <Field label="Nombre" hint="Así te avisamos si ganás.">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputClass}
                placeholder="Tu nombre"
                autoComplete="given-name"
              />
            </Field>
            <Field label="WhatsApp" hint="Solo para avisarte si ganás y para que compartas tu link.">
              <input
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                className={inputClass}
                placeholder="2954 123456"
                inputMode="tel"
                autoComplete="tel"
              />
            </Field>
            <Field label="Instagram" hint={`Tu usuario público. Después seguís a @${IG_USERNAME}.`}>
              <input
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
                className={inputClass}
                placeholder="@tuusuario"
                autoComplete="off"
                spellCheck={false}
              />
            </Field>
            <Field
              label="TikTok"
              hint="Opcional. Si también nos seguís en TikTok, duplicás tu chance."
            >
              <input
                value={tiktok}
                onChange={(e) => setTiktok(e.target.value)}
                className={inputClass}
                placeholder="@tuusuario"
                autoComplete="off"
                spellCheck={false}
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
                Acepto las <a href="#bases" className="font-semibold text-primary">bases</a> y que RAM
                Informática use mis datos solo para esta campaña.
              </span>
            </label>
            {error && (
              <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-[13px] font-semibold text-sale">
                {error}
              </p>
            )}
            <PrimaryButton type="submit" disabled={loading}>
              {loading ? <><Spinner /> Creando tu link…</> : "Continuar"}
            </PrimaryButton>
          </form>
        )}

        {step === "vincular" && (
          <div className="mt-4 flex flex-col gap-3">
            <h3 className="text-[16px] font-bold">Seguí las dos redes y vinculá Instagram</h3>
            <p className="text-[13.5px] text-body-text">
              Seguí a <strong className="text-foreground">@{IG_USERNAME}</strong> en Instagram y en TikTok.
              Las dos juntas son doble chance. Después enviá el mensaje de Instagram:
              así vinculamos <strong className="text-foreground">{igHandle}</strong> sin pedirte la contraseña.
              {ttHandle
                ? ` Anotamos tu TikTok ${ttHandle}: si nos seguís ahí, esa chance también cuenta.`
                : " Si dejaste TikTok vacío, sumás 1 chance. Podés seguirnos igual y completar el usuario."}
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              <SecondaryButton href={IG_PROFILE_URL} external>
                <InstagramIcon /> Seguir en Instagram
              </SecondaryButton>
              <SecondaryButton href={TIKTOK_PROFILE_URL} external>
                <TikTokIcon /> Seguir en TikTok
              </SecondaryButton>
            </div>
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
              Apenas recibamos el DM de Instagram te vinculamos. Si también seguiste en TikTok, esa chance queda anotada con tu usuario.
            </p>
            <SecondaryButton href={igDmLink("P_7QK2M9")} external className="max-w-[16rem]">
              No se abrió Instagram
            </SecondaryButton>
          </div>
        )}

        {step === "listo" && (
          <div className="mt-6 flex flex-col items-center gap-3 py-2 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-success-soft text-[22px]">✓</span>
            <p className="text-[17px] font-bold">¡Listo, {name.trim() || "participante"}!</p>
            <p className="text-[13.5px] text-body-text">
              Vinculamos <strong className="text-foreground">{igHandle}</strong>
              {ttHandle ? (
                <> y anotamos <strong className="text-foreground">{ttHandle}</strong> en TikTok.</>
              ) : (
                "."
              )}{" "}
              Arrancás con{" "}
              <strong className="text-foreground">
                {startingChances} {startingChances === 1 ? "chance" : "chances"}
              </strong>
              . Cada referido que nos siga suma +1, sin límite.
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
  const labels = ["Tus datos", "Redes", "Tu link"];
  return (
    <ol className="flex items-center gap-2">
      {labels.map((label, i) => (
        <li key={label} className="flex flex-1 items-center gap-2">
          <span
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-bold ${
              i <= current ? "bg-primary !text-white" : "bg-accent-soft text-muted"
            }`}
          >
            {i < current ? "✓" : i + 1}
          </span>
          <span className={`text-[12px] font-semibold ${i <= current ? "text-foreground" : "text-muted"}`}>
            {label}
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
  children: ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[13px] font-semibold">{label}</span>
      {children}
      {hint && <span className="text-[11.5px] text-muted">{hint}</span>}
    </label>
  );
}
