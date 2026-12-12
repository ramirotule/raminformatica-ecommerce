import type { Metadata } from "next";
import { MarcasClient } from "./MarcasClient";
import { socialMetadata } from "@/lib/seo/site";

export const metadata: Metadata = socialMetadata({
  title: "Marcas",
  description:
    "Explorá las marcas del catálogo de RAM Informática y filtrá productos por marca.",
  canonical: "/marcas",
});

export default function MarcasPage() {
  return <MarcasClient />;
}
