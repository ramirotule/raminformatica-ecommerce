import type { Metadata } from "next";
import { ReferidosLanding } from "./ReferidosLanding";

export const metadata: Metadata = {
  title: "Ayudanos a crecer — RAM Informatica",
  description:
    "Invitá a tus amigos a la comunidad de RAM Informática y participá por premios tecnológicos.",
};

export default async function ReferidosPage({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string }>;
}) {
  const { estado } = await searchParams;
  return <ReferidosLanding finished={estado === "finalizada"} />;
}
