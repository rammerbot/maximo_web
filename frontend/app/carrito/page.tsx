"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useCartStore } from "@/store/cart";
import { useAuthStore } from "@/store/auth";
import { useRouter } from "next/navigation";
import { Trash2, ShoppingBag, ArrowRight } from "lucide-react";
import CustomerOnly from "@/components/CustomerOnly";
import DualPrice from "@/components/DualPrice";
import { useExchangeRate } from "@/lib/useExchangeRate";
import {
  cartItemPriceUsd,
  cartItemName,
  cartItemSku,
  cartItemImage,
} from "@/types";
import { formatUsd, formatVes } from "@/lib/currency";
import { useToast } from "@/components/ui/Toast";
import ConfirmModal from "@/components/ui/ConfirmModal";

function CartContent() {
  const toast = useToast();
  const [clearOpen, setClearOpen] = useState(false);
  const { cart, loading, fetchCart, updateItem, clear } = useCartStore();
  const { isAuthenticated } = useAuthStore();
  const router = useRouter();
  const { rate, effectiveDate } = useExchangeRate();

  useEffect(() => {
    if (isAuthenticated) fetchCart();
  }, [isAuthenticated, fetchCart]);

  if (!isAuthenticated) {
    return (
      <div className="max-w-lg mx-auto px-4 py-24 text-center">
        <ShoppingBag size={48} className="mx-auto text-gray-600 mb-6" />
        <h1 className="text-2xl font-bold mb-4">Inicia sesión para ver tu carrito</h1>
        <Link href="/auth/login" className="btn-primary">
          Ingresar
        </Link>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20">
        <div className="animate-pulse h-40 bg-brand-card rounded-xl" />
      </div>
    );
  }

  const items = cart?.items || [];
  const totalUsd = items.reduce(
    (sum, i) => sum + cartItemPriceUsd(i) * i.quantity,
    0
  );

  if (items.length === 0) {
    return (
      <div className="max-w-lg mx-auto px-4 py-24 text-center">
        <ShoppingBag size={48} className="mx-auto text-gray-600 mb-6" />
        <h1 className="text-2xl font-bold mb-4">Tu carrito está vacío</h1>
        <p className="text-gray-400 mb-8">Explora el catálogo y agrega productos.</p>
        <Link href="/productos" className="btn-primary">
          Ver productos
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <h1 className="heading-lg mb-2">
        TU <span className="text-brand-green">CARRITO</span>
      </h1>
      {rate && (
        <p className="text-xs text-gray-500 mb-8">
          Tasa BCV: {rate.toLocaleString("es-VE", { minimumFractionDigits: 2 })} VES/USD
          {effectiveDate ? ` · vigencia ${effectiveDate}` : ""}
        </p>
      )}

      <div className="space-y-4 mb-10">
        {items.map((item) => {
          const unit = cartItemPriceUsd(item);
          const img = cartItemImage(item);
          return (
            <div
              key={item.id}
              className="card flex flex-col sm:flex-row items-start sm:items-center gap-4"
            >
              <div className="w-20 h-20 bg-brand-dark rounded-lg flex items-center justify-center flex-shrink-0 overflow-hidden">
                {img ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={img} alt={cartItemName(item)} className="w-full h-full object-cover" />
                ) : (
                  <span className="text-brand-green/40 font-black text-xl">M</span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-white truncate">{cartItemName(item)}</h3>
                <p className="text-xs text-brand-green">{cartItemSku(item)}</p>
                <div className="text-sm text-gray-400 mt-1">
                  <span className="text-brand-green font-semibold">${formatUsd(unit)}</span>
                  <span className="text-gray-500"> USD c/u</span>
                  {rate ? (
                    <span className="block text-xs text-gray-400">
                      Bs. {formatVes(unit, rate)} c/u
                    </span>
                  ) : null}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center border border-brand-border rounded-lg overflow-hidden">
                  <button
                    onClick={() => updateItem(item.id, Math.max(1, item.quantity - 1))}
                    className="px-3 py-2 text-gray-300 hover:bg-white/5"
                  >
                    −
                  </button>
                  <span className="px-3 py-2 font-bold min-w-[2.5rem] text-center">{item.quantity}</span>
                  <button
                    onClick={() => updateItem(item.id, item.quantity + 1)}
                    className="px-3 py-2 text-gray-300 hover:bg-white/5"
                  >
                    +
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => updateItem(item.id, 0).then(() => toast.info("Producto quitado del carrito")).catch(() => toast.error("No se pudo quitar"))}
                  className="p-2 text-gray-500 hover:text-red-400"
                  title="Quitar"
                >
                  <Trash2 size={18} />
                </button>
              </div>
              <div className="min-w-[7rem] text-right">
                <DualPrice priceUsd={unit} rate={rate} quantity={item.quantity} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="card flex flex-col sm:flex-row justify-between items-center gap-4">
        <div>
          <p className="text-gray-400 text-sm">Total estimado</p>
          <DualPrice priceUsd={totalUsd} rate={rate} />
        </div>
        <div className="flex gap-3 flex-wrap">
          <button onClick={() => setClearOpen(true)} className="btn-outline text-xs">
            Vaciar
          </button>
          <button onClick={() => router.push("/checkout")} className="btn-primary">
            Ir al checkout <ArrowRight size={16} />
          </button>
        </div>
      </div>

      <ConfirmModal
        open={clearOpen}
        title="Vaciar carrito"
        description="Se eliminarán todos los productos del carrito. ¿Continuar?"
        confirmLabel="Sí, vaciar"
        danger
        onConfirm={async () => {
          try {
            await clear();
            toast.success("Carrito vaciado");
            setClearOpen(false);
          } catch {
            toast.error("No se pudo vaciar el carrito");
          }
        }}
        onCancel={() => setClearOpen(false)}
      />
    </div>
  );
}

export default function CartPage() {
  return (
    <CustomerOnly>
      <CartContent />
    </CustomerOnly>
  );
}
