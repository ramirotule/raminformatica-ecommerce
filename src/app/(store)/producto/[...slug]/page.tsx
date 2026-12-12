"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ColorSwatches } from "@/components/ColorSwatches";
import { ProductCard } from "@/components/ProductCard";
import { ProductGallery } from "@/components/ProductGallery";
import { QuantitySelector } from "@/components/QuantitySelector";
import { ShareButton } from "@/components/ShareButton";
import { ArsPrice } from "@/components/ArsPrice";
import { FinancingSimulator } from "@/components/FinancingSimulator";
import { SantaSleighFlight } from "@/components/holiday/SantaSleighFlight";
import { useHolidayTheme } from "@/components/holiday/HolidayProvider";
import { productMeta, starsFor } from "@/lib/format";
import { trackEvent } from "@/lib/analytics";
import { toRichTextHtml } from "@/lib/rich-text";
import {
  getRelatedProducts,
  productHref,
  productImages,
  productSpecs,
  reviewsData,
} from "@/lib/products";
import { useCurrency } from "@/hooks/useCurrency";
import { useCartStore } from "@/store/cart-store";
import { useCatalogStore } from "@/store/catalog-store";
import { useCategoriesStore } from "@/store/categories-store";
import { useCheckoutStore } from "@/store/checkout-store";

/**
 * Rutas soportadas:
 * - /producto/macbooks/173  (canónica)
 * - /producto/173           (legacy → redirect)
 */
