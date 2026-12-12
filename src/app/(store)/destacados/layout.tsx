import type { Metadata } from "next";
import { socialMetadata } from "@/lib/seo/site";

export const metadata: Metadata = {
  ...socialMetadata({
    title: "Destacados",
    description:
      "Productos destacados de RAM Informática en Santa Rosa, La Pampa. Equipos elegidos por rendimiento, confiabilidad y precio.",
    canonical: "/destacados",
  }),
};

export default function DestacadosLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
