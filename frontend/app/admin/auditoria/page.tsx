"use client";

import { useEffect, useState } from "react";
import { getAuditLog } from "@/lib/api";
import { auditActionLabel, entityLabel, formatAuditDetails } from "@/lib/labels";

export default function AdminAuditPage() {
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [page, setPage] = useState(1);
  const [count, setCount] = useState(0);
  const pageSize = 25;

  useEffect(() => {
    getAuditLog({ page: String(page), page_size: String(pageSize) })
      .then((r) => {
        const list = r.data.results || (Array.isArray(r.data) ? r.data : []);
        setRows(list);
        setCount(r.data.count ?? list.length);
      })
      .catch(console.error);
  }, [page]);

  const totalPages = Math.max(1, Math.ceil(count / pageSize));

  return (
    <div>
      <h1 className="heading-lg mb-6">Auditoría</h1>
      <p className="text-gray-400 text-sm mb-6">
        Registro legible de cambios de inventario, productos, perfiles y operaciones sensibles.
      </p>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-500 border-b border-brand-border">
              <th className="py-2 pr-3">Fecha</th>
              <th className="py-2 pr-3">Usuario</th>
              <th className="py-2 pr-3">Acción</th>
              <th className="py-2 pr-3">Registro</th>
              <th className="py-2">Detalle</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id as number} className="border-b border-brand-border/50 align-top">
                <td className="py-2 pr-3 text-gray-500 whitespace-nowrap">
                  {new Date(r.created_at as string).toLocaleString("es")}
                </td>
                <td className="py-2 pr-3">{(r.actor_email as string) || "—"}</td>
                <td className="py-2 pr-3">
                  <span className="text-xs px-2 py-0.5 rounded bg-brand-green/10 text-brand-green">
                    {auditActionLabel(r.action as string)}
                  </span>
                </td>
                <td className="py-2 pr-3 text-gray-300">
                  {entityLabel(r.entity as string, r.entity_id as string | number)}
                </td>
                <td className="py-2 text-xs text-gray-400 max-w-md">
                  {formatAuditDetails(r.details)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && (
          <p className="text-gray-500 text-sm py-6 text-center">Sin eventos aún.</p>
        )}
      </div>
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 mt-4">
          <button
            type="button"
            className="btn-outline text-xs py-1.5 disabled:opacity-40"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Anterior
          </button>
          <span className="text-xs text-gray-400">
            Página {page} de {totalPages}
          </span>
          <button
            type="button"
            className="btn-outline text-xs py-1.5 disabled:opacity-40"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Siguiente
          </button>
        </div>
      )}
    </div>
  );
}
