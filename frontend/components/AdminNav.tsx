"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import {
  LayoutDashboard, Package, Warehouse, ShoppingBag,
  Users, ScrollText, Tags, CreditCard,
} from "lucide-react";

const links = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/productos", label: "Productos", icon: Package },
  { href: "/admin/categorias", label: "Categorías", icon: Tags },
  { href: "/admin/inventario", label: "Inventario", icon: Warehouse },
  { href: "/admin/metodos-pago", label: "Métodos de pago", icon: CreditCard },
  { href: "/admin/pedidos", label: "Pedidos y pagos", icon: ShoppingBag },
  { href: "/admin/usuarios", label: "Usuarios", icon: Users },
  { href: "/admin/auditoria", label: "Auditoría", icon: ScrollText },
];

export default function AdminNav() {
  const pathname = usePathname();
  return (
    <nav className="flex flex-wrap gap-2 mb-8">
      {links.map((l) => {
        const active = l.href === "/admin" ? pathname === "/admin" : pathname.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            className={clsx(
              "px-3 py-2 rounded-lg text-xs sm:text-sm font-medium flex items-center gap-1.5 transition",
              active ? "bg-brand-green text-black" : "bg-brand-card text-gray-300 hover:bg-white/5"
            )}
          >
            <l.icon size={16} /> {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
