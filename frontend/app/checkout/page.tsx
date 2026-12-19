"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/auth";
import { useCartStore } from "@/store/cart";
import { checkout, getCurrentRate } from "@/lib/api";
import type { ExchangeRate } from "@/types";
import { ArrowRight } from "lucide-react";
import CustomerOnly from "@/components/CustomerOnly";
import Link from "next/link";
import DualPrice from "@/components/DualPrice";
import {
  cartItemPriceUsd,
  cartItemName,
} from "@/types";
import { parsePrice, formatUsd, formatVes } from "@/lib/currency";
import { methodsForCurrency, type PaymentMethodFromApi } from "@/lib/paymentMethods";
import { getPaymentMethods } from "@/lib/api";
import { useToast } from "@/components/ui/Toast";

function simpleId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function extractError(e: unknown): string {
  const ax = e as {
    response?: { data?: unknown; status?: number };
    message?: string;
    code?: string;
  };
  if (!ax.response) {
    if (ax.code === "ECONNABORTED") {
      return "Tiempo de espera agotado al contactar el servidor o el BCV. Reintente en unos segundos.";
    }
    return (
      "Error de red al confirmar el pedido. Verifique que el backend responda en " +
      (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1") +
      ". Detalle: " +
      (ax.message || "Network Error")
    );
  }
  const data = ax.response?.data;
  if (!data) return ax.message || "Error al procesar el pedido";
  if (typeof data === "string") return data;
  if (typeof data === "object" && data !== null) {
    const d = data as Record<string, unknown>;
    if (typeof d.detail === "string") return d.detail;
    if (Array.isArray(d.detail)) return d.detail.map(String).join(" · ");
    if (Array.isArray(d.non_field_errors)) return d.non_field_errors.map(String).join(" · ");
    const parts: string[] = [];
    for (const [k, v] of Object.entries(d)) {
      if (Array.isArray(v)) parts.push(`${k}: ${v.join(" ")}`);
      else if (typeof v === "string") parts.push(v);
    }
    if (parts.length) return parts.join(" · ");
  }
  return JSON.stringify(data);
}

function CheckoutContent() {
  const toast = useToast();
  const { isAuthenticated } = useAuthStore();
  const { cart, fetchCart, clear } = useCartStore();
  const router = useRouter();
  const [currency, setCurrency] = useState<"USD" | "VES">("USD");
  const [delivery, setDelivery] = useState<"PICKUP" | "SHIPPING">("PICKUP");
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodFromApi[]>([]);
  const [paymentMethodId, setPaymentMethodId] = useState<number | null>(null);
  const [address, setAddress] = useState("");
  const [rateInfo, setRateInfo] = useState<ExchangeRate | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isAuthenticated) {
      router.push("/auth/login");
      return;
    }
    fetchCart();
    getCurrentRate()
      .then((r) => setRateInfo(r.data))
      .catch(() => setRateInfo(null));
    getPaymentMethods({ page_size: 50 })
      .then((r) => {
        const list = (r.data.results || r.data || []) as PaymentMethodFromApi[];
        setPaymentMethods(list);
      })
      .catch(() => setPaymentMethods([]));
  }, [isAuthenticated, fetchCart, router]);

  const items = cart?.items || [];
  const subtotalUsd = items.reduce(
    (sum, i) => sum + cartItemPriceUsd(i) * i.quantity,
    0
  );
  const vesRate = rateInfo ? parsePrice(rateInfo.ves_per_unit) : 0;
  const availableMethods = methodsForCurrency(paymentMethods, currency);
  const selectedMethod =
    availableMethods.find((m) => m.id === paymentMethodId) || availableMethods[0] || null;

  const handleCheckout = async () => {
    setError("");
    if (!items.length) {
      setError("El carrito está vacío");
      return;
    }
    if (delivery === "SHIPPING" && !address.trim()) {
      setError("Indica la dirección de envío");
      return;
    }
    if (!selectedMethod) {
      setError("No hay métodos de pago activos para esta moneda. Contacta a la tienda.");
      return;
    }
    setLoading(true);
    try {
      // Refrescar tasa oficial BCV antes de crear el pedido
      try {
        const refreshed = await getCurrentRate(true);
        setRateInfo(refreshed.data);
        if (!refreshed.data?.ves_per_unit) {
          throw new Error("Sin tasa BCV");
        }
      } catch {
        setError(
          "No se pudo obtener la tasa oficial del BCV. En el servidor ejecute: python manage.py refresh_bcv_rate"
        );
        setLoading(false);
        return;
      }

      const { data } = await checkout({
        currency,
        delivery_method: delivery,
        delivery_address: delivery === "SHIPPING" ? address : "Retiro en tienda",
        idempotency_key: simpleId(),
      });
      await clear();
      toast.success("Pedido creado. Completa el pago.");
      router.push(`/pedido/${data.id}/pagar?method=${selectedMethod.method_type}`);
    } catch (e: unknown) {
      const msg = extractError(e);
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  if (!items.length) {
    return (
      <div className="max-w-lg mx-auto px-4 py-24 text-center">
        <h1 className="text-2xl font-bold mb-4">No hay productos para pagar</h1>
        <Link href="/productos" className="btn-primary">
          Ver productos
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <h1 className="heading-lg mb-4">
        CHECK<span className="text-brand-green">OUT</span>
      </h1>
      {rateInfo ? (
        <p className="text-xs text-gray-500 mb-8">
          Tasa BCV: {vesRate.toLocaleString("es-VE", { minimumFractionDigits: 2 })} VES/USD
          {rateInfo.effective_date ? ` · vigencia ${rateInfo.effective_date}` : ""}
        </p>
      ) : (
        <p className="text-xs text-yellow-400 mb-8">
          Tasa BCV no disponible — el checkout requiere tasa vigente.
        </p>
      )}

      <div className="card space-y-6">
        <div>
          <h3 className="font-bold mb-3">Resumen</h3>
          <ul className="space-y-3 text-sm">
            {items.map((i) => {
              const unit = cartItemPriceUsd(i);
              const line = unit * i.quantity;
              return (
                <li key={i.id} className="flex justify-between gap-4 text-gray-300">
                  <span className="min-w-0">
                    {cartItemName(i)} ×{i.quantity}
                  </span>
                  <span className="text-right shrink-0">
                    <span className="text-white">${formatUsd(line)}</span>
                    {vesRate > 0 && (
                      <span className="block text-xs text-gray-500">
                        Bs. {formatVes(line, vesRate)}
                      </span>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        <div>
          <label className="block text-sm text-gray-400 mb-2">Moneda de pago</label>
          <div className="flex gap-2">
            {(["USD", "VES"] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setCurrency(c);
                  const opts = methodsForCurrency(paymentMethods, c);
                  if (opts.length) setPaymentMethodId(opts[0].id);
                }}
                className={`px-4 py-2 rounded-lg text-sm font-medium ${
                  currency === c ? "bg-brand-green text-black" : "bg-brand-dark text-gray-300"
                }`}
              >
                {c === "USD" ? "Divisas (USD)" : "Bolívares (VES)"}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-sm text-gray-400 mb-2">Método de pago</label>
          <div className="flex flex-wrap gap-2">
            {availableMethods.length === 0 && (
              <p className="text-xs text-yellow-200">
                No hay métodos de pago configurados para esta moneda.
              </p>
            )}
            {availableMethods.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setPaymentMethodId(m.id)}
                className={`px-4 py-2 rounded-lg text-sm font-medium ${
                  (paymentMethodId ?? selectedMethod?.id) === m.id
                    ? "bg-brand-green text-black"
                    : "bg-brand-dark text-gray-300"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-gray-500 mt-2">
            Al confirmar verás los datos de la cuenta (y QR si aplica) y podrás cargar el comprobante.
          </p>
        </div>

        <div>
          <label className="block text-sm text-gray-400 mb-2">Entrega</label>
          <div className="flex gap-2 mb-3">
            {(["PICKUP", "SHIPPING"] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDelivery(d)}
                className={`px-4 py-2 rounded-lg text-sm font-medium ${
                  delivery === d ? "bg-brand-green text-black" : "bg-brand-dark text-gray-300"
                }`}
              >
                {d === "PICKUP" ? "Retiro en tienda" : "Envío"}
              </button>
            ))}
          </div>
          {delivery === "SHIPPING" && (
            <textarea
              className="input-field"
              rows={3}
              placeholder="Dirección completa"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          )}
        </div>

        <div className="border-t border-brand-border pt-4 flex justify-between items-start">
          <span className="text-gray-400">Total a pagar ({currency})</span>
          <div className="text-right">
            {currency === "USD" ? (
              <DualPrice priceUsd={subtotalUsd} rate={vesRate || null} />
            ) : (
              <div>
                <div className="text-2xl font-black text-brand-green">
                  Bs. {vesRate ? formatVes(subtotalUsd, vesRate) : "—"}
                </div>
                <div className="text-sm text-gray-400">${formatUsd(subtotalUsd)} USD</div>
              </div>
            )}
          </div>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm px-4 py-3 rounded-lg">
            {error}
          </div>
        )}

        <button
          onClick={handleCheckout}
          disabled={loading || !rateInfo}
          className="btn-primary w-full py-4 text-base disabled:opacity-50"
        >
          {loading ? "Procesando..." : "Confirmar y ver datos de pago"} <ArrowRight size={18} />
        </button>

        <p className="text-xs text-gray-500 text-center">
          Al confirmar se reservará el stock por 6 horas. Deberás subir el comprobante de pago.
          El tipo de cambio BCV queda fijado en el pedido.
        </p>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <CustomerOnly>
      <CheckoutContent />
    </CustomerOnly>
  );
}
