"use client";

import { useEffect, useState } from "react";
import { getAuditLog } from "@/lib/api";
import {
  auditActionLabel,
  entityLabel,
  formatAuditDetails,
  parseAuditChanges,
} from "@/lib/labels";

type AuditRow = Record<string, unknown>;

export default function AdminAuditPage() {
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [page, setPage] = useState(1);
  const [count, setCount] = useState(0);
  const [expanded, setExpanded] = useState<number | null>(null);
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

  const toggle = (id: number) => {
    setExpanded((prev) => (prev === id ? null : id));
  };

  return (
    <div>
      <h1 className="heading-lg mb-2">Auditoría</h1>
      <p className="text-gray-400 text-sm mb-6">
        Historial de cambios: quién, cuándo y qué se modificó (precios, stock, imágenes, nombres, etc.).
        Haz clic en una fila para ver el detalle completo.
      </p>
      <div className="space-y-2">
        {rows.map((r) => {
          const id = r.id as number;
          const open = expanded === id;
          const changes = parseAuditChanges(r.details);
          const summary = formatAuditDetails(r.details);

          return (
            <div
              key={id}
              className={`card cursor-pointer transition-colors ${open ? "border-brand-green/40" : ""}`}
              onClick={() => toggle(id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  toggle(id);
                }
              }}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs px-2 py-0.5 rounded bg-brand-green/10 text-brand-green font-medium">
                      {auditActionLabel(r.action as string)}
                    </span>
                    <span className="text-sm text-gray-300">
                      {entityLabel(r.entity as string, r.entity_id as string | number)}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500">
                    {(r.actor_email as string) || "Sistema"} ·{" "}
                    {new Date(r.created_at as string).toLocaleString("es")}
                    {r.ip_address ? ` · IP ${r.ip_address}` : ""}
                  </p>
                  {!open && (
                    <p className="text-xs text-gray-400 truncate max-w-3xl">{summary}</p>
                  )}
                </div>
                <span className="text-xs text-gray-500 shrink-0">
                  {open ? "Ocultar ▲" : "Ver detalle ▼"}
                </span>
              </div>

              {open && (
                <div
                  className="mt-4 border-t border-brand-border pt-3 space-y-3"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                    <div>
                      <div className="text-xs text-gray-500">Fecha y hora</div>
                      <div>{new Date(r.created_at as string).toLocaleString("es")}</div>
                    </div>
                    <div>
                      <div className="text-xs text-gray-500">Usuario</div>
                      <div>{(r.actor_email as string) || "—"}</div>
                    </div>
                    <div>
                      <div className="text-xs text-gray-500">Acción</div>
                      <div>{auditActionLabel(r.action as string)}</div>
                    </div>
                    <div>
                      <div className="text-xs text-gray-500">Registro afectado</div>
                      <div>{entityLabel(r.entity as string, r.entity_id as string | number)}</div>
                    </div>
                  </div>

                  <div>
                    <div className="text-xs text-gray-500 mb-2">Cambios</div>
                    <div className="overflow-x-auto rounded-lg border border-brand-border">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="text-left text-gray-500 bg-brand-dark/40">
                            <th className="py-2 px-3">Campo</th>
                            <th className="py-2 px-3">Antes</th>
                            <th className="py-2 px-3">Después</th>
                          </tr>
                        </thead>
                        <tbody>
                          {changes.map((c, i) => (
                            <tr key={`${c.field}-${i}`} className="border-t border-brand-border/60">
                              <td className="py-2 px-3 font-medium text-gray-200">{c.field}</td>
                              {c.value !== undefined && c.before === undefined ? (
                                <td className="py-2 px-3 text-gray-300" colSpan={2}>
                                  {c.value}
                                </td>
                              ) : (
                                <>
                                  <td className="py-2 px-3 text-red-300/90">{c.before ?? "—"}</td>
                                  <td className="py-2 px-3 text-brand-green">{c.after ?? "—"}</td>
                                </>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
        {!rows.length && (
          <div className="card text-gray-500 text-sm text-center py-8">Sin eventos aún.</div>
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
