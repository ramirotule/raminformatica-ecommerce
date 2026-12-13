import type { Metadata } from "next";
import { InvitadoClient } from "./InvitadoClient";

export const metadata: Metadata = {
  title: "Te invitaron",
  description:
    "Seguí a RAM Informática en Instagram y TikTok y sumale una chance a quien te invitó para el sorteo del Motorola Razr 60.",
};

// PROTOTIPO — landing del amigo invitado. En el MVP el código se resuelve contra la base.
export default async function InvitadoPage({
  params,
  searchParams,
}: {
  params: Promise<{ codigo: string }>;
  searchParams: Promise<{ estado?: string }>;
}) {
  const { codigo } = await params;
  const { estado } = await searchParams;
  const valid = codigo === "juan123";
  return (
    <InvitadoClient
      code={codigo}
      inviter={valid ? "Ramiro" : null}
      finished={estado === "finalizada"}
    />
  );
}
