import type { ElitProduct } from "./client";

/** Categoría raíz de la tienda bajo la que cuelga todo el árbol de Elit. */
export const ELIT_ROOT_CATEGORY = { id: "informatica", name: "INFORMATICA" } as const;

/** Nombre que usaba la primera versión (lista plana "Categoría › Subcategoría"). */
export const LEGACY_FLAT_SEPARATOR = " › ";

/** `name` es el nombre en la tienda; `elitName` el original de Elit (difiere si se calificó). */
export type ElitTreeLeaf = { name: string; elitName: string };
export type ElitTreeNode = { name: string; children: ElitTreeLeaf[] };

const fold = (value: string) => value.trim().toLowerCase();

/**
 * Árbol de Elit: INFORMATICA > categoría de Elit > subcategoría de Elit.
 *
 * Los productos guardan solo el nombre de la hoja, así que cada nombre de hoja
 * tiene que ser único dentro de INFORMATICA. Si una hoja se llama igual que
 * otra hoja (o que otra categoría de Elit), se califica: "Otros (Audio)".
 */
export function buildElitTree(products: ElitProduct[]): ElitTreeNode[] {
  const raw = new Map<string, Set<string>>();
  for (const product of products) {
    if (!product.category) continue;
    const children = raw.get(product.category) ?? new Set<string>();
    if (product.subcategory) children.add(product.subcategory);
    raw.set(product.category, children);
  }

  const parents = [...raw.keys()].sort((a, b) => a.localeCompare(b, "es"));
  const usedByLeaves = new Set<string>();
  const tree: ElitTreeNode[] = [];

  for (const parent of parents) {
    const leaves = [...raw.get(parent)!].sort((a, b) => a.localeCompare(b, "es"));
    const children = leaves.map((leaf) => {
      // Igual que su propio padre ("Cables › Cables") no es ambiguo.
      const clashesParent = parents.some(
        (other) => other !== parent && fold(other) === fold(leaf),
      );
      let name = leaf;
      if (clashesParent || usedByLeaves.has(fold(name))) {
        name = `${leaf} (${parent})`;
      }
      usedByLeaves.add(fold(name));
      return { name, elitName: leaf };
    });
    tree.push({ name: parent, children });
  }
  return tree;
}

/** Nombre de la hoja en la tienda para (categoría, subcategoría) de Elit. */
export function elitLeafLookup(tree: ElitTreeNode[]) {
  const map = new Map<string, string>();
  for (const node of tree) {
    for (const leaf of node.children) {
      map.set(`${node.name}|${leaf.elitName}`, leaf.name);
    }
  }
  return (category: string, subcategory: string) =>
    map.get(`${category}|${subcategory}`) ?? "";
}

export function countTree(tree: ElitTreeNode[]) {
  return {
    categories: tree.length,
    subcategories: tree.reduce((sum, node) => sum + node.children.length, 0),
  };
}
