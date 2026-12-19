"use client";

import { useCallback, useEffect, useRef, useState, Suspense } from "react";
import { getProducts, getCategories } from "@/lib/api";
import type { Product, Category } from "@/types";
import ProductCard from "@/components/ProductCard";
import { useCartStore } from "@/store/cart";
import { useAuthStore } from "@/store/auth";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, Loader2 } from "lucide-react";
import { useExchangeRate } from "@/lib/useExchangeRate";
import { useToast } from "@/components/ui/Toast";

const PAGE_SIZE = 12;

function ProductsContent() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const [count, setCount] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const loadingMoreRef = useRef(false);
  const { addItem, fetchCart } = useCartStore();
  const { isAuthenticated } = useAuthStore();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { rate } = useExchangeRate();
  const toast = useToast();

  useEffect(() => {
    const cat = searchParams.get("categoria") || "";
    setCategory(cat);
    setPage(1);
    setProducts([]);
    setHasMore(true);
  }, [searchParams]);

  const loadPage = useCallback(
    async (pageToLoad: number, replace: boolean) => {
      if (pageToLoad > 1) {
        if (loadingMoreRef.current) return;
        loadingMoreRef.current = true;
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      try {
        const params: Record<string, string> = {
          page: String(pageToLoad),
          page_size: String(PAGE_SIZE),
        };
        if (search) params.search = search;
        if (category) params.category = category;

        const requests: Promise<unknown>[] = [getProducts(params)];
        if (replace) {
          requests.push(getCategories({ page_size: 100 }));
        }
        const results = await Promise.all(requests);
        const prodRes = results[0] as { data: { results?: Product[]; count?: number } };
        const list = prodRes.data.results || (Array.isArray(prodRes.data) ? (prodRes.data as Product[]) : []);
        const total =
          typeof prodRes.data.count === "number" ? prodRes.data.count : list.length;

        setCount(total);
        setProducts((prev) => {
          const next = replace ? list : [...prev, ...list];
          setHasMore(next.length < total && list.length > 0);
          return next;
        });
        setPage(pageToLoad);

        if (replace && results[1]) {
          const catRes = results[1] as { data: { results?: Category[] } };
          setCategories(catRes.data.results || (catRes.data as unknown as Category[]) || []);
        }
      } catch (e) {
        console.error(e);
        toast.error("No se pudieron cargar los productos");
      } finally {
        setLoading(false);
        setLoadingMore(false);
        loadingMoreRef.current = false;
      }
    },
    [search, category, toast]
  );

  // Carga inicial / cambio de filtros
  useEffect(() => {
    setProducts([]);
    setHasMore(true);
    loadPage(1, true);
  }, [search, category]); // eslint-disable-line react-hooks/exhaustive-deps

  // Scroll infinito
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        const hit = entries.some((e) => e.isIntersecting);
        if (hit && hasMore && !loading && !loadingMoreRef.current) {
          loadPage(page + 1, false);
        }
      },
      { root: null, rootMargin: "240px", threshold: 0 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [hasMore, loading, page, loadPage]);

  const handleAdd = async (id: number) => {
    if (!isAuthenticated) {
      toast.info("Inicia sesión para agregar al carrito");
      router.push("/auth/login");
      return;
    }
    try {
      await addItem(id, 1);
      await fetchCart();
      toast.success("Producto agregado al carrito");
    } catch (e) {
      console.error(e);
      toast.error("No se pudo agregar al carrito");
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
                setSearch(searchInput.trim());
              }
            }}
          />
        </div>
        <select
          className="input-field sm:w-56"
          value={category}
          onChange={(e) => {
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
          onClick={() => setSearch(searchInput.trim())}
        >
          Buscar
        </button>
      </div>

      {loading && products.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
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
            Mostrando {products.length} de {count} producto{count !== 1 ? "s" : ""}
            {hasMore ? " · sigue bajando para ver más" : ""}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} rate={rate} onAdd={() => handleAdd(p.id)} />
            ))}
          </div>

          <div ref={sentinelRef} className="h-12 flex items-center justify-center mt-8">
            {loadingMore && (
              <span className="inline-flex items-center gap-2 text-sm text-gray-400">
                <Loader2 className="animate-spin" size={18} />
                Cargando más productos…
              </span>
            )}
            {!hasMore && products.length > 0 && (
              <span className="text-xs text-gray-500">Has visto todo el catálogo</span>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 py-20 text-gray-400">Cargando productos…</div>
      }
    >
      <ProductsContent />
    </Suspense>
  );
}
