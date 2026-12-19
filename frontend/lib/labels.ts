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
  description: "descripción",
  price_usd: "precio de venta (USD)",
  cost_usd: "costo (USD)",
  is_active: "activo",
  category_id: "categoría (id)",
  brand_id: "marca (id)",
  email_changed: "correo modificado",
  slug: "slug",
  quantity: "cantidad",
  quantity_before: "cantidad anterior",
  quantity_after: "cantidad nueva",
  reserved_before: "reservado antes",
  reserved_after: "reservado después",
  delta: "variación",
  reason: "motivo",
  product_id: "producto (id)",
  product_sku: "SKU",
  product_name: "producto",
  image: "imagen",
  summary: "resumen",
  new_qty: "cantidad nueva",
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

export type AuditChangeRow = { field: string; before?: string; after?: string; value?: string };

/** Lista estructurada de cambios para la UI de auditoría. */
export function parseAuditChanges(details: unknown): AuditChangeRow[] {
  if (details == null) return [];
  if (typeof details === "string") return [{ field: "Detalle", value: details }];
  if (typeof details !== "object") return [{ field: "Detalle", value: String(details) }];
  const obj = details as Record<string, unknown>;
  const rows: AuditChangeRow[] = [];

  if (obj.before && obj.after && typeof obj.before === "object" && typeof obj.after === "object") {
    const before = obj.before as Record<string, unknown>;
    const after = obj.after as Record<string, unknown>;
    const keys = Array.from(new Set([...Object.keys(before), ...Object.keys(after)]));
    for (const k of keys) {
      const b = before[k];
      const a = after[k];
      if (JSON.stringify(b) === JSON.stringify(a)) continue;
      rows.push({
        field: FIELD_LABELS[k] || humanizeToken(k),
        before: fmtVal(b),
        after: fmtVal(a),
      });
    }
    // campos sueltos fuera de before/after (summary, sku)
    for (const [k, v] of Object.entries(obj)) {
      if (k === "before" || k === "after") continue;
      if (v === undefined || v === null || v === "") continue;
      rows.push({ field: FIELD_LABELS[k] || humanizeToken(k), value: fmtVal(v) });
    }
    if (!rows.length) {
      rows.push({
        field: "Registro",
        value: "Se guardó el formulario sin diferencias detectadas en los campos auditados (posible reenvío idéntico).",
      });
    }
    return rows;
  }

  // Stock u otros eventos planos
  if ("quantity_before" in obj || "quantity_after" in obj || "delta" in obj) {
    if (obj.product_name || obj.product_sku) {
      rows.push({
        field: "Producto",
        value: [obj.product_sku, obj.product_name].filter(Boolean).map(fmtVal).join(" — "),
      });
    }
    if (obj.quantity_before !== undefined || obj.quantity_after !== undefined) {
      rows.push({
        field: "Cantidad en inventario",
        before: fmtVal(obj.quantity_before),
        after: fmtVal(obj.quantity_after),
      });
    }
    if (obj.reserved_before !== undefined || obj.reserved_after !== undefined) {
      rows.push({
        field: "Cantidad reservada",
        before: fmtVal(obj.reserved_before),
        after: fmtVal(obj.reserved_after),
      });
    }
    if (obj.delta !== undefined) {
      const d = Number(obj.delta);
      rows.push({
        field: "Variación",
        value: Number.isFinite(d) ? (d > 0 ? `+${d}` : String(d)) : fmtVal(obj.delta),
      });
    }
    if (obj.reason) rows.push({ field: "Motivo", value: fmtVal(obj.reason) });
    return rows.length ? rows : [{ field: "Detalle", value: JSON.stringify(obj) }];
  }

  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined) continue;
    if (v !== null && typeof v === "object") {
      rows.push({ field: FIELD_LABELS[k] || humanizeToken(k), value: JSON.stringify(v) });
    } else {
      rows.push({ field: FIELD_LABELS[k] || humanizeToken(k), value: fmtVal(v) });
    }
  }
  return rows.length ? rows : [{ field: "Detalle", value: "Sin información adicional" }];
}

export function formatAuditDetails(details: unknown): string {
  const rows = parseAuditChanges(details);
  return rows
    .map((r) =>
      r.before !== undefined || r.after !== undefined
        ? `${r.field}: ${r.before ?? "—"} → ${r.after ?? "—"}`
        : `${r.field}: ${r.value ?? "—"}`
    )
    .join("; ");
}

function fmtVal(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "boolean") return v ? "sí" : "no";
  if (typeof v === "string" && (v.startsWith("products/") || v.includes("/"))) {
    // nombre de archivo de imagen
    const parts = v.split("/");
    return parts[parts.length - 1] || v;
  }
  return String(v);
}

export const ORDER_STATUS_ACTIONS: { code: string; label: string }[] = [
  { code: "PREPARING", label: "En preparación" },
  { code: "READY_PICKUP", label: "Listo para retirar" },
  { code: "SHIPPED", label: "Despachado" },
  { code: "COMPLETED", label: "Entregado" },
];
