import Link from "next/link";

export default function NotFound() {
  return (
    <div className="py-16 text-center">
      <h1 className="mb-3 text-2xl font-bold">No encontramos esa página</h1>
      <p className="mb-6 text-muted">
        El producto o la sección que buscás no existe o ya no está publicado.
      </p>
      <Link href="/catalogo" className="font-semibold">
        Volver al catálogo
      </Link>
    </div>
  );
}
