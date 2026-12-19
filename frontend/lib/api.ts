import axios from "axios";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

const api = axios.create({
  baseURL: API_URL,
  headers: { "Content-Type": "application/json" },
});

// Attach JWT token
api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("access_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  // FormData must use multipart boundary (browser sets it). Never force application/json.
  if (typeof FormData !== "undefined" && config.data instanceof FormData) {
    if (config.headers) {
      delete (config.headers as Record<string, unknown>)["Content-Type"];
    }
  }
  return config;
});

// Auto refresh on 401 (solo en cliente; evita fallos en SSR/build)
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (
      typeof window !== "undefined" &&
      error.response?.status === 401 &&
      original &&
      !original._retry
    ) {
      original._retry = true;
      try {
        const refresh = localStorage.getItem("refresh_token");
        if (refresh) {
          const { data } = await axios.post(`${API_URL}/auth/token/refresh/`, {
            refresh,
          });
          localStorage.setItem("access_token", data.access);
          original.headers.Authorization = `Bearer ${data.access}`;
          return api(original);
        }
      } catch {
        localStorage.removeItem("access_token");
        localStorage.removeItem("refresh_token");
        window.location.href = "/auth/login";
      }
    }
    return Promise.reject(error);
  }
);

export default api;

// Auth
export const login = (username: string, password: string) =>
  api.post("/auth/token/", { username, password });

export const register = (payload: Record<string, unknown>) =>
  api.post("/auth/register/", payload);

export const getMe = () => api.get("/auth/me/");

// Catalog
export const getProducts = (params?: Record<string, string | number | undefined>) =>
  api.get("/products/", { params });

export const getProduct = (id: number | string) => api.get(`/products/${id}/`);

export const getCategories = (params?: Record<string, string | number | undefined>) =>
  api.get("/categories/", { params });
export const getBrands = (params?: Record<string, string | number | undefined>) =>
  api.get("/brands/", { params: { page_size: 100, ...params } });
export const createBrand = (data: Record<string, unknown>) => api.post("/brands/", data);

// Cart
export const getCart = () => api.get("/cart/");
export const addToCart = (product_id: number, quantity: number) =>
  api.post("/cart/", { product_id, quantity });
export const updateCartItem = (item_id: number, quantity: number) =>
  api.patch("/cart/", { item_id, quantity });
export const clearCart = () => api.delete("/cart/");

// Orders
export const checkout = (payload: {
  currency: string;
  delivery_method: string;
  address_id?: number;
  delivery_address?: string;
  idempotency_key?: string;
}) =>
  api.post("/orders/checkout/", payload, {
    headers: payload.idempotency_key
      ? { "Idempotency-Key": payload.idempotency_key }
      : {},
  });

export const getOrders = (params?: Record<string, string | number | undefined>) => api.get("/orders/", { params });
export const getOrder = (id: number) => api.get(`/orders/${id}/`);

// Payments
/** Descarga comprobante privado con JWT y devuelve object URL */
export async function fetchProofBlobUrl(proofId: number): Promise<string> {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("access_token") : null;
  const base = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";
  const res = await fetch(`${base}/payments/proofs/${proofId}/file/`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new Error(`No se pudo cargar el comprobante (${res.status})`);
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export const uploadProof = (formData: FormData) =>
  api.post("/payments/proofs/", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });

// Exchange rate
export const getCurrentRate = (refresh = false) =>
  api.get("/exchange-rate/current/", {
    params: refresh ? { refresh: "1" } : {},
    timeout: 60000,
  });
export const refreshExchangeRate = () =>
  api.post("/exchange-rate/current/", {}, { timeout: 60000 });

// Admin
export const getDashboard = () => api.get("/admin/dashboard/");
export const getStock = (params?: Record<string, string | number | undefined>) => api.get("/admin/stock/", { params });
export const getLowStock = () => api.get("/admin/stock/low/");
export const adjustStock = (id: number, delta: number, reason: string) =>
  api.post(`/admin/stock/${id}/adjust/`, { delta, reason });
export const getStockMovements = () => api.get("/admin/stock-movements/");
export const createProduct = (data: FormData | Record<string, unknown>) => {
  // Interceptor quita Content-Type JSON si data es FormData (boundary automático)
  return api.post("/products/", data);
};
export const updateProduct = (id: number, data: FormData | Record<string, unknown>) => {
  return api.patch(`/products/${id}/`, data);
};
export const deactivateProduct = (id: number) => api.delete(`/products/${id}/`);
export const getSellerOrders = (params?: Record<string, string | number>) => api.get("/seller/orders/", { params });
export const updateOrderStatus = (
  id: number,
  status: string,
  extra?: { note?: string; tracking_number?: string; picked_up_at?: string }
) => api.post(`/seller/orders/${id}/status/`, { status, ...extra });
export const getSellerPayments = (params?: Record<string, string | number>) => api.get("/seller/payments/", { params });
export const approvePayment = (id: number, note?: string) =>
  api.post(`/seller/payments/${id}/approve/`, { note });
export const rejectPayment = (id: number, note?: string) =>
  api.post(`/seller/payments/${id}/reject/`, { note });
export const getAdminUsers = () => api.get("/admin/users/");
export const createSeller = (data: Record<string, unknown>) => api.post("/admin/users/", data);
export const getAuditLog = (params?: Record<string, string | number>) => api.get("/admin/audit/", { params });

// Catalog admin CRUD
export const createCategory = (data: Record<string, unknown>) => api.post("/categories/", data);
export const updateCategory = (id: number, data: Record<string, unknown>) => api.patch(`/categories/${id}/`, data);
export const suspendCategory = (id: number) => api.delete(`/categories/${id}/`);
export const reactivateCategory = (id: number) => api.post(`/categories/${id}/reactivate/`);
export const hardDeleteCategory = (id: number) => api.post(`/categories/${id}/hard_delete/`);
export const reactivateProduct = (id: number) => api.post(`/products/${id}/reactivate/`);
export const hardDeleteProduct = (id: number) => api.post(`/products/${id}/hard_delete/`);


// Payment methods (cuentas / QR gestionados en admin)
export const getPaymentMethods = (params?: Record<string, string | number | undefined>) =>
  api.get("/payment-methods/", { params });
export const createPaymentMethod = (data: FormData | Record<string, unknown>) =>
  api.post("/payment-methods/", data, {
    headers: data instanceof FormData ? { "Content-Type": "multipart/form-data" } : undefined,
  });
export const updatePaymentMethod = (id: number, data: FormData | Record<string, unknown>) =>
  api.patch(`/payment-methods/${id}/`, data, {
    headers: data instanceof FormData ? { "Content-Type": "multipart/form-data" } : undefined,
  });
export const deletePaymentMethod = (id: number) => api.delete(`/payment-methods/${id}/`);
