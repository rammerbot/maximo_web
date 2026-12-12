"use client";

import { useAuthStore } from "@/store/auth";
import { isAdmin } from "@/types";

import { useEffect, useState } from "react";
import { getStock, getLowStock, adjustStock } from "@/lib/api";

interface StockRow {
  id: number;
  product: number;
  product_name: string;
  product_sku: string;
  quantity: number;
  reserved_quantity: number;
  available_quantity: number;
  minimum_quantity: number;
}

export default function AdminInventoryPage() {
  const user = useAuthStore((s) => s.user);
  const adminOnly = isAdmin(user);
  const [rows, setRows] = useState<StockRow[]>([]);
  const [lowOnly, setLowOnly] = useState(false);
  const [adjustId, setAdjustId] = useState<number | null>(null);
  const [delta, setDelta] = useState(0);
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState("");

  const load = () => {
    const fn = lowOnly ? getLowStock : getStock;
    fn().then((r) => setRows(r.data.results || r.data || [])).catch(console.error);
  };

  useEffect(() => {
    load();
  }, [lowOnly]);

  const submitAdjust = async () => {
    if (adjustId == null || delta === 0) return;
    try {
      await adjustStock(adjustId, delta, reason || "Ajuste manual");
      setMsg("Inventario actualizado (registrado en auditoría)");
      setAdjustId(null);
      setDelta(0);
      setReason("");
      load();
    } catch (e: unknown) {
      const ax = e as { response?: { data?: { detail?: string } } };
      setMsg(ax.response?.data?.detail || "Error al ajustar");
    }
  };

  return (
    <div>
      <h1 className="heading-lg mb-6">Inventario</h1>
      <div className="flex gap-3 mb-6 items-center">
        <label className="flex items-center gap-2 text-sm text-gray-300">
          <input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} />
          Solo stock bajo
        </label>
        {msg && <span className="text-sm text-brand-green">{msg}</span>}
      </div>

      {!adminOnly && (
        <p className="text-xs text-gray-500 mb-4">Solo el administrador puede modificar el inventario. Puedes consultar existencias.</p>
      )}

      {adminOnly && adjustId != null && (
        <div className="card mb-6 space-y-3 max-w-md">
          <h3 className="font-bold">Ajustar stock #{adjustId}</h3>
          <input type="number" className="input-field" placeholder="Delta (+/-)" value={delta} onChange={(e) => setDelta(Number(e.target.value))} />
          <input className="input-field" placeholder="Motivo" value={reason} onChange={(e) => setReason(e.target.value)} />
          <div className="flex gap-2">
            <button className="btn-primary text-xs" onClick={submitAdjust}>Aplicar</button>
            <button className="btn-outline text-xs" onClick={() => setAdjustId(null)}>Cancelar</button>
          </div>
        </div>
      )}

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-500 border-b border-brand-border">
              <th className="py-2 pr-3">SKU</th>
              <th className="py-2 pr-3">Producto</th>
              <th className="py-2 pr-3">Cantidad</th>
              <th className="py-2 pr-3">Reservado</th>
              <th className="py-2 pr-3">Disponible</th>
              <th className="py-2 pr-3">Mínimo</th>
              <th className="py-2">Acción</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-brand-border/50">
                <td className="py-2 pr-3 text-brand-green text-xs">{r.product_sku}</td>
                <td className="py-2 pr-3">{r.product_name}</td>
                <td className="py-2 pr-3">{r.quantity}</td>
                <td className="py-2 pr-3">{r.reserved_quantity}</td>
                <td className={`py-2 pr-3 font-bold ${r.available_quantity <= r.minimum_quantity ? "text-yellow-400" : ""}`}>
                  {r.available_quantity}
                </td>
                <td className="py-2 pr-3">{r.minimum_quantity}</td>
                <td className="py-2">
                  {adminOnly ? (
                    <button className="text-xs text-brand-green hover:underline" onClick={() => setAdjustId(r.id)}>
                      Ajustar
                    </button>
                  ) : (
                    <span className="text-xs text-gray-600">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
