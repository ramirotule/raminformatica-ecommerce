import type { Metadata } from "next";
import { socialMetadata } from "@/lib/seo/site";

export const metadata: Metadata = socialMetadata({
  title: "Simulador de cuotas",
  description:
    "Simulá cuotas de tecnología en RAM Informática, Santa Rosa, La Pampa. Calculá el costo de cada plan antes de comprar.",
  canonical: "/simulador",
});

export default function SimuladorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
