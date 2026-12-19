"use client";

import { useEffect, useState } from "react";
import {
  getPaymentMethods,
  createPaymentMethod,
  updatePaymentMethod,
  deletePaymentMethod,
} from "@/lib/api";
import ConfirmModal from "@/components/ui/ConfirmModal";
import { useToast } from "@/components/ui/Toast";

type MethodRow = {
  id: number;
  method_type: string;
  method_type_label?: string;
  currency: "USD" | "VES";
  label: string;
  is_active: boolean;
  sort_order: number;
  bank_name: string;
  account_number: string;
  account_holder: string;
  document_id: string;
  phone: string;
  email: string;
  extra_instructions: string;
  reference_hint: string;
  qr_image_url?: string | null;
};

const METHOD_OPTIONS = [
  { value: "PAGO_MOVIL", label: "Pago móvil" },
  { value: "TRANSFERENCIA", label: "Transferencia bancaria" },
  { value: "ZELLE", label: "Zelle" },
  { value: "BINANCE", label: "Binance (USDT)" },
];

const emptyForm = {
  method_type: "PAGO_MOVIL",
  currency: "VES" as "USD" | "VES",
  label: "",
  is_active: true,
  sort_order: 0,
  bank_name: "",
  account_number: "",
  account_holder: "",
  document_id: "",
  phone: "",
  email: "",
  extra_instructions: "",
  reference_hint: "Número de referencia de la transacción",
};

