import type { Metadata } from "next";
import Link from "next/link";
import { campaign, ranking } from "../_prototipo/data";
import { Card, Eyebrow, PrototypeBar } from "../_prototipo/ui";

export const metadata: Metadata = {
  title: "Ranking — Ayudanos a crecer — RAM Informatica",
};

// PROTOTIPO — ranking público (datos ficticios).
export default function RankingPage() {
  const max = ranking[0].approved;
  const podium = ranking.slice(0, 3);
  const order = [podium[1], podium[0], podium[2]];

  return (
    <div className="mx-auto max-w-[720px] pb-12">
      <PrototypeBar current="/referidos/ranking" />

      <header className="mt-5 mb-5">
        <Eyebrow>Ranking en vivo</Eyebrow>
        <h1 className="text-[26px] leading-tight font-bold tracking-tight md:text-[30px]">
          Ayudanos a crecer 🚀
        </h1>
        <p className="text-[13.5px] text-muted">
          Amigos validados por participante · Cierra el {campaign.endsAt} · Actualizado hace 2 min
        </p>
      </header>

      {/* PODIO */}
      <div className="mb-5 grid grid-cols-3 items-end gap-2 md:gap-3">
        {order.map((r) => {
          const h = r.position === 1 ? "pt-7 pb-5" : r.position === 2 ? "pt-5 pb-4" : "pt-4 pb-3";
          return (
            <div
              key={r.alias}
              className={`rounded-2xl border text-center ${h} ${
                r.position === 1 ? "border-primary bg-primary-softer" : "border-border bg-surface"
              }`}
            >
              <p className="text-[26px] leading-none">{["🥇", "🥈", "🥉"][r.position - 1]}</p>
              <p className="mt-2 truncate px-1 text-[14px] font-bold">{r.alias}</p>
              <p className="text-[22px] font-extrabold text-primary tabular-nums">{r.approved}</p>
              <p className="text-[11px] text-muted">amigos</p>
            </div>
          );
        })}
      </div>

      {/* TABLA */}
      <Card className="!p-2 md:!p-3">
        <ol>
          {ranking.map((r) => (
            <li
              key={r.alias}
              className={`flex items-center gap-3 rounded-xl px-2.5 py-2.5 ${
                r.isMe ? "bg-primary-softer ring-1 ring-primary" : ""
              }`}
            >
              <span className="w-7 shrink-0 text-center text-[14px] font-bold text-muted tabular-nums">
                {r.position}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-semibold">
                  {r.alias}
                  {r.isMe && <span className="ml-1.5 text-[11px] font-bold text-primary">VOS</span>}
                </p>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-accent-soft">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${(r.approved / max) * 100}%` }}
                  />
                </div>
              </div>
              <span className="w-10 shrink-0 text-right text-[15px] font-bold tabular-nums">
                {r.approved}
              </span>
            </li>
          ))}
        </ol>
        <p className="px-2.5 pt-2 pb-1 text-[12px] text-muted">… y 203 participantes más.</p>
      </Card>

      <p className="mt-4 text-[12px] leading-snug text-muted">
        Solo cuentan amigos nuevos que validaron su cuenta. Los puntos pueden
        ajustarse en la auditoría final si una cuenta deja de seguir o resulta
        falsa. Desempate: quien llegó primero a esa cantidad.
      </p>

      <div className="mt-5 flex flex-col gap-2 sm:flex-row">
        <Link
          href="/referidos#registro"
          className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-primary px-5 text-[15px] font-bold !text-white hover:bg-primary-dark hover:no-underline"
        >
          Quiero participar
        </Link>
        <Link
          href="/referidos/panel"
          className="inline-flex min-h-12 w-full items-center justify-center rounded-xl border border-border bg-surface px-5 text-[14px] font-semibold text-foreground hover:bg-accent-soft hover:no-underline"
        >
          Ver mi panel
        </Link>
      </div>
    </div>
  );
}
