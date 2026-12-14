/**
 * Fotos servidas por src/app/img (rutas propias, ej. /img/p/18428/iUt15.webp).
 * Se muestran con <img> directo: el optimizador de next/image de Vercel
 * rechaza estas rutas con 400, y la ruta ya entrega WebP con caché largo.
 */
export const isOwnImage = (src: string | null | undefined): src is string =>
  !!src && src.startsWith("/img/");

/** Versión mediana (500 px) para tarjetas y miniaturas; el resto queda igual. */
export function mediumImage(src: string): string {
  return src.startsWith("/img/p/") ? `/img/m/${src.slice("/img/p/".length)}` : src;
}
