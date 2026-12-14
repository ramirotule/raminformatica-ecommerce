/**
 * Árbol de subcategorías: categoría > subcategoría > sub-subcategoría.
 * Funciones puras, usables en cliente y servidor.
 *
 * Los productos guardan el NOMBRE de la subcategoría (ram_products.subcategory),
 * así que todo el filtrado se hace por nombre. Los nombres de las hijas son
 * únicos dentro de la categoría (lo garantiza un índice en la base).
 */

export const SUBCATEGORY_SEPARATOR = " › ";
export const MAX_SUBCATEGORY_DEPTH = 2;

export type SubNode = {
  id: string;
  categoryId: string;
  parentId: string | null;
  name: string;
  sortOrder: number;
  active: boolean;
};

export type SubTreeNode<T extends SubNode = SubNode> = T & {
  depth: number;
  children: SubTreeNode<T>[];
};

const fold = (value: string) => value.trim().toLowerCase();

const bySort = (a: SubNode, b: SubNode) =>
  a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "es");

/** Árbol de una categoría, con hermanos ordenados por orden y nombre. */
export function buildSubcategoryTree<T extends SubNode>(
  subs: T[],
  categoryId: string,
  opts: { activeOnly?: boolean } = {},
): SubTreeNode<T>[] {
  const pool = subs.filter(
    (s) => s.categoryId === categoryId && (!opts.activeOnly || s.active),
  );
  const ids = new Set(pool.map((s) => s.id));
  const childrenOf = new Map<string | null, T[]>();
  for (const sub of pool) {
    // Un padre inactivo o inexistente deja huérfana a la hija: no se muestra.
    if (sub.parentId && !ids.has(sub.parentId)) continue;
    const key = sub.parentId ?? null;
    const list = childrenOf.get(key) ?? [];
    list.push(sub);
    childrenOf.set(key, list);
  }
  const build = (parentId: string | null, depth: number): SubTreeNode<T>[] =>
    (childrenOf.get(parentId) ?? [])
      .sort(bySort)
      .map((sub) => ({
        ...sub,
        depth,
        children: depth < MAX_SUBCATEGORY_DEPTH ? build(sub.id, depth + 1) : [],
      }));
  return build(null, 0);
}

/** Recorre el árbol en orden (padre antes que hijas). */
export function flattenTree<T extends SubNode>(
  nodes: SubTreeNode<T>[],
): SubTreeNode<T>[] {
  return nodes.flatMap((node) => [node, ...flattenTree(node.children)]);
}

/** "Almacenamiento › Discos Internos SSD". */
export function subcategoryPath(sub: SubNode, subs: SubNode[]): string {
  const byId = new Map(subs.map((s) => [s.id, s]));
  const parts = [sub.name];
  let current = sub.parentId ? byId.get(sub.parentId) : undefined;
  for (let i = 0; current && i < MAX_SUBCATEGORY_DEPTH; i++) {
    parts.unshift(current.name);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return parts.join(SUBCATEGORY_SEPARATOR);
}

/**
 * Opciones para un selector de producto: valor = nombre (lo que guarda el
 * producto), etiqueta = ruta completa. Si un padre y su hija se llaman igual
 * (ej. "Cables › Cables") queda solo la hija, que es la más específica.
 */
export function subcategoryChoices(
  subs: SubNode[],
  categoryId: string,
  opts: { activeOnly?: boolean } = { activeOnly: true },
): { value: string; label: string }[] {
  const flat = flattenTree(buildSubcategoryTree(subs, categoryId, opts));
  const byName = new Map<string, { value: string; label: string; depth: number }>();
  for (const node of flat) {
    const key = fold(node.name);
    const prev = byName.get(key);
    if (prev && prev.depth >= node.depth) continue;
    byName.set(key, {
      value: node.name,
      label: subcategoryPath(node, subs),
      depth: node.depth,
    });
  }
  // Mantiene el orden del árbol.
  const order = flat.map((n) => fold(n.name));
  return [...new Set(order)].map((key) => {
    const { value, label } = byName.get(key)!;
    return { value, label };
  });
}

/**
 * Nombres (en minúsculas) que matchean al elegir `name` en una categoría: el
 * propio nodo y todos sus descendientes. Así, al entrar a "Almacenamiento" se
 * ven también los productos de "Discos Internos SSD".
 */
export function subcategoryScopeNames(
  subs: SubNode[],
  categoryId: string,
  name: string,
): string[] {
  const target = fold(name);
  const pool = subs.filter((s) => s.categoryId === categoryId);
  const names = new Set<string>([target]);
  const queue = pool.filter((s) => fold(s.name) === target).map((s) => s.id);
  const seen = new Set(queue);
  while (queue.length) {
    const id = queue.shift()!;
    for (const child of pool) {
      if (child.parentId !== id || seen.has(child.id)) continue;
      seen.add(child.id);
      names.add(fold(child.name));
      queue.push(child.id);
    }
  }
  return [...names];
}

/** Ids del nodo elegido por nombre y de todos sus ancestros (para desplegar). */
export function subcategoryOpenIds(
  subs: SubNode[],
  categoryId: string,
  name: string,
): Set<string> {
  const target = fold(name);
  const pool = subs.filter((s) => s.categoryId === categoryId);
  const byId = new Map(pool.map((s) => [s.id, s]));
  const open = new Set<string>();
  for (const sub of pool) {
    if (fold(sub.name) !== target) continue;
    let current: SubNode | undefined = sub;
    for (let i = 0; current && i <= MAX_SUBCATEGORY_DEPTH; i++) {
      open.add(current.id);
      current = current.parentId ? byId.get(current.parentId) : undefined;
    }
  }
  return open;
}
