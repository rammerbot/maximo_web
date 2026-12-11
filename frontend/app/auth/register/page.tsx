"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { register as apiRegister } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import PasswordInput from "@/components/PasswordInput";

export default function RegisterPage() {
  const router = useRouter();
  const login = useAuthStore((s) => s.login);
  const [form, setForm] = useState({
    username: "",
    email: "",
    password: "",
    password2: "",
    first_name: "",
    last_name: "",
    national_id: "",
    phone: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (form.password !== form.password2) {
      setError("Las contraseñas no coinciden");
      return;
    }
    if (form.password.length < 8) {
      setError("La contraseña debe tener al menos 8 caracteres");
      return;
    }
    setLoading(true);
    try {
      const { password2: _, ...payload } = form;
      await apiRegister(payload);
      await login(form.username, form.password);
      router.push("/");
    } catch (err: unknown) {
      const ax = err as { response?: { data?: Record<string, string[] | string> } };
      const data = ax.response?.data;
      if (data && typeof data === "object") {
        const msgs = Object.entries(data)
          .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(" ") : v}`)
          .join(" · ");
        setError(msgs || "Error al registrar");
      } else {
        setError("Error al registrar");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-md">
        <div className="text-center mb-10">
          <h1 className="text-2xl font-black">Crear cuenta</h1>
          <p className="text-gray-400 text-sm mt-2">Únete a Inversiones Maximiliano</p>
        </div>

        <form onSubmit={handleSubmit} className="card space-y-4">
          {error && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm px-4 py-3 rounded-lg">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm text-gray-400 mb-1">Nombre</label>
              <input name="first_name" value={form.first_name} onChange={handleChange} className="input-field" required />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Apellido</label>
              <input name="last_name" value={form.last_name} onChange={handleChange} className="input-field" required />
            </div>
          </div>

          <div>
            <label className="block text-sm text-gray-400 mb-1">Usuario</label>
            <input name="username" value={form.username} onChange={handleChange} className="input-field" required />
          </div>

          <div>
            <label className="block text-sm text-gray-400 mb-1">Email</label>
            <input type="email" name="email" value={form.email} onChange={handleChange} className="input-field" required />
          </div>

          <div>
            <label className="block text-sm text-gray-400 mb-1">Cédula / ID</label>
            <input name="national_id" value={form.national_id} onChange={handleChange} className="input-field" required />
          </div>

          <div>
            <label className="block text-sm text-gray-400 mb-1">Teléfono (opcional)</label>
            <input name="phone" value={form.phone} onChange={handleChange} className="input-field" />
          </div>

          <PasswordInput
            name="password"
            value={form.password}
            onChange={handleChange}
            required
            minLength={8}
            label="Contraseña"
            autoComplete="new-password"
          />

          <PasswordInput
            name="password2"
            value={form.password2}
            onChange={handleChange}
            required
            minLength={8}
            label="Repetir contraseña"
            autoComplete="new-password"
          />

          <button type="submit" disabled={loading} className="btn-primary w-full mt-2">
            {loading ? "Creando cuenta..." : "Registrarme"}
          </button>

          <p className="text-center text-sm text-gray-400">
            ¿Ya tienes cuenta?{" "}
            <Link href="/auth/login" className="text-brand-green hover:underline">
              Ingresar
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
