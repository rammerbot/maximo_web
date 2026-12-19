/** Etiquetas legibles para estados y acciones (nunca mostrar códigos internos al usuario). */

export const DELIVERY_METHOD_LABELS: Record<string, string> = {
  SHIPPING: "Envío por paquetería",
  PICKUP: "Retiro en tienda",
};

export const ORDER_STATUS_LABELS: Record<string, string> = {
  AWAITING_PROOF: "Pendiente de comprobante",
  UNDER_REVIEW: "Pago en revisión",
  PAYMENT_REJECTED: "Pago rechazado",
  PAID: "Pagado",
  PREPARING: "En preparación",
  READY_PICKUP: "Listo para retirar",
  SHIPPED: "Despachado",
  COMPLETED: "Entregado",
  CANCELLED: "Cancelado",
};

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  UNDER_REVIEW: "Por aprobar",
  APPROVED: "Aprobado",
  REJECTED: "Rechazado",
};

export const AUDIT_ACTION_LABELS: Record<string, string> = {
  PRODUCT_CREATE: "Producto creado",
  PRODUCT_UPDATE: "Producto actualizado",
  PRODUCT_SUSPEND: "Producto suspendido",
  PRODUCT_REACTIVATE: "Producto reactivado",
  PRODUCT_DELETE: "Producto eliminado",
  CATEGORY_CREATE: "Categoría creada",
  CATEGORY_UPDATE: "Categoría actualizada",
  CATEGORY_SUSPEND: "Categoría suspendida",
  CATEGORY_REACTIVATE: "Categoría reactivada",
  CATEGORY_DELETE: "Categoría eliminada",
  BRAND_CREATE: "Marca creada",
  BRAND_UPDATE: "Marca actualizada",
  BRAND_SUSPEND: "Marca suspendida",
  BRAND_REACTIVATE: "Marca reactivada",
  STOCK_ADJUST: "Ajuste de inventario",
  PROFILE_UPDATE: "Perfil actualizado",
  PASSWORD_CHANGE: "Contraseña cambiada",
  SELLER_CREATE: "Vendedor creado",
  ORDER_CANCEL: "Pedido cancelado",
  PAYMENT_APPROVE: "Pago aprobado",
  PAYMENT_REJECT: "Pago rechazado",
};

export const ENTITY_LABELS: Record<string, string> = {
  Product: "Producto",
  Category: "Categoría",
  Brand: "Marca",
  User: "Usuario",
  Order: "Pedido",
  Payment: "Pago",
  Stock: "Inventario",
};

const FIELD_LABELS: Record<string, string> = {
  name: "nombre",
  sku: "SKU",
  price_usd: "precio USD",
  cost_usd: "costo USD",
  is_active: "activo",
  category_id: "categoría",
  brand_id: "marca",
  email_changed: "correo modificado",
  slug: "slug",
  quantity: "cantidad",
};

export function orderStatusLabel(code: string | undefined | null): string {
  if (!code) return "—";
  return ORDER_STATUS_LABELS[code] || humanizeToken(code);
}

export function paymentStatusLabel(code: string | undefined | null): string {
  if (!code) return "—";
  return PAYMENT_STATUS_LABELS[code] || humanizeToken(code);
}

export function auditActionLabel(code: string | undefined | null): string {
  if (!code) return "—";
  return AUDIT_ACTION_LABELS[code] || humanizeToken(code);
}

export function entityLabel(entity: string | undefined | null, id?: string | number | null): string {
  const base = entity ? ENTITY_LABELS[entity] || humanizeToken(entity) : "Registro";
  if (id !== undefined && id !== null && id !== "") return `${base} nº ${id}`;
  return base;
}

/** Convierte TOKEN_CASE o CamelCase a texto legible. */
export function humanizeToken(token: string): string {
  return token
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .replace(/^\w/, (c) => c.toUpperCase());
}

export function formatAuditDetails(details: unknown): string {
  if (details == null) return "—";
  if (typeof details === "string") return details;
  if (typeof details !== "object") return String(details);
  const obj = details as Record<string, unknown>;
  const parts: string[] = [];

  if (obj.before && obj.after && typeof obj.before === "object" && typeof obj.after === "object") {
    const before = obj.before as Record<string, unknown>;
    const after = obj.after as Record<string, unknown>;
    const keys = Array.from(new Set([...Object.keys(before), ...Object.keys(after)]));
    for (const k of keys) {
      if (JSON.stringify(before[k]) === JSON.stringify(after[k])) continue;
      const label = FIELD_LABELS[k] || humanizeToken(k);
      parts.push(`${label}: ${fmtVal(before[k])} → ${fmtVal(after[k])}`);
    }
    if (!parts.length) return "Sin cambios relevantes";
    return parts.join("; ");
  }

  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined) continue;
    const label = FIELD_LABELS[k] || humanizeToken(k);
    if (typeof v === "boolean") {
      parts.push(`${label}: ${v ? "sí" : "no"}`);
    } else if (v !== null && typeof v === "object") {
      parts.push(`${label}: ${JSON.stringify(v)}`);
    } else {
      parts.push(`${label}: ${fmtVal(v)}`);
    }
  }
  return parts.length ? parts.join("; ") : "—";
}

function fmtVal(v: unknown): string {
  if (v === null || v === undefined) return "—";
  if (typeof v === "boolean") return v ? "sí" : "no";
  return String(v);
}

export const ORDER_STATUS_ACTIONS: { code: string; label: string }[] = [
  { code: "PREPARING", label: "En preparación" },
  { code: "READY_PICKUP", label: "Listo para retirar" },
  { code: "SHIPPED", label: "Despachado" },
  { code: "COMPLETED", label: "Entregado" },
];
