"use client";

import { useEffect, useMemo, useState } from "react";
import {
  getSellerOrders,
  getSellerPayments,
  approvePayment,
  rejectPayment,
  updateOrderStatus,
  fetchProofBlobUrl,
} from "@/lib/api";
import {
  orderStatusLabel,
  paymentStatusLabel,
  ORDER_STATUS_ACTIONS,
} from "@/lib/labels";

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

type OrderRow = {
  id: number;
  status: string;
  currency: string;
  total: string;
  created_at: string;
  customer_email?: string;
  delivery_method?: string;
};

type PaymentFilter = "pending" | "approved" | "rejected" | "all";
type OrderFilter = "all" | "pending_payment" | "in_progress" | "done" | "cancelled";

const PAYMENT_TABS: { id: PaymentFilter; label: string; statuses: string[] }[] = [
  { id: "pending", label: "Por aprobar", statuses: ["UNDER_REVIEW"] },
  { id: "approved", label: "Aprobados", statuses: ["APPROVED"] },
  { id: "rejected", label: "Rechazados", statuses: ["REJECTED"] },
  { id: "all", label: "Todos", statuses: [] },
];

const ORDER_TABS: { id: OrderFilter; label: string; statuses: string[] }[] = [
  {
    id: "pending_payment",
    label: "Pago pendiente",
    statuses: ["AWAITING_PROOF", "UNDER_REVIEW", "PAYMENT_REJECTED"],
  },
  {
    id: "in_progress",
    label: "En proceso",
    statuses: ["PAID", "PREPARING", "READY_PICKUP", "SHIPPED"],
  },
  { id: "done", label: "Entregados", statuses: ["COMPLETED"] },
  { id: "cancelled", label: "Cancelados", statuses: ["CANCELLED"] },
  { id: "all", label: "Todos", statuses: [] },
];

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
              {p.original_filename || `Comprobante nº ${p.id}`} ·{" "}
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

function StatusBadge({ label, tone }: { label: string; tone?: "ok" | "warn" | "bad" | "neutral" }) {
  const cls =
    tone === "ok"
      ? "bg-brand-green/15 text-brand-green"
      : tone === "warn"
        ? "bg-yellow-500/15 text-yellow-200"
        : tone === "bad"
          ? "bg-red-500/15 text-red-300"
          : "bg-white/10 text-gray-300";
  return <span className={`text-xs px-2 py-0.5 rounded font-medium ${cls}`}>{label}</span>;
}

function paymentTone(status: string): "ok" | "warn" | "bad" | "neutral" {
  if (status === "APPROVED") return "ok";
  if (status === "REJECTED") return "bad";
  if (status === "UNDER_REVIEW") return "warn";
  return "neutral";
}

