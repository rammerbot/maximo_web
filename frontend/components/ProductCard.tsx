"use client";

import Link from "next/link";
import type { Product } from "@/types";
import { ShoppingCart } from "lucide-react";
import DualPrice from "@/components/DualPrice";
import { useExchangeRate } from "@/lib/useExchangeRate";

interface Props {
  product: Product;
  onAdd?: (id: number) => void;
  /** Si el padre ya tiene la tasa, evita lógica extra por tarjeta */
  rate?: number | null;
}

export default function ProductCard({ product, onAdd, rate: rateProp }: Props) {
  const available = product.stock?.available_quantity ?? product.stock?.quantity ?? null;
  const { rate: rateHook } = useExchangeRate();
  const rate = rateProp !== undefined ? rateProp : rateHook;

  return (
    <div className="card group flex flex-col h-full">
      <Link href={`/productos/${product.id}`} className="block flex-1">
        <div className="aspect-square bg-brand-dark rounded-lg mb-4 flex items-center justify-center overflow-hidden relative">
          {product.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={product.image}
              alt={product.name}
              className="object-cover w-full h-full group-hover:scale-105 transition duration-500"
            />
          ) : (
            <div className="text-brand-green/30 text-5xl font-black">M</div>
          )}
          {available !== null && available <= 0 && (
            <span className="absolute top-2 right-2 bg-red-500/90 text-white text-xs font-bold px-2 py-1 rounded">
              Agotado
            </span>
          )}
        </div>

        <div className="text-xs text-brand-green font-semibold uppercase tracking-wider mb-1">
          {product.sku}
        </div>
        <h3 className="text-white font-bold text-base leading-snug mb-2 line-clamp-2 group-hover:text-brand-green transition">
          {product.name}
        </h3>
        <p className="text-gray-400 text-sm line-clamp-2 mb-3">
          {product.description || "Repuesto de calidad"}
        </p>
      </Link>

      <div className="flex items-end justify-between mt-auto pt-3 border-t border-brand-border gap-2">
        <DualPrice priceUsd={product.price_usd} rate={rate} />
        {onAdd && (
          <button
            onClick={() => onAdd(product.id)}
            disabled={available !== null && available <= 0}
            className="btn-primary text-xs py-2 px-3 disabled:opacity-40"
            title="Agregar al carrito"
          >
            <ShoppingCart size={16} />
          </button>
        )}
      </div>
    </div>
  );
}
