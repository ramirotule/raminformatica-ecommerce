import type { Metadata } from "next";
import Link from "next/link";
import { loadPublicBoard } from "@/lib/giveaway/load";
import { campaign, isDrawOver } from "../_prototipo/data";
import { Card, Eyebrow } from "../_prototipo/ui";

export const metadata: Metadata = {
  title: "Chances del sorteo",
  description:
    "Chances del sorteo del Motorola Razr 60 de RAM Informática. El tablero muestra participantes reales, sin nombres de ejemplo.",
};

export default async function RankingPage() {
  const finished = isDrawOver();
  const ranking = await loadPublicBoard();
  const max = ranking.reduce((top, row) => Math.max(top, row.chances), 0);

  return (
    <div className="mx-auto max-w-[720px] pb-12">
      <header className="mt-5 mb-5">
        <Eyebrow>Tablero</Eyebrow>
        <h1 className="text-[26px] leading-tight font-bold tracking-tight md:text-[30px]">
          Chances del {campaign.prize}
        </h1>
        <p className="text-[13.5px] text-muted">
          No es un podio: todas las chances entran al mismo sorteo · {campaign.drawLabel} · {campaign.drawChannel}
        </p>
      </header>

      {ranking.length === 0 ? (
        <Card className="text-center">
          <p className="mb-2 text-[28px]" aria-hidden>
            🎟️
          </p>
          <h2 className="mb-1 text-[18px] font-bold">Todavía no hay participantes</h2>
          <p className="mx-auto mb-4 max-w-[28rem] text-[14px] leading-snug text-body-text">
            {finished
              ? "No hay participaciones validadas para mostrar en este tablero."
              : "Cuando haya inscriptos validados, acá vas a ver sus chances reales: 1 por Instagram, 1 por TikTok y +1 por cada referido que nos sigue."}
          </p>
        </Card>
      ) : (
        <Card className="!p-2 md:!p-3">
          <ol>
            {ranking.map((row, index) => (
              <li key={`${row.alias}-${index}`} className="flex items-center gap-3 rounded-xl px-2.5 py-2.5">
                <span className="w-7 shrink-0 text-center text-[14px] font-bold text-muted tabular-nums">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold">{row.alias}</p>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-accent-soft">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${max > 0 ? (row.chances / max) * 100 : 0}%` }}
                    />
                  </div>
                </div>
                <span className="w-12 shrink-0 text-right text-[15px] font-bold tabular-nums">
                  {row.chances}
                </span>
              </li>
            ))}
          </ol>
        </Card>
      )}

      <p className="mt-4 text-[12px] leading-snug text-muted">
        Seguir en Instagram y en TikTok son 2 chances. Cada referido que nos sigue suma 1, sin tope.
        El premio es un {campaign.prize} ({campaign.prizeSpec}), el {campaign.drawLabel.toLowerCase()}, por YouTube en vivo.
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
