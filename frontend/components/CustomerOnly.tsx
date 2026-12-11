"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/auth";
import { isStaff } from "@/types";

/** Si el usuario es staff, redirige al panel admin (no compra como cliente). */
export default function CustomerOnly({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, hydrated } = useAuthStore();

  useEffect(() => {
    if (!hydrated) return;
    if (isStaff(user)) {
      router.replace("/admin");
    }
  }, [hydrated, user, router]);

  if (hydrated && isStaff(user)) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center text-gray-400">
        Redirigiendo al panel de administración...
      </div>
    );
  }

  return <>{children}</>;
}
