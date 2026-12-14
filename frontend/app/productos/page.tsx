"use client";

import { useEffect, useState, Suspense } from "react";
import { getProducts, getCategories } from "@/lib/api";
import type { Product, Category } from "@/types";
import ProductCard from "@/components/ProductCard";
import { useCartStore } from "@/store/cart";
import { useAuthStore } from "@/store/auth";
import { useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { useExchangeRate } from "@/lib/useExchangeRate";

const PAGE_SIZE = 12;

function ProductsContent() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const [count, setCount] = useState(0);
  const { addItem, fetchCart } = useCartStore();
  const { isAuthenticated } = useAuthStore();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { rate } = useExchangeRate();

  useEffect(() => {
    const cat = searchParams.get("categoria") || "";
    setCategory(cat);
    setPage(1);
  }, [searchParams]);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const params: Record<string, string> = {
          page: String(page),
          page_size: String(PAGE_SIZE),
        };
        if (search) params.search = search;
        if (category) params.category = category;
        const [prodRes, catRes] = await Promise.all([
          getProducts(params),
          getCategories({ page_size: 100 }),
        ]);
        setProducts(prodRes.data.results || prodRes.data || []);
        setCount(typeof prodRes.data.count === "number" ? prodRes.data.count : (prodRes.data.results || []).length);
        setCategories(catRes.data.results || catRes.data || []);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [search, category, page]);

  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));

  const handleAdd = async (id: number) => {
    if (!isAuthenticated) {
      router.push("/auth/login");
      return;
    }
    try {
      await addItem(id, 1);
      await fetchCart();
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
      <div className="mb-10">
        <span className="section-label">Catálogo</span>
        <h1 className="heading-lg mt-2">
          NUESTROS <span className="text-brand-green">PRODUCTOS</span>
        </h1>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 mb-10">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
          <input
            className="input-field pl-10"
            placeholder="Buscar por nombre o SKU..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                setPage(1);
                setSearch(searchInput.trim());
              }
            }}
          />
        </div>
        <select
          className="input-field sm:w-56"
          value={category}
          onChange={(e) => {
            setPage(1);
            setCategory(e.target.value);
            const url = e.target.value
              ? `/productos?categoria=${e.target.value}`
              : "/productos";
            router.replace(url);
          }}
        >
          <option value="">Todas las categorías</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="btn-primary text-sm"
          onClick={() => {
            setPage(1);
            setSearch(searchInput.trim());
          }}
        >
          Buscar
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="card h-72 animate-pulse" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="text-center py-20 text-gray-400">
          <p className="text-lg">No se encontraron productos.</p>
          <p className="text-sm mt-2">Intenta con otra búsqueda o categoría.</p>
        </div>
      ) : (
        <>
          <p className="text-xs text-gray-500 mb-4">
            {count} producto{count !== 1 ? "s" : ""} · página {page} de {totalPages}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} onAdd={handleAdd} rate={rate} />
            ))}
          </div>
          {totalPages > 1 && (
            <div className="flex justify-center items-center gap-3 mt-10">
              <button
                type="button"
                className="btn-outline text-xs disabled:opacity-40"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Anterior
              </button>
              <span className="text-sm text-gray-400">
                {page} / {totalPages}
              </span>
              <button
                type="button"
                className="btn-outline text-xs disabled:opacity-40"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Siguiente
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 py-20 text-gray-400">Cargando catálogo...</div>
      }
    >
      <ProductsContent />
    </Suspense>
  );
}
