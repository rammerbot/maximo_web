"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { getProduct } from "@/lib/api";
import type { Product } from "@/types";
import { useCartStore } from "@/store/cart";
import { useAuthStore } from "@/store/auth";
import { ShoppingCart, ArrowLeft, Package } from "lucide-react";
import Link from "next/link";
import DualPrice from "@/components/DualPrice";
import { useExchangeRate } from "@/lib/useExchangeRate";

export default function ProductDetailPage() {
  const { id } = useParams();
  const [product, setProduct] = useState<Product | null>(null);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const { addItem, fetchCart } = useCartStore();
  const { isAuthenticated } = useAuthStore();
  const router = useRouter();
  const { rate, effectiveDate } = useExchangeRate();

  useEffect(() => {
    if (!id) return;
    getProduct(id as string)
      .then((res) => setProduct(res.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [id]);

  const handleAdd = async () => {
    if (!isAuthenticated) {
      router.push("/auth/login");
      return;
    }
    if (!product) return;
    setAdding(true);
    try {
      await addItem(product.id, qty);
      await fetchCart();
    } catch (e) {
      console.error(e);
    } finally {
      setAdding(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20">
        <div className="animate-pulse h-96 bg-brand-card rounded-xl" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center">
        <p className="text-gray-400">Producto no encontrado.</p>
        <Link href="/productos" className="btn-primary mt-6 inline-flex">Volver al catálogo</Link>
      </div>
    );
  }

  // precio vía DualPrice / formatUsd (acepta string | number)
  const available = product.stock?.available_quantity ?? product.stock?.quantity ?? null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
      <Link href="/productos" className="inline-flex items-center gap-2 text-gray-400 hover:text-brand-green text-sm mb-8 transition">
        <ArrowLeft size={16} /> Volver al catálogo
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
        <div className="aspect-square bg-brand-card border border-brand-border rounded-2xl flex items-center justify-center overflow-hidden">
          {product.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={product.image} alt={product.name} className="object-cover w-full h-full" />
          ) : (
            <div className="text-brand-green/20 text-8xl font-black">M</div>
          )}
        </div>

        <div>
          <div className="text-brand-green text-sm font-bold uppercase tracking-wider mb-2">{product.sku}</div>
          <h1 className="text-3xl md:text-4xl font-black text-white mb-4 leading-tight">{product.name}</h1>
          <p className="text-gray-400 leading-relaxed mb-8">
            {product.description || "Repuesto de alta calidad para tu motocicleta."}
          </p>

          <div className="mb-8">
            <DualPrice priceUsd={product.price_usd} rate={rate} />
            {rate && effectiveDate && (
              <p className="text-xs text-gray-500 mt-2">
                Tasa BCV {rate.toLocaleString("es-VE", { minimumFractionDigits: 2 })} VES/USD · {effectiveDate}
              </p>
            )}
          </div>

          {available !== null && (
            <div className="flex items-center gap-2 text-sm mb-8">
              <Package size={16} className="text-brand-green" />
              <span className={available > 0 ? "text-gray-300" : "text-red-400"}>
                {available > 0 ? `${available} disponibles` : "Agotado"}
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center border border-brand-border rounded-lg overflow-hidden">
              <button onClick={() => setQty(Math.max(1, qty - 1))} className="px-4 py-3 text-gray-300 hover:bg-white/5 transition">−</button>
              <span className="px-5 py-3 font-bold min-w-[3rem] text-center">{qty}</span>
              <button onClick={() => setQty(qty + 1)} className="px-4 py-3 text-gray-300 hover:bg-white/5 transition">+</button>
            </div>
            <button
              onClick={handleAdd}
              disabled={adding || (available !== null && available <= 0)}
              className="btn-primary flex-1 sm:flex-none disabled:opacity-50"
            >
              <ShoppingCart size={18} />
              {adding ? "Agregando..." : "Agregar al carrito"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