export default function AdminPaymentMethodsPage() {
  const toast = useToast();
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [items, setItems] = useState<MethodRow[]>([]);
  const [form, setForm] = useState({ ...emptyForm });
  const [editId, setEditId] = useState<number | null>(null);
  const [qrFile, setQrFile] = useState<File | null>(null);
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  const load = () => {
    getPaymentMethods({ page_size: 100 })
      .then((r) => setItems(r.data.results || r.data || []))
      .catch(console.error);
  };

  useEffect(() => {
    load();
  }, []);

  const startCreate = () => {
    setEditId(null);
    setForm({ ...emptyForm });
    setQrFile(null);
    setOpen(true);
    setErr("");
  };

  const startEdit = (m: MethodRow) => {
    setEditId(m.id);
    setForm({
      method_type: m.method_type,
      currency: m.currency,
      label: m.label || "",
      is_active: m.is_active,
      sort_order: m.sort_order || 0,
      bank_name: m.bank_name || "",
      account_number: m.account_number || "",
      account_holder: m.account_holder || "",
      document_id: m.document_id || "",
      phone: m.phone || "",
      email: m.email || "",
      extra_instructions: m.extra_instructions || "",
      reference_hint: m.reference_hint || "",
    });
    setQrFile(null);
    setOpen(true);
    setErr("");
  };

  const submit = async () => {
    setMsg("");
    setErr("");
    if (!form.label.trim()) {
      setErr("El nombre visible es obligatorio");
      return;
    }
    setLoading(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        if (typeof v === "boolean") fd.append(k, v ? "true" : "false");
        else fd.append(k, String(v));
      });
      if (qrFile) fd.append("qr_image", qrFile);

      if (editId) {
        await updatePaymentMethod(editId, fd);
        setMsg("Método de pago actualizado"); toast.success("Método actualizado");
      } else {
        await createPaymentMethod(fd);
        setMsg("Método de pago creado"); toast.success("Método creado");
      }
      setOpen(false);
      load();
    } catch (e: unknown) {
      const ax = e as { response?: { data?: unknown } };
      setErr(JSON.stringify(ax.response?.data || "Error"));
    } finally {
      setLoading(false);
    }
  };

  const remove = async (id: number) => {
    setDeleteId(id);
  };

  const runDelete = async () => {
    if (deleteId == null) return;
    try {
      await deletePaymentMethod(deleteId);
      setMsg("Eliminado");
      toast.success("Método de pago eliminado");
      setDeleteId(null);
      load();
    } catch (e: unknown) {
      const ax = e as { response?: { data?: unknown } };
      setErr(JSON.stringify(ax.response?.data || "Error"));
    }
  };

  const toggleActive = async (m: MethodRow) => {
    try {
      const fd = new FormData();
      fd.append("is_active", m.is_active ? "false" : "true");
      await updatePaymentMethod(m.id, fd);
      load();
    } catch (e: unknown) {
      const ax = e as { response?: { data?: unknown } };
      setErr(JSON.stringify(ax.response?.data || "Error"));
    }
  };

  return (
    <div>
      <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
        <div>
          <h1 className="heading-lg">Métodos de pago</h1>
          <p className="text-gray-400 text-sm mt-1">
            Cuentas, instrucciones y códigos QR que verá el cliente al pagar (Binance, Zelle, pago móvil, transferencia).
          </p>
        </div>
        <button type="button" className="btn-primary text-xs" onClick={startCreate}>
          Nuevo método
        </button>
      </div>

      {msg && <p className="text-sm text-brand-green mb-3">{msg}</p>}
      {err && <p className="text-sm text-red-400 mb-3 break-all">{err}</p>}

      {open && (
        <div className="card mb-6 space-y-3">
          <h3 className="font-bold">{editId ? "Editar método" : "Nuevo método"}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-gray-400 mb-1">Tipo *</label>
              <select
                className="input-field"
                value={form.method_type}
                onChange={(e) => setForm({ ...form, method_type: e.target.value })}
                disabled={!!editId}
              >
                {METHOD_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Moneda *</label>
              <select
                className="input-field"
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value as "USD" | "VES" })}
                disabled={!!editId}
              >
                <option value="VES">Bolívares (VES)</option>
                <option value="USD">Divisas (USD)</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-gray-400 mb-1">Nombre visible *</label>
              <input
                className="input-field"
                value={form.label}
                onChange={(e) => setForm({ ...form, label: e.target.value })}
                placeholder="Ej. Pago móvil Banesco"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Banco / red</label>
              <input
                className="input-field"
                value={form.bank_name}
                onChange={(e) => setForm({ ...form, bank_name: e.target.value })}
                placeholder="Banesco, TRC20…"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Cuenta / wallet / teléfono</label>
              <input
                className="input-field"
                value={form.account_number}
                onChange={(e) => setForm({ ...form, account_number: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Titular</label>
              <input
                className="input-field"
                value={form.account_holder}
                onChange={(e) => setForm({ ...form, account_holder: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Cédula / RIF</label>
              <input
                className="input-field"
                value={form.document_id}
                onChange={(e) => setForm({ ...form, document_id: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Teléfono</label>
              <input
                className="input-field"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Correo (Zelle, etc.)</label>
              <input
                className="input-field"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-gray-400 mb-1">Instrucciones extra</label>
              <textarea
                className="input-field"
                rows={3}
                value={form.extra_instructions}
                onChange={(e) => setForm({ ...form, extra_instructions: e.target.value })}
                placeholder="Una línea por instrucción"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-gray-400 mb-1">Texto de ayuda para la referencia</label>
              <input
                className="input-field"
                value={form.reference_hint}
                onChange={(e) => setForm({ ...form, reference_hint: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Orden</label>
              <input
                type="number"
                className="input-field"
                value={form.sort_order}
                onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) || 0 })}
              />
            </div>
            <div className="flex items-center gap-2 pt-6">
              <input
                id="active"
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
              />
              <label htmlFor="active" className="text-sm text-gray-300">
                Activo (visible en checkout)
              </label>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-gray-400 mb-1">Imagen QR (opcional)</label>
              <input
                type="file"
                accept="image/*"
                className="input-field file:mr-3 file:py-1 file:px-3 file:rounded file:border-0 file:bg-brand-green file:text-black file:text-xs file:font-bold"
                onChange={(e) => setQrFile(e.target.files?.[0] || null)}
              />
              <p className="text-[11px] text-gray-500 mt-1">
                Recomendado para Binance, Zelle y pago móvil.
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button type="button" className="btn-primary text-xs" disabled={loading} onClick={submit}>
              {loading ? "Guardando…" : "Guardar"}
            </button>
            <button type="button" className="btn-outline text-xs" onClick={() => setOpen(false)}>
              Cancelar
            </button>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {items.map((m) => (
          <div key={m.id} className="card flex flex-col sm:flex-row gap-4">
            {m.qr_image_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={m.qr_image_url}
                alt={`QR ${m.label}`}
                className="w-24 h-24 object-contain rounded border border-brand-border bg-white"
              />
            )}
            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold">{m.label}</span>
                <span className="text-xs px-2 py-0.5 rounded bg-white/10 text-gray-300">
                  {m.method_type_label || m.method_type} · {m.currency}
                </span>
                <span
                  className={`text-xs px-2 py-0.5 rounded ${
                    m.is_active ? "bg-brand-green/15 text-brand-green" : "bg-red-500/15 text-red-300"
                  }`}
                >
                  {m.is_active ? "Activo" : "Inactivo"}
                </span>
              </div>
              <p className="text-xs text-gray-400">
                {[m.bank_name, m.account_number, m.account_holder, m.phone, m.email]
                  .filter(Boolean)
                  .join(" · ") || "Sin datos de cuenta"}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 self-start">
              <button type="button" className="btn-outline text-xs py-1.5" onClick={() => startEdit(m)}>
                Editar
              </button>
              <button type="button" className="btn-outline text-xs py-1.5" onClick={() => toggleActive(m)}>
                {m.is_active ? "Desactivar" : "Activar"}
              </button>
              <button
                type="button"
                className="btn-outline text-xs py-1.5 text-red-400 border-red-400/40"
                onClick={() => remove(m.id)}
              >
                Eliminar
              </button>
            </div>
          </div>
        ))}
        {!items.length && (
          <div className="card text-sm text-gray-500 text-center py-8">
            No hay métodos configurados. Crea al menos uno para que el cliente pueda pagar.
          </div>
        )}
      </div>
    </div>

      <ConfirmModal
        open={deleteId != null}
        title="Eliminar método de pago"
        description="¿Eliminar este método? Los clientes dejarán de verlo en el checkout."
        confirmLabel="Sí, eliminar"
        danger
        onConfirm={runDelete}
        onCancel={() => setDeleteId(null)}
      />

  );
}
