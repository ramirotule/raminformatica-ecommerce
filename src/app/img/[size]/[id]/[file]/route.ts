/**
 * Imágenes de productos servidas desde nuestro dominio:
 *   /img/p/{id}/{codigo}.webp  grande (hasta 1200 px), para la ficha
 *   /img/m/{id}/{codigo}.webp  mediana (600 px), para tarjetas y miniaturas
 *
 * Las fotos del proveedor traen mucho blanco alrededor del producto (a veces
 * se ve al 45% del cuadro). Se recorta ese blanco y se deja un cuadrado con un
 * margen chico, así todos los productos se ven del mismo tamaño. Si la foto no
 * tiene fondo blanco uniforme, se entrega sin recortar.
 *
 * Lee la imagen del proveedor y la entrega con caché largo, así la URL pública
 * no delata de dónde sale. No acepta URLs: solo un id numérico y un código
 * alfanumérico, y el host de origen es fijo (no se puede usar como proxy
 * abierto). La extensión .webp también hace que `proxy.ts` no la procese.
 */
import sharp from "sharp";

const ORIGIN = "https://images.elit.com.ar/p";
const ID_RE = /^\d{1,9}$/;
/** Segmento de la URL -> lado en px del cuadrado entregado. */
const SIZES: Record<string, number> = { p: 1200, m: 600 };
/** Margen alrededor del producto, como fracción del lado mayor. */
const PADDING = 0.05;
/** Un píxel cuenta como "producto" si se aleja del blanco más que esto (0-255). */
const INK_THRESHOLD = 12;
/** Fracción del área original por debajo de la cual el recorte se descarta. */
const MIN_KEPT = 0.005;
const FILE_RE = /^([A-Za-z0-9_-]{1,40})\.webp$/;

// Navegador 1 día (si cambia el procesado se actualiza rápido); CDN 1 año.
const CACHE =
  "public, max-age=86400, s-maxage=31536000, stale-while-revalidate=86400";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ size: string; id: string; file: string }> },
) {
  const { size, id, file } = await params;
  const match = FILE_RE.exec(file);
  const side = Object.hasOwn(SIZES, size) ? SIZES[size] : undefined;
  if (!side || !ID_RE.test(id) || !match) {
    return new Response("Not found", { status: 404 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${ORIGIN}/${id}/i/${match[1]}_l.webp`, {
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

  // Siempre se parte de la versión grande para no perder nitidez al recortar.
  let body: ArrayBuffer | Uint8Array = data;
  try {
    body = await normalize(Buffer.from(data), side);
  } catch {
    // Ante cualquier problema de procesamiento se entrega la original.
  }

  return new Response(body as BodyInit, {
    headers: {
      "content-type": "image/webp",
      "cache-control": CACHE,
      "x-content-type-options": "nosniff",
    },
  });
}

/**
 * Recuadro que contiene al producto, sobre la imagen ya aplanada contra blanco.
 * Se calcula a mano (no con sharp.trim, que mira la transparencia original) y
 * se ignoran líneas con unos pocos píxeles sueltos.
 */
function contentBox(
  data: Buffer,
  width: number,
  height: number,
  channels: number,
) {
  const rows = new Uint32Array(height);
  const cols = new Uint32Array(width);
  const limit = 255 - INK_THRESHOLD;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * channels;
      if (data[i] < limit || data[i + 1] < limit || data[i + 2] < limit) {
        rows[y]++;
        cols[x]++;
      }
    }
  }
  const speck = Math.max(2, Math.round(Math.max(width, height) * 0.004));
  const first = (a: Uint32Array) => a.findIndex((v) => v > speck);
  const last = (a: Uint32Array) => {
    for (let i = a.length - 1; i >= 0; i--) if (a[i] > speck) return i;
    return -1;
  };
  const left = first(cols);
  const right = last(cols);
  const top = first(rows);
  const bottom = last(rows);
  if (left < 0 || top < 0 || right < left || bottom < top) return null;
  return { left, top, width: right - left + 1, height: bottom - top + 1 };
}

/** Recorta el blanco sobrante y devuelve un WebP cuadrado de `side` px. */
async function normalize(input: Buffer, side: number): Promise<Uint8Array> {
  const flat = () => sharp(input).flatten({ background: "#ffffff" });
  const raw = await flat().raw().toBuffer({ resolveWithObject: true });
  const box = contentBox(raw.data, raw.info.width, raw.info.height, raw.info.channels);

  const kept = box
    ? (box.width * box.height) / (raw.info.width * raw.info.height)
    : 0;
  // Foto casi vacía o sin producto reconocible: se usa entera.
  const source =
    box && kept >= MIN_KEPT ? await flat().extract(box).toBuffer() : await flat().toBuffer();

  const content = Math.round(side * (1 - 2 * PADDING));
  const fitted = await sharp(source)
    .resize({ width: content, height: content, fit: "inside" })
    .toBuffer({ resolveWithObject: true });
  const left = Math.floor((side - fitted.info.width) / 2);
  const top = Math.floor((side - fitted.info.height) / 2);
  return sharp(fitted.data)
    .extend({
      top,
      bottom: side - fitted.info.height - top,
      left,
      right: side - fitted.info.width - left,
      background: "#ffffff",
    })
    .webp({ quality: 85 })
    .toBuffer();
}
