"use client";

import { useEffect, useState } from "react";
import { useAuthStore } from "@/store/auth";
import { isAdmin } from "@/types";
import { getAdminUsers, createSeller } from "@/lib/api";

export default function AdminUsersPage() {
  const user = useAuthStore((s) => s.user);
  const [users, setUsers] = useState<Array<Record<string, unknown>>>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    username: "", email: "", password: "", first_name: "", last_name: "", phone: "",
  });
  const [msg, setMsg] = useState("");

  const load = () => getAdminUsers().then((r) => setUsers(r.data.results || r.data || [])).catch(console.error);

  useEffect(() => {
    load();
  }, []);

  const submit = async () => {
    try {
      await createSeller(form);
      setMsg("Vendedor creado");
      setOpen(false);
      setForm({ username: "", email: "", password: "", first_name: "", last_name: "", phone: "" });
      load();
    } catch (e: unknown) {
      const ax = e as { response?: { data?: unknown } };
      setMsg(JSON.stringify(ax.response?.data || "Error (¿eres ADMIN?)"));
    }
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-6 flex-wrap gap-4">
        <h1 className="heading-lg">Usuarios</h1>
        {isAdmin(user) && (
          <button className="btn-primary text-xs" onClick={() => setOpen(true)}>Crear vendedor</button>
        )}
      </div>
      {msg && <p className="text-sm text-brand-green mb-4">{msg}</p>}

      {open && (
        <div className="card mb-6 space-y-3 max-w-lg">
          <h3 className="font-bold">Nuevo vendedor</h3>
          {(["username", "email", "password", "first_name", "last_name", "phone"] as const).map((f) => (
            <input
              key={f}
              type={f === "password" ? "password" : f === "email" ? "email" : "text"}
              className="input-field"
              placeholder={f}
              value={form[f]}
              onChange={(e) => setForm({ ...form, [f]: e.target.value })}
            />
          ))}
          <div className="flex gap-2">
            <button className="btn-primary text-xs" onClick={submit}>Crear</button>
            <button className="btn-outline text-xs" onClick={() => setOpen(false)}>Cancelar</button>
          </div>
        </div>
      )}

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-500 border-b border-brand-border">
              <th className="py-2 pr-3">Usuario</th>
              <th className="py-2 pr-3">Email</th>
              <th className="py-2 pr-3">Nombre</th>
              <th className="py-2 pr-3">Rol</th>
              <th className="py-2">Activo</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id as number} className="border-b border-brand-border/50">
                <td className="py-2 pr-3">{u.username as string}</td>
                <td className="py-2 pr-3">{u.email as string}</td>
                <td className="py-2 pr-3">{u.first_name as string} {u.last_name as string}</td>
                <td className="py-2 pr-3">
                  <span className="text-xs px-2 py-0.5 rounded bg-brand-green/10 text-brand-green">{u.role as string}</span>
                </td>
                <td className="py-2">{u.is_active ? "Sí" : "No"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
