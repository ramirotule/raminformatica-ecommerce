import type { SupabaseClient } from "@supabase/supabase-js";
import {
  ELIT_ROOT_CATEGORY,
  LEGACY_FLAT_SEPARATOR,
  type ElitTreeNode,
} from "./categories";

export const MIGRATION_TREE_HINT =
  "Falta correr scripts/migrations/20261214120000_subcategory_tree.sql en el SQL Editor de Supabase.";

type Row = { id: string; parent_id: string | null; name: string };

const fold = (value: string) => value.trim().toLowerCase();

export class SyncError extends Error {
  constructor(
    message: string,
    readonly status = 500,
  ) {
    super(message);
  }
}

/**
 * Crea INFORMATICA y el árbol de Elit debajo. No pisa orden ni "active" de lo
 * que ya existe y borra la lista plana de la primera versión.
 */
export async function syncElitTree(db: SupabaseClient, tree: ElitTreeNode[]) {
  const { error: catError } = await db.from("ram_categories").upsert(
    { id: ELIT_ROOT_CATEGORY.id, name: ELIT_ROOT_CATEGORY.name, active: true },
    { onConflict: "id", ignoreDuplicates: true },
  );
  if (catError) throw new SyncError(catError.message);

  const existingRes = await db
    .from("ram_subcategories")
    .select("id, parent_id, name")
    .eq("category_id", ELIT_ROOT_CATEGORY.id);
  if (existingRes.error) {
    const missing = /parent_id/.test(existingRes.error.message);
    throw new SyncError(
      missing ? MIGRATION_TREE_HINT : existingRes.error.message,
      missing ? 409 : 500,
    );
  }
  let existing = (existingRes.data ?? []) as Row[];

  const legacy = existing.filter(
    (row) => row.parent_id == null && row.name.includes(LEGACY_FLAT_SEPARATOR),
  );
  if (legacy.length > 0) {
    const { error } = await db
      .from("ram_subcategories")
      .delete()
      .in("id", legacy.map((row) => row.id));
    if (error) throw new SyncError(error.message);
    const gone = new Set(legacy.map((row) => row.id));
    existing = existing.filter((row) => !gone.has(row.id));
  }

  const parentIdByName = new Map<string, string>();
  for (const row of existing) {
    if (row.parent_id == null) parentIdByName.set(fold(row.name), row.id);
  }
  const newParents = tree.filter((node) => !parentIdByName.has(fold(node.name)));
  if (newParents.length > 0) {
    const { data, error } = await db
      .from("ram_subcategories")
      .insert(
        newParents.map((node) => ({
          category_id: ELIT_ROOT_CATEGORY.id,
          name: node.name,
          sort_order: tree.indexOf(node),
          active: true,
        })),
      )
      .select("id, name");
    if (error) throw new SyncError(error.message);
    for (const row of data ?? []) parentIdByName.set(fold(row.name), row.id);
  }

  const childKeys = new Set(
    existing
      .filter((row) => row.parent_id != null)
      .map((row) => `${row.parent_id}|${fold(row.name)}`),
  );
  const newChildren: Record<string, unknown>[] = [];
  for (const node of tree) {
    const parentId = parentIdByName.get(fold(node.name));
    if (!parentId) continue;
    node.children.forEach((leaf, index) => {
      if (childKeys.has(`${parentId}|${fold(leaf.name)}`)) return;
      newChildren.push({
        category_id: ELIT_ROOT_CATEGORY.id,
        parent_id: parentId,
        name: leaf.name,
        sort_order: index,
        active: true,
      });
    });
  }
  if (newChildren.length > 0) {
    const { error } = await db.from("ram_subcategories").insert(newChildren);
    if (error) throw new SyncError(error.message);
  }

  return {
    created: { categories: newParents.length, subcategories: newChildren.length },
    removedLegacyFlat: legacy.length,
  };
}
