"use client";

import { useEffect, useState, Suspense } from "react";
import { useAuthStore } from "@/store/auth";
import { useRouter, useSearchParams } from "next/navigation";
import { getOrders, uploadProof, getMe } from "@/lib/api";
import api from "@/lib/api";
import type { Order, User } from "@/types";
import { Package, Upload, User as UserIcon, KeyRound, Save } from "lucide-react";
import { orderStatusLabel } from "@/lib/labels";
import { useToast } from "@/components/ui/Toast";
import ConfirmModal from "@/components/ui/ConfirmModal";

function AccountContent() {
  const { user, isAuthenticated, logout, setUser, fetchUser } = useAuthStore();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"perfil" | "pedidos" | "password">("perfil");
  const [profile, setProfile] = useState({ email: "", first_name: "", last_name: "", phone: "" });
  const [pwd, setPwd] = useState({ old_password: "", new_password: "", confirm: "" });
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const toast = useToast();
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [proofOrderId, setProofOrderId] = useState<number | null>(null);
  const [proofForm, setProofForm] = useState({
    bank: "",
    reference: "",
    amount: "",
    currency: "USD" as "USD" | "VES",
    file: null as File | null,
  });
  const [proofLoading, setProofLoading] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const highlight = searchParams.get("order");

  useEffect(() => {
    if (!isAuthenticated) {
      router.push("/auth/login");
      return;
    }
    getMe()
      .then((r) => {
        const u = r.data as User;
        setUser(u);
        setProfile({
          email: u.email || "",
          first_name: u.first_name || "",
          last_name: u.last_name || "",
          phone: u.phone || "",
        });
      })
      .catch(() => {});
    getOrders()
      .then((r) => setOrders(r.data.results || r.data || []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [isAuthenticated, router, setUser]);

  const saveProfile = async () => {
    setSaving(true);
    setMsg("");
    setErr("");
    try {
      const { data } = await api.patch("/auth/me/", {
        email: profile.email,
        phone: profile.phone,
      });
      setUser(data);
      setMsg("Perfil actualizado correctamente.");
      toast.success("Perfil actualizado correctamente.");
    } catch (e: unknown) {
      const ax = e as { response?: { data?: Record<string, string[]> } };
      setErr(JSON.stringify(ax.response?.data || "Error al guardar"));
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async () => {
    setSaving(true);
    setMsg("");
    setErr("");
    if (pwd.new_password !== pwd.confirm) {
      setErr("Las contraseñas nuevas no coinciden.");
      setSaving(false);
      return;
    }
    try {
      await api.post("/auth/change-password/", {
        old_password: pwd.old_password,
        new_password: pwd.new_password,
      });
      setMsg("Contraseña actualizada.");
      toast.success("Contraseña actualizada.");
      setPwd({ old_password: "", new_password: "", confirm: "" });
    } catch (e: unknown) {
      const ax = e as { response?: { data?: { detail?: string; new_password?: string[] } } };
      setErr(ax.response?.data?.detail || ax.response?.data?.new_password?.join(" ") || "Error");
    } finally {
      setSaving(false);
    }
  };

  const openProofForm = (order: Order) => {
    setProofOrderId(order.id);
    setProofForm({
      bank: "",
      reference: "",
      amount: order.total,
      currency: order.currency,
      file: null,
    });
    setMsg("");
    setErr("");
  };

  const submitProof = async () => {
    if (proofOrderId == null) return;
    if (!proofForm.bank.trim() || !proofForm.reference.trim()) {
      setErr("Banco y número de comprobante/referencia son obligatorios.");
      return;
    }
    if (!proofForm.file) {
      setErr("Adjunta el archivo del comprobante (JPG, PNG o PDF).");
      return;
    }
    setProofLoading(true);
    setErr("");
    setMsg("");
    try {
      const fd = new FormData();
      fd.append("order_id", String(proofOrderId));
      fd.append("bank", proofForm.bank.trim());
      fd.append("reference", proofForm.reference.trim());
      fd.append("amount", proofForm.amount);
      fd.append("currency", proofForm.currency);
      fd.append("file", proofForm.file);
      await uploadProof(fd);
      const r = await getOrders();
      setOrders(r.data.results || r.data || []);
      setMsg("Comprobante enviado. El pago quedó en revisión.");
      toast.success("Comprobante enviado. El pago quedó en revisión.");
      setProofOrderId(null);
      setProofForm({ bank: "", reference: "", amount: "", currency: "USD", file: null });
    } catch (e: unknown) {
      const ax = e as { response?: { data?: unknown } };
      setErr(
        typeof ax.response?.data === "object"
          ? JSON.stringify(ax.response?.data)
          : "Error al subir el comprobante"
      );
    } finally {
      setProofLoading(false);
    }
  };

  if (!isAuthenticated) return null;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
        <div>
          <h1 className="heading-lg">
            MI <span className="text-brand-green">CUENTA</span>
          </h1>
          <p className="text-gray-400 text-sm mt-1">
            {user?.first_name} {user?.last_name} · {user?.email}
            {user?.role && user.role !== "CUSTOMER" && (
              <span className="ml-2 text-xs px-2 py-0.5 rounded bg-brand-green/10 text-brand-green">{user.role}</span>
            )}
          </p>
        </div>
        <button type="button" onClick={() => setLogoutOpen(true)} className="btn-outline text-xs">Cerrar sesión</button>
      </div>

      <div className="flex gap-2 mb-8 flex-wrap">
        {[
          { id: "perfil" as const, label: "Perfil", icon: UserIcon },
          { id: "pedidos" as const, label: "Pedidos", icon: Package },
          { id: "password" as const, label: "Contraseña", icon: KeyRound },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => { setTab(t.id); setMsg(""); setErr(""); }}
            className={`px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 transition ${
              tab === t.id ? "bg-brand-green text-black" : "bg-brand-card text-gray-300 hover:bg-white/5"
            }`}
          >
            <t.icon size={16} /> {t.label}
          </button>
        ))}
      </div>

      {msg && <div className="mb-4 bg-brand-green/10 border border-brand-green/30 text-brand-green text-sm px-4 py-3 rounded-lg">{msg}</div>}
      {err && <div className="mb-4 bg-red-500/10 border border-red-500/30 text-red-400 text-sm px-4 py-3 rounded-lg">{err}</div>}

      {tab === "perfil" && (
        <div className="card space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-400 mb-1">Nombre</label>
              <input className="input-field opacity-60" value={profile.first_name} disabled />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Apellido</label>
              <input className="input-field opacity-60" value={profile.last_name} disabled />
            </div>
          </div>
          <p className="text-xs text-gray-500 -mt-2">Nombre y apellido no se pueden modificar desde aquí.</p>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Correo electrónico</label>
            <input type="email" className="input-field" value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} />
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Teléfono</label>
            <input className="input-field" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Cédula / ID</label>
            <input className="input-field opacity-60" value={user?.national_id || "—"} disabled />
            <p className="text-xs text-gray-500 mt-1">La cédula solo puede corregirse desde administración.</p>
          </div>
          <button onClick={saveProfile} disabled={saving} className="btn-primary">
            <Save size={16} /> {saving ? "Guardando..." : "Guardar cambios"}
          </button>
        </div>
      )}

      {tab === "password" && (
        <div className="card space-y-4 max-w-md">
          <div>
            <label className="block text-sm text-gray-400 mb-1">Contraseña actual</label>
            <input type="password" className="input-field" value={pwd.old_password} onChange={(e) => setPwd({ ...pwd, old_password: e.target.value })} />
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Nueva contraseña</label>
            <input type="password" className="input-field" value={pwd.new_password} onChange={(e) => setPwd({ ...pwd, new_password: e.target.value })} />
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Confirmar nueva contraseña</label>
            <input type="password" className="input-field" value={pwd.confirm} onChange={(e) => setPwd({ ...pwd, confirm: e.target.value })} />
          </div>
          <button onClick={changePassword} disabled={saving} className="btn-primary">
            <KeyRound size={16} /> {saving ? "Actualizando..." : "Cambiar contraseña"}
          </button>
        </div>
      )}

      {tab === "pedidos" && (
        <>
          {loading ? (
            <div className="space-y-4">{[1, 2].map((i) => <div key={i} className="card animate-pulse h-24" />)}</div>
          ) : orders.length === 0 ? (
            <div className="card text-center py-12 text-gray-400">Aún no tienes pedidos.</div>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => (
                <div key={order.id} className={`card ${highlight === String(order.id) ? "border-brand-green shadow-green-glow" : ""}`}>
                  <div className="flex flex-col sm:flex-row justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-3 mb-1 flex-wrap">
                        <span className="font-black text-white">Pedido #{order.id}</span>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-brand-green/10 text-brand-green font-semibold">
                          {orderStatusLabel(order.status)}
                        </span>
                      </div>
                      <p className="text-sm text-gray-400">
                        {new Date(order.created_at).toLocaleString("es")} · {order.currency} {order.total}
                        {" · "}
                        {order.delivery_method === "SHIPPING" ? "Envío por paquetería" : "Retiro en tienda"}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        {order.items?.map((i) => `${i.name_snapshot} ×${i.quantity}`).join(", ")}
                      </p>
                      {order.tracking_number && (
                        <p className="text-xs text-brand-green mt-1">
                          Número de guía: <span className="font-semibold">{order.tracking_number}</span>
                          {order.shipped_at ? ` · Enviado ${new Date(order.shipped_at).toLocaleString("es")}` : ""}
                        </p>
                      )}
                      {order.picked_up_at && (
                        <p className="text-xs text-brand-green mt-1">
                          Retirado: {new Date(order.picked_up_at).toLocaleString("es")}
                        </p>
                      )}
                    </div>
                    {(order.status === "AWAITING_PROOF" || order.status === "PAYMENT_REJECTED") && (
                      <button
                        type="button"
                        className="btn-primary text-xs py-2 self-start"
                        onClick={() => openProofForm(order)}
                      >
                        <Upload size={14} /> Subir comprobante
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {proofOrderId != null && (
            <div className="card mt-6 space-y-4 border border-brand-green/30">
              <h3 className="font-bold text-lg">
                Datos del pago — Pedido #{proofOrderId}
              </h3>
              <p className="text-sm text-gray-400">
                Completa los datos exactamente como aparecen en el comprobante. El importe y la moneda
                deben coincidir con el total del pedido.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Banco *</label>
                  <input
                    className="input-field"
                    placeholder="Ej. Banesco, Mercantil, Zelle..."
                    value={proofForm.bank}
                    onChange={(e) => setProofForm({ ...proofForm, bank: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Nº de referencia / comprobante *</label>
                  <input
                    className="input-field"
                    placeholder="Número de referencia de la transferencia"
                    value={proofForm.reference}
                    onChange={(e) => setProofForm({ ...proofForm, reference: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Monto (no editable)</label>
                  <input
                    className="input-field opacity-60 cursor-not-allowed"
                    value={proofForm.amount}
                    readOnly
                    disabled
                  />
                  <p className="text-[11px] text-gray-500 mt-1">Coincide con el total del pedido.</p>
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Moneda (no editable)</label>
                  <input
                    className="input-field opacity-60 cursor-not-allowed"
                    value={proofForm.currency}
                    readOnly
                    disabled
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Archivo del comprobante *</label>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.pdf"
                  className="input-field file:mr-3 file:py-1 file:px-3 file:rounded file:border-0 file:bg-brand-green file:text-black file:text-xs file:font-bold"
                  onChange={(e) =>
                    setProofForm({ ...proofForm, file: e.target.files?.[0] || null })
                  }
                />
                {proofForm.file && (
                  <p className="text-xs text-gray-500 mt-1">{proofForm.file.name}</p>
                )}
              </div>
              <div className="flex gap-2 flex-wrap">
                <button
                  type="button"
                  className="btn-primary text-xs"
                  disabled={proofLoading}
                  onClick={submitProof}
                >
                  {proofLoading ? "Enviando..." : "Enviar comprobante"}
                </button>
                <button
                  type="button"
                  className="btn-outline text-xs"
                  onClick={() => setProofOrderId(null)}
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
      <ConfirmModal
        open={logoutOpen}
        title="Cerrar sesión"
        description="¿Seguro que deseas salir de tu cuenta?"
        confirmLabel="Sí, cerrar sesión"
        cancelLabel="Cancelar"
        onConfirm={() => {
          setLogoutOpen(false);
          logout();
          toast.info("Sesión cerrada");
        }}
        onCancel={() => setLogoutOpen(false)}
      />

}

export default function AccountPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 py-20 text-gray-400">
          Cargando cuenta...
        </div>
      }
    >
      <AccountContent />
    </Suspense>
  );
}
