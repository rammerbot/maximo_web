"use client";

import { useEffect, useState } from "react";
import { getDashboard } from "@/lib/api";
import { AlertTriangle, DollarSign, Package, Clock, ShoppingCart } from "lucide-react";
import Link from "next/link"
import { orderStatusLabel } from "@/lib/labels";

interface DashData {
  kpis: Record<string, string | number>;
  low_stock: Array<{ product_id: number; sku: string; name: string; available: number; minimum: number }>;
  top_products: Array<{ sku_snapshot: string; name_snapshot: string; qty: number; revenue: string }>;
  recent_orders: Array<{ id: number; status: string; currency: string; total: string; created_at: string; customer__email: string }>;
  status_breakdown: Array<{ status: string; count: number }>;
}

export default function AdminDashboard() {
  const [data, setData] = useState<DashData | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    getDashboard()
      .then((r) => setData(r.data))
      .catch(() => setErr("No se pudo cargar el dashboard"));
  }, []);

  if (!data && !err) {
    return <div className="max-w-7xl mx-auto px-4 py-12 text-gray-400">Cargando dashboard...</div>;
  }

  const k = data?.kpis || {};

  const cards = [
    { label: "Ventas del mes", value: `$${k.sales_month ?? "0"}`, icon: DollarSign },
    { label: "Ventas semana", value: `$${k.sales_week ?? "0"}`, icon: DollarSign },
    { label: "Pedidos hoy", value: k.orders_today ?? 0, icon: ShoppingCart },
    { label: "En revisión", value: k.orders_under_review ?? 0, icon: Clock },
    { label: "Pendiente comprobante", value: k.orders_pending_proof ?? 0, icon: Clock },
    { label: "Stock bajo", value: k.low_stock_count ?? 0, icon: AlertTriangle },
    { label: "Productos activos", value: k.products_active ?? 0, icon: Package },
    { label: "Ventas totales", value: `$${k.total_sales ?? "0"}`, icon: DollarSign },
  ];

  return (
    <div>
      <h1 className="heading-lg mb-2">
        PANEL <span className="text-brand-green">ADMIN</span>
      </h1>
      <p className="text-gray-400 text-sm mb-6">Insights de ventas, inventario y operaciones</p>
      {err && <div className="text-red-400 mb-4">{err}</div>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10">
        {cards.map((c) => (
          <div key={c.label} className="card !p-4">
            <div className="flex items-center gap-2 text-gray-400 text-xs mb-2">
              <c.icon size={14} className="text-brand-green" /> {c.label}
            </div>
            <div className="text-xl font-black text-white">{c.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-10">
        <div className="card">
          <h3 className="font-bold mb-4 flex items-center gap-2">
            <AlertTriangle size={18} className="text-yellow-400" /> Stock bajo
          </h3>
          {!data?.low_stock?.length ? (
            <p className="text-gray-500 text-sm">Sin alertas de stock.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {data.low_stock.map((s) => (
                <li key={s.product_id} className="flex justify-between border-b border-brand-border pb-2">
                  <span>
                    <span className="text-brand-green text-xs">{s.sku}</span> {s.name}
                  </span>
                  <span className="text-yellow-400 font-bold">
                    {s.available} / min {s.minimum}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Link href="/admin/inventario" className="text-brand-green text-xs mt-4 inline-block hover:underline">
            Ver inventario →
          </Link>
        </div>

        <div className="card">
          <h3 className="font-bold mb-4">Top productos vendidos</h3>
          {!data?.top_products?.length ? (
            <p className="text-gray-500 text-sm">Sin datos de ventas aún.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {data.top_products.map((p, i) => (
                <li key={i} className="flex justify-between border-b border-brand-border pb-2">
                  <span>
                    <span className="text-gray-500 mr-2">#{i + 1}</span>
                    {p.name_snapshot}
                  </span>
                  <span className="text-brand-green font-bold">×{p.qty}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="card">
        <h3 className="font-bold mb-4">Pedidos recientes</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500 border-b border-brand-border">
                <th className="py-2 pr-4">#</th>
                <th className="py-2 pr-4">Cliente</th>
                <th className="py-2 pr-4">Estado</th>
                <th className="py-2 pr-4">Total</th>
                <th className="py-2">Fecha</th>
              </tr>
            </thead>
            <tbody>
              {data?.recent_orders?.map((o) => (
                <tr key={o.id} className="border-b border-brand-border/50">
                  <td className="py-2 pr-4 font-bold">{o.id}</td>
                  <td className="py-2 pr-4 text-gray-300">{o.customer__email}</td>
                  <td className="py-2 pr-4">
                    <span className="text-xs px-2 py-0.5 rounded bg-brand-green/10 text-brand-green">{orderStatusLabel(o.status)}</span>
                  </td>
                  <td className="py-2 pr-4">{o.currency} {o.total}</td>
                  <td className="py-2 text-gray-500">{new Date(o.created_at).toLocaleString("es")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Link href="/admin/pedidos" className="text-brand-green text-xs mt-4 inline-block hover:underline">
          Gestionar pedidos →
        </Link>
      </div>
    </div>
  );
}
