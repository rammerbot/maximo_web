"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getCategories } from "@/lib/api";
import type { Category } from "@/types";
import { ArrowRight } from "lucide-react";

export default function CategoriasPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getCategories({ page_size: 100 })
      .then((r) => setCategories(r.data.results || r.data || []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
      <span className="section-label">Explorar</span>
      <h1 className="heading-lg mt-2 mb-10">
        NUESTRAS <span className="text-brand-green">CATEGORÍAS</span>
      </h1>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="card h-40 animate-pulse bg-brand-card" />
          ))}
        </div>
      ) : categories.length === 0 ? (
        <p className="text-gray-400">Aún no hay categorías publicadas.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {categories
            .filter((c) => c.is_active)
            .map((c) => (
              <Link
                key={c.id}
                href={`/productos?categoria=${c.id}`}
                className="card group hover:border-brand-green/50 transition flex flex-col justify-between min-h-[140px]"
              >
                <div>
                  <h2 className="text-xl font-black text-white group-hover:text-brand-green transition">
                    {c.name}
                  </h2>
                  {c.slug && (
                    <p className="text-xs text-gray-500 mt-1 uppercase tracking-wider">{c.slug}</p>
                  )}
                </div>
                <span className="inline-flex items-center gap-2 text-sm text-brand-green mt-4">
                  Ver productos <ArrowRight size={16} />
                </span>
              </Link>
            ))}
        </div>
      )}
    </div>
  );
}
