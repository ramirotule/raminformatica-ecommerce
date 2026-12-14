"use client";

import { useMemo, useState } from "react";
import { AdminFormModal } from "@/components/admin/AdminFormModal";
import { useDialog } from "@/components/DialogProvider";
import { buildSubcategoryTree, flattenTree } from "@/lib/catalog/subcategory-tree";
import type { Category } from "@/store/categories-store";
import { useSubcategoriesStore } from "@/store/subcategories-store";

const inputClass =
  "w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary";

type Props = {
  category: Category | null;
  onClose: () => void;
};

export function SubcategoriesModal({ category, onClose }: Props) {
  const { confirm, notice } = useDialog();
  const all = useSubcategoriesStore((s) => s.subcategories);
  const add = useSubcategoriesStore((s) => s.addSubcategory);
  const update = useSubcategoriesStore((s) => s.updateSubcategory);
  const remove = useSubcategoriesStore((s) => s.deleteSubcategory);

  const [name, setName] = useState("");
  /** Si hay padre, la nueva subcategoría se crea dentro de él (nivel 3). */
  const [parentId, setParentId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");

  const list = useMemo(
    () =>
      category ? flattenTree(buildSubcategoryTree(all, category.id)) : [],
    [all, category],
  );
  const parent = parentId ? (list.find((s) => s.id === parentId) ?? null) : null;

  const fail = (err: unknown) =>
    void notice({
      title: "No se pudo guardar",
      message: err instanceof Error ? err.message : "Error",
    });

  const onAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!category || !name.trim()) return;
    try {
      const siblings = list.filter((s) => (s.parentId ?? null) === parentId);
      await add({
        categoryId: category.id,
        parentId,
        name,
        sortOrder: (siblings.at(-1)?.sortOrder ?? 0) + 1,
      });
      setName("");
    } catch (err) {
      fail(err);
    }
  };

  const onRename = async (id: string) => {
    if (!editName.trim()) return;
    try {
      await update(id, { name: editName });
      setEditingId(null);
    } catch (err) {
      fail(err);
    }
  };

  return (
    <AdminFormModal
      open={category != null}
      title={`Subcategorías de ${category?.name ?? ""}`}
      onClose={onClose}
      onSubmit={onAdd}
      maxWidth="lg"
    >
      {parent && (
        <div className="mb-2 flex items-center justify-between rounded-lg bg-accent-soft px-3 py-2 text-[13px]">
          <span>
            Agregando dentro de <b>{parent.name}</b>
          </span>
          <button
            type="button"
            onClick={() => setParentId(null)}
            className="cursor-pointer border-none bg-transparent text-xs font-semibold underline"
          >
            Cancelar
          </button>
        </div>
      )}
      <div className="flex gap-2">
        <input
          className={inputClass}
          placeholder={
            parent
              ? `Nueva sub-subcategoría de ${parent.name}`
              : "Nueva subcategoría (ej. Gamer)"
          }
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button
          type="submit"
          className="cursor-pointer rounded-lg border-none bg-primary px-4 py-2.5 text-sm font-bold whitespace-nowrap !text-white"
        >
          Agregar
        </button>
      </div>

      <ul className="mt-4 divide-y divide-border-soft rounded-lg border border-border">
        {list.length === 0 && (
          <li className="px-3 py-3 text-sm text-muted">
            Esta categoría todavía no tiene subcategorías.
          </li>
        )}
        {list.map((s) => (
          <li
            key={s.id}
            className="flex items-center gap-2 px-3 py-2 text-sm"
            style={{ paddingLeft: `${12 + s.depth * 24}px` }}
          >
            {s.depth > 0 && <span className="text-muted">↳</span>}
            {editingId === s.id ? (
              <>
                <input
                  className={inputClass}
                  value={editName}
                  autoFocus
                  onChange={(e) => setEditName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void onRename(s.id);
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => void onRename(s.id)}
                  className="cursor-pointer rounded-lg border-none bg-primary px-3 py-2 text-xs font-bold !text-white"
                >
                  Guardar
                </button>
                <button
                  type="button"
                  onClick={() => setEditingId(null)}
                  className="cursor-pointer rounded-lg border border-border bg-transparent px-3 py-2 text-xs font-semibold"
                >
                  Cancelar
                </button>
              </>
            ) : (
              <>
                <span
                  className={`flex-1 font-semibold ${s.active ? "" : "text-muted line-through"}`}
                >
                  {s.name}
                </span>
                {s.depth === 0 && (
                  <button
                    type="button"
                    onClick={() => setParentId(s.id)}
                    className="cursor-pointer rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-semibold hover:bg-accent-soft"
                  >
                    + Hija
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(s.id);
                    setEditName(s.name);
                  }}
                  className="cursor-pointer rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-semibold hover:bg-accent-soft"
                >
                  Renombrar
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void update(s.id, { active: !s.active }).catch(fail)
                  }
                  className="cursor-pointer rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-semibold hover:bg-accent-soft"
                >
                  {s.active ? "Desactivar" : "Activar"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void (async () => {
                      const ok = await confirm({
                        title: "Eliminar subcategoría",
                        message:
                          s.children.length > 0
                            ? `¿Eliminar “${s.name}” y sus ${s.children.length} sub-subcategorías? Los productos conservan el texto.`
                            : `¿Eliminar “${s.name}”? Los productos que la tengan conservan el texto.`,
                        confirmLabel: "Eliminar",
                        tone: "danger",
                      });
                      if (!ok) return;
                      try {
                        await remove(s.id);
                        if (parentId === s.id) setParentId(null);
                      } catch (err) {
                        fail(err);
                      }
                    })();
                  }}
                  className="cursor-pointer rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-semibold text-sale hover:bg-danger-soft"
                >
                  Eliminar
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
    </AdminFormModal>
  );
}
