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
} from "@/lib/labels";
import ConfirmModal from "@/components/ui/ConfirmModal";
import { useToast } from "@/components/ui/Toast";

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
  delivery_address?: string;
  tracking_number?: string;
  shipped_at?: string | null;
  picked_up_at?: string | null;
  paid_at?: string | null;
};

type PaymentFilter = "pending" | "approved" | "rejected" | "all";
type FulfillFilter = "pickup_pending" | "ship_pending" | "done" | "all";

const PAYMENT_TABS: { id: PaymentFilter; label: string; statuses: string[] }[] = [
  { id: "pending", label: "Por aprobar", statuses: ["UNDER_REVIEW"] },
  { id: "approved", label: "Aprobados", statuses: ["APPROVED"] },
  { id: "rejected", label: "Rechazados", statuses: ["REJECTED"] },
  { id: "all", label: "Todos", statuses: [] },
];

const FULFILL_TABS: { id: FulfillFilter; label: string }[] = [
  { id: "pickup_pending", label: "Retiro en tienda (pendiente)" },
  { id: "ship_pending", label: "Envío paquetería (pendiente)" },
  { id: "done", label: "Entregados / enviados" },
  { id: "all", label: "Todos los pedidos" },
];

const PENDING_FULFILL_STATUSES = new Set(["PAID", "PREPARING", "READY_PICKUP", "SHIPPED"]);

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
  if (status === "COMPLETED" || status === "PAID" || status === "SHIPPED") return "ok";
  if (status === "CANCELLED" || status === "PAYMENT_REJECTED") return "bad";
  if (status === "AWAITING_PROOF" || status === "UNDER_REVIEW" || status === "READY_PICKUP") return "warn";
  return "neutral";
}

function deliveryLabel(method?: string) {
  if (method === "SHIPPING") return "Envío por paquetería";
  if (method === "PICKUP") return "Retiro en tienda";
  return method || "—";
}

