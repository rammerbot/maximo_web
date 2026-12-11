"use client";

import { useEffect, useState } from "react";
import {
  getSellerOrders,
  getSellerPayments,
  approvePayment,
  rejectPayment,
  updateOrderStatus,
} from "@/lib/api";

type PaymentRow = {
  id: number;
  order_number: number;
  customer_email: string;
  bank: string;
  reference: string;
  amount: string;
  currency: string;
  order_total?: string;
  order_currency?: string;
  order_status?: string;
  status: string;
  submitted_at: string;
  reviewed_at?: string;
  review_note?: string;
  proofs?: Array<{ id: number; original_filename: string; uploaded_at: string }>;
};

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<Array<Record<string, unknown>>>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [msg, setMsg] = useState("");
  const [tab, setTab] = useState<"pagos" | "pedidos">("pagos");
  const [expanded, setExpanded] = useState<number | null>(null);

  const load = () => {
    getSellerOrders().then((r) => setOrders(r.data.results || r.data || [])).catch(console.error);
    getSellerPayments()
      .then((r) => setPayments(r.data.results || r.data || []))
      .catch(console.error);
  };

  useEffect(() => {
    load();
  }, []);

  const doApprove = async (id: number) => {
    if (!confirm("¿Aprobar este pago y descontar stock?")) return;
    try {
      await approvePayment(id, "Aprobado desde panel");
      setMsg(`Pago #${id} aprobado — stock descontado`);
      load();
    } catch (e: unknown) {
      const ax = e as { response?: { data?: unknown } };
      setMsg(String(JSON.stringify(ax.response?.data || "Error")));
    }
  };

  const doReject = async (id: number) => {
    const note = prompt("Motivo del rechazo:") || "Rechazado";
    try {
      await rejectPayment(id, note);
      setMsg(`Pago #${id} rechazado`);
      load();
    } catch (e: unknown) {
      const ax = e as { response?: { data?: unknown } };
      setMsg(String(JSON.stringify(ax.response?.data || "Error")));
    }
  };

  const setStatus = async (id: number, status: string) => {
    try {
      await updateOrderStatus(id, status);
      setMsg(`Pedido #${id} → ${status}`);
      load();
    } catch (e: unknown) {
      const ax = e as { response?: { data?: unknown } };
      setMsg(String(JSON.stringify(ax.response?.data || "Error")));
    }
  };

  return (
    <div>
      <h1 className="heading-lg mb-6">Pedidos y pagos</h1>
      <div className="flex gap-2 mb-6">
        <button
          className={`px-4 py-2 rounded-lg text-sm ${tab === "pagos" ? "bg-brand-green text-black" : "bg-brand-card text-gray-300"}`}
          onClick={() => setTab("pagos")}
        >
          Pagos / comprobantes
        </button>
        <button
          className={`px-4 py-2 rounded-lg text-sm ${tab === "pedidos" ? "bg-brand-green text-black" : "bg-brand-card text-gray-300"}`}
          onClick={() => setTab("pedidos")}
        >
          Pedidos
        </button>
      </div>
      {msg && <p className="text-sm text-brand-green mb-4 break-all">{msg}</p>}

      {tab === "pagos" && (
        <div className="space-y-4">
          <p className="text-sm text-gray-400">
            Verifica banco, referencia e importe antes de aprobar. El monto debe coincidir con el total del pedido.
          </p>
          {payments.length === 0 && (
            <div className="card text-gray-500 text-sm">No hay pagos registrados.</div>
          )}
          {payments.map((p) => (
            <div key={p.id} className="card space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-black">Pago #{p.id}</span>
                    <span className="text-xs px-2 py-0.5 rounded bg-brand-green/10 text-brand-green">
                      {p.status}
                    </span>
                    <span className="text-xs text-gray-500">Pedido #{p.order_number}</span>
                  </div>
                  <p className="text-sm text-gray-400 mt-1">{p.customer_email}</p>
                  <p className="text-xs text-gray-500">
                    Enviado: {new Date(p.submitted_at).toLocaleString("es")}
                  </p>
                </div>
                <div className="flex gap-2">
                  {p.status === "UNDER_REVIEW" && (
                    <>
                      <button
                        className="btn-primary text-xs py-2"
                        onClick={() => doApprove(p.id)}
                      >
                        Aprobar
                      </button>
                      <button
                        className="btn-outline text-xs py-2 text-red-400 border-red-400/40"
                        onClick={() => doReject(p.id)}
                      >
                        Rechazar
                      </button>
                    </>
                  )}
                  <button
                    className="btn-outline text-xs py-2"
                    onClick={() => setExpanded(expanded === p.id ? null : p.id)}
                  >
                    {expanded === p.id ? "Ocultar" : "Ver datos"}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm border-t border-brand-border pt-3">
                <div>
                  <div className="text-xs text-gray-500">Banco</div>
                  <div className="font-semibold text-white">{p.bank || "—"}</div>
                </div>
                <div>
                  <div className="text-xs text-gray-500">Nº referencia / comprobante</div>
                  <div className="font-semibold text-brand-green break-all">{p.reference || "—"}</div>
                </div>
                <div>
                  <div className="text-xs text-gray-500">Monto declarado</div>
                  <div className="font-semibold">
                    {p.currency} {p.amount}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-gray-500">Total del pedido</div>
                  <div className="font-semibold">
                    {p.order_currency || p.currency} {p.order_total || p.amount}
                  </div>
                </div>
              </div>

              {expanded === p.id && (
                <div className="text-sm bg-brand-dark/50 rounded-lg p-3 space-y-2">
                  <div>
                    <span className="text-gray-500">Estado del pedido: </span>
                    {p.order_status || "—"}
                  </div>
                  {p.review_note && (
                    <div>
                      <span className="text-gray-500">Nota de revisión: </span>
                      {p.review_note}
                    </div>
                  )}
                  {p.reviewed_at && (
                    <div>
                      <span className="text-gray-500">Revisado: </span>
                      {new Date(p.reviewed_at).toLocaleString("es")}
                    </div>
                  )}
                  <div>
                    <span className="text-gray-500">Archivos: </span>
                    {p.proofs?.length
                      ? p.proofs.map((f) => (
                          <span key={f.id} className="inline-block mr-2 text-brand-green">
                            {f.original_filename || `Comprobante #${f.id}`}
                          </span>
                        ))
                      : "Sin archivo listado (revisar en backend)"}
                  </div>
                  <p className="text-xs text-gray-500">
                    Archivo privado: GET /api/v1/payments/proofs/&#123;id&#125;/file/
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === "pedidos" && (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500 border-b border-brand-border">
                <th className="py-2 pr-3">#</th>
                <th className="py-2 pr-3">Estado</th>
                <th className="py-2 pr-3">Total</th>
                <th className="py-2 pr-3">Fecha</th>
                <th className="py-2">Avanzar estado</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id as number} className="border-b border-brand-border/50">
                  <td className="py-2 pr-3 font-bold">{o.id as number}</td>
                  <td className="py-2 pr-3">
                    <span className="text-xs px-2 py-0.5 rounded bg-brand-green/10 text-brand-green">
                      {o.status as string}
                    </span>
                  </td>
                  <td className="py-2 pr-3">
                    {o.currency as string} {o.total as string}
                  </td>
                  <td className="py-2 pr-3 text-gray-500">
                    {new Date(o.created_at as string).toLocaleString("es")}
                  </td>
                  <td className="py-2 flex flex-wrap gap-1">
                    {["PREPARING", "READY_PICKUP", "SHIPPED", "COMPLETED"].map((s) => (
                      <button
                        key={s}
                        className="text-[10px] px-2 py-1 rounded bg-white/5 hover:bg-brand-green/20"
                        onClick={() => setStatus(o.id as number, s)}
                      >
                        {s}
                      </button>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