function orderTone(status: string): "ok" | "warn" | "bad" | "neutral" {
  if (status === "COMPLETED" || status === "PAID") return "ok";
  if (status === "CANCELLED" || status === "PAYMENT_REJECTED") return "bad";
  if (status === "AWAITING_PROOF" || status === "UNDER_REVIEW") return "warn";
  return "neutral";
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [ordersCount, setOrdersCount] = useState(0);
  const [paymentsCount, setPaymentsCount] = useState(0);
  const [msg, setMsg] = useState("");
  const [tab, setTab] = useState<"pagos" | "pedidos">("pagos");
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>("pending");
  const [orderFilter, setOrderFilter] = useState<OrderFilter>("all");
  const [expanded, setExpanded] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const load = () => {
    getSellerOrders({ page: String(page), page_size: String(pageSize) })
      .then((r) => {
        const list = r.data.results || (Array.isArray(r.data) ? r.data : []);
        setOrders(list);
        setOrdersCount(r.data.count ?? list.length);
      })
      .catch(console.error);
    getSellerPayments({ page: String(page), page_size: String(Math.max(pageSize, 50)) })
      .then((r) => {
        const list = r.data.results || (Array.isArray(r.data) ? r.data : []);
        setPayments(list);
        setPaymentsCount(r.data.count ?? list.length);
      })
      .catch(console.error);
  };

  useEffect(() => {
    load();
  }, [page]);

  const filteredPayments = useMemo(() => {
    const tabDef = PAYMENT_TABS.find((t) => t.id === paymentFilter);
    if (!tabDef || !tabDef.statuses.length) return payments;
    return payments.filter((p) => tabDef.statuses.includes(p.status));
  }, [payments, paymentFilter]);

  const filteredOrders = useMemo(() => {
    const tabDef = ORDER_TABS.find((t) => t.id === orderFilter);
    if (!tabDef || !tabDef.statuses.length) return orders;
    return orders.filter((o) => tabDef.statuses.includes(o.status));
  }, [orders, orderFilter]);

  const paymentCounts = useMemo(() => {
    const c: Record<string, number> = { pending: 0, approved: 0, rejected: 0, all: payments.length };
    for (const p of payments) {
      if (p.status === "UNDER_REVIEW") c.pending++;
      else if (p.status === "APPROVED") c.approved++;
      else if (p.status === "REJECTED") c.rejected++;
    }
    return c;
  }, [payments]);

  const doApprove = async (id: number) => {
    if (!confirm("¿Aprobar este pago y descontar stock?")) return;
    try {
      await approvePayment(id, "Aprobado desde panel");
      setMsg(`Pago nº ${id} aprobado — stock descontado`);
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
      setMsg(`Pago nº ${id} rechazado`);
      load();
    } catch (e: unknown) {
      const ax = e as { response?: { data?: unknown } };
      setMsg(String(JSON.stringify(ax.response?.data || "Error")));
    }
  };

  const setStatus = async (id: number, status: string) => {
    try {
      await updateOrderStatus(id, status);
      setMsg(`Pedido nº ${id} actualizado a: ${orderStatusLabel(status)}`);
      load();
    } catch (e: unknown) {
      const ax = e as { response?: { data?: unknown } };
      setMsg(String(JSON.stringify(ax.response?.data || "Error")));
    }
  };

  const totalPages = Math.max(
    1,
    Math.ceil((tab === "pedidos" ? ordersCount : paymentsCount) / pageSize)
  );

  return (
    <div>
      <h1 className="heading-lg mb-2">Pedidos y pagos</h1>
      <p className="text-gray-400 text-sm mb-6">
        Revisa comprobantes, aprueba o rechaza pagos y avanza el estado de cada pedido.
      </p>

      <div className="flex gap-2 mb-4 flex-wrap">
        <button
          className={`px-4 py-2 rounded-lg text-sm ${tab === "pagos" ? "bg-brand-green text-black" : "bg-brand-card text-gray-300"}`}
          onClick={() => {
            setTab("pagos");
            setPage(1);
          }}
        >
          Pagos / comprobantes
        </button>
        <button
          className={`px-4 py-2 rounded-lg text-sm ${tab === "pedidos" ? "bg-brand-green text-black" : "bg-brand-card text-gray-300"}`}
          onClick={() => {
            setTab("pedidos");
            setPage(1);
          }}
        >
          Lista de pedidos
        </button>
      </div>

      {msg && <p className="text-sm text-brand-green mb-4 break-all">{msg}</p>}

      {tab === "pagos" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {PAYMENT_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setPaymentFilter(t.id)}
                className={`px-3 py-1.5 rounded-full text-xs border ${
                  paymentFilter === t.id
                    ? "border-brand-green bg-brand-green/15 text-brand-green"
                    : "border-brand-border text-gray-400"
                }`}
              >
                {t.label}
                <span className="ml-1 opacity-70">({paymentCounts[t.id] ?? 0})</span>
              </button>
            ))}
          </div>

          <p className="text-sm text-gray-400">
            Verifica banco, referencia, importe y la imagen del comprobante antes de aprobar.
          </p>

          {filteredPayments.length === 0 && (
            <div className="card text-gray-500 text-sm">No hay pagos en este grupo.</div>
          )}

          {filteredPayments.map((p) => (
            <div key={p.id} className="card space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-black">Pago nº {p.id}</span>
                    <StatusBadge label={paymentStatusLabel(p.status)} tone={paymentTone(p.status)} />
                    <span className="text-xs text-gray-500">Pedido nº {p.order_number}</span>
                    {p.order_status && (
                      <StatusBadge
                        label={orderStatusLabel(p.order_status)}
                        tone={orderTone(p.order_status)}
                      />
                    )}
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
                    {expanded === p.id ? "Ocultar detalle" : "Ver detalle"}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm border-t border-brand-border pt-3">
                <div>
                  <div className="text-xs text-gray-500">Banco</div>
                  <div className="font-semibold text-white">{p.bank || "—"}</div>
                </div>
                <div>
                  <div className="text-xs text-gray-500">Nº referencia</div>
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

              {p.proofs && p.proofs.length > 0 && (
                <div className="border-t border-brand-border pt-3">
                  <p className="text-xs text-gray-500 mb-2">Comprobante adjunto</p>
                  <ProofViewer proofs={p.proofs} />
                </div>
              )}

              {expanded === p.id && (
                <div className="text-sm bg-brand-dark/50 rounded-lg p-3 space-y-2">
                  <div>
                    <span className="text-gray-500">Estado del pedido: </span>
                    {orderStatusLabel(p.order_status)}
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
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {ORDER_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setOrderFilter(t.id)}
                className={`px-3 py-1.5 rounded-full text-xs border ${
                  orderFilter === t.id
                    ? "border-brand-green bg-brand-green/15 text-brand-green"
                    : "border-brand-border text-gray-400"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="card overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 border-b border-brand-border">
                  <th className="py-2 pr-3">Pedido</th>
                  <th className="py-2 pr-3">Estado</th>
                  <th className="py-2 pr-3">Total</th>
                  <th className="py-2 pr-3">Fecha</th>
                  <th className="py-2">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((o) => (
                  <tr key={o.id} className="border-b border-brand-border/50 align-top">
                    <td className="py-3 pr-3 font-bold">nº {o.id}</td>
                    <td className="py-3 pr-3">
                      <StatusBadge label={orderStatusLabel(o.status)} tone={orderTone(o.status)} />
                    </td>
                    <td className="py-3 pr-3 whitespace-nowrap">
                      {o.currency} {o.total}
                    </td>
                    <td className="py-3 pr-3 text-gray-500 whitespace-nowrap">
                      {new Date(o.created_at).toLocaleString("es")}
                    </td>
                    <td className="py-3">
                      <div className="flex flex-wrap gap-1">
                        {ORDER_STATUS_ACTIONS.map((s) => (
                          <button
                            key={s.code}
                            type="button"
                            className="text-[11px] px-2 py-1 rounded bg-white/5 hover:bg-brand-green/20"
                            onClick={() => setStatus(o.id, s.code)}
                            title={`Marcar como ${s.label}`}
                          >
                            {s.label}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!filteredOrders.length && (
              <p className="text-gray-500 text-sm py-8 text-center">No hay pedidos en este grupo.</p>
            )}
          </div>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 mt-6">
          <button
            type="button"
            className="btn-outline text-xs py-1.5 disabled:opacity-40"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Anterior
          </button>
          <span className="text-xs text-gray-400">
            Página {page} de {totalPages}
          </span>
          <button
            type="button"
            className="btn-outline text-xs py-1.5 disabled:opacity-40"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Siguiente
          </button>
        </div>
      )}
    </div>
  );
}