function toLocalInputValue(d = new Date()) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [ordersCount, setOrdersCount] = useState(0);
  const [paymentsCount, setPaymentsCount] = useState(0);
  const toast = useToast();
  const [tab, setTab] = useState<"pagos" | "pedidos">("pagos");
  type DialogState =
    | null
    | { type: "approve"; paymentId: number }
    | { type: "reject"; paymentId: number }
    | { type: "preparing"; order: OrderRow }
    | { type: "ready_pickup"; order: OrderRow }
    | { type: "ship"; order: OrderRow }
    | { type: "pickup"; order: OrderRow }
    | { type: "delivered"; order: OrderRow };
  const [dialog, setDialog] = useState<DialogState>(null);
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>("pending");
  const [fulfillFilter, setFulfillFilter] = useState<FulfillFilter>("pickup_pending");
  const [expanded, setExpanded] = useState<number | null>(null);
  const [expandedOrder, setExpandedOrder] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const pageSize = 20;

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
    return orders.filter((o) => {
      if (fulfillFilter === "all") return true;
      if (fulfillFilter === "done") {
        return o.status === "COMPLETED" || (o.status === "SHIPPED" && !!o.tracking_number);
      }
      if (fulfillFilter === "pickup_pending") {
        return (
          o.delivery_method === "PICKUP" &&
          PENDING_FULFILL_STATUSES.has(o.status) &&
          o.status !== "COMPLETED"
        );
      }
      if (fulfillFilter === "ship_pending") {
        return (
          o.delivery_method === "SHIPPING" &&
          PENDING_FULFILL_STATUSES.has(o.status) &&
          o.status !== "COMPLETED"
        );
      }
      return true;
    });
  }, [orders, fulfillFilter]);

  const fulfillCounts = useMemo(() => {
    const c = { pickup_pending: 0, ship_pending: 0, done: 0, all: orders.length };
    for (const o of orders) {
      if (o.status === "COMPLETED" || (o.status === "SHIPPED" && o.tracking_number)) c.done++;
      if (
        o.delivery_method === "PICKUP" &&
        PENDING_FULFILL_STATUSES.has(o.status) &&
        o.status !== "COMPLETED"
      )
        c.pickup_pending++;
      if (
        o.delivery_method === "SHIPPING" &&
        PENDING_FULFILL_STATUSES.has(o.status) &&
        o.status !== "COMPLETED"
      )
        c.ship_pending++;
    }
    return c;
  }, [orders]);

  const paymentCounts = useMemo(() => {
    const c: Record<string, number> = { pending: 0, approved: 0, rejected: 0, all: payments.length };
    for (const p of payments) {
      if (p.status === "UNDER_REVIEW") c.pending++;
      else if (p.status === "APPROVED") c.approved++;
      else if (p.status === "REJECTED") c.rejected++;
    }
    return c;
  }, [payments]);

  const errMsg = (e: unknown) => {
    const ax = e as { response?: { data?: unknown }; message?: string };
    if (ax.response?.data) {
      return typeof ax.response.data === "string"
        ? ax.response.data
        : JSON.stringify(ax.response.data);
    }
    return ax.message || "Error inesperado";
  };

  const closeDialog = () => setDialog(null);

  const runApprove = async () => {
    if (!dialog || dialog.type !== "approve") return;
    const id = dialog.paymentId;
    try {
      await approvePayment(id, "Aprobado desde panel");
      toast.success(`Pago nº ${id} aprobado. Se descontó el stock.`, "Pago aprobado");
      closeDialog();
      load();
    } catch (e) {
      toast.error(errMsg(e), "No se pudo aprobar");
    }
  };

  const runReject = async (note?: string) => {
    if (!dialog || dialog.type !== "reject") return;
    const id = dialog.paymentId;
    try {
      await rejectPayment(id, note || "Rechazado");
      toast.info(`Pago nº ${id} rechazado.`, "Pago rechazado");
      closeDialog();
      load();
    } catch (e) {
      toast.error(errMsg(e), "No se pudo rechazar");
    }
  };

  const runPreparing = async () => {
    if (!dialog || dialog.type !== "preparing") return;
    const o = dialog.order;
    try {
      await updateOrderStatus(o.id, "PREPARING");
      toast.success(`Pedido nº ${o.id} marcado en preparación.`, "Estado actualizado");
      closeDialog();
      load();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const runReadyPickup = async () => {
    if (!dialog || dialog.type !== "ready_pickup") return;
    const o = dialog.order;
    try {
      if (o.status === "PAID") await updateOrderStatus(o.id, "PREPARING");
      await updateOrderStatus(o.id, "READY_PICKUP");
      toast.success(`Pedido nº ${o.id} listo para retirar en tienda.`, "Listo para retirar");
      closeDialog();
      load();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const runShip = async (tracking?: string) => {
    if (!dialog || dialog.type !== "ship") return;
    const o = dialog.order;
    const guide = (tracking || "").trim();
    if (!guide) {
      toast.error("Debes indicar el número de guía.");
      return;
    }
    try {
      if (o.status === "PAID") await updateOrderStatus(o.id, "PREPARING");
      await updateOrderStatus(o.id, "SHIPPED", { tracking_number: guide });
      toast.success(`Pedido nº ${o.id} despachado · Guía ${guide}`, "Enviado");
      closeDialog();
      load();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const runPickup = async (raw?: string) => {
    if (!dialog || dialog.type !== "pickup") return;
    const o = dialog.order;
    const picked_up_at = raw?.trim()
      ? new Date(raw).toISOString()
      : new Date().toISOString();
    if (Number.isNaN(Date.parse(picked_up_at))) {
      toast.error("Fecha y hora de retiro no válidas.");
      return;
    }
    try {
      if (o.status === "PAID") await updateOrderStatus(o.id, "PREPARING");
      if (o.status === "PAID" || o.status === "PREPARING") {
        await updateOrderStatus(o.id, "READY_PICKUP");
      }
      await updateOrderStatus(o.id, "COMPLETED", { picked_up_at });
      toast.success(
        `Pedido nº ${o.id} retirado el ${new Date(picked_up_at).toLocaleString("es")}`,
        "Retiro registrado"
      );
      closeDialog();
      load();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const runDelivered = async () => {
    if (!dialog || dialog.type !== "delivered") return;
    const o = dialog.order;
    try {
      await updateOrderStatus(o.id, "COMPLETED");
      toast.success(`Pedido nº ${o.id} marcado como entregado.`, "Entrega confirmada");
      closeDialog();
      load();
    } catch (e) {
      toast.error(errMsg(e));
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
        Aprueba pagos y gestiona entregas según retiro en tienda o envío por paquetería.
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
          Entregas y envíos
        </button>
      </div>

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
                      <StatusBadge label={orderStatusLabel(p.order_status)} tone={orderTone(p.order_status)} />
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
                      <button className="btn-primary text-xs py-2" onClick={() => setDialog({ type: "approve", paymentId: p.id })}>
                        Aprobar
                      </button>
                      <button
                        className="btn-outline text-xs py-2 text-red-400 border-red-400/40"
                        onClick={() => setDialog({ type: "reject", paymentId: p.id })}
                      >
                        Rechazar
                      </button>
                    </>
                  )}
                  <button
                    className="btn-outline text-xs py-2"
                    onClick={() => setExpanded((prev) => (prev === p.id ? null : p.id))}
                  >
                    {expanded === p.id ? "Ocultar detalle" : "Ver detalle"}
                  </button>
                </div>
              </div>

              {/* resumen siempre visible */}
              <div className="text-xs text-gray-500 flex flex-wrap gap-x-4 gap-y-1 border-t border-brand-border pt-2">
                <span>{p.bank || "—"}</span>
                <span className="text-brand-green">{p.currency} {p.amount}</span>
                <span className="truncate max-w-[12rem]">Ref: {p.reference || "—"}</span>
              </div>

              {expanded === p.id && (
                <>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm border-t border-brand-border pt-3">
                    <div>
                      <div className="text-xs text-gray-500">Banco / método</div>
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
                </>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === "pedidos" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {FULFILL_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setFulfillFilter(t.id)}
                className={`px-3 py-1.5 rounded-full text-xs border ${
                  fulfillFilter === t.id
                    ? "border-brand-green bg-brand-green/15 text-brand-green"
                    : "border-brand-border text-gray-400"
                }`}
              >
                {t.label}
                <span className="ml-1 opacity-70">({fulfillCounts[t.id] ?? 0})</span>
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {filteredOrders.map((o) => (
              <div key={o.id} className="card space-y-2">
                <div
                  role="button"
                  tabIndex={0}
                  className="w-full text-left flex flex-col md:flex-row md:items-center justify-between gap-2 cursor-pointer select-none"
                  onClick={() => setExpandedOrder((prev) => (prev === o.id ? null : o.id))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setExpandedOrder((prev) => (prev === o.id ? null : o.id));
                    }
                  }}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-black">Pedido nº {o.id}</span>
                      <StatusBadge label={orderStatusLabel(o.status)} tone={orderTone(o.status)} />
                      <StatusBadge
                        label={deliveryLabel(o.delivery_method)}
                        tone={o.delivery_method === "SHIPPING" ? "neutral" : "ok"}
                      />
                    </div>
                    <p className="text-xs text-gray-400 truncate">
                      {o.customer_email || "Cliente"} · {new Date(o.created_at).toLocaleString("es")}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-bold">
                      {o.currency} {o.total}
                    </span>
                    <span className="text-xs text-gray-500">
                      {expandedOrder === o.id ? "Ocultar ▲" : "Ver detalle ▼"}
                    </span>
                  </div>
                </div>

                {expandedOrder === o.id && (
                  <div
                    className="space-y-3 border-t border-brand-border pt-3"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {o.delivery_method === "SHIPPING" && o.delivery_address && (
                      <p className="text-xs text-gray-400">
                        Dirección: <span className="text-gray-300">{o.delivery_address}</span>
                      </p>
                    )}
                    {o.tracking_number && (
                      <p className="text-sm text-brand-green">
                        Guía: <span className="font-semibold">{o.tracking_number}</span>
                        {o.shipped_at ? ` · ${new Date(o.shipped_at).toLocaleString("es")}` : ""}
                      </p>
                    )}
                    {o.picked_up_at && (
                      <p className="text-sm text-brand-green">
                        Retirado: {new Date(o.picked_up_at).toLocaleString("es")}
                      </p>
                    )}
                    {o.paid_at && (
                      <p className="text-xs text-gray-500">
                        Pagado: {new Date(o.paid_at).toLocaleString("es")}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-2">
                      {o.status === "PAID" && (
                        <button type="button" className="btn-outline text-xs py-2" onClick={() => setDialog({ type: "preparing", order: o })}>
                          Marcar en preparación
                        </button>
                      )}
                      {o.delivery_method === "PICKUP" && o.status !== "COMPLETED" && o.status !== "CANCELLED" && (
                        <>
                          {o.status !== "READY_PICKUP" && (
                            <button type="button" className="btn-outline text-xs py-2" onClick={() => setDialog({ type: "ready_pickup", order: o })}>
                              Listo para retirar
                            </button>
                          )}
                          <button type="button" className="btn-primary text-xs py-2" onClick={() => setDialog({ type: "pickup", order: o })}>
                            Marcar retirado (fecha y hora)
                          </button>
                        </>
                      )}
                      {o.delivery_method === "SHIPPING" && o.status !== "COMPLETED" && o.status !== "CANCELLED" && (
                        <>
                          {o.status !== "SHIPPED" && (
                            <button type="button" className="btn-primary text-xs py-2" onClick={() => setDialog({ type: "ship", order: o })}>
                              Marcar enviado (nº de guía)
                            </button>
                          )}
                          {o.status === "SHIPPED" && (
                            <button type="button" className="btn-outline text-xs py-2" onClick={() => setDialog({ type: "delivered", order: o })}>
                              Marcar entregado al cliente
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
            {!filteredOrders.length && (
              <div className="card text-gray-500 text-sm text-center py-8">
                No hay pedidos en este grupo.
              </div>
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

      <ConfirmModal
        open={dialog?.type === "approve"}
        title="Aprobar pago"
        description={
          dialog?.type === "approve"
            ? `Se aprobará el pago nº ${dialog.paymentId} y se descontará el stock reservado. Esta acción no se puede deshacer fácilmente.`
            : undefined
        }
        confirmLabel="Sí, aprobar"
        onConfirm={runApprove}
        onCancel={closeDialog}
      />
      <ConfirmModal
        open={dialog?.type === "reject"}
        title="Rechazar pago"
        description={
          dialog?.type === "reject"
            ? `Indica el motivo del rechazo del pago nº ${dialog.paymentId}.`
            : undefined
        }
        confirmLabel="Rechazar"
        danger
        inputLabel="Motivo del rechazo"
        inputPlaceholder="Ej. Monto incorrecto, referencia no válida…"
        inputRequired
        inputDefault="Rechazado"
        onConfirm={runReject}
        onCancel={closeDialog}
      />
      <ConfirmModal
        open={dialog?.type === "preparing"}
        title="Marcar en preparación"
        description={
          dialog?.type === "preparing"
            ? `¿Confirmar que el pedido nº ${dialog.order.id} está en preparación?`
            : undefined
        }
        confirmLabel="Confirmar"
        onConfirm={runPreparing}
        onCancel={closeDialog}
      />
      <ConfirmModal
        open={dialog?.type === "ready_pickup"}
        title="Listo para retirar"
        description={
          dialog?.type === "ready_pickup"
            ? `¿Marcar el pedido nº ${dialog.order.id} como listo para retiro en tienda?`
            : undefined
        }
        confirmLabel="Sí, listo para retirar"
        onConfirm={runReadyPickup}
        onCancel={closeDialog}
      />
      <ConfirmModal
        open={dialog?.type === "ship"}
        title="Marcar como enviado"
        description={
          dialog?.type === "ship"
            ? `Pedido nº ${dialog.order.id}. Ingresa el número de guía de la paquetería.`
            : undefined
        }
        confirmLabel="Confirmar envío"
        inputLabel="Número de guía"
        inputPlaceholder="Ej. ZOOM-123456789"
        inputRequired
        onConfirm={runShip}
        onCancel={closeDialog}
      />
      <ConfirmModal
        open={dialog?.type === "pickup"}
        title="Registrar retiro en tienda"
        description={
          dialog?.type === "pickup"
            ? `Pedido nº ${dialog.order.id}. Confirma la fecha y hora en que el cliente retiró el pedido.`
            : undefined
        }
        confirmLabel="Confirmar retiro"
        inputLabel="Fecha y hora del retiro"
        inputType="datetime-local"
        inputDefault={toLocalInputValue()}
        inputRequired
        onConfirm={runPickup}
        onCancel={closeDialog}
      />
      <ConfirmModal
        open={dialog?.type === "delivered"}
        title="Marcar como entregado"
        description={
          dialog?.type === "delivered"
            ? `¿Confirmar que el pedido nº ${dialog.order.id} fue entregado al cliente?`
            : undefined
        }
        confirmLabel="Sí, entregado"
        onConfirm={runDelivered}
        onCancel={closeDialog}
      />
    </div>
  );
}
