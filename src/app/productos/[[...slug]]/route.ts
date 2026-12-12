import { NextResponse } from "next/server";
import {
  fetchPublicCatalog,
  resolveLegacyProductDestination,
} from "@/lib/catalog/public";

export const dynamic = "force-dynamic";

async function redirectLegacy(
  request: Request,
  segments: string[] | undefined,
) {
  let destination = "/catalogo";
  try {
    const catalog = await fetchPublicCatalog();
    destination = resolveLegacyProductDestination(
      segments ?? [],
      catalog.products,
      catalog.categories,
    );
  } catch (error) {
    console.error("legacy /productos", error);
  }
  return NextResponse.redirect(new URL(destination, request.url), 301);
}

export async function GET(
  request: Request,
  context: { params: Promise<{ slug?: string[] }> },
) {
  const { slug } = await context.params;
  return redirectLegacy(request, slug);
}

export async function HEAD(
  request: Request,
  context: { params: Promise<{ slug?: string[] }> },
) {
  const { slug } = await context.params;
  return redirectLegacy(request, slug);
}
