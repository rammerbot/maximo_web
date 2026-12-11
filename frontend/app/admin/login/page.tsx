"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/auth";
import { isStaff } from "@/types";
import PasswordInput from "@/components/PasswordInput";
import Image from "next/image";

/**
 * Entrada separada del panel administrativo.
 * Rechaza usuarios CUSTOMER aunque las credenciales sean válidas.
 */
export default function AdminLoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const login = useAuthStore((s) => s.login);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(username, password);
      const user = useAuthStore.getState().user;
      if (!isStaff(user)) {
        useAuthStore.getState().logout();
        setError("No tienes permisos de administración.");
        setLoading(false);
        return;
      }
      router.push("/admin");
    } catch {
      setError("Credenciales inválidas");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-16 bg-brand-black">
      <div className="w-full max-w-md">
        <div className="text-center mb-10">
          <div className="relative w-16 h-16 mx-auto mb-4 rounded-xl overflow-hidden border border-brand-green/30">
            <Image src="/logo.jpeg" alt="Logo" fill className="object-contain p-1" />
          </div>
          <h1 className="text-2xl font-black">Panel administrativo</h1>
          <p className="text-gray-400 text-sm mt-2">Acceso restringido a personal autorizado</p>
        </div>

        <form onSubmit={handleSubmit} className="card space-y-4 border border-brand-green/20">
          {error && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm px-4 py-3 rounded-lg">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm text-gray-400 mb-1">Usuario</label>
            <input
              className="input-field"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              autoComplete="username"
            />
          </div>

          <PasswordInput
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
          />

          <button type="submit" disabled={loading} className="btn-primary w-full mt-2">
            {loading ? "Verificando..." : "Entrar al panel"}
          </button>
        </form>

        <p className="text-center text-xs text-gray-600 mt-6">
          Los clientes deben usar{" "}
          <a href="/auth/login" className="text-gray-500 hover:text-brand-green">
            /auth/login
          </a>
        </p>
      </div>
    </div>
  );
}
