"use client";

import { useEffect, useState } from "react";
import {
  getProducts,
  getCategories,
  getBrands,
  createProduct,
  updateProduct,
  deactivateProduct,
  reactivateProduct,
  hardDeleteProduct,
} from "@/lib/api";
import type { Product, Category } from "@/types";

interface Brand { id: number; name: string; is_active?: boolean; }
import { Plus, Pencil, Ban, RotateCcw, Trash2 } from "lucide-react";
import Link from "next/link";
import ConfirmModal from "@/components/ui/ConfirmModal";
import { useToast } from "@/components/ui/Toast";

const empty = {
  sku: "",
  name: "",
  description: "",
  category: "",
  brand: "",
  cost_usd: "0",
  price_usd: "0",
  is_active: true,
  initial_stock: 0,
  minimum_quantity: 0,
};

export default function AdminProductsPage() {
  const toast = useToast();
  const [confirmAction, setConfirmAction] = useState<null | { type: "suspend" | "delete"; id: number }>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([])
  const [brands, setBrands] = useState<Brand[]>([]);
  const [form, setForm] = useState({ ...empty });
  const [editId, setEditId] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [showInactive, setShowInactive] = useState(true);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [page, setPage] = useState(1);
  const [count, setCount] = useState(0);
  const pageSize = 25;

  const asList = <T,>(data: unknown): T[] => {
    if (Array.isArray(data)) return data as T[];
    if (data && typeof data === "object" && Array.isArray((data as { results?: unknown }).results)) {
      return (data as { results: T[] }).results;
    }
    return [];
  };

  const load = () => {
    getProducts({ page: String(page), page_size: String(pageSize) })
      .then((r) => {
        const list = asList<Product>(r.data);
        setProducts(list);
        setCount(
          typeof r.data?.count === "number" ? r.data.count : list.length
        );
      })
      .catch((e) => {
        console.error(e);
        setErr("No se pudieron cargar productos");
      });
    getCategories({ page_size: "100" })
      .then((r) => setCategories(asList<Category>(r.data)))
      .catch((e) => {
        console.error(e);
        setErr("No se pudieron cargar categorías. Revisa sesión/API.");
      });
    getBrands({ page_size: "100" })
      .then((r) => setBrands(asList<Brand>(r.data)))
      .catch((e) => {
        console.error(e);
        setErr((prev) => prev || "No se pudieron cargar marcas");
      });
  };

  useEffect(() => {
    load();
  }, [page]);

  const submit = async () => {
    setMsg("");
    setErr("");
    if (!form.sku.trim() || !form.name.trim() || !form.category || !form.brand) {
      setErr("SKU, nombre, categoría y marca son obligatorios");
      return;
    }
    try {
      const fd = new FormData();
      fd.append("sku", form.sku.trim());
      fd.append("name", form.name.trim());
      fd.append("description", form.description);
      fd.append("category", String(Number(form.category)));
      fd.append("brand", String(Number(form.brand)));
      fd.append("cost_usd", form.cost_usd || "0");
      fd.append("price_usd", form.price_usd);
      fd.append("is_active", form.is_active ? "true" : "false");
      if (!editId) {
        fd.append("initial_stock", String(Number(form.initial_stock)));
        fd.append("minimum_quantity", String(Number(form.minimum_quantity)));
      }
      if (imageFile) {
        fd.append("image", imageFile);
      }
      if (editId) {
        await updateProduct(editId, fd);
        setMsg("Producto actualizado (auditoría registrada)");
        toast.success("Producto actualizado");
      } else {
        await createProduct(fd);
        setMsg("Producto creado (auditoría registrada)");
        toast.success("Producto creado");
      }
      setOpen(false);
      setEditId(null);
      setForm({ ...empty });
      setImageFile(null);
      load();
    } catch (e: unknown) {
      const ax = e as { response?: { data?: unknown } };
      setErr(JSON.stringify(ax.response?.data || "Error"));
    }
  };

  const startEdit = (p: Product) => {
    setEditId(p.id);
    setForm({
      sku: p.sku,
      name: p.name,
      description: p.description || "",
      category: String(typeof p.category === "object" ? (p.category as Category).id : p.category),
      brand: String(
        p.brand && typeof p.brand === "object"
          ? (p.brand as { id: number }).id
          : (p as { brand?: number }).brand || ""
      ),
      cost_usd: "0",
      price_usd: String(p.price_usd ?? "0"),
      is_active: p.is_active,
      initial_stock: 0,
      minimum_quantity: p.stock?.minimum_quantity ?? 0,
    });
    setOpen(true);
    setErr("");
  };

  const suspend = async (id: number) => {
    setConfirmAction({ type: "suspend", id });
  };

  const remove = async (id: number) => {
    setConfirmAction({ type: "delete", id });
  };

  const runConfirmAction = async () => {
    if (!confirmAction) return;
    const { type, id } = confirmAction;
    try {
      if (type === "suspend") {
        await deactivateProduct(id);
        setMsg("Producto suspendido");
        toast.success("Producto suspendido");
      } else {
        await hardDeleteProduct(id);
        setMsg("Producto eliminado");
        toast.success("Producto eliminado");
      }
      setConfirmAction(null);
      load();
    } catch (e: unknown) {
      const ax = e as { response?: { data?: unknown } };
      setErr(JSON.stringify(ax.response?.data || "Error"));
      toast.error("No se pudo completar la acción");
    }
  };

  const reactivate = async (id: number) => {
    try {
      await reactivateProduct(id);
      setMsg("Producto reactivado");
      toast.success("Producto reactivado");
      load();
    } catch (e: unknown) {
      const ax = e as { response?: { data?: unknown } };
      setErr(JSON.stringify(ax.response?.data || "Error"));
      toast.error("No se pudo reactivar");
    }
  };

  // Activa si is_active no es explícitamente false (cubre true, 1, undefined en datos viejos)
  const isActiveFlag = (v: unknown) => v !== false && v !== 0 && v !== "false" && v !== "False";
  const activeCategories = categories.filter((c) => isActiveFlag(c.is_active));
  const visible = showInactive ? products : products.filter((p) => isActiveFlag(p.is_active));

  return (
    <div>
      <div className="flex justify-between items-center mb-6 flex-wrap gap-4">
        <div>
          <h1 className="heading-lg">Productos</h1>
          <p className="text-gray-400 text-sm mt-1">Crear, editar, suspender y eliminar con auditoría</p>
        </div>
        <button
          className="btn-primary text-xs"
          onClick={() => {
            setOpen(true);
            setEditId(null);
            setForm({ ...empty });
            setImageFile(null);
            setErr("");
          }}
        >
          <Plus size={16} /> Nuevo producto
        </button>
      </div>

      {msg && <div className="mb-4 text-brand-green text-sm">{msg}</div>}
      {err && <div className="mb-4 text-red-400 text-sm break-all">{err}</div>}

      {!activeCategories.length && (
        <div className="mb-6 card border-yellow-500/30 text-sm text-yellow-200">
          No hay categorías activas.{" "}
          <Link href="/admin/categorias" className="text-brand-green underline">
            Crea una categoría
          </Link>{" "}
          antes de registrar productos.
        </div>
      )}

      {open && (
        <div className="card mb-8 space-y-3">
          <h3 className="font-bold">{editId ? "Editar producto" : "Nuevo producto"}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-gray-400 mb-1">SKU *</label>
              <input
                className="input-field"
                placeholder="SKU único"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Nombre *</label>
              <input
                className="input-field"
                placeholder="Nombre del producto"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Categoría *</label>
              <select
                className="input-field"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                <option value="">Seleccionar...</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {!c.is_active ? "(suspendida)" : ""}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Marca *</label>
              <select
                className="input-field"
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
                required
              >
                <option value="">Seleccionar marca...</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              {!brands.length && (
                <p className="text-xs text-yellow-400 mt-1">
                  No hay marcas. Ejecuta: python manage.py seed_demo
                </p>
              )}
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Precio USD *</label>
              <input
                className="input-field"
                placeholder="0.00"
                value={form.price_usd}
                onChange={(e) => setForm({ ...form, price_usd: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Costo USD</label>
              <input
                className="input-field"
                value={form.cost_usd}
                onChange={(e) => setForm({ ...form, cost_usd: e.target.value })}
              />
            </div>
            {!editId && (
              <>
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Stock inicial</label>
                  <input
                    className="input-field"
                    type="number"
                    min={0}
                    value={form.initial_stock}
                    onChange={(e) => setForm({ ...form, initial_stock: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Stock mínimo (alerta)</label>
                  <input
                    className="input-field"
                    type="number"
                    min={0}
                    value={form.minimum_quantity}
                    onChange={(e) => setForm({ ...form, minimum_quantity: Number(e.target.value) })}
                  />
                </div>
              </>
            )}
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">Foto del producto</label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="input-field file:mr-3 file:py-1 file:px-3 file:rounded file:border-0 file:bg-brand-green file:text-black file:text-xs file:font-bold"
              onChange={(e) => setImageFile(e.target.files?.[0] || null)}
            />
            {imageFile && <p className="text-xs text-gray-500 mt-1">{imageFile.name}</p>}
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">Descripción</label>
            <textarea
              className="input-field"
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="flex gap-2">
            <button className="btn-primary text-xs" onClick={submit}>
              {editId ? "Guardar cambios" : "Crear producto"}
            </button>
            <button className="btn-outline text-xs" onClick={() => setOpen(false)}>
              Cancelar
            </button>
          </div>
        </div>
      )}

      <label className="flex items-center gap-2 text-sm text-gray-300 mb-4">
        <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} />
        Mostrar suspendidos
      </label>

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-500 border-b border-brand-border">
              <th className="py-2 pr-3">SKU</th>
              <th className="py-2 pr-3">Nombre</th>
              <th className="py-2 pr-3">Categoría</th>
              <th className="py-2 pr-3">Precio</th>
              <th className="py-2 pr-3">Stock</th>
              <th className="py-2 pr-3">Estado</th>
              <th className="py-2">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((p) => (
              <tr key={p.id} className="border-b border-brand-border/50">
                <td className="py-2 pr-3 text-brand-green text-xs">{p.sku}</td>
                <td className="py-2 pr-3">{p.name}</td>
                <td className="py-2 pr-3 text-gray-400 text-xs">
                  {typeof p.category === "object" ? (p.category as Category).name : p.category}
                </td>
                <td className="py-2 pr-3">${p.price_usd}</td>
                <td className="py-2 pr-3">{p.stock?.available_quantity ?? p.stock?.quantity ?? "—"}</td>
                <td className="py-2 pr-3">
                  <span
                    className={`text-xs px-2 py-0.5 rounded ${
                      p.is_active ? "bg-brand-green/10 text-brand-green" : "bg-red-500/10 text-red-400"
                    }`}
                  >
                    {p.is_active ? "Activo" : "Suspendido"}
                  </span>
                </td>
                <td className="py-2 flex flex-wrap gap-1">
                  <button title="Editar" onClick={() => startEdit(p)} className="p-1.5 text-gray-400 hover:text-brand-green">
                    <Pencil size={16} />
                  </button>
                  {p.is_active ? (
                    <button title="Suspender" onClick={() => suspend(p.id)} className="p-1.5 text-gray-400 hover:text-yellow-400">
                      <Ban size={16} />
                    </button>
                  ) : (
                    <button title="Reactivar" onClick={() => reactivate(p.id)} className="p-1.5 text-gray-400 hover:text-brand-green">
                      <RotateCcw size={16} />
                    </button>
                  )}
                  <button title="Eliminar definitivo" onClick={() => remove(p.id)} className="p-1.5 text-gray-400 hover:text-red-400">
                    <Trash2 size={16} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!visible.length && <p className="text-center text-gray-500 py-8 text-sm">No hay productos.</p>}
      </div>

      {count > pageSize && (
        <div className="flex justify-center items-center gap-3 mt-6">
          <button type="button" className="btn-outline text-xs disabled:opacity-40" disabled={page <= 1} onClick={() => setPage((x) => Math.max(1, x - 1))}>Anterior</button>
          <span className="text-xs text-gray-400">{page} / {Math.max(1, Math.ceil(count / pageSize))}</span>
          <button type="button" className="btn-outline text-xs disabled:opacity-40" disabled={page * pageSize >= count} onClick={() => setPage((x) => x + 1)}>Siguiente</button>
        </div>
      )}
    </div>

      <ConfirmModal
        open={!!confirmAction}
        title={confirmAction?.type === "delete" ? "Eliminar producto" : "Suspender producto"}
        description={
          confirmAction?.type === "delete"
            ? "¿Eliminar definitivamente este producto? La acción queda registrada en auditoría."
            : "¿Suspender este producto? Dejará de verse en la tienda."
        }
        confirmLabel={confirmAction?.type === "delete" ? "Sí, eliminar" : "Sí, suspender"}
        danger={confirmAction?.type === "delete"}
        onConfirm={runConfirmAction}
        onCancel={() => setConfirmAction(null)}
      />

  );
}