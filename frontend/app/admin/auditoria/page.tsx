"use client";

import { useEffect, useState } from "react";
import { getAuditLog } from "@/lib/api";

export default function AdminAuditPage() {
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);

  useEffect(() => {
    getAuditLog().then((r) => setRows(r.data.results || r.data || [])).catch(console.error);
  }, []);

  return (
    <div>
      <h1 className="heading-lg mb-6">Auditoría</h1>
      <p className="text-gray-400 text-sm mb-6">
        Registro de cambios de inventario, productos, perfiles y operaciones sensibles.
      </p>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-500 border-b border-brand-border">
              <th className="py-2 pr-3">Fecha</th>
              <th className="py-2 pr-3">Actor</th>
              <th className="py-2 pr-3">Acción</th>
              <th className="py-2 pr-3">Entidad</th>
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
                  <span className="text-xs px-2 py-0.5 rounded bg-brand-green/10 text-brand-green">{r.action as string}</span>
                </td>
                <td className="py-2 pr-3">{r.entity as string} #{r.entity_id as string}</td>
                <td className="py-2 text-xs text-gray-400 max-w-xs truncate">
                  {JSON.stringify(r.details || {})}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="text-gray-500 text-sm py-6 text-center">Sin eventos aún.</p>}
      </div>
    </div>
  );
}
