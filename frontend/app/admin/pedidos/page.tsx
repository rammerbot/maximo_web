"use client";

import { useEffect, useState } from "react";
import {
  getSellerOrders,
  getSellerPayments,
  approvePayment,
  rejectPayment,
  updateOrderStatus,
  fetchProofBlobUrl,
} from "@/lib/api";

type Proof = {
  id: number;
  original_filename: string;
  uploaded_at: string;
  file_url?: string;
  is_image?: boolean;
};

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
  proofs?: Proof[];
};

function ProofViewer({ proofs }: { proofs?: Proof[] }) {
  const [urls, setUrls] = useState<Record<number, string>>({});
  const [err, setErr] = useState("");

  useEffect(() => {
    let cancelled = false;
    const created: string[] = [];
    async function load() {
      if (!proofs?.length) return;
      const map: Record<number, string> = {};
      for (const p of proofs) {
        try {
          const url = await fetchProofBlobUrl(p.id);
          created.push(url);
          map[p.id] = url;
        } catch {
          if (!cancelled) setErr("No se pudo cargar uno o más archivos del comprobante.");
        }
      }
      if (!cancelled) setUrls(map);
    }
    load();
    return () => {
      cancelled = true;
      created.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [proofs]);

  if (!proofs?.length) {
    return <p className="text-sm text-gray-500">Sin archivos de comprobante.</p>;
  }

  return (
    <div className="space-y-3">
      {err && <p className="text-xs text-red-400">{err}</p>}
      {proofs.map((p) => {
        const name = (p.original_filename || "").toLowerCase();
        const isImage =
          p.is_image ??
          (name.endsWith(".jpg") ||
            name.endsWith(".jpeg") ||
            name.endsWith(".png") ||
            name.endsWith(".gif") ||
            name.endsWith(".webp"));
        const isPdf = name.endsWith(".pdf");
        const url = urls[p.id];
        return (
          <div key={p.id} className="space-y-2">
            <p className="text-xs text-gray-400">
              {p.original_filename || `Comprobante #${p.id}`} ·{" "}
              {new Date(p.uploaded_at).toLocaleString("es")}
            </p>
            {!url && <p className="text-xs text-gray-500">Cargando archivo…</p>}
            {url && isImage && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={url}
                alt={p.original_filename || "Comprobante"}
                className="max-h-96 rounded-lg border border-brand-border object-contain bg-black/40"
              />
            )}
            {url && isPdf && (
              <iframe
                src={url}
                title={p.original_filename || "PDF"}
                className="w-full h-96 rounded-lg border border-brand-border bg-white"
              />
            )}
            {url && !isImage && !isPdf && (
              <a
                href={url}
                download={p.original_filename || `proof-${p.id}`}
                className="text-brand-green text-sm underline"
              >
                Descargar archivo
              </a>
            )}
            {url && (
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-brand-green underline block"
              >
                Abrir en pestaña nueva
              </a>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<Array<Record<string, unknown>>>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [msg, setMsg] = useState("");
  const [tab, setTab] = useState<"pagos" | "pedidos">("pagos");
  const [expanded, setExpanded] = useState<number | null>(null);

  const load = () => {
    getSellerOrders({ page_size: 50 }).then((r) => setOrders(r.data.results || r.data || [])).catch(console.error);
    getSellerPayments({ page_size: 50 })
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
            Verifica banco, referencia, importe y la imagen del comprobante antes de aprobar.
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
                <div className="flex gap-2 flex-wrap">
                  {p.status === "UNDER_REVIEW" && (
                    <>
                      <button className="btn-primary text-xs py-2" onClick={() => doApprove(p.id)}>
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
                    {expanded === p.id ? "Ocultar comprobante" : "Ver comprobante"}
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
                  <div className="text-xs text-gray-500">Monto declarado (fijo)</div>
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

              {/* Vista previa siempre visible si hay imagen */}
              {p.proofs && p.proofs.length > 0 && (
                <div className="border-t border-brand-border pt-3">
                  <p className="text-xs text-gray-500 mb-2">Comprobante adjunto</p>
                  {(expanded === p.id || true) && <ProofViewer proofs={p.proofs} />}
                </div>
              )}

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
