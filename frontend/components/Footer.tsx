import Link from "next/link";
import Image from "next/image";

export default function Footer() {
  return (
    <footer className="bg-brand-dark border-t border-brand-border mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2">
            <div className="flex items-center gap-3 mb-4">
              <div className="relative w-12 h-12 rounded-lg overflow-hidden border border-brand-green/30 bg-brand-black">
                <Image src="/logo.jpeg" alt="Logo" fill className="object-contain p-0.5" />
              </div>
              <div>
                <div className="text-white font-bold text-sm">INVERSIONES MAXIMILIANO</div>
                <div className="text-brand-green text-xs font-semibold">2024 C.A.</div>
              </div>
            </div>
            <p className="text-gray-400 text-sm max-w-md leading-relaxed">
              Repuestos, accesorios y soluciones para mantener tu moto en movimiento.
              Atención directa y asesoría para encontrar la pieza que necesitas.
            </p>
          </div>
          <div>
            <h4 className="text-white font-bold text-sm uppercase tracking-wider mb-4">Navegación</h4>
            <ul className="space-y-2 text-sm text-gray-400">
              <li><Link href="/" className="hover:text-brand-green transition">Inicio</Link></li>
              <li><Link href="/productos" className="hover:text-brand-green transition">Productos</Link></li>
              <li><Link href="/nosotros" className="hover:text-brand-green transition">Nosotros</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-white font-bold text-sm uppercase tracking-wider mb-4">Contacto</h4>
            <ul className="space-y-2 text-sm text-gray-400">
              <li>Venezuela</li>
              <li>
                <a href="https://maximiliano2024.com" className="hover:text-brand-green transition" target="_blank" rel="noreferrer">
                  maximiliano2024.com
                </a>
              </li>
            </ul>
          </div>
        </div>
        <div className="mt-10 pt-6 border-t border-brand-border flex flex-col sm:flex-row justify-between items-center gap-4">
          <p className="text-gray-500 text-xs">
            © {new Date().getFullYear()} Inversiones Maximiliano 2024 C.A. Todos los derechos reservados.
          </p>
          <p className="text-gray-600 text-xs">POTENCIA • PRECISIÓN • CONFIANZA</p>
        </div>
      </div>
    </footer>
  );
}
