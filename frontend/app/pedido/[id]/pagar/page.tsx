"use client";

import { useEffect, useMemo, useState, Suspense } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useAuthStore } from "@/store/auth";
import { getOrder, uploadProof, getPaymentMethods } from "@/lib/api";
import type { Order } from "@/types";
import {
  findMethod,
  type PaymentMethodFromApi,
} from "@/lib/paymentMethods";
import { orderStatusLabel } from "@/lib/labels";
import CustomerOnly from "@/components/CustomerOnly";
import { Copy, CheckCircle2, Upload } from "lucide-react";

function PagarContent() {
  const params = useParams();
  const search = useSearchParams();
  const router = useRouter();
  const { isAuthenticated } = useAuthStore();
  const orderId = Number(params.id);
  const methodType = search.get("method") || "";

  const [order, setOrder] = useState<Order | null>(null);
  const [methods, setMethods] = useState<PaymentMethodFromApi[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [reference, setReference] = useState("");
  const [file, setFile] = useState<File | null>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      router.push("/auth/login");
      return;
    }
    if (!orderId || Number.isNaN(orderId)) {
      setError("Pedido no válido");
      setLoading(false);
      return;
    }
    Promise.all([
      getOrder(orderId).then((r) => r.data as Order),
      getPaymentMethods({ page_size: 50 }).then(
        (r) => (r.data.results || r.data || []) as PaymentMethodFromApi[]
      ),
    ])
      .then(([ord, meths]) => {
        setOrder(ord);
        setMethods(meths);
      })
      .catch(() => setError("No se pudo cargar el pedido o los datos de pago"))
      .finally(() => setLoading(false));
  }, [isAuthenticated, orderId, router]);

  const method = useMemo(() => {
    if (!order) return undefined;
    if (methodType) {
      return findMethod(methods, methodType, order.currency) || findMethod(methods, methodType);
    }
    return methods.find((m) => m.currency === order.currency && m.is_active !== false);
  }, [methods, methodType, order]);

  const accountLines = method?.instruction_lines?.length
    ? method.instruction_lines
    : [];

  const canUpload =
    order &&
    (order.status === "AWAITING_PROOF" || order.status === "PAYMENT_REJECTED");

  const copyAccounts = async () => {
    const text = accountLines.join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  };

  const submit = async () => {
    setError("");
    setMsg("");
    if (!order) return;
    if (!reference.trim()) {
      setError("Indica el número de referencia o ID de la transacción");
      return;
    }
    if (!file) {
      setError("Adjunta la captura o PDF del comprobante");
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("order_id", String(order.id));
      fd.append("bank", method?.label || method?.method_type || methodType || "Pago");
      fd.append("reference", reference.trim());
      fd.append("amount", String(order.total));
      fd.append("currency", order.currency);
      fd.append("file", file);
      await uploadProof(fd);
      setMsg("Comprobante enviado. Revisaremos el pago en breve.");
      setFile(null);
      setReference("");
      const refreshed = await getOrder(order.id);
      setOrder(refreshed.data);
    } catch (e: unknown) {
      const ax = e as { response?: { data?: unknown }; message?: string };
      setError(
        typeof ax.response?.data === "object"
          ? JSON.stringify(ax.response?.data)
          : ax.message || "Error al enviar el comprobante"
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-gray-400">Cargando datos de pago…</div>
    );
  }

  if (error && !order) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20">
        <p className="text-red-400 mb-4">{error}</p>
        <Link href="/cuenta" className="btn-primary text-sm">
          Ir a mi cuenta
        </Link>
      </div>
    );
  }

  if (!order) return null;

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <div>
        <p className="text-xs text-brand-green font-semibold mb-1">Pedido confirmado</p>
        <h1 className="heading-lg mb-2">
          Datos de <span className="text-brand-green">pago</span>
        </h1>
        <p className="text-sm text-gray-400">
          Pedido nº {order.id} · {orderStatusLabel(order.status)} ·{" "}
          {order.currency === "VES" ? "Bolívares" : "Divisas (USD)"}
        </p>
      </div>

      <div className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold text-lg">
            {method?.label || "Pago"} · Monto a pagar
          </h2>
          <span className="text-2xl font-black text-brand-green">
            {order.currency} {order.total}
          </span>
        </div>
        <p className="text-sm text-gray-400">
          Realiza el pago exacto con los datos siguientes. Luego carga la referencia y la evidencia.
        </p>

        <div className="flex flex-col sm:flex-row gap-4 items-start">
          {method?.qr_image_url && (
            <div className="shrink-0 text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={method.qr_image_url}
                alt="Código QR de pago"
                className="w-40 h-40 object-contain rounded-lg border border-brand-border bg-white p-2"
              />
              <p className="text-[11px] text-gray-500 mt-1">Escanea el QR</p>
            </div>
          )}
          <div className="flex-1 w-full">
            {accountLines.length > 0 ? (
              <div className="rounded-lg bg-brand-dark/60 border border-brand-border p-4 space-y-1">
                {accountLines.map((line) => (
                  <p key={line} className="text-sm text-gray-200 font-mono">
                    {line}
                  </p>
                ))}
                <button
                  type="button"
                  onClick={copyAccounts}
                  className="mt-3 text-xs text-brand-green inline-flex items-center gap-1 hover:underline"
                >
                  <Copy size={14} />
                  {copied ? "Copiado" : "Copiar datos"}
                </button>
              </div>
            ) : (
              <p className="text-sm text-yellow-200">
                No hay datos de cuenta configurados para este método. Contacta a la tienda o elige otro método.
              </p>
            )}
          </div>
        </div>

        <p className="text-xs text-gray-500">
          Plazo para comprobante:{" "}
          {order.proof_deadline
            ? new Date(order.proof_deadline).toLocaleString("es")
            : "según política de la tienda"}
        </p>
      </div>

      {msg && (
        <div className="card border-brand-green/40 text-brand-green text-sm flex items-start gap-2">
          <CheckCircle2 size={18} className="shrink-0 mt-0.5" />
          <div>
            <p>{msg}</p>
            <Link href="/cuenta?tab=pedidos" className="underline text-xs mt-1 inline-block">
              Ver mis pedidos
            </Link>
          </div>
        </div>
      )}

      {canUpload ? (
        <div className="card space-y-4">
          <h2 className="font-bold flex items-center gap-2">
            <Upload size={18} /> Cargar referencia y evidencia
          </h2>
          {error && <p className="text-sm text-red-400 break-all">{error}</p>}
          <div>
            <label className="block text-xs text-gray-400 mb-1">
              {method?.reference_hint || "Número de referencia"} *
            </label>
            <input
              className="input-field"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder={method?.reference_hint || "Referencia"}
            />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">
              Captura o PDF del comprobante *
            </label>
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.pdf"
              className="input-field file:mr-3 file:py-1 file:px-3 file:rounded file:border-0 file:bg-brand-green file:text-black file:text-xs file:font-bold"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
            {file && <p className="text-xs text-gray-500 mt-1">{file.name}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <div className="text-xs text-gray-500">Monto (fijo)</div>
              <div className="font-semibold">
                {order.currency} {order.total}
              </div>
            </div>
            <div>
              <div className="text-xs text-gray-500">Método</div>
              <div className="font-semibold">{method?.label || methodType || "—"}</div>
            </div>
          </div>
          <button
            type="button"
            className="btn-primary text-sm"
            disabled={submitting}
            onClick={submit}
          >
            {submitting ? "Enviando…" : "Enviar comprobante"}
          </button>
        </div>
      ) : (
        <div className="card text-sm text-gray-400">
          Este pedido ya no admite un nuevo comprobante en el estado actual (
          {orderStatusLabel(order.status)}).
          <Link href="/cuenta" className="text-brand-green underline ml-1">
            Ir a mi cuenta
          </Link>
        </div>
      )}
    </div>
  );
}

export default function PagarPage() {
  return (
    <CustomerOnly>
      <Suspense
        fallback={
          <div className="max-w-2xl mx-auto px-4 py-20 text-gray-400">Cargando datos de pago…</div>
        }
      >
        <PagarContent />
      </Suspense>
    </CustomerOnly>
  );
}
