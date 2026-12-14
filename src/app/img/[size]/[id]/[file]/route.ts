/**
 * Imágenes de productos servidas desde nuestro dominio:
 *   /img/p/{id}/{codigo}.webp  grande (1500 px)
 *   /img/m/{id}/{codigo}.webp  mediana (500 px), para tarjetas y miniaturas
 *
 * Lee la imagen del proveedor y la entrega con caché largo, así la URL pública
 * no delata de dónde sale. No acepta URLs: solo un id numérico y un código
 * alfanumérico, y el host de origen es fijo (no se puede usar como proxy
 * abierto). La extensión .webp también hace que `proxy.ts` no la procese.
 */
const ORIGIN = "https://images.elit.com.ar/p";
const ID_RE = /^\d{1,9}$/;
/** Segmento de la URL -> sufijo de tamaño del origen. */
const SIZES: Record<string, string> = { p: "l", m: "m" };
const FILE_RE = /^([A-Za-z0-9_-]{1,40})\.webp$/;

const LONG_CACHE =
  "public, max-age=31536000, s-maxage=31536000, stale-while-revalidate=86400, immutable";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ size: string; id: string; file: string }> },
) {
  const { size, id, file } = await params;
  const match = FILE_RE.exec(file);
  const suffix = Object.hasOwn(SIZES, size) ? SIZES[size] : undefined;
  if (!suffix || !ID_RE.test(id) || !match) {
    return new Response("Not found", { status: 404 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${ORIGIN}/${id}/i/${match[1]}_${suffix}.webp`, {
      // Caché de datos de Next: una sola descarga por imagen.
      next: { revalidate: 60 * 60 * 24 * 7 },
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    return new Response("Bad gateway", {
      status: 502,
      headers: { "cache-control": "no-store" },
    });
  }
  if (!upstream.ok) {
    return new Response("Not found", {
      status: 404,
      headers: { "cache-control": "public, max-age=300" },
    });
  }

  const data = await upstream.arrayBuffer();
  // El origen la entrega como application/octet-stream: se valida que sea WebP
  // (RIFF....WEBP) y se declara el tipo correcto.
  const head = new Uint8Array(data.slice(0, 12));
  const isWebp =
    head.length === 12 &&
    String.fromCharCode(...head.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...head.slice(8, 12)) === "WEBP";
  if (!isWebp) {
    return new Response("Not found", {
      status: 404,
      headers: { "cache-control": "public, max-age=300" },
    });
  }

  return new Response(data, {
    headers: {
      "content-type": "image/webp",
      "cache-control": LONG_CACHE,
      "x-content-type-options": "nosniff",
    },
  });
}
