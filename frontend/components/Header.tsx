"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { ShoppingCart, User, Menu, X, LogOut, LayoutDashboard } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuthStore } from "@/store/auth";
import { useCartStore } from "@/store/cart";
import { isStaff, isCustomer } from "@/types";
import clsx from "clsx";

const customerNav = [
  { href: "/", label: "Inicio" },
  { href: "/productos", label: "Productos" },
  { href: "/categorias", label: "Categorías" },
  { href: "/nosotros", label: "Nosotros" },
];

const staffNav = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/productos", label: "Productos" },
  { href: "/admin/categorias", label: "Categorías" },
  { href: "/admin/inventario", label: "Inventario" },
  { href: "/admin/pedidos", label: "Pedidos" },
  { href: "/admin/usuarios", label: "Usuarios" },
  { href: "/admin/auditoria", label: "Auditoría" },
];

export default function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const { user, isAuthenticated, logout, hydrated, fetchUser } = useAuthStore();
  const cart = useCartStore((s) => s.cart);
  const itemCount = cart?.items?.reduce((a, i) => a + i.quantity, 0) || 0;

  useEffect(() => {
    if (hydrated && typeof window !== "undefined" && localStorage.getItem("access_token")) {
      fetchUser();
    }
  }, [hydrated, fetchUser]);

  const staff = isStaff(user);
  const nav = staff ? staffNav : customerNav;

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-brand-black/90 backdrop-blur-md border-b border-brand-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-16 md:h-20">
          <Link href={staff ? "/admin" : "/"} className="flex items-center gap-3 group">
            <div className="relative w-10 h-10 md:w-12 md:h-12 rounded-lg overflow-hidden border border-brand-green/30 group-hover:shadow-green-glow transition bg-brand-dark">
              <Image src="/logo.jpeg" alt="Inversiones Maximiliano 2024" fill className="object-contain p-0.5" />
            </div>
            <div className="hidden sm:block">
              <div className="text-white font-bold text-sm leading-tight">INVERSIONES</div>
              <div className="text-brand-green font-black text-sm leading-tight">MAXIMILIANO</div>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={clsx(
                  "text-sm font-medium transition-colors",
                  pathname === item.href || (item.href !== "/admin" && item.href !== "/" && pathname.startsWith(item.href))
                    ? "text-brand-green"
                    : "text-gray-300 hover:text-white"
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            {/* Carrito solo para clientes */}
            {!staff && (
              <Link href="/carrito" className="relative p-2 text-gray-300 hover:text-brand-green transition">
                <ShoppingCart size={22} />
                {itemCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-5 h-5 bg-brand-green text-black text-xs font-bold rounded-full flex items-center justify-center">
                    {itemCount}
                  </span>
                )}
              </Link>
            )}

            {staff && (
              <Link
                href="/admin"
                className={clsx(
                  "hidden sm:inline-flex items-center gap-1 text-sm font-medium",
                  pathname.startsWith("/admin") ? "text-brand-green" : "text-gray-300 hover:text-white"
                )}
              >
                <LayoutDashboard size={18} /> Panel
              </Link>
            )}

            {isAuthenticated ? (
              <div className="hidden sm:flex items-center gap-2">
                <Link href="/cuenta" className="flex items-center gap-2 text-sm text-gray-300 hover:text-white">
                  <User size={18} />
                  <span className="max-w-[100px] truncate">{user?.first_name || user?.email}</span>
                  {staff && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-brand-green/15 text-brand-green">
                      {user?.role || "STAFF"}
                    </span>
                  )}
                </Link>
                <button onClick={logout} className="p-2 text-gray-400 hover:text-red-400 transition" title="Cerrar sesión">
                  <LogOut size={18} />
                </button>
              </div>
            ) : (
              <Link href="/auth/login" className="btn-primary text-xs py-2 px-4 hidden sm:inline-flex">
                Ingresar
              </Link>
            )}

            <button className="md:hidden p-2 text-gray-300" onClick={() => setOpen(!open)}>
              {open ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
        </div>
      </div>

      {open && (
        <div className="md:hidden bg-brand-dark border-t border-brand-border">
          <nav className="flex flex-col p-4 gap-2">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={clsx(
                  "px-4 py-3 rounded-lg text-sm font-medium",
                  pathname === item.href ? "bg-brand-green/10 text-brand-green" : "text-gray-300 hover:bg-white/5"
                )}
              >
                {item.label}
              </Link>
            ))}
            {isAuthenticated && (
              <Link href="/cuenta" onClick={() => setOpen(false)} className="px-4 py-3 rounded-lg text-sm font-medium text-gray-300">
                Mi cuenta
              </Link>
            )}
            {!isAuthenticated && (
              <Link href="/auth/login" onClick={() => setOpen(false)} className="btn-primary mt-2 text-center">
                Ingresar
              </Link>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
