"use client";

import { usePathname } from "next/navigation";
import AdminGuard from "@/components/AdminGuard";
import AdminNav from "@/components/AdminNav";
import { ToastProvider } from "@/components/ui/Toast";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isLogin = pathname === "/admin/login";

  if (isLogin) {
    return <>{children}</>;
  }

  return (
    <AdminGuard>
      <ToastProvider>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
          <AdminNav />
          {children}
        </div>
      </ToastProvider>
    </AdminGuard>
  );
}
