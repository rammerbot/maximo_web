"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/auth";
import { isStaff } from "@/types";

/**
 * Protege rutas /admin*.
 * Espera a hidratar el store y refresca /auth/me/ antes de decidir.
 */
export default function AdminGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, isAuthenticated, hydrated, fetchUser } = useAuthStore();
  const [ready, setReady] = useState(false);
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function check() {
      if (!hydrated) return;

      // Refrescar perfil desde API (rol real, no solo cache local)
      if (typeof window !== "undefined" && localStorage.getItem("access_token")) {
        await fetchUser();
      }

      if (cancelled) return;

      const state = useAuthStore.getState();
      if (!state.isAuthenticated || !state.user) {
        router.replace("/admin/login");
        return;
      }
      if (!isStaff(state.user)) {
        setDenied(true);
        router.replace("/cuenta");
        return;
      }
      setReady(true);
    }

    check();
    return () => {
      cancelled = true;
    };
  }, [hydrated, fetchUser, router]);

  if (!hydrated || (!ready && !denied)) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center text-gray-400">
        Verificando permisos...
      </div>
    );
  }

  if (denied || !isStaff(user)) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center text-gray-400">
        No tienes acceso al panel de administración.
      </div>
    );
  }

  return <>{children}</>;
}
