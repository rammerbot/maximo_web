"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Settings, Zap, Shield, Wrench, CircleDot, Sparkles, Package } from "lucide-react";
import { getCategories } from "@/lib/api";
import type { Category } from "@/types";

const ICONS = [Settings, CircleDot, Shield, Zap, Wrench, Sparkles, Package];

export default function HomePage() {
  const [categories, setCategories] = useState<Category[]>([]);

  useEffect(() => {
    getCategories({ page_size: 12 })
      .then((r) => {
        const list = (r.data.results || r.data || []) as Category[];
        setCategories(list.filter((c) => c.is_active));
      })
      .catch(() => setCategories([]));
  }, []);

  return (
    <>
      <section className="relative min-h-[85vh] flex items-center overflow-hidden">
        <div className="absolute inset-0 bg-grid-pattern bg-grid opacity-60" style={{ backgroundSize: "40px 40px" }} />
        <div className="absolute inset-0 bg-gradient-to-r from-brand-black via-brand-black/90 to-transparent" />
        <div className="absolute right-0 top-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-brand-green/5 rounded-full blur-3xl" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-20 w-full">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 mb-6">
              <span className="w-8 h-px bg-brand-green" />
              <span className="section-label">Potencia • Precisión • Confianza</span>
            </div>
            <h1 className="heading-xl mb-6">
              TODO LO QUE TU <span className="text-brand-green">MOTO NECESITA.</span>
            </h1>
            <p className="text-gray-400 text-lg leading-relaxed mb-10 max-w-lg">
              Repuestos, accesorios y soluciones para mantener tu moto en movimiento.
              Atención directa y asesoría para encontrar la pieza que necesitas.
            </p>
            <div className="flex flex-wrap gap-4">
              <Link href="/productos" className="btn-primary">
                Ver catálogo <ArrowRight size={18} />
              </Link>
              <Link href="/nosotros" className="btn-outline">
                Contáctanos
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-20">
        <div className="flex items-end justify-between mb-10 gap-4 flex-wrap">
          <div>
            <span className="section-label">Categorías</span>
            <h2 className="heading-lg mt-2">
              ENCUENTRA LO QUE <span className="text-brand-green">BUSCAS</span>
            </h2>
          </div>
          <Link href="/categorias" className="text-brand-green text-sm font-semibold inline-flex items-center gap-1">
            Ver todas <ArrowRight size={16} />
          </Link>
        </div>

        {categories.length === 0 ? (
          <p className="text-gray-500 text-sm">
            Las categorías aparecerán cuando se publiquen en el panel de administración.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {categories.map((cat, idx) => {
              const Icon = ICONS[idx % ICONS.length];
              return (
                <Link
                  key={cat.id}
                  href={`/productos?categoria=${cat.id}`}
                  className="card group relative overflow-hidden"
                >
                  <div className="absolute top-4 right-4 text-4xl font-black text-white/5 group-hover:text-brand-green/10 transition">
                    {String(idx + 1).padStart(2, "0")}
                  </div>
                  <Icon className="text-brand-green mb-4" size={28} />
                  <h3 className="text-white font-black text-xl mb-2 group-hover:text-brand-green transition">
                    {cat.name}
                  </h3>
                  <p className="text-gray-400 text-sm leading-relaxed mb-4">
                    Explora el catálogo de {cat.name.toLowerCase()}.
                  </p>
                  <span className="text-brand-green text-sm font-semibold inline-flex items-center gap-1">
                    Ver productos <ArrowRight size={14} />
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      <section className="border-t border-brand-border bg-brand-card/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 text-center">
          <h2 className="heading-lg mb-4">
            ¿LISTO PARA <span className="text-brand-green">EQUIPAR TU MOTO?</span>
          </h2>
          <p className="text-gray-400 mb-8 max-w-xl mx-auto">
            Navega el inventario completo y reserva tus piezas con pago verificado.
          </p>
          <Link href="/productos" className="btn-primary text-base px-8 py-4">
            Ir al catálogo
          </Link>
        </div>
      </section>
    </>
  );
}
