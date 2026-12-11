import Link from "next/link";
import { ArrowRight, Settings, Zap, Shield, Wrench, CircleDot, Sparkles } from "lucide-react";

const categories = [
  { id: 1, name: "MOTOR", description: "Componentes y repuestos para el corazón de tu moto.", icon: Settings, number: "01" },
  { id: 2, name: "TRANSMISIÓN", description: "Kit de arrastre, cadenas, piñones y componentes.", icon: CircleDot, number: "02" },
  { id: 3, name: "FRENOS", description: "Elementos para mantener el control y la seguridad.", icon: Shield, number: "03" },
  { id: 4, name: "ELÉCTRICO", description: "Baterías, luces, componentes y accesorios eléctricos.", icon: Zap, number: "04" },
  { id: 5, name: "SUSPENSIÓN", description: "Componentes para mejorar estabilidad y conducción.", icon: Wrench, number: "05" },
  { id: 6, name: "ACCESORIOS", description: "Complementos para personalizar y equipar tu moto.", icon: Sparkles, number: "06" },
];

export default function HomePage() {
  return (
    <>
      <section className="relative min-h-[85vh] flex items-center overflow-hidden">
        <div className="absolute inset-0 bg-grid-pattern bg-grid opacity-60" style={{ backgroundSize: "40px 40px" }} />
        <div className="absolute inset-0 bg-gradient-to-r from-brand-black via-brand-black/90 to-transparent" />
        <div className="absolute right-0 top-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-brand-green/5 rounded-full blur-3xl" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-20 w-full">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 mb-6">
              <span className="w-8 h-px bg-brand-green" />
              <span className="section-label">Potencia • Precisión • Confianza</span>
            </div>
            <h1 className="heading-xl mb-6">
              TODO LO QUE TU <span className="text-brand-green">MOTO NECESITA.</span>
            </h1>
            <p className="text-gray-400 text-lg leading-relaxed mb-10 max-w-lg">
              Repuestos, accesorios y soluciones para mantener tu moto en movimiento.
              Atención directa y asesoría para encontrar la pieza que necesitas.
            </p>
            <div className="flex flex-wrap gap-4">
              <Link href="/productos" className="btn-primary">
                Ver productos <ArrowRight size={18} />
              </Link>
              <Link href="/nosotros" className="btn-outline">Contáctanos</Link>
            </div>
            <div className="flex gap-10 mt-16">
              {[
                { n: "01", label: "Repuestos" },
                { n: "02", label: "Accesorios" },
                { n: "03", label: "Asesoría" },
              ].map((item) => (
                <div key={item.n}>
                  <div className="text-brand-green font-black text-2xl">{item.n}</div>
                  <div className="text-gray-500 text-xs uppercase tracking-wider mt-1">{item.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="py-20 bg-brand-dark">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-14">
            <span className="section-label">Nuestro catálogo</span>
            <h2 className="heading-lg mt-3">
              ENCUENTRA TU <span className="text-brand-green">REPUESTO</span>
            </h2>
            <p className="text-gray-400 mt-4 max-w-xl mx-auto">
              Una selección de categorías para ayudarte a encontrar rápidamente lo que necesitas.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {categories.map((cat) => {
              const Icon = cat.icon;
              return (
                <Link key={cat.id} href={`/productos?categoria=${cat.name.toLowerCase()}`} className="card group relative overflow-hidden">
                  <div className="absolute top-4 right-4 text-4xl font-black text-white/5 group-hover:text-brand-green/10 transition">{cat.number}</div>
                  <div className="w-12 h-12 rounded-lg bg-brand-green/10 flex items-center justify-center mb-5 group-hover:bg-brand-green group-hover:text-black transition">
                    <Icon size={24} className="text-brand-green group-hover:text-black" />
                  </div>
                  <h3 className="text-white font-black text-xl mb-2 group-hover:text-brand-green transition">{cat.name}</h3>
                  <p className="text-gray-400 text-sm leading-relaxed mb-4">{cat.description}</p>
                  <span className="text-brand-green text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1 group-hover:gap-2 transition-all">
                    Consultar <ArrowRight size={14} />
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <section className="py-24 relative overflow-hidden">
        <div className="absolute inset-0 bg-brand-green/5" />
        <div className="relative max-w-4xl mx-auto px-4 text-center">
          <span className="section-label">¿Necesitas un repuesto?</span>
          <h2 className="heading-lg mt-4 mb-6">
            HABLEMOS DE <span className="text-brand-green">TU MOTO.</span>
          </h2>
          <p className="text-gray-400 text-lg mb-10 max-w-xl mx-auto">
            Explora nuestro catálogo completo, agrega productos al carrito y realiza tu pedido de forma segura.
          </p>
          <Link href="/productos" className="btn-primary text-base px-8 py-4">
            Ir al catálogo <ArrowRight size={20} />
          </Link>
        </div>
      </section>
    </>
  );
}
