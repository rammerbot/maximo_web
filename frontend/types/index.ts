/** Respuesta paginada estándar de DRF */
export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

/** Convierte id/precio de API a string seguro para formularios */
export function asFormString(value: unknown, fallback = ""): string {
  if (value == null || value === "") return fallback;
  return String(value);
}

export interface User {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  role: "CUSTOMER" | "SELLER" | "ADMIN";
  national_id?: string;
  phone?: string;
  is_staff?: boolean;
  is_superuser?: boolean;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  is_active: boolean;
}

export interface Product {
  id: number;
  sku: string;
  name: string;
  description: string;
  category: Category | number;
  brand?: { id: number; name: string } | null;
  price_usd: string | number;
  image?: string | null;
  is_active: boolean;
  stock?: {
    quantity: number;
    reserved_quantity: number;
    available_quantity?: number;
    minimum_quantity?: number;
  };
}

export interface CartItem {
  id: number;
  product: Product | number;
  product_id?: number;
  product_name?: string;
  sku?: string;
  price_usd?: string | number;
  image?: string | null;
  quantity: number;
}

export interface Cart {
  id: number;
  items: CartItem[];
  updated_at: string;
}

export interface OrderItem {
  id: number;
  sku_snapshot: string;
  name_snapshot: string;
  quantity: number;
  unit_price_snapshot: string;
  line_total: string;
}

export interface Order {
  id: number;
  status: string;
  currency: "USD" | "VES";
  delivery_method: "SHIPPING" | "PICKUP";
  delivery_address: string;
  subtotal: string;
  total: string;
  exchange_rate_value?: string;
  exchange_rate_effective_date?: string;
  created_at: string;
  proof_deadline: string;
  paid_at?: string;
  tracking_number?: string;
  shipped_at?: string | null;
  picked_up_at?: string | null;
  items: OrderItem[];
}

export interface ExchangeRate {
  ves_per_unit: string;
  effective_date: string;
  fetched_at: string;
}

export function isStaff(user: User | null | undefined): boolean {
  if (!user) return false;
  if (user.is_superuser || user.is_staff) return true;
  return user.role === "SELLER" || user.role === "ADMIN";
}

export function isAdmin(user: User | null | undefined): boolean {
  if (!user) return false;
  if (user.is_superuser) return true;
  return user.role === "ADMIN";
}

export function isCustomer(user: User | null | undefined): boolean {
  if (!user) return true;
  if (isStaff(user)) return false;
  return user.role === "CUSTOMER";
}

/** Normaliza ítem de carrito (API puede enviar product anidado o campos planos) */
export function cartItemPriceUsd(item: CartItem): number {
  if (item.price_usd != null && item.price_usd !== "") {
    const n = parseFloat(String(item.price_usd));
    if (Number.isFinite(n)) return n;
  }
  if (item.product && typeof item.product === "object" && item.product.price_usd != null) {
    const n = parseFloat(String(item.product.price_usd));
    if (Number.isFinite(n)) return n;
  }
  return 0;
}

export function cartItemName(item: CartItem): string {
  if (item.product_name) return item.product_name;
  if (item.product && typeof item.product === "object") return item.product.name || "Producto";
  return "Producto";
}

export function cartItemSku(item: CartItem): string {
  if (item.sku) return item.sku;
  if (item.product && typeof item.product === "object") return item.product.sku || "";
  return "";
}

export function cartItemImage(item: CartItem): string | null {
  if (item.image) return item.image;
  if (item.product && typeof item.product === "object") return item.product.image || null;
  return null;
}
