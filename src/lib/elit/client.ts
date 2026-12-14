/**
 * Cliente de la API de Elit (mayorista). Solo servidor.
 *
 * ATENCIÓN: la documentación de Elit está detrás del login de
 * https://www.elit.com.ar/mi-cuenta/integracion-api y no pudo verificarse.
 * Todo lo que dependa de la forma de la API (URL base, parámetros, nombres de
 * campos) está concentrado en este archivo y en `normalize` para ajustarlo en
 * un solo lugar cuando se confirme contra la documentación.
 */

export type ElitConfig = {
  baseUrl: string;
  userId: string;
  token: string;
  pageSize: number;
};

export type ElitProduct = {
  id: string;
  name: string;
  category: string;
  subcategory: string;
  brand: string;
  raw: Record<string, unknown>;
};

export function getElitConfig(): ElitConfig | null {
  const userId = process.env.ELIT_USER_ID?.trim();
  const token = process.env.ELIT_TOKEN?.trim();
  if (!userId || !token) return null;
  const baseUrl = (
    process.env.ELIT_API_BASE_URL?.trim() || "https://clientes.elit.com.ar/v1/api"
  ).replace(/\/+$/, "");
  const pageSize = Number(process.env.ELIT_PAGE_SIZE) || 500;
  return { baseUrl, userId, token, pageSize };
}

function text(value: unknown): string {
  return typeof value === "string" || typeof value === "number"
    ? String(value).trim()
    : "";
}

function pick(row: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const value = text(row[key]);
    if (value) return value;
  }
  return "";
}

/** Mapea una fila de Elit a nuestro formato. Ajustar nombres de campo acá. */
export function normalize(row: Record<string, unknown>): ElitProduct {
  return {
    id: pick(row, ["id", "codigo_producto", "codigo_alfa"]),
    name: pick(row, ["nombre", "name"]),
    category: pick(row, ["categoria", "category"]),
    subcategory: pick(row, ["sub_categoria", "subcategoria", "subcategory"]),
    brand: pick(row, ["marca", "brand"]),
    raw: row,
  };
}

function extractRows(body: unknown): Record<string, unknown>[] {
  if (Array.isArray(body)) return body as Record<string, unknown>[];
  if (body && typeof body === "object") {
    const obj = body as Record<string, unknown>;
    for (const key of ["resultado", "data", "productos", "items", "results"]) {
      if (Array.isArray(obj[key])) return obj[key] as Record<string, unknown>[];
    }
  }
  return [];
}

export class ElitApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

async function fetchPage(
  config: ElitConfig,
  offset: number,
): Promise<Record<string, unknown>[]> {
  // Verificado contra el servidor: /productos es POST y las credenciales van
  // en el body JSON (en la query las ignora). limit/offset en la query es una
  // suposición que falta confirmar con la documentación.
  const url = new URL(`${config.baseUrl}/productos`);
  url.searchParams.set("limit", String(config.pageSize));
  url.searchParams.set("offset", String(offset));

  const res = await fetch(url, {
    method: "POST",
    cache: "no-store",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({
      user_id: Number(config.userId) || config.userId,
      token: config.token,
    }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) {
    // El mensaje de Elit no incluye credenciales; se muestra para diagnosticar.
    let detail = "";
    try {
      const body = (await res.json()) as { message?: unknown };
      if (typeof body.message === "string") detail = `: ${body.message}`;
    } catch {
      // sin cuerpo JSON
    }
    throw new ElitApiError(`Elit respondió ${res.status}${detail}`, res.status);
  }
  return extractRows(await res.json());
}

/** Recorre todo el listado de productos de Elit paginando. */
export async function fetchAllElitProducts(
  config: ElitConfig,
  maxPages = 200,
): Promise<ElitProduct[]> {
  const out: ElitProduct[] = [];
  for (let page = 0; page < maxPages; page++) {
    const rows = await fetchPage(config, page * config.pageSize);
    out.push(...rows.map(normalize));
    if (rows.length < config.pageSize) break;
  }
  return out;
}