export default function ProductoPage() {
  const params = useParams<{ slug?: string[] }>();
  const router = useRouter();
  const slug = useMemo(
    () => (Array.isArray(params.slug) ? params.slug : []),
    [params.slug],
  );

  const categoriaFromUrl = slug.length >= 2 ? slug[0] : null;
  const idFromUrl = slug.length >= 2 ? slug[1] : slug[0];

  const { formatPrice } = useCurrency();
  const products = useCatalogStore((s) => s.products);
  const hydrated = useCatalogStore((s) => s.hydrated);
  const categories = useCategoriesStore((s) => s.categories);
  const product = products.find((p) => p.id === Number(idFromUrl));
  const [qty, setQty] = useState(1);
  const [simulatorOpen, setSimulatorOpen] = useState(false);
  const [sleighRun, setSleighRun] = useState(0);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const { enabled: holiday } = useHolidayTheme();
  const addItem = useCartStore((s) => s.addItem);
  const resetCheckout = useCheckoutStore((s) => s.resetCheckout);

  useEffect(() => {
    if (!hydrated || !product) return;
    const canonical = productHref(product);
    // Legacy /producto/173 o categoría incorrecta
    if (slug.length === 1 || categoriaFromUrl !== product.category) {
      router.replace(canonical);
    }
  }, [hydrated, product, slug.length, categoriaFromUrl, router]);

  if (!hydrated) {
    return (
      <div className="py-16 text-center text-sm text-muted">Cargando…</div>
    );
  }

  if (!product) {
    return (
      <div className="py-16 text-center">
        <p className="mb-4 text-muted">Producto no encontrado.</p>
        <Link href="/catalogo" className="font-semibold">
          Volver al catálogo
        </Link>
      </div>
    );
  }

  // Mientras redirige legacy / categoría incorrecta
  if (slug.length === 1 || categoriaFromUrl !== product.category) {
    return (
      <div className="py-16 text-center text-sm text-muted">Redirigiendo…</div>
    );
  }

  const meta = productMeta(product, formatPrice);
  const related = getRelatedProducts(product, 4, products);
  const descriptionHtml = toRichTextHtml(product.description);
  const categoryName =
    categories.find((c) => c.id === product.category)?.name ??
    meta.categoryLabel ??
    product.category;

  const isTester = product.tags?.some((tag) => tag.toLowerCase() === "tester") ?? false;
  const warranty = isTester ? "1 mes" : "6 meses";
  const isCelularCategory = product.category.toLowerCase() === "celulares";
  const isNotebookCategory =
    product.category.toLowerCase() === "notebooks" ||
    product.category.toLowerCase() === "macbooks";
  const sharedSpecs = productSpecs.filter((s) => {
    if (s.k === "Garantía") return false;
    if (!isCelularCategory && (s.k === "Pantalla" || s.k === "Batería")) return false;
    return true;
  });
  const notebookSpecs = isNotebookCategory
    ? [
        ...(product.screenSize
          ? [{ k: "Tamaño de Pantalla", v: product.screenSize }]
          : []),
        ...(product.ram ? [{ k: "Memoria RAM", v: product.ram }] : []),
        ...(product.storage
          ? [{ k: "Disco Rígido / Almacenamiento", v: product.storage }]
          : []),
        ...(product.gpu
          ? [{ k: "Placa de Video Aceleradora", v: product.gpu }]
          : []),
        ...(product.usageType ? [{ k: "Tipo", v: product.usageType }] : []),
        ...(product.operatingSystem
          ? [{ k: "Sistema Operativo", v: product.operatingSystem }]
          : []),
        ...(product.processor ? [{ k: "Procesador", v: product.processor }] : []),
      ]
    : [];
  const specs = [
    ...(isNotebookCategory
      ? notebookSpecs
      : [
          ...(product.ram ? [{ k: "Memoria RAM", v: product.ram }] : []),
          ...(product.storage ? [{ k: "Almacenamiento", v: product.storage }] : []),
        ]),
    ...(product.colors?.length
      ? [{ k: "Colores", v: product.colors.join(" · ") }]
      : []),
    ...sharedSpecs,
    { k: "Garantía", v: warranty },
  ];

  const onAddToCart = () => {
    trackEvent("add_to_cart", {
      product_id: product.id,
      product_name: product.name,
      category: product.category,
      quantity: qty,
      unit_price: product.price,
    });
    void addItem(product.id, qty);
    if (holiday) setSleighRun((run) => run + 1);
  };
  const onBuyNow = () => {
    trackEvent("buy_now_click", {
      product_id: product.id,
      product_name: product.name,
      category: product.category,
      quantity: qty,
      unit_price: product.price,
    });
    void addItem(product.id, qty).then(() => {
      resetCheckout();
      router.push("/checkout");
    });
  };

  return (
    <>
      <div className="pt-5 text-[13px] text-muted-soft">
        <Link href="/" className="text-muted-soft">
          Inicio
        </Link>{" "}
        /{" "}
        <Link href="/catalogo" className="text-muted-soft">
          Catálogo
        </Link>{" "}
        /{" "}
        <Link
          href={`/catalogo?categoria=${encodeURIComponent(product.category)}`}
          className="text-muted-soft"
        >
          {categoryName}
        </Link>{" "}
        / <span className="text-foreground">{product.name}</span>
      </div>

      <div className="grid grid-cols-1 gap-12 py-6 lg:grid-cols-[1fr_minmax(520px,580px)]">
        <div>
          <ProductGallery product={product} />
        </div>

        <div>
          <div className="mb-2 text-xs font-bold tracking-wide text-primary uppercase">
            {meta.categoryLabel}
          </div>
          <div className="mb-2.5 flex items-center gap-3">
            <h1 className="text-[27px] leading-tight font-bold tracking-tight">
              {product.name}
            </h1>
            {product.tags?.some((tag) => tag.toLowerCase() === "tester") && (
              <span className="inline-block rounded-full bg-accent-soft px-2.5 py-1 text-[11px] font-semibold text-muted">
                TESTER
              </span>
            )}
          </div>
          <div className="mb-[18px] text-sm text-muted">
            {meta.stars} · {product.reviews} reseñas
          </div>

          {(product.ram || product.storage) && (
            <div className="mb-5 flex flex-wrap gap-2 text-[13px]">
              {product.ram && (
                <span className="rounded-lg border border-border bg-accent-soft px-2.5 py-1 font-semibold text-foreground">
                  RAM {product.ram}
                </span>
              )}
              {product.storage && (
                <span className="rounded-lg border border-border bg-accent-soft px-2.5 py-1 font-semibold text-foreground">
                  {product.storage}
                </span>
              )}
            </div>
          )}

          <div className="flex items-baseline gap-3">
            <div className="text-[30px] font-bold">{meta.fmtPrice}</div>
            {meta.fmtOldPrice && (
              <>
                <div className="text-base text-muted-soft line-through">
                  {meta.fmtOldPrice}
                </div>
                <div className="text-[13px] font-bold text-sale">
                  -{meta.discountPct}%
                </div>
              </>
            )}
          </div>
          <ArsPrice amount={product.price} className="mb-1.5 text-sm" />
          <div className="mb-[22px] flex flex-wrap items-center gap-2">
            <div
              className={`inline-block rounded-[7px] px-3 py-1.5 text-[12.5px] font-bold ${
                meta.inStock
                  ? "bg-success-soft text-success"
                  : "bg-danger-soft text-sale"
              }`}
            >
              {meta.label}
            </div>
          </div>
          <div className="mb-[22px] h-px bg-border" />

          {meta.inStock ? (
            <>
              <div className="mb-4 flex flex-nowrap items-center gap-4">
                <QuantitySelector
                  value={qty}
                  onDec={() => setQty((q) => Math.max(1, q - 1))}
                  onInc={() => setQty((q) => q + 1)}
                />
                {product.colors?.length > 0 && (
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <span className="shrink-0 text-[11px] font-bold tracking-wide text-muted uppercase">
                      Colores
                    </span>
                    <ColorSwatches
                      colors={product.colors}
                      size="md"
                      showLabels
                      className="min-w-0"
                    />
                  </div>
                )}
              </div>
              <div className="mb-3.5 flex flex-wrap items-center gap-3">
                <button
                  ref={addButtonRef}
                  type="button"
                  onClick={onAddToCart}
                  className="cursor-pointer rounded-[9px] border-none bg-primary-soft px-5 py-3 text-[14px] font-bold text-primary-dark"
                >
                  Agregar al carrito
                </button>
                <button
                  type="button"
                  onClick={onBuyNow}
                  className="cursor-pointer rounded-[9px] border-none bg-primary px-5 py-3 text-[14px] font-bold text-white"
                >
                  Comprar ahora
                </button>
                <button
                  type="button"
                  onClick={() => {
                    trackEvent("simulator_open_from_product", {
                      product_id: product.id,
                      product_name: product.name,
                      category: product.category,
                    });
                    setSimulatorOpen(true);
                  }}
                  className="shrink-0 rounded-[9px] border border-primary bg-surface px-5 py-3 text-[14px] font-bold text-primary no-underline hover:!no-underline"
                >
                  Pagalo en cuotas
                </button>
                <ShareButton title={product.name} className="shrink-0" />
              </div>
            </>
          ) : (
            <>
              {product.colors?.length > 0 && (
                <div className="mb-4 flex flex-nowrap items-center gap-2.5">
                  <span className="shrink-0 text-[11px] font-bold tracking-wide text-muted uppercase">
                    Colores
                  </span>
                  <ColorSwatches colors={product.colors} size="md" showLabels />
                </div>
              )}
              <div className="mb-3.5">
                <ShareButton title={product.name} />
              </div>
            </>
          )}
          <div className="text-[12.5px] text-muted">
            Envío a todo el país · Garantía oficial {warranty}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-12 py-7 lg:grid-cols-[1fr_minmax(520px,580px)]">
        <div>
          <h3 className="mb-3 text-base font-bold">Descripción</h3>
          <div
            className="rich-description mb-6 text-[14.5px] leading-relaxed text-body-text"
            dangerouslySetInnerHTML={{ __html: descriptionHtml }}
          />
          <h3 className="mb-3 text-base font-bold">Especificaciones</h3>
          <div className="overflow-hidden rounded-[10px] border border-border">
            {specs.map((s, i) => (
              <div
                key={`${s.k}-${i}`}
                className={`flex px-4 py-3 text-[13.5px] ${
                  i < specs.length - 1 ? "border-b border-border-soft" : ""
                }`}
              >
                <div className="w-40 shrink-0 text-muted">{s.k}</div>
                <div className="font-medium">{s.v}</div>
              </div>
            ))}
          </div>
        </div>
        <div />
      </div>

      <div className="py-3 pb-10">
        <h3 className="mb-4 text-base font-bold">Reseñas de clientes</h3>
        <div className="flex max-w-[640px] flex-col gap-4">
          {reviewsData.map((r) => (
            <div
              key={r.name}
              className="rounded-[10px] border border-border p-4"
            >
              <div className="mb-1.5 flex justify-between">
                <div className="text-[13.5px] font-bold">{r.name}</div>
                <div className="text-xs text-muted-soft">{r.date}</div>
              </div>
              <div className="mb-2 text-[13px] text-success">
                {starsFor(r.rating)}
              </div>
              <div className="text-[13.5px] leading-relaxed text-body-text">
                {r.text}
              </div>
            </div>
          ))}
        </div>
      </div>

      {related.length > 0 && (
        <div className="border-t border-border py-2 pb-14">
          <h3 className="mt-8 mb-[18px] text-lg font-bold">
            También te puede interesar
          </h3>
          <div
            className={`grid grid-cols-2 gap-[18px] lg:grid-cols-4 ${
              holiday ? "pt-3 pr-1" : ""
            }`}
          >
            {related.map((p) => (
              <ProductCard key={p.id} product={p} variant="compact" />
            ))}
          </div>
        </div>
      )}

      {holiday && sleighRun > 0 && (
        <SantaSleighFlight
          key={sleighRun}
          originRef={addButtonRef}
          imageUrl={productImages(product)[0] ?? null}
        />
      )}

      {simulatorOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Simulador de financiación"
          onClick={() => setSimulatorOpen(false)}
          className="fixed inset-0 z-[95] flex items-start justify-center overflow-y-auto bg-black/55 p-4 md:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative my-4 w-full max-w-[1120px] rounded-2xl border border-border bg-background p-4 shadow-2xl md:my-8 md:p-6"
          >
            <button
              type="button"
              onClick={() => setSimulatorOpen(false)}
              aria-label="Cerrar simulador"
              className="absolute top-3 right-3 z-10 rounded-md border-none bg-transparent px-2 py-1 text-2xl leading-none text-muted"
            >
              ×
            </button>
            <div className="mb-3 pr-8 text-lg font-bold">Simulador de financiación</div>
            <FinancingSimulator initialProductId={String(product.id)} showHeader={false} />
          </div>
        </div>
      )}
    </>
  );
}
