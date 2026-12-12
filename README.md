# RAM Informatica Ecommerce

Tienda online de RAM Informatica (Santa Rosa, La Pampa) — Next.js + Supabase.

## Stack

- Next.js 16 (App Router) + Tailwind CSS v4
- Supabase (Auth, Postgres, Storage)
- Zustand (estado cliente; carrito sincronizado con usuario)

## Setup

```bash
cd web   # si clonás el monorepo desde la raíz del proyecto local
npm install
cp .env.example .env.local
# Completá las variables de Supabase
npm run dev
```

La app corre en `http://localhost:3000` (u otro puerto si está ocupado).

## Variables de entorno

Ver `.env.example`:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (opcional, solo servidor)
- `DATABASE_URL` / `DIRECT_URL` (opcional)
- `NEXT_PUBLIC_UMAMI_WEBSITE_ID` (opcional, activa analytics de Umami)
- `NEXT_PUBLIC_UMAMI_SCRIPT_URL` (opcional, por defecto `https://cloud.umami.is/script.js`)
- `NEXT_PUBLIC_CHRISTMAS_THEME` (opcional). Vacío: la vidriera se decora del 1 de diciembre al 6 de enero (hora Argentina). `1`/`true`/`on` lo enciende; `0`/`false`/`off` lo apaga. El mismo corte está en `CHRISTMAS_THEME_ENABLED` dentro de `src/config/seasonal.ts`. `/admin` no se decora.
- `SUPPLIER_INGEST_SECRET` (opcional, solo servidor). Si está definido, `POST /api/admin/supplier-prices/ingest` y `GET /api/admin/supplier-prices` aceptan `Authorization: Bearer <secreto>` además de la sesión admin. No lo expongas en el cliente ni uses el prefijo `NEXT_PUBLIC_`.

## Precios proveedores

En el admin, **Precios Proveedores** compara listas mayoristas de WhatsApp. El precio de venta es `round_to_nearest_5((costo / 0.87) + 30)` en USD. Sellado, CPO, open box, activado, resellado, usado, tester y réplica quedan en grupos separados.

Para una base que ya existe, ejecutá en el SQL editor de Supabase:

`scripts/migrations/20261212040100_supplier_prices.sql`

Ese archivo también está incluido al final de `scripts/ram-schema.sql`.

Ingesta diaria (sesión admin o Bearer):

```bash
curl -X POST "$NEXT_PUBLIC_SITE_URL/api/admin/supplier-prices/ingest" \
  -H "Authorization: Bearer $SUPPLIER_INGEST_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"supplier_name":"Gm imports","list_date":"2026-12-12","raw_text":"...","dry_run":true}'
```

`sync_catalog: true` actualiza costo, precio RAM y stock solo de productos **sellados** que coinciden por modelo normalizado. Con `dry_run: true` no escribe. No borra productos ni pisa ítems sin match. `match_conditions` puede ampliar las condiciones, por defecto `["sellado"]`.

Sincronizar el catálogo con el sellado más barato de las listas activas (sin pegar una lista nueva):

```bash
curl -X POST "$NEXT_PUBLIC_SITE_URL/api/admin/supplier-prices/sync-catalog" \
  -H "Authorization: Bearer $SUPPLIER_INGEST_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"dry_run":true,"only_active_lists":true}'
```

Si `dry_run` se omite, la respuesta es solo la vista previa. `dry_run: false` escribe costo, precio y stock en `ram_products` y deja el registro en `supplier_sync_log`. En el admin, **Sincronizar precios del catálogo** muestra esa vista previa y pide confirmación.

`POST /api/admin/supplier-prices/create-draft` con `{ "normalized_key": "..." }` crea un producto **inactivo** (`active: false`, stock 0, sin foto ni descripción) a partir del sellado más barato. No se publica en la vidriera hasta que alguien lo active en Productos.

El parser deja la RAM como `24GB RAM` y no mezcla generaciones (`Gen 2` y `Gen 3` quedan en claves distintas, incluido Ray-Ban Meta con armazón). Hay que reimportar una lista vieja para separar generaciones que ya se guardaron juntas.

## Scripts

- `npm run dev` — desarrollo
- `npm run build` — build de producción
- `npm run start` — servir build

## Admin

Rutas bajo `/admin`. Requiere usuario de Supabase Auth con `app_metadata.ram_role = "admin"`.
