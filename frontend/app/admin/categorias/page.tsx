"use client";

import { useEffect, useState } from "react";
import {
  getCategories,
  createCategory,
  updateCategory,
  suspendCategory,
  reactivateCategory,
  hardDeleteCategory,
} from "@/lib/api";
import type { Category } from "@/types";
import { Plus, Pencil, Ban, RotateCcw, Trash2 } from "lucide-react";
import ConfirmModal from "@/components/ui/ConfirmModal";
import { useToast } from "@/components/ui/Toast";

export default function AdminCategoriesPage() {
  const toast = useToast();
  const [confirmAction, setConfirmAction] = useState<null | { type: "suspend" | "delete"; id: number }>(null);

  const runConfirmAction = async () => {
    if (!confirmAction) return;
    try {
      if (confirmAction.type === "suspend") {
        await suspendCategory(confirmAction.id);
        setMsg("Categoría suspendida");
        toast.success("Categoría suspendida");
      } else {
        await hardDeleteCategory(confirmAction.id);
        setMsg("Categoría eliminada");
        toast.success("Categoría eliminada");
      }
      setConfirmAction(null);
      load();
    } catch (e: unknown) {
      const ax = e as { response?: { data?: unknown } };
      setErr(JSON.stringify(ax.response?.data || "Error"));
      toast.error("No se pudo completar la acción");
    }
  };
  const [items, setItems] = useState<Category[]>([]);
  const [name, setName] = useState("");
  const [editId, setEditId] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [showInactive, setShowInactive] = useState(true);

  const load = () => {
    getCategories()
      .then((r) => setItems(r.data.results || r.data || []))
      .catch(console.error);
  };

  useEffect(() => {
    load();
  }, []);

  const submit = async () => {
    setMsg("");
    setErr("");
    if (!name.trim()) {
      setErr("El nombre es obligatorio");
      return;
    }
    try {
      if (editId) {
        await updateCategory(editId, { name: name.trim() });
        setMsg("Categoría actualizada (registrado en auditoría)"); toast.success("Categoría actualizada");
      } else {
        await createCategory({ name: name.trim(), is_active: true });
        setMsg("Categoría creada (registrado en auditoría)"); toast.success("Categoría creada");
      }
      setOpen(false);
      setEditId(null);
      setName("");
      load();
    } catch (e: unknown) {
      const ax = e as { response?: { data?: unknown } };
      setErr(JSON.stringify(ax.response?.data || "Error"));
    }
  };

  const suspend = async (id: number) => {
    setConfirmAction({ type: "suspend", id }); return;
    try {
      await suspendCategory(id);
      setMsg("Categoría suspendida"); toast.success("Categoría suspendida");
      load();
    } catch (e: unknown) {
      const ax = e as { response?: { data?: unknown } };
      setErr(JSON.stringify(ax.response?.data || "Error"));
    }
  };

  const reactivate = async (id: number) => {
    await reactivateCategory(id);
    setMsg("Categoría reactivada"); toast.success("Categoría reactivada");
    load();
  };

  const remove = async (id: number) => {
    setConfirmAction({ type: "delete", id }); return;
    try {
      await hardDeleteCategory(id);
      setMsg("Categoría eliminada"); toast.success("Categoría eliminada");
      load();
    } catch (e: unknown) {
      const ax = e as { response?: { data?: { detail?: string } } };
      setErr(ax.response?.data?.detail || JSON.stringify(ax.response?.data || "Error"));
    }
  };

  const visible = showInactive ? items : items.filter((c) => c.is_active);

  return (
    <div>
      <div className="flex justify-between items-center mb-6 flex-wrap gap-4">
        <div>
          <h1 className="heading-lg">Categorías</h1>
          <p className="text-gray-400 text-sm mt-1">CRUD completo con registro de auditoría</p>
        </div>
        <button
          className="btn-primary text-xs"
          onClick={() => {
            setOpen(true);
            setEditId(null);
            setName("");
            setErr("");
          }}
        >
          <Plus size={16} /> Nueva categoría
        </button>
      </div>

      {msg && <div className="mb-4 text-brand-green text-sm">{msg}</div>}
      {err && <div className="mb-4 text-red-400 text-sm">{err}</div>}

      {open && (
        <div className="card mb-8 space-y-3 max-w-lg">
          <h3 className="font-bold">{editId ? "Editar categoría" : "Nueva categoría"}</h3>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Nombre</label>
            <input
              className="input-field"
              placeholder="Ej. Motor, Frenos, Eléctrico..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submit()}
            />
            <p className="text-xs text-gray-500 mt-1">El slug se genera automáticamente.</p>
          </div>
          <div className="flex gap-2">
            <button className="btn-primary text-xs" onClick={submit}>
              {editId ? "Guardar cambios" : "Crear categoría"}
            </button>
            <button className="btn-outline text-xs" onClick={() => setOpen(false)}>
              Cancelar
            </button>
          </div>
        </div>
      )}

      <label className="flex items-center gap-2 text-sm text-gray-300 mb-4">
        <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} />
        Mostrar suspendidas
      </label>

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-500 border-b border-brand-border">
              <th className="py-2 pr-3">ID</th>
              <th className="py-2 pr-3">Nombre</th>
              <th className="py-2 pr-3">Slug</th>
              <th className="py-2 pr-3">Estado</th>
              <th className="py-2">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((c) => (
              <tr key={c.id} className="border-b border-brand-border/50">
                <td className="py-2 pr-3 text-gray-500">{c.id}</td>
                <td className="py-2 pr-3 font-medium">{c.name}</td>
                <td className="py-2 pr-3 text-xs text-gray-400">{c.slug}</td>
                <td className="py-2 pr-3">
                  <span
                    className={`text-xs px-2 py-0.5 rounded ${
                      c.is_active ? "bg-brand-green/10 text-brand-green" : "bg-red-500/10 text-red-400"
                    }`}
                  >
                    {c.is_active ? "Activa" : "Suspendida"}
                  </span>
                </td>
                <td className="py-2 flex flex-wrap gap-1">
                  <button
                    title="Editar"
                    className="p-1.5 text-gray-400 hover:text-brand-green"
                    onClick={() => {
                      setEditId(c.id);
                      setName(c.name);
                      setOpen(true);
                    }}
                  >
                    <Pencil size={16} />
                  </button>
                  {c.is_active ? (
                    <button title="Suspender" className="p-1.5 text-gray-400 hover:text-yellow-400" onClick={() => suspend(c.id)}>
                      <Ban size={16} />
                    </button>
                  ) : (
                    <button title="Reactivar" className="p-1.5 text-gray-400 hover:text-brand-green" onClick={() => reactivate(c.id)}>
                      <RotateCcw size={16} />
                    </button>
                  )}
                  <button title="Eliminar definitivo" className="p-1.5 text-gray-400 hover:text-red-400" onClick={() => remove(c.id)}>
                    <Trash2 size={16} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!visible.length && <p className="text-center text-gray-500 py-8 text-sm">No hay categorías.</p>}
      </div>
    </div>

      <ConfirmModal
        open={!!confirmAction}
        title={confirmAction?.type === "delete" ? "Eliminar categoría" : "Suspender categoría"}
        description={
          confirmAction?.type === "delete"
            ? "¿Eliminar definitivamente? Solo si no tiene productos asociados."
            : "¿Suspender esta categoría? Dejará de mostrarse en la tienda."
        }
        confirmLabel={confirmAction?.type === "delete" ? "Sí, eliminar" : "Sí, suspender"}
        danger={confirmAction?.type === "delete"}
        onConfirm={runConfirmAction}
        onCancel={() => setConfirmAction(null)}
      />

  );
}
